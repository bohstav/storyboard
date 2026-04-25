import IORedis from "ioredis";

const CHANNEL_PREFIX = "gen:";

export interface GenerationEvent {
  generationId: string;
  status: string;
  progress?: number;
  errorMessage?: string;
  imageCount?: number;
}

function getPubClient(): IORedis {
  return new IORedis(process.env.REDIS_URL || "redis://localhost:6379", {
    maxRetriesPerRequest: null,
  });
}

export async function publishGenerationEvent(event: GenerationEvent) {
  const client = getPubClient();
  try {
    await client.publish(
      `${CHANNEL_PREFIX}${event.generationId}`,
      JSON.stringify(event)
    );
  } finally {
    await client.quit();
  }
}

export function subscribeToGeneration(
  generationId: string,
  onEvent: (event: GenerationEvent) => void,
  onError?: (err: Error) => void
): () => void {
  const sub = new IORedis(process.env.REDIS_URL || "redis://localhost:6379", {
    maxRetriesPerRequest: null,
  });
  const channel = `${CHANNEL_PREFIX}${generationId}`;

  sub.subscribe(channel).catch((err) => onError?.(err));

  sub.on("message", (_ch: string, message: string) => {
    try {
      onEvent(JSON.parse(message));
    } catch {
      // ignore parse errors
    }
  });

  sub.on("error", (err) => onError?.(err));

  return () => {
    sub.unsubscribe(channel).catch(() => {});
    sub.quit().catch(() => {});
  };
}
