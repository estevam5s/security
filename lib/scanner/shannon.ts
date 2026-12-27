/**
 * Shannon integration.
 * Shannon is a Claude Code-based security scanner by KeygraphHQ.
 * Repo: https://github.com/KeygraphHQ/shannon
 *
 * How it works:
 *  1. Shannon CLI is invoked with ANTHROPIC_API_KEY in the environment
 *  2. Shannon analyzes the target project using Claude Code SDK
 *  3. Output is parsed for vulnerability findings
 *
 * Install Shannon:  npm install -g @keygraphy/shannon
 * Or locally:       npm install @keygraphy/shannon
 */

import { spawn } from "child_process";
import path from "path";
import { uuid } from "@/lib/uuid";
import type { Finding, ScanConfig } from "../types";

const SHANNON_BIN     = process.env.SHANNON_BIN ?? "shannon";
const SHANNON_TIMEOUT = parseInt(process.env.SHANNON_TIMEOUT_MS ?? "120000");

// ── Shannon output parser ─────────────────────────────────────────────────────

interface ShannonFinding {
  type?:        string;
  severity?:    string;
  title?:       string;
  description?: string;
  file?:        string;
  line?:        number;
  remediation?: string;
}

function parseShannonOutput(output: string): ShannonFinding[] {
  const findings: ShannonFinding[] = [];

  // Shannon may output JSON blocks or structured text
  // Try JSON first
  const jsonMatch = output.match(/```json\n?([\s\S]+?)\n?```/g);
  if (jsonMatch) {
    for (const block of jsonMatch) {
      const content = block.replace(/```json\n?|\n?```/g, "");
      try {
        const parsed = JSON.parse(content);
        if (Array.isArray(parsed)) findings.push(...parsed);
        else if (parsed.findings) findings.push(...parsed.findings);
        else findings.push(parsed);
      } catch { /* not JSON */ }
    }
    if (findings.length > 0) return findings;
  }

  // Parse structured text output: look for severity markers
  const lines = output.split("\n");
  let current: Partial<ShannonFinding> | null = null;

  for (const line of lines) {
    const trimmed = line.trim();

    // Severity-prefixed lines: [CRITICAL], [HIGH], etc.
    const sevMatch = trimmed.match(/^\[?(CRITICAL|HIGH|MEDIUM|LOW|INFO)\]?\s*[-:]\s*(.+)/i);
    if (sevMatch) {
      if (current?.title) findings.push(current as ShannonFinding);
      current = {
        severity:    sevMatch[1].toLowerCase(),
        title:       sevMatch[2].trim(),
        description: "",
      };
      continue;
    }

    if (current) {
      if (trimmed.startsWith("File:")) current.file = trimmed.replace("File:", "").trim();
      else if (trimmed.startsWith("Line:")) current.line = parseInt(trimmed.replace("Line:", "").trim()) || undefined;
      else if (trimmed.startsWith("Remediation:")) current.remediation = trimmed.replace("Remediation:", "").trim();
      else if (trimmed.length > 0) current.description = (current.description ?? "") + " " + trimmed;
    }
  }
  if (current?.title) findings.push(current as ShannonFinding);

  return findings;
}

// ── Shannon runner ────────────────────────────────────────────────────────────

function runShannonCli(
  targetPath: string,
  onLog: (msg: string) => void,
): Promise<{ stdout: string; stderr: string; code: number }> {
  return new Promise((resolve) => {
    let stdout = "";
    let stderr = "";

    onLog(`[shannon] Launching: ${SHANNON_BIN} analyze ${targetPath}`);

    const proc = spawn(SHANNON_BIN, ["analyze", targetPath, "--output", "json", "--no-interactive"], {
      env:   { ...process.env, ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY ?? "" },
      cwd:   targetPath,
      shell: true,
    });

    proc.stdout.on("data", (d: Buffer) => {
      stdout += d.toString();
      onLog(`[shannon] ${d.toString().trim()}`);
    });

    proc.stderr.on("data", (d: Buffer) => {
      stderr += d.toString();
    });

    const timer = setTimeout(() => {
      proc.kill();
      onLog("[shannon] Timeout — process killed after " + SHANNON_TIMEOUT / 1000 + "s");
      resolve({ stdout, stderr, code: -1 });
    }, SHANNON_TIMEOUT);

    proc.on("close", (code) => {
      clearTimeout(timer);
      resolve({ stdout, stderr, code: code ?? 0 });
    });

    proc.on("error", (err) => {
      clearTimeout(timer);
      onLog(`[shannon] Process error: ${err.message}`);
      resolve({ stdout, stderr, code: -2 });
    });
  });
}

// ── Check Shannon availability ────────────────────────────────────────────────

export async function isShannonAvailable(): Promise<boolean> {
  return new Promise((resolve) => {
    const proc = spawn(SHANNON_BIN, ["--version"], { shell: true });
    proc.on("close", (code) => resolve(code === 0));
    proc.on("error", () => resolve(false));
    setTimeout(() => { proc.kill(); resolve(false); }, 5000);
  });
}

// ── Main Shannon runner ───────────────────────────────────────────────────────

export async function runShannon(
  config:    ScanConfig,
  onFinding: (f: Finding) => void,
  onLog:     (msg: string) => void,
): Promise<{ available: boolean; findings: Finding[] }> {
  if (!config.localPath && !config.targetUrl) {
    return { available: false, findings: [] };
  }

  // Check Shannon is installed
  const available = await isShannonAvailable();
  if (!available) {
    onLog("[shannon] Shannon not found. Install with: npm install -g @keygraphy/shannon");
    onLog("[shannon] Skipping Shannon scan. See: https://github.com/KeygraphHQ/shannon");
    return { available: false, findings: [] };
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    onLog("[shannon] ANTHROPIC_API_KEY not set — Shannon requires Anthropic API key");
    return { available: false, findings: [] };
  }

  const targetPath = config.localPath ?? path.join(process.cwd(), "..");
  onLog(`[shannon] Starting security scan of ${targetPath}...`);

  const { stdout, stderr, code } = await runShannonCli(targetPath, onLog);

  if (code < 0) {
    onLog(`[shannon] Scan ended with code ${code}: ${stderr.substring(0, 200)}`);
    return { available: true, findings: [] };
  }

  const rawFindings = parseShannonOutput(stdout + "\n" + stderr);
  const findings: Finding[] = [];

  for (const r of rawFindings) {
    const severity = (["critical","high","medium","low","info"].includes(r.severity ?? "")
      ? r.severity
      : "medium") as Finding["severity"];

    const finding: Finding = {
      id:          uuid(),
      severity,
      category:    r.type ?? "Shannon Security Scan",
      title:       r.title ?? "Shannon Finding",
      description: r.description?.trim() ?? "Issue detected by Shannon AI scanner.",
      remediation: r.remediation ?? "Review the flagged code and apply security best practices.",
      owasp:       "",
      cwe:         "",
      cvss:        severity === "critical" ? 9.5 : severity === "high" ? 7.5 : severity === "medium" ? 5.0 : 2.5,
      file:        r.file,
      line:        r.line,
      status:      "open",
      source:      "shannon",
    };

    findings.push(finding);
    onFinding(finding);
    onLog(`[shannon] ${severity.toUpperCase()}: ${finding.title}`);
  }

  onLog(`[shannon] Scan complete — ${findings.length} findings reported.`);
  return { available: true, findings };
}
