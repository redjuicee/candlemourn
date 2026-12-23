/**
 * What a body does besides its clips, for the eye only: nothing here is asked by the simulation.
 *
 * How somebody goes down depends on what finished them. `Fate`: cut (as ever), burnt (black at once, with embers eating at the edges),
 * rung (shaken before the knees give). Whoever was struck hard leaves the floor for a moment, turns so that they fall the way the blow
 * went, and lands. And the hero has weight: she leans into a start and a turn, sits back into a stop, and gives when she is struck.
 *
 * No three.js in here, and nothing is made after `constructor`: test/engine/bodies.test.ts runs it headless.
 */
import { MAX_ENTITIES } from '../core/ecs.ts';
import { Ev, HitFlag, type EventReader } from '../core/events.ts';
import { angleDelta, clamp } from '../core/math.ts';
import { Corpse, Health, Model, Motion, Transform } from '../game/components.ts';
import { STEP, type Game } from '../game/game.ts';
import { ClassId, Rarity } from '../game/ids.ts';

export const Fate = { Cut: 0, Burnt: 1, Rung: 2 } as const;
/** By ClassId: whether what ticks on a body is fire. A bee is not, nor is what the Sin-Eater gives back. */
export const TICKS_BURN: readonly boolean[] = [true, true, true, false, true, false];

/** `from`: slower than this (m/s) a body only folds. `high`: metres it rises for each m/s above that, up to `most`. `lean`: how far it bends the way it flies. */
export const THROW = { from: 4, high: 0.05, most: 0.42, least: 0.16, longest: 0.44, lean: 0.34, turn: 0.75, turnMore: 0.16 } as const;
/** Metres a heavy blow lifts one of mass 1 off its heels, and the heaviest it can lift. */
export const HOP = { high: 0.2, heaviest: 2.2 } as const;
/** Seconds to go black, seconds until the holes have come, and how much of the body they take. */
export const CHAR = { dark: 0.3, eaten: 1.1, share: 0.2 } as const;
/** How long and how far a rung body shakes. */
export const RING = { seconds: 0.5, far: 0.085, quick: 82 } as const;
/** The hero. `keep`: how fast her upper body catches up with her feet. Leans are metres sideways for each metre of height. */
export const LEAN = { keep: 7, by: 0.034, most: 0.17, stiff: 190, damp: 17, struck: 5.2, struckMost: 2.6 } as const;

const OX = 0, OZ = 1, LX = 2, LZ = 3, UX = 4, UZ = 5, GLAD = 6;
/** Something good has happened to her: seconds in all, and how far she straightens (radians, at the hips and at the neck). */
export const GLADLY = { seconds: 1.7, back: 0.13, head: 0.3 } as const;

export class Bodies {
  readonly fate = new Uint8Array(MAX_ENTITIES);
  /** Which way and how fast they were going when they were finished. */
  readonly dirX = new Float32Array(MAX_ENTITIES); readonly dirZ = new Float32Array(MAX_ENTITIES);
  readonly high = new Float32Array(MAX_ENTITIES); private readonly fast = new Float32Array(MAX_ENTITIES);
  /** How high a heavy blow lifts one that stands. */
  private readonly hop = new Float32Array(MAX_ENTITIES);
  /** How far they turn as they fall. */
  readonly turn = new Float32Array(MAX_ENTITIES);
  /** By ModelId: which way its death lies, from the front, or NaN for one that folds where it stands. */
  readonly lies = new Float32Array(64).fill(NaN);
  private readonly last = new Uint8Array(MAX_ENTITIES);
  /** Speed her body believes in, her lean, and how fast it changes. An array, so that nothing is boxed. */
  private readonly her = new Float64Array(7);
  /** What `pose` found: height, lean in x and z, turn, dark, holes. */
  readonly out = new Float32Array(6);
  private world: Game['world'] | null = null; private news: EventReader | null = null;

  init(g: Game) { this.world = g.world; this.news = g.events.reader(); this.her.fill(0); this.fate.fill(0); this.high.fill(0); this.turn.fill(0); this.hop.fill(0); }

  frame(g: Game, dt: number) {
    if (g.world !== this.world) this.init(g);
    const r = this.news!, ev = g.events, { her } = this, p = g.player;
    while (r.next()) {
      const i = r.i, e = ev.a[i]!;
      // A year in the trade, a lamp that takes, a dish somebody left for her, something beloved found: she lifts her head.
      if (ev.type[i] === Ev.LevelUp || ev.type[i] === Ev.Kindness || (ev.type[i] === Ev.BrazierLit && ev.c[i]! < 3) || (ev.type[i] === Ev.LootPickup && ev.b[i] === p && ev.c[i]! >= Rarity.Cherished)) { her[GLAD] = GLADLY.seconds; continue; }
      if (e < 0) continue;
      if (ev.type[i] === Ev.Hit) {
        this.last[e] = ev.c[i]!;
        // Struck hard and still standing: off the heels for as long as the blow shows, which is where the world stops with them.
        this.hop[e] = e !== p && ev.c[i]! & (HitFlag.Heavy | HitFlag.Crit) && Motion.mass[e]! <= HOP.heaviest ? HOP.high / Math.max(1, Motion.mass[e]!) : 0;
        if (e !== p || ev.c[i]! & HitFlag.Burn) continue;
        const k = Math.min(LEAN.struckMost, 0.7 + LEAN.struck * ev.v[i]! / Math.max(1, Health.max[e]!));
        her[UX] = her[UX]! + ev.dx[i]! * k; her[UZ] = her[UZ]! + ev.dz[i]! * k;
      } else if (ev.type[i] === Ev.Death && e !== p) this.falls(g, e, ev.dx[i]!, ev.dz[i]!);
    }
    her[GLAD] = Math.max(0, her[GLAD]! - dt);
    if (p >= 0 && dt > 0) this.weigh(g, p, Math.min(dt, 0.05));
  }

  private falls(g: Game, e: number, dx: number, dz: number) {
    const burnt = (this.last[e]! & HitFlag.Burn) !== 0, cls = g.ps.cls;
    this.fate[e] = burnt ? (TICKS_BURN[cls] ? Fate.Burnt : Fate.Cut) : cls === ClassId.Ringer ? Fate.Rung : Fate.Cut;
    const vx = Motion.kx[e]!, vz = Motion.kz[e]!, v = Math.sqrt(vx * vx + vz * vz), thrown = burnt ? 0 : clamp((v - THROW.from) * THROW.high, 0, THROW.most);
    this.high[e] = thrown; this.fast[e] = v;
    // The way it flies, or for one that is hardly moved the way the blow went.
    const sure = v > 0.5, ux = sure ? vx / v : dx, uz = sure ? vz / v : dz;
    this.dirX[e] = ux; this.dirZ[e] = uz;
    const lies = this.lies[Model.id[e]!]!;
    this.turn[e] = burnt || lies !== lies || ux * ux + uz * uz < 0.25 ? 0 : clamp(angleDelta(Transform.rot[e]! + lies, Math.atan2(ux, uz)), -THROW.turn - thrown * 8 * THROW.turnMore, THROW.turn + thrown * 8 * THROW.turnMore);
  }

  /** Seconds this one is off the floor. */
  aloft(e: number): number { const h = this.high[e]!; return h <= 0.01 ? 0 : THROW.least + (THROW.longest - THROW.least) * (h / THROW.most); }

  /** How far it goes in `t` seconds: what throws it dies away as in systems/movement.ts. */
  flies(e: number, t: number): number { return this.fast[e]! / 9 * (1 - Math.exp(-9 * t)); }

  /** How far one that still stands is off its heels, `flash` being how much of the blow still shows. */
  heels(e: number, flash: number): number { const h = this.hop[e]!; return h > 0 && flash > 0 ? h * Math.sin(Math.PI * flash) : 0; }

  /** How somebody who is finished lies, `t` seconds after: into `out`. False when there is nothing to change. */
  pose(e: number, t: number): boolean {
    const o = this.out, air = this.aloft(e), fate = this.fate[e]!, turn = this.turn[e]!;
    o.fill(0);
    if (turn !== 0) { const k = clamp(t / Math.max(0.24, air), 0, 1); o[3] = turn * k * k * (3 - 2 * k); }
    if (t < air) {
      const k = t / air, up = Math.sin(Math.PI * k);
      o[0] = this.high[e]! * 4 * k * (1 - k); o[1] = this.dirX[e]! * up * THROW.lean; o[2] = this.dirZ[e]! * up * THROW.lean;
    }
    if (fate === Fate.Rung && t < RING.seconds) {
      const k = 1 - t / RING.seconds, a = Math.sin(t * RING.quick) * RING.far * k;
      // Across the blow, so that it reads as shaking and not as falling.
      o[1] = o[1]! + this.dirZ[e]! * a; o[2] = o[2]! - this.dirX[e]! * a;
    } else if (fate === Fate.Burnt) {
      o[4] = Math.min(1, t / CHAR.dark);
      const k = clamp((t - 0.12) / CHAR.eaten, 0, 1); o[5] = CHAR.share * k * (2 - k);
    }
    return turn !== 0 || t < air || fate !== Fate.Cut;
  }

  /** Her weight: her head comes a little later than her feet. */
  private weigh(g: Game, p: number, dt: number) {
    const h = this.her, vx = (Transform.x[p]! - Transform.px[p]!) / STEP, vz = (Transform.z[p]! - Transform.pz[p]!) / STEP;
    // Put somewhere else (a door, the first step of a night): no weight in that.
    if (g.ps.dead || vx * vx + vz * vz > 900) { h[OX] = h[OZ] = h[LX] = h[LZ] = h[UX] = h[UZ] = 0; return; }
    const keep = 1 - Math.exp(-LEAN.keep * dt);
    h[OX] = h[OX]! + (vx - h[OX]!) * keep; h[OZ] = h[OZ]! + (vz - h[OZ]!) * keep;
    let wx = (vx - h[OX]!) * LEAN.by, wz = (vz - h[OZ]!) * LEAN.by; const w = Math.sqrt(wx * wx + wz * wz), k = w > LEAN.most ? LEAN.most / w : 1; wx *= k; wz *= k;
    h[UX] = h[UX]! + ((wx - h[LX]!) * LEAN.stiff - h[UX]! * LEAN.damp) * dt; h[UZ] = h[UZ]! + ((wz - h[LZ]!) * LEAN.stiff - h[UZ]! * LEAN.damp) * dt;
    h[LX] = clamp(h[LX]! + h[UX]! * dt, -0.24, 0.24); h[LZ] = clamp(h[LZ]! + h[UZ]! * dt, -0.24, 0.24);
  }
  /** How far the hero leans, x and z, in metres for each metre of height. */
  leanX(): number { return this.her[LX]!; }
  leanZ(): number { return this.her[LZ]!; }
  /** 0..1: how far her head is up. */
  glad(): number { const left = this.her[GLAD]!; if (left <= 0) return 0; const k = Math.min(1, (GLADLY.seconds - left) / 0.3, left / 0.7); return k * k * (3 - 2 * k); }
  /** For the tests: whether `e` is on the floor for good. */
  settled(g: Game, e: number) { return g.world.has(e, Corpse) && Corpse.t[e]! >= Math.max(0.24, this.aloft(e)); }
}

/** How far a blow of hers takes the picture with it, in metres on the floor: an ordinary one, a heavy or lucky one, the one that finishes somebody. */
export const NUDGE = { any: 0.035, heavy: 0.13, last: 0.08 } as const;
export const nudgeOf = (flags: number) => (flags & (HitFlag.Burn | HitFlag.Kind) ? 0 : flags & (HitFlag.Heavy | HitFlag.Crit) ? NUDGE.heavy : NUDGE.any);
