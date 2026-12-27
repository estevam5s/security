"use client";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import type { ScanLog, LogLevel } from "@/lib/types";

const LEVEL_COLOR: Record<LogLevel, string> = {
  info:    "text-gray-400",
  warn:    "text-yellow-400",
  error:   "text-red-400",
  success: "text-cyber-green",
  debug:   "text-gray-600",
};
const LEVEL_PREFIX: Record<LogLevel, string> = {
  info:    "[ INFO ]",
  warn:    "[ WARN ]",
  error:   "[ERROR ]",
  success: "[  OK  ]",
  debug:   "[DEBUG ]",
};

function fmtTime(ts: number) {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}:${String(d.getSeconds()).padStart(2,"0")}`;
}

interface Props {
  logs:       ScanLog[];
  maxHeight?: string;
  className?: string;
}

export function TerminalLog({ logs, maxHeight = "320px", className }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [logs.length]);

  return (
    <div
      ref={ref}
      className={cn(
        "bg-black/60 border border-bg-border rounded-lg font-mono text-xs overflow-y-auto p-4 space-y-1",
        className,
      )}
      style={{ maxHeight }}
    >
      {logs.length === 0 ? (
        <div className="text-gray-600 italic">Aguardando início do scan...</div>
      ) : (
        logs.map((log, i) => (
          <div key={i} className="flex gap-3 leading-relaxed">
            <span className="text-gray-700 shrink-0 select-none">{fmtTime(log.ts)}</span>
            <span className={cn("shrink-0 select-none", LEVEL_COLOR[log.level])}>
              {LEVEL_PREFIX[log.level]}
            </span>
            <span className={cn(LEVEL_COLOR[log.level], "break-all")}>{log.message}</span>
          </div>
        ))
      )}
      <div className="text-cyber-green animate-pulse">█</div>
    </div>
  );
}
