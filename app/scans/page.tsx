import Link from "next/link";
import { Shield, Plus, Trash2, AlertTriangle, CheckCircle2, Clock, Activity } from "lucide-react";
import { db } from "@/lib/db";
import { SeverityBadge } from "@/components/ui/severity-badge";

export const dynamic = "force-dynamic";

export default function ScansPage() {
  const scans = db.list();

  return (
    <div className="min-h-screen bg-bg">
      <nav className="border-b border-bg-border bg-bg-surface/80 backdrop-blur sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-cyber-green" />
              <span className="font-bold text-white">CyberGuard AI</span>
            </Link>
            <span className="text-gray-600">/</span>
            <span className="text-gray-400">Scans</span>
          </div>
          <Link
            href="/scans/new"
            className="flex items-center gap-2 bg-cyber-green text-black text-sm font-semibold px-4 py-2 rounded-lg hover:bg-cyber-green/90 transition-colors"
          >
            <Plus className="w-4 h-4" />
            New Scan
          </Link>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-black text-white mb-6">
          All Scans
          <span className="ml-3 text-sm font-mono text-gray-500">{scans.length} total</span>
        </h1>

        {scans.length === 0 ? (
          <div className="border border-dashed border-bg-border rounded-xl p-16 text-center">
            <Shield className="w-12 h-12 text-gray-700 mx-auto mb-4" />
            <p className="text-gray-500 mb-4">No scans found.</p>
            <Link
              href="/scans/new"
              className="inline-flex items-center gap-2 bg-cyber-green text-black font-semibold px-5 py-2.5 rounded-lg"
            >
              <Plus className="w-4 h-4" /> Start First Scan
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {scans.map((scan) => {
              const bySev = (s: string) => scan.findings.filter((f) => f.severity === s).length;
              return (
                <Link
                  key={scan.id}
                  href={`/scans/${scan.id}`}
                  className="flex items-center gap-4 bg-bg-surface border border-bg-border rounded-xl p-4 hover:border-cyber-green/30 hover:bg-cyber-green/5 transition-all group"
                >
                  {/* Status icon */}
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    scan.status === "completed" ? "bg-emerald-950/60 border border-emerald-900/40" :
                    scan.status === "running"   ? "bg-cyan-950/60 border border-cyan-900/40" :
                    scan.status === "failed"    ? "bg-red-950/60 border border-red-900/40" :
                    "bg-bg-elevated border border-bg-border"
                  }`}>
                    {scan.status === "completed" ? <CheckCircle2 className="w-5 h-5 text-emerald-400" /> :
                     scan.status === "running"   ? <Activity className="w-5 h-5 text-cyan-400 animate-pulse" /> :
                     scan.status === "failed"    ? <AlertTriangle className="w-5 h-5 text-red-400" /> :
                     <Clock className="w-5 h-5 text-gray-600" />}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="font-semibold text-white group-hover:text-cyber-green transition-colors truncate">
                        {scan.name}
                      </span>
                      {scan.summary && (
                        <span className={`text-xs font-black font-mono shrink-0 ${
                          scan.summary.grade === "A" ? "text-emerald-400" :
                          scan.summary.grade === "B" ? "text-green-400" :
                          scan.summary.grade === "C" ? "text-yellow-400" :
                          scan.summary.grade === "D" ? "text-orange-400" :
                          "text-red-400"
                        }`}>
                          {scan.summary.grade}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 font-mono truncate">
                      {scan.config.localPath ?? scan.config.targetUrl ?? "—"}
                    </p>
                  </div>

                  {/* Severity breakdown */}
                  {scan.status === "completed" && (
                    <div className="hidden sm:flex items-center gap-2">
                      {(["critical", "high", "medium"] as const).map((sev) => {
                        const count = bySev(sev);
                        if (count === 0) return null;
                        return <SeverityBadge key={sev} severity={sev} size="sm" />;
                      })}
                      {scan.findings.length > 0 && (
                        <span className="text-xs text-gray-500 font-mono">{scan.findings.length} total</span>
                      )}
                    </div>
                  )}
                  {scan.status === "running" && (
                    <span className="text-xs text-cyan-400 font-mono">{scan.progress}%</span>
                  )}

                  {/* Date */}
                  <span className="text-xs text-gray-600 shrink-0 hidden lg:block font-mono">
                    {new Date(scan.createdAt).toLocaleDateString("pt-BR")}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
