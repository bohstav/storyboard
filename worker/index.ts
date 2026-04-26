import { Worker } from "bullmq";
import IORedis from "ioredis";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { eq } from "drizzle-orm";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import * as schema from "../src/lib/db/schema";
import {
  createTask,
  getTaskStatus,
  KieApiError,
  type CreateTaskParams,
} from "../src/lib/kie-client";
import { getModel } from "../src/lib/models";
import type { SubmitJobData, PollJobData, DownloadJobData } from "../src/lib/queue";
import { createLogger } from "../src/lib/logger";

const log = createLogger("worker");

const connection = new IORedis(process.env.REDIS_URL || "redis://localhost:6379", {
  maxRetriesPerRequest: null,
});

const pubRedis = new IORedis(process.env.REDIS_URL || "redis://localhost:6379", {
  maxRetriesPerRequest: null,
});

const client = postgres(process.env.DATABASE_URL!, { max: 5 });
const db = drizzle(client, { schema });

const s3 = new S3Client({
  endpoint: `http${process.env.MINIO_USE_SSL === "true" ? "s" : ""}://${process.env.MINIO_ENDPOINT || "localhost"}:${process.env.MINIO_PORT || "9000"}`,
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.MINIO_ACCESS_KEY || "minioadmin",
    secretAccessKey: process.env.MINIO_SECRET_KEY || "minioadmin",
  },
  forcePathStyle: true,
});

const BUCKET = process.env.MINIO_BUCKET || "storyboard";
const MAX_POLL_ATTEMPTS = 120;

async function publishEvent(generationId: string, event: Record<string, unknown>) {
  await pubRedis.publish(`gen:${generationId}`, JSON.stringify({ generationId, ...event }));
}

async function handleSubmit(data: SubmitJobData) {
  const { generationId } = data;

  const [gen] = await db
    .select()
    .from(schema.generations)
    .where(eq(schema.generations.id, generationId))
    .limit(1);

  if (!gen) throw new Error(`Generation ${generationId} not found`);
  if (gen.status !== "queued") return;

  const model = getModel(gen.modelId);
  if (!model) throw new Error(`Unknown model: ${gen.modelId}`);

  const params: CreateTaskParams = {
    modelId: model.kieModelId,
    prompt: gen.prompt,
    negativePrompt: gen.negativePrompt || undefined,
    aspectRatio: gen.aspectRatio,
    quality: gen.quality,
    batchSize: gen.batchSize,
    seed: gen.seed ? gen.seed.toString() : undefined,
    extraParams: gen.extraParamsJson as Record<string, unknown> | undefined,
  };

  const result = await createTask(params);

  await db
    .update(schema.generations)
    .set({ status: "submitted", kieTaskId: result.data.taskId })
    .where(eq(schema.generations.id, generationId));

  await publishEvent(generationId, { status: "submitted" });

  const { Queue } = await import("bullmq");
  const queue = new Queue("generation", { connection });
  const delay = 2000;
  await queue.add("poll", {
    generationId,
    kieTaskId: result.data.taskId,
    attempt: 0,
  } satisfies PollJobData, { delay });
  await queue.close();
}

async function handlePoll(data: PollJobData) {
  const { generationId, kieTaskId, attempt } = data;

  if (attempt >= MAX_POLL_ATTEMPTS) {
    await db
      .update(schema.generations)
      .set({
        status: "failed",
        errorMessage: "Polling timeout — task did not complete",
        completedAt: new Date(),
      })
      .where(eq(schema.generations.id, generationId));
    await publishEvent(generationId, { status: "failed", errorMessage: "Polling timeout" });
    return;
  }

  const [gen] = await db
    .select({ status: schema.generations.status })
    .from(schema.generations)
    .where(eq(schema.generations.id, generationId))
    .limit(1);

  if (!gen || gen.status === "succeeded" || gen.status === "failed" || gen.status === "cancelled") {
    return;
  }

  const result = await getTaskStatus(kieTaskId);
  const task = result.data;

  if (task.status === "completed" && task.images?.length) {
    await db
      .update(schema.generations)
      .set({ status: "polling" })
      .where(eq(schema.generations.id, generationId));

    await publishEvent(generationId, {
      status: "polling",
      imageCount: task.images.length,
    });

    const { Queue } = await import("bullmq");
    const queue = new Queue("generation", { connection });
    await queue.add("download", {
      generationId,
      kieTaskId,
      images: task.images,
    } satisfies DownloadJobData, {
      attempts: 3,
      backoff: { type: "exponential", delay: 3000 },
    });
    await queue.close();
    return;
  }

  if (task.status === "failed") {
    await db
      .update(schema.generations)
      .set({
        status: "failed",
        errorMessage: task.errorMessage || "Kie.ai task failed",
        completedAt: new Date(),
      })
      .where(eq(schema.generations.id, generationId));
    await publishEvent(generationId, {
      status: "failed",
      errorMessage: task.errorMessage || "Kie.ai task failed",
    });
    return;
  }

  if (gen.status !== "polling") {
    await db
      .update(schema.generations)
      .set({ status: "polling" })
      .where(eq(schema.generations.id, generationId));
  }

  await publishEvent(generationId, {
    status: "polling",
    progress: task.progress,
  });

  const nextDelay = Math.min(2000 * Math.pow(1.5, attempt), 30000);
  const { Queue } = await import("bullmq");
  const queue = new Queue("generation", { connection });
  await queue.add("poll", {
    generationId,
    kieTaskId,
    attempt: attempt + 1,
  } satisfies PollJobData, { delay: nextDelay });
  await queue.close();
}

async function handleDownload(data: DownloadJobData) {
  const { generationId, images } = data;

  const [gen] = await db
    .select()
    .from(schema.generations)
    .where(eq(schema.generations.id, generationId))
    .limit(1);

  if (!gen) throw new Error(`Generation ${generationId} not found`);
  if (gen.status === "succeeded") return;

  const model = getModel(gen.modelId);
  const costPerImage = model?.costPerImage ?? 0;

  for (let i = 0; i < images.length; i++) {
    const img = images[i];
    const response = await fetch(img.url);
    if (!response.ok) {
      throw new Error(`Failed to download image from ${img.url}: ${response.status}`);
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    const ext = img.url.includes(".png") ? "png" : "jpg";
    const storageKey = `generations/${generationId}/${i}.${ext}`;
    const thumbnailKey = `generations/${generationId}/${i}_thumb.${ext}`;

    await s3.send(
      new PutObjectCommand({
        Bucket: BUCKET,
        Key: storageKey,
        Body: buffer,
        ContentType: ext === "png" ? "image/png" : "image/jpeg",
      })
    );

    await s3.send(
      new PutObjectCommand({
        Bucket: BUCKET,
        Key: thumbnailKey,
        Body: buffer,
        ContentType: ext === "png" ? "image/png" : "image/jpeg",
      })
    );

    await db.insert(schema.generatedImages).values({
      generationId,
      storageKey,
      thumbnailKey,
      width: img.width,
      height: img.height,
      fileSizeBytes: buffer.length,
      kieUrlOriginal: img.url,
      sequenceIndex: i,
    });
  }

  const totalCost = (costPerImage * images.length).toFixed(4);
  const monthBucket = new Date().toISOString().slice(0, 7);

  await db
    .update(schema.generations)
    .set({
      status: "succeeded",
      costUsd: totalCost,
      completedAt: new Date(),
    })
    .where(eq(schema.generations.id, generationId));

  await db.insert(schema.costLedger).values({
    userId: gen.userId,
    generationId,
    amountUsd: totalCost,
    monthBucket,
  });

  await publishEvent(generationId, {
    status: "succeeded",
    imageCount: images.length,
  });
}

const worker = new Worker(
  "generation",
  async (job) => {
    log.info("Processing job", { jobName: job.name, jobId: job.id });

    switch (job.name) {
      case "submit":
        await handleSubmit(job.data as SubmitJobData);
        break;
      case "poll":
        await handlePoll(job.data as PollJobData);
        break;
      case "download":
        await handleDownload(job.data as DownloadJobData);
        break;
      default:
        log.warn("Unknown job type", { jobName: job.name });
    }
  },
  {
    connection,
    concurrency: 5,
    settings: {
      backoffStrategy: (attemptsMade: number) => {
        return Math.min(2000 * Math.pow(2, attemptsMade), 30000);
      },
    },
  }
);

worker.on("completed", (job) => {
  log.info("Job completed", { jobId: job.id, jobName: job.name });
});

worker.on("failed", (job, err) => {
  log.error("Job failed", err, { jobId: job?.id, jobName: job?.name });

  if (err instanceof KieApiError && !err.isRetryable) {
    log.error("Non-retryable Kie.ai error, marking generation failed", err, {
      statusCode: err.statusCode,
      generationId: job?.data?.generationId,
    });
    if (job?.data?.generationId) {
      db.update(schema.generations)
        .set({
          status: "failed",
          errorMessage: `Kie.ai ${err.statusCode}: ${err.message}`,
          completedAt: new Date(),
        })
        .where(eq(schema.generations.id, job.data.generationId))
        .then(() =>
          publishEvent(job.data.generationId, {
            status: "failed",
            errorMessage: err.message,
          })
        )
        .catch((e) => log.error("Failed to update generation status", e));
    }
  }
});

worker.on("ready", () => {
  log.info("BullMQ worker connected and ready");
});

worker.on("error", (err) => {
  log.error("Worker error", err);
});

log.info("Worker starting");
