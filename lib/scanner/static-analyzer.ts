/**
 * Static code analysis engine.
 * Scans source files using regex patterns + contextual checks.
 */

import fs   from "fs";
import path from "path";
import { uuid } from "@/lib/uuid";
import { PATTERNS } from "./patterns";
import type { Finding, ScanConfig } from "../types";

// ── File walker ───────────────────────────────────────────────────────────────

const DEFAULT_INCLUDE = [
  ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs",
  ".py", ".rb", ".php", ".go", ".java", ".cs",
  ".env", ".yaml", ".yml", ".json", ".toml",
];
const DEFAULT_EXCLUDE = [
  "node_modules", ".git", ".next", "dist", "build",
  "coverage", ".cache", "out", ".vercel", "__pycache__",
];

function* walkFiles(dir: string, excludeDirs: string[]): Generator<string> {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!excludeDirs.includes(entry.name)) yield* walkFiles(full, excludeDirs);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (DEFAULT_INCLUDE.includes(ext)) yield full;
    }
  }
}

// ── Context-aware checks ──────────────────────────────────────────────────────

function extractSnippet(lines: string[], lineIdx: number, context = 2): string {
  const start = Math.max(0, lineIdx - context);
  const end   = Math.min(lines.length - 1, lineIdx + context);
  return lines.slice(start, end + 1).join("\n");
}

function getLineNumber(content: string, index: number): number {
  return content.substring(0, index).split("\n").length;
}

// ── Main analyzer ─────────────────────────────────────────────────────────────

export async function analyzeStatically(
  config: ScanConfig,
  onFinding: (f: Finding) => void,
  onLog:     (msg: string) => void,
): Promise<{ filesScanned: number; findings: Finding[] }> {
  const localPath = config.localPath;
  if (!localPath) return { filesScanned: 0, findings: [] };

  const excludeDirs = [
    ...DEFAULT_EXCLUDE,
    ...(config.excludeDirs ?? []),
  ];

  const allFindings: Finding[] = [];
  let filesScanned = 0;

  for (const filePath of walkFiles(localPath, excludeDirs)) {
    // Size guard
    let content: string;
    try {
      const stat = fs.statSync(filePath);
      const maxKb = parseInt(process.env.SCANNER_MAX_FILE_SIZE_KB ?? "512");
      if (stat.size > maxKb * 1024) continue;
      content = fs.readFileSync(filePath, "utf-8");
    } catch {
      continue;
    }

    filesScanned++;
    const relPath = path.relative(localPath, filePath);
    const ext     = path.extname(filePath).toLowerCase();
    const lines   = content.split("\n");

    for (const pattern of PATTERNS) {
      // Filter by extension if specified
      if (pattern.extensions && !pattern.extensions.includes(ext)) continue;

      // Reset regex state
      const regex = new RegExp(pattern.regex.source, pattern.regex.flags.includes("g") ? pattern.regex.flags : pattern.regex.flags + "g");

      let match: RegExpExecArray | null;
      const seen = new Set<number>();

      while ((match = regex.exec(content)) !== null) {
        // Skip if skipIf regex matches
        if (pattern.skipIf?.test(match[0])) continue;

        const line = getLineNumber(content, match.index);
        if (seen.has(line)) continue;
        seen.add(line);

        const snippet = extractSnippet(lines, line - 1);

        const finding: Finding = {
          id:          uuid(),
          severity:    pattern.severity,
          category:    pattern.category,
          title:       pattern.title,
          description: pattern.description,
          remediation: pattern.remediation,
          owasp:       pattern.owasp,
          cwe:         pattern.cwe,
          cvss:        pattern.cvss,
          file:        relPath,
          line,
          snippet,
          status:      "open",
          source:      "static",
        };

        allFindings.push(finding);
        onFinding(finding);
        onLog(`[static] Found: ${pattern.severity.toUpperCase()} — ${pattern.title} in ${relPath}:${line}`);
      }
    }

    // ── Extra: .env file secret detection ─────────────────────────────────────
    if (path.basename(filePath).startsWith(".env")) {
      const envRegex = /^([A-Z0-9_]+)\s*=\s*(.{8,})$/gm;
      let em: RegExpExecArray | null;
      const safeKeys = /URL|HOST|PORT|NODE_ENV|NEXT_PUBLIC_|DATABASE_URL/i;
      while ((em = envRegex.exec(content)) !== null) {
        const [, key, value] = em;
        if (safeKeys.test(key)) continue;
        if (value.includes("your") || value.includes("<") || value.includes("xxx")) continue;
        const line = getLineNumber(content, em.index);
        const f: Finding = {
          id:          uuid(),
          severity:    "critical",
          category:    "Secret / Credential Exposure",
          title:       `Secret Key Found in ${path.basename(filePath)}`,
          description: `The key "${key}" in ${relPath} appears to contain a real secret value. Committing .env files exposes credentials.`,
          remediation: "Add .env* to .gitignore. Rotate the exposed key immediately. Use a secrets manager.",
          owasp:       "A02:2021",
          cwe:         "CWE-312",
          cvss:        9.5,
          file:        relPath,
          line,
          snippet:     `${key}=${value.substring(0, 8)}...`,
          status:      "open",
          source:      "static",
        };
        allFindings.push(f);
        onFinding(f);
        onLog(`[static] SECRET detected in ${relPath}:${line}`);
      }
    }
  }

  onLog(`[static] Scanned ${filesScanned} files, found ${allFindings.length} potential issues.`);
  return { filesScanned, findings: allFindings };
}
