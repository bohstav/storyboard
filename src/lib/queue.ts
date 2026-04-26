import { Queue } from "bullmq";
import { redis } from "./redis";

export interface SubmitJobData {
  generationId: string;
}

export interface PollJobData {
  generationId: string;
  kieTaskId: string;
  attempt: number;
}

export interface DownloadJobData {
  generationId: string;
  kieTaskId: string;
  images: Array<{
    url: string;
    width: number;
    height: number;
  }>;
}

export const generationQueue = new Queue("generation", {
  connection: redis,
  defaultJobOptions: {
    removeOnComplete: 1000,
    removeOnFail: 500,
  },
});

export async function enqueueSubmit(generationId: string) {
  await generationQueue.add("submit", { generationId } satisfies SubmitJobData, {
    attempts: 3,
    backoff: { type: "exponential", delay: 2000 },
  });
}

export async function enqueuePoll(
  generationId: string,
  kieTaskId: string,
  attempt: number = 0
) {
  const delay = Math.min(2000 * Math.pow(1.5, attempt), 30000);
  await generationQueue.add(
    "poll",
    { generationId, kieTaskId, attempt } satisfies PollJobData,
    { delay }
  );
}

export async function enqueueDownload(
  generationId: string,
  kieTaskId: string,
  images: DownloadJobData["images"]
) {
  await generationQueue.add(
    "download",
    { generationId, kieTaskId, images } satisfies DownloadJobData,
    {
      attempts: 3,
      backoff: { type: "exponential", delay: 3000 },
    }
  );
}
