import 'dotenv/config';
import { runIngestion, setJobQueue } from '@studypath/core';
import { BullJobQueue, startIngestWorker } from '@studypath/queue';

// The worker may itself enqueue follow-up jobs; give core a real queue.
setJobQueue(new BullJobQueue());

const worker = startIngestWorker(async (resourceId, userId) => {
  const started = Date.now();
  console.log(`[ingest] start resource=${resourceId}`);
  await runIngestion(resourceId, userId);
  console.log(`[ingest] done  resource=${resourceId} (${Date.now() - started}ms)`);
});

worker.on('failed', (job, err) => {
  console.error(`[ingest] job ${job?.id} failed:`, err?.message);
});

console.log('✅ StudyPath worker started; waiting for ingest-resource jobs…');

async function shutdown() {
  console.log('shutting down worker…');
  await worker.close();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
