/**
 * What the dead of the Round leave to be seen (game/enemies/snow.ts), and the light of its doors (game/systems/knock.ts): snow thrown up by a
 * row of three, a small light set down, coals, feathers; and the bar of yellow that falls out of a door over the blue, with the shadow of
 * somebody's hand in it. What lies on the ground and falls from the sky is not in here.
 */
import { Ev, HitFlag } from '../../core/events.ts';
import { saturate } from '../../core/math.ts';
import { Model } from '../../game/components.ts';
import { DOOR } from '../../game/data/snowdead.ts';
import { doors } from '../../game/systems/knock.ts';
import { wicks } from '../../game/enemies/dark.ts';
import type { Game } from '../../game/game.ts';
import { ModelId, SkillId } from '../../game/ids.ts';
import type { Swing } from '../arcs.ts';
import { D } from '../decals.ts';
import type { Fx } from '../index.ts';
import type { Rgb } from '../palette.ts';
import { P, rnd, spread, type Spec } from '../particles.ts';
import { dust, ironSpark, tollSweep } from '../recipes.ts';

const SNOW: Rgb = [0.72, 0.86, 1.15], DOORLIGHT: Rgb = [1.55, 0.92, 0.33], LAMP: Rgb = [1.7, 1.05, 0.4], COAL: Rgb = [1.6, 0.5, 0.14];
/** It is thrown up, hangs a moment, and is on the ground again. */
const powder: Spec = { ...dust, color: SNOW, life: 1, size: 0.16, end: 0.6, cover: 0.3, drag: 2.6 };
const flake: Spec = { kind: P.Drop, color: SNOW, life: 0.7, size: 0.026, end: 0.018, gravity: 6, drag: 1.4, vary: 0.5, soft: 0.05 };
const feather: Spec = { kind: P.Drop, color: [0.95, 0.98, 1.05], life: 2.4, size: 0.05, end: 0.045, gravity: 0.9, drag: 2.6, wobble: 0.5, vary: 0.4, soft: 0.05 };
const warmth: Spec = { kind: P.Glow, color: [0.8, 0.5, 0.18], life: 1.1, size: 0.05, end: 0.02, gravity: -0.5, drag: 1.4, wobble: 0.2, vary: 0.4 };
const snuffed: Spec = { ...dust, color: [0.5, 0.56, 0.7], life: 1.5, size: 0.06, end: 0.3, cover: 0.35, gravity: -0.3 };
const sleeve: Swing = { ...tollSweep, color: SNOW, gain: 0.7, cover: 0.2 };

export class RoundFx {
  private readonly fx: Fx;
  constructor(fx: Fx) { this.fx = fx; }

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
  frame(g: Game) {
    const fx = this.fx;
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
