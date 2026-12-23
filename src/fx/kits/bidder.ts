import { Corpse, Fighter, Health, Model, Motion, Transform } from '../../game/components.ts';
import { HORSE, KNOCK, RANKS, VILLAGE } from '../../game/data/bidder.ts';
import type { Game } from '../../game/game.ts';
import { Bar, SkillId } from '../../game/ids.ts';
import { company, guestAt, GUESTS, isVillage, namedOne } from '../../game/player/kits/guests.ts';
import { horse } from '../../game/player/kits/bidder.ts';
import type { Swing } from '../arcs.ts';
import { D } from '../decals.ts';
import type { Fx } from '../index.ts';
import { DUST, type Rgb } from '../palette.ts';
import { P, type Spec } from '../particles.ts';
import * as R from '../recipes.ts';
import { S } from '../solids.ts';
import type { KitFx } from './kit.ts';
import { frame2, impact2 } from './bidder2.ts';
import { way } from '../../game/player/way.ts';

/** Bone and frost. Nothing of hers is warm. */
const BONE: Rgb = [1.35, 1.3, 1.12], COLD: Rgb = [0.92, 1.15, 1.45], FAINT: Rgb = [0.5, 0.62, 0.8], STAFF: Rgb = [0.16, 0.09, 0.05], CRAPE: Rgb = [0.03, 0.032, 0.04], BLACK: Rgb = [0, 0, 0];
const rnd = Math.random, spread = (n: number) => (rnd() * 2 - 1) * n;

const knock1: Swing = { ...R.reap1, color: BONE, gain: 1.05, cover: 0.06, from: 0.85, to: -0.85, r0: 0.45, linger: 0.15 };
const knock2: Swing = { ...knock1, from: -0.85, to: 0.85, roll: -0.12 };
const shove: Swing = { ...knock1, gain: 1.35, from: 1.2, to: -1.2, r0: 0.3, h0: 1.05, h1: 0.95, linger: 0.24, grow: 0.12 };
/** The crape on the staff, a little behind the wood. */
const ribbon: Swing = { ...R.reap1, color: CRAPE, gain: 0.4, cover: 0.55, r0: 0.72, h0: 1.35, r1: 0.95, h1: 1.05, linger: 0.34, tail: 0.7 };
/** The air going up with them: a low cold wall that runs outwards. */
const wall: Swing = { ...R.dawnWall, color: [0.34, 0.44, 0.6], gain: 0.9, cover: 0.12, r0: 0.3, r1: 0.36, h1: 1.05, linger: 0.42, grow: 2.1 };
/** The circle closing round her: the same cold wall, but it stands where it is. */
const shut: Swing = { ...wall, color: [0.5, 0.64, 0.88], gain: 1.1, h1: 0.7, linger: 0.7, grow: 0.12 };
const frost: Spec = { ...R.paleMote, color: COLD, life: 1, size: 0.035, gravity: -0.4 };
const chill: Spec = { ...R.wisp, color: [0.32, 0.35, 0.4], life: 1.4, size: 0.12, end: 0.5, cover: 0.32 };
const dark: Spec = { ...R.soot, color: [0.006, 0.012, 0.03], life: 0.7, size: 0.3, end: 0.75, cover: 0.55, gravity: -0.3 };
const beam: Spec = { kind: P.Beam, color: [0.34, 0.42, 0.55], life: 0.7, size: 0.42, end: 3.4, vary: 0 };
const pale: Spec = { ...R.paleFlare, color: [1.3, 1.45, 1.7] };
const hoof: Spec = { ...R.dust, life: 0.9, size: 0.34, end: 1.1, cover: 0.36 };

/** Somebody steps out of the dark, or back into it. */
function step(fx: Fx, x: number, y: number, z: number, much: number) {
  fx.stamp(D.Dark, x, y, z, 1.3, 0, 1, 0, BLACK, 0, 0.7, 0.55);
  fx.parts.burst(dark, 7 * much, x, y + 0.9, z, 0.3, 0.5, 0.3); fx.parts.burst(chill, 4 * much, x, y + 0.3, z, 0.3, 0.4, 0.3); fx.parts.burst(frost, 5 * much, x, y + 1.1, z, 0.35, 0.4, 0.5);
}
const STEPS = 10, owed = new Float64Array(2);

export const bidder: KitFx = {
  /** The staff, turning over on its way there and back (Cyrus Holt's Skittle Glove). */
  shot(fx, e, x, y, z, dx, dz) {
    const turn = fx.time * 15 + e, c = Math.cos(turn), s = Math.sin(turn);
    fx.solids.show(S.Plank, STAFF, 1, 0, x, y, z, 1.7, 0.075, 0.075, 0, 1, 0, turn, 0.4);
    for (let k = -1; k <= 1; k += 2) fx.parts.show(P.Glow, COLD, 0.35, x + c * 0.8 * k, y, z - s * 0.8 * k, 0, 1, 0, 0.3, 0.3, 0.2, 0.3);
    if (rnd() < fx.dt * 40) fx.parts.spawn(frost, x, y, z, -dx * 1.5 + spread(0.5), 0.2, -dz * 1.5 + spread(0.5), 0.7);
  },
  cast(fx, g, i, yaw, wait) {
    const b = g.events, e = b.a[i]!, x = b.x[i]!, z = b.z[i]!, y = e >= 0 ? Transform.y[e]! : 0, dx = Math.sin(yaw), dz = Math.cos(yaw), p = fx.parts;
    switch (b.c[i]) {
      case SkillId.Knock: { const s = b.b[i]!, r = b.v[i]!; fx.swing(g, s === 2 ? shove : s === 1 ? knock2 : knock1, e, x, y, z, yaw, r); fx.swing(g, ribbon, e, x, y, z, yaw + (s === 1 ? 0.3 : -0.3), r * 0.9); break; }
      // Three knocks: three rings where the staff comes down.
      case SkillId.Ask: for (let k = 0; k < 3; k++) fx.stamp(D.Shock, x + dx * 0.55, y, z + dz * 0.55, 0.8 + k * 0.35, 0, 1, 0.12, COLD, 1.2, 0, 0.45, wait * (0.2 + k * 0.4)); break;
      case SkillId.Lift: p.burst(frost, 6, x + dx * 0.4, y + 1.7, z + dz * 0.4, 0.15, 0.7, 0.4, dx * 3, dz * 3); break;
      case SkillId.CloseRanks: p.ring(chill, 9, x, y + 0.2, z, 1.6, -1.4, 0.1); break;
      case SkillId.BlackHorse: if (way[Bar.E]) { p.burst(dark, 10, x, y + 0.8, z, 0.5, 0.7, 0.3, dx, dz, 1.2); break; } else {
        const bx = x - dx * 2.6, bz = z - dz * 2.6;
        fx.stamp(D.Dark, bx, y, bz, 2.4, 0, 1, 0, BLACK, 0, 0.85, 0.9); p.burst(dark, 16, bx, y + 1, bz, 0.7, 0.7, 0.3, dx * 1.5, dz * 1.5, 1.4); p.burst(chill, 6, bx, y + 1.6, bz, 0.4, 0.5, 0.3, dx * 2, dz * 2);
        p.spawn(beam, bx, y, bz); fx.stamp(D.Shock, bx, y, bz, 2.4, 0, 1, 0.16, COLD, 1.3, 0, 0.5, wait * 0.6);
        // It is heard before it is seen: hooves on the stone, left and right, running on ahead down the whole line.
        for (let k = 0; k < STEPS; k++) { const d = (k + 0.5) * (HORSE.length / STEPS), s = k % 2 ? 0.42 : -0.42; fx.stamp(D.Shock, x + dx * d + dz * s, y, z + dz * d - dx * s, 0.6, 0, 1, 0.2, COLD, 1.4, 0.05, 0.55, wait * 0.25 + k * 0.07); }
        break;
      }
      case SkillId.WholeVillage:
        fx.stamp(D.Dark, x, y, z, VILLAGE.ring * 1.9, 0, 1, 0, BLACK, 0, 0.75, Math.max(0.3, wait) + 0.8);
        for (let k = 0; k < 3; k++) fx.stamp(D.Shock, x, y, z, 1.4 + k * 1.3, 0, 1, 0.1, COLD, 0.9, 0, 0.5, wait * (0.15 + k * 0.4));
        for (let k = 0; k < 16 * p.share; k++) { const a = rnd() * 6.2832, r = 2 + rnd() * 2.4; p.spawn(dark, x + Math.cos(a) * r, y + 0.4 + rnd(), z + Math.sin(a) * r, 0, 0.2, 0, 1.2, rnd() * wait); }
        break;
      case SkillId.ExcuseMe: p.burst(R.dust, 4, x, y + 0.2, z, 0.2, 0.8, 0.2, -dx * 1.5, -dz * 1.5); p.burst(dark, 6, x, y + 0.9, z, 0.25, 0.5, 0.2, dx * 3, dz * 3); p.burst(frost, 6, x, y + 1.1, z, 0.25, 0.6, 0.3, dx * 5, dz * 5); break;
      default:
    }
  },
  impact(fx, g, i) {
    const b = g.events, p = fx.parts, e = b.a[i]!, x = b.x[i]!, z = b.z[i]!, r = b.v[i]!, y = e >= 0 && g.world.isAlive(e) ? Transform.y[e]! : 0, dx = b.dx[i]!, dz = b.dz[i]!;
    switch (b.c[i]) {
      case SkillId.Knock: if (b.b[i] === 2) { p.ring(R.dust, 7, x + dx * 1.2, y + 0.15, z + dz * 1.2, 0.4, 1.8, 0.2, 0.7); fx.stamp(D.Shock, x + dx * 1.3, y, z + dz * 1.3, 1.5, 0, 1, 0.16, FAINT, 0.8, 0, 0.32); } break;
      // r 1: somebody new; 0: one who comes another way, or is well again.
      case SkillId.Ask: step(fx, x, y, z, r > 0 ? 1 : 0.6); if (r > 0) { p.spawn(beam, x, y, z); fx.stamp(D.Shock, x, y, z, 1.1, 0, 1, 0.12, COLD, 0.8, 0, 0.5); fx.lights.flash(x, y + 1.4, z, COLD, 0.9, 3.4, 0.4); } break;
      case SkillId.Guest:
        step(fx, x, y, z, 0.8);
        if (r > 0) { fx.stamp(D.Shock, x, y, z, r, 0, 1, 0.24, COLD, 1.3, 0.1, 0.5); p.ring(R.dust, 12, x, y + 0.2, z, 0.4, 3.2, 0.3); p.burst(frost, 18, x, y + 0.9, z, 0.2, 3, 0.8); p.spawn(pale, x, y + 0.9, z, 0, 0, 0, 1.6); fx.lights.flash(x, y + 1.2, z, COLD, 2.6, 5, 0.3); }
        break;
      case SkillId.Lift: {
        const n = 1 + Math.min(1.2, company.all * 0.1);
        fx.arcs.play(wall, x, y, z, 0, r);
        fx.stamp(D.Shock, x, y, z, r * 1.25, 0, 1, 0.26, BONE, 1 * n, 0.12, 0.55); fx.stamp(D.Cracks, x, y, z, r * 0.95, 0, 1, 0, BLACK, 0, 0.7, 4.5);
        p.ring(R.dust, 14, x, y + 0.2, z, r * 0.4, 2.6, 0.9, n); p.ring(hoof, 10, x, y + 0.1, z, r * 0.8, 1.6, 0.4); p.burst(frost, 12, x, y + 0.5, z, r * 0.4, 1, 2.2);
        fx.solids.chips(DUST, 0, 9, x, y + 0.2, z, y, 0, 0, 2.6, 4.6, 0.08); fx.lights.flash(x, y + 1.6, z, COLD, 1.7 * n, 5.5, 0.28);
        break;
      }
      case SkillId.CloseRanks: fx.arcs.play(shut, x, y, z, 0, RANKS.radius + 0.55); fx.stamp(D.Shock, x, y, z, 2.4, 0, 1, 0.18, COLD, 1.4, 0.05, 0.45); p.ring(R.dust, 9, x, y + 0.12, z, RANKS.radius, 0.8, 0.1, 0.7); break;
      case SkillId.BlackHorse:
        // Somebody under it.
        p.spawn(pale, x, y + 0.9, z, 0, 0, 0, 1.2); p.burst(hoof, 4, x, y + 0.4, z, 0.3, 1.6, 0.8, dx * 3, dz * 3); p.burst(frost, 7, x, y + 0.9, z, 0.2, 2.6, 1.2, dx * 4, dz * 4); fx.lights.flash(x, y + 1.2, z, COLD, 1.5, 4, 0.18);
        break;
      case SkillId.WholeVillage:
        for (let k = 0; k < 2; k++) fx.stamp(D.Shock, x, y, z, r * (1.4 + k * 0.9), 0, 1, 0.2, k ? FAINT : COLD, 1.3, 0.08, 0.7 + k * 0.25);
        fx.arcs.play(wall, x, y, z, 0, r * 1.2);
        p.ring(R.dust, 22, x, y + 0.2, z, r * 0.8, 1.7, 0.3); p.burst(frost, 26, x, y + 1.2, z, r * 0.7, 0.8, 0.9); fx.lights.flash(x, y + 2, z, COLD, 3.4, 10, 0.8);
        break;
      default: impact2(fx, g, i);
    }
  },
  /** The horse goes back into the dark. */
  ended(fx, g, i) { const b = g.events, x = b.x[i]!, z = b.z[i]!; fx.parts.burst(dark, 12, x, 1.1, z, 0.6, 0.9, 0.3, 0, 0, 1.3); fx.parts.burst(chill, 6, x, 1.2, z, 0.5, 0.7, 0.5); fx.stamp(D.Dark, x, 0, z, 2, 0, 1, 0, BLACK, 0, 0.6, 0.6); fx.stamp(D.Shock, x, 0, z, 2.2, 0, 1, 0.16, COLD, 1.2, 0, 0.55); fx.parts.spawn(beam, x, 0, z); fx.parts.burst(frost, 16, x, 1.3, z, 0.5, 1.4, 0.6); },
  frame(fx, g, alpha) { rings(fx, g, alpha); mark(fx, g, alpha); gallop(fx, g, alpha); frame2(fx, g, alpha); },
  /** One of them goes down, and gives a little breath back. */
  fell(fx, g, i) { const b = g.events, x = b.x[i]!, z = b.z[i]!, e = b.a[i]!, y = e >= 0 ? Transform.y[e]! : 0; fx.parts.burst(chill, 5, x, y + 0.8, z, 0.2, 0.5, 0.7); fx.parts.burst(frost, 8, x, y + 1, z, 0.25, 0.6, 1.1); fx.parts.burst(R.dust, 4, x, y + 0.2, z, 0.3, 0.9, 0.2); fx.stamp(D.Shock, x, y, z, 1.2, 0, 1, 0.1, FAINT, 0.7, 0, 0.6); },
};

const lerped = (now: Float32Array, was: Float32Array, e: number, alpha: number) => was[e]! + (now[e]! - was[e]!) * alpha;

/** Under each of them a thin ring of cold light that runs out with his health. Under the eight who only came for tonight, a fainter one. */
function rings(fx: Fx, g: Game, alpha: number) {
  const ranks = g.time < company.ranksUntil;
  for (let i = 0; i < GUESTS; i++) {
    const e = guestAt(g, i);
    if (e < 0 || g.world.has(e, Corpse)) continue;
    const x = lerped(Transform.x, Transform.px, e, alpha), y = lerped(Transform.y, Transform.py, e, alpha), z = lerped(Transform.z, Transform.pz, e, alpha);
    const share = Math.max(0, Math.min(1, Health.hp[e]! / Math.max(1, Health.max[e]!))), hurt = Math.max(0, 1 - (g.time - Health.hurtAt[e]!) * 4), there = 1 - Model.dissolve[e]!;
    // In a crowd only those who are hurt keep theirs bright, so that the one ring in the middle is hers.
    const quiet = 1 - 0.65 * fx.press * (share > 0.5 ? 1 : 0.4);
    fx.decals.push(D.Life, x, y, z, 0.62, Math.SQRT1_2, Math.SQRT1_2, 0, isVillage(e) ? FAINT : COLD, (0.62 * quiet + hurt * 0.8 * quiet + (ranks ? 0.35 : 0)) * there, 0.35 * there * quiet, share, 0, share);
    if (ranks && rnd() < fx.dt * 3) fx.parts.spawn(frost, x + spread(0.3), y + 0.3 + rnd(), z + spread(0.3), 0, 0.5, 0);
  }
  const p = g.player;
  if (ranks && p >= 0 && company.all > 0) { const left = Math.min(1, (company.ranksUntil - g.time) * 3); fx.decals.push(D.Hearth, fx.px, fx.py, fx.pz, RANKS.radius * 1.5, 0, 1, 0, COLD, 1.25 * left, 0.14, 0, 3); }
}

/** Whoever has been named: a pale ring that runs out with the time, and three small lights over his head. */
function mark(fx: Fx, g: Game, alpha: number) {
  const e = namedOne(g);
  if (e < 0 || g.world.has(e, Corpse) || !g.world.has(e, Fighter)) return;
  const x = lerped(Transform.x, Transform.px, e, alpha), y = lerped(Transform.y, Transform.py, e, alpha), z = lerped(Transform.z, Transform.pz, e, alpha), r = Motion.radius[e]!, left = Math.max(0, Math.min(1, (company.namedUntil - g.time) / KNOCK.named)), now = Math.max(0, 1 - (KNOCK.named - (company.namedUntil - g.time)) * 5);
  fx.over.push(D.Life, x, y, z, r + 0.42 + now * 0.35, Math.SQRT1_2, Math.SQRT1_2, 0, BONE, 1 + now, 0.5, left, 0, left);
  const top = y + (r > 0.8 ? 3 : 2.05) * Model.scale[e]!;
  for (let k = 0; k < 3; k++) { const a = fx.time * 1.6 + k * 2.0944; fx.parts.show(P.Glow, BONE, 0.9, x + Math.cos(a) * 0.16, top, z + Math.sin(a) * 0.16, 0, 1, 0, 0.05, 0.05, k * 0.3, 0.1); }
}

/** Breath, dust and the dark that comes along with it. */
function gallop(fx: Fx, g: Game, alpha: number) {
  const e = horse(g);
  if (e < 0) { owed[0] = owed[1] = 0; return; }
  const x = lerped(Transform.x, Transform.px, e, alpha), y = lerped(Transform.y, Transform.py, e, alpha), z = lerped(Transform.z, Transform.pz, e, alpha), rot = Transform.rot[e]!, dx = Math.sin(rot), dz = Math.cos(rot), p = fx.parts;
  owed[0] = Math.min(6, owed[0]! + fx.dt * 60 * p.share);
  while (owed[0]! >= 1) {
    owed[0] = owed[0]! - 1;
    const s = spread(0.5), back = rnd() * 1.6;
    p.spawn(hoof, x - dx * back + dz * s, y + 0.12, z - dz * back - dx * s, -dx * 0.8 + spread(0.6), 0.7, -dz * 0.8 + spread(0.6), 0.9);
    p.spawn(dark, x - dx * (0.6 + back) + dz * s * 0.7, y + 0.9 + rnd() * 0.7, z - dz * (0.6 + back) - dx * s * 0.7, dx * 2, 0.1, dz * 2, 1.1);
    if (rnd() < 0.5) p.spawn(frost, x + dx * 0.9 + spread(0.4), y + 0.8 + rnd(), z + dz * 0.9 + spread(0.4), dx * 5, 0.3, dz * 5);
  }
  // What it leaves lit behind it for a moment, a hand's breadth of frost at every stride.
  owed[1] = owed[1]! + fx.dt * HORSE.speed;
  if (owed[1]! >= 1.3) { owed[1] = 0; fx.stamp(D.Glow, x - dx * 0.7, y, z - dz * 0.7, 1.15, 0, 1, 0, COLD, 0.55, 0, 0.75); fx.stamp(D.Shock, x + dx * 0.6, y, z + dz * 0.6, 1.1, 0, 1, 0.14, COLD, 0.9, 0, 0.35); }
  fx.lights.hold(e + 1, x + dx * 0.8, y + 2, z + dz * 0.8, COLD, 1.5 * (1 - Model.dissolve[e]!), 5);
}
