/** Baixa um repositório público do GitHub e devolve os arquivos de texto. Nada é gravado em disco. */
import { createGunzip } from "node:zlib"; import { Readable } from "node:stream"; import { Recusa } from "./saida"; import { serve, TETO_ARQ, type Arquivo } from "./codigo";
export function limpaRepo(v: unknown) { const m = /^(?:https?:\/\/(?:www\.)?github\.com\/)?([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))\/([\w.-]{1,100}?)(?:\.git)?\/?$/.exec(String(v ?? "").trim()); if (!m || /^\.+$/.test(m[2])) throw new Recusa("Escreva o repositório como dono/nome ou cole o endereço do GitHub."); return `${m[1]}/${m[2]}`; }
const LOCK = /(?:^|\/)(?:package-lock\.json|pnpm-lock\.yaml|yarn\.lock|composer\.lock)$/;
export const util = (n: string) => LOCK.test(n) && !/node_modules\//.test(n) ? 6e6 : serve(n) ? TETO_ARQ : 0;
export async function baixaRepo(repo: string, teto = 40e6): Promise<{ arquivos: Arquivo[]; cortou?: string }> {
  const r = await fetch(`https://codeload.github.com/${limpaRepo(repo)}/tar.gz/HEAD`, { signal: AbortSignal.timeout(60000), redirect: "error", headers: { "user-agent": "CyberGuardBot/2.0" } }).catch(() => null);
  if (!r) throw new Recusa("O GitHub não respondeu. Tente de novo em instantes."); if (r.status === 404) throw new Recusa("Não achei este repositório. Ele precisa ser público."); if (!r.ok || !r.body) throw new Recusa(`O GitHub respondeu com o código ${r.status}.`);
  const arquivos: Arquivo[] = []; let resto: Buffer = Buffer.alloc(0), total = 0, soma = 0, longo = "", atual: { nome: string; falta: number; pad: number; partes: Buffer[] | null } | null = null, cortou: string | undefined;
  const g = Readable.fromWeb(r.body as never).pipe(createGunzip());
  try {
    fora: for await (const d of g) {
      total += (d as Buffer).length; if (total > 400e6) { cortou = "O repositório é muito grande. Lemos só o começo."; break; } resto = resto.length ? Buffer.concat([resto, d as Buffer]) : (d as Buffer);
      for (;;) {
        if (atual) { const n = Math.min(atual.falta, resto.length); if (n) { atual.partes?.push(Buffer.from(resto.subarray(0, n))); atual.falta -= n; resto = resto.subarray(n); } if (atual.falta) break; if (resto.length < atual.pad) break; resto = resto.subarray(atual.pad); if (atual.partes) { const b = Buffer.concat(atual.partes); if (atual.nome === "\u0000pax") longo = /\d+ path=([^\n]+)\n/.exec(b.toString("utf8"))?.[1] ?? ""; else if (atual.nome === "\u0000longo") longo = b.toString("utf8").replace(/\0.*$/s, ""); else { arquivos.push({ nome: atual.nome, texto: b.toString("utf8") }); soma += b.length; if (soma > teto || arquivos.length >= 6000) { cortou = "O repositório passou do limite. Lemos os primeiros arquivos."; break fora; } } } atual = null; }
        if (resto.length < 512) break; const c = resto.subarray(0, 512); resto = resto.subarray(512); if (c[0] === 0) continue; const z = (a: number, b: number) => c.subarray(a, b).toString("utf8").replace(/\0.*$/s, ""), tam = parseInt(z(124, 136).trim() || "0", 8) || 0, tipo = String.fromCharCode(c[156]), pre = z(345, 500), nome = (longo || (pre ? pre + "/" : "") + z(0, 100)).replace(/^[^/]+\//, ""), pad = (512 - (tam % 512)) % 512;
        if (tipo === "x" || tipo === "L") { atual = { nome: tipo === "x" ? "\u0000pax" : "\u0000longo", falta: tam, pad, partes: tam < 1e6 ? [] : null }; continue; } longo = ""; atual = { nome, falta: tam, pad, partes: (tipo === "0" || tipo === "\0") && tam && tam <= util(nome) ? [] : null };
      }
    }
  } finally { g.destroy(); }
  if (!arquivos.length) throw new Recusa("O repositório não tem arquivos de texto para ler."); return { arquivos, cortou };
}
