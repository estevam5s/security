/**
 * Main scan orchestrator.
 * Coordinates all scanner modules and emits SSE events.
 */

import { uuid } from "@/lib/uuid";
import { db } from "../db";
import { analyzeStatically } from "./static-analyzer";
import { probeHttp }         from "./http-probe";
import { analyzeWithAi }     from "./ai-analyzer";
import { runShannon }        from "./shannon";
import { generateReport }    from "../report-generator";
import type {
  Scan, ScanConfig, Finding, ScanLog, ScanPhase,
  ScanSummary, SseEvent, Severity,
} from "../types";
import { PHASE_WEIGHT, SEVERITY_ORDER } from "../types";

// ── Event emitter map (scanId → SSE controller) ───────────────────────────────
const controllers = new Map<string, ReadableStreamDefaultController>();

export function registerController(id: string, ctrl: ReadableStreamDefaultController) {
  controllers.set(id, ctrl);
}
export function unregisterController(id: string) {
  controllers.delete(id);
}

function emit(id: string, event: SseEvent) {
  const ctrl = controllers.get(id);
  if (!ctrl) return;
  try {
    ctrl.enqueue(`data: ${JSON.stringify(event)}\n\n`);
  } catch { /* stream closed */ }
}

// ── Score / grade calculator ──────────────────────────────────────────────────

function calcScore(findings: Finding[]): number {
  const weights: Record<Severity, number> = {
    critical: 40,
    high:     20,
    medium:    8,
    low:       2,
    info:      0,
  };
  const raw = findings.reduce((s, f) => s + (weights[f.severity] ?? 0), 0);
  return Math.min(100, raw);
}

function calcGrade(score: number): ScanSummary["grade"] {
  if (score === 0)  return "A";
  if (score <= 10)  return "A";
  if (score <= 30)  return "B";
  if (score <= 55)  return "C";
  if (score <= 80)  return "D";
  return "F";
}

function buildSummary(
  findings: Finding[],
  filesScanned: number,
  endpointsTested: number,
  shannonFindings: number,
): ScanSummary {
  const bySev = (s: Severity) => findings.filter((f) => f.severity === s).length;
  const score = calcScore(findings);
  return {
    total:           findings.length,
    critical:        bySev("critical"),
    high:            bySev("high"),
    medium:          bySev("medium"),
    low:             bySev("low"),
    info:            bySev("info"),
    score,
    grade:           calcGrade(score),
    filesScanned,
    endpointsTested,
    shannonFindings,
  };
}

// ── Phase progress accumulator ────────────────────────────────────────────────

class ProgressTracker {
  private accumulated = 0;
  private phases: ScanPhase[] = [];

  complete(phase: ScanPhase) {
    this.phases.push(phase);
    this.accumulated += PHASE_WEIGHT[phase] ?? 0;
    return Math.min(99, this.accumulated);
  }
}

// ── Main scan runner ──────────────────────────────────────────────────────────

export async function runScan(scanId: string): Promise<void> {
  const scan = db.get(scanId);
  if (!scan) throw new Error(`Scan ${scanId} not found`);

  const tracker   = new ProgressTracker();
  const findings:  Finding[] = [];
  const logs:      ScanLog[] = [];

  let filesScanned    = 0;
  let endpointsTested = 0;
  let shannonCount    = 0;

  const log = (level: ScanLog["level"], phase: ScanPhase, message: string) => {
    const entry: ScanLog = { ts: Date.now(), level, phase, message };
    logs.push(entry);
    db.appendLog(scanId, entry);
    emit(scanId, { type: "log", data: entry });
  };

  const addFinding = (f: Finding) => {
    findings.push(f);
    db.appendFinding(scanId, f);
    emit(scanId, { type: "finding", data: f });
  };

  const progress = (phase: ScanPhase) => {
    const pct = tracker.complete(phase);
    db.update(scanId, { phase, progress: pct });
    emit(scanId, { type: "progress", data: { phase, progress: pct } });
  };

  // Update status to running
  db.update(scanId, { status: "running", startedAt: new Date().toISOString(), phase: "init", progress: 0 });

  const startMs = Date.now();

  try {
    // ── Phase: init ──────────────────────────────────────────────────────────
    log("info", "init", `Starting scan: ${scan.name}`);
    log("info", "init", `Target: ${scan.config.localPath ?? scan.config.targetUrl}`);
    log("info", "init", `Modules: static=${scan.config.runStatic} http=${scan.config.runHttp} ai=${scan.config.runAi} shannon=${scan.config.runShannon}`);
    progress("init");

    // ── Phase: discovery ─────────────────────────────────────────────────────
    log("info", "discovery", "Discovering tech stack and endpoints...");
    if (scan.config.localPath) {
      log("success", "discovery", `Local project path: ${scan.config.localPath}`);
    }
    if (scan.config.targetUrl) {
      log("success", "discovery", `Remote target URL: ${scan.config.targetUrl}`);
    }
    progress("discovery");

    // ── Phase: static ────────────────────────────────────────────────────────
    if (scan.config.runStatic && scan.config.localPath) {
      log("info", "static", "Running static code analysis...");
      const result = await analyzeStatically(
        scan.config,
        addFinding,
        (msg) => log("info", "static", msg),
      );
      filesScanned = result.filesScanned;
      log("success", "static", `Static analysis complete: ${result.findings.length} findings in ${filesScanned} files`);
    } else {
      log("info", "static", "Static analysis skipped (no local path or module disabled)");
    }
    progress("static");

    // ── Phase: http ──────────────────────────────────────────────────────────
    if (scan.config.runHttp && scan.config.targetUrl) {
      log("info", "http", "Running HTTP probe tests...");
      const result = await probeHttp(
        scan.config,
        addFinding,
        (msg) => log("info", "http", msg),
      );
      endpointsTested = result.endpointsTested;
      log("success", "http", `HTTP probing complete: ${result.findings.length} findings, ${endpointsTested} checks`);
    } else {
      log("info", "http", "HTTP probing skipped (no target URL or module disabled)");
    }
    progress("http");

    // ── Phase: AI ────────────────────────────────────────────────────────────
    if (scan.config.runAi) {
      log("info", "ai", "Running AI-powered deep analysis (Claude)...");
      const aiFindings = await analyzeWithAi(
        scan.config,
        findings,
        addFinding,
        (msg) => log("info", "ai", msg),
      );
      log("success", "ai", `AI analysis complete: ${aiFindings.length} additional findings`);
    } else {
      log("info", "ai", "AI analysis skipped");
    }
    progress("ai");

    // ── Phase: Shannon ───────────────────────────────────────────────────────
    if (scan.config.runShannon) {
      log("info", "shannon", "Running Shannon AI security scanner...");
      const result = await runShannon(
        scan.config,
        addFinding,
        (msg) => log("info", "shannon", msg),
      );
      shannonCount = result.findings.length;
      if (!result.available) {
        log("warn", "shannon", "Shannon not available. Install: npm install -g @keygraphy/shannon");
      } else {
        log("success", "shannon", `Shannon scan complete: ${shannonCount} findings`);
      }
    } else {
      log("info", "shannon", "Shannon scan skipped");
    }
    progress("shannon");

    // ── Phase: report ────────────────────────────────────────────────────────
    log("info", "report", "Generating security report...");
    const summary = buildSummary(findings, filesScanned, endpointsTested, shannonCount);
    const sortedFindings = [...findings].sort(
      (a, b) => SEVERITY_ORDER[b.severity] - SEVERITY_ORDER[a.severity]
    );
    const report = generateReport(scan, sortedFindings, summary);
    progress("report");

    // ── Done ─────────────────────────────────────────────────────────────────
    const durationMs = Date.now() - startMs;
    db.update(scanId, {
      status:      "completed",
      phase:       "done",
      progress:    100,
      findings:    sortedFindings,
      summary,
      report,
      completedAt: new Date().toISOString(),
      durationMs,
    });

    log("success", "done", `Scan complete in ${(durationMs / 1000).toFixed(1)}s — ${findings.length} findings (${summary.critical} critical, ${summary.high} high)`);
    emit(scanId, { type: "done", data: summary });
    emit(scanId, { type: "progress", data: { phase: "done", progress: 100 } });

  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    log("error", "failed", `Scan failed: ${msg}`);
    db.update(scanId, { status: "failed", phase: "failed", error: msg, completedAt: new Date().toISOString() });
    emit(scanId, { type: "error", data: { message: msg } });
  }
}

// ── Factory ───────────────────────────────────────────────────────────────────

export function createScan(name: string, config: ScanConfig): Scan {
  const scan: Scan = {
    id:        uuid(),
    name,
    config,
    status:    "pending",
    phase:     "init",
    progress:  0,
    logs:      [],
    findings:  [],
    createdAt: new Date().toISOString(),
  };
  return db.insert(scan);
}
