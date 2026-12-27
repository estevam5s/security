import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { createScan } from "@/lib/scanner";
import type { ScanConfig } from "@/lib/types";

export async function GET() {
  return NextResponse.json(db.list());
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, localPath, targetUrl, modules = {}, ai = {} } = body;

    if (!name?.trim()) {
      return NextResponse.json({ error: "name is required" }, { status: 400 });
    }
    if (!localPath && !targetUrl) {
      return NextResponse.json({ error: "localPath or targetUrl is required" }, { status: 400 });
    }

    // Resolve provider + model with env fallbacks
    const aiProvider = (ai.provider ?? process.env.AI_PROVIDER ?? "anthropic") as "anthropic" | "openrouter";
    const aiModel    = ai.model
      ?? (aiProvider === "openrouter"
        ? (process.env.OPENROUTER_MODEL ?? "minimax/minimax-m2.5:free")
        : (process.env.ANTHROPIC_MODEL  ?? "claude-sonnet-4-6"));

    const config: ScanConfig = {
      localPath:  localPath?.trim() || undefined,
      targetUrl:  targetUrl?.trim() || undefined,
      runStatic:  modules.static  !== false,
      runHttp:    modules.http    !== false,
      runAi:      modules.ai      !== false,
      runShannon: modules.shannon !== false,
      fileGlobs:    ["**/*.ts", "**/*.tsx", "**/*.js", "**/*.jsx"],
      excludeDirs:  ["node_modules", ".git", ".next", "dist", "build"],
      aiProvider,
      aiModel,
      aiApiKey:     ai.apiKey || undefined,
      aiMaxTokens:  4096,
    };

    const scan = createScan(name.trim(), config);
    return NextResponse.json(scan, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
