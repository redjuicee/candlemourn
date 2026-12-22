/** The dishes that are set out by a lamp (docs/NIGHTS.md, 1). `g.run.offers` says which stand there; what becomes of one that is gone is worked out here. */
import { saturate, smooth, TAU } from '../../core/math.ts';
import { LightFlag } from '../../engine/lights.ts';
import { kindFor, Kind } from '../../game/data/nights.ts';
import type { Game } from '../../game/game.ts';
import { D } from '../decals.ts';
import type { Fx } from '../index.ts';
import type { Rgb } from '../palette.ts';
import { Homing, P, rnd, spread, type Spec } from '../particles.ts';
import * as R from '../recipes.ts';
import { GENTLE, OWN_LIGHT } from './colors.ts';
import { WICK, type Props } from './props.ts';
import { burn } from './small.ts';

const SLOTS = 12, There = 1, Taken = 2, Out = 3;
/** Seconds between one dish and the next when they are set out; the light's way to her; what stays of a dish afterwards. */
export const APART = 0.17;
const FLIES = 0.55, LINGERS = 1.1;
/** The dishes' own size: a little larger than life, to be seen from up here. */
const SIZE = 1.2;
/** One mote for each colour, because a recipe carries its own. */
const motes: readonly Spec[] = [...GENTLE, ...OWN_LIGHT].map((c): Spec => ({ ...R.mote, color: [c[0] * 1.3, c[1] * 1.3, c[2] * 1.3], life: 1.7, size: 0.035, gravity: -0.35 }));
const drawn: readonly Spec[] = motes.map((m): Spec => ({ ...m, life: 0.7, size: 0.06, end: 0.03, homing: Homing.Player, vary: 0.2 }));
const colors: readonly Rgb[] = [...GENTLE, ...OWN_LIGHT];

export class Dishes {
  private readonly fx: Fx; private readonly props: Props;
  private readonly on = new Uint8Array(SLOTS); private readonly seen = new Uint8Array(SLOTS); private readonly kind = new Int16Array(SLOTS);
  private readonly x = new Float32Array(SLOTS); private readonly z = new Float32Array(SLOTS); private readonly age = new Float32Array(SLOTS); private readonly held = new Float32Array(SLOTS);
  /** When dishes were last set out and when one was taken, and where. */
  private readonly t = new Float64Array([-9, -9, 0, 0]);
  constructor(fx: Fx, props: Props) { this.fx = fx; this.props = props; }
  clear() { this.on.fill(0); this.t[0] = this.t[1] = -9; }
  offered() { this.t[0] = this.fx.time; }
  taken(x: number, z: number) { this.t[1] = this.fx.time; this.t[2] = x; this.t[3] = z; }

  /** Which light burns on it: 0..2 by what kind of thing it is, 3.. the class's own. */
  private light(k: number) { const own = kindFor(k); return own >= 0 ? 3 + own : k < Kind.chestnuts ? 0 : k < Kind.nothingToLose ? 1 : 2; }

  frame(g: Game) {
    const list = g.run.offers, { on, seen, fx } = this, t = fx.time;
    seen.fill(0);
    let fresh = 0;
    for (let j = 0; j < list.length; j++) {
      const o = list[j]!; let at = -1, free = -1;
      for (let i = 0; i < SLOTS; i++) { if (on[i] === There && this.kind[i] === o.kind && Math.abs(this.x[i]! - o.x) + Math.abs(this.z[i]! - o.z) < 0.05) { at = i; break; } if (free < 0 && on[i] === 0) free = i; }
      if (at < 0) {
        if (free < 0) continue;
        at = free; on[at] = There; this.kind[at] = o.kind; this.x[at] = o.x; this.z[at] = o.z;
        // Those that were there when the page was opened simply stand there.
        this.age[at] = t - this.t[0]! < 0.5 ? -APART * fresh++ : 9;
      }
      seen[at] = 1; this.held[at] = o.held;
    }
    for (let i = 0; i < SLOTS; i++) {
      if (on[i] === 0) continue;
      if (on[i] === There && !seen[i]) { on[i] = t - this.t[1]! < 0.6 && Math.abs(this.x[i]! - this.t[2]!) + Math.abs(this.z[i]! - this.t[3]!) < 0.4 ? Taken : Out; this.age[i] = 0; if (on[i] === Taken) this.lift(i); else this.pinch(i); }
      this.age[i] = this.age[i]! + fx.dt;
      this.show(i);
    }
  }

  /** The light lets go of its wick. */
  private lift(i: number) {
    const { fx } = this, p = fx.parts, l = this.light(this.kind[i]!), x = this.x[i]!, z = this.z[i]!, c = colors[l]!;
    p.spawn(R.paleFlare, x, WICK * SIZE + 0.1, z, 0, 0, 0, 1); p.ring(motes[l]!, 12, x, 0.15, z, 0.3, 0.9, 0.8, 1.2);
    for (let s = 0; s < 14 * p.share; s++) p.spawn(drawn[l]!, x + spread(0.15), 0.3 + rnd() * 0.3, z + spread(0.15), spread(1.3), 1.6 + rnd(), spread(1.3), 1, s * 0.012);
    fx.stamp(D.Shock, x, 0, z, 1.5, 0, 1, 0.3, c, 0.6, 0, 0.6);
    fx.lights.flash(x, 0.9, z, c, 1.6, 4, 0.5);
    // And what happens when it arrives.
    p.ring(motes[l]!, 26, fx.px, fx.py + 0.15, fx.pz, 0.6, 0.35, 2.4, 1.5, FLIES); p.spawn(R.column, fx.px, fx.py, fx.pz, 0, 3.6, 0, 0.7, FLIES);
    fx.stamp(D.Shock, fx.px, fx.py, fx.pz, 2.4, 0, 1, 0.35, c, 0.9, 0, 0.8, FLIES);
  }
  private pinch(i: number) {
    const p = this.fx.parts, x = this.x[i]!, z = this.z[i]!, y = WICK * SIZE;
    for (let s = 0; s < 9; s++) p.spawn(R.wisp, x, y, z, spread(0.03), 0.42, spread(0.03), 1.25, 0.1 + s * 0.085);
    p.burst(R.emberFall, 3, x, y, z, 0.02, 0.3, 0.3);
  }

  /** A dish that waits: its flame, and the invitation, a soft thread of light that is seen over a crowd and a pool on the floor. */
  private burning(i: number, on: number, own: number) {
    const { fx } = this, x = this.x[i]!, z = this.z[i]!, held = this.held[i]!, near = 0.75 + 0.6 * held, l = this.light(this.kind[i]!), c = colors[l]!, id = (i * 0.29 + 0.1) % 1, y = WICK * SIZE, q = fx.parts.q, d = fx.decals.q, h = fx.lights.q;
    q[0] = x; q[1] = y; q[2] = z; q[3] = q[5] = 0; q[6] = 0.15 * own * near; q[7] = 0.46 * own * near * on; q[8] = 1.5; q[9] = id; burn(fx, c);
    q[1] = y + 0.1; q[4] = 1; q[6] = q[7] = 0.5; q[8] = 0.26 * on * near; q[10] = 0.4; q[11] = 0; fx.parts.put(P.Glow, c);
    q[1] = 0.2; q[6] = 0.2; q[7] = 2.3; q[8] = 0.42 * on * own; fx.parts.put(P.Beam, c);
    d[0] = x; d[1] = 0; d[2] = z; d[3] = 1.05 + 0.25 * held; d[4] = 0; d[5] = 1; d[6] = 0; d[7] = (0.13 + 0.1 * held) * on; d[8] = d[9] = 0; d[10] = id; d[11] = 1; fx.decals.lay(D.Glow, c);
    h[0] = x; h[1] = 0.85; h[2] = z; h[3] = 0.9 * on * near * own; h[4] = 3; fx.lights.keep(7201 + i, c, LightFlag.NoShadow);
  }
  private show(i: number) {
    const { fx, props } = this, p = fx.parts, age = this.age[i]!, state = this.on[i]!, x = this.x[i]!, z = this.z[i]!, l = this.light(this.kind[i]!), c = colors[l]!, id = (i * 0.29 + 0.1) % 1, t = fx.time, q = props.q;
    if (age < 0) return;
    if (state !== There && age > LINGERS + 0.5) { this.on[i] = 0; return; }
    // Set down with a small bump, taken away by the dark.
    const up = state === There ? smooth(0, 0.16, age) * (1 + 0.18 * Math.sin(saturate(age / 0.35) * Math.PI)) : 1 - smooth(LINGERS - 0.2, LINGERS + 0.4, age);
    const lit = state === There ? smooth(0.1, 0.45, age) : 0, breath = 0.86 + 0.14 * Math.sin(t * 2.1 + id * 9), held = this.held[i]!, y = WICK * SIZE;
    q[0] = x; q[1] = 0.005; q[2] = z; q[3] = SIZE * up; q[4] = 0.6 + i * 2.2; q[5] = lit * breath + (state === There ? 0 : 0.3 * (1 - saturate(age * 2))); props.put(c);
    fx.decals.push(D.Dark, x, 0, z, 0.55 * up, 0, 1, 0, c, 0, 0.5 * up, 0);
    if (state === Taken && age < FLIES) {
      // On its way: up out of the dish, over, and into her lantern.
      const k = age / FLIES, e = k * k * (3 - 2 * k), to = p.player.value, fxX = x + (to.x - x) * e, fz = z + (to.z - z) * e, fy = y + (to.y - y) * e + Math.sin(k * Math.PI) * 1.1;
      p.show(P.Flame, c, 1.2, fxX, fy, fz, (x - to.x) * 0.25 * k, 0.8, (z - to.z) * 0.25 * k, 0.13, 0.42, id, 0.2, 0.2);
      p.show(P.Glow, c, 0.55, fxX, fy + 0.1, fz, 0, 1, 0, 0.55, 0.55, id, 0.3);
      fx.lights.hold(7201 + i, fxX, fy + 0.2, fz, c, 1.6, 4, LightFlag.NoShadow);
      return;
    }
    if (lit <= 0.02) return;
    this.burning(i, lit * breath, l > 2 ? 1.2 : 1);
    if (held > 0.01) fx.over.push(D.Progress, x, 0, z, 0.62, 0, 1, 0, c, 1.1, 0.5, held, id);
    if (rnd() < fx.dt * (2.2 + held * 26) * p.share) { const a = rnd() * TAU, r = 0.35 + held * 0.25; p.spawn(motes[l]!, x + Math.cos(a) * r, 0.08, z + Math.sin(a) * r, -Math.cos(a) * r * 0.5, 0.35 + held, -Math.sin(a) * r * 0.5); }
  }
}
