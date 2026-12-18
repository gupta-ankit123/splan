import { Queue, Worker, type ConnectionOptions } from 'bullmq';
import IORedis from 'ioredis';
import type { JobName, JobPayloads, JobQueue } from '@studypath/core';

const QUEUE_NAME = 'ingest-resource';
const REDIS_URL = process.env.REDIS_URL ?? 'redis://localhost:6379';

function connection(lazy = false): ConnectionOptions {
  // BullMQ requires maxRetriesPerRequest: null for blocking connections.
  return new IORedis(REDIS_URL, {
    maxRetriesPerRequest: null,
    lazyConnect: lazy,
  }) as unknown as ConnectionOptions;
}

/** BullMQ-backed implementation of core's JobQueue port (ADR-0004). */
export class BullJobQueue implements JobQueue {
  private queue: Queue | null = null;

  private getQueue(): Queue {
    // Lazy: do not open a Redis connection until a job is actually enqueued,
    // so importing this in the web process at build time is side-effect free.
    if (!this.queue) this.queue = new Queue(QUEUE_NAME, { connection: connection(true) });
    return this.queue;
  }

  async enqueue<N extends JobName>(
    name: N,
    payload: JobPayloads[N],
    opts?: { jobId?: string },
  ): Promise<void> {
    await this.getQueue().add(name, payload, {
      jobId: opts?.jobId,
      attempts: 3,
      backoff: { type: 'exponential', delay: 2000 },
      removeOnComplete: 1000,
      removeOnFail: 5000,
    });
  }
}

export type IngestHandler = (resourceId: string, userId: string) => Promise<void>;

/** Start a worker that processes `ingest-resource` jobs. */
export function startIngestWorker(handler: IngestHandler): Worker {
  return new Worker(
    QUEUE_NAME,
    async (job) => {
      const { resourceId, userId } = job.data as JobPayloads['ingest-resource'];
      await handler(resourceId, userId);
    },
    { connection: connection(), concurrency: Number(process.env.WORKER_CONCURRENCY ?? 4) },
  );
}
