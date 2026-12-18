// Public surface of the domain. Import a module namespace, e.g.
//   import { paths, resources } from '@studypath/core';
// or a specific module via its subpath, e.g. '@studypath/core/scheduling'.
export * as paths from './paths/index.js';
export * as resources from './resources/index.js';
export * as analysis from './analysis/index.js';
export * as scheduling from './scheduling/index.js';
export * as study from './study/index.js';
export * as progress from './progress/index.js';
export * as shared from './shared/index.js';

export { runIngestion } from './ingest.js';
export { DomainError } from './shared/errors.js';
export { setJobQueue, getJobQueue } from './shared/queue.js';
export type { JobQueue, JobName, JobPayloads } from './shared/queue.js';
