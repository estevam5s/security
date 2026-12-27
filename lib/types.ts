// ─── Severity ─────────────────────────────────────────────────────────────────

export type Severity = "critical" | "high" | "medium" | "low" | "info";

export const SEVERITY_ORDER: Record<Severity, number> = {
  critical: 5,
  high:     4,
  medium:   3,
  low:      2,
  info:     1,
};

// ─── Finding ──────────────────────────────────────────────────────────────────

export interface Finding {
  id:          string;
  severity:    Severity;
  category:    string;           // e.g. "SQL Injection", "XSS", "Auth"
  title:       string;
  description: string;
  file?:       string;           // relative path
  line?:       number;
  column?:     number;
  snippet?:    string;           // vulnerable code snippet
  remediation: string;
  cvss?:       number;           // CVSS 3.1 score
  owasp?:      string;           // e.g. "A01:2021"
  cwe?:        string;           // e.g. "CWE-89"
  references?: string[];
  status:      "open" | "fixed" | "accepted" | "false_positive";
  source:      "static" | "http" | "ai" | "shannon";
}

// ─── Scan Log ─────────────────────────────────────────────────────────────────

export type LogLevel = "info" | "warn" | "error" | "success" | "debug";

export interface ScanLog {
  ts:      number;   // epoch ms
  level:   LogLevel;
  phase:   ScanPhase;
  message: string;
}

// ─── Scan Phases ──────────────────────────────────────────────────────────────

export type ScanPhase =
  | "init"
  | "discovery"
  | "static"
  | "http"
  | "ai"
  | "shannon"
  | "report"
  | "done"
  | "failed";

export const PHASE_WEIGHT: Record<ScanPhase, number> = {
  init:      2,
  discovery: 8,
  static:    30,
  http:      20,
  ai:        25,
  shannon:   10,
  report:    5,
  done:      0,
  failed:    0,
};

// ─── Scan Config ──────────────────────────────────────────────────────────────

export interface ScanConfig {
  // Target — one of these must be set
  localPath?: string;           // absolute path to local project
  targetUrl?: string;           // URL to probe (HTTP)

  // Modules to run
  runStatic:  boolean;
  runHttp:    boolean;
  runAi:      boolean;
  runShannon: boolean;

  // Static analysis options
  fileGlobs:    string[];       // e.g. ["**/*.ts", "**/*.tsx"]
  excludeDirs:  string[];

  // HTTP probe options
  httpCookies?: string;
  httpHeaders?: Record<string, string>;
  authToken?:   string;

  // AI options
  aiProvider:   "anthropic" | "openrouter";
  aiModel:      string;         // model ID (e.g. "claude-sonnet-4-6" or "minimax/minimax-m2.5:free")
  aiApiKey?:    string;         // override key (falls back to env vars)
  aiMaxTokens:  number;
}

// ─── Scan ─────────────────────────────────────────────────────────────────────

export interface Scan {
  id:          string;
  name:        string;
  config:      ScanConfig;
  status:      "pending" | "running" | "completed" | "failed";
  phase:       ScanPhase;
  progress:    number;          // 0-100
  logs:        ScanLog[];
  findings:    Finding[];
  summary?:    ScanSummary;
  report?:     string;          // generated markdown
  createdAt:   string;          // ISO
  startedAt?:  string;
  completedAt?: string;
  durationMs?: number;
  error?:      string;
}

// ─── Summary ──────────────────────────────────────────────────────────────────

export interface ScanSummary {
  total:    number;
  critical: number;
  high:     number;
  medium:   number;
  low:      number;
  info:     number;
  score:    number;             // 0-100 risk score (100 = worst)
  grade:    "A" | "B" | "C" | "D" | "F";
  filesScanned:    number;
  endpointsTested: number;
  shannonFindings: number;
}

// ─── SSE Event ────────────────────────────────────────────────────────────────

export type SseEvent =
  | { type: "log";     data: ScanLog }
  | { type: "finding"; data: Finding }
  | { type: "progress"; data: { phase: ScanPhase; progress: number } }
  | { type: "done";    data: ScanSummary }
  | { type: "error";   data: { message: string } };
