/**
 * How the dead move besides their clips, for the eye only: nothing here is asked by the simulation, and nothing here moves a blow.
 *
 * Their clips are the same for all of a kind. So everybody walks on a clock of his own, a little faster or slower and never in step; has a
 * habit (looks.ts) that is laid over the clip as turns of whole limbs; turns his head to her before his body; gives way the way he was struck;
 * and comes to lie as nobody else does. What hangs on a body (hems, pails, chains) is one spring for each body, worked out here; the vertex
 * shader lets each corner follow it by how loose it is.
 *
 * Nothing is made after `constructor`. Fractions stay in arrays, since handing them to a function would box them for everybody on every frame.
 */
import { MAX_ENTITIES } from '../core/ecs.ts';
import { angleDelta } from '../core/math.ts';
import { Anim, Corpse, Model, Motion, Transform } from '../game/components.ts';
import { STEP, type Game } from '../game/game.ts';
import { Clip, ModelId } from '../game/ids.ts';
import { Habit, type Wardrobe } from './looks.ts';
import { R, spin, where } from './petting.ts';
import type { Rig } from './rig.ts';

/** How much their clocks differ, either way. */
export const PACE = 0.12;
/** The spring of what hangs: metres it trails for each m/s, how far at most, how stiff, how quickly it comes to rest. */
export const HANG = { by: 0.05, most: 0.2, stiff: 95, damp: 6.5, struck: 1.5 } as const;
/** What a blow does: radians a second at the hips for a body of mass 1, its spring, and how far the head is behind. */
export const REEL = { by: 3.6, stiff: 170, damp: 11, most: 0.42, head: 0.045 } as const;
/** How far a head turns by itself (radians), and how fast. */
export const TURNS = { most: 1.05, down: 0.08, speed: 5.5, seen: 11 } as const;

/** The bones that turn together, by the joint they turn about. */
export class Limbs {
  readonly spine: number[]; readonly chest: number[]; readonly neck: number[]; readonly head: number[]; readonly armL: number[]; readonly armR: number[]; readonly foreL: number[]; readonly legL: number[]; readonly legR: number[];
  readonly at: Record<'spine' | 'chest' | 'neck' | 'head' | 'armL' | 'armR' | 'foreL' | 'legL' | 'legR', { bone: number; p: Float64Array }>;
  readonly hips: number;
  constructor(rig: Rig) {
    const under = (n: string) => { const top = rig.socket.get(n)!.bone, out: number[] = []; for (let b = 0; b < rig.bones; b++) { let p = b; while (p >= 0 && p !== top) p = rig.parent[p]!; if (p === top) out.push(b); } return out; };
    const at = (n: string) => { const s = rig.socket.get(n)!; return { bone: s.bone, p: Float64Array.of(s.x, s.y, s.z) }; };
    this.spine = under('spine'); this.chest = under('chest'); this.neck = under('neck'); this.head = under('head'); this.armL = under('armL'); this.armR = under('armR'); this.foreL = under('foreL'); this.legL = under('legL'); this.legR = under('legR');
    this.at = { spine: at('spine'), chest: at('chest'), neck: at('neck'), head: at('head'), armL: at('armL'), armR: at('armR'), foreL: at('foreL'), legL: at('legL'), legR: at('legR') };
    this.hips = rig.socket.get('hips')!.bone;
  }
  static fits(rig: Rig) { return ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'armR', 'foreL', 'legL', 'legR'].every((n) => rig.socket.has(n)); }
}

const about = new Float64Array(3);
/** What `tilt`, `yaw`, `swell` and `stiff` are given: two directions, an angle, three shares, one share. */
const by = new Float64Array(3);
/** R: turned by |(x, z)| radians so that what stands leans towards (x, z), and what hangs goes the other way. */
function tilt() {
  const x = by[0]!, z = by[1]!, a = Math.sqrt(x * x + z * z);
  if (a < 1e-5) { R[0] = R[4] = R[8] = 1; R[1] = R[2] = R[3] = R[5] = R[6] = R[7] = 0; return; }
  const c = Math.cos(a), s = Math.sin(a), ux = z / a, uz = -x / a, k = 1 - c;
  R[0] = c + ux * ux * k; R[1] = -uz * s; R[2] = ux * uz * k; R[3] = uz * s; R[4] = c; R[5] = -ux * s; R[6] = ux * uz * k; R[7] = ux * s; R[8] = c + uz * uz * k;
}
/** R: turned to the left by `a` where they stand. */
function yaw() { const a = by[0]!, c = Math.cos(a), s = Math.sin(a); R[0] = c; R[1] = 0; R[2] = s; R[3] = 0; R[4] = 1; R[5] = 0; R[6] = -s; R[7] = 0; R[8] = c; }

/** `state`, by body: */
const K = 0, YAW = 1, PITCH = 2, RX = 3, RZ = 4, RVX = 5, RVZ = 6, SX = 7, SZ = 8, SVX = 9, SVZ = 10, STRUCK = 11, WOKE = 12, DIM = 13, SIZE = 14;
const loops = (clip: number) => clip === Clip.idle || clip === Clip.walk || clip === Clip.run;
const TAU = Math.PI * 2;

export class Gaits {
  private readonly dresses: Wardrobe;
  private readonly state = new Float64Array(MAX_ENTITIES * SIZE);
  private readonly was = new Uint8Array(MAX_ENTITIES); private readonly clocks = new Float64Array(MAX_ENTITIES * 2);
  /** Seconds since the last picture as the world counts them: nothing moves while a blow holds it still. */
  private readonly time = new Float64Array(3);
  constructor(dresses: Wardrobe) { this.dresses = dresses; }

  begin(g: Game, alpha: number) { const t = this.time, now = g.time + alpha * STEP, d = now - t[0]!; t[1] = d > 0 && d < 0.25 ? d : 0; t[0] = now; }
  /** Somebody new stands in this place. */
  clear(e: number) { this.state.fill(0, e * SIZE, e * SIZE + SIZE); this.state[e * SIZE + STRUCK] = Model.flash[e]!; this.state[e * SIZE + WOKE] = -99; this.was[e] = 255; this.clocks[e * 2] = this.dresses.own[e]! * 7.3; this.clocks[e * 2 + 1] = 0; }

  /** Seconds of the clip that the next one plays: for `step` and `write`. */
  readonly long = new Float64Array(1);
  /** Springs and clocks of `e`, once a picture. */
  step(g: Game, e: number) {
    const length = this.long[0]!, s = this.state, o = e * SIZE, dt = this.time[1]!, now = this.time[0]!, p = g.player, clip = Anim.clip[e]!, c = this.clocks, own = this.dresses.own[e]!, dead = g.world.has(e, Corpse);
    // A clock of his own for what goes round and round. Whatever has a beginning keeps the world's time: a blow lands when it lands.
    if (clip !== this.was[e]) { c[e * 2 + 1] = this.was[e] !== 255 && loops(this.was[e]!) ? c[e * 2]! : Anim.prevTime[e]!; this.was[e] = clip; }
    if (loops(clip)) c[e * 2] = (c[e * 2]! + dt * Anim.rate[e]! * (1 + PACE * (own * 2 - 1))) % Math.max(0.1, length);
    // What hangs trails behind the feet and swings on when they stop.
    const vx = dead ? 0 : (Transform.x[e]! - Transform.px[e]!) / STEP, vz = dead ? 0 : (Transform.z[e]! - Transform.pz[e]!) / STEP, v = Math.sqrt(vx * vx + vz * vz), k = v > 1e-3 ? Math.min(HANG.by, HANG.most / v) : 0;
    // A new blow: away from her.
    const flash = Model.flash[e]!;
    if (flash > s[o + STRUCK]! + 0.05 && p >= 0 && e !== p) {
      const x = Transform.x[e]! - Transform.x[p]!, z = Transform.z[e]! - Transform.z[p]!, d = Math.max(0.05, Math.sqrt(x * x + z * z)), push = REEL.by / Math.max(0.8, Motion.mass[e]!);
      // Never quite the same way twice.
      const aside = (((g.time * 97 + own * 13) % 1) - 0.5) * 1.1;
      s[o + RVX] = s[o + RVX]! + (x / d - z / d * aside) * push; s[o + RVZ] = s[o + RVZ]! + (z / d + x / d * aside) * push; s[o + SVX] = s[o + SVX]! + x / d * HANG.struck; s[o + SVZ] = s[o + SVZ]! + z / d * HANG.struck; s[o + WOKE] = now;
    }
    s[o + STRUCK] = flash;
    // In short steps, however long the picture took: a stiff spring given a tenth of a second at once would fly apart.
    const n = Math.min(12, Math.ceil(dt / 0.017)), h = n > 0 ? dt / n : 0;
    for (let i = 0; i < n; i++) {
      s[o + SVX] = s[o + SVX]! + ((-vx * k - s[o + SX]!) * HANG.stiff - s[o + SVX]! * HANG.damp) * h; s[o + SVZ] = s[o + SVZ]! + ((-vz * k - s[o + SZ]!) * HANG.stiff - s[o + SVZ]! * HANG.damp) * h;
      s[o + SX] = Math.max(-0.3, Math.min(0.3, s[o + SX]! + s[o + SVX]! * h)); s[o + SZ] = Math.max(-0.3, Math.min(0.3, s[o + SZ]! + s[o + SVZ]! * h));
      s[o + RVX] = s[o + RVX]! - (s[o + RX]! * REEL.stiff + s[o + RVX]! * REEL.damp) * h; s[o + RVZ] = s[o + RVZ]! - (s[o + RZ]! * REEL.stiff + s[o + RVZ]! * REEL.damp) * h;
      s[o + RX] = Math.max(-REEL.most, Math.min(REEL.most, s[o + RX]! + s[o + RVX]! * h)); s[o + RZ] = Math.max(-REEL.most, Math.min(REEL.most, s[o + RZ]! + s[o + RVZ]! * h));
    }
    if (e === p) return;
    // Habits are for walking and standing about: out of them before a blow is seen coming.
    const free = !dead && (loops(clip) || clip === Clip.alert) ? 1 : 0; s[o + K] = s[o + K]! + (free - s[o + K]!) * Math.min(1, dt * (free ? 3.5 : 16));
    if (clip !== Clip.idle && clip !== Clip.sit) s[o + WOKE] = now;
    let want = 0, down = 0;
    if (p >= 0 && !dead && now - s[o + WOKE]! < 6 && Model.id[e] !== ModelId.Wickhound) {
      const x = Transform.x[p]! - Transform.x[e]!, z = Transform.z[p]! - Transform.z[e]!;
      if (x * x + z * z < TURNS.seen * TURNS.seen) { want = angleDelta(Transform.rot[e]!, Math.atan2(x, z)); want = Math.abs(want) > 2.4 ? 0 : Math.max(-TURNS.most, Math.min(TURNS.most, want)); down = -TURNS.down; }
    }
    const turn = Math.min(1, dt * TURNS.speed * (0.7 + 0.6 * own)); s[o + YAW] = s[o + YAW]! + (want - s[o + YAW]!) * turn; s[o + PITCH] = s[o + PITCH]! + (down - s[o + PITCH]!) * turn;
  }
  /** Where he is in the clip that plays, and in the one before it, into `out[0]`. */
  clock(e: number, before: boolean, out: Float64Array) { const clip = before ? Anim.prevClip[e]! : Anim.clip[e]!; if (loops(clip)) out[0] = this.clocks[e * 2 + (before ? 1 : 0)]!; }
  /** What hangs on `e`: how far aside, x and z in metres, into `d` at `o`. */
  hang(e: number, d: Float32Array, o: number) { d[o] = this.state[e * SIZE + SX]!; d[o + 1] = this.state[e * SIZE + SZ]!; }
  /** Damped 0..1 of how dark somebody stands beside her: `to` in, what it is now out, both in `io[0]`. */
  dim(e: number, io: Float64Array) { const s = this.state, o = e * SIZE + DIM; s[o] = s[o]! + (io[0]! - s[o]!) * Math.min(1, this.time[1]! * 5); io[0] = s[o]!; }

  /** Over the pose in `d` from `o`, in the body's own space. */
  write(l: Limbs, d: Float32Array, o: number, g: Game, e: number) {
    const length = this.long[0]!, s = this.state, q = e * SIZE, w = this.dresses, own = w.own[e]!, habit = w.habit[e]!, k = s[q + K]!, at = l.at, rot = Transform.rot[e]!, sn = Math.sin(rot), cs = Math.cos(rot);
    if (g.world.has(e, Corpse)) { this.lies(l, d, o, e); this.grown(l, d, o, e); return; }
    const phase = loops(Anim.clip[e]!) ? this.clocks[e * 2]! / Math.max(0.1, length) * TAU : 0, slow = Math.sin(this.time[0]! * (0.7 + own * 0.5) + own * 40), walks = Anim.clip[e] === Clip.walk || Anim.clip[e] === Clip.run;
    let bx = 0, bz = 0, hx = 0, hz = 0;
    // Noticing her, the clip of the thin ones throws the head right over: some do, most only lift it.
    if (Anim.clip[e] === Clip.alert && (Model.id[e] === ModelId.TallowedA || Model.id[e] === ModelId.TallowedB)) hz = Math.sin(Math.PI * Math.min(1, Anim.time[e]! / Math.max(0.1, length))) * (0.35 + 0.75 * own);
    if (k > 0.01) {
      // Everybody leans a little his own way.
      bx = (own - 0.5) * 0.16 * k; hx = (((own * 7.7) % 1) - 0.5) * 0.4 * k; bz = (((own * 3.1) % 1) - 0.4) * 0.12 * k;
      if (habit === Habit.Drags && walks) {
        // One leg is carried along: half of its stride is taken from it, it stays behind and out to the side, and the body falls over the other one.
        by[0] = 0.62 * k; this.stiff(d, o, l.legR, l.hips); where(d, o, at.legR.bone, at.legR.p, about); by[0] = 0.12 * k; by[1] = 0.20 * k; tilt(); spin(d, o, l.legR, about);
        bx += (0.15 + 0.11 * Math.sin(phase + 0.6)) * k; bz += 0.10 * k;
      } else if (habit === Habit.Reaches) {
        where(d, o, at.armL.bone, at.armL.p, about); by[0] = 0; by[1] = -(0.72 + 0.12 * slow) * k; tilt(); spin(d, o, l.armL, about);
        where(d, o, at.foreL.bone, at.foreL.p, about); by[0] = 0; by[1] = -0.35 * k; tilt(); spin(d, o, l.foreL, about); bz += 0.06 * k;
      } else if (habit === Habit.Hangs) { hz += 0.42 * k; bz += 0.13 * k; hx += 0.22 * slow * k; }
      else if (habit === Habit.Sways) { bx += (walks ? 0.13 * Math.sin(phase) : 0.09 * slow) * k; hx -= (walks ? 0.2 * Math.sin(phase - 0.7) : 0.12 * slow) * k; }
    }
    // Struck: the body goes the way of the blow, the head a moment later.
    const loose = 0.45 + 0.55 * k, rx = (s[q + RX]! * cs - s[q + RZ]! * sn) * loose, rz = (s[q + RX]! * sn + s[q + RZ]! * cs) * loose, ux = (s[q + RVX]! * cs - s[q + RVZ]! * sn) * REEL.head, uz = (s[q + RVX]! * sn + s[q + RVZ]! * cs) * REEL.head;
    if (Math.abs(bx + rx) + Math.abs(bz + rz) > 0.004) { where(d, o, at.spine.bone, at.spine.p, about); by[0] = bx + rx; by[1] = bz + rz; tilt(); spin(d, o, l.spine, about); }
    const turn = s[q + YAW]! * (0.4 + 0.6 * k), nod = s[q + PITCH]! * (0.3 + 0.7 * k) + hz;
    where(d, o, at.neck.bone, at.neck.p, about);
    if (Math.abs(hx - ux) + Math.abs(nod - uz) > 0.004) { by[0] = hx - ux; by[1] = nod - uz; tilt(); spin(d, o, l.neck, about); }
    if (Math.abs(turn) > 0.01) { by[0] = turn; yaw(); spin(d, o, l.neck, about); }
    this.grown(l, d, o, e);
  }
  /** Takes `k` of what these bones do away, so that they go with bone `to` as one. */
  private stiff(d: Float32Array, o: number, bones: readonly number[], to: number) { const k = by[0]!, h = o + to * 12; for (let i = 0; i < bones.length; i++) { const b = o + bones[i]! * 12; for (let c = 0; c < 12; c++) d[b + c] = d[b + c]! + (d[h + c]! - d[b + c]!) * k; } }
  /** On the floor nobody lies like the next one: limbs are turned where they lie, level with it, as he comes to rest. */
  private lies(l: Limbs, d: Float32Array, o: number, e: number) {
    const own = this.dresses.own[e]!, t = Math.min(1, Corpse.t[e]! / 0.9), k = t * t * (3 - 2 * t), at = l.at;
    where(d, o, at.spine.bone, at.spine.p, about); by[0] = (own - 0.5) * 0.8 * k; yaw(); spin(d, o, l.spine, about);
    where(d, o, at.neck.bone, at.neck.p, about); by[0] = (((own * 5.3) % 1) - 0.5) * 1.3 * k; yaw(); spin(d, o, l.neck, about);
    where(d, o, at.armR.bone, at.armR.p, about); by[0] = (((own * 11.7) % 1) - 0.5) * 1.5 * k; yaw(); spin(d, o, l.armR, about);
    if (Model.id[e] !== ModelId.TallowedB) { where(d, o, at.armL.bone, at.armL.p, about); by[0] = (((own * 17.9) % 1) - 0.5) * 1.5 * k; yaw(); spin(d, o, l.armL, about); }
    where(d, o, at.legL.bone, at.legL.p, about); by[0] = (((own * 23.3) % 1) - 0.5) * 0.7 * k; yaw(); spin(d, o, l.legL, about);
    where(d, o, at.legR.bone, at.legR.p, about); by[0] = (((own * 31.1) % 1) - 0.5) * 0.7 * k; yaw(); spin(d, o, l.legR, about);
  }
  /** Broader or narrower from the chest up, a larger or a smaller head: the bones' own axes, as they were modelled, made longer. */
  private grown(l: Limbs, d: Float32Array, o: number, e: number) {
    const w = this.dresses.wide[e]!, h = this.dresses.head[e]! / w;
    by[0] = w; by[1] = 1; by[2] = 0.5 + 0.5 * w; swell(d, o, l.chest, l.at.chest.p); by[0] = by[2] = h; by[1] = this.dresses.head[e]!; swell(d, o, l.head, l.at.head.p);
  }
}
/** Points of the bind pose further from `p` by these shares before the bones take them. */
function swell(d: Float32Array, o: number, bones: readonly number[], p: Float64Array) {
  const x = by[0]!, y = by[1]!, z = by[2]!, px = p[0]! * (1 - x), py = p[1]! * (1 - y), pz = p[2]! * (1 - z);
  for (let i = 0; i < bones.length; i++) for (let r = 0; r < 3; r++) { const b = o + bones[i]! * 12 + r * 4; d[b + 3] = d[b + 3]! + d[b]! * px + d[b + 1]! * py + d[b + 2]! * pz; d[b] = d[b]! * x; d[b + 1] = d[b + 1]! * y; d[b + 2] = d[b + 2]! * z; }
}
