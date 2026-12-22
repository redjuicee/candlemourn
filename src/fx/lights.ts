import { LightFlag, type LightGrid } from '../engine/lights.ts';
import type { Rgb } from './palette.ts';

const CAP = 28;

/**
 * The lights that effects want this frame, as plain arrays an engine can read (`count`, then one
 * value per light in each array). `sync` is the ready-made way to hand them to the light grid.
 *
 * Two ways in: `flash` for something that dies by itself, `hold` for something re-stated each frame
 * under a stable key (a bolt in flight, a planted candle), so its shadow row is kept.
 */
export class FxLights {
  readonly x = new Float32Array(CAP); readonly y = new Float32Array(CAP); readonly z = new Float32Array(CAP);
  readonly r = new Float32Array(CAP); readonly g = new Float32Array(CAP); readonly b = new Float32Array(CAP);
  readonly radius = new Float32Array(CAP); readonly level = new Float32Array(CAP); readonly flags = new Uint8Array(CAP);
  /** 0 free, otherwise the holder's key; flashes use -1. */
  readonly key = new Int32Array(CAP);
  readonly count = CAP;
  private readonly age = new Float32Array(CAP); private readonly life = new Float32Array(CAP);
  private readonly touched = new Uint8Array(CAP);
  private readonly slot = new Int32Array(CAP).fill(-1);
  private readonly sx = new Float32Array(CAP); private readonly sz = new Float32Array(CAP); private readonly sr = new Float32Array(CAP);

  /** Where the hero stands, and how much lights close by hold back (0..1), so that a fight does not turn everybody in it the same orange. */
  readonly hero = new Float32Array(3);

  private pick(key: number) {
    let free = -1, weakest = -1, low = Infinity;
    for (let i = 0; i < CAP; i++) {
      const k = this.key[i]!;
      if (key > 0 && k === key) return i;
      if (k === 0) { if (free < 0) free = i; } else if (k === -1 && this.level[i]! < low) { low = this.level[i]!; weakest = i; }
    }
    return free >= 0 ? free : weakest;
  }
  private set(i: number, x: number, y: number, z: number, c: Rgb, gain: number, radius: number) {
    const h = this.hero, dx = x - h[0]!, dz = z - h[1]!, d2 = dx * dx + dz * dz;
    if (d2 < 4) gain *= 1 - 0.55 * h[2]! * (1 - d2 * 0.25);
    this.x[i] = x; this.y[i] = y; this.z[i] = z; this.r[i] = c[0] * gain; this.g[i] = c[1] * gain; this.b[i] = c[2] * gain; this.radius[i] = radius;
  }

  flash(x: number, y: number, z: number, c: Rgb, gain: number, radius: number, seconds: number, shadow = false) {
    const i = this.pick(-1);
    if (i < 0) return;
    this.drop(i);
    this.set(i, x, y, z, c, gain, radius);
    this.key[i] = -1; this.flags[i] = shadow ? 0 : LightFlag.NoShadow; this.age[i] = 0; this.life[i] = seconds; this.level[i] = 1;
  }
  /** key must be positive and unique to the holder. Call every frame; it goes out when you stop. */
  hold(key: number, x: number, y: number, z: number, c: Rgb, gain: number, radius: number, flags = 0) {
    const i = this.pick(key);
    if (i < 0) return;
    if (this.key[i] !== key) { this.drop(i); this.key[i] = key; this.flags[i] = flags; }
    this.set(i, x, y, z, c, gain, radius);
    this.level[i] = 1; this.touched[i] = 1;
  }

  private release: LightGrid | null = null;
  private drop(i: number) {
    const s = this.slot[i]!, grid = this.release;
    // The grid may have been cleared for a new level since: free the slot only if it still holds what we put there.
    if (s >= 0 && grid && grid.used[s] && grid.x[s] === this.sx[i] && grid.z[s] === this.sz[i] && grid.radius[s] === this.sr[i]) grid.free(s);
    this.slot[i] = -1; this.key[i] = 0; this.level[i] = 0; this.touched[i] = 0;
  }

  /** Ages the flashes and forgets what nobody held this frame. */
  step(dt: number) {
    for (let i = 0; i < CAP; i++) {
      const k = this.key[i]!;
      if (k === 0) continue;
      if (k === -1) {
        const a = (this.age[i] = this.age[i]! + dt), t = a / this.life[i]!;
        if (t >= 1) { this.drop(i); continue; }
        this.level[i] = (1 - t) * (1 - t);
      } else if (this.touched[i]) this.touched[i] = 0; else this.drop(i);
    }
  }

  sync(grid: LightGrid) {
    this.release = grid;
    for (let i = 0; i < CAP; i++) {
      if (this.key[i] === 0) continue;
      let s = this.slot[i]!;
      if (s < 0) s = this.slot[i] = grid.add(this.x[i]!, this.y[i]!, this.z[i]!, 0, 0, 0, this.radius[i]!, this.flags[i]!);
      if (s < 0) continue;
      grid.move(s, this.x[i]!, this.y[i]!, this.z[i]!);
      grid.r[s] = this.r[i]!; grid.g[s] = this.g[i]!; grid.b[s] = this.b[i]!; grid.radius[s] = this.radius[i]!; grid.level[s] = this.level[i]!;
      this.sx[i] = grid.x[s]!; this.sz[i] = grid.z[s]!; this.sr[i] = grid.radius[s]!;
    }
  }
  clear() { for (let i = 0; i < CAP; i++) this.drop(i); }
}
