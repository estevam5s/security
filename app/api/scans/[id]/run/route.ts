import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { runScan } from "@/lib/scanner";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const scan = db.get(id);
  if (!scan) return NextResponse.json({ error: "Scan not found" }, { status: 404 });
  if (scan.status === "running") {
    return NextResponse.json({ error: "Scan already running" }, { status: 409 });
  }

  // Fire and forget — results stream via SSE
  runScan(id).catch((err) => {
    console.error(`[scan:${id}] Fatal error:`, err);
    db.update(id, { status: "failed", error: String(err) });
  });

  return NextResponse.json({ started: true, id });
}
