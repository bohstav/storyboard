import { Worker, Queue } from "bullmq";
import IORedis from "ioredis";

const connection = new IORedis(process.env.REDIS_URL || "redis://localhost:6379", {
  maxRetriesPerRequest: null,
});

export const generationQueue = new Queue("generation", { connection });

const worker = new Worker(
  "generation",
  async (job) => {
    console.log(`Processing job ${job.id}: ${job.name}`, job.data);

    switch (job.name) {
      case "generate":
        console.log(`Generation job ${job.id} — placeholder processing`);
        break;
      default:
        console.log(`Unknown job type: ${job.name}`);
    }
  },
  { connection, concurrency: 5 }
);

worker.on("completed", (job) => {
  console.log(`Job ${job.id} completed`);
});

worker.on("failed", (job, err) => {
  console.error(`Job ${job?.id} failed:`, err.message);
});

worker.on("ready", () => {
  console.log("BullMQ worker connected and ready");
});

console.log("Worker starting...");
