/**
 * The Teller: straw, black and honey gold. A swarm is nothing but many small sprites on paths of their own, worked out anew each frame from
 * the time and the number of the bee: a dark body, a streak of gold on it, a shimmer of wings, and motes it leaves behind. No bee is kept anywhere.
 */
import type { Query, World } from '../../core/ecs.ts';
import { lerp, saturate, smooth, TAU } from '../../core/math.ts';
import { LightFlag } from '../../engine/lights.ts';
import { Anim, Corpse, Health, Model, Motion, Projectile, Status, Transform, Zone } from '../../game/components.ts';
import { DRIFT, QUEEN, SKEP } from '../../game/data/teller.ts';
import type { Game } from '../../game/game.ts';
import { Clip, ModelId, SkillId } from '../../game/ids.ts';
import { hives, queen, ribbons, smokedUntil } from '../../game/player/kits/teller.ts';
import { A } from '../arcs.ts';
import { D } from '../decals.ts';
import type { Fx } from '../index.ts';
import type { Rgb } from '../palette.ts';
import { P, rnd, spread, type Spec } from '../particles.ts';
import * as R from '../recipes.ts';
import { S } from '../solids.ts';
import type { KitFx } from './kit.ts';
import { frame2, impact2 } from './teller2.ts';

/** Yellower than any fire, so that nothing of hers reads as a flame or as a warning. */
const GOLD: Rgb = [2.1, 1.32, 0.24], PALE: Rgb = [1.9, 1.65, 1.0], HONEY: Rgb = [1.9, 0.98, 0.1], COMB: Rgb = [1.35, 1.25, 0.36], AMBER: Rgb = [0.75, 0.4, 0.05], BODY: Rgb = [0.075, 0.05, 0.028], CRAPE_BLACK: Rgb = [0.075, 0.065, 0.085], STRAW: Rgb = [0.72, 0.52, 0.22], NONE: Rgb = [0, 0, 0], GREY: Rgb = [0.4, 0.38, 0.32];

const mote: Spec = { kind: P.Glow, color: [1.5, 0.95, 0.2], life: 0.34, size: 0.034, end: 0.008, drag: 2, wobble: 0.12, vary: 0.4 };
const fleck: Spec = { ...mote, life: 0.8, size: 0.04, gravity: -0.5, wobble: 0.4 };
const dart: Spec = { kind: P.Spark, color: [2.4, 1.6, 0.42], life: 0.26, size: 0.02, end: 0.006, gravity: 3, drag: 3.5, stretch: 0.035, vary: 0.4 };
/** Bees that are knocked off or fly away: black, falling upwards. */
const stray: Spec = { kind: P.Drop, color: BODY, life: 0.7, size: 0.05, end: 0.03, gravity: -1.6, drag: 1.4, wobble: 0.7, vary: 0.4, soft: 0.08 };
const inward: Spec = { ...stray, life: 0.6, size: 0.056, end: 0.04, gravity: 0, drag: 0.1, wobble: 0.35 };
const inGold: Spec = { ...dart, life: 0.5, size: 0.024, gravity: 0, drag: 0.1, stretch: 0.026 };
const cloud: Spec = { kind: P.Smoke, color: [0.35, 0.48, 0.76], life: 1.8, size: 0.5, end: 1.3, gravity: -0.1, drag: 1.5, spin: 0.5, cover: 0.36, wobble: 0.35, soft: 0.6 };
const whiff: Spec = { ...cloud, life: 0.8, size: 0.16, end: 0.62, cover: 0.42 };
const cling: Spec = { ...cloud, life: 1.1, size: 0.1, end: 0.34, gravity: -0.7, cover: 0.3, soft: 0.2 };
const drip: Spec = { kind: P.Drop, color: [0.95, 0.52, 0.06], life: 0.75, size: 0.055, end: 0.035, gravity: 11, drag: 0.6, vary: 0.5, soft: 0.08 };
const straws: Spec = { ...drip, color: STRAW, size: 0.03, life: 0.9, gravity: 7, drag: 1.6 };

/** Bees that may be drawn in one frame: the rest of the sprites belong to the flames. */
const MOST = 430;
/** The next swarm: middle x, y, z; radius, half its height; how many; a number of its own; how fast it goes round; the way it flies (x, z), how long a line it is. */
export const w = new Float32Array(12);

/** Draws the swarm that is described in `w`. Two or three sprites a bee. */
export function swarm(fx: Fx) {
  const p = fx.parts, q = p.q, t = fx.time, n = w[5]!, seed = w[6]! * 40, rate = w[7]!, r = w[3]!, h = w[4]!;
  for (let i = 0; i < n; i++) {
    if (p.flames > MOST) return;
    const a = seed + i * 2.39996, own = 0.72 + 0.56 * ((i * 0.618) % 1), at = t * rate * own, far = 0.45 + 0.55 * ((i * 0.381 + 0.2) % 1);
    // Round about, each its own way and at its own height, with a quick zigzag on top.
    const turn = at * (i % 3 === 0 ? -1 : 1) + a, zig = Math.sin(t * 13 * own + a * 3) * 0.1, k = r * far * (0.8 + 0.2 * Math.sin(at * 1.7 + a)) + zig, back = w[10]! * ((i + 0.5) / n);
    const s = Math.sin(turn), c = Math.cos(turn), x = w[0]! + s * k - w[8]! * back, y = w[1]! + h * Math.sin(at * 1.31 + a * 1.9) + zig * 0.6, z = w[2]! + c * k - w[9]! * back;
    const go = i % 3 === 0 ? -1 : 1, vx = c * go + w[8]! * w[10]! * 2, vz = -s * go + w[9]! * w[10]! * 2, wing = 0.55 + 0.45 * Math.sin(t * 61 + i * 2.1);
    // A dark head, an amber belly behind it, and over them the wings, which are only there half of the time.
    const big = 0.9 + 0.35 * ((i * 0.77) % 1), l = 0.05 * big / Math.sqrt(vx * vx + vz * vz + 0.01);
    q[0] = x; q[1] = y; q[2] = z; q[3] = 0; q[4] = 1; q[5] = 0; q[6] = q[7] = 0.04 * big; q[8] = 1; q[9] = (i * 0.37) % 1; q[10] = 0.05; q[11] = 1;
    p.put(P.Drop, i % 5 === 2 ? AMBER : BODY);
    q[0] = x - vx * l; q[2] = z - vz * l; q[6] = q[7] = 0.032 * big;
    p.put(P.Drop, i % 5 === 2 ? BODY : AMBER);
    if (wing < 0.5) continue;
    q[0] = x; q[1] = y + 0.035; q[2] = z; q[3] = -vz; q[4] = 0.5; q[5] = vx; q[6] = 0.05 * big; q[7] = 0.075 * big; q[8] = 1.1 * wing;
    p.put(P.Spark, i % 4 === 1 ? PALE : GOLD);
  }
}
/** Motes and strays that a swarm loses, about `rate` a second. */
export function shed(fx: Fx, rate: number) {
  if (rnd() < rate * fx.dt * fx.parts.share) fx.parts.spawn(rnd() < 0.8 ? mote : fleck, w[0]! + spread(w[3]!), w[1]! + spread(w[4]!), w[2]! + spread(w[3]!), spread(0.5), 0.1, spread(0.5));
}

let world: World | null = null, bodies: Query;
const owed = new Float32Array(2);
/** How much of a swarm on a ribbon has gathered: it comes and goes softly. */
const gathered = new Float32Array(ribbons.on.length);

export const teller: KitFx = {
  cast(fx, g, i, yaw, wait) {
    const b = g.events, p = fx.parts, e = b.a[i]!, x = b.x[i]!, z = b.z[i]!, y = e >= 0 ? Transform.y[e]! : 0, dx = Math.sin(yaw), dz = Math.cos(yaw);
    switch (b.c[i]) {
      case SkillId.Skep: case SkillId.Queen:
        // They come to her before they go: from all round, black and gold.
        for (let s = 0; s < (b.c[i] === SkillId.Queen ? 46 : 14) * p.share; s++) { const a = rnd() * TAU, r = 1.4 + rnd() * 1.6; p.spawn(s & 1 ? inward : inGold, x + Math.cos(a) * r, y + 0.4 + rnd() * 1.6, z + Math.sin(a) * r, -Math.cos(a) * r * 1.9 - Math.sin(a) * 1.6, spread(0.4), -Math.sin(a) * r * 1.9 + Math.cos(a) * 1.6, 1, rnd() * Math.max(0, wait - 0.2)); }
        break;
      case SkillId.Smoke: p.burst(whiff, 3, x + dx * 0.6, y + 1.1, z + dz * 0.6, 0.08, 0.5, 0.3, dx * 2, dz * 2); break;
      case SkillId.Drift:
        p.burst(stray, 16, x, y + 0.9, z, 0.45, 1.6, 0.6); p.burst(dart, 16, x, y + 0.9, z, 0.35, 2.6, 0.5, dx * 4, dz * 4); p.burst(R.dust, 3, x, y + 0.2, z, 0.2, 0.8, 0.2, -dx, -dz);
        fx.lights.flash(x, y + 1, z, GOLD, 1.3, 4, 0.3);
        break;
    }
  },

  impact(fx, g, i) {
    const b = g.events, p = fx.parts, x = b.x[i]!, y = b.y[i]!, z = b.z[i]!, r = b.v[i]!, dx = b.dx[i]!, dz = b.dz[i]!;
    switch (b.c[i]) {
      case SkillId.Tell: {
        // The knock: a ring of dust off the key, and out they go.
        const hx = x + dx * 0.65, hz = z + dz * 0.65, big = b.b[i] === 2, k = big ? 1.5 : 1;
        p.spawn(R.paleFlare, hx, y + 1.15, hz, 0, 0, 0, 0.55 * k); p.burst(dart, 7 * k, hx, y + 1.15, hz, 0.06, 1.8, 0.4, dx * 5, dz * 5); p.burst(straws, 3 * k, hx, y + 1.1, hz, 0.05, 1.2, 1);
        if (big) { p.burst(R.dust, 3, hx, y + 0.9, hz, 0.12, 0.8, 0.3, dx, dz, 0.7); fx.lights.flash(hx, y + 1.3, hz, GOLD, 1, 3.2, 0.16); }
        break;
      }
      case SkillId.Smoke: {
        const e = g.player, ex = Transform.x[e]!, ez = Transform.z[e]!, n = 7;
        // The puffs of the bellows on their way there, then the cloud opens all at once.
        for (let s = 1; s < n; s++) p.spawn(whiff, lerp(ex, x, s / n), y + 1.1, lerp(ez, z, s / n), dx * 1.5, 0.1, dz * 1.5, 0.8 + s * 0.08, s * 0.012);
        p.ring(cloud, 13, x, y + 0.45, z, 0.5, r * 1.5, 0.3, 1.05, 0.05); p.burst(cloud, 7, x, y + 0.7, z, 0.5, 0.9, 0.4, 0, 0, 1.1, 0.05);
        fx.stamp(D.Shock, x, y, z, r * 1.05, 0, 1, 0.3, GREY, 0.4, 0.15, 0.5);
        break;
      }
      case SkillId.Skep:
        p.ring(R.dust, 9, x, y + 0.12, z, 0.3, 1.4, 0.2, 0.8); p.burst(straws, 12, x, y + 0.4, z, 0.25, 1.6, 1.8); p.burst(dart, 12, x, y + 0.6, z, 0.2, 2.4, 1.5);
        fx.stamp(D.Shock, x, y, z, 2.2, 0, 1, 0.3, GOLD, 0.4, 0.1, 0.45); fx.lights.flash(x, y + 1.1, z, GOLD, 1.6, 4.5, 0.35);
        break;
      case SkillId.Honey:
        fx.stamp(D.Shock, x, y, z, r * 1.35, 0, 1, 0.16, HONEY, 0.45, 0.1, 0.35);
        p.ring(drip, 24, x, y + 0.15, z, 0.2, r * 1.9, 4.2, 1.35); p.burst(drip, 12, x, y + 0.25, z, 0.2, 2, 4); p.burst(dart, 10, x, y + 0.3, z, 0.1, 3, 2); p.burst(stray, 6, x, y + 0.4, z, 0.3, 1.8, 0.8);
        fx.solids.chips(AMBER, 0.12, 9, x, y + 0.15, z, y, 0, 0, 2.6, 3.4, 0.11, 3);
        fx.lights.flash(x, y + 0.9, z, HONEY, 2, 5, 0.3);
        break;
      case SkillId.Crape:
        p.burst(dart, 14, x, y + 1, z, 0.35, 2.4, 0.6); p.burst(stray, 8, x, y + 1.1, z, 0.4, 1.2, 0.4); fx.lights.flash(x, y + 1.3, z, GOLD, 1.4, 3.6, 0.25);
        break;
      case SkillId.Sting:
        // A hive has had its day.
        p.burst(straws, 14 * r, x, y + 0.4 * r, z, 0.3 * r, 1.4, 1.6); p.burst(stray, 12 * r, x, y + 0.6 * r, z, 0.3, 1.5, 0.6); p.burst(R.dust, 4, x, y + 0.2, z, 0.25, 0.7, 0.3, 0, 0, 0.8);
        break;
      case SkillId.Queen:
        if (b.b[i] === 1) {
          // She goes up, and they go with her.
          p.spawn(R.paleFlare, x, y + 1, z, 0, 0, 0, 3); p.ring(dart, 44, x, y + 0.8, z, 0.6, r * 2.2, 2, 1.6); p.burst(stray, 40, x, y + 1, z, 0.9, 4, 2.4, 0, 0, 1.2); p.ring(R.dust, 16, x, y + 0.15, z, 0.8, r * 0.9, 0.5, 1.2);
          fx.stamp(D.Shock, x, y, z, r * 1.05, 0, 1, 0.25, GOLD, 1, 0.2, 0.5); fx.lights.flash(x, y + 1.8, z, GOLD, 5, r * 1.6, 0.5);
        } else {
          p.spawn(R.paleFlare, x, y + 2.2, z, 0, 0, 0, 2); p.ring(R.dust, 14, x, y + 0.15, z, 0.4, 3, 0.4);
          fx.stamp(D.Shock, x, y, z, r * 1.05, 0, 1, 0.3, GOLD, 0.7, 0.15, 0.55); fx.lights.flash(x, y + 2, z, GOLD, 3, r * 1.4, 0.4);
        }
        break;
      default: impact2(fx, g, i);
    }
  },

  ended(fx, g, i) {
    const b = g.events, p = fx.parts, x = b.x[i]!, z = b.z[i]!, y = Math.max(0.9, b.y[i]!);
    if (b.c[i] === SkillId.Honey) return;
    // A bee that arrives goes in: the gold flies on the way it flew, and there is a crack of light where it went.
    const own = b.c[i] !== SkillId.Sting, fast = own ? 0.14 : 0, e = b.a[i]!, on = e >= 0 && fast > 0, vx = on ? Projectile.vx[e]! * fast : 0, vz = on ? Projectile.vz[e]! * fast : 0;
    p.burst(dart, own ? 9 : 3, x, y, z, 0.05, 2.4, 0.9, vx, vz); if (own) p.spawn(R.flare, x, y, z, 0, 0, 0, 0.55);
    p.burst(stray, 2, x, y, z, 0.08, 1, 0.5);
  },

  shot(fx, e, x, y, z, dx, dz, speed) {
    const p = fx.parts, skill = Projectile.skill[e]!;
    if (skill === SkillId.Honey) {
      const spin = fx.time * 9 + e;
      fx.solids.show(S.Glob, AMBER, 1.3, 0.2, x, y, z, 0.2, 0.11, 0.17, 0.71, 0, 0.71, spin, (e * 0.137) % 1);
      p.show(P.Glow, HONEY, 0.3, x, y, z, 0, 1, 0, 0.45, 0.45, 0.2, 0.4);
      if (rnd() < fx.dt * 40 * p.share) p.spawn(rnd() < 0.7 ? drip : mote, x + spread(0.08), y, z + spread(0.08), dx * speed * 0.3, 0.4, dz * speed * 0.3, 0.7);
      return;
    }
    const few = skill === SkillId.Sting;
    w[0] = x + dx * 0.12; w[1] = Math.max(y, 0.95); w[2] = z + dz * 0.12; w[3] = few ? 0.1 : 0.13; w[4] = few ? 0.07 : 0.1; w[5] = few ? 4 : 8; w[6] = (e * 0.137) % 1; w[7] = 15; w[8] = dx; w[9] = dz; w[10] = few ? 0.4 : 0.85;
    swarm(fx);
    p.show(P.Glow, GOLD, few ? 0.1 : 0.2, x, w[1]!, z, 0, 1, 0, 0.3, 0.3, 0.3, 0.3);
    if (rnd() < fx.dt * (few ? 26 : 60) * p.share) p.spawn(mote, x - dx * rnd() * 0.5 + spread(0.08), w[1]! + spread(0.08), z - dz * rnd() * 0.5 + spread(0.08), dx * 1.5, 0, dz * 1.5);
  },

  patch(fx, _g, e) {
    const s0 = fx.spot, x = s0[0]!, y = s0[1]!, z = s0[2]!, age = s0[3]!, left = s0[4]!;
    const p = fx.parts, r = Zone.radius[e]!, id = (e * 0.137) % 1;
    if (Zone.skill[e] === SkillId.Smoke) {
      const k = smooth(0, 0.9, left), low = fx.warned(x, z) ? 0.5 : 1;
      fx.decals.push(D.Dark, x, y, z, r * 1.1, 0, 1, 0, NONE, 0, 0.3 * k, 0, id);
      if (left > 0.7 && rnd() < fx.dt * 15 * p.share) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * r * 0.85; p.spawn(cloud, x + Math.cos(a) * d, y + 0.3 + rnd() * 0.5, z + Math.sin(a) * d, -Math.sin(a) * 0.7, 0.1, Math.cos(a) * 0.7, (0.8 + rnd() * 0.4) * (0.6 + 0.4 * low)); }
      return;
    }
    // Honey: runs out thick, lies there and shines; it never burns.
    const out = smooth(0, 0.35, age), k = smooth(0, 0.7, left);
    const l = fx.decals.q;
    l[0] = x; l[1] = y; l[2] = z; l[3] = r * (0.4 + 0.6 * out); l[4] = 0; l[5] = 1; l[6] = 0; l[7] = 0.75 * k; l[8] = 0.94 * k; l[9] = 0.32; l[10] = id; l[11] = 2; fx.decals.lay(D.Puddle, COMB);
    l[3] = r * 0.95 * out; l[7] = 0.07 * k; l[8] = 0; l[9] = 0; l[11] = 1; fx.decals.lay(D.Glow, COMB);
    if (rnd() < fx.dt * 5 * p.share) p.spawn(fleck, x + spread(r * 0.65), y + 0.08, z + spread(r * 0.65), 0, 0.25, 0);
    w[0] = x; w[1] = y + 0.35; w[2] = z; w[3] = r * 0.7; w[4] = 0.12; w[5] = 6; w[6] = id; w[7] = 1.4; w[8] = w[9] = w[10] = 0;
    swarm(fx);
    const h = fx.lights.q; h[0] = x; h[1] = y + 0.7; h[2] = z; h[3] = 0.4 * k; h[4] = r * 1.6; fx.lights.keep(e + 3001, COMB, LightFlag.NoShadow);
  },

  frame(fx, g, alpha) {
    const p = fx.parts, me = g.player;
    if (g.world !== world) { world = g.world; bodies = g.world.query(Status, Health, Motion); gathered.fill(0); } // alloc-ok: once a level

    // Two or three always about her, and all of them while she drifts.
    if (me >= 0 && !g.ps.dead) {
      const go = Anim.clip[me] === Clip.dash && !Anim.done[me];
      w[0] = fx.px; w[1] = fx.py + (go ? 0.95 : 1.55); w[2] = fx.pz; w[3] = go ? 0.5 : 0.55; w[4] = go ? 0.6 : 0.25; w[5] = go ? 42 : 5; w[6] = 0.31; w[7] = go ? 9 : 2.6; w[8] = Math.sin(Transform.rot[me]!); w[9] = Math.cos(Transform.rot[me]!); w[10] = go ? DRIFT.length * 0.22 : 0;
      swarm(fx);
      if (go) { shed(fx, 160); if (rnd() < fx.dt * 90 * p.share) p.spawn(stray, fx.px + spread(0.4), fx.py + rnd() * 1.6, fx.pz + spread(0.4), spread(0.6), 0, spread(0.6)); }
    }

    // Hives: a dozen about each, a warm light in the door.
    for (let i = 0; i < hives.ref.length; i++) {
      const e = g.world.deref(hives.ref[i]!);
      if (e < 0) continue;
      const big = i < SKEP.most, k = Math.min(1, Model.scale[e]! / (big ? 1 : SKEP.smallSize)), y = Transform.y[e]!, s = big ? 1 : SKEP.smallSize;
      w[0] = hives.x[i]!; w[1] = y + 0.72 * s; w[2] = hives.z[i]!; w[3] = 0.62 * s; w[4] = 0.4 * s; w[5] = Math.round((big ? 12 : 7) * k); w[6] = (e * 0.137) % 1; w[7] = 3.2; w[8] = w[9] = w[10] = 0;
      swarm(fx); shed(fx, 7);
      // Numbers go through the lists of whoever draws them: handed over one by one each would become an object.
      const q = p.q, d = fx.decals.q, l = fx.lights.q;
      q[0] = d[0] = l[0] = w[0]!; q[2] = d[2] = l[2] = w[2]!; q[1] = y + 0.45 * s; d[1] = y; l[1] = y + 0.9;
      q[3] = q[5] = 0; q[4] = 1; q[6] = q[7] = 0.75 * s; q[8] = 0.13 * k; q[9] = q[10] = 0.4; q[11] = 0; p.put(P.Glow, HONEY);
      d[3] = 1.5 * s; d[4] = 0; d[5] = 1; d[6] = 0; d[7] = 0.1 * k; d[8] = d[9] = 0; d[10] = 0.3; d[11] = 1; fx.decals.lay(D.Glow, HONEY);
      l[3] = 0.75 * k * s; l[4] = 3.6; fx.lights.keep(e + 3001, HONEY, LightFlag.NoShadow);
    }

    // A swarm on a ribbon: thick about whoever it is on, a comet between one and the next.
    for (let i = 0; i < gathered.length; i++) {
      const on = ribbons.on[i] ? 1 : 0;
      gathered[i] = on ? Math.min(1, gathered[i]! + fx.dt * 5) : Math.max(0, gathered[i]! - fx.dt * 3);
      const k = gathered[i]!;
      if (k <= 0.02) continue;
      const t = g.world.deref(ribbons.ref[i]!), there = ribbons.there[i]! === 1 && t >= 0, body = there ? Motion.radius[t]! : 0.4, tall = there ? tallOf(t) : 0.7;
      const x = there ? lerp(Transform.px[t]!, Transform.x[t]!, alpha) : ribbons.x[i]!, z = there ? lerp(Transform.pz[t]!, Transform.z[t]!, alpha) : ribbons.z[i]!, y = there ? Transform.y[t]! : 0;
      w[0] = x; w[1] = y + (there ? tall * 0.55 : 1); w[2] = z; w[3] = there ? body + 0.3 : 0.36; w[4] = there ? tall * 0.42 : 0.24; w[5] = Math.round(40 * k); w[6] = 0.17 + i * 0.29; w[7] = 6.5; w[8] = w[9] = w[10] = 0;
      if (!there && t >= 0) { const dx = Transform.x[t]! - x, dz = Transform.z[t]! - z, d = Math.sqrt(dx * dx + dz * dz) || 1; w[8] = dx / d; w[9] = dz / d; w[10] = 1; }
      swarm(fx); shed(fx, there ? 34 : 80);
      const q = p.q; q[0] = x; q[1] = w[1]! + 0.3; q[2] = z; q[3] = q[5] = 0; q[4] = 1; q[6] = q[7] = 0.7; q[8] = 0.07 * k; q[9] = 0.6; q[10] = 0.4; q[11] = 0; p.put(P.Glow, GOLD);
      if (there) {
        // The ribbon itself, wound twice about him, its ends lifting.
        const a = fx.time * 1.6 + i;
        const r = fx.arcs.w;
        r[0] = x; r[1] = y; r[2] = z; r[8] = 0; r[11] = 0.1; r[12] = 1; r[13] = 1; r[14] = 1.02; r[15] = 60; r[16] = k;
        r[3] = a; r[9] = TAU * 1.1; r[4] = body + 0.05; r[5] = tall * 0.6; r[6] = body + 0.09; r[7] = tall * 0.7; r[10] = 0.14; r[17] = 0.2; fx.arcs.lay(A.Blade, CRAPE_BLACK);
        r[3] = a + 2.4; r[9] = TAU * 0.9; r[4] = body + 0.07; r[5] = tall * 0.44; r[6] = body + 0.14; r[7] = tall * 0.53; r[10] = -0.18; r[17] = 0.6; fx.arcs.lay(A.Blade, CRAPE_BLACK);
      }
      if (i === 0 || there) { const l = fx.lights.q; l[0] = x; l[1] = y + tall + 0.4; l[2] = z; l[3] = 0.6 * k; l[4] = 3.2; fx.lights.keep(3900 + i, GOLD, LightFlag.NoShadow); }
    }

    if (queen.on) theQueen(fx, g);
    frame2(fx, g, alpha);

    // Whoever smells of smoke trails a little of it.
    owed[0] = owed[0]! + fx.dt * p.share * 3.2;
    const now = owed[0]! >= 1;
    if (now) owed[0] = owed[0]! - 1;
    if (now) for (let i = 0; i < bodies.count; i++) {
      const e = bodies.ids[i]!;
      if (smokedUntil[e]! <= g.time || g.world.has(e, Corpse) || Math.abs(Transform.x[e]! - fx.px) > 15 || Math.abs(Transform.z[e]! - fx.pz) > 15) continue;
      p.spawn(cling, Transform.x[e]! + spread(0.2), Transform.y[e]! + tallOf(e) * (0.55 + 0.4 * rnd()), Transform.z[e]! + spread(0.2), spread(0.2), 0.3, spread(0.2), 1, rnd() * 0.25);
    }
  },
};

export const tallOf = (e: number) => (Model.id[e] === ModelId.Tollman || Model.id[e] === ModelId.Lockman || Model.id[e] === ModelId.Coalman ? 2.5 : Model.id[e] === ModelId.Osmer || Model.id[e] === ModelId.Hester ? 2.9 : Model.id[e] === ModelId.Wickhound || Model.id[e] === ModelId.Goose ? 0.85 : 1.65) * Model.scale[e]!;

/** A funnel of them, closing in as they sting harder, and in the middle of it one that is bigger than the others. */
function theQueen(fx: Fx, g: Game) {
  const p = fx.parts, t = saturate((g.time - queen.from) / QUEEN.life), up = smooth(0, 0.12, t), x = queen.x, z = queen.z, r = lerp(QUEEN.radius * 0.8, 1.5, t * t);
  const y = lerp(3.4, 1.7, up) + 0.12 * Math.sin(fx.time * 5);
  fx.solids.show(S.Glob, BODY, 1.2, 0.1, x, y, z, 0.15, 0.13, 0.34, 0, 1, 0, fx.time * 1.7, 0.4);
  fx.solids.show(S.Glob, AMBER, 1.6, 0.5, x + Math.sin(fx.time * 1.7) * 0.1, y + 0.02, z + Math.cos(fx.time * 1.7) * 0.1, 0.16, 0.14, 0.11, 0, 1, 0, fx.time * 1.7, 0.7);
  p.show(P.Glow, GOLD, 0.3 + 0.35 * t, x, y, z, 0, 1, 0, 0.75, 0.75, 0.3, 0.5); p.show(P.Flare, PALE, 0.5 + 0.3 * Math.sin(fx.time * 9), x, y + 0.1, z, 0, 1, 0, 0.6, 0.6, 0.3, 0.3);
  w[8] = w[9] = w[10] = 0;
  // Three storeys of the funnel, wide below.
  for (let i = 0; i < 3; i++) { w[0] = x; w[1] = 0.5 + i * 0.65; w[2] = z; w[3] = r * (1 - i * 0.24); w[4] = 0.3; w[5] = Math.round((30 - i * 6) * up); w[6] = 0.13 + i * 0.3; w[7] = (2.4 + i * 1.1) * (1 + t * 1.4); swarm(fx); }
  owed[1] = owed[1]! + fx.dt * p.share * (190 + 230 * t);
  while (owed[1]! >= 1) {
    owed[1] = owed[1]! - 1;
    const a = rnd() * TAU, d = QUEEN.radius * (0.55 + 0.45 * rnd()), c = Math.cos(a), s = Math.sin(a), k = 1.7 + rnd();
    p.spawn(rnd() < 0.72 ? inward : inGold, x + c * d, 0.25 + rnd() * 1.1, z + s * d, -c * d * k - s * 3.4, 0.4, -s * d * k + c * 3.4);
  }
  fx.decals.push(D.Glow, x, 0, z, QUEEN.radius, 0, 1, 0, GOLD, 0.03 + 0.05 * t, 0, 0, 0.4);
  // The edge of it on the floor: a gold ring that beats inwards.
  const beat = (g.time - queen.from) * 1.6 % 1;
  fx.decals.push(D.Vigil, x, 0, z, QUEEN.radius * (1 - 0.25 * beat), 0, 1, 0, GOLD, 0.55 - 0.3 * fx.press, 0.05, up * (1 - beat * 0.7), 0.2);
  fx.lights.hold(3950, x, y + 0.6, z, GOLD, 0.8 + 1.1 * t, QUEEN.radius * 1.3, LightFlag.NoShadow);
}
