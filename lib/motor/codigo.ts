/**
 * Leitura de código por padrões. Não usa rede nem servidor: a página pública roda este arquivo no navegador.
 * Padrão acha indício, não prova. Por isso cada achado leva a linha, para a pessoa conferir.
 */
import type { Achado } from "../regras";
export type Arquivo = { nome: string; texto: string };
type P = { r: string; ext?: RegExp; re: RegExp; nao?: RegExp; comentario?: boolean };
const JS = /\.(?:[cm]?[jt]sx?|vue|svelte|astro)$/i, PY = /\.py$/i, PHP = /\.(?:php|phtml)$/i, HTML = /\.(?:html?|vue|svelte|ejs|hbs|twig|blade\.php|jinja2?|j2|njk|erb)$/i, CONF = /\.(?:ya?ml|json|toml|ini|conf|cfg|properties|env)$/i, SHELL = /(?:\.(?:sh|bash|zsh|ya?ml)|dockerfile[^/]*)$/i, SQL = /\.sql$/i, DOCKER = /(?:^|\/)(?:[^/]*\.)?dockerfile[^/]*$/i, FLUXO = /(?:^|\/)\.github\/workflows\/[^/]+\.ya?ml$/i;
const VEM = String.raw`(?:req|request|ctx|context)\s*\.\s*(?:body|query|params|headers|cookies|args|form|values|GET|POST|url)|searchParams\.get|\$_(?:GET|POST|REQUEST|COOKIE)`;
const COM = String.raw`(?:select\s[^"'\x60]{1,300}?\sfrom\s|insert\s+into\s|update\s+[\w."]{1,80}\s+set\s|delete\s+from\s)`;
const x = (s: string, f = "i") => new RegExp(s, f);
const PADROES: P[] = [
  { r: "sql-junta", re: x(String.raw`"\s*${COM}[^"]{0,400}"\s*(?:\+|\.)\s*[$\w(]`) }, { r: "sql-junta", re: x(String.raw`'\s*${COM}[^']{0,400}'\s*(?:\+|\.)\s*[$\w(]`) },
  { r: "sql-junta", ext: PY, re: x(String.raw`\b[rb]?f["']{1,3}\s*${COM}[^\n]{0,300}\{`) }, { r: "sql-junta", ext: PY, re: x(String.raw`["']\s*${COM}[^\n]{0,300}["']\s*(?:%\s*[\w(]|\.format\()`) },
  { r: "sql-junta", ext: PHP, re: x(String.raw`"\s*${COM}[^"]{0,400}\$[a-z_]`) },
  { r: "nosql-direto", ext: JS, re: /\.(?:find|findOne|findOneAndUpdate|updateOne|updateMany|deleteOne|deleteMany)\s*\(\s*(?:req|request)\.(?:body|query)\b/ },
  { r: "comando", ext: JS, re: x(String.raw`\b(?:exec|execSync|spawn|spawnSync)\s*\([^)]{0,200}(?:${VEM})`, "") }, { r: "comando", ext: JS, re: /\b(?:exec|execSync)\s*\(\s*`[^`]{0,300}\$\{/ },
  { r: "comando", ext: PY, re: /\bos\.(?:system|popen)\s*\(\s*(?:f["']|[^)"']{0,80}["'][^"']*["']\s*(?:\+|%)|request)/ }, { r: "comando", ext: PY, re: /\bsubprocess\.\w+\([^\n]{0,300}shell\s*=\s*True/ },
  { r: "comando", ext: PHP, re: /\b(?:system|exec|shell_exec|passthru|popen|proc_open)\s*\([^)]{0,200}\$/, nao: /escapeshell/ },
  { r: "eval", ext: x(`${JS.source}|${PY.source}|${PHP.source}`), re: /(?:^|[^\w.$"'])(?:eval|exec)\s*\(\s*(?!["'`)])[\w$(]/, nao: /\b(?:def|function|child_process|execSync|async)\b|\.exec\(/ }, { r: "eval", ext: JS, re: /\bnew\s+Function\s*\(\s*[^)\s]/ },
  { r: "html-direto", ext: x(`${JS.source}|${HTML.source}`), re: /\.(?:innerHTML|outerHTML)\s*\+?=\s*(?!=)(?!\s*(?:["'`][^$"'`]*["'`]\s*;?\s*$|DOMPurify))/, nao: /sanitize|DOMPurify|escape/i }, { r: "html-direto", ext: x(`${JS.source}|${HTML.source}`), re: /\bdocument\.write(?:ln)?\s*\(\s*(?!["'`][^"'`+$]*["'`]\s*\))/ }, { r: "html-direto", ext: JS, re: /\.insertAdjacentHTML\s*\([^,]{1,40},\s*(?!["'][^"']*["']\s*\))/, nao: /sanitize|DOMPurify|escape/i },
  { r: "react-html", ext: JS, re: /dangerouslySetInnerHTML\s*=\s*\{/, nao: /sanitize|DOMPurify|JSON\.stringify/i },
  { r: "modelo-sem-escape", ext: HTML, re: /\{\{[^}]{1,120}\|\s*(?:safe|raw)\b|\{!!\s*\$|<%-(?!\s*include)|\bv-html\s*=|\{@html\s/ }, { r: "modelo-sem-escape", ext: PY, re: /\b(?:mark_safe|Markup)\s*\(\s*(?!["'][^"']*["']\s*\))/ },
  { r: "php-eco", ext: PHP, re: /(?:\becho\b|\bprint\b|<\?=)[^;]{0,200}\$_(?:GET|POST|REQUEST|COOKIE)/, nao: /htmlspecialchars|htmlentities|intval|\(int\)|filter_/ },
  { r: "desserializa", ext: PY, re: /\b(?:c?pickle|dill|shelve|marshal)\.loads?\s*\(/i }, { r: "desserializa", ext: PHP, re: /\bunserialize\s*\(\s*\$/, nao: /allowed_classes/ }, { r: "desserializa", ext: /\.java$/i, re: /\bnew\s+ObjectInputStream\s*\(/ },
  { r: "yaml-solto", ext: PY, re: /\byaml\.(?:load|unsafe_load|full_load)\s*\(/, nao: /SafeLoader/ },
  { r: "caminho", re: x(String.raw`\b(?:readFile|readFileSync|createReadStream|writeFile|writeFileSync|sendFile|unlink|unlinkSync|send_file|file_get_contents|fopen|include|require_once|include_once|open)\s*\(?[^);]{0,120}(?:${VEM})`, ""), nao: /basename|secure_filename|realpath/ },
  { r: "ssrf", re: x(String.raw`\b(?:fetch|axios(?:\.\w+)?|got|urlopen|requests\.\w+|curl_init|httpx\.\w+)\s*\(\s*(?:${VEM})`, "") },
  { r: "redireciona", re: x(String.raw`\b(?:redirect|sendRedirect)\s*\(\s*(?:\d+\s*,\s*)?(?:${VEM})`, "") }, { r: "redireciona", ext: PHP, re: /header\s*\(\s*["']Location:\s*["']\s*\.\s*\$_(?:GET|POST|REQUEST)/i }, { r: "redireciona", ext: JS, re: /\blocation(?:\.href)?\s*=\s*(?:new\s+URLSearchParams\([^)]*\)|\w*[pP]arams)\.get\(/ },
  { r: "jwt-none", re: /\b(?:alg|algorithms?)["']?\s*[:=]\s*\[?\s*["']none["']/i }, { r: "jwt-sem-conferir", ext: PY, re: /["']verify_signature["']\s*:\s*False|\bjwt\.decode\([^\n]*\bverify\s*=\s*False/ }, { r: "jwt-sem-conferir", ext: JS, re: /\bjwt\.decode\s*\(/ },
  { r: "cors-livre", re: /Access-Control-Allow-Origin["']?\s*[,:=]?\s*["']?\s*\*/i }, { r: "cors-livre", ext: JS, re: /\bcors\s*\(\s*\)|\borigin\s*:\s*(?:["']\*["']|true\b)/ }, { r: "cors-livre", ext: PY, re: /\b(?:allow_origins\s*=\s*\[\s*["']\*["']|CORS_(?:ALLOW_ALL_ORIGINS|ORIGIN_ALLOW_ALL)\s*=\s*True)/ },
  { r: "cookie-solto", ext: JS, re: /\bres\.cookie\s*\([^)]{1,300}\)/, nao: /httpOnly\s*:\s*true/ }, { r: "cookie-solto", re: /\b(?:httpOnly|http_only|SESSION_COOKIE_(?:HTTPONLY|SECURE))["']?\s*[:=]\s*(?:false|False)\b/ },
  { r: "guarda-token", ext: x(`${JS.source}|${HTML.source}`), re: /\b(?:local|session)Storage\.setItem\s*\(\s*["'`][^"'`]{0,40}(?:token|jwt|senha|password|secret)/i },
  { r: "autorizacao-pendente", re: /(?:\/\/|#|\/\*|<!--)\s*(?:TODO|FIXME|HACK|XXX|FALTA)\b[^\n]{0,120}\b(?:auth|autentic|autoriz|permiss|login|valida[rç]|protege|verify|admin)/i, comentario: true },
  { r: "csrf-desligado", re: /@csrf_exempt\b|\bcsrf\s*\(\s*\)\s*\.\s*disable\s*\(|\bWTF_CSRF_ENABLED\s*=\s*False|\bcsrfProtection\s*[:=]\s*false|skip_before_action\s+:verify_authenticity_token/i },
  { r: "banco-aberto", ext: SQL, re: /\b(?:using|with\s+check)\s*\(\s*true\s*\)/i, nao: /\bto\s+(?:service_role|authenticated|\w+_app)\b/i }, { r: "banco-aberto", ext: SQL, re: /\bdisable\s+row\s+level\s+security\b/i }, { r: "banco-aberto", re: /allow\s+read\s*,\s*write\s*:\s*if\s+true/ },
  { r: "resumo-fraco", re: /\bcreateHash\s*\(\s*["'](?:md5|sha1)["']|\bhashlib\.(?:md5|sha1)\s*\(|\bMessageDigest\.getInstance\s*\(\s*["'](?:MD5|SHA-?1)["']/i }, { r: "resumo-fraco", ext: PHP, re: /(?:^|[^\w>$])(?:md5|sha1)\s*\(/ },
  { r: "cifra-fraca", re: /["'](?:des(?:-ede3?)?(?:-(?:cbc|ecb|cfb|ofb))?|rc4|aes-\d{3}-ecb)["']|\bAES\.MODE_ECB\b|\bCipher\.getInstance\s*\(\s*["'](?:DES|RC4|AES\/ECB|AES["'])/i },
  { r: "sorteio-fraco", ext: JS, re: /(?:token|senha|password|secret|segredo|codigo|otp|sess(?:ion|ao)|chave|nonce)\w*\s*[:=][^;\n]{0,80}Math\.random\s*\(/i }, { r: "sorteio-fraco", ext: PY, re: /(?:token|senha|password|secret|segredo|codigo|otp|session|chave)\w*\s*=[^\n]{0,80}\brandom\.(?:random|randint|choice|choices)\s*\(/i },
  { r: "certificado-ignorado", re: /\brejectUnauthorized\s*:\s*false|NODE_TLS_REJECT_UNAUTHORIZED["']?\s*\]?\s*=\s*["']?0|\bCURLOPT_SSL_VERIFYPEER\s*(?:,|=>)\s*(?:false|0)|\bInsecureSkipVerify\s*:\s*true|\b_create_unverified_context\b/ }, { r: "certificado-ignorado", ext: PY, re: /\b(?:requests|httpx|session|client)\b[^\n]{0,200}\bverify\s*=\s*False/i }, { r: "certificado-ignorado", ext: SHELL, re: /\bcurl\b[^\n|]{0,160}\s(?:-k|--insecure)\b/ },
  { r: "erro-na-tela", ext: JS, re: /\b(?:res(?:\.status\([^)]*\))?\.(?:json|send)|Response\.json)\s*\([^)]{0,120}\b(?:err|error|e)\s*(?:\.\s*(?:message|stack)|\))/ }, { r: "erro-na-tela", ext: PY, re: /\breturn\b[^\n]{0,80}(?:traceback\.format_exc|str\s*\(\s*(?:e|err|exc)\s*\))/ }, { r: "erro-na-tela", ext: PHP, re: /\becho\b[^;]{0,60}->getMessage\s*\(|display_errors["']?\s*,\s*["']?(?:1|on)/i },
  { r: "depuracao", ext: PY, re: /\bapp\.run\s*\([^)]{0,200}\bdebug\s*=\s*True|^\s*DEBUG\s*=\s*True/ }, { r: "depuracao", ext: CONF, re: /^\s*APP_DEBUG\s*=\s*true/i },
  { r: "segredo-no-registro", re: /\b(?:console\.(?:log|info|debug|error)|logger?\.\w+|logging\.\w+|print|error_log)\s*\([^)\n]{0,160}\b(?:senha|password|passwd|secret|token|api_?key|authorization)\b(?!\s*["'`]\s*\))/i, nao: /["'`][^"'`]*(?:senha|password|token|secret|key)[^"'`$]*["'`]\s*\)/i },
  { r: "docker-ultima", ext: DOCKER, re: /^\s*FROM\s+(?!scratch\b)(?!\$)(?:--platform=\S+\s+)?(?:[^\s:@]+|[^\s@]+:latest)(?:\s+AS\s+\S+)?\s*$/i },
  { r: "script-da-rede", ext: SHELL, re: /\b(?:curl|wget)\b[^\n]{0,300}\|\s*(?:sudo\s+)?(?:ba|z|da)?sh\b/ },
  { r: "acao-solta", ext: FLUXO, re: /\buses:\s*(?!\.\/|docker:)(?!(?:actions|github)\/)[\w./-]+@(?![0-9a-f]{40}\b)\S+/ },
  { r: "segredo-publico", re: /\b(?:NEXT_PUBLIC|VITE|REACT_APP|PUBLIC|EXPO_PUBLIC|NUXT_PUBLIC)_[A-Z0-9_]*(?:SECRET|SERVICE_ROLE|PRIVATE_KEY|PASSWORD|SENHA)[A-Z0-9_]*\s*[=:]/ },
];
/** Formatos conhecidos de chave: o nome do serviço ajuda a pessoa a saber onde revogar. */
const CHAVES: [string, RegExp][] = [["AWS", /\bAKIA[0-9A-Z]{16}\b/g], ["GitHub", /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{50,})/g], ["GitLab", /\bglpat-[\w-]{20,}/g], ["Stripe", /\b[sr]k_live_[A-Za-z0-9]{20,}/g], ["Slack", /\bxox[abprs]-[A-Za-z0-9-]{20,}/g], ["Google", /\bAIza[\w-]{35}/g], ["Anthropic", /\bsk-ant-[\w-]{30,}/g], ["OpenAI", /\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_]{40,}/g], ["OpenRouter", /\bsk-or-v1-[0-9a-f]{40,}/g], ["NVIDIA", /\bnvapi-[\w-]{40,}/g], ["SendGrid", /\bSG\.[\w-]{20,24}\.[\w-]{40,46}/g], ["npm", /\bnpm_[A-Za-z0-9]{36}\b/g], ["Telegram", /\b\d{8,10}:AA[\w-]{33}\b/g], ["Mercado Pago", /\bAPP_USR-\d{10,}-\d{6}-[0-9a-f]{32}-\d+/g]];
const URLB = /\b((?:postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|redis|amqp)s?:\/\/[^\s:"'`/@]{1,80}:)([^\s"'`@]{3,120})(@)/gi;
const SENHA = /\b((?:[\w-]{0,30}[_-])?(?:senha|password|passwd|pwd|secret|segredo|api[_-]?key|apikey|token|client[_-]?secret|private[_-]?key)(?:[_-]\w{1,20})?["']?\s*(?:[:=]|=>)\s*)(["'`])([^"'`\s]{6,200})\2/gi;
const FALSO = /exemplo|example|xxx|\*{3}|<[^>]+>|\$\{|\{\{|your[-_ ]|sua[-_ ]|seu[-_ ]|changeme|placeholder|dummy|test(?:e|ing)?$|^(?:test|teste)|^(?:password|senha|secret|token|string|text|undefined|null|true|false|required)$|process\.env|os\.environ|^[a-z]+(?:[-_.][a-z]+)*$/i;
const JWT = /\beyJ[\w-]{10,}\.(eyJ[\w-]{10,})\.[\w-]{10,}/g;
const papel = (p: string) => { try { return String(JSON.parse(atob(p.replace(/-/g, "+").replace(/_/g, "/"))).role ?? ""); } catch { return ""; } };
const tapa = (s: string) => s.slice(0, Math.min(4, Math.floor(s.length / 4))) + "••••••";
/** Tira do trecho tudo que parece segredo. Nada disso é guardado nem mostrado. */
export function limpa(l: string) { let s = l; for (const [, re] of CHAVES) s = s.replace(re, tapa); return s.replace(JWT, tapa).replace(URLB, (_, a, _b, c) => `${a}••••••${c}`).replace(SENHA, (_, a, q) => `${a}${q}••••••${q}`).replace(/((?:senha|password|secret|token|key)\w*\s*=\s*)[^\s"'`]{6,}/gi, (m, a) => (/[(.]|process|env/.test(m.slice(a.length)) ? m : `${a}••••••`)); }
const FORA = /(?:^|\/)(?:node_modules|vendor|\.git|dist|build|\.next|out|coverage|\.venv|venv|__pycache__|target|\.turbo|\.cache)\//, NAO = /(?:\.min\.(?:js|css)|\.map|\.lock|-lock\.(?:json|yaml)|\.(?:png|jpe?g|gif|webp|avif|ico|svg|pdf|zip|gz|tgz|rar|7z|mp[34]|mov|woff2?|ttf|otf|eot|exe|dll|so|dylib|class|jar|pyc|db|sqlite3?|wasm|bin|docx?|xlsx?|pptx?))$/i, EXEMPLO = /\.(?:example|exemplo|sample|template|dist)$/i, PROVA = /(?:^|\/)(?:tests?|testes|__tests__|spec|fixtures|mocks?|exemplos?|examples?|docs?)\/|\.(?:test|spec)\.\w+$/i;
export const serve = (nome: string) => !FORA.test(nome) && !NAO.test(nome);
export const TETO_ARQ = 400_000;
export type Lido = { arquivos: number; linhas: number; pulados: number; achados: Achado[]; linguas: [string, number][]; cortou?: string };
const NOMES: Record<string, string> = { js: "JavaScript", mjs: "JavaScript", cjs: "JavaScript", jsx: "JavaScript", ts: "TypeScript", tsx: "TypeScript", py: "Python", php: "PHP", java: "Java", html: "HTML", css: "CSS", sql: "SQL", yml: "YAML", yaml: "YAML", json: "JSON", sh: "Shell", go: "Go", rb: "Ruby", cs: "C#", c: "C", cpp: "C++", rs: "Rust", kt: "Kotlin", vue: "Vue", svelte: "Svelte", md: "Texto", aft: "Aft", dart: "Dart", swift: "Swift" };
export const lingua = (n: string) => (DOCKER.test(n) ? "Docker" : NOMES[n.split(".").pop()!.toLowerCase()] ?? "Outros");
export function leCodigo(lista: Arquivo[], prazo = 20000): Lido {
  const t0 = Date.now(), achados: Achado[] = [], ling = new Map<string, number>(), vezes = new Map<string, number>(); let linhas = 0, arquivos = 0, pulados = 0, cortou: string | undefined;
  const acha = (r: string, onde: string, linha: number | undefined, trecho: string, det?: string) => { const n = (vezes.get(r) ?? 0) + 1; vezes.set(r, n); if (n <= 60) achados.push({ r, onde, ...(linha ? { linha } : {}), ...(trecho ? { trecho: limpa(trecho.trim()).slice(0, 240) } : {}), ...(det ? { det } : {}) }); };
  for (const { nome, texto } of lista) {
    if (Date.now() - t0 > prazo) { cortou = "O tempo de leitura acabou antes do fim. Envie menos arquivos por vez."; break; }
    if (!serve(nome) || texto.length > TETO_ARQ || texto.includes("\u0000")) { pulados++; continue; }
    const ls = texto.split(/\r?\n/); arquivos++; linhas += ls.length; ling.set(lingua(nome), (ling.get(lingua(nome)) ?? 0) + ls.length);
    const prova = PROVA.test(nome), md = /\.(?:md|mdx|txt|rst)$/i.test(nome), base = nome.split("/").pop()!, exemplo = EXEMPLO.test(base), env = /^\.env(?:\.\w+)*$/.test(base) && !exemplo;
    if (env && /^\s*\w+\s*=\s*\S{6,}/m.test(texto)) acha("env-junto", nome, undefined, "", `${texto.split("\n").filter((l) => /^\s*\w+\s*=\s*\S/.test(l)).length} variáveis preenchidas`);
    if (/-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY/.test(texto) && /-----BEGIN [A-Z ]*PRIVATE KEY[A-Z ]*-----\s*\\?n?\s*[A-Za-z0-9+/=]{30}/.test(texto)) acha("chave-privada", nome, ls.findIndex((l) => l.includes("PRIVATE KEY")) + 1, "-----BEGIN PRIVATE KEY-----");
    if (DOCKER.test(nome) && !/^\s*USER\s+(?!root\b|0\b)/im.test(texto) && /^\s*(?:CMD|ENTRYPOINT)\b/im.test(texto)) acha("docker-raiz", nome, undefined, "");
    // consultas em texto de várias linhas
    if (JS.test(nome) && texto.includes("${")) { const re = /([\w$.]*)`([^`]{1,4000})`/g; let m: RegExpExecArray | null; while ((m = re.exec(texto))) if (m[2].includes("${") && /^\s*(?:select\s[^]*?\sfrom\s|insert\s+into\s|update\s+\S+\s+set\s|delete\s+from\s)/i.test(m[2]) && !/(?:sql|queryRaw|executeRaw|raw)$/i.test(m[1])) acha("sql-junta", nome, texto.slice(0, m.index).split("\n").length, m[2].replace(/\s+/g, " ")); }
    const pads = md || texto.length / ls.length > 160 ? [] : PADROES.filter((p) => !p.ext || p.ext.test(nome));
    for (let i = 0; i < ls.length; i++) {
      const l = ls[i]; if (!l.trim() || l.length > 20000) continue;
      for (const [s, re] of CHAVES) { re.lastIndex = 0; const m = re.exec(l); if (m && !FALSO.test(m[0]) && new Set(m[0]).size > 9) acha("chave-servico", nome, i + 1, l.length > 600 ? m[0] : l, `Formato de chave: ${s}`); }
      JWT.lastIndex = 0; const j = JWT.exec(l); if (j && papel(j[1]) === "service_role") acha("chave-servico", nome, i + 1, j[0], "Chave de serviço do Supabase, que ignora as regras do banco");
      URLB.lastIndex = 0; const b = URLB.exec(l); if (b && !FALSO.test(b[2]) && !/^(?:postgres|root|admin|user|pass)$/i.test(b[2]) && !/localhost|127\.0\.0\.1/.test(l)) acha("banco-na-url", nome, i + 1, l);
      if (l.length > 3000) continue; SENHA.lastIndex = 0; const s = md || prova ? null : SENHA.exec(l);
      if (s && !FALSO.test(s[3]) && /\d|[^\w]/.test(s[3]) && !CHAVES.some(([, re]) => { re.lastIndex = 0; return re.test(l); }) && !/^(?:https?:|\/|#|\.)/.test(s[3])) acha("senha-fixa", nome, i + 1, l);
      const com = /^\s*(?:\/\/|#(?!!)|\*|\/\*|<!--|--\s)/.test(l);
      for (const p of pads) { if ((com && !p.comentario) || (prova && !p.comentario && REGRAS_LEVES.has(p.r))) continue; if (p.re.test(l) && !(p.nao && p.nao.test(l))) acha(p.r, nome, i + 1, l); }
    }
  }
  const unico = new Map<string, Achado>(); for (const a of achados) { const k = `${a.r}|${a.onde}|${a.linha ?? 0}`; if (!unico.has(k)) unico.set(k, a); }
  return { arquivos, linhas, pulados, achados: [...unico.values()], linguas: [...ling].sort((a, b) => b[1] - a[1]), cortou };
}
/** Em pasta de teste, estes padrões quase sempre são de propósito. */
const REGRAS_LEVES = new Set(["html-direto", "resumo-fraco", "sorteio-fraco", "erro-na-tela", "segredo-no-registro", "cors-livre", "certificado-ignorado", "react-html"]);
