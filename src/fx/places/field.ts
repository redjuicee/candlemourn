/**
 * What only the Long Field has: corn that is cut flies, straw and dust under big feet, silver scythes, clods, the Crowman's birds, chaff in
 * the low sun, and embers where the corn burns. Reads `level.mown` and the events. What a blow looks like is one line in BLOWS below, by the name of its skill.
 */
import { Ev } from '../../core/events.ts';
import { TAU } from '../../core/math.ts';
import type { View } from '../../engine/view.ts';
import { Fighter, Model, Transform } from '../../game/components.ts';
import { Mown } from '../../game/corn.ts';
import type { Game } from '../../game/game.ts';
import { ModelId, Side, SKILL_COUNT, SkillId } from '../../game/ids.ts';
import { A, type Swing } from '../arcs.ts';
import { D } from '../decals.ts';
import type { Fx } from '../index.ts';
import type { Rgb } from '../palette.ts';
import { P, rnd, spread, type Spec } from '../particles.ts';
import { dust, ember, fireSmall, hotSpark, ironSpark, smoke, snuffDown } from '../recipes.ts';
import { S } from '../solids.ts';

const SILVER: Rgb = [0.95, 1.1, 1.3], EARTH: Rgb = [0.15, 0.095, 0.055], EARTH_DUST: Rgb = [0.42, 0.29, 0.17], CHAFF: Rgb = [0.95, 0.62, 0.26], STRAW: Rgb = [0.5, 0.26, 0.07], PALE_STRAW: Rgb = [0.72, 0.43, 0.15], COAT: Rgb = [0.02, 0.018, 0.02], DARK: Rgb = [0, 0, 0];
const stalk: Spec = { kind: P.Straw, color: STRAW, life: 1.25, size: 0.21, end: 0.19, gravity: 5.5, drag: 1.7, spin: 9, cover: 1, vary: 0.45, soft: 0.05 };
const bit: Spec = { ...stalk, color: PALE_STRAW, life: 1.5, size: 0.13, end: 0.1, gravity: 2.2, drag: 2.4, wobble: 0.35 };
const fieldDust: Spec = { ...dust, color: EARTH_DUST, life: 1.35, size: 0.34, end: 1.2, cover: 0.26 };
/** What hangs in the light there: it glows because the sun is behind it. */
const chaff: Spec = { kind: P.Glow, color: CHAFF, life: 1.7, size: 0.028, end: 0.018, gravity: 0.35, drag: 1.5, wobble: 0.6, vary: 0.5 };
const mote: Spec = { ...chaff, color: [0.75, 0.46, 0.17], life: 6, size: 0.021, end: 0.021, gravity: 0.03, drag: 0.05, wobble: 1.1 };
const crumb: Spec = { kind: P.Drop, color: EARTH, life: 0.7, size: 0.05, end: 0.04, gravity: 11, drag: 0.8, vary: 0.5 };
const bird: Spec = { kind: P.Bird, color: COAT, life: 2.6, size: 0.36, end: 0.3, gravity: -2.2, drag: 0.35, wobble: 0.7, cover: 0.95, vary: 0.25, soft: 0.05 };
/** The same, close round somebody: smaller, and gone sooner. */
const closeBird: Spec = { ...bird, life: 0.75, size: 0.3, gravity: -0.4, drag: 0.1, wobble: 0.3 };

/** One clean arc for each stroke: so the eye can count them. Right to left, back again, and all the way round. */
const cut: Swing = { kind: A.Blade, color: SILVER, gain: 1.15, cover: 0.3, from: -1.35, to: 1.35, r0: 0.34, h0: 0.62, r1: 1, h1: 0.4, sweep: 0.16, linger: 0.26, tail: 0.95 };
const back: Swing = { ...cut, from: 1.35, to: -1.35 };
const round: Swing = { ...cut, gain: 1.7, from: -1.5, to: TAU - 1.5, r0: 0.5, h0: 0.75, h1: 0.5, sweep: 0.34, linger: 0.34, tail: 0.8 };
const slow: Swing = { ...cut, gain: 1.1, sweep: 0.3, linger: 0.4 };
const down: Swing = { ...snuffDown, color: SILVER, gain: 1.6, cover: 0.25 };
const arms: Swing = { kind: A.Blade, color: [0.55, 0.5, 0.45], gain: 0.9, cover: 0.55, from: 0.6, to: -0.6, r0: 0.35, h0: 1.5, r1: 1, h1: 0.3, sweep: 0.1, linger: 0.18, tail: 1 };
const snatch: Swing = { ...arms, from: 0.7, to: -0.7, h0: 0.8, h1: 0.35, gain: 0.8 };

/** straw: how much flies along the swing. dust: how much where it lands. earth: clods of it. lane: one piece of a long lane, mown turn and turn about. */
interface Blow { swing: Swing; straw: number; dust: number; earth?: number; lane?: true; turns?: true; birds?: true }
const BLOWS: Readonly<Record<string, Blow>> = {
  GleanerSnatch: { swing: snatch, straw: 5, dust: 2 },
  CrowmanStrike: { swing: arms, straw: 12, dust: 5 },
  CrowmanBirds: { swing: arms, straw: 6, dust: 3 },
  MowerOne: { swing: cut, straw: 28, dust: 4 }, MowerTwo: { swing: back, straw: 28, dust: 4 }, MowerThree: { swing: round, straw: 40, dust: 14 },
  HarveyCut: { swing: cut, straw: 26, dust: 6 }, HarveyBack: { swing: back, straw: 26, dust: 6 },
  HarveyRow: { swing: cut, straw: 22, dust: 4, lane: true }, HarveyCorn: { swing: cut, straw: 30, dust: 6, lane: true },
  HarveyThree: { swing: cut, straw: 30, dust: 6, turns: true }, HarveySwathe: { swing: slow, straw: 22, dust: 3 },
  HarveyOver: { swing: down, straw: 14, dust: 12, earth: 18 },
};
const byName = SkillId as unknown as Readonly<Record<string, number | undefined>>, blows: (Blow | null)[] = Array.from({ length: Math.max(128, SKILL_COUNT) }, () => null);
for (const name in BLOWS) { const id = byName[name]; if (id !== undefined) blows[id] = BLOWS[name]!; }
/** Ev.Birds and Ev.Gleaned (enemies/crowman.ts, gleaner.ts). */
const EV_BIRDS = 42, EV_GLEANED = 43;

/** What is on the floor there has to be read on gold: a deeper red than elsewhere. */
export const WARN_FIELD: Rgb = [3.3, 0.3, 0.07];

export class FieldFx {
  private readonly fx: Fx;
  /** What stood when it was last looked at, and how much had gone down by then. */
  private mown = new Uint8Array(0); private felled = -1;
  private turn = 0;
  /** Chaff still owed to the air. How long birds are still about her, and how many of them are owed. */
  private readonly s = new Float32Array(3);

  constructor(fx: Fx) { this.fx = fx; }
  attach(g: Game) { this.felled = -1; this.s.fill(0); if (this.mown.length !== g.level.mown.length) this.mown = new Uint8Array(g.level.mown.length); this.mown.set(g.level.mown); }

  /** Stalks thrown up and along (dx, dz), and what comes out of the ears. */
  straw(x: number, y: number, z: number, n: number, r: number, dx: number, dz: number, up = 3) {
    const p = this.fx.parts;
    p.burst(stalk, n * 0.6, x, y + 0.35, z, r, 1.6, up, dx, dz); p.burst(bit, n * 0.8, x, y + 0.5, z, r, 1.5, up * 0.8, dx * 0.8, dz * 0.8); p.burst(chaff, n * 0.7, x, y + 0.6, z, r, 1.3, up * 0.5, dx * 0.6, dz * 0.6);
  }
  birds(x: number, y: number, z: number, n: number, r: number) {
    const p = this.fx.parts, a0 = rnd() * TAU;
    // Never fewer than twenty, whatever the machine: they are what the Crowman does.
    for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU * 2.4, c = Math.cos(a), q = Math.sin(a), k = 1.6 + rnd() * 2.6; p.spawn(bird, x + c * r * 0.25, y + spread(0.5), z + q * r * 0.25, c * k - q * 1.4, 1.4 + rnd() * 1.6, q * k + c * 1.4, 0.8 + rnd() * 0.5, (i / n) * 0.22); }
  }

  event(g: Game, i: number): boolean {
    const b = g.events, fx = this.fx, p = fx.parts, e = b.a[i]!, x = b.x[i]!, z = b.z[i]!, type = b.type[i]!;
    if (type === EV_BIRDS) {
      if (b.c[i] === 0) { this.birds(x, b.y[i]!, z, 26, b.v[i]!); fx.stamp(D.Shock, x, 0, z, b.v[i]!, 0, 1, 0.4, EARTH_DUST, 0.5, 0.4, 0.5); p.ring(fieldDust, 10, x, 0.2, z, 0.4, 2.2, 0.5); this.straw(x, 0.8, z, 12, 0.3, 0, 0); }
      else { this.s[1] = Math.max(0.5, b.w[i]!); }
      return true;
    }
    if (type === EV_GLEANED) {
      if (b.c[i] === 0) { p.burst(chaff, 8, x, 0.4, z, 0.25, 0.8, 1.6); p.burst(bit, 5, x, 0.3, z, 0.2, 1, 1.8); }
      else { this.straw(x, 0.3, z, b.c[i] === 1 ? 16 : 6, 0.25, 0, 0); if (b.c[i] === 1) p.spawn(hotSpark, x, 0.9, z, 0, 2, 0); }
      return true;
    }
    switch (type) {
      case Ev.Splash:
        // Up out of the corn, or the stubble.
        this.straw(x, 0.2, z, 13, 0.4, 0, 0, 3.4); p.ring(fieldDust, 5, x, 0.12, z, 0.35, 1, 0.3, 0.7);
        return true;
      case Ev.Step:
        if (e < 0 || b.v[i]! < 1.5) return true;
        // The big ones: the ground gives, and what lies on it jumps.
        p.ring(fieldDust, 6, x, Transform.y[e]! + 0.1, z, 0.35, 1.3, 0.25, 0.8); p.burst(bit, 4, x, 0.1, z, 0.4, 1, 1.9); p.burst(chaff, 3, x, 0.3, z, 0.4, 0.7, 0.9);
        return true;
      case Ev.Death: if (e >= 0 && Fighter.side[e] === Side.Dead) { const m = b.c[i]!, k = m === ModelId.Mower ? 2.2 : m === ModelId.Crowman ? 1.6 : 0.8; this.straw(x, 0.4, z, 13 * k, 0.3, b.dx[i]! * 2, b.dz[i]! * 2); if (m === ModelId.Crowman) this.birds(x, 1.5, z, 5, 1); } return false;
      case Ev.BossPhase: if (b.c[i]! >= 2) { const at = g.world.deref(g.level.boss); if (at >= 0 && Model.id[at] === ModelId.Harvey) { const bx = Transform.x[at]!, bz = Transform.z[at]!; p.ring(stalk, 40, bx, 0.4, bz, 1, 4.6, 3.4, 1.1); p.ring(chaff, 50, bx, 0.5, bz, 1.2, 4.2, 2.6, 1.3); fx.stamp(D.Shock, bx, 0, bz, 10, 0, 1, 0.3, CHAFF, 0.6, 0.25, 1.2); if (b.c[i] === 2) this.birds(bx, 2, bz, 22, 5); } } return false;
      default: return false;
    }
  }

  /** What a blow of one of these looks like as it lands. True when it is in the table. `wide`: half the width of a line. */
  blow(skill: number, who: number, x: number, y: number, z: number, dx: number, dz: number, r: number, wide: number): boolean {
    const w = skill >= 0 ? blows[skill] : null, fx = this.fx, p = fx.parts;
    if (skill === SkillId.HarveyWalk) {
      // The corn itself is engine/crop.ts. This is what it throws up as it comes by, the whole length of it.
      for (let d = 1; d < r; d += 2) { this.straw(x + dx * d, y, z + dz * d, 7, wide * 0.6, 0, 0, 2.4); p.ring(fieldDust, 1, x + dx * d, y + 0.15, z + dz * d, 0.6, 1.2, 0.3); }
      return true;
    }
    if (!w) return false;
    const yaw = Math.atan2(dx, dz), n = this.turn++, other = n % 2 === 1;
    if (w.lane) {
      // One stroke for each piece of the lane, from its near end, and what was mown goes to his left.
      const s = other ? back : cut, side = other ? -1 : 1;
      fx.smear(s, x + dx * r * 0.1, y, z + dz * r * 0.1, yaw, Math.max(wide * 1.25, r * 0.8), 0);
      this.straw(x + dx * r * 0.5, y, z + dz * r * 0.5, w.straw, wide * 0.7, dx * 2 + dz * side * 3, dz * 2 - dx * side * 3); p.ring(fieldDust, w.dust, x + dx * r * 0.5, y + 0.15, z + dz * r * 0.5, 0.6, 1.6, 0.3);
      return true;
    }
    const s = w.turns && other ? back : w.swing, half = Math.min(Math.PI, Math.abs(s.to - s.from) / 2), way = s.to > s.from ? 1 : -1, mid = s === down ? 0 : yaw + (s.from + s.to) / 2;
    fx.smear(s, x, y, z, yaw, r, who);
    const count = w.straw * p.share;
    if (s === down) for (let i = 0; i < count; i++) { const d = rnd() * r; p.spawn(i % 2 ? stalk : bit, x + dx * d + spread(0.3), y + 0.2, z + dz * d + spread(0.3), spread(2.2), 2 + rnd() * 2.4, spread(2.2), 1, rnd() * 0.06); }
    else for (let i = 0; i < count; i++) {
      // It flies the way the blade goes, off the end of it.
      const u = rnd() * 2 - 1, a = mid + u * half, q = Math.sin(a), c = Math.cos(a), d = r * (0.55 + rnd() * 0.42), late = Math.max(0, (u * way * 0.5) * s.sweep);
      p.spawn(i % 3 === 0 ? stalk : i % 3 === 1 ? bit : chaff, x + q * d, y + 0.3 + rnd() * 0.3, z + c * d, way * c * (3 + rnd() * 3) + q * 1.4, 1.3 + rnd() * 2, -way * q * (3 + rnd() * 3) + c * 1.4, 1, late);
    }
    if (half > 3) p.ring(fieldDust, w.dust, x, y + 0.15, z, r * 0.5, 2.6, 0.4); else p.burst(fieldDust, w.dust, x + dx * r * 0.6, y + 0.2, z + dz * r * 0.6, r * 0.3, 0.9, 0.4, dx, dz);
    if (w.earth) {
      const ex = x + dx * Math.min(r, 2.9), ez = z + dz * Math.min(r, 2.9);
      fx.solids.chips(EARTH, 0, w.earth, ex, y + 0.1, ez, y, 0, 0, 3.2, 4.6, 0.16, 3); fx.stamp(D.Cracks, ex, y, ez, 1.7, 0, 1, 0, DARK, 0, 0.8, 6); p.burst(ironSpark, 10, ex, y + 0.15, ez, 0.1, 4, 3);
    }
    return true;
  }

  /** A clod in the air: `f` has where it is and how it goes. */
  clod(e: number, x: number, y: number, z: number, dx: number, dz: number) {
    const fx = this.fx;
    fx.solids.show(S.Shard, EARTH, 1.2, 0, x, y, z, 0.15, 0.12, 0.14, 0.71, 0, 0.71, fx.time * 9 + e, (e * 0.137) % 1);
    if (rnd() < fx.dt * 40 * fx.parts.share) fx.parts.spawn(rnd() < 0.7 ? crumb : bit, x + spread(0.08), y, z + spread(0.08), -dx, 0.2, -dz, 0.7);
    fx.decals.push(D.Dark, x, 0, z, 0.32, 0, 1, 0, DARK, 0, 0.5, 0, 0);
  }
  /** It breaks where it falls. */
  breaks(x: number, y: number, z: number, r: number) {
    const fx = this.fx, p = fx.parts, k = Math.max(0.7, r);
    fx.solids.chips(EARTH, 0, 9, x, y + 0.12, z, y, 0, 0, 2.2, 3, 0.11, 2.2); p.ring(fieldDust, 8, x, y + 0.15, z, 0.2, k * 1.8, 0.4, 0.9); p.burst(crumb, 9, x, y + 0.2, z, 0.1, 2.2, 2.4); p.burst(bit, 6, x, y + 0.15, z, 0.3, 1.4, 1.8);
  }

  /** Corn that has gone down since the last frame. Looks only when some has, and only at what is in the picture. */
  private cuts(v: View, g: Game) {
    const { level } = g;
    if (level.felled === this.felled) return;
    const first = this.felled < 0, was = this.mown, now = level.mown, w = g.dungeon.w, h = g.dungeon.h; this.felled = level.felled;
    if (first) { was.set(now); return; }
    const x0 = Math.max(0, Math.floor(v.focusX - 17)), x1 = Math.min(w - 1, Math.floor(v.focusX + 17)), z0 = Math.max(0, Math.floor(v.focusZ - 17)), z1 = Math.min(h - 1, Math.floor(v.focusZ + 17)), p = this.fx.parts;
    let n = 0;
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const i = z * w + x, to = now[i]!;
      if (to === was[i]) continue;
      was[i] = to;
      if (to === Mown.No || ++n > 40) continue;
      const cx = x + 0.5, cz = z + 0.5;
      if (to === Mown.Flat) {
        for (let k = 0; k < 7 * p.share; k++) p.spawn(k % 7 < 3 ? stalk : k % 7 < 5 ? bit : chaff, cx + spread(0.5), 0.5 + rnd() * 0.7, cz + spread(0.5), spread(1.8), 1.6 + rnd() * 2.2, spread(1.8), 1.1, rnd() * 0.06);
        if (n % 3 === 0) p.spawn(fieldDust, cx, 0.4, cz, spread(0.5), 0.4, spread(0.5), 0.9);
      } else {
        // It goes up in a breath, and glows for a while after.
        p.burst(fireSmall, 3, cx, 0.5, cz, 0.35, 0.9, 1.2, 0, 0, 1.5); p.burst(hotSpark, 3, cx, 0.7, cz, 0.3, 1.2, 2.6);
        for (let k = 0; k < 7 * p.share; k++) p.spawn(ember, cx + spread(0.5), 0.15 + rnd() * 0.8, cz + spread(0.5), spread(0.5), 0.9 + rnd(), spread(0.5), 1.15, rnd() * 2.4);
        if (n % 2 === 0) p.spawn(smoke, cx, 0.7, cz, spread(0.2), 0.8, spread(0.2), 1.4, rnd() * 0.4);
        if (n % 4 === 0) this.fx.lights.flash(cx, 0.9, cz, ember.color, 0.5, 3, 0.6);
      }
    }
  }

  frame(v: View, g: Game) {
    const fx = this.fx, p = fx.parts, s = this.s;
    this.cuts(v, g);
    // Birds about her head: they have the light for as long as they stay.
    if (s[1]! > 0) {
      s[1] = s[1]! - fx.dt; s[2] = s[2]! + fx.dt * 17;
      while (s[2]! >= 1) { s[2] = s[2]! - 1; const a = rnd() * TAU, c = Math.cos(a), q = Math.sin(a), r = 0.9 + rnd() * 1.1; p.spawn(closeBird, fx.px + c * r, fx.py + 0.8 + rnd() * 1.5, fx.pz + q * r, -q * 3.2 - c * 0.7, 0.3 + rnd() * 0.8, c * 3.2 - q * 0.7, 1); }
    } else s[2] = 0;
    // The low sun picks out whatever floats.
    s[0] = Math.min(10, s[0]! + fx.dt * 26 * p.share);
    while (s[0]! >= 1) { s[0] = s[0]! - 1; p.spawn(mote, v.focusX + spread(10), 0.3 + rnd() * 3, v.focusZ + spread(10), 0.35 + spread(0.15), spread(0.06), 0.2 + spread(0.15)); }
  }
}
