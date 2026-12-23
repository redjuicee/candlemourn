export const TAU = Math.PI * 2;
export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const saturate = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const smooth = (a: number, b: number, x: number) => { const t = saturate((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Frame-rate independent approach: moves `a` towards `b` with rate `k` per second. */
export const damp = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt);
/** Length of (x, z). `Math.hypot` answers with a new object each time, and takes objects. */
export const far = (x: number, z: number) => Math.sqrt(x * x + z * z);
/** Shortest signed difference from angle a to angle b. */
export const angleDelta = (a: number, b: number) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; return d; };
export const lerpAngle = (a: number, b: number, t: number) => a + angleDelta(a, b) * t;
/** Turns `a` towards `b` by at most `max`. */
export const turn = (a: number, b: number, max: number) => a + clamp(angleDelta(a, b), -max, max);
/** Facing convention: rot 0 looks down +z, so forward = (sin rot, cos rot). */
export const facing = (dx: number, dz: number) => Math.atan2(dx, dz);

/** Small deterministic generator (mulberry32). The simulation must use this, never Math.random. */
export class Rng {
  /** In an array: a number this large in a field is a new object at every change. */
  private readonly s = new Uint32Array(1);
  constructor(seed: number) { this.s[0] = seed; }
  next() {
    let t = (this.s[0] = this.s[0]! + 0x6d2b79f5) | 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number) { return a + (b - a) * this.next(); }
  int(a: number, bExclusive: number) { return Math.floor(this.range(a, bExclusive)); }
  chance(p: number) { return this.next() < p; }
}
