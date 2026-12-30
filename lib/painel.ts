import "server-only"; import { notFound } from "next/navigation"; import type { Dia } from "@/components/bento/bento"; import { ajustes } from "./acoes"; import { ler, rpc } from "./db"; import { CAMPOS_LINHA, type Analise, type Eu, type Linha, type Projeto, type Risco } from "./tipos";
const FUSO = "America/Sao_Paulo"; export const diaDe = (d: string | number | Date) => new Date(d).toLocaleDateString("en-CA", { timeZone: FUSO });
export const curto = (d: string) => new Date(d).toLocaleDateString("pt-BR", { timeZone: FUSO, day: "2-digit", month: "2-digit" });
export const projetos = (e: Eu) => ler<Projeto>("projetos", { usuario_id: e.id }, "*", "order=nome");
export const analises = (f: Record<string, unknown>, n = 200) => ler<Linha>("analises", f, CAMPOS_LINHA, `order=criado_em.desc&limit=${n}`);
export const riscos = (e: Eu, f: Record<string, unknown> = {}) => ler<Risco>("riscos", { usuario_id: e.id, ...f }, "*", "order=prazo.asc.nullslast,criado_em&limit=1000");
export const uuid = (s: string) => { if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s)) notFound(); return s; };
export async function analise(e: Eu, id: string) { const [a] = await ler<Analise>("analises", { id: uuid(id), ...(e.papel === "admin" ? {} : { usuario_id: e.id }) }); if (!a) notFound(); return a; }
export const abertos = (l: Risco[]) => l.filter((x) => x.situacao === "aberta" || x.situacao === "fazendo");
export const vencido = (x: Risco) => !!x.prazo && x.prazo < diaDe(Date.now()) && (x.situacao === "aberta" || x.situacao === "fazendo");
/** Soma por dia nos últimos n dias, no horário de Brasília. */
export function porDia<T>(l: T[], n: number, quando: (x: T) => string, valor: (x: T) => number = () => 1): Dia[] { const m = new Map<string, number>(); for (const x of l) { const d = diaDe(quando(x)); m.set(d, (m.get(d) ?? 0) + valor(x)); } return Array.from({ length: n }, (_, i) => { const d = diaDe(Date.now() - (n - 1 - i) * 864e5); return { rotulo: d.slice(8) + "/" + d.slice(5, 7), valor: m.get(d) ?? 0 }; }); }
export async function casca(e: Eu) { const [aj, h, t, n] = await Promise.all([ajustes(), ler<{ criado_em: string }>("analises", { usuario_id: e.id, automatica: false }, "criado_em", "order=criado_em.desc&limit=200"), ler("riscos", { usuario_id: e.id, situacao: "aberta" }, "id"), e.papel === "admin" ? rpc<{ pedidos: number }>("numeros") : null]), d = diaDe(Date.now()); return { hoje: h.filter((x) => diaDe(x.criado_em) === d).length, dia: aj.por_dia, riscos: t.length, novos: n?.pedidos ?? 0 }; }
