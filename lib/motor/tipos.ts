import type { Achado, Cat, Notas, Sev } from "../regras"; import type { Cert, Salto } from "./saida";
export type Prova = { nome: string; ok: boolean | null; det: string };
export type DadosSite = { host: string; url: string; status: number; titulo: string; saltos: Salto[]; cert: Cert | null; cabecalhos: [string, string][]; cookies: { nome: string; secure: boolean; http: boolean; site: string; sessao: boolean }[]; terceiros: [string, number][]; paginas: string[]; dns: { spf: string; dmarc: string; caa: string[]; mx: number }; provas: Prova[]; ativa: boolean };
export type DadosCodigo = { arquivos: number; linhas: number; pulados: number; linguas: [string, number][]; pacotes?: { total: number; diretos: number; comFalha: number; falhas: number } };
export type Resumo = { nota: Notas; achados: Achado[]; porSev: Record<Sev, number>; porCat: Record<Cat, number>; fora: string[]; segundos: number; cortou?: string; site?: DadosSite; codigo?: DadosCodigo };
