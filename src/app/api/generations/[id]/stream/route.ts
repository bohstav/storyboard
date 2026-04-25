import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { generations } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { subscribeToGeneration, type GenerationEvent } from "@/lib/generation-events";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session.isLoggedIn || !session.userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const [gen] = await db
    .select({ id: generations.id, status: generations.status })
    .from(generations)
    .where(eq(generations.id, id))
    .limit(1);

  if (!gen) {
    return Response.json({ error: "Generation not found" }, { status: 404 });
  }

  if (gen.status === "succeeded" || gen.status === "failed" || gen.status === "cancelled") {
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ generationId: id, status: gen.status })}\n\n`)
        );
        controller.close();
      },
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  }

  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | null = null;

  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(
        encoder.encode(`data: ${JSON.stringify({ generationId: id, status: gen.status })}\n\n`)
      );

      unsubscribe = subscribeToGeneration(
        id,
        (event: GenerationEvent) => {
          try {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
            if (event.status === "succeeded" || event.status === "failed" || event.status === "cancelled") {
              controller.close();
              unsubscribe?.();
            }
          } catch {
            // stream already closed
          }
        },
        () => {
          try {
            controller.close();
          } catch {
            // already closed
          }
        }
      );

      request.signal.addEventListener("abort", () => {
        unsubscribe?.();
        try {
          controller.close();
        } catch {
          // already closed
        }
      });
    },
    cancel() {
      unsubscribe?.();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
