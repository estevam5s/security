"use client";
import { cn } from "@/lib/utils";
import type { ScanPhase } from "@/lib/types";

const PHASES: { key: ScanPhase; label: string }[] = [
  { key: "init",      label: "Init" },
  { key: "discovery", label: "Discovery" },
  { key: "static",    label: "Static" },
  { key: "http",      label: "HTTP" },
  { key: "ai",        label: "AI" },
  { key: "shannon",   label: "Shannon" },
  { key: "report",    label: "Report" },
];

const PHASE_ORDER = PHASES.map((p) => p.key);

interface Props {
  phase:    ScanPhase;
  progress: number;
}

export function ScanProgress({ phase, progress }: Props) {
  const currentIdx = PHASE_ORDER.indexOf(phase);

  return (
    <div className="space-y-3">
      {/* Overall bar */}
      <div className="flex items-center gap-3">
        <div className="flex-1 h-2 bg-bg-elevated rounded-full overflow-hidden border border-bg-border">
          <div
            className="h-full rounded-full transition-all duration-500 progress-shine"
            style={{ width: `${progress}%` }}
          />
        </div>
        <span className="font-mono text-sm text-cyber-green w-10 text-right">{progress}%</span>
      </div>

      {/* Phase indicators */}
      <div className="flex gap-1">
        {PHASES.map((p, i) => {
          const done    = i < currentIdx;
          const active  = i === currentIdx && phase !== "done" && phase !== "failed";
          const pending = i > currentIdx;
          return (
            <div key={p.key} className="flex-1 text-center">
              <div className={cn(
                "h-1 rounded-full mb-1 transition-all duration-300",
                done   ? "bg-cyber-green"         :
                active ? "bg-cyber-green animate-pulse" :
                "bg-bg-elevated",
              )} />
              <span className={cn(
                "text-[10px] font-mono hidden sm:block",
                done   ? "text-cyber-green" :
                active ? "text-cyber-green font-semibold" :
                "text-gray-700",
              )}>
                {p.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
