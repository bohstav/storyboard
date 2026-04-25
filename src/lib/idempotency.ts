import { createHash } from "crypto";

export function computeIdempotencyKey(
  prompt: string,
  modelId: string,
  params: {
    negativePrompt?: string;
    aspectRatio?: string;
    quality?: string;
    batchSize?: number;
    seed?: string;
  }
): string {
  const input = JSON.stringify({
    prompt: prompt.trim().toLowerCase(),
    modelId,
    negativePrompt: params.negativePrompt?.trim().toLowerCase() || "",
    aspectRatio: params.aspectRatio || "1:1",
    quality: params.quality || "1K",
    batchSize: params.batchSize || 4,
    seed: params.seed || "",
  });
  return createHash("sha256").update(input).digest("hex");
}
