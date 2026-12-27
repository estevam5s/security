import Link from "next/link";
import { Shield, Plus, ChevronRight, AlertTriangle, CheckCircle2, Activity, Zap } from "lucide-react";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

function StatCard({ label, value, sub, color }: { label: string; value: string | number; sub?: string; color: string }) {
  return (
    <div className="bg-bg-surface border border-bg-border rounded-xl p-5 space-y-1">
      <p className="text-xs text-gray-500 uppercase tracking-wider">{label}</p>
      <p className={`text-3xl font-bold font-mono ${color}`}>{value}</p>
      {sub && <p className="text-xs text-gray-600">{sub}</p>}
    </div>
  );
}

function GradeRing({ grade }: { grade: string }) {
  const colors: Record<string, string> = {
    A: "text-emerald-400 border-emerald-500/50",
    B: "text-green-400 border-green-500/50",
    C: "text-yellow-400 border-yellow-500/50",
    D: "text-orange-400 border-orange-500/50",
    F: "text-red-400 border-red-500/50",
  };
  return (
    <div className={`w-14 h-14 rounded-full border-2 flex items-center justify-center text-2xl font-black font-mono ${colors[grade] ?? "text-gray-400 border-gray-700"}`}>
      {grade}
    </div>
  );
}

export default function DashboardPage() {
  const stats  = db.stats();
  const recent = db.list().slice(0, 5);

  return (
    <div className="min-h-screen bg-bg">
      {/* Nav */}
      <nav className="border-b border-bg-border bg-bg-surface/80 backdrop-blur sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-cyber-green/10 border border-cyber-green/30 flex items-center justify-center">
              <Shield className="w-4 h-4 text-cyber-green" />
            </div>
            <div>
              <span className="font-bold text-white">CyberGuard</span>
              <span className="text-cyber-green font-bold"> AI</span>
              <span className="ml-2 text-[10px] bg-cyber-green/10 border border-cyber-green/30 text-cyber-green px-2 py-0.5 rounded font-mono">
                + Shannon
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/scans" className="text-sm text-gray-400 hover:text-white transition-colors">
              Scans
            </Link>
            <Link
              href="/scans/new"
              className="flex items-center gap-2 bg-cyber-green text-black text-sm font-semibold px-4 py-2 rounded-lg hover:bg-cyber-green/90 transition-colors"
            >
              <Plus className="w-4 h-4" />
              New Scan
            </Link>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 py-8 space-y-8">
        {/* Hero */}
        <div className="relative rounded-2xl overflow-hidden border border-bg-border bg-gradient-to-br from-bg-surface to-bg p-8">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(0,255,136,0.06),transparent_60%)]" />
          <div className="relative">
            <div className="flex items-center gap-2 text-cyber-green text-xs font-mono mb-3 uppercase tracking-widest">
              <Activity className="w-3 h-3 animate-pulse" />
              Security Intelligence Platform
            </div>
            <h1 className="text-3xl sm:text-4xl font-black text-white leading-tight mb-2">
              Advanced Security<br />
              <span className="text-cyber-green">Scanner Dashboard</span>
            </h1>
            <p className="text-gray-400 max-w-xl">
              Analyze your projects for vulnerabilities using static analysis, HTTP probing,
              Claude AI semantic analysis, and Shannon security scanning.
            </p>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <StatCard label="Total Scans"     value={stats.totalScans}     color="text-white" sub={`${stats.completedScans} completed`} />
          <StatCard label="Total Findings"  value={stats.totalFindings}  color="text-white" />
          <StatCard label="Critical Issues" value={stats.critical}       color={stats.critical > 0 ? "text-red-400" : "text-emerald-400"} sub={stats.critical > 0 ? "Immediate action" : "None found"} />
          <StatCard label="Avg Risk Score"  value={`${stats.avgScore}/100`} color={stats.avgScore > 60 ? "text-red-400" : stats.avgScore > 30 ? "text-yellow-400" : "text-emerald-400"} />
        </div>

        {/* Recent Scans */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-white">Recent Scans</h2>
            <Link href="/scans" className="text-sm text-cyber-green hover:underline flex items-center gap-1">
              View all <ChevronRight className="w-3 h-3" />
            </Link>
          </div>

          {recent.length === 0 ? (
            <div className="border border-dashed border-bg-border rounded-xl p-12 text-center">
              <Shield className="w-10 h-10 text-gray-700 mx-auto mb-3" />
              <p className="text-gray-500 mb-4">No scans yet. Start your first security analysis.</p>
              <Link
                href="/scans/new"
                className="inline-flex items-center gap-2 bg-cyber-green text-black font-semibold px-5 py-2.5 rounded-lg hover:bg-cyber-green/90 transition-colors"
              >
                <Zap className="w-4 h-4" />
                Run First Scan
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {recent.map((scan) => (
                <Link
                  key={scan.id}
                  href={`/scans/${scan.id}`}
                  className="flex items-center gap-4 bg-bg-surface border border-bg-border rounded-xl p-4 hover:border-cyber-green/30 hover:bg-cyber-green/5 transition-all group"
                >
                  {scan.status === "completed" && scan.summary ? (
                    <GradeRing grade={scan.summary.grade} />
                  ) : scan.status === "running" ? (
                    <div className="w-14 h-14 rounded-full border-2 border-cyber-green/30 flex items-center justify-center">
                      <Activity className="w-5 h-5 text-cyber-green animate-pulse" />
                    </div>
                  ) : scan.status === "failed" ? (
                    <div className="w-14 h-14 rounded-full border-2 border-red-900/50 flex items-center justify-center">
                      <AlertTriangle className="w-5 h-5 text-red-400" />
                    </div>
                  ) : (
                    <div className="w-14 h-14 rounded-full border-2 border-gray-800 flex items-center justify-center">
                      <Shield className="w-5 h-5 text-gray-600" />
                    </div>
                  )}

                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-white group-hover:text-cyber-green transition-colors truncate">{scan.name}</p>
                    <p className="text-xs text-gray-500 truncate font-mono">{scan.config.localPath ?? scan.config.targetUrl ?? "—"}</p>
                  </div>

                  {scan.summary && (
                    <div className="hidden sm:flex items-center gap-3 text-xs">
                      {scan.summary.critical > 0 && (
                        <span className="text-red-400 font-mono">{scan.summary.critical}C</span>
                      )}
                      {scan.summary.high > 0 && (
                        <span className="text-orange-400 font-mono">{scan.summary.high}H</span>
                      )}
                      <span className="text-gray-500">{scan.summary.total} total</span>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-mono px-2 py-1 rounded ${
                      scan.status === "completed" ? "bg-emerald-950/60 text-emerald-400" :
                      scan.status === "running"   ? "bg-cyan-950/60 text-cyan-400" :
                      scan.status === "failed"    ? "bg-red-950/60 text-red-400" :
                      "bg-gray-900 text-gray-500"
                    }`}>
                      {scan.status}
                    </span>
                    <ChevronRight className="w-4 h-4 text-gray-600 group-hover:text-cyber-green" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Feature grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { icon: "🔍", title: "Static Analysis",   desc: "Scans source files for 15+ vulnerability patterns including SQLi, XSS, hardcoded secrets" },
            { icon: "🌐", title: "HTTP Probing",       desc: "Tests live endpoints for auth bypass, CORS misconfig, missing headers, rate limiting" },
            { icon: "🤖", title: "Claude AI Analysis", desc: "Semantic code analysis using Claude to find logic flaws and attack chains" },
            { icon: "⚡", title: "Shannon Scanner",    desc: "Deep security scanning powered by KeygraphHQ Shannon + Claude Code SDK" },
          ].map((f) => (
            <div key={f.title} className="bg-bg-surface border border-bg-border rounded-xl p-5 hover:border-cyber-green/20 transition-colors">
              <div className="text-2xl mb-3">{f.icon}</div>
              <h3 className="font-semibold text-white mb-1">{f.title}</h3>
              <p className="text-xs text-gray-500 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
