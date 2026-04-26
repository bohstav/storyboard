import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { generations } from "@/lib/db/schema";
import { getModel } from "@/lib/models";
import { enqueueSubmit } from "@/lib/queue";
import { computeIdempotencyKey } from "@/lib/idempotency";
import { csrfGuard } from "@/lib/csrf";
import { eq, and, gt } from "drizzle-orm";

const DEDUP_WINDOW_MS = 60_000;
const MAX_PROMPT_LENGTH = 10_000;

export async function POST(request: Request) {
  const denied = csrfGuard(request);
  if (denied) return denied;

  const session = await getSession();
  if (!session.isLoggedIn || !session.userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { projectId, prompt, negativePrompt, modelId, aspectRatio, quality, batchSize, seed, extraParams } = body;

  if (!projectId || !prompt || !modelId) {
    return Response.json(
      { error: "projectId, prompt, and modelId are required" },
      { status: 400 }
    );
  }

  if (typeof prompt !== "string" || prompt.length > MAX_PROMPT_LENGTH) {
    return Response.json({ error: "Prompt too long" }, { status: 400 });
  }

  if (negativePrompt && (typeof negativePrompt !== "string" || negativePrompt.length > MAX_PROMPT_LENGTH)) {
    return Response.json({ error: "Negative prompt too long" }, { status: 400 });
  }

  if (typeof projectId !== "string" || typeof modelId !== "string") {
    return Response.json({ error: "Invalid field types" }, { status: 400 });
  }

  const model = getModel(modelId);
  if (!model) {
    return Response.json({ error: `Unknown model: ${modelId}` }, { status: 400 });
  }

  const ratio = aspectRatio || model.defaultRatio;
  if (!model.supportedRatios.includes(ratio)) {
    return Response.json({ error: `Unsupported ratio: ${ratio}` }, { status: 400 });
  }

  const qual = quality || model.defaultQuality;
  if (!model.supportedQualities.includes(qual)) {
    return Response.json({ error: `Unsupported quality: ${qual}` }, { status: 400 });
  }

  const batch = Math.min(batchSize || model.maxBatchSize, model.maxBatchSize);

  const idempotencyKey = computeIdempotencyKey(prompt, modelId, {
    negativePrompt,
    aspectRatio: ratio,
    quality: qual,
    batchSize: batch,
    seed,
  });

  const windowStart = new Date(Date.now() - DEDUP_WINDOW_MS);
  const [existing] = await db
    .select({ id: generations.id, status: generations.status })
    .from(generations)
    .where(
      and(
        eq(generations.idempotencyKey, idempotencyKey),
        gt(generations.createdAt, windowStart)
      )
    )
    .limit(1);

  if (existing) {
    return Response.json(
      { generationId: existing.id, deduplicated: true },
      { status: 200 }
    );
  }

  const [gen] = await db
    .insert(generations)
    .values({
      projectId,
      userId: session.userId,
      idempotencyKey,
      prompt,
      negativePrompt: negativePrompt || null,
      modelId,
      aspectRatio: ratio,
      quality: qual,
      batchSize: batch,
      seed: seed ? BigInt(seed) : null,
      extraParamsJson: extraParams || null,
      status: "queued",
    })
    .returning({ id: generations.id });

  await enqueueSubmit(gen.id);

  return Response.json({ generationId: gen.id }, { status: 201 });
}
