/** Brechas conhecidas em uma política de conteúdo. Roda no servidor e no navegador. */
export function cspFraca(csp: string): string[] {
  const d = new Map(csp.split(";").map((x) => x.trim().split(/\s+/)).filter((x) => x[0]).map(([k, ...v]) => [k.toLowerCase(), v])), s = d.get("script-src-elem") ?? d.get("script-src") ?? d.get("default-src"), f: string[] = [];
  if (!s) return ["Não há regra para scripts (script-src ou default-src)"]; const nonce = s.some((v) => /^'(?:nonce-|sha\d{3}-)/.test(v));
  if (s.includes("'unsafe-inline'") && !nonce && !s.includes("'strict-dynamic'")) f.push("Aceita script escrito na página ('unsafe-inline')"); if (s.includes("'unsafe-eval'")) f.push("Aceita texto virando código ('unsafe-eval')");
  if (s.some((v) => ["*", "http:", "https:", "data:"].includes(v)) && !s.includes("'strict-dynamic'")) f.push("Aceita script de qualquer endereço"); if (!d.has("object-src") && !d.get("default-src")?.includes("'none'") && !d.get("default-src")?.includes("'self'")) f.push("Não limita object-src"); return f;
}
