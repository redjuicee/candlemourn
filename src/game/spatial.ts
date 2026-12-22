import { MAX_ENTITIES, type Query } from '../core/ecs.ts';
import { Health, Transform } from './components.ts';

/** Uniform grid over the floor plan, rebuilt every step. Answers "who is near" without allocating. */
const SIZE = 64, CELL = 2;
export class Spatial {
  private readonly head = new Int32Array(SIZE * SIZE).fill(-1);
  private readonly next = new Int32Array(MAX_ENTITIES);
  /** Results of the last `near` call. */
  readonly found = new Int32Array(256);
  rebuild(q: Query) {
    this.head.fill(-1);
    for (let i = 0; i < q.count; i++) {
      const e = q.ids[i]!;
      if (Health.hp[e]! <= 0) continue; // corpses
      const c = this.cell(Transform.x[e]!, Transform.z[e]!);
      this.next[e] = this.head[c]!;
      this.head[c] = e;
    }
  }
  /** Wraps, so any map up to 128 m works; `near` checks real distance afterwards. */
  private cell(x: number, z: number) { return (Math.floor(z / CELL) & (SIZE - 1)) * SIZE + (Math.floor(x / CELL) & (SIZE - 1)); }
  /** Fills `found` with entities whose centre is within r of (x, z) and returns how many. */
  near(x: number, z: number, r: number): number {
    let n = 0;
    const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL), z0 = Math.floor((z - r) / CELL), z1 = Math.floor((z + r) / CELL);
    for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
      for (let e = this.head[(cz & (SIZE - 1)) * SIZE + (cx & (SIZE - 1))]!; e >= 0; e = this.next[e]!) {
        const dx = Transform.x[e]! - x, dz = Transform.z[e]! - z;
        if (dx * dx + dz * dz <= r * r && n < 256) this.found[n++] = e;
      }
    }
    return n;
  }
}
/** Every living fighter, rebuilt at the start of each step. */
export const fighters = new Spatial();
