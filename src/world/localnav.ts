import { MAX_POINTS, NavCore } from './navcore.ts';
import type { DungeonData, Nav } from './types.ts';

export const PATH_SLOTS = 8;
export interface PathSlot { version: number; count: number; points: Float32Array }
export const newSlots = (): PathSlot[] => Array.from({ length: PATH_SLOTS }, () => ({ version: 0, count: 0, points: new Float32Array(MAX_POINTS * 2) }));

/** The answers that never leave the main thread. */
export class NavBase {
  readonly core: NavCore;
  readonly slots = newSlots();
  constructor(d: DungeonData) { this.core = new NavCore(d); }
  free(x: number, z: number, radius: number) { return this.core.free(x, z, radius); }
  lineClear(x0: number, z0: number, x1: number, z1: number, radius: number) { return this.core.lineClear(x0, z0, x1, z1, radius); }
  sight(x0: number, z0: number, x1: number, z1: number) { return this.core.sight(x0, z0, x1, z1); }
  spies(x0: number, z0: number, x1: number, z1: number) { return this.core.spies(x0, z0, x1, z1); }
  resolve(x: number, z: number, radius: number, out: Float32Array) { return this.core.resolve(x, z, radius, out); }
  nearestFree(x: number, z: number, radius: number, out: Float32Array) { return this.core.nearestFree(x, z, radius, out); }
  flow(x: number, z: number, out: Float32Array) { return this.core.follow(x, z, out); }
  path(slot: number) { return this.slots[slot]!; }
}

/** Everything at once and on this thread, for headless tests. The flow field follows the goal in half-metre steps. */
class LocalNav extends NavBase implements Nav {
  private gx = NaN; private gz = NaN;
  requestPath(slot: number, x0: number, z0: number, x1: number, z1: number, radius: number) {
    const s = this.slots[slot]!;
    s.count = this.core.path(x0, z0, x1, z1, radius);
    s.points.set(this.core.points);
    s.version++;
  }
  setGoal(x: number, z: number) {
    const X = Math.round(x * 2), Z = Math.round(z * 2);
    if (X === this.gx && Z === this.gz) return;
    this.gx = X; this.gz = Z;
    this.core.flood(x, z);
  }
  setGate(index: number, open: boolean) { this.core.setGate(index, open); this.gx = NaN; }
}
export function createLocalNav(d: DungeonData): Nav { return new LocalNav(d); }
