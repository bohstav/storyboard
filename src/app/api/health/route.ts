import { db } from "@/lib/db";
import { redis } from "@/lib/redis";
import { s3, BUCKET_NAME } from "@/lib/minio";
import { sql } from "drizzle-orm";
import { HeadBucketCommand } from "@aws-sdk/client-s3";

interface ComponentStatus {
  status: "ok" | "error";
  message?: string;
}

async function checkPostgres(): Promise<ComponentStatus> {
  try {
    await db.execute(sql`SELECT 1`);
    return { status: "ok" };
  } catch (e) {
    return { status: "error", message: (e as Error).message };
  }
}

async function checkRedis(): Promise<ComponentStatus> {
  try {
    const pong = await redis.ping();
    return pong === "PONG" ? { status: "ok" } : { status: "error", message: `Unexpected: ${pong}` };
  } catch (e) {
    return { status: "error", message: (e as Error).message };
  }
}

async function checkMinio(): Promise<ComponentStatus> {
  try {
    await s3.send(new HeadBucketCommand({ Bucket: BUCKET_NAME }));
    return { status: "ok" };
  } catch (e) {
    return { status: "error", message: (e as Error).message };
  }
}

async function checkWorker(): Promise<ComponentStatus> {
  try {
    const keys = await redis.keys("bull:generation:id");
    const info = await redis.info("clients");
    const connectedClients = parseInt(
      info.match(/connected_clients:(\d+)/)?.[1] || "0",
      10
    );
    if (connectedClients > 1) {
      return { status: "ok" };
    }
    const queueExists = await redis.exists("bull:generation:meta");
    return queueExists
      ? { status: "ok" }
      : { status: "error", message: "Worker queue not initialized" };
  } catch (e) {
    return { status: "error", message: (e as Error).message };
  }
}

export async function GET() {
  const [postgres, redisCheck, minio, worker] = await Promise.allSettled([
    checkPostgres(),
    checkRedis(),
    checkMinio(),
    checkWorker(),
  ]);

  const extract = (r: PromiseSettledResult<ComponentStatus>): ComponentStatus =>
    r.status === "fulfilled" ? r.value : { status: "error", message: (r.reason as Error).message };

  const components = {
    postgres: extract(postgres),
    redis: extract(redisCheck),
    minio: extract(minio),
    worker: extract(worker),
    app: { status: "ok" as const },
  };

  const allOk = Object.values(components).every((c) => c.status === "ok");

  return Response.json(
    {
      status: allOk ? "ok" : "degraded",
      timestamp: new Date().toISOString(),
      components,
    },
    { status: allOk ? 200 : 503 }
  );
}
