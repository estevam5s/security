/**
 * Simple JSON file store for scans.
 * No external DB required — data lives in .data/scans.json
 */

import fs from "fs";
import path from "path";
import type { Scan, Finding, ScanLog } from "./types";

const DATA_DIR  = process.env.DATA_DIR
  // Na Vercel só /tmp aceita gravação, e ele some quando a função dorme.
  ?? (process.env.VERCEL ? "/tmp/.data" : path.join(process.cwd(), ".data"));
const SCAN_FILE = path.join(DATA_DIR, "scans.json");

// ── Helpers ───────────────────────────────────────────────────────────────────

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function readAll(): Scan[] {
  ensureDir();
  if (!fs.existsSync(SCAN_FILE)) return [];
  try {
    return JSON.parse(fs.readFileSync(SCAN_FILE, "utf-8")) as Scan[];
  } catch {
    return [];
  }
}

function writeAll(scans: Scan[]) {
  ensureDir();
  fs.writeFileSync(SCAN_FILE, JSON.stringify(scans, null, 2), "utf-8");
}

// ── Public API ────────────────────────────────────────────────────────────────

export const db = {
  /** List all scans, newest first */
  list(): Scan[] {
    return readAll().sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  /** Get a single scan by ID */
  get(id: string): Scan | undefined {
    return readAll().find((s) => s.id === id);
  },

  /** Insert a new scan */
  insert(scan: Scan): Scan {
    const scans = readAll();
    scans.push(scan);
    writeAll(scans);
    return scan;
  },

  /** Replace a scan entirely (used during streaming updates) */
  update(id: string, patch: Partial<Scan>): Scan | undefined {
    const scans = readAll();
    const idx   = scans.findIndex((s) => s.id === id);
    if (idx === -1) return undefined;
    scans[idx] = { ...scans[idx], ...patch };
    writeAll(scans);
    return scans[idx];
  },

  /** Append a log entry without rewriting the full scan */
  appendLog(id: string, log: ScanLog): void {
    const scans = readAll();
    const idx   = scans.findIndex((s) => s.id === id);
    if (idx === -1) return;
    scans[idx].logs.push(log);
    writeAll(scans);
  },

  /** Append a finding */
  appendFinding(id: string, finding: Finding): void {
    const scans = readAll();
    const idx   = scans.findIndex((s) => s.id === id);
    if (idx === -1) return;
    scans[idx].findings.push(finding);
    writeAll(scans);
  },

  /** Delete a scan */
  delete(id: string): boolean {
    const scans  = readAll();
    const filtered = scans.filter((s) => s.id !== id);
    if (filtered.length === scans.length) return false;
    writeAll(filtered);
    return true;
  },

  /** Stats for dashboard */
  stats() {
    const scans = readAll();
    const completed = scans.filter((s) => s.status === "completed");
    const allFindings = completed.flatMap((s) => s.findings);
    return {
      totalScans:     scans.length,
      completedScans: completed.length,
      runningScans:   scans.filter((s) => s.status === "running").length,
      totalFindings:  allFindings.length,
      critical:       allFindings.filter((f) => f.severity === "critical").length,
      high:           allFindings.filter((f) => f.severity === "high").length,
      avgScore:
        completed.length > 0
          ? Math.round(
              completed.reduce((s, c) => s + (c.summary?.score ?? 0), 0) /
                completed.length
            )
          : 0,
    };
  },
};
