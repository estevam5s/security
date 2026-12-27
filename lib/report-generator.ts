/**
 * Generates a professional Markdown security report from scan results.
 */

import type { Scan, Finding, ScanSummary, Severity } from "./types";

const SEV_EMOJI: Record<Severity, string> = {
  critical: "🔴",
  high:     "🟠",
  medium:   "🟡",
  low:      "🔵",
  info:     "⚪",
};

const GRADE_COLOR: Record<string, string> = {
  A: "✅", B: "🟢", C: "🟡", D: "🟠", F: "🔴",
};

function fmtDate(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day:      "2-digit",
    month:    "2-digit",
    year:     "numeric",
    hour:     "2-digit",
    minute:   "2-digit",
  });
}

function fmtDuration(ms?: number): string {
  if (!ms) return "—";
  if (ms < 60000) return `${(ms / 1000).toFixed(0)}s`;
  return `${(ms / 60000).toFixed(1)}min`;
}

function scoreBar(score: number): string {
  const filled = Math.round(score / 5);
  const empty  = 20 - filled;
  return `${"█".repeat(filled)}${"░".repeat(empty)} ${score}/100`;
}

export function generateReport(
  scan:     Scan,
  findings: Finding[],
  summary:  ScanSummary,
): string {
  const target = scan.config.localPath ?? scan.config.targetUrl ?? "Unknown";
  const bySev  = (s: Severity) => findings.filter((f) => f.severity === s);

  const lines: string[] = [];

  // ── Header ─────────────────────────────────────────────────────────────────
  lines.push(`# CyberGuard AI — Security Report`);
  lines.push(``);
  lines.push(`> **Scan:** ${scan.name}  `);
  lines.push(`> **Target:** \`${target}\`  `);
  lines.push(`> **Started:** ${scan.startedAt ? fmtDate(scan.startedAt) : "—"}  `);
  lines.push(`> **Duration:** ${fmtDuration(scan.durationMs)}  `);
  lines.push(`> **Tool:** CyberGuard AI + Shannon (KeygraphHQ)  `);
  lines.push(``);
  lines.push(`---`);
  lines.push(``);

  // ── Executive Summary ───────────────────────────────────────────────────────
  lines.push(`## Executive Summary`);
  lines.push(``);
  lines.push(`| Metric | Value |`);
  lines.push(`|---|---|`);
  lines.push(`| Risk Score | \`${scoreBar(summary.score)}\` |`);
  lines.push(`| Security Grade | ${GRADE_COLOR[summary.grade]} **${summary.grade}** |`);
  lines.push(`| Total Findings | **${summary.total}** |`);
  lines.push(`| Files Scanned | ${summary.filesScanned} |`);
  lines.push(`| Endpoints Tested | ${summary.endpointsTested} |`);
  lines.push(`| Shannon Findings | ${summary.shannonFindings} |`);
  lines.push(``);

  lines.push(`### Findings by Severity`);
  lines.push(``);
  lines.push(`| Severity | Count | Status |`);
  lines.push(`|---|:---:|---|`);
  lines.push(`| 🔴 Critical | **${summary.critical}** | ${summary.critical > 0 ? "⚠️ Immediate action required" : "✅ None"} |`);
  lines.push(`| 🟠 High     | **${summary.high}**     | ${summary.high > 0 ? "⚠️ Fix before production" : "✅ None"} |`);
  lines.push(`| 🟡 Medium   | **${summary.medium}**   | ${summary.medium > 0 ? "🔶 Fix in next sprint" : "✅ None"} |`);
  lines.push(`| 🔵 Low      | **${summary.low}**      | ${summary.low > 0 ? "🔷 Address when possible" : "✅ None"} |`);
  lines.push(`| ⚪ Info     | **${summary.info}**     | Informational |`);
  lines.push(``);
  lines.push(`---`);
  lines.push(``);

  // ── Findings ────────────────────────────────────────────────────────────────
  const orderedSeverities: Severity[] = ["critical", "high", "medium", "low", "info"];

  for (const sev of orderedSeverities) {
    const group = bySev(sev);
    if (group.length === 0) continue;

    lines.push(`## ${SEV_EMOJI[sev]} ${sev.charAt(0).toUpperCase() + sev.slice(1)} Severity (${group.length})`);
    lines.push(``);

    group.forEach((f, i) => {
      lines.push(`### ${i + 1}. ${f.title}`);
      lines.push(``);

      const meta: string[] = [];
      if (f.cvss)  meta.push(`**CVSS 3.1:** \`${f.cvss}\``);
      if (f.owasp) meta.push(`**OWASP:** ${f.owasp}`);
      if (f.cwe)   meta.push(`**CWE:** ${f.cwe}`);
      meta.push(`**Source:** ${f.source}`);
      if (f.file) {
        meta.push(`**File:** \`${f.file}${f.line ? `:${f.line}` : ""}\``);
      }
      if (meta.length > 0) lines.push(meta.join(" · "));
      lines.push(``);

      lines.push(`**Description:**  `);
      lines.push(f.description);
      lines.push(``);

      if (f.snippet) {
        lines.push(`**Vulnerable Code:**`);
        lines.push("```");
        lines.push(f.snippet.substring(0, 500));
        lines.push("```");
        lines.push(``);
      }

      lines.push(`**Remediation:**  `);
      lines.push(f.remediation);
      lines.push(``);
      lines.push(`---`);
      lines.push(``);
    });
  }

  // ── Sources breakdown ───────────────────────────────────────────────────────
  lines.push(`## Analysis Sources`);
  lines.push(``);
  const sources = ["static", "http", "ai", "shannon"] as const;
  lines.push(`| Source | Findings |`);
  lines.push(`|---|---|`);
  for (const src of sources) {
    const count = findings.filter((f) => f.source === src).length;
    lines.push(`| ${src.charAt(0).toUpperCase() + src.slice(1)} Analysis | ${count} |`);
  }
  lines.push(``);
  lines.push(`---`);
  lines.push(``);

  // ── Recommendations ─────────────────────────────────────────────────────────
  lines.push(`## Recommendations`);
  lines.push(``);
  if (summary.critical > 0) {
    lines.push(`### 🔴 Immediate (Critical — Fix Now)`);
    lines.push(``);
    bySev("critical").forEach((f) => {
      lines.push(`- **${f.title}**: ${f.remediation}`);
    });
    lines.push(``);
  }
  if (summary.high > 0) {
    lines.push(`### 🟠 Short-term (High — Fix Before Release)`);
    lines.push(``);
    bySev("high").forEach((f) => {
      lines.push(`- **${f.title}**: ${f.remediation}`);
    });
    lines.push(``);
  }

  lines.push(`### General Security Hardening`);
  lines.push(``);
  lines.push(`- Enable a Web Application Firewall (e.g., Cloudflare WAF)`);
  lines.push(`- Implement centralized logging and anomaly detection`);
  lines.push(`- Set up automated dependency scanning (Dependabot / Snyk)`);
  lines.push(`- Run this scan again after fixes to verify remediation`);
  lines.push(`- Schedule periodic security reviews (monthly recommended)`);
  lines.push(``);
  lines.push(`---`);
  lines.push(``);
  lines.push(`*Generated by CyberGuard AI — Powered by Claude (Anthropic) + Shannon (KeygraphHQ)*  `);
  lines.push(`*Report date: ${fmtDate(new Date().toISOString())}*`);

  return lines.join("\n");
}
