/** Lista os pacotes declarados e pergunta ao OSV.dev, base pública de falhas. Só nome e versão saem daqui. */
import type { Achado, Sev } from "../regras"; import type { Arquivo } from "./codigo";
export type Pacote = { eco: "npm" | "PyPI" | "Packagist"; nome: string; versao: string; onde: string; direto: boolean; aprox?: boolean };
const V = /^\d+(?:\.\d+)*[\w.+-]*$/;
export function lePacotes(l: Arquivo[]): Pacote[] {
  const s = new Map<string, Pacote>(), por = (p: Pacote) => { if (!p.nome || p.nome.length > 200 || !V.test(p.versao)) return; const k = `${p.eco}|${p.nome}|${p.versao}`, a = s.get(k); if (!a) s.set(k, p); else if (p.direto) a.direto = true; };
  const travas = new Set(l.filter((f) => /(?:package-lock\.json|pnpm-lock\.yaml|yarn\.lock)$/.test(f.nome)).map((f) => f.nome.replace(/[^/]+$/, "")));
  for (const { nome, texto } of l) {
    const b = nome.split("/").pop()!, pasta = nome.replace(/[^/]+$/, ""); if (/(?:^|\/)node_modules\//.test(nome)) continue;
    try {
      if (b === "package-lock.json") { const j = JSON.parse(texto), raiz = j.packages?.[""] ?? {}, d = { ...raiz.dependencies, ...raiz.devDependencies }; for (const [k, v] of Object.entries<any>(j.packages ?? {})) { if (!k || v.link || !v.version) continue; const n = v.name ?? k.split("node_modules/").pop()!; por({ eco: "npm", nome: n, versao: v.version, onde: nome, direto: n in d && k === `node_modules/${n}` }); } if (!j.packages) { const anda = (o: any, t: boolean) => { for (const [n, v] of Object.entries<any>(o ?? {})) { if (v.version) por({ eco: "npm", nome: n, versao: v.version, onde: nome, direto: t }); if (v.dependencies) anda(v.dependencies, false); } }; anda(j.dependencies, true); } }
      else if (b === "package.json" && !travas.has(pasta)) { const j = JSON.parse(texto); for (const [n, v] of Object.entries<any>({ ...j.dependencies, ...j.devDependencies })) if (typeof v === "string") { const m = /^[\^~>=v\s]*(\d+\.\d+\.\d+[\w.-]*)/.exec(v); if (m) por({ eco: "npm", nome: n, versao: m[1], onde: nome, direto: true, aprox: v !== m[1] }); } }
      else if (b === "pnpm-lock.yaml") for (const m of texto.matchAll(/^ {2}['"]?\/?((?:@[\w.-]+\/)?[\w.-]+)@(\d+\.\d+\.\d+[\w.-]*)(?:\([^)]*\))*['"]?:/gm)) por({ eco: "npm", nome: m[1], versao: m[2], onde: nome, direto: false });
      else if (b === "yarn.lock") for (const m of texto.matchAll(/^"?((?:@[\w.-]+\/)?[\w.-]+)@[^\n]{1,400}:\n\s+version:?\s+"?([^"\n]{1,60})"?/gm)) por({ eco: "npm", nome: m[1], versao: m[2], onde: nome, direto: false });
      else if (/^requirements[\w.-]*\.txt$/.test(b)) for (const li of texto.split("\n")) { const m = /^\s*([A-Za-z0-9][\w.-]*)(?:\[[^\]]*\])?\s*==\s*([\w.+-]+)/.exec(li); if (m) por({ eco: "PyPI", nome: m[1].toLowerCase().replace(/[-_.]+/g, "-"), versao: m[2], onde: nome, direto: true }); }
      else if (b === "composer.lock") { const j = JSON.parse(texto); for (const p of [...(j.packages ?? []), ...(j["packages-dev"] ?? [])]) por({ eco: "Packagist", nome: p.name, versao: String(p.version).replace(/^v/, ""), onde: nome, direto: false }); }
    } catch { /* arquivo de dependências quebrado: o resto da leitura continua */ }
  }
  return [...s.values()].slice(0, 4000);
}
type Osv = { id: string; aliases?: string[]; summary?: string; withdrawn?: string; database_specific?: { severity?: string }; severity?: { type: string; score: string }[]; affected?: { package?: { name: string; ecosystem: string }; ranges?: { events: { introduced?: string; fixed?: string }[] }[] }[] };
const G: Record<string, Sev> = { CRITICAL: "critica", HIGH: "alta", MODERATE: "media", MEDIUM: "media", LOW: "baixa" };
const partes = (v: string) => v.replace(/[-+].*$/, "").split(".").map((x) => parseInt(x, 10) || 0);
export const maior = (a: string, b: string) => { const x = partes(a), y = partes(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] ?? 0) - (y[i] ?? 0); if (d) return d > 0; } return false; };
/** A primeira correção acima da versão usada, na mesma linha quando houver. */
export function correcao(o: Osv, p: Pacote) { const f = (o.affected ?? []).filter((a) => a.package?.name.toLowerCase() === p.nome.toLowerCase()).flatMap((a) => a.ranges ?? []).flatMap((r) => r.events).map((e) => e.fixed).filter((x): x is string => !!x && maior(x, p.versao)).sort((a, b) => (maior(a, b) ? 1 : -1)); return f[0]; }
export type Dep = { total: number; diretos: number; comFalha: number; falhas: number; achados: Achado[]; cortou?: string };
export async function confereOsv(ps: Pacote[], etapa: (n: number) => void = () => {}, api = "https://api.osv.dev"): Promise<Dep> {
  const pede = async (u: string, corpo?: unknown) => { const r = await fetch(api + u, { signal: AbortSignal.timeout(20000), ...(corpo ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(corpo) } : {}) }); if (!r.ok) throw new Error("osv " + r.status); return r.json(); };
  const liga: { p: Pacote; id: string }[] = [];
  for (let i = 0; i < ps.length; i += 800) { const g = ps.slice(i, i + 800), r = await pede("/v1/querybatch", { queries: g.map((p) => ({ package: { name: p.nome, ecosystem: p.eco }, version: p.versao })) }); g.forEach((p, k) => (r.results?.[k]?.vulns ?? []).forEach((v: { id: string }) => liga.push({ p, id: v.id }))); etapa(Math.min(70, Math.round(((i + 800) / Math.max(1, ps.length)) * 70))); }
  const ids = [...new Set(liga.map((x) => x.id))], ler = ids.slice(0, 400), det = new Map<string, Osv>(); let k = 0;
  await Promise.all(Array.from({ length: 12 }, async () => { while (k < ler.length) { const id = ler[k++]; const o = await pede("/v1/vulns/" + encodeURIComponent(id)).catch(() => null); if (o) det.set(id, o); } }));
  const vistos = new Set<string>(), achados: Achado[] = []; let falhas = 0;
  for (const { p, id } of liga) {
    const o = det.get(id); if (o?.withdrawn) continue; const nomes = [id, ...(o?.aliases ?? [])], ch = `${p.nome}@${p.versao}|`; if (nomes.some((n) => vistos.has(ch + n))) continue; nomes.forEach((n) => vistos.add(ch + n)); falhas++;
    // aviso de pacote malicioso (MAL-) é sempre crítico
    const sev: Sev = id.startsWith("MAL-") ? "critica" : G[String(o?.database_specific?.severity ?? "").toUpperCase()] ?? "media", f = o ? correcao(o, p) : undefined, cve = nomes.find((n) => n.startsWith("CVE-")) ?? id;
    achados.push({ r: `pacote-${sev}`, onde: `${p.nome} ${p.versao}`, trecho: `${cve}${f ? `, corrigida em ${f}` : ", sem correção publicada"}`, det: `${p.direto ? "Você instalou este pacote" : "Veio junto com outro pacote"}, em ${p.onde}.${p.aprox ? " A versão é a mínima do package.json: envie o package-lock.json para a versão exata." : ""}${o?.summary ? ` No original: ${o.summary.slice(0, 200)}` : ""}`, link: `https://osv.dev/vulnerability/${id}` });
  }
  const ord = ["critica", "alta", "media", "baixa"]; achados.sort((a, b) => ord.indexOf(a.r.slice(7)) - ord.indexOf(b.r.slice(7)) || a.onde.localeCompare(b.onde));
  return { total: ps.length, diretos: ps.filter((p) => p.direto).length, comFalha: new Set(achados.map((a) => a.onde)).size, falhas, achados: achados.slice(0, 300), cortou: achados.length > 300 ? `Mostramos 300 de ${achados.length} falhas, das mais graves às mais leves.` : ids.length > ler.length ? "Parte das falhas ficou sem o detalhe, porque a lista é muito longa." : undefined };
}
