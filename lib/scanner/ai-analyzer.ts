/**
 * AI-powered analysis engine.
 * Supports both Anthropic (Claude) and OpenRouter (any compatible model).
 *
 * Provider selection via ScanConfig.aiProvider:
 *   "anthropic"  → uses @anthropic-ai/sdk directly (requires ANTHROPIC_API_KEY)
 *   "openrouter" → uses OpenRouter REST API (requires OPENROUTER_API_KEY)
 */

import fs   from "fs";
import path from "path";
import { uuid } from "@/lib/uuid";
import type { Finding, ScanConfig } from "../types";

// ── Constants ─────────────────────────────────────────────────────────────────

const ANTHROPIC_DEFAULT_MODEL  = "claude-sonnet-4-6";
const OPENROUTER_DEFAULT_MODEL = process.env.OPENROUTER_MODEL ?? "minimax/minimax-m2.5:free";
const DEFAULT_TOKENS           = 4096;

// ── System prompt ─────────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are CyberGuard AI, an expert penetration tester and secure code reviewer. You specialize in OWASP Top 10, Next.js/Node.js security, API authentication flaws, and cryptographic weaknesses.

When analyzing code, respond ONLY with a valid JSON array of findings. Each finding must follow this exact schema:
[
  {
    "severity": "critical" | "high" | "medium" | "low" | "info",
    "category": string,
    "title": string,
    "description": string,
    "remediation": string,
    "owasp": string,
    "cwe": string,
    "cvss": number,
    "file": string | null,
    "line": number | null,
    "snippet": string | null
  }
]

Be precise. Only report real security vulnerabilities. Do NOT include style issues or warnings. If nothing found, return [].`;

// ── Types ─────────────────────────────────────────────────────────────────────

interface AiRawFinding {
  severity:    string;
  category:    string;
  title:       string;
  description: string;
  remediation: string;
  owasp:       string;
  cwe:         string;
  cvss:        number;
  file?:       string | null;
  line?:       number | null;
  snippet?:    string | null;
}

// ── Unified chat function ─────────────────────────────────────────────────────

async function callAi(
  config:     ScanConfig,
  userPrompt: string,
): Promise<string> {
  const provider  = config.aiProvider ?? "anthropic";
  const maxTokens = config.aiMaxTokens || DEFAULT_TOKENS;

  // ── OpenRouter (OpenAI-compatible) ─────────────────────────────────────────
  if (provider === "openrouter") {
    const apiKey = config.aiApiKey
      || process.env.OPENROUTER_API_KEY;

    if (!apiKey) throw new Error("OPENROUTER_API_KEY not set");

    const model = config.aiModel || OPENROUTER_DEFAULT_MODEL;

    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method:  "POST",
      headers: {
        "Authorization":    `Bearer ${apiKey}`,
        "Content-Type":     "application/json",
        "HTTP-Referer":     "https://cyberguard-ai.local",
        "X-Title":          "CyberGuard AI Security Scanner",
      },
      body: JSON.stringify({
        model,
        max_tokens: maxTokens,
        temperature: 0.1,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user",   content: userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      const err = await res.text().catch(() => res.statusText);
      throw new Error(`OpenRouter API error ${res.status}: ${err}`);
    }

    const data = await res.json() as {
      choices?: { message?: { content?: string } }[];
      error?:   { message?: string };
    };

    if (data.error?.message) throw new Error(data.error.message);
    return data.choices?.[0]?.message?.content ?? "";
  }

  // ── Anthropic (native SDK) ─────────────────────────────────────────────────
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const apiKey = config.aiApiKey || process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY not set");

  const client = new Anthropic({ apiKey });
  const model  = config.aiModel || ANTHROPIC_DEFAULT_MODEL;

  const msg = await client.messages.create({
    model,
    max_tokens: maxTokens,
    system:     SYSTEM_PROMPT,
    messages:   [{ role: "user", content: userPrompt }],
  });

  return msg.content[0].type === "text" ? msg.content[0].text : "";
}

// ── JSON parser ───────────────────────────────────────────────────────────────

function parseFindings(raw: string): AiRawFinding[] {
  // Extract first JSON array from the response
  const match = raw.match(/\[[\s\S]*\]/);
  if (!match) return [];
  try {
    return JSON.parse(match[0]) as AiRawFinding[];
  } catch {
    return [];
  }
}

function toFinding(r: AiRawFinding): Finding {
  const valid = ["critical", "high", "medium", "low", "info"];
  return {
    id:          uuid(),
    severity:    (valid.includes(r.severity) ? r.severity : "medium") as Finding["severity"],
    category:    r.category    || "AI Analysis",
    title:       r.title       || "Unnamed Finding",
    description: r.description || "",
    remediation: r.remediation || "",
    owasp:       r.owasp       || "",
    cwe:         r.cwe         || "",
    cvss:        r.cvss        || 0,
    file:        r.file        ?? undefined,
    line:        r.line        ?? undefined,
    snippet:     r.snippet     ?? undefined,
    status:      "open",
    source:      "ai",
  };
}

// ── File collectors ───────────────────────────────────────────────────────────

function readSensitiveFiles(localPath: string): { file: string; content: string }[] {
  const targets = [
    "middleware.ts", "middleware.js",
    "next.config.mjs", "next.config.js",
    "lib/api-auth.ts", "lib/auth.ts",
    "app/api/auth/[...nextauth]/route.ts",
    "pages/api/auth/[...nextauth].ts",
  ];

  const results: { file: string; content: string }[] = [];

  for (const rel of targets) {
    const full = path.join(localPath, rel);
    if (!fs.existsSync(full)) continue;
    try {
      const content = fs.readFileSync(full, "utf-8");
      if (content.length < 30000) results.push({ file: rel, content });
    } catch { /* skip */ }
  }

  // Grab first 8 admin API routes
  const adminDir = path.join(localPath, "app", "api", "admin");
  if (fs.existsSync(adminDir)) {
    try {
      for (const entry of fs.readdirSync(adminDir, { withFileTypes: true })) {
        if (results.length >= 12) break;
        if (!entry.isDirectory()) continue;
        const routeFile = path.join(adminDir, entry.name, "route.ts");
        if (!fs.existsSync(routeFile)) continue;
        try {
          const content = fs.readFileSync(routeFile, "utf-8").substring(0, 3000);
          results.push({ file: `app/api/admin/${entry.name}/route.ts`, content });
        } catch { /* skip */ }
      }
    } catch { /* skip */ }
  }

  return results;
}

function collectApiRoutes(
  localPath: string,
  exclude:   Set<string>,
): { file: string; content: string }[] {
  const results: { file: string; content: string }[] = [];
  const apiDir = path.join(localPath, "app", "api");
  if (!fs.existsSync(apiDir)) return results;

  function walk(dir: string) {
    if (results.length >= 8) return;
    try {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) { walk(full); continue; }
        if (entry.name !== "route.ts" && entry.name !== "route.js") continue;
        const rel = path.relative(localPath, full);
        if (exclude.has(rel)) continue;
        try {
          const content = fs.readFileSync(full, "utf-8");
          if (content.length < 20000) results.push({ file: rel, content });
        } catch { /* skip */ }
      }
    } catch { /* skip */ }
  }
  walk(apiDir);
  return results;
}

// ── Sub-analyses ──────────────────────────────────────────────────────────────

async function analyzeAuthConfig(
  files:  { file: string; content: string }[],
  config: ScanConfig,
): Promise<AiRawFinding[]> {
  if (files.length === 0) return [];

  const codeBlock = files
    .map(({ file, content }) => `// === ${file} ===\n${content}`)
    .join("\n\n")
    .substring(0, 60000);

  const prompt = `Analyze this authentication and middleware configuration for security vulnerabilities. Focus on:
1. Missing auth guards on API routes
2. Middleware scope gaps (pages vs API routes)
3. JWT/session handling weaknesses
4. Admin endpoint exposure
5. Cookie security attributes

Code to analyze:
\`\`\`typescript
${codeBlock}
\`\`\`

Return a JSON array of findings only.`;

  const raw = await callAi(config, prompt);
  return parseFindings(raw);
}

async function analyzeApiRoutes(
  routes: { file: string; content: string }[],
  config: ScanConfig,
): Promise<AiRawFinding[]> {
  if (routes.length === 0) return [];

  const codeBlock = routes
    .map(({ file, content }) => `// === ${file} ===\n${content}`)
    .join("\n\n---\n\n")
    .substring(0, 60000);

  const prompt = `Review these API route handlers for security issues not caught by basic pattern matching. Look for:
1. Logic flaws in authorization (IDOR, missing ownership checks)
2. Mass assignment vulnerabilities
3. Input validation gaps
4. Business logic flaws
5. Insecure direct database access

\`\`\`typescript
${codeBlock}
\`\`\`

Return a JSON array of findings only. If nothing found, return [].`;

  const raw = await callAi(config, prompt);
  return parseFindings(raw);
}

async function analyzeAttackChains(
  existing: Finding[],
  config:   ScanConfig,
): Promise<AiRawFinding[]> {
  const criticals = existing
    .filter((f) => f.severity === "critical" || f.severity === "high")
    .slice(0, 6);

  if (criticals.length === 0) return [];

  const summary = criticals
    .map((f) => `- [${f.severity.toUpperCase()}] ${f.title}: ${f.description.substring(0, 120)}`)
    .join("\n");

  const prompt = `Given these critical/high vulnerabilities in a Next.js application, identify additional attack chains or secondary vulnerabilities that arise from combining them:

${summary}

Return a JSON array of ADDITIONAL combined-attack findings. If nothing additional, return [].`;

  const raw = await callAi(config, prompt);
  return parseFindings(raw);
}

// ── Main AI analyzer ──────────────────────────────────────────────────────────

export async function analyzeWithAi(
  config:   ScanConfig,
  existing: Finding[],
  onFinding: (f: Finding) => void,
  onLog:     (msg: string) => void,
): Promise<Finding[]> {
  const provider = config.aiProvider ?? "anthropic";
  const hasKey   =
    provider === "openrouter"
      ? !!(config.aiApiKey || process.env.OPENROUTER_API_KEY)
      : !!(config.aiApiKey || process.env.ANTHROPIC_API_KEY);

  if (!hasKey) {
    onLog(`[ai] No API key for provider "${provider}" — skipping AI analysis`);
    onLog(`[ai] Set ${provider === "openrouter" ? "OPENROUTER_API_KEY" : "ANTHROPIC_API_KEY"} in .env.local`);
    return [];
  }

  const model = config.aiModel ||
    (provider === "openrouter" ? OPENROUTER_DEFAULT_MODEL : ANTHROPIC_DEFAULT_MODEL);

  onLog(`[ai] Provider: ${provider} — Model: ${model}`);

  const allFindings: Finding[] = [];

  const emit = (raw: AiRawFinding[], label: string) => {
    for (const r of raw) {
      const f = toFinding(r);
      allFindings.push(f);
      onFinding(f);
      onLog(`[ai] ${f.severity.toUpperCase()} — ${f.title} (${label})`);
    }
  };

  // 1. Auth config & middleware analysis
  if (config.localPath) {
    onLog("[ai] Analyzing auth configuration and middleware...");
    try {
      const files = readSensitiveFiles(config.localPath);
      const raw   = await analyzeAuthConfig(files, config);
      emit(raw, "auth");
    } catch (err) {
      onLog(`[ai] Auth analysis error: ${String(err)}`);
    }

    // 2. Deep API route analysis
    onLog("[ai] Deep-scanning API routes for logic flaws...");
    try {
      const excluded = new Set(existing.map((f) => f.file ?? ""));
      const routes   = collectApiRoutes(config.localPath, excluded);
      const raw      = await analyzeApiRoutes(routes, config);
      emit(raw, "routes");
    } catch (err) {
      onLog(`[ai] API route analysis error: ${String(err)}`);
    }
  }

  // 3. Attack chain correlation
  onLog("[ai] Analyzing attack chains...");
  try {
    const raw = await analyzeAttackChains([...existing, ...allFindings], config);
    emit(raw, "chains");
  } catch (err) {
    onLog(`[ai] Attack chain analysis error: ${String(err)}`);
  }

  onLog(`[ai] Analysis complete — ${allFindings.length} findings.`);
  return allFindings;
}
