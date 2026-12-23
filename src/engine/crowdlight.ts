import { damp } from '../core/math.ts';
import { Model } from '../game/components.ts';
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
  /** Where the next flame burns: x, y, z. Filled in place, so that handing it over costs nothing. */
  readonly at = new Float32Array(3);
  private fx = 0; private fz = 0;
  begin(focusX: number, focusZ: number) { this.want.fill(0); this.fx = focusX; this.fz = focusZ; }
  /** Adds the head flame of `e`, burning at `at`. */
  put(e: number) {
    const x = this.at[0]!, z = this.at[2]!, bright = Model.flame[e]!;
    if (Math.abs(x - this.fx) > (N / 2 - 1) * STEP_M || Math.abs(z - this.fz) > (N / 2 - 1) * STEP_M) return;
    const fx = x / STEP_M, fz = z / STEP_M, x0 = Math.floor(fx), z0 = Math.floor(fz), tx = fx - x0, tz = fz - z0;
    // The four corners in a loop, not in a function of their own: sixty flames would hand it 240 fractions a frame.
    for (let c = 0; c < 4; c++) {
      const right = c & 1, down = c >> 1, gx = x0 + right, gz = z0 + down, i = (gz & (N - 1)) * N + (gx & (N - 1));
      if (this.gx[i] !== gx || this.gz[i] !== gz) { this.gx[i] = gx; this.gz[i] = gz; this.now[i] = 0; this.lights.move(this.ids[i]!, gx * STEP_M, 2.1, gz * STEP_M); }
      this.want[i] = this.want[i]! + bright * (right ? tx : 1 - tx) * (down ? tz : 1 - tz);
    }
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
