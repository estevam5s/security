"use client";
import { cn } from "@/lib/utils";
import type { Severity } from "@/lib/types";

const CONFIG: Record<Severity, { label: string; className: string }> = {
  critical: { label: "CRITICAL", className: "bg-red-950/80 text-red-400 border-red-800/60 shadow-[0_0_8px_rgba(255,45,85,0.3)]" },
  high:     { label: "HIGH",     className: "bg-orange-950/80 text-orange-400 border-orange-800/60" },
  medium:   { label: "MEDIUM",   className: "bg-yellow-950/80 text-yellow-400 border-yellow-800/60" },
  low:      { label: "LOW",      className: "bg-blue-950/80 text-blue-400 border-blue-800/60" },
  info:     { label: "INFO",     className: "bg-gray-900/80 text-gray-400 border-gray-700/60" },
};

interface Props {
  severity: Severity;
  size?:    "sm" | "md";
  className?: string;
}

export function SeverityBadge({ severity, size = "md", className }: Props) {
  const c = CONFIG[severity];
  return (
    <span className={cn(
      "inline-flex items-center font-mono font-semibold border rounded px-2",
      size === "sm" ? "text-[10px] py-0.5" : "text-xs py-1",
      c.className,
      className,
    )}>
      {c.label}
    </span>
  );
}
