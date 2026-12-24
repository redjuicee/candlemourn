import { Transform } from '../game/components.ts';
import type { Rig } from './rig.ts';

/**
 * Whoever is out bends down to him. None of the six has a movement for it, and none needs one: over whatever she is doing her back is bent,
 * her head goes down, and her free left arm reaches for his head by itself. Written over her pose in the crowd's texture, as rows of matrices.
 */
const BEND = 0.5, NOD = 0.36;
/** How a bone's rows change: turned by the matrix about a point. Scratch, so that nothing is made. */
export const R = new Float64Array(9); const A = new Float64Array(3), B = new Float64Array(3), C = new Float64Array(3), T = new Float64Array(3), E = new Float64Array(3);

export class Petting {
  private readonly back: number[]; private readonly head: number[]; private readonly right: number[]; private readonly left: number[]; private readonly fore: number[];
  private readonly spine: Float64Array; private readonly neck: Float64Array; private readonly armR: Float64Array; private readonly armL: Float64Array; private readonly foreL: Float64Array; private readonly handL: Float64Array;
  private readonly of: { neck: number; armR: number; armL: number; foreL: number; handL: number; spine: number };
  constructor(rig: Rig) {
    const at = (n: string) => { const s = rig.socket.get(n)!; return Float64Array.of(s.x, s.y, s.z); }, id = (n: string) => rig.socket.get(n)!.bone;
    const under = (n: string) => { const top = id(n), out: number[] = []; for (let b = 0; b < rig.bones; b++) { let p = b; while (p >= 0 && p !== top) p = rig.parent[p]!; if (p === top) out.push(b); } return out; };
    this.back = under('spine'); this.head = under('neck'); this.right = under('armR'); this.left = under('armL'); this.fore = under('foreL');
    this.spine = at('spine'); this.neck = at('neck'); this.armR = at('armR'); this.armL = at('armL'); this.foreL = at('foreL'); this.handL = at('handL');
    this.of = { neck: id('neck'), armR: id('armR'), armL: id('armL'), foreL: id('foreL'), handL: id('handL'), spine: id('spine') };
  }
  /** `o`: her first bone in `d`. `k` 0..1 how far down she is, `t` seconds, (x, y, z) his head in her own space. */
  bend(d: Float32Array, o: number, k: number, t: number, x: number, y: number, z: number) {
    const s = k * k * (3 - 2 * k), stroke = Math.sin(t * 5.2);
    where(d, o, this.of.spine, this.spine, A); pitch(BEND * s); spin(d, o, this.back, A);
    where(d, o, this.of.neck, this.neck, A); pitch(NOD * s); spin(d, o, this.head, A);
    // What she carries in her right hand stays upright.
    where(d, o, this.of.armR, this.armR, A); pitch(-BEND * s * 0.92); spin(d, o, this.right, A);
    // The palm down on his head, and along it.
    this.elbow[0] = 0.75; this.elbow[1] = -0.1; this.elbow[2] = -0.65;
    this.to[0] = x + stroke * 0.05; this.to[1] = y + 0.03 - Math.abs(stroke) * 0.015; this.to[2] = z - 0.01 + Math.cos(t * 5.2) * 0.02;
    this.reach(d, o, s);
  }
  /** Where `reach` goes, in her own space: metres to her left, up and forwards. */
  readonly to = new Float64Array(3);
  /** And which way the elbow points while it does. */
  readonly elbow = Float64Array.of(0.75, -0.1, -0.65);
  /** The left hand goes to `to`, in two pieces with the elbow where `elbow` points. `s` 0..1 how far it has got. */
  reach(d: Float32Array, o: number, s: number) {
    const to = this.to, el = this.elbow;
    where(d, o, this.of.armL, this.armL, A); where(d, o, this.of.foreL, this.foreL, B); where(d, o, this.of.handL, this.handL, C);
    T[0] = C[0]! + (to[0]! - C[0]!) * s; T[1] = C[1]! + (to[1]! - C[1]!) * s; T[2] = C[2]! + (to[2]! - C[2]!) * s;
    const u = Math.hypot(B[0]! - A[0]!, B[1]! - A[1]!, B[2]! - A[2]!), l = Math.hypot(C[0]! - B[0]!, C[1]! - B[1]!, C[2]! - B[2]!);
    let dx = T[0]! - A[0]!, dy = T[1]! - A[1]!, dz = T[2]! - A[2]!; const far = Math.max(1e-4, Math.hypot(dx, dy, dz)), r = Math.max(Math.abs(u - l) + 0.01, Math.min(far, (u + l) * 0.985));
    dx /= far; dy /= far; dz /= far;
    // Where the elbow points: as it does now, and more and more outwards.
    let px = (B[0]! - A[0]!) * (1 - s) + el[0]! * s, py = (B[1]! - A[1]!) * (1 - s) + el[1]! * s, pz = (B[2]! - A[2]!) * (1 - s) + el[2]! * s; const on = px * dx + py * dy + pz * dz; px -= dx * on; py -= dy * on; pz -= dz * on;
    const pl = Math.max(1e-4, Math.hypot(px, py, pz)), cos = Math.max(-1, Math.min(1, (u * u + r * r - l * l) / (2 * u * r))), sin = Math.sqrt(1 - cos * cos);
    E[0] = A[0]! + (dx * cos + px / pl * sin) * u; E[1] = A[1]! + (dy * cos + py / pl * sin) * u; E[2] = A[2]! + (dz * cos + pz / pl * sin) * u;
    if (s < 1) for (let i = 0; i < 3; i++) E[i] = B[i]! + (E[i]! - B[i]!) * s;
    between(B, E, A); spin(d, o, this.left, A);
    where(d, o, this.of.foreL, this.foreL, B); where(d, o, this.of.handL, this.handL, C);
    T[0] = A[0]! + dx * r; T[1] = A[1]! + dy * r; T[2] = A[2]! + dz * r;
    between(C, T, B); spin(d, o, this.fore, B);
  }
  /** Bends her at the hips, and lets what is in her right hand stay upright. Radians, forwards. */
  stoop(d: Float32Array, o: number, a: number) {
    where(d, o, this.of.spine, this.spine, A); pitch(a); spin(d, o, this.back, A);
    where(d, o, this.of.armR, this.armR, A); pitch(-a * 0.92); spin(d, o, this.right, A);
  }
  /** Turns her head: `down` forwards, `aside` to her left, both in radians. */
  look(d: Float32Array, o: number, down: number, aside: number) {
    where(d, o, this.of.neck, this.neck, A);
    if (down !== 0) { pitch(down); spin(d, o, this.head, A); }
    if (aside !== 0) { const c = Math.cos(aside), s = Math.sin(aside); R[0] = c; R[1] = 0; R[2] = s; R[3] = 0; R[4] = 1; R[5] = 0; R[6] = -s; R[7] = 0; R[8] = c; spin(d, o, this.head, A); }
  }
  /** Where her left shoulder and her mouth are now, into `to`: for a left hand that means to go there. The elbow hangs. */
  atShoulder(d: Float32Array, o: number) { where(d, o, this.of.armL, this.armL, this.to); this.hangs(); }
  atMouth(d: Float32Array, o: number) { where(d, o, this.of.neck, this.neck, this.to); this.hangs(); }
  private hangs() { this.elbow[0] = 0.45; this.elbow[1] = -1; this.elbow[2] = 0.1; }
}
/** Where a point of the bind pose is now. */
export function where(d: Float32Array, o: number, bone: number, p: Float64Array, out: Float64Array) { const b = o + bone * 12; for (let r = 0; r < 3; r++) out[r] = d[b + r * 4]! * p[0]! + d[b + r * 4 + 1]! * p[1]! + d[b + r * 4 + 2]! * p[2]! + d[b + r * 4 + 3]!; }
/** R: forwards about the x axis. */
function pitch(a: number) { const c = Math.cos(a), s = Math.sin(a); R[0] = 1; R[1] = R[2] = R[3] = R[6] = 0; R[4] = c; R[5] = -s; R[7] = s; R[8] = c; }
/** R: the shortest turn that takes `from` to `to`, both seen from `about`. */
function between(from: Float64Array, to: Float64Array, about: Float64Array) {
  let ax = from[0]! - about[0]!, ay = from[1]! - about[1]!, az = from[2]! - about[2]!, bx = to[0]! - about[0]!, by = to[1]! - about[1]!, bz = to[2]! - about[2]!;
  const la = Math.max(1e-6, Math.hypot(ax, ay, az)), lb = Math.max(1e-6, Math.hypot(bx, by, bz)); ax /= la; ay /= la; az /= la; bx /= lb; by /= lb; bz /= lb;
  const vx = ay * bz - az * by, vy = az * bx - ax * bz, vz = ax * by - ay * bx, c = ax * bx + ay * by + az * bz, k = 1 / Math.max(0.02, 1 + c);
  R[0] = c + vx * vx * k; R[1] = vx * vy * k - vz; R[2] = vx * vz * k + vy; R[3] = vx * vy * k + vz; R[4] = c + vy * vy * k; R[5] = vy * vz * k - vx; R[6] = vx * vz * k - vy; R[7] = vy * vz * k + vx; R[8] = c + vz * vz * k;
}
/** Turns these bones by R about a point. */
export function spin(d: Float32Array, o: number, bones: readonly number[], about: Float64Array) {
  const x = about[0]!, y = about[1]!, z = about[2]!;
  for (let i = 0; i < bones.length; i++) {
    const b = o + bones[i]! * 12;
    for (let c = 0; c < 4; c++) {
      const t = c === 3 ? 1 : 0, p = d[b + c]! - x * t, q = d[b + 4 + c]! - y * t, r = d[b + 8 + c]! - z * t;
      d[b + c] = R[0]! * p + R[1]! * q + R[2]! * r + x * t; d[b + 4 + c] = R[3]! * p + R[4]! * q + R[5]! * r + y * t; d[b + 8 + c] = R[6]! * p + R[7]! * q + R[8]! * r + z * t;
    }
  }
}
/** His head as she sees it, from their two places: what `bend` is given. Written into `out`. */
export function headOf(him: number, her: number, scale: number, out: Float32Array) {
  const r = Transform.rot[him]!, hx = Transform.x[him]! + Math.sin(r) * 0.25 - Transform.x[her]!, hz = Transform.z[him]! + Math.cos(r) * 0.25 - Transform.z[her]!, a = Transform.rot[her]!, s = Math.sin(a), c = Math.cos(a);
  out[0] = (hx * c - hz * s) / scale; out[1] = 0.84 / scale; out[2] = (hx * s + hz * c) / scale;
}
