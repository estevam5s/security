"use client";
import { use, useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { Shield, ArrowLeft, Download, RefreshCw, Filter, ChevronDown } from "lucide-react";
import { TerminalLog }  from "@/components/terminal-log";
import { FindingCard }  from "@/components/finding-card";
import { ScanProgress } from "@/components/scan-progress";
import { SeverityBadge } from "@/components/ui/severity-badge";
import type { Scan, SseEvent, Severity, ScanLog, Finding, ScanSummary, ScanPhase } from "@/lib/types";
import { cn } from "@/lib/utils";

// ── Severity filter options ───────────────────────────────────────────────────
const SEVERITIES: Severity[] = ["critical", "high", "medium", "low", "info"];

// ── Grade colors ──────────────────────────────────────────────────────────────
function GradePill({ grade, score }: { grade: string; score: number }) {
  const color =
    grade === "A" ? "text-emerald-400 border-emerald-500/40 bg-emerald-950/40" :
    grade === "B" ? "text-green-400 border-green-500/40 bg-green-950/40" :
    grade === "C" ? "text-yellow-400 border-yellow-500/40 bg-yellow-950/40" :
    grade === "D" ? "text-orange-400 border-orange-500/40 bg-orange-950/40" :
                   "text-red-400 border-red-500/40 bg-red-950/40";
  return (
    <div className={cn("inline-flex items-center gap-2 border rounded-xl px-4 py-2 font-mono", color)}>
      <span className="text-4xl font-black">{grade}</span>
      <div>
        <div className="text-xs opacity-60">Risk Score</div>
        <div className="text-lg font-bold">{score}/100</div>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function ScanDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);

  const [scan,     setScan]     = useState<Scan | null>(null);
  const [logs,     setLogs]     = useState<ScanLog[]>([]);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [summary,  setSummary]  = useState<ScanSummary | null>(null);
  const [phase,    setPhase]    = useState<ScanPhase>("init");
  const [progress, setProgress] = useState(0);
  const [filter,   setFilter]   = useState<Severity | "all">("all");
  const [srcFilter, setSrcFilter] = useState<"all" | "static" | "http" | "ai" | "shannon">("all");
  const [activeTab, setActiveTab] = useState<"findings" | "logs" | "report">("findings");
  const esRef = useRef<EventSource | null>(null);

  // Load initial scan data
  const loadScan = useCallback(async () => {
    const res = await fetch(`/api/scans/${id}`);
    if (!res.ok) return;
    const data: Scan = await res.json();
    setScan(data);
    setLogs(data.logs ?? []);
    setFindings(data.findings ?? []);
    setSummary(data.summary ?? null);
    setPhase(data.phase);
    setProgress(data.progress);
  }, [id]);

  useEffect(() => {
    loadScan();
  }, [loadScan]);

  // SSE stream
  useEffect(() => {
    if (esRef.current) esRef.current.close();

    const es = new EventSource(`/api/stream/${id}`);
    esRef.current = es;

    es.onmessage = (e) => {
      try {
        const event: SseEvent = JSON.parse(e.data);
        if (event.type === "log") {
          setLogs((prev) => [...prev, event.data]);
        } else if (event.type === "finding") {
          setFindings((prev) => [...prev, event.data]);
        } else if (event.type === "progress") {
          setPhase(event.data.phase);
          setProgress(event.data.progress);
        } else if (event.type === "done") {
          setSummary(event.data);
          setProgress(100);
          setPhase("done");
          loadScan(); // refresh full scan data
          es.close();
        } else if (event.type === "error") {
          setPhase("failed");
          es.close();
        }
      } catch { /* ignore */ }
    };

    es.onerror = () => {
      // Reconnect handled by browser
    };

    return () => { es.close(); };
  }, [id, loadScan]);

  const filteredFindings = findings.filter((f) => {
    if (filter    !== "all" && f.severity !== filter)  return false;
    if (srcFilter !== "all" && f.source   !== srcFilter) return false;
    return true;
  });

  const countBySev = (s: Severity) => findings.filter((f) => f.severity === s).length;

  async function downloadReport() {
    const res = await fetch(`/api/scans/${id}`);
    const data: Scan = await res.json();
    if (!data.report) return;
    const blob = new Blob([data.report], { type: "text/markdown" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href     = url;
    a.download = `cyberguard-${data.name.replace(/\s+/g, "-").toLowerCase()}-report.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const isRunning = phase !== "done" && phase !== "failed";

  return (
    <div className="min-h-screen bg-bg">
      {/* Nav */}
      <nav className="border-b border-bg-border bg-bg-surface/80 backdrop-blur sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/" className="text-gray-400 hover:text-white transition-colors shrink-0">
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <Shield className="w-4 h-4 text-cyber-green shrink-0" />
            <span className="font-semibold text-white truncate">{scan?.name ?? "Loading..."}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button onClick={loadScan}
              className="p-2 text-gray-400 hover:text-white transition-colors rounded-lg hover:bg-white/5">
              <RefreshCw className="w-4 h-4" />
            </button>
            {!isRunning && scan?.report && (
              <button onClick={downloadReport}
                className="flex items-center gap-2 bg-bg-elevated border border-bg-border text-gray-300 text-sm px-3 py-1.5 rounded-lg hover:border-cyber-green/40 hover:text-white transition-all">
                <Download className="w-3.5 h-3.5" />
                Report
              </button>
            )}
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {/* Status bar */}
        <div className="bg-bg-surface border border-bg-border rounded-xl p-5">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className={cn(
                  "text-xs font-mono px-2 py-0.5 rounded border",
                  phase === "done"   ? "bg-emerald-950/60 text-emerald-400 border-emerald-900/50" :
                  phase === "failed" ? "bg-red-950/60 text-red-400 border-red-900/50" :
                  "bg-cyan-950/60 text-cyan-400 border-cyan-900/50",
                )}>
                  {isRunning ? "● SCANNING" : phase === "done" ? "✓ COMPLETE" : "✗ FAILED"}
                </span>
                {scan && (
                  <span className="text-xs text-gray-600 font-mono">
                    {scan.durationMs ? `${(scan.durationMs / 1000).toFixed(0)}s` : ""}
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-500 font-mono">
                {scan?.config.localPath ?? scan?.config.targetUrl ?? ""}
              </p>
            </div>
            {summary && <GradePill grade={summary.grade} score={summary.score} />}
          </div>

          <ScanProgress phase={phase} progress={progress} />
        </div>

        {/* Summary cards (when done) */}
        {summary && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {SEVERITIES.map((sev) => (
              <button
                key={sev}
                onClick={() => setFilter(filter === sev ? "all" : sev)}
                className={cn(
                  "p-3 rounded-xl border text-center transition-all",
                  filter === sev
                    ? sev === "critical" ? "border-red-600/60 bg-red-950/30" :
                      sev === "high"     ? "border-orange-600/60 bg-orange-950/30" :
                      sev === "medium"   ? "border-yellow-600/60 bg-yellow-950/30" :
                      "border-blue-600/60 bg-blue-950/30"
                    : "border-bg-border bg-bg-surface hover:border-gray-700",
                )}
              >
                <div className={cn(
                  "text-2xl font-black font-mono",
                  sev === "critical" ? "text-red-400" :
                  sev === "high"     ? "text-orange-400" :
                  sev === "medium"   ? "text-yellow-400" :
                  sev === "low"      ? "text-blue-400" : "text-gray-500",
                )}>{countBySev(sev)}</div>
                <div className="text-xs text-gray-500 mt-0.5 capitalize">{sev}</div>
              </button>
            ))}
          </div>
        )}

        {/* Tabs */}
        <div>
          <div className="flex gap-1 border-b border-bg-border mb-4">
            {(["findings", "logs", "report"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={cn(
                  "px-4 py-2.5 text-sm font-medium border-b-2 transition-colors capitalize",
                  activeTab === tab
                    ? "border-cyber-green text-cyber-green"
                    : "border-transparent text-gray-500 hover:text-gray-300",
                )}
              >
                {tab}
                {tab === "findings" && findings.length > 0 && (
                  <span className="ml-1.5 text-xs bg-bg-elevated border border-bg-border px-1.5 py-0.5 rounded font-mono">
                    {findings.length}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Findings tab */}
          {activeTab === "findings" && (
            <div className="space-y-3">
              {/* Source filter */}
              <div className="flex gap-2 flex-wrap">
                {(["all", "static", "http", "ai", "shannon"] as const).map((src) => (
                  <button
                    key={src}
                    onClick={() => setSrcFilter(src)}
                    className={cn(
                      "text-xs px-3 py-1.5 rounded-lg border font-mono transition-all",
                      srcFilter === src
                        ? "border-cyber-green/40 bg-cyber-green/10 text-cyber-green"
                        : "border-bg-border bg-bg-elevated text-gray-500 hover:text-gray-300",
                    )}
                  >
                    {src === "all" ? "All Sources" : src.charAt(0).toUpperCase() + src.slice(1)}
                    {src !== "all" && (
                      <span className="ml-1 opacity-60">
                        ({findings.filter((f) => f.source === src).length})
                      </span>
                    )}
                  </button>
                ))}
              </div>

              {filteredFindings.length === 0 ? (
                <div className="text-center py-12 text-gray-600">
                  {isRunning ? "Scan in progress..." : "No findings match current filter."}
                </div>
              ) : (
                filteredFindings.map((f, i) => (
                  <FindingCard key={f.id} finding={f} index={i + 1} />
                ))
              )}
            </div>
          )}

          {/* Logs tab */}
          {activeTab === "logs" && (
            <TerminalLog logs={logs} maxHeight="600px" />
          )}

          {/* Report tab */}
          {activeTab === "report" && (
            <div className="bg-bg-surface border border-bg-border rounded-xl">
              {scan?.report ? (
                <pre className="p-6 text-sm text-gray-300 font-mono whitespace-pre-wrap leading-relaxed overflow-x-auto max-h-[800px] overflow-y-auto">
                  {scan.report}
                </pre>
              ) : (
                <div className="py-12 text-center text-gray-600">
                  {isRunning ? "Report will appear when scan completes..." : "No report available."}
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
