"use client";
import { useState } from "react";
import { ChevronDown, ChevronRight, FileCode, Link } from "lucide-react";
import { SeverityBadge } from "./ui/severity-badge";
import { cn } from "@/lib/utils";
import type { Finding } from "@/lib/types";

const SOURCE_LABEL = {
  static:  "Static",
  http:    "HTTP Probe",
  ai:      "AI Analysis",
  shannon: "Shannon",
};

interface Props {
  finding:   Finding;
  index:     number;
  className?: string;
}

export function FindingCard({ finding, index, className }: Props) {
  const [open, setOpen] = useState(finding.severity === "critical");

  return (
    <div className={cn(
      "border rounded-lg overflow-hidden transition-all",
      finding.severity === "critical" ? "border-red-900/60 bg-red-950/10"   :
      finding.severity === "high"     ? "border-orange-900/60 bg-orange-950/10" :
      finding.severity === "medium"   ? "border-yellow-900/40 bg-yellow-950/5"  :
      "border-bg-border bg-bg-elevated",
      className,
    )}>
      {/* Header */}
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-white/5 transition-colors"
      >
        <span className="text-gray-600 font-mono text-xs w-6 shrink-0">#{String(index).padStart(2,"0")}</span>
        <SeverityBadge severity={finding.severity} size="sm" className="shrink-0" />
        <span className="flex-1 text-sm font-medium text-gray-200 truncate">{finding.title}</span>
        <span className="text-xs text-gray-600 shrink-0 hidden sm:block">{finding.category}</span>
        <span className="text-xs text-gray-700 shrink-0 bg-bg-border px-2 py-0.5 rounded hidden sm:block">
          {SOURCE_LABEL[finding.source]}
        </span>
        {open ? <ChevronDown className="w-4 h-4 text-gray-600 shrink-0" /> : <ChevronRight className="w-4 h-4 text-gray-600 shrink-0" />}
      </button>

      {/* Body */}
      {open && (
        <div className="px-4 pb-4 space-y-4 border-t border-white/5 pt-3">
          {/* Meta */}
          <div className="flex flex-wrap gap-3 text-xs">
            {finding.cvss  && <span className="font-mono bg-black/40 border border-white/10 px-2 py-1 rounded text-gray-300">CVSS {finding.cvss}</span>}
            {finding.owasp && <span className="font-mono bg-black/40 border border-white/10 px-2 py-1 rounded text-gray-300">{finding.owasp}</span>}
            {finding.cwe   && <span className="font-mono bg-black/40 border border-white/10 px-2 py-1 rounded text-gray-300">{finding.cwe}</span>}
            {finding.file  && (
              <span className="font-mono flex items-center gap-1 bg-black/40 border border-white/10 px-2 py-1 rounded text-cyber-blue">
                <FileCode className="w-3 h-3" />
                {finding.file}{finding.line ? `:${finding.line}` : ""}
              </span>
            )}
          </div>

          {/* Description */}
          <div>
            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Description</h4>
            <p className="text-sm text-gray-300 leading-relaxed">{finding.description}</p>
          </div>

          {/* Code snippet */}
          {finding.snippet && (
            <div>
              <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Vulnerable Code</h4>
              <pre className="text-xs bg-black/60 border border-white/10 rounded p-3 overflow-x-auto text-red-300 font-mono whitespace-pre-wrap">
                {finding.snippet}
              </pre>
            </div>
          )}

          {/* Remediation */}
          <div>
            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Remediation</h4>
            <p className="text-sm text-cyber-green/80 leading-relaxed">{finding.remediation}</p>
          </div>

          {/* References */}
          {finding.references && finding.references.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">References</h4>
              {finding.references.map((r, i) => (
                <a key={i} href={r} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-1 text-xs text-cyber-blue hover:underline">
                  <Link className="w-3 h-3" />{r}
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
