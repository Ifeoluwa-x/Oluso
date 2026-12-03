import { Queue } from "bullmq";
import { Redis } from "ioredis";

export type ScanQueue = { enqueue(scanId: string): Promise<void>; close(): Promise<void> };

export const scanQueueName = "oluso-scans";

export function createBullQueue(redisUrl: string): ScanQueue {
  const connection = new Redis(redisUrl, { maxRetriesPerRequest: null });
  const queue = new Queue(scanQueueName, { connection });
  return {
    async enqueue(scanId) {
      await queue.add("scan", { scanId }, { jobId: scanId, attempts: 1, removeOnComplete: 1000, removeOnFail: 1000 });
    },
    async close() {
      await queue.close();
      connection.disconnect();
    }
  };
}
