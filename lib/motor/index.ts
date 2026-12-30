import { CATIDS, nota, REGRA, SEVS, type Achado, type Cat, type Sev } from "../regras"; import { leCodigo, type Arquivo } from "./codigo"; import { confereOsv, lePacotes } from "./pacotes"; import { leSite } from "./site"; import type { Resumo } from "./tipos";
export type Diz = (t: string, p: number) => unknown;
export function monta(achados: Achado[], fora: string[], extra: Partial<Resumo>, t0: number): Resumo {
  const f = new Set(fora), porSev = Object.fromEntries(SEVS.map((s) => [s, 0])) as Record<Sev, number>, porCat = Object.fromEntries(CATIDS.map((c) => [c, 0])) as Record<Cat, number>; for (const a of achados) if (REGRA[a.r] && !f.has(a.r)) { porSev[REGRA[a.r].sev]++; if (REGRA[a.r].sev !== "info") porCat[REGRA[a.r].cat]++; }
  return { nota: nota(achados, f), achados: achados.slice(0, 700), porSev, porCat, fora: fora.filter((r) => achados.some((a) => a.r === r)), segundos: Math.round((Date.now() - t0) / 1000), ...extra };
}
export async function analisaSite(url: string, o: { posse?: boolean; paginas?: number; prazo?: number; fora?: string[] }, diz: Diz) { const t0 = Date.now(), r = await leSite(url, o, diz); return monta(r.achados, o.fora ?? [], { site: r.dados, cortou: r.cortou }, t0); }
export async function analisaCodigo(l: Arquivo[], o: { fora?: string[]; cortou?: string; api?: string }, diz: Diz) {
  const t0 = Date.now(); await diz("Lendo o código", 30); const c = leCodigo(l), ps = lePacotes(l); let achados = c.achados, cortou = o.cortou ?? c.cortou, pacotes: { total: number; diretos: number; comFalha: number; falhas: number } | undefined;
  if (ps.length) { await diz(`Conferindo ${ps.length} pacotes`, 55); try { const { achados: a, cortou: k, ...n } = await confereOsv(ps, (x) => diz(`Conferindo ${ps.length} pacotes`, 55 + Math.round(x / 2)), o.api); achados = [...achados, ...a]; pacotes = n; cortou ??= k; } catch (e) { console.error("osv", e instanceof Error ? e.message : "erro"); cortou = `${cortou ? cortou + " " : ""}A base de falhas não respondeu. Os pacotes ficaram sem conferência.`; } }
  return monta(achados, o.fora ?? [], { codigo: { arquivos: c.arquivos, linhas: c.linhas, pulados: c.pulados, linguas: c.linguas, pacotes }, cortou }, t0);
}
export { Recusa } from "./saida"; export { alvoDe, limpaUrl } from "./saida"; export { limpaRepo, baixaRepo } from "./repo"; export { provaPosse } from "./site"; export type { Arquivo } from "./codigo";
