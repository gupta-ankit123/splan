/**
 * Job queue port (ADR-0004). `core` depends only on this interface; the web and
 * worker processes bind a BullMQ-backed implementation at startup, and tests
 * bind an in-memory one. Keeps `core` free of Redis/BullMQ imports.
 */

export type JobName = 'ingest-resource';

export interface JobPayloads {
  'ingest-resource': { resourceId: string; userId: string };
}

export interface JobQueue {
  enqueue<N extends JobName>(name: N, payload: JobPayloads[N], opts?: { jobId?: string }): Promise<void>;
}

/** No-op queue (default) so unit tests and the mock path never require Redis. */
class NoopQueue implements JobQueue {
  readonly jobs: { name: JobName; payload: unknown }[] = [];
  async enqueue<N extends JobName>(name: N, payload: JobPayloads[N]): Promise<void> {
    this.jobs.push({ name, payload });
  }
}

let current: JobQueue = new NoopQueue();

export function setJobQueue(queue: JobQueue): void {
  current = queue;
}

export function getJobQueue(): JobQueue {
  return current;
}

export { NoopQueue };
