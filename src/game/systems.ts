import type { System } from './game.ts';
import { standinSystem } from '../engine/standin.ts';

/** The simulation, in step order. See docs/ARCHITECTURE.md. */
export const systems: System[] = [standinSystem];
