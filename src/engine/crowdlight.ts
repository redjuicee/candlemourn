import { damp } from '../core/math.ts';
import type { Query } from '../core/ecs.ts';
import { Model } from '../game/components.ts';
import type { Characters } from './characters.ts';
import { LightFlag, type LightGrid } from './lights.ts';

/**
 * The light of sixty small head flames, without sixty lights. A coarse grid of fixed lights hangs
 * over the floor; every flame spreads its brightness over the four nearest ones. A crowd carries a
 * moving glow with it, and since the lights stand still their wall shadows are traced only once.
 */
const N = 8, STEP_M = 4;
export class CrowdLight {
  private readonly ids = new Int32Array(N * N);
  private readonly gx = new Int32Array(N * N).fill(-9999);
  private readonly gz = new Int32Array(N * N).fill(-9999);
  private readonly want = new Float32Array(N * N);
  private readonly now = new Float32Array(N * N);
  private readonly lights: LightGrid;
  constructor(lights: LightGrid) {
    this.lights = lights;
    for (let i = 0; i < N * N; i++) { const id = (this.ids[i] = lights.add(0, 2.1, 0, 1.0, 0.43, 0.12, 5.6, LightFlag.Flicker)); lights.level[id] = 0; }
  }
  private readonly wick = new Float32Array(3);
  /** Collects the head flames of everybody drawn this frame, except the one who carries the lantern. */
  gather(all: Query, crowd: Characters, but: number, focus: Float32Array) {
    this.want.fill(0);
    for (let i = 0; i < all.count; i++) { const e = all.ids[i]!; if (Model.flame[e]! > 0.02 && e !== but && crowd.socket(e, 'flame', this.wick)) this.put(e, focus); }
  }
  // Fractions travel in arrays here: passed as arguments, each would be a small object on the heap.
  private put(e: number, focus: Float32Array) {
    const x = this.wick[0]!, z = this.wick[2]!, bright = Model.flame[e]!, reach = (N / 2 - 1) * STEP_M;
    if (Math.abs(x - focus[0]!) > reach || Math.abs(z - focus[1]!) > reach) return;
    const fx = x / STEP_M, fz = z / STEP_M, x0 = Math.floor(fx), z0 = Math.floor(fz), tx = fx - x0, tz = fz - z0;
    this.splat(x0, z0, bright * (1 - tx) * (1 - tz)); this.splat(x0 + 1, z0, bright * tx * (1 - tz)); this.splat(x0, z0 + 1, bright * (1 - tx) * tz); this.splat(x0 + 1, z0 + 1, bright * tx * tz);
  }
  private splat(gx: number, gz: number, k: number) {
    const i = (gz & (N - 1)) * N + (gx & (N - 1));
    if (this.gx[i] !== gx || this.gz[i] !== gz) { this.gx[i] = gx; this.gz[i] = gz; this.now[i] = 0; this.lights.move(this.ids[i]!, gx * STEP_M, 2.1, gz * STEP_M); }
    this.want[i] = this.want[i]! + k;
  }
  end(dt: number) {
    for (let i = 0; i < N * N; i++) {
      // Grows less than linearly: a crowd is brighter than one candle, not sixty times as bright.
      const w = this.want[i]!, t = w > 0 ? 0.95 * w ** 0.7 : 0;
      this.now[i] = damp(this.now[i]!, t, 6, dt);
      this.lights.level[this.ids[i]!] = this.now[i]!;
    }
  }
}
