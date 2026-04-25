import { db } from "@/lib/db";
import { generations } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { enqueueDownload } from "@/lib/queue";
import { publishGenerationEvent } from "@/lib/generation-events";

interface KieWebhookPayload {
  taskId: string;
  status: "completed" | "failed";
  images?: Array<{
    url: string;
    width: number;
    height: number;
  }>;
  errorMessage?: string;
}

export async function POST(request: Request) {
  let body: KieWebhookPayload;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!body.taskId) {
    return Response.json({ error: "Missing taskId" }, { status: 400 });
  }

  const [gen] = await db
    .select({ id: generations.id, status: generations.status })
    .from(generations)
    .where(eq(generations.kieTaskId, body.taskId))
    .limit(1);

  if (!gen) {
    return Response.json({ error: "Unknown taskId" }, { status: 404 });
  }

  if (gen.status === "succeeded" || gen.status === "failed" || gen.status === "cancelled") {
    return Response.json({ ok: true, skipped: true });
  }

  if (body.status === "completed" && body.images?.length) {
    await enqueueDownload(gen.id, body.taskId, body.images);
    await publishGenerationEvent({
      generationId: gen.id,
      status: "polling",
      imageCount: body.images.length,
    });
  } else if (body.status === "failed") {
    await db
      .update(generations)
      .set({
        status: "failed",
        errorMessage: body.errorMessage || "Kie.ai reported failure",
        completedAt: new Date(),
      })
      .where(eq(generations.id, gen.id));

    await publishGenerationEvent({
      generationId: gen.id,
      status: "failed",
      errorMessage: body.errorMessage || "Kie.ai reported failure",
    });
  }

  return Response.json({ ok: true });
}
