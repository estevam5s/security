<p align="center"><img src="docs/marca/icone.svg" width="96" alt="Logo do CyberGuard"></p>

# CyberGuard

Lê um site, um repositório ou os arquivos de um projeto, aponta falhas de segurança e mostra como consertar, com a fonte de cada regra. Projeto do Laboratório de Transformação Digital (LTD) da Estácio, em Florianópolis.

No ar em https://cyberguard.ltdestacio.com.br

## O que faz

- **Site**: certificado, versões do TLS, cabeçalhos, política de conteúdo, cookies, SPF, DMARC e CAA. Com o domínio confirmado, procura também arquivos internos expostos.
- **Código**: 38 padrões de falha em JavaScript, TypeScript, Python, PHP, SQL, YAML, HTML e Dockerfile. O código é lido na memória e descartado; segredos saem cobertos.
- **Dependências**: confere versões no [OSV.dev](https://osv.dev), para npm, PyPI e Packagist.
- **Painel**: quadro de riscos com prazo, que fecha sozinho o que sumiu e reabre o que voltou; projetos com meta e repetição automática; comparação; relatórios em CSV, Markdown, JSON, SARIF e impressão; link público que pode ser desligado; parecer opcional com IA.
- **Equipe**: pessoas por convite, mensagens, guias, domínios bloqueados, ajustes e registro.
- **Sem conta**: oito ferramentas que rodam no navegador, em `/ferramentas`, mais regras, guias e glossário.

Não substitui um teste de invasão feito por gente. O que fica de fora está em `/limites`.

## Rodar

```bash
npm install
cp .env.example .env.local        # preencher
psql -f banco/cyberguard.sql      # cria as tabelas cg_* e o papel cyber_guard_app
npm run dev
```

| Conferência | Comando |
|---|---|
| Tipos | `npx tsc --noEmit` |
| Motor | `npm run testes` |
| Fontes das regras | `npx tsx scripts/fontes.ts` |
| Sistema inteiro, só com banco de teste | `PGPORTA=54498 node testes/fluxo.mjs http://localhost:3000` |
| Relatório de exemplo do site | `npx tsx scripts/exemplo.ts [endereço]` |

## Onde fica cada coisa

| Pasta | Conteúdo |
|---|---|
| `lib/motor` | leitura de site, código, pacotes e repositório, com a trava contra rede interna |
| `lib/regras.ts` | regras, gravidade, prazo e fonte |
| `lib/c` | textos do site e exemplos |
| `lib/legal.ts` | documentos legais: mudou o que o sistema guarda, mudar aqui também |
| `components/bento` | desenho do painel e o menu que abre com o mouse |
| `banco/cyberguard.sql` | tabelas e permissões |

`scripts/exemplo` tem falhas de propósito: é o projeto fictício do relatório público. Não copie nada dali.

## Publicar

Vercel, projeto `security` do time `ssistemas`, a partir de uma cópia limpa (`git archive`). O envio ao GitHub não publica.

## Marca

Um C que é a caixa de um trinco, com a barra correndo para fechar. Marinho `#0B192C`, amarelo `#FFD25D`, letras Space Grotesk e Marcellus. Alternativas não usadas em `docs/marca`.

## Autores

Ver [AUTORES.md](AUTORES.md).
