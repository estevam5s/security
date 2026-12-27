import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { registerController, unregisterController } from "@/lib/scanner";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const scan = db.get(id);
  if (!scan) {
    return new Response("Scan not found", { status: 404 });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      // Replay past logs and findings for catch-up
      for (const log of scan.logs ?? []) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "log", data: log })}\n\n`));
      }
      for (const finding of scan.findings ?? []) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "finding", data: finding })}\n\n`));
      }
      if (scan.progress > 0) {
        controller.enqueue(encoder.encode(
          `data: ${JSON.stringify({ type: "progress", data: { phase: scan.phase, progress: scan.progress } })}\n\n`
        ));
      }

      if (scan.status === "completed" && scan.summary) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "done", data: scan.summary })}\n\n`));
        controller.close();
        return;
      }
      if (scan.status === "failed") {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "error", data: { message: scan.error ?? "Unknown error" } })}\n\n`));
        controller.close();
        return;
      }

      // Register for live events
      registerController(id, controller);
    },
    cancel() {
      unregisterController(id);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type":  "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection":    "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
