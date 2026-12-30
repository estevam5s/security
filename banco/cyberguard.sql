-- CyberGuard. O servidor entra com o papel cyber_guard_app, que só alcança as tabelas cg_*.
-- Pode rodar de novo sem perder dados.
begin;
do $$ begin if not exists (select 1 from pg_roles where rolname='cyber_guard_app') then create role cyber_guard_app nologin noinherit; end if; end $$;
grant cyber_guard_app to authenticator;
grant usage on schema public to cyber_guard_app;

create table if not exists cg_usuarios(
  id uuid primary key default gen_random_uuid(), nome text not null check (char_length(nome) between 2 and 80), email text not null unique, senha text not null,
  papel text not null default 'cliente' check (papel in ('cliente','admin')), empresa text,  ativo boolean not null default true,
  totp text, totp_em timestamptz, totp_passo bigint, aceite_em timestamptz, aceite_versao text, criado_em timestamptz not null default now(), visto_em timestamptz);
create table if not exists cg_sessoes(hash text primary key, usuario_id uuid not null references cg_usuarios on delete cascade, pendente boolean not null default false, aparelho text, ip text, criado_em timestamptz not null default now(), expira_em timestamptz not null);
create table if not exists cg_convites(hash text primary key, email text not null, nome text not null, papel text not null default 'cliente' check (papel in ('cliente','admin')), empresa text, criado_por uuid references cg_usuarios on delete set null, criado_em timestamptz not null default now(), expira_em timestamptz not null, usado_em timestamptz);
create table if not exists cg_limites(chave text primary key, conta int not null, ate timestamptz not null);
create table if not exists cg_pedidos(id uuid primary key default gen_random_uuid(), protocolo text not null unique, usuario_id uuid references cg_usuarios on delete set null, assunto text not null, nome text not null, email text not null, mensagem text not null check (char_length(mensagem) between 1 and 4000),
  situacao text not null default 'novo' check (situacao in ('novo','em_analise','aguardando','concluido')), aceite_versao text, criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now());
create table if not exists cg_respostas(id bigint generated always as identity primary key, pedido_id uuid not null references cg_pedidos on delete cascade, autor_id uuid references cg_usuarios on delete set null, equipe boolean not null default false, interna boolean not null default false, texto text not null check (char_length(texto) between 1 and 4000), criado_em timestamptz not null default now());
create table if not exists cg_projetos(id uuid primary key default gen_random_uuid(), usuario_id uuid not null references cg_usuarios on delete cascade, tipo text not null check (tipo in ('site','repo','codigo')), alvo text not null, nome text not null, frequencia text not null default 'manual' check (frequencia in ('manual','semanal','mensal')), meta smallint not null default 90 check (meta between 1 and 100),
  posse text not null default replace(gen_random_uuid()::text,'-',''), posse_em timestamptz, posse_por text, proxima_em timestamptz, criado_em timestamptz not null default now(), unique(usuario_id,tipo,alvo));
create table if not exists cg_analises(id uuid primary key default gen_random_uuid(), usuario_id uuid not null references cg_usuarios on delete cascade, projeto_id uuid not null references cg_projetos on delete cascade, tipo text not null, alvo text not null, automatica boolean not null default false,
  estado text not null default 'andando' check (estado in ('andando','pronta','falhou','cancelada')), etapa text not null default 'Na fila', pct smallint not null default 0, nota smallint, resumo jsonb, achados int not null default 0, erro text, parecer jsonb, segundos int, publica text unique, criado_em timestamptz not null default now(), fim_em timestamptz);
create table if not exists cg_riscos(id uuid primary key default gen_random_uuid(), usuario_id uuid not null references cg_usuarios on delete cascade, projeto_id uuid not null references cg_projetos on delete cascade, regra text not null, situacao text not null default 'aberta' check (situacao in ('aberta','fazendo','resolvida','aceita','falso')), vezes int not null default 0, exemplos jsonb not null default '[]', nota text, prazo date, criado_em timestamptz not null default now(), resolvida_em timestamptz, visto_em timestamptz not null default now(), unique(projeto_id,regra));
create table if not exists cg_avisos(id bigint generated always as identity primary key, usuario_id uuid not null references cg_usuarios on delete cascade, texto text not null, link text, lido boolean not null default false, criado_em timestamptz not null default now());
create table if not exists cg_artigos(id uuid primary key default gen_random_uuid(), slug text not null unique check (slug ~ '^[a-z0-9-]{3,80}$'), titulo text not null, resumo text not null, tema text not null, texto text not null, publicado boolean not null default false, autor_id uuid references cg_usuarios on delete set null, criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now());
create table if not exists cg_registro(id bigint generated always as identity primary key, usuario_id uuid references cg_usuarios on delete set null, acao text not null, alvo text, criado_em timestamptz not null default now());
create table if not exists cg_bloqueios(host text primary key, motivo text, criado_em timestamptz not null default now());
create table if not exists cg_ajustes(chave text primary key, valor jsonb not null);
insert into cg_ajustes(chave,valor) values('por_dia','20'),('max_paginas','12'),('ia','true'),('repos','true') on conflict do nothing;

create index if not exists cg_i1 on cg_sessoes(usuario_id); create index if not exists cg_i2 on cg_analises(usuario_id,criado_em desc); create index if not exists cg_i3 on cg_analises(projeto_id,criado_em desc);
create index if not exists cg_i5 on cg_riscos(usuario_id,situacao); create index if not exists cg_i6 on cg_avisos(usuario_id,lido); create index if not exists cg_i7 on cg_respostas(pedido_id,id); create index if not exists cg_i8 on cg_pedidos(usuario_id); create index if not exists cg_i9 on cg_registro(id desc); create index if not exists cg_i10 on cg_analises(estado) where estado='andando';

create or replace function cg_limite(p_chave text, p_max int, p_seg int) returns boolean language plpgsql security invoker set search_path=public as $$
declare n int; begin
  delete from cg_limites where ate < now() - interval '1 day'; delete from cg_sessoes where expira_em < now();
  -- prazo prometido na política de privacidade
  delete from cg_pedidos where atualizado_em < now() - interval '2 years';
  insert into cg_limites as l(chave,conta,ate) values(p_chave,1,now()+make_interval(secs=>p_seg))
    on conflict(chave) do update set conta=case when l.ate<now() then 1 else l.conta+1 end, ate=case when l.ate<now() then excluded.ate else l.ate end returning conta into n;
  return n<=p_max; end $$;
create or replace function cg_sessao(p_hash text) returns json language plpgsql security invoker set search_path=public as $$
declare r json; u uuid; begin
  select s.usuario_id, json_build_object('id',c.id,'nome',c.nome,'email',c.email,'papel',c.papel,'empresa',c.empresa,'totp',c.totp_em is not null,'pendente',s.pendente,
    'avisos',(select count(*) from cg_avisos a where a.usuario_id=c.id and not a.lido)) into u,r
    from cg_sessoes s join cg_usuarios c on c.id=s.usuario_id where s.hash=p_hash and s.expira_em>now() and c.ativo;
  if u is not null then update cg_usuarios set visto_em=now() where id=u and (visto_em is null or visto_em<now()-interval '5 minutes'); end if;
  return r; end $$;
-- Cria a análise só se couber no dia e se não houver outra andando. Análise parada há dez minutos é dada como perdida.
create or replace function cg_inicia(p_eu uuid, p_projeto uuid, p_auto boolean, p_dia int, p_vagas int) returns json language plpgsql security invoker set search_path=public as $$
declare i uuid; begin
  perform pg_advisory_xact_lock(hashtext('cg_inicia'));
  update cg_analises set estado='falhou', erro='A análise parou no meio. Tente de novo.', fim_em=now() where estado='andando' and criado_em < now()-interval '10 minutes';
  if exists(select 1 from cg_analises where usuario_id=p_eu and estado='andando') then return json_build_object('erro','Já há uma análise em andamento na sua conta. Espere ela terminar.'); end if;
  if (select count(*) from cg_analises where estado='andando') >= p_vagas then return json_build_object('erro','O sistema está ocupado com outras análises. Tente em um minuto.'); end if;
  if not p_auto and (select count(*) from cg_analises where usuario_id=p_eu and not automatica and criado_em >= date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo') >= p_dia then return json_build_object('erro','Você chegou ao limite de análises de hoje.'); end if;
  insert into cg_analises(usuario_id,projeto_id,tipo,alvo,automatica) select p_eu,p.id,p.tipo,p.alvo,p_auto from cg_projetos p where p.id=p_projeto and p.usuario_id=p_eu returning id into i;
  if i is null then return json_build_object('erro','Projeto não encontrado.'); end if;
  -- guarda os achados das vinte últimas de cada projeto; das antigas fica só a nota
  update cg_analises set resumo=null, parecer=null, publica=null where id in (select id from cg_analises where projeto_id=p_projeto and estado='pronta' order by criado_em desc offset 20) and resumo is not null;
  return json_build_object('id',i); end $$;
create or replace function cg_numeros() returns json language sql stable security invoker set search_path=public as $$
  select json_build_object('usuarios',(select count(*) from cg_usuarios where ativo),'projetos',(select count(*) from cg_projetos),'posse',(select count(*) from cg_projetos where posse_em is not null),'analises',(select count(*) from cg_analises where estado='pronta'),'falhas',(select count(*) from cg_analises where estado='falhou'),'andando',(select count(*) from cg_analises where estado='andando'),'achados',(select coalesce(sum(achados),0) from cg_analises),
    'media',(select round(avg(nota)) from cg_analises where estado='pronta'),'segundos',(select round(avg(segundos)) from cg_analises where estado='pronta'),'pedidos',(select count(*) from cg_pedidos where situacao in ('novo','em_analise')),
    'abertos',(select count(*) from cg_riscos where situacao in ('aberta','fazendo')),'vencidos',(select count(*) from cg_riscos where situacao in ('aberta','fazendo') and prazo < (now() at time zone 'America/Sao_Paulo')::date),
    'bytes',(select coalesce(sum(pg_total_relation_size(quote_ident(tablename)::regclass)),0) from pg_tables where schemaname='public' and tablename like 'cg\_%'),
    'tipos',(select coalesce(json_object_agg(tipo,n),'{}') from (select tipo,count(*) n from cg_analises where estado='pronta' group by tipo) t),
    'regras',(select coalesce(json_agg(json_build_object('r',regra,'n',n)),'[]') from (select regra,count(*) n from cg_riscos where situacao in ('aberta','fazendo') group by regra order by 2 desc limit 8) t),
    'dias',(select coalesce(json_agg(json_build_object('d',d::date,'a',(select count(*) from cg_analises x where (x.criado_em at time zone 'America/Sao_Paulo')::date=d::date),'v',(select coalesce(sum(achados),0) from cg_analises v where (v.criado_em at time zone 'America/Sao_Paulo')::date=d::date)) order by d),'[]') from generate_series((now() at time zone 'America/Sao_Paulo')::date-89,(now() at time zone 'America/Sao_Paulo')::date,'1 day') d)) $$;
-- Aceita cada código do autenticador uma única vez.
create or replace function cg_passo(p_id uuid, p_passo bigint) returns boolean language sql security invoker set search_path=public as $$
  with m as (update cg_usuarios set totp_passo=p_passo where id=p_id and coalesce(totp_passo,0)<p_passo returning 1) select exists(select 1 from m) $$;
-- Um convite vale uma vez só, mesmo com dois cliques ao mesmo tempo.
create or replace function cg_usar_convite(p_hash text, p_senha text, p_versao text) returns uuid language plpgsql security invoker set search_path=public as $$
declare c cg_convites; u uuid; begin
  update cg_convites set usado_em=now() where hash=p_hash and usado_em is null and expira_em>now() returning * into c;
  if c.hash is null then return null; end if;
  insert into cg_usuarios(nome,email,senha,papel,empresa,aceite_em,aceite_versao) values(c.nome,c.email,p_senha,c.papel,c.empresa,now(),p_versao)
    on conflict(email) do update set senha=excluded.senha, ativo=true, aceite_em=now(), aceite_versao=excluded.aceite_versao, totp=null, totp_em=null returning id into u;
  delete from cg_sessoes where usuario_id=u; update cg_pedidos set usuario_id=u where usuario_id is null and email=c.email; return u; end $$;

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname='public' and tablename like 'cg\_%' loop
    execute format('alter table public.%I enable row level security',t); execute format('revoke all on public.%I from anon, authenticated',t);
    execute format('grant select,insert,update,delete on public.%I to cyber_guard_app',t); execute format('drop policy if exists do_cg on public.%I',t);
    execute format('create policy do_cg on public.%I for all to cyber_guard_app using (true) with check (true)',t); end loop;
  for t in select sequencename from pg_sequences where schemaname='public' and sequencename like 'cg\_%' loop execute format('grant usage on sequence public.%I to cyber_guard_app',t); execute format('revoke all on sequence public.%I from anon, authenticated',t); end loop;
  for t in select oid::regprocedure::text from pg_proc where pronamespace='public'::regnamespace and proname like 'cg\_%' loop execute format('revoke all on function %s from public, anon, authenticated',t); execute format('grant execute on function %s to cyber_guard_app',t); end loop;
end $$;
commit;
notify pgrst, 'reload schema';
