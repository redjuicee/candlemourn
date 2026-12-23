/** What the Sin-Eater's other ways look like (player/kits/eater2.ts says what the events mean): the green of old copper where the first ways are plum. */
import type { Query, World } from '../../core/ecs.ts';
import { saturate } from '../../core/math.ts';
import { LightFlag } from '../../engine/lights.ts';
import { Corpse, Model, Motion, Transform } from '../../game/components.ts';
import { SMALL, THEIRS } from '../../game/data/eater.ts';
import type { Game } from '../../game/game.ts';
import { SkillId } from '../../game/ids.ts';
import { lit, small, swelling, theirs } from '../../game/player/kits/eater2.ts';
import { A, type Swing } from '../arcs.ts';
import { D } from '../decals.ts';
import type { Fx } from '../index.ts';
import type { Rgb } from '../palette.ts';
import { Homing, P, rnd, spread, type Spec } from '../particles.ts';
import * as R from '../recipes.ts';
import { S } from '../solids.ts';

const COPPER: Rgb = [0.4, 1.5, 1.15], PALE: Rgb = [0.95, 1.5, 1.35], LINEN: Rgb = [1.15, 1.16, 1.08], BLACK: Rgb = [0, 0, 0], CLOTH: Rgb = [0.5, 0.49, 0.45], WOOD: Rgb = [0.13, 0.085, 0.055], PEWTER: Rgb = [0.34, 0.36, 0.4], BREAD: Rgb = [0.42, 0.27, 0.13], CRUMB: Rgb = [0.72, 0.5, 0.24], SOOT: Rgb = [0.018, 0.026, 0.026];

const crumb: Spec = { ...R.drop, color: BREAD, life: 0.6, size: 0.045, end: 0.03, gravity: 9 };
const dregs: Spec = { ...R.drop, color: [0.04, 0.17, 0.14], life: 0.65, size: 0.07, end: 0.04, gravity: 10 };
const seep: Spec = { ...R.soot, color: [0.012, 0.026, 0.024], life: 0.7, size: 0.12, end: 0.36, cover: 0.5, gravity: -0.6 };
const cloud: Spec = { ...seep, life: 0.9, size: 0.3, end: 1, cover: 0.55, gravity: -0.3 };
const glint: Spec = { ...R.paleMote, color: COPPER, life: 0.8, size: 0.042, gravity: -0.6 };
const flare: Spec = { ...R.paleFlare, color: [0.9, 1.6, 1.4] };
const soul: Spec = { kind: P.Glow, color: [0.45, 1.5, 1.2], life: 0.6, size: 0.075, end: 0.035, gravity: -1.4, drag: 1.5, homing: Homing.Player, vary: 0.15 };
const weight: Spec = { kind: P.Beam, color: [0.2, 0.75, 0.6], life: 0.32, size: 0.4, end: 2.6, vary: 0 };
/** What was in the bowl, going out in a sheet. */
const sheet: Swing = { kind: A.Water, color: [0.1, 0.42, 0.34], gain: 1, cover: 0.9, from: 0, to: 7, r0: 0.3, h0: 0.12, r1: 0.42, h1: 0.95, sweep: 0.01, linger: 0.42, tail: 50, grow: 2.2 };
const wall: Swing = { ...R.dawnWall, color: [0.12, 0.46, 0.38], gain: 1, cover: 0.3, r0: 0.3, r1: 0.36, h1: 1.3, linger: 0.42, grow: 2.1 };

export function impact2(fx: Fx, g: Game, i: number) {
  const b = g.events, p = fx.parts, e = b.a[i]!, x = b.x[i]!, z = b.z[i]!, r = b.v[i]!, what = b.b[i]!, dx = b.dx[i]!, dz = b.dz[i]!, y = e >= 0 && g.world.isAlive(e) ? Transform.y[e]! : 0, n = b.w[i]!;
  switch (b.c[i]) {
    case SkillId.CrustWay:
      if (what === 1) { p.burst(crumb, 5, x, y + 0.5, z, 0.2, 0.8, 1.4); p.spawn(flare, x, y + 1, z, 0, 0, 0, 0.5); }
      else { p.ring(crumb, 22, x, y + 0.2, z, 0.2, r * 1.6, 2.4, 1.1); p.burst(crumb, 12, x, y + 0.3, z, 0.2, 1.6, 3); p.ring(R.dust, 7, x, y + 0.1, z, 0.3, r * 0.7, 0.2, 0.8); fx.stamp(D.Shock, x, y, z, r, 0, 1, 0.14, LINEN, 0.6, 0.04, 0.4); }
      break;
    case SkillId.SecondWay: {
      const k = 1 + n * 0.05;
      fx.arcs.play(sheet, x, y, z, 0, r * 0.72); if (n > 3) fx.arcs.play(wall, x, y, z, 0, r * 0.9, 0.05);
      fx.stamp(D.Shock, x, y, z, r * 1.1, 0, 1, 0.26, COPPER, 0.9 * k, 0.14, 0.45); fx.stamp(D.Dark, x, y, z, r * 0.95, 0, 1, 0, BLACK, 0, 0.55, 1.8);
      p.ring(dregs, 26 * k, x, y + 0.9, z, 0.4, r * 1.7, 2.6, 1.2); p.burst(dregs, 14 * k, x, y + 1.1, z, 0.3, 2.4, 3); p.ring(cloud, 8, x, y + 0.3, z, 0.5, r * 0.8, 0.2); p.burst(glint, 10 * k, x, y + 1, z, 0.4, 2.6, 1); fx.lights.flash(x, y + 1.5, z, COPPER, 1.5 * k, r + 1.5, 0.3);
      break;
    }
    case SkillId.LetLieWay:
      if (what === 1) {
        fx.arcs.play(wall, x, y, z, 0, r); fx.stamp(D.Shock, x, y, z, r * 1.05, 0, 1, 0.3, COPPER, 1.3, 0.16, 0.5); fx.stamp(D.Cracks, x, y, z, r * 0.55, 0, 1, 0, BLACK, 0, 0.7, 4);
        p.ring(cloud, 14, x, y + 0.5, z, 0.4, r * 1.1, 0.4); p.ring(R.dust, 12, x, y + 0.15, z, 0.5, r * 1.1, 0.4); p.burst(dregs, 16 + n * 2, x, y + 1, z, 0.3, 3.4, 3); p.burst(glint, 14 + n, x, y + 1, z, 0.3, 3.4, 1.4); p.spawn(flare, x, y + 1.1, z, 0, 0, 0, 1.8 + n * 0.1); fx.lights.flash(x, y + 1.5, z, COPPER, 2.2 + n * 0.15, r + 2, 0.3);
      } else {
        // Down it goes: a string of dark from hand to mouth.
        for (let s = 0; s < 8; s++) { const k = s / 7; p.spawn(seep, x - dx * (1 - k), y + 1.2 + Math.sin(k * 3.14) * 0.5, z - dz * (1 - k), dx * 0.5, 0.1, dz * 0.5, 1.1, k * 0.1); }
        p.burst(glint, 7, x, y + 1.3, z, 0.15, 1.4, 0.5); p.spawn(flare, x, y + 1.4, z, 0, 0, 0, 0.6);
      }
      break;
    case SkillId.OnMyHeadWay:
      if (what === 0) { fx.stamp(D.Shock, x, y, z, r, 0, 1, 0.1, COPPER, 1, 0.04, 0.55); p.burst(glint, 16, x, y + 1.7, z, 0.3, 1.6, 0.8); fx.lights.flash(x, y + 1.8, z, PALE, 2.4, r, 0.4); }
      else if (what === 1) {
        // It goes along the light and comes down on him.
        for (let s = 0; s < 7; s++) { const k = s / 6; p.spawn(glint, x - dx * (1 - k), y + 1.3 + Math.sin(k * 3.14) * 0.9, z - dz * (1 - k), dx * 0.8, 0, dz * 0.8, 1.2, k * 0.05); }
        p.spawn(weight, x, y, z); p.burst(cloud, 2, x, y + 1.9, z, 0.2, 0.4, -0.6); p.spawn(flare, x, y + 1.8, z, 0, 0, 0, 0.9); fx.stamp(D.Shock, x, y, z, 1.1, 0, 1, 0.24, COPPER, 0.9, 0.06, 0.28);
      } else p.burst(seep, 6, x, y + 1.6, z, 0.3, 0.6, 0.4);
      break;
    case SkillId.TableWay:
      if (what === 0) { fx.stamp(D.Shock, x, y, z, r, 0, 1, 0.12, COPPER, 1, 0.05, 0.6); p.ring(R.dust, 12, x, y + 0.12, z, 0.7, 2, 0.3); p.burst(glint, 14, x, y + 1, z, 0.5, 1.2, 0.8); fx.lights.flash(x, y + 1.8, z, LINEN, 1.6, 5, 0.5); }
      else if (what === 1) { for (let s = 0; s < 7; s++) { const k = s / 6; p.spawn(seep, x + dx * k, y + 1 + Math.sin(k * 3.14) * 0.6, z + dz * k, dx * 0.6, 0.1, dz * 0.6, 1.1, k * 0.14); } for (let s = 0; s < 5; s++) p.spawn(soul, small.x + spread(0.3), small.y + 1.1, small.z + spread(0.3), spread(1.4), 1.6, spread(1.4), 1, 0.14 + s * 0.025); }
      else if (what === 3) { fx.stamp(D.Shock, x, small.y, z, r, 0, 1, 0.22, COPPER, 1.1, 0.1, 0.42); p.burst(glint, 14, x, small.y + 0.95, z, 0.4, 3, 1.2); p.burst(crumb, 6, x, small.y + 0.95, z, 0.4, 1.8, 2); fx.lights.flash(x, small.y + 1.6, z, COPPER, 1.6, 6, 0.24); }
      else { p.burst(cloud, 7, x, small.y + 0.6, z, 0.4, 0.6, 0.3); p.burst(crumb, 8, x, small.y + 0.8, z, 0.4, 1.4, 1.6); }
      break;
  }
}

/** Broken bread, lying about. It lies where it fell for as long as it lies there. */
export function strewn(fx: Fx, e: number, x: number, y: number, z: number, there: number) {
  const p = fx.parts, r = 2.1;
  for (let i = 0; i < 26; i++) { const a = i * 2.39996 + e, d = Math.sqrt((i + 0.6) / 26) * r, s = (0.045 + 0.05 * ((i * 0.618) % 1)) * there; p.show(P.Drop, i % 3 ? BREAD : CRUMB, 1.7, x + Math.cos(a) * d, y + 0.04, z + Math.sin(a) * d, 0, 1, 0, s, s * 0.8, (i * 0.37) % 1, 0.04, 1); }
  fx.decals.push(D.Glow, x, y, z, r * 1.05, 0, 1, 0, CRUMB, 0.1 * there, 0, 0, 0.3); fx.decals.push(D.Vigil, x, y, z, r, 0, 1, 0, LINEN, 0.16 * there, 0, 0.6 * there, 0.5);
}

let world: World | null = null, bodies: Query;
export function frame2(fx: Fx, g: Game, alpha: number) {
  const p = fx.parts;
  if (world !== g.world) { world = g.world; bodies = g.world.query(Model, Transform, Motion); } // alloc-ok: once for each world
  for (let i = 0; i < bodies.count; i++) {
    const e = bodies.ids[i]!, t = swelling(g, e);
    if (t < 0 || g.world.has(e, Corpse)) continue;
    // It grows in him, and beats faster and faster.
    const x = Transform.px[e]! + (Transform.x[e]! - Transform.px[e]!) * alpha, z = Transform.pz[e]! + (Transform.z[e]! - Transform.pz[e]!) * alpha, y = Transform.y[e]!, tall = (Motion.radius[e]! > 0.8 ? 2.6 : 1.7) * Model.scale[e]!, beat = Math.max(0, Math.sin(fx.time * (6 + 22 * t * t))), s = 0.16 + 0.3 * t + 0.07 * beat;
    p.show(P.Drop, SOOT, 1, x, y + tall * 0.55, z, 0, 1, 0, s, s * 0.95, 0.3, 0.05, 1); p.show(P.Glow, COPPER, 0.35 + 0.9 * t * beat, x, y + tall * 0.55, z, 0, 1, 0, s * 2.4, s * 2.4, 0.4, 0.2);
    fx.decals.push(D.Life, x, y, z, Motion.radius[e]! + 0.3, Math.SQRT1_2, Math.SQRT1_2, 0, COPPER, 1.1 + beat, 0.35, t, 0, t);
    if (rnd() < fx.dt * 14) p.spawn(seep, x + spread(0.25), y + tall * 0.7, z + spread(0.25), 0, 0.5, 0);
    fx.lights.hold(4201 + (e & 7), x, y + 1.2, z, COPPER, 0.4 + 0.9 * t * beat, 2.6, LightFlag.NoShadow);
  }
  if (theirs.until > g.time) {
    const left = saturate((theirs.until - g.time) / THEIRS.life), on = saturate((g.time - theirs.from) * 4), r = lit(g);
    fx.decals.push(D.Vigil, fx.px, fx.py, fx.pz, r, 0, 1, 0, COPPER, 0.4 * on, 0.03, 0.75 * on, 0.4); fx.decals.push(D.Hearth, fx.px, fx.py, fx.pz, 1.5, 0, 1, 0, COPPER, 0.9 * on, 0.12, 0, 3);
    fx.over.push(D.Life, fx.px, fx.py, fx.pz, 1.1, Math.SQRT1_2, Math.SQRT1_2, 0, PALE, 0.9, 0.4, left, 0, left);
    p.show(P.Flare, PALE, 0.5 + 0.2 * Math.sin(fx.time * 8), fx.px, fx.py + 2.05, fx.pz, 0, 1, 0, 0.8, 0.8, 0.3, 0.3); p.show(P.Glow, COPPER, 0.35, fx.px, fx.py + 2.05, fx.pz, 0, 1, 0, 0.7, 0.7, 0.4, 0.4);
    fx.lights.hold(4210, fx.px, fx.py + 2.2, fx.pz, PALE, 1.1 * on, r, LightFlag.NoShadow);
  }
  if (small.until > g.time) table(fx, g);
}

/** Round, a cloth to the floor, four stools, a loaf and a light. Nobody sits at it. */
function table(fx: Fx, g: Game) {
  const s = fx.solids, p = fx.parts, x = small.x, z = small.z, up = saturate((g.time - small.from) * 5), end = saturate((small.until - g.time) * 3), k = Math.min(up, end), y = small.y - (1 - end) * 0.5, r = 0.58 * (0.5 + 0.5 * k), left = saturate((small.until - g.time) / SMALL.life);
  s.show(S.Candle, CLOTH, 0.85, 0, x, y + 0.38 * k, z, r * 0.92, 0.38 * k, r * 0.92, 0, 1, 0, 0.3, 0.2); s.show(S.Plate, CLOTH, 1.05, 0.02, x, y + 0.78 * k, z, r * 1.12, r * 1.12, 0.03, 1, 0, 0, -Math.PI / 2, 0.4);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.5708 + 0.6, c = Math.cos(a), q = Math.sin(a);
    s.show(S.Candle, WOOD, 1, 0, x + c * 1.18, y + 0.22 * k, z + q * 1.18, 0.2, 0.22 * k, 0.2, 0, 1, 0, a, i * 0.2);
    s.show(S.Plate, PEWTER, 1.2, 0, x + c * 0.4 * k, y + 0.815 * k, z + q * 0.4 * k, 0.14, 0.14, 0.014, 1, 0, 0, -Math.PI / 2, i * 0.2);
  }
  s.show(S.Glob, BREAD, 1.1, 0, x + 0.08, y + 0.87 * k, z - 0.06, 0.15, 0.09, 0.11, 0, 1, 0, 0.7, 0.5);
  s.show(S.Candle, LINEN, 0.5, 0.25, x - 0.16, y + 0.9 * k, z + 0.1, 0.035, 0.1, 0.035, 0, 1, 0, 0, 0.7);
  p.show(P.Glow, PALE, 0.55 * k, x - 0.16, y + 1.05 * k, z + 0.1, 0, 1, 0, 0.3, 0.3, 0.3, 0.2); p.show(P.Flare, PALE, 0.6 * k, x - 0.16, y + 1.05 * k, z + 0.1, 0, 1, 0, 0.22, 0.22, 0.6, 0.1);
  fx.decals.push(D.Vigil, x, small.y, z, SMALL.radius, 0, 1, 0, COPPER, 0.42 * k, 0.06, 0.75 * k, 0.3); fx.decals.push(D.Life, x, small.y, z, 1.6, Math.SQRT1_2, Math.SQRT1_2, 0, COPPER, 0.8 * k, 0.2 * k, left, 0, left);
  if (rnd() < fx.dt * 12) { const a = rnd() * 6.2832, d = SMALL.radius * (0.5 + 0.5 * rnd()); p.spawn(glint, x + Math.cos(a) * d, small.y + 0.1, z + Math.sin(a) * d, -Math.cos(a) * d * 0.8, 0.3, -Math.sin(a) * d * 0.8); }
  fx.lights.hold(4211, x, y + 1.6, z, PALE, 1.1 * k, SMALL.radius + 1);
}
