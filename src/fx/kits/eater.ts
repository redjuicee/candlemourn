/**
 * The Sin-Eater: soot, pewter and sour plum. What they carry is seen on them: one small dark mote for each sin, going round slowly,
 * with a breath of plum behind it. Nothing of theirs is orange, and nothing is wet.
 */
import type { Query, World } from '../../core/ecs.ts';
import { Corpse, Model, Motion, Status, Transform, Zone } from '../../game/components.ts';
import { HEAD, SINS, TABLE } from '../../game/data/eater.ts';
import type { Game } from '../../game/game.ts';
import { Bar, SkillId } from '../../game/ids.ts';
import { way } from '../../game/player/way.ts';
import { bowlOut, carriesFor, owesFor } from '../../game/player/kits/eater.ts';
import { sins } from '../../game/player/sins.ts';
import type { Swing } from '../arcs.ts';
import { D } from '../decals.ts';
import type { Fx } from '../index.ts';
import { DUST, type Rgb } from '../palette.ts';
import { Homing, P, rnd, spread, type Spec } from '../particles.ts';
import * as R from '../recipes.ts';
import type { KitFx } from './kit.ts';
import { frame2, impact2, strewn } from './eater2.ts';

const PLUM: Rgb = [1.15, 0.26, 0.95], DEEP: Rgb = [0.5, 0.1, 0.46], PEWTER: Rgb = [0.92, 0.98, 1.12], FAINT: Rgb = [0.42, 0.44, 0.52], SOOT: Rgb = [0.022, 0.016, 0.026], BREAD: Rgb = [0.42, 0.27, 0.13], CRUMB: Rgb = [0.6, 0.42, 0.2], LINEN: Rgb = [1.2, 1.16, 1.05], BLACK: Rgb = [0, 0, 0];

const tap1: Swing = { ...R.reap1, color: PEWTER, gain: 0.95, cover: 0.1, from: 1, to: -1, r0: 0.45, linger: 0.15 };
const tap2: Swing = { ...tap1, from: -1, to: 1, roll: -0.12 };
/** The one that eats: heavier, and plum all the way behind it. */
const helping: Swing = { ...tap1, color: PLUM, gain: 1.25, cover: 0.3, from: 1.5, to: -1.5, r0: 0.3, h0: 1.05, h1: 0.8, linger: 0.3, grow: 0.12 };
const wall: Swing = { ...R.dawnWall, color: DEEP, gain: 1, cover: 0.3, r0: 0.3, r1: 0.36, h1: 1.2, linger: 0.42, grow: 2.1 };
const lid: Swing = { ...wall, color: [0.42, 0.42, 0.55], gain: 1, h1: 0.8, linger: 0.6, grow: 0.12 };

/** What is eaten: it comes off the one and goes to the other. */
const eaten: Spec = { kind: P.Glow, color: [1.25, 0.3, 1.05], life: 0.6, size: 0.075, end: 0.035, gravity: -1.4, drag: 1.5, homing: Homing.Player, vary: 0.15 };
const crumb: Spec = { ...R.drop, color: BREAD, life: 0.6, size: 0.045, end: 0.03, gravity: 9 };
const soot: Spec = { ...R.soot, color: [0.02, 0.014, 0.024], life: 0.8, size: 0.24, end: 0.7, cover: 0.55, gravity: -0.3 };
const seep: Spec = { ...soot, life: 0.7, size: 0.1, end: 0.3, cover: 0.42, gravity: -0.6 };
const glint: Spec = { ...R.paleMote, color: PEWTER, life: 0.9, size: 0.034, gravity: -0.4 };
const sour: Spec = { ...R.paleMote, color: PLUM, life: 0.9, size: 0.045, gravity: -0.8 };
const pale: Spec = { ...R.paleFlare, color: [1.2, 1.1, 1.4] };
const inward: Spec = { ...eaten, color: [0.75, 0.62, 0.95], life: 0.5, size: 0.05, end: 0.03, gravity: 0 };
const flour: Spec = { ...R.dust, color: [0.55, 0.53, 0.5], life: 0.9, size: 0.3, end: 0.9, cover: 0.32 };

let world: World | null = null, bodies: Query;
const owed = new Float32Array(2);

export const eater: KitFx = {
  cast(fx, g, i, yaw, wait) {
    const b = g.events, e = b.a[i]!, x = b.x[i]!, z = b.z[i]!, y = e >= 0 ? Transform.y[e]! : 0, dx = Math.sin(yaw), dz = Math.cos(yaw), p = fx.parts;
    switch (b.c[i]) {
      case SkillId.Commons: { const s = b.b[i]!; fx.swing(g, s === 2 ? helping : s === 1 ? tap2 : tap1, e, x, y, z, yaw, b.v[i]!); break; }
      case SkillId.Crust: p.burst(crumb, 4, x + dx * 0.5, y + 1.2, z + dz * 0.5, 0.08, 1, 1, dx * 2, dz * 2); break;
      case SkillId.Second: fx.stamp(D.Shock, x, y, z, 1.2, 0, 1, 0.14, PEWTER, 0.9, 0, 0.35); break;
      case SkillId.LetLie: p.burst(seep, 4, x + dx * 0.4, y + 1, z + dz * 0.4, 0.12, 0.5, 0.2, dx * 2, dz * 2); break;
      case SkillId.OnMyHead: p.ring(glint, 9, x, y + 0.2, z, 1.4, -1.6, 0.5); break;
      case SkillId.Table: if (way[Bar.R]) { fx.stamp(D.Dark, x, y, z, 2.6, 0, 1, 0, BLACK, 0, 0.55, Math.max(0.25, wait) + 0.3); break; }
        // The cloth is shaken out: pale, along the whole of it, before the dark comes up.
        for (let k = 0; k < 7; k++) { const d = (k + 0.5) * (TABLE.length / 7); fx.stamp(D.Glow, x + dx * d, y, z + dz * d, 1.1, 0, 1, 0, LINEN, 0.32, 0, 0.6, wait * 0.3 + k * 0.045); }
        fx.stamp(D.Dark, x, y, z, 3.4, 0, 1, 0, BLACK, 0, 0.6, Math.max(0.25, wait) + 0.3);
        break;
      case SkillId.Leave: p.burst(R.dust, 4, x, y + 0.2, z, 0.2, 0.8, 0.2, -dx * 1.5, -dz * 1.5); p.burst(soot, 5, x, y + 0.8, z, 0.25, 0.5, 0.2, dx * 3, dz * 3); break;
      default:
    }
  },
  impact(fx, g, i) {
    const b = g.events, p = fx.parts, e = b.a[i]!, x = b.x[i]!, z = b.z[i]!, r = b.v[i]!, kind = b.b[i]!, y = e >= 0 && g.world.isAlive(e) ? Transform.y[e]! : 0, dx = b.dx[i]!, dz = b.dz[i]!;
    switch (b.c[i]) {
      case SkillId.Commons: if (kind === 2) { p.ring(R.dust, 7, x + dx * 1.2, y + 0.15, z + dz * 1.2, 0.4, 1.8, 0.2, 0.7); fx.stamp(D.Shock, x + dx * 1.2, y, z + dz * 1.2, 1.5, 0, 1, 0.18, DEEP, 1.3, 0.1, 0.34); } break;
      case SkillId.Burden:
        // 0: so many of them come to the bowl. 1: one of them lets go by itself.
        if (kind === 0) for (let k = 0; k < Math.min(3, r); k++) for (let s = 0; s < 4; s++) p.spawn(eaten, x + spread(0.12), y + 1.1, z + spread(0.12), spread(1.4), 1.3, spread(1.4), 1 - s * 0.18, k * 0.06 + s * 0.022);
        else p.burst(seep, 2, x, y + 1.7, z, 0.2, 0.3, 0.8);
        break;
      case SkillId.Crust: p.burst(crumb, kind === 0 ? 9 : 4, x, y + 1.2, z, 0.08, 2.2, 1.6); p.spawn(pale, x, y + 1.2, z, 0, 0, 0, kind === 0 ? 0.7 : 0.4); break;
      case SkillId.Second:
        if (kind === 0) { fx.stamp(D.Shock, x, y, z, r, 0, 1, 0.08, FAINT, 1, 0, 0.5); break; }
        fx.stamp(D.Shock, x, y, z, 2.6, 0, 1, 0.24, PLUM, 1.2, 0.12, 0.4); fx.stamp(D.Dark, x, y, z, 2.6, 0, 1, 0, BLACK, 0, 0.5, 0.4); p.burst(sour, 14, x, y + 1.1, z, 0.3, 1.4, 0.8); fx.lights.flash(x, y + 1.4, z, PLUM, 1.8, 5, 0.25);
        break;
      case SkillId.LetLie:
        if (kind === 0) { fx.stamp(D.Shock, x, y, z, r, 0, 1, 0.2, PEWTER, 0.9, 0.1, 0.45); p.ring(soot, 7, x, y + 0.15, z, 0.3, 1.3, 0.2, 0.8); p.burst(crumb, 5, x, y + 0.3, z, 0.15, 1, 1.4); }
        else if (kind === 1 || r > 0) { p.burst(seep, 5, x, y + 1.2, z, 0.2, 0.5, 0.3); p.spawn(pale, x, y + 1.3, z, 0, 0, 0, 0.5); }
        // From the one who is finished to the one who has it now.
        else for (let s = 0; s < 7; s++) { const k = s / 6; p.spawn(seep, x + dx * k, y + 1.1 + Math.sin(k * 3.14) * 0.5, z + dz * k, dx * 0.6, 0.1, dz * 0.6, 1, k * 0.12); }
        break;
      case SkillId.OnMyHead:
        if (kind === 0) { fx.arcs.play(lid, x, y, z, 0, 1.5); fx.stamp(D.Shock, x, y, z, 2.2, 0, 1, 0.2, PEWTER, 1.2, 0.05, 0.45); p.ring(R.dust, 8, x, y + 0.12, z, 1.1, 0.8, 0.1, 0.7); break; }
        // One more is kept.
        if (kind === 1) { fx.stamp(D.Shock, x, y, z, 1.6, 0, 1, 0.16, PEWTER, 1.4, 0, 0.26); p.burst(glint, 6, x, y + 1.6, z, 0.3, 1.6, 0.8); break; }
        fx.arcs.play(wall, x, y, z, 0, r); fx.stamp(D.Shock, x, y, z, r, 0, 1, 0.3, PLUM, 1.3, 0.16, r / HEAD.speed + 0.25); fx.stamp(D.Cracks, x, y, z, r * 0.6, 0, 1, 0, BLACK, 0, 0.7, 4);
        p.ring(R.dust, 16, x, y + 0.2, z, 0.6, r * 0.9, 0.5); p.ring(soot, 10, x, y + 0.5, z, 0.5, r * 0.8, 0.3); p.burst(sour, 16, x, y + 1, z, 0.4, 3, 1); fx.lights.flash(x, y + 1.6, z, PLUM, 1.6 + r * 0.25, r + 2, 0.32);
        break;
      case SkillId.Table: laid(fx, x, y, z, dx, dz, r, kind, b.w[i]!); break;
      case SkillId.Leave: if (kind === 0) { p.ring(R.dust, 6, x, y + 0.12, z, 0.3, 1.1, 0.2, 0.7); fx.stamp(D.Shock, x, y, z, 1.2, 0, 1, 0.12, FAINT, 1, 0, 0.35); } else { p.burst(soot, 5, x, y + 0.4, z, 0.25, 0.5, 0.3); p.burst(R.dust, 4, x, y + 0.2, z, 0.25, 0.9, 0.3); } break;
      default: impact2(fx, g, i);
    }
  },
  ended(fx, g, i) { const b = g.events; fx.parts.burst(crumb, 5, b.x[i]!, b.y[i]!, b.z[i]!, 0.06, 1.3, 1); },
  /** A heel of bread, turning over. */
  shot(fx, e, x, y, z, dx, dz) {
    const q = fx.parts, a = fx.time * 17 + e, s = Math.sin(a) * 0.05, small = 0.12;
    q.show(P.Drop, BREAD, 1.5, x, y, z, dx, s, dz, small, small * 0.8, e * 0.37, 0.05, 1); q.show(P.Drop, CRUMB, 1.5, x - dx * 0.07, y + 0.05 + s, z - dz * 0.07, dx, 0, dz, small * 0.6, small * 0.6, e * 0.71, 0.05, 1);
    if (rnd() < fx.dt * 30) q.spawn(crumb, x, y, z, spread(0.6), 0.3, spread(0.6), 0.7);
  },
  patch(fx, g, e) {
    const s0 = fx.spot, x = s0[0]!, y = s0[1]!, z = s0[2]!, age = s0[3]!, left = s0[4]!;
    const there = Math.min(1, age * 6, left * 2.5);
    if (Zone.skill[e] === SkillId.CrustWay) { strewn(fx, e, x, y, z, there); return; }
    fx.decals.push(D.Dark, x, y, z, 1.5, 0, 1, 0, BLACK, 0, 0.55 * there, 0.3);
    fx.decals.push(D.Life, x, y, z, 0.62, Math.SQRT1_2, Math.SQRT1_2, 0, PEWTER, 0.55 * there, 0.2 * there, Math.min(1, left / 5), 0, Math.min(1, left / 5));
    if (rnd() < fx.dt * 9) fx.parts.spawn(seep, x + spread(0.25), y + 0.3, z + spread(0.25), 0, 0.3, 0); void g; void e;
  },
  frame(fx, g, alpha) { bowl(fx, g); carried(fx, g); marks(fx, g, alpha); frame2(fx, g, alpha); },
  /** The chair, broken. */
  fell(fx, g, i) { const b = g.events, x = b.x[i]!, z = b.z[i]!; fx.solids.chips(DUST, 0, 7, x, 0.4, z, 0, 0, 0, 1.8, 2.6, 0.08); fx.parts.burst(R.dust, 5, x, 0.3, z, 0.3, 1, 0.3); },
};

/** The table: laid with a thump, and cleared in one go. `carried`: how many sins went with it. */
function laid(fx: Fx, x: number, y: number, z: number, dx: number, dz: number, len: number, kind: number, carried: number) {
  const p = fx.parts, n = Math.max(3, Math.round(len / 1.3)), step = len / n;
  for (let k = 0; k < n; k++) {
    const d = (k + 0.5) * step, cx = x + dx * d, cz = z + dz * d, late = kind === 0 ? k * 0.025 : 0;
    if (kind === 0) {
      fx.stamp(D.Dark, cx, y, cz, 1.7, 0, 1, 0, BLACK, 0, 0.45, TABLE.sits + 0.3, late); fx.stamp(D.Glow, cx, y, cz, 1.2, 0, 1, 0, LINEN, 0.4, 0, 0.7, late);
      for (let s = -1; s <= 1; s += 2) p.spawn(flour, cx + dz * s * 0.7, y + 0.2, cz - dx * s * 0.7, dz * s * 1.4, 0.3, -dx * s * 1.4, 1, late);
      continue;
    }
    const much = 1 + carried * 0.06;
    fx.stamp(D.Shock, cx, y, cz, 2.1 * Math.sqrt(much), 0, 1, 0.28, k & 1 ? PLUM : PEWTER, 1.2, 0.12, 0.5); if (k & 1) p.spawn(pale, cx, y + 1.05, cz, 0, 0, 0, 0.62 * much); // one bay in two, or the cloth goes white
    p.burst(sour, 5 * much, cx, y + 1, cz, 0.5, 2.4, 1.4); p.burst(soot, 3, cx, y + 0.8, cz, 0.4, 1.4, 0.5); p.burst(crumb, 3, cx, y + 1, cz, 0.4, 2, 2);
    for (let s = 0; s < 4; s++) p.spawn(eaten, cx + spread(0.6), y + 1.1, cz + spread(0.6), spread(1.6), 1.6, spread(1.6), 1, s * 0.03);
  }
  const mx = x + dx * len * 0.5, mz = z + dz * len * 0.5;
  if (kind === 0) fx.lights.flash(mx, y + 2, mz, LINEN, 1.6, 8, 0.5);
  else { fx.stamp(D.Cracks, mx, y, mz, 2.6, 0, 1, 0, BLACK, 0, 0.6, 4); fx.lights.flash(mx, y + 2.4, mz, PLUM, 1.7, 11, 0.45); }
}

/** While the bowl is held out everything about leans towards it. */
function bowl(fx: Fx, g: Game) {
  const out = bowlOut(g);
  if (out < 0) { owed[0] = 0; return; }
  owed[0] = Math.min(8, owed[0]! + fx.dt * 90 * fx.parts.share);
  while (owed[0]! >= 1) { owed[0] = owed[0]! - 1; const a = rnd() * 6.2832, r = 2 + rnd() * 4.2; fx.parts.spawn(inward, fx.px + Math.cos(a) * r, fx.py + 0.3 + rnd() * 1.2, fx.pz + Math.sin(a) * r, -Math.cos(a) * r * 1.5, 0.3, -Math.sin(a) * r * 1.5); }
  fx.decals.push(D.Shock, fx.px, fx.py, fx.pz, 6.5 * (1 - out) + 0.8, 0, 1, 0.12, DEEP, 1.1, 0.05, 0.6);
}

/** One small dark thing for each sin, going round: slower and lower the more there are. */
function carried(fx: Fx, g: Game) {
  const n = sins.count, p = fx.parts, new_ = Math.max(0, 1 - (g.time - sins.ateAt) * 4), heavy = n >= SINS.heavy;
  for (let k = 0; k < n; k++) {
    const a = fx.time * (k & 1 ? 0.9 : -0.75) + k * 2.399, r = 0.62 + (k % 3) * 0.11, h = 0.7 + ((k * 0.618) % 1) * 0.95 + Math.sin(fx.time * 1.7 + k) * 0.06, x = fx.px + Math.cos(a) * r, z = fx.pz + Math.sin(a) * r, s = 0.058 + (k === n - 1 ? new_ * 0.05 : 0);
    const q = p.q; q[0] = x; q[1] = fx.py + h; q[2] = z; q[3] = q[5] = 0; q[4] = 1;
    q[6] = q[7] = s * 2.1; if (heavy) q[8] = 1.25; else q[8] = 0.8; q[9] = k * 0.3; q[10] = 0.12; q[11] = 0; p.put(P.Glow, DEEP);
    q[6] = q[7] = s; q[8] = 1; q[9] = k * 0.37; q[10] = 0.05; q[11] = 1; p.put(P.Drop, SOOT);
  }
  if (heavy) { fx.decals.push(D.Dark, fx.px, fx.py, fx.pz, 1.5 + 0.1 * Math.sin(fx.time * 2), 0, 1, 0, BLACK, 0, 0.42, 0.3); if (rnd() < fx.dt * 6) p.spawn(seep, fx.px + spread(0.3), fx.py + 0.4 + rnd(), fx.pz + spread(0.3), 0, 0.3, 0); }
  if (sins.headUntil <= 0) return;
  // On My Head: a pewter lid over them, brighter for every blow it has kept, and an arc that runs out with the time.
  const left = Math.max(0, Math.min(1, (sins.headUntil - g.time) / HEAD.life)), much = 0.8 + Math.min(1, sins.blows * 0.12);
  fx.decals.push(D.Hearth, fx.px, fx.py, fx.pz, 1.7, 0, 1, 0, PEWTER, much, 0.16, 0, 3);
  fx.over.push(D.Life, fx.px, fx.py, fx.pz, 1.15, Math.SQRT1_2, Math.SQRT1_2, 0, sins.blows > 4 ? PLUM : PEWTER, much, 0.4, left, 0, left);
}

/** Whoever owes has a crumb over them; whoever carries the loaf is bent under something dark. */
function marks(fx: Fx, g: Game, alpha: number) {
  if (world !== g.world) { world = g.world; bodies = g.world.query(Model, Transform, Status); } // alloc-ok: once for each world
  const q = fx.parts.q, f = fx.decals.q;
  for (let i = 0; i < bodies.count; i++) {
    const e = bodies.ids[i]!, owes = owesFor(g, e), has = carriesFor(g, e);
    if ((owes <= 0 && has <= 0) || g.world.has(e, Corpse) || Model.hidden[e]) continue;
    const x = Transform.px[e]! + (Transform.x[e]! - Transform.px[e]!) * alpha, y = Transform.y[e]!, z = Transform.pz[e]! + (Transform.z[e]! - Transform.pz[e]!) * alpha, r = Motion.radius[e]!, top = y + (r > 0.8 ? 2.9 : 2) * Model.scale[e]!;
    if (owes > 0) { const s = 0.05 * Math.min(1, owes); for (let k = 0; k < 2; k++) { const a = fx.time * 2 + e + k * 3.14; q[0] = x + Math.cos(a) * 0.13; q[1] = top; q[2] = z + Math.sin(a) * 0.13; q[3] = q[5] = 0; q[4] = 1; q[6] = q[7] = s; q[8] = 0.75; q[9] = e * 0.1 + k; q[10] = 0.1; q[11] = 0; fx.parts.put(P.Glow, LINEN); } }
    if (has > 0) {
      q[0] = x; q[1] = y + (top - y) * 0.72; q[2] = z; q[3] = q[5] = 0; q[4] = 1; q[6] = 0.16; q[7] = 0.13; q[8] = 1; q[9] = e * 0.3; q[10] = 0.05; q[11] = 1; fx.parts.put(P.Drop, SOOT);
      // Quieter in a crowd, so that the pale one in the middle stays hers.
      f[0] = x; f[1] = y; f[2] = z; f[3] = r + 0.24; f[4] = f[5] = Math.SQRT1_2; f[6] = 0; f[7] = 1.3 - 0.55 * fx.press; f[8] = 0.35; f[9] = f[11] = has; f[10] = 0; fx.decals.lay(D.Life, DEEP);
      if (rnd() < fx.dt * 5) fx.parts.spawn(seep, x + spread(0.2), y + 1.2, z + spread(0.2), 0, -0.2, 0);
    }
  }
}
