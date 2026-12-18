import { setJobQueue } from '@studypath/core';
import { BullJobQueue } from '@studypath/queue';

/**
 * Bind the real (BullMQ) job queue into core, once per server process. Imported
 * by the API wrapper so any route handler that enqueues a job has it ready.
 */
declare global {
  // eslint-disable-next-line no-var
  var __studypathQueueBound: boolean | undefined;
}

if (!globalThis.__studypathQueueBound) {
  setJobQueue(new BullJobQueue());
  globalThis.__studypathQueueBound = true;
}

export {};
