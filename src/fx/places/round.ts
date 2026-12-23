/**
 * What the dead of the Round leave to be seen (game/enemies/snow.ts), and the light of its doors (game/systems/knock.ts): snow thrown up by a
 * row of three, a small light that melts itself a place, coals that hiss, feathers, the breath of whoever stands near; and the bar of yellow that falls out of a door over the blue, with the shadow of
 * somebody's hand in it. What lies on the ground and falls from the sky is not in here.
 */
import { Ev, HitFlag } from '../../core/events.ts';
import type { Query } from '../../core/ecs.ts';
import { saturate, smooth } from '../../core/math.ts';
import { Brain, Corpse, Model, Motion, Transform, Zone } from '../../game/components.ts';
import { isBig } from '../../game/foes.ts';
import { snowAt } from '../../game/systems/snow.ts';
import { COALMAN, DOOR, LAMPLIGHTER } from '../../game/data/snowdead.ts';
import type { View } from '../../engine/view.ts';
import { doors } from '../../game/systems/knock.ts';
import { wicks } from '../../game/enemies/dark.ts';
import type { Game } from '../../game/game.ts';
import { ModelId, SkillId } from '../../game/ids.ts';
import type { Swing } from '../arcs.ts';
import { D } from '../decals.ts';
import { LightFlag } from '../../engine/lights.ts';
import type { Fx } from '../index.ts';
import type { Rgb } from '../palette.ts';
import { P, rnd, spread, type Spec } from '../particles.ts';
import { S } from '../solids.ts';
import { dust, ironSpark, tollSweep } from '../recipes.ts';

const SNOW: Rgb = [0.72, 0.86, 1.15], DOORLIGHT: Rgb = [1.55, 0.92, 0.33], LAMP: Rgb = [1.7, 1.05, 0.4], COAL: Rgb = [1.6, 0.5, 0.14];
/** It is thrown up, hangs a moment, and is on the ground again. */
const powder: Spec = { ...dust, color: SNOW, life: 1, size: 0.16, end: 0.6, cover: 0.3, drag: 2.6 };
const flake: Spec = { kind: P.Drop, color: SNOW, life: 0.7, size: 0.026, end: 0.018, gravity: 6, drag: 1.4, vary: 0.5, soft: 0.05 };
const feather: Spec = { kind: P.Straw, color: [1.0, 1.04, 1.12], life: 2.6, size: 0.14, end: 0.13, gravity: 0.9, drag: 2.6, spin: 5, wobble: 0.8, cover: 1, vary: 0.4, soft: 0.05 };
/** Breath in the cold: out, and up a little, and gone. */
const breath: Spec = { kind: P.Smoke, color: [0.62, 0.72, 0.9], life: 1.15, size: 0.06, end: 0.27, gravity: -0.22, drag: 2.4, spin: 0.7, cover: 0.3, wobble: 0.12, vary: 0.35, soft: 0.1 };
/** What a coal says to the snow. */
const hiss: Spec = { kind: P.Smoke, color: [0.6, 0.68, 0.82], life: 0.95, size: 0.07, end: 0.42, gravity: -1.5, drag: 1.5, spin: 1.1, cover: 0.28, wobble: 0.22, vary: 0.4, soft: 0.2 };
const cinder: Spec = { kind: P.Glow, color: [2.2, 0.7, 0.16], life: 0.9, size: 0.03, end: 0.01, gravity: -0.7, drag: 1.5, wobble: 0.4, vary: 0.5 };
/** The small light in the snow: warm inside, and low and blue where it touches the wet. */
const LIT: Rgb = [1.5, 0.92, 0.4], BLUE: Rgb = [0.32, 0.62, 1.45], LUMP: Rgb = [0.05, 0.045, 0.045];
/** Of the two that lie down for a while (strikes.ts), by how wide they are. What drops out of an Elite's stove is as wide as a coal, and is one. */
const LIGHT_R = Math.fround(LAMPLIGHTER.radius), COAL_R = Math.fround(COALMAN.radius);
/** Where the mouth of each model is, metres up and ahead: she has her own, the dead of the Round each at their own. */
const MOUTH_UP = new Float32Array(64), MOUTH_ON = new Float32Array(64);
for (const [m, up, on] of [[ModelId.Neighbour, 1.26, 0.24], [ModelId.Lamplighter, 1.82, 0.26], [ModelId.Coalman, 1.62, 0.4], [ModelId.Goose, 0.86, 0.36], [ModelId.Perrin, 1.68, 0.26]] as const) { MOUTH_UP[m] = up; MOUTH_ON[m] = on; }
const mouth = new Float32Array(2);
/** Seconds from one breath to the next, standing and running, and how near to her somebody has to be for theirs to be seen. */
const SLOW = 2.9, FAST = 1.35, CLOSE = 8.5;
const warmth: Spec = { kind: P.Glow, color: [0.8, 0.5, 0.18], life: 1.1, size: 0.05, end: 0.02, gravity: -0.5, drag: 1.4, wobble: 0.2, vary: 0.4 };
const snuffed: Spec = { ...dust, color: [0.5, 0.56, 0.7], life: 1.5, size: 0.06, end: 0.3, cover: 0.35, gravity: -0.3 };
const sleeve: Swing = { ...tollSweep, color: SNOW, gain: 0.7, cover: 0.2 };

export class RoundFx {
  private readonly fx: Fx;
  private readonly brains: Query;
  constructor(fx: Fx, g: Game) { this.fx = fx; this.brains = g.world.query(Brain); }

  /** What lies in the snow and burns: a small light, or a coal. False when it is neither. */
  patch(e: number): boolean {
    const r = Zone.radius[e]!, coal = r === COAL_R;
    if (!coal && r !== LIGHT_R) return false;
    const fx = this.fx, p = fx.parts, x = Transform.x[e]!, y = Transform.y[e]!, z = Transform.z[e]!, max = Math.max(0.01, Zone.max[e]!), left = Zone.life[e]!, age = max - left, t = saturate(age / max), id = (e * 0.137) % 1;
    const out = smooth(0, 0.35, age), k = smooth(0, 0.7, left), low = fx.warned(x, z) ? 0.5 : 1;
    // Up to a dozen lie at once and each has nine flames: their numbers go over in arrays (see `Particles.spawn`), or this is the most of the Round's garbage.
    const l = fx.decals.q, f = fx.f, h = fx.lights.q, u = p.q;
    l[0] = x; l[1] = y; l[2] = z; l[4] = 0; l[5] = 1; l[6] = 0; l[10] = id;
    f[7] = 0; f[8] = 0; u[3] = 0; u[4] = 1; u[5] = 0; u[9] = id; u[11] = 0; h[0] = x; h[2] = z;
    if (coal) {
      // The snow gives way under it, and it goes from yellow to red to black.
      const heat = 1 - 0.65 * t, b = fx.solids.q;
      l[3] = r * (0.5 + 0.5 * out); l[7] = 0.9 * k; l[8] = 0.9 * k; l[9] = t * 0.6; l[11] = 3; fx.decals.lay(D.Puddle, COAL);
      l[3] = r * 1.15; l[7] = 0.34 * k * heat; l[8] = 0; l[9] = 0; l[11] = 1; fx.decals.lay(D.Glow, COAL);
      b[6] = 0; b[7] = 1; b[8] = 0; b[9] = 1; b[10] = 0; u[10] = 0.1;
      for (let s = 0; s < 4; s++) {
        const a = id * 6.283 + s * 1.9, d = s === 0 ? 0.04 : r * (0.24 + 0.1 * s), w = (s === 0 ? 0.13 : 0.085) * (0.8 + 0.4 * ((s * 0.618 + id) % 1)), cx = x + Math.cos(a) * d, cz = z + Math.sin(a) * d, beat = 0.75 + 0.25 * Math.sin(fx.time * (3 + s) + id * 9 + s * 2);
        b[0] = cx; b[1] = y + w * 0.55; b[2] = cz; b[3] = w; b[4] = w * 0.8; b[5] = w; b[11] = a; b[12] = (id + s * 0.23) % 1; fx.solids.put(S.Shard, LUMP);
        u[0] = cx; u[1] = y + w * 0.9; u[2] = cz; u[6] = w * 2.3; u[7] = w * 2.3; u[8] = 0.95 * k * heat * beat * low; p.put(P.Glow, COAL);
      }
      f[0] = x; f[1] = y + 0.1; f[2] = z; f[3] = 0.12 * k * heat; f[4] = 0.3 * k * heat; f[5] = 0.7 * low; f[6] = id; fx.burn(P.Flame, COAL, 0, 0.25);
      const many = fx.dt * p.share;
      if (rnd() < many * (age < 0.8 ? 14 : 3.2) * k) p.spawn(hiss, x + spread(r * 0.6), y + 0.06, z + spread(r * 0.6), 0, 0.35, 0);
      if (rnd() < many * 4 * k * heat) p.spawn(cinder, x + spread(0.2), y + 0.15, z + spread(0.2), 0, 0.5, 0);
      h[1] = y + 0.4; h[3] = 0.8 * k * heat; h[4] = 3.2; fx.lights.keep(e + 3001, COAL, LightFlag.NoShadow | LightFlag.Flicker);
      return true;
    }
    l[3] = r * (0.3 + 0.7 * out); l[7] = 0.3 * k; l[8] = 0.92 * k; l[9] = t * 0.5; l[11] = 3; fx.decals.lay(D.Puddle, COAL);
    l[3] = r * 1.3; l[7] = 0.3 * k; l[8] = 0; l[9] = 0; l[11] = 1; fx.decals.lay(D.Glow, LIT);
    u[0] = x; u[1] = y + 0.3; u[2] = z; u[6] = 0.7; u[7] = 0.7; u[8] = 0.3 * k; u[10] = 0.4; p.put(P.Glow, LIT);
    // Low and blue all round, as far as it hurts.
    f[1] = y; f[3] = 0.13 * k; f[5] = 0.85 * low;
    for (let s = 0; s < 9; s++) {
      const v = (s * 0.618 + id) % 1, a = id * 6.283 + s * 0.698 + 0.12 * Math.sin(fx.time * 1.3 + s), d = r * (0.72 + 0.14 * v) * out;
      f[0] = x + Math.cos(a) * d; f[2] = z + Math.sin(a) * d; f[4] = (0.24 + 0.16 * v) * k; f[6] = (v + 0.17 * s) % 1; fx.burn(P.Flame, BLUE, 0, 0.25);
    }
    f[0] = x; f[2] = z; f[3] = 0.17 * k; f[4] = 0.55 * k * out; f[5] = 1.05 * low; f[6] = id; fx.burn(P.Flame, LIT, 0, 0.25);
    if (rnd() < fx.dt * 3 * p.share * k) p.spawn(rnd() < 0.5 ? warmth : hiss, x + spread(r * 0.7), y + 0.1, z + spread(r * 0.7), 0, 0.3, 0);
    h[1] = y + 0.6; h[3] = 1.3 * k; h[4] = 4.6; fx.lights.keep(e + 3001, LIT, LightFlag.NoShadow | LightFlag.Flicker);
    return true;
  }

  /** One breath of one of them, if this is the frame for it. Where their mouth is stands in `mouth`, for all the sixty are asked in every frame. */
  private breathe(e: number) {
    const up = mouth[0]!, on = mouth[1]!, fx = this.fx, p = fx.parts, v = Motion.vx[e]! * Motion.vx[e]! + Motion.vz[e]! * Motion.vz[e]!, every = v > 4 ? FAST : SLOW, at = fx.time / every + Model.seed[e]!, was = (fx.time - fx.dt) / every + Model.seed[e]!;
    if (Math.floor(at) === Math.floor(was)) return;
    const s = Math.sin(Transform.rot[e]!), c = Math.cos(Transform.rot[e]!), k = up < 1 ? 0.7 : 1;
    for (let i = 0; i < 3; i++) p.spawn(breath, Transform.x[e]! + s * on, Transform.y[e]! + up, Transform.z[e]! + c * on, s * 0.75 + Motion.vx[e]! * 0.5, 0.06, c * 0.75 + Motion.vz[e]! * 0.5, k, i * 0.09);
  }

  event(g: Game, i: number): boolean {
    const b = g.events, fx = this.fx, p = fx.parts, e = b.a[i]!, c = b.c[i]!, x = b.x[i]!, z = b.z[i]!, dx = b.dx[i]!, dz = b.dz[i]!;
    switch (b.type[i]) {
      case Ev.Knock:
        if (c !== 0) return true;
        fx.lights.flash(x + dx, 1.7, z + dz, DOORLIGHT, 2.2, 7, 0.5);
        for (let k = 0; k < 12; k++) { const a = rnd() * 6; p.spawn(warmth, x + dx * a + spread(0.8), 0.2 + rnd() * 1.2, z + dz * a + spread(0.8), dx * 0.8, 0.2, dz * 0.8); }
        return true;
      case Ev.Hit:
        if (e >= 0 && !(c & (HitFlag.Burn | HitFlag.OnPlayer))) { const m = Model.id[e]!; if (m === ModelId.Goose) p.burst(feather, 2, x, b.y[i]!, z, 0.15, 1.2, 1, dx, dz); else if (m === ModelId.Neighbour || m === ModelId.Coalman) p.burst(flake, 5, x, b.y[i]!, z, 0.2, 1.3, 1, dx * 1.4, dz * 1.4); }
        return false;
      case Ev.Death:
        // They go down into it, and it closes over the edge of them.
        if (c !== ModelId.Goose && e !== g.player && snowAt(x, z) > 90) { const air = fx.lands(e), k = isBig(c) ? 1.7 : 1; p.ring(powder, 9 * k, x + dx * 0.4, 0.12, z + dz * 0.4, 0.3 * k, 1.9, 0.9, 0.9, air); p.burst(flake, 7 * k, x + dx * 0.4, 0.2, z + dz * 0.4, 0.4 * k, 1.1, 1.5, dx, dz, 1, air); }
        if (c === ModelId.Goose) p.burst(feather, 9, x, 0.6, z, 0.25, 1.5, 1.6); else if (c >= ModelId.Neighbour && c <= ModelId.Coalman) p.ring(powder, 9, x, 0.15, z, 0.3, 1.5, 0.3);
        return false;
      default: return false;
    }
  }

  /** What a blow of one of these looks like as it lands. True when it is one of theirs. */
  blow(skill: number, who: number, x: number, y: number, z: number, dx: number, dz: number, r: number): boolean {
    const fx = this.fx, p = fx.parts, yaw = Math.atan2(dx, dz);
    switch (skill) {
      case SkillId.NeighbourSweep:
        fx.smear(sleeve, x, y, z, yaw, r, who);
        for (let k = -2; k <= 2; k++) p.burst(powder, 2, x + dx * r * 0.7 + dz * k * 0.6, y + 0.2, z + dz * r * 0.7 - dx * k * 0.6, 0.15, 0.7, 0.5, dx * 2.2, dz * 2.2);
        return true;
      case SkillId.NeighbourHold: p.burst(flake, 6, x + dx, y + 1, z + dz, 0.2, 0.8, 0.5, dx, dz); return true;
      case SkillId.LampLight: fx.stamp(D.Shock, x, y, z, r, 0, 1, 0.25, LAMP, 0.9, 0.1, 0.4); fx.lights.flash(x, 0.7, z, LAMP, 2, 5, 0.6); p.ring(warmth, 12, x, y + 0.2, z, 0.2, 1.6, 1.2); return true;
      case SkillId.LampPoke: for (let k = 1; k < 5; k++) p.burst(warmth, 2, x + dx * r * k * 0.24, y + 1.1, z + dz * r * k * 0.24, 0.08, 0.5, 0.3, dx * 3, dz * 3); return true;
      case SkillId.CoalSack:
        fx.stamp(D.Shock, x, y, z, r * 1.15, 0, 1, 0.3, SNOW, 0.7, 0.3, 0.4); p.ring(powder, 16, x, y + 0.2, z, 0.6, 3, 0.8); p.burst(ironSpark, 12, x, y + 0.5, z, 0.3, 2.6, 2.4); fx.lights.flash(x, 0.8, z, COAL, 2.2, 5, 0.4);
        return true;
      case SkillId.CoalEmber: p.burst(ironSpark, 5, x, y + 0.2, z, 0.15, 1.4, 1.6); p.burst(powder, 2, x, y + 0.2, z, 0.2, 0.5, 0.6); return true;
      case SkillId.GeeseRun: for (let k = 0; k < 6; k++) { const a = rnd() * r, s = spread(0.9); p.spawn(k < 3 ? feather : powder, x + dx * a + dz * s, y + 0.4 + rnd() * 0.5, z + dz * a - dx * s, dx * 3, 0.8, dz * 3); } return true;
      default: return false;
    }
  }

  /** The bar of light out of each door that is open: comes in the time it takes to lift a latch, and goes as one shuts it. */
  frame(v: View, g: Game) {
    const fx = this.fx, me = g.player;
    if (me >= 0 && !g.ps.dead && !g.home.inside) { mouth[0] = 1.52; mouth[1] = 0.24; this.breathe(me); }
    const q = this.brains;
    for (let i = 0; i < q.count; i++) {
      const e = q.ids[i]!, m = Model.id[e]!;
      if (MOUTH_UP[m] === 0 || Model.hidden[e] || Math.abs(Transform.x[e]! - v.focusX) > CLOSE || Math.abs(Transform.z[e]! - v.focusZ) > CLOSE || g.world.has(e, Corpse)) continue;
      mouth[0] = MOUTH_UP[m]!; mouth[1] = MOUTH_ON[m]!; this.breathe(e);
    }
    // A small light the Lamplighter has put out goes on smoking for a little.
    if (wicks.dark > 0) for (let k = 0; k < wicks.count; k++) if (wicks.out[k] && g.time - wicks.at[k]! < 1.6 && rnd() < fx.dt * 14 * fx.parts.share) fx.parts.spawn(snuffed, wicks.x[k]! + spread(0.06), 1.75, wicks.z[k]! + spread(0.06), spread(0.1), 0.5, spread(0.1));
    for (let i = 0; i < doors.count; i++) {
      if (doors.till[i] === 0) continue;
      const on = saturate((g.time - doors.at[i]!) * 5) * saturate((doors.till[i]! - g.time) * 3), x = doors.x[i]!, z = doors.z[i]!, ux = doors.ux[i]!, uz = doors.uz[i]!, half = doors.long[i]! / 2, sway = 1 + Math.sin(g.time * 7 + i) * 0.03;
      fx.decals.push(D.Glow, x + ux * half * 0.9, 0, z + uz * half * 0.9, half * 1.25, ux, uz, 0, DOORLIGHT, 0.16 * on, 0, 0, i);
      fx.decals.push(D.Window, x + ux * half, 0, z + uz * half, DOOR.half, ux, uz, half, DOORLIGHT, 0.72 * on * sway, 0, 1, i);
      fx.lights.hold(7300 + i, x + ux * 1.2, 1.8, z + uz * 1.2, DOORLIGHT, 1.5 * on * sway, 9);
      if (rnd() < fx.dt * 9 * fx.parts.share * on) { const a = rnd() * half * 2, s = spread(DOOR.half); fx.parts.spawn(warmth, x + ux * a + uz * s, 0.1 + rnd() * 1.4, z + uz * a - ux * s, ux * 0.3, 0.1, uz * 0.3); }
    }
  }
}
