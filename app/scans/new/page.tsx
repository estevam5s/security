"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Shield, ArrowLeft, Folder, Globe, Cpu, CheckCircle2, AlertCircle, ChevronDown, ChevronUp, Key } from "lucide-react";
import { cn } from "@/lib/utils";

interface ModuleToggle {
  key:   "static" | "http" | "ai" | "shannon";
  label: string;
  desc:  string;
  icon:  string;
  req?:  string;
}

const MODULES: ModuleToggle[] = [
  { key: "static",  label: "Static Analysis",   icon: "🔍", desc: "Scans source code for vulnerable patterns (SQLi, XSS, secrets, SSRF...)" },
  { key: "http",    label: "HTTP Probing",       icon: "🌐", desc: "Tests live endpoints for misconfigs, auth bypass and missing headers" },
  { key: "ai",      label: "AI Analysis",        icon: "🤖", desc: "Semantic code analysis using AI (OpenRouter ou Anthropic)" },
  { key: "shannon", label: "Shannon Scanner",    icon: "⚡", desc: "Deep scan via Shannon CLI (requer ANTHROPIC_API_KEY + shannon instalado)", req: "ANTHROPIC_API_KEY" },
];

const OPENROUTER_PRESETS = [
  { label: "MiniMax M2.5 (Free)",   value: "minimax/minimax-m2.5:free" },
  { label: "GPT-4o Mini",           value: "openai/gpt-4o-mini" },
  { label: "Claude 3 Haiku",        value: "anthropic/claude-3-haiku" },
  { label: "Llama 3.1 8B (Free)",   value: "meta-llama/llama-3.1-8b-instruct:free" },
  { label: "Gemini Flash 1.5",      value: "google/gemini-flash-1.5" },
  { label: "Custom...",             value: "__custom__" },
];

const ANTHROPIC_PRESETS = [
  { label: "Claude Sonnet 4.6",  value: "claude-sonnet-4-6" },
  { label: "Claude Haiku 4.5",   value: "claude-haiku-4-5-20251001" },
  { label: "Claude Opus 4.6",    value: "claude-opus-4-6" },
  { label: "Custom...",          value: "__custom__" },
];

export default function NewScanPage() {
  const router = useRouter();

  // Target
  const [name,      setName]      = useState("");
  const [localPath, setLocalPath] = useState("");
  const [targetUrl, setTargetUrl] = useState("");
  const [mode,      setMode]      = useState<"local" | "url">("local");

  // Modules
  const [modules, setModules] = useState({ static: true, http: false, ai: true, shannon: false });
  const toggleModule = (key: keyof typeof modules) => setModules((m) => ({ ...m, [key]: !m[key] }));

  // AI config
  const [aiProvider, setAiProvider] = useState<"openrouter" | "anthropic">("openrouter");
  const [aiModelPreset, setAiModelPreset] = useState("minimax/minimax-m2.5:free");
  const [aiModelCustom, setAiModelCustom] = useState("");
  const [aiApiKey,      setAiApiKey]      = useState("");
  const [showAiConfig,  setShowAiConfig]  = useState(true);

  // Submit
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState("");

  const currentPresets = aiProvider === "openrouter" ? OPENROUTER_PRESETS : ANTHROPIC_PRESETS;
  const effectiveModel = aiModelPreset === "__custom__" ? aiModelCustom : aiModelPreset;

  function handleProviderChange(p: "openrouter" | "anthropic") {
    setAiProvider(p);
    setAiModelPreset(p === "openrouter" ? "minimax/minimax-m2.5:free" : "claude-sonnet-4-6");
    setAiModelCustom("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const target = mode === "local" ? localPath.trim() : targetUrl.trim();
    if (!name.trim() || !target) {
      setError("Nome e target são obrigatórios.");
      return;
    }
    if (modules.ai && aiModelPreset === "__custom__" && !aiModelCustom.trim()) {
      setError("Informe o nome do modelo customizado.");
      return;
    }

    setLoading(true);
    try {
      const body = {
        name: name.trim(),
        localPath: mode === "local" ? target : undefined,
        targetUrl: mode === "url"   ? target : undefined,
        modules,
        ai: {
          provider: aiProvider,
          model:    effectiveModel || undefined,
          apiKey:   aiApiKey.trim() || undefined,
        },
      };

      const res = await fetch("/api/scans", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify(body),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Falha ao criar scan");
      }

      const scan = await res.json();
      await fetch(`/api/scans/${scan.id}/run`, { method: "POST" });
      router.push(`/scans/${scan.id}`);
    } catch (err) {
      setError(String(err));
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-bg">
      <nav className="border-b border-bg-border bg-bg-surface/80 backdrop-blur sticky top-0 z-50">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center gap-3">
          <Link href="/" className="text-gray-400 hover:text-white transition-colors">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <Shield className="w-4 h-4 text-cyber-green" />
          <span className="font-bold text-white">CyberGuard AI</span>
          <span className="text-gray-600">/</span>
          <span className="text-gray-400">New Scan</span>
        </div>
      </nav>

      <main className="max-w-3xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-black text-white mb-1">Configure Security Scan</h1>
          <p className="text-gray-400">Defina o target, módulos de análise e provedor de IA.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">

          {/* Scan name */}
          <div className="bg-bg-surface border border-bg-border rounded-xl p-5">
            <label className="block text-sm font-semibold text-gray-300 mb-2">Nome do Scan</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="ex: BizAnalyticsAI — Auditoria de Produção"
              className="w-full bg-bg-elevated border border-bg-border rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-cyber-green/50 transition-colors"
            />
          </div>

          {/* Target */}
          <div className="bg-bg-surface border border-bg-border rounded-xl p-5">
            <label className="block text-sm font-semibold text-gray-300 mb-3">Target</label>
            <div className="flex gap-2 mb-4">
              {(["local", "url"] as const).map((m) => (
                <button key={m} type="button" onClick={() => setMode(m)}
                  className={cn(
                    "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border transition-colors",
                    mode === m
                      ? "bg-cyber-green/10 border-cyber-green/40 text-cyber-green"
                      : "bg-bg-elevated border-bg-border text-gray-400 hover:text-white",
                  )}>
                  {m === "local" ? <Folder className="w-4 h-4" /> : <Globe className="w-4 h-4" />}
                  {m === "local" ? "Projeto Local" : "URL Remota"}
                </button>
              ))}
            </div>

            {mode === "local" ? (
              <>
                <input
                  value={localPath}
                  onChange={(e) => setLocalPath(e.target.value)}
                  placeholder="/caminho/absoluto/para/projeto"
                  className="w-full bg-bg-elevated border border-bg-border rounded-lg px-4 py-2.5 text-sm font-mono text-white placeholder-gray-600 focus:outline-none focus:border-cyber-green/50 transition-colors"
                />
                <p className="mt-1.5 text-xs text-gray-600">
                  Caminho absoluto do diretório do projeto nesta máquina.
                </p>
              </>
            ) : (
              <>
                <input
                  value={targetUrl}
                  onChange={(e) => setTargetUrl(e.target.value)}
                  placeholder="https://seu-site.com"
                  className="w-full bg-bg-elevated border border-bg-border rounded-lg px-4 py-2.5 text-sm font-mono text-white placeholder-gray-600 focus:outline-none focus:border-cyber-green/50 transition-colors"
                />
                <p className="mt-1.5 text-xs text-gray-600">
                  HTTP probing será executado contra esta URL.
                </p>
              </>
            )}
          </div>

          {/* Modules */}
          <div className="bg-bg-surface border border-bg-border rounded-xl p-5">
            <label className="block text-sm font-semibold text-gray-300 mb-3">Módulos de Análise</label>
            <div className="space-y-2">
              {MODULES.map((mod) => {
                const enabled   = modules[mod.key];
                const needsUrl  = mod.key === "http" && mode !== "url";
                const disabled  = needsUrl;
                return (
                  <div key={mod.key}
                    onClick={() => !disabled && toggleModule(mod.key)}
                    className={cn(
                      "flex items-start gap-3 p-3 rounded-lg border transition-all",
                      enabled && !disabled
                        ? "border-cyber-green/30 bg-cyber-green/5 cursor-pointer"
                        : disabled
                          ? "border-bg-border bg-bg-elevated opacity-40 cursor-not-allowed"
                          : "border-bg-border bg-bg-elevated hover:border-gray-700 cursor-pointer",
                    )}>
                    <div className={cn(
                      "w-5 h-5 rounded border-2 mt-0.5 shrink-0 flex items-center justify-center transition-all",
                      enabled && !disabled ? "border-cyber-green bg-cyber-green" : "border-gray-600",
                    )}>
                      {enabled && !disabled && <CheckCircle2 className="w-3 h-3 text-black" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span>{mod.icon}</span>
                        <span className="text-sm font-medium text-gray-200">{mod.label}</span>
                        {mod.req && (
                          <span className="text-[10px] font-mono bg-bg-border text-gray-500 px-1.5 py-0.5 rounded">{mod.req}</span>
                        )}
                        {needsUrl && <span className="text-[10px] text-yellow-600">Requer URL como target</span>}
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">{mod.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* AI Config — collapsible */}
          {modules.ai && (
            <div className="bg-bg-surface border border-bg-border rounded-xl overflow-hidden">
              <button type="button"
                onClick={() => setShowAiConfig(!showAiConfig)}
                className="w-full flex items-center justify-between px-5 py-4 hover:bg-white/5 transition-colors">
                <div className="flex items-center gap-2">
                  <Key className="w-4 h-4 text-cyber-green" />
                  <span className="text-sm font-semibold text-gray-300">Configuração de IA</span>
                  <span className={cn(
                    "text-xs font-mono px-2 py-0.5 rounded border",
                    aiProvider === "openrouter"
                      ? "bg-purple-950/60 text-purple-300 border-purple-800/40"
                      : "bg-orange-950/60 text-orange-300 border-orange-800/40",
                  )}>
                    {aiProvider === "openrouter" ? "OpenRouter" : "Anthropic"}
                  </span>
                </div>
                {showAiConfig ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
              </button>

              {showAiConfig && (
                <div className="px-5 pb-5 space-y-4 border-t border-bg-border pt-4">

                  {/* Provider toggle */}
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Provedor</label>
                    <div className="flex gap-2">
                      {(["openrouter", "anthropic"] as const).map((p) => (
                        <button key={p} type="button"
                          onClick={() => handleProviderChange(p)}
                          className={cn(
                            "flex-1 py-2 px-3 rounded-lg border text-sm font-medium transition-all",
                            aiProvider === p
                              ? p === "openrouter"
                                ? "bg-purple-950/60 border-purple-700/50 text-purple-300"
                                : "bg-orange-950/60 border-orange-700/50 text-orange-300"
                              : "bg-bg-elevated border-bg-border text-gray-500 hover:text-gray-300",
                          )}>
                          {p === "openrouter" ? "🔀 OpenRouter" : "🟠 Anthropic"}
                        </button>
                      ))}
                    </div>
                    {aiProvider === "openrouter" && (
                      <p className="mt-1.5 text-xs text-gray-600">
                        OpenRouter suporta +200 modelos (incluindo gratuitos).
                        <a href="https://openrouter.ai/models" target="_blank" rel="noopener noreferrer"
                          className="ml-1 text-purple-400 hover:underline">Ver modelos →</a>
                      </p>
                    )}
                    {aiProvider === "anthropic" && (
                      <p className="mt-1.5 text-xs text-gray-600">
                        Acesso direto à API Anthropic. Também necessário para Shannon.
                      </p>
                    )}
                  </div>

                  {/* Model selector */}
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Modelo</label>
                    <select
                      value={aiModelPreset}
                      onChange={(e) => setAiModelPreset(e.target.value)}
                      className="w-full bg-bg-elevated border border-bg-border rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-cyber-green/50 transition-colors"
                    >
                      {currentPresets.map((p) => (
                        <option key={p.value} value={p.value}>{p.label}</option>
                      ))}
                    </select>
                    {aiModelPreset === "__custom__" && (
                      <input
                        value={aiModelCustom}
                        onChange={(e) => setAiModelCustom(e.target.value)}
                        placeholder={aiProvider === "openrouter" ? "openai/gpt-4o" : "claude-3-5-haiku-20241022"}
                        className="mt-2 w-full bg-bg-elevated border border-bg-border rounded-lg px-4 py-2.5 text-sm font-mono text-white placeholder-gray-600 focus:outline-none focus:border-cyber-green/50"
                      />
                    )}
                    {aiModelPreset !== "__custom__" && (
                      <p className="mt-1 text-xs font-mono text-gray-700">{effectiveModel}</p>
                    )}
                  </div>

                  {/* API Key override */}
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                      API Key <span className="text-gray-700 font-normal normal-case">(deixe vazio para usar variável de ambiente)</span>
                    </label>
                    <input
                      type="password"
                      value={aiApiKey}
                      onChange={(e) => setAiApiKey(e.target.value)}
                      placeholder={aiProvider === "openrouter" ? "sk-or-v1-..." : "sk-ant-..."}
                      className="w-full bg-bg-elevated border border-bg-border rounded-lg px-4 py-2.5 text-sm font-mono text-white placeholder-gray-700 focus:outline-none focus:border-cyber-green/50 transition-colors"
                    />
                    <p className="mt-1 text-xs text-gray-600">
                      {aiProvider === "openrouter"
                        ? "Variável de env: OPENROUTER_API_KEY"
                        : "Variável de env: ANTHROPIC_API_KEY"}
                    </p>
                  </div>

                </div>
              )}
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="flex items-center gap-2 text-red-400 bg-red-950/30 border border-red-900/50 rounded-lg px-4 py-3 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className={cn(
              "w-full flex items-center justify-center gap-2 py-3.5 rounded-xl font-bold text-black transition-all text-sm",
              loading
                ? "bg-cyber-green/50 cursor-wait"
                : "bg-cyber-green hover:bg-cyber-green/90 hover:shadow-cyber-green",
            )}>
            {loading ? (
              <><Cpu className="w-5 h-5 animate-spin" />Iniciando scan...</>
            ) : (
              <><Shield className="w-5 h-5" />Iniciar Security Scan</>
            )}
          </button>

        </form>
      </main>
    </div>
  );
}
