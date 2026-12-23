import { gate } from './gate.ts';
import type { Job } from './job.ts';
import { orchard } from './orchard.ts';
import { quarry } from './quarry.ts';
import { toll } from './toll.ts';
import { wakeJob } from './wake.ts';

/** By JobId. */
export const JOB_LIST: readonly (Job | null)[] = [null, toll, quarry, orchard, gate, wakeJob];
