/**
 * The Ringer: verdigris, brass, and sound drawn as pale gold rings. A hum is a ring shaking round the body that carries it, one for each;
 * a burst is that ring let go. Everything loud is a ring that runs out, so a crowd of them reads as one bell.
 */
import { lerp, saturate } from '../../core/math.ts';
import { LightFlag } from '../../engine/lights.ts';
import { Corpse, Model, Motion, Transform } from '../../game/components.ts';
import { HUM, NINE_TAILORS, PASSING_BELL, SALLY } from '../../game/data/ringer.ts';
import type { Game } from '../../game/game.ts';
import { ModelId, SkillId } from '../../game/ids.ts';
import { hangingBell, humLeft, humsOn, muffled, rushing } from '../../game/player/kits/ringer.ts';
import { fighters } from '../../game/spatial.ts';
import { A, type Swing } from '../arcs.ts';
import { D } from '../decals.ts';
import type { Fx } from '../index.ts';
import { DUST, type Rgb } from '../palette.ts';
import { rnd, spread, type Spec } from '../particles.ts';
import * as R from '../recipes.ts';
import type { KitFx } from './kit.ts';
import { wayDone, wayFrame, wayImpact, wayPatch } from './ringer_ways.ts';

/** Sound: paler than any flame, so that a ring is never taken for a warning. */
const GOLD: Rgb = [1.75, 1.2, 0.5];
const BRASS: Rgb = [1.7, 0.98, 0.32];
const VERDIGRIS: Rgb = [0.1, 0.85, 0.5];
/** Reflectances. */
const PATINA: Rgb = [0.2, 0.42, 0.34], STONE: Rgb = [0.13, 0.125, 0.12];

const brassSpark: Spec = { ...R.spark, color: [3, 2.1, 0.9], life: 0.38, size: 0.022 };
const greenSpark: Spec = { ...R.spark, color: [0.5, 1.7, 1.2], life: 0.5, size: 0.024, gravity: 5 };
const goldFlash: Spec = { ...R.flash, color: [2.2, 1.5, 0.62] };
const goldFlare: Spec = { ...R.flare, color: [2.7, 1.9, 0.82], life: 0.2 };
const scale: Spec = { ...R.mote, color: [0.35, 1, 0.72], life: 0.9, size: 0.03, gravity: 1.2, wobble: 0.5 };

const sweep: Swing = { kind: A.Blade, color: BRASS, gain: 1.35, cover: 0.14, from: 1.45, to: -1.45, r0: 0.3, h0: 1.1, r1: 1, h1: 0.85, roll: 0.08, sweep: 0.17, linger: 0.22, tail: 0.9 };
const sweepBack: Swing = { ...sweep, from: -1.45, to: 1.45, roll: -0.1 };
const down: Swing = { ...R.snuffDown, color: BRASS, gain: 1.7, from: 2.7, to: -0.45, sweep: 0.16, linger: 0.26 };
/** One ring of sound: from the bell to `scale` metres. The radii are what is left when it has grown to all of it. */
const wave: Swing = { kind: A.Blade, color: GOLD, gain: 1.9, cover: 0.12, from: 0, to: 7.1, r0: 0.166, h0: 0.95, r1: 0.196, h1: 0.95, sweep: 0.01, linger: 0.42, tail: 50, grow: 4.1 };
const waveLow: Swing = { ...wave, h0: 0.35, h1: 0.28, gain: 0.8, linger: 0.48 };
const waveHigh: Swing = { ...wave, color: VERDIGRIS, h0: 1.6, h1: 1.65, gain: 0.7, linger: 0.36 };
/** The hums of one body, let go. */
const letGo: Swing = { ...wave, gain: 1.3, cover: 0, r0: 0.3, r1: 0.36, h0: 1, h1: 1, linger: 0.26, grow: 2 };
const letGoLow: Swing = { ...letGo, h0: 0.55, h1: 0.5, color: BRASS, linger: 0.3 };
/** What he pushes before him in a Sally. */
const bow: Swing = { kind: A.Blade, color: GOLD, gain: 1, cover: 0.1, from: 1.15, to: -1.15, r0: 0.75, h0: 1.1, r1: 1.05, h1: 0.7, sweep: 0.02, linger: 0.2, tail: 30, grow: 0.15 };

const seen = new Int32Array(160);
/** Things owed to the frame by the second: dust of the rush, green flakes. And how many bursts this frame has lit. */
const owed = new Float32Array(2);
let burstsAt = 0, bursts = 0, bowAt = -1;
/** How many bodies hummed in the last frame. In a crowd each of them is drawn fainter, or nobody could see who is who. */
let choir = 0;

/** A ring of sound that runs out over the floor and through the air. k: how loud, 0 to 1. */
function sound(fx: Fx, x: number, y: number, z: number, r: number, k: number) {
  const yaw = rnd() * 6.283;
  fx.arcs.play(wave, x, y, z, yaw, r);
  if (k > 0.3) fx.arcs.play(waveLow, x, y, z, yaw + 2, r * 0.97);
  if (k > 0.6) fx.arcs.play(waveHigh, x, y, z, yaw + 4, r * 0.92);
  fx.stamp(D.Shock, x, y, z, r * 1.05, 0, 1, 0.24, GOLD, 0.35 + 0.6 * k, 0.12 + 0.12 * k, 0.42 + 0.12 * k);
}

function burst(fx: Fx, g: Game, i: number) {
  const b = g.events, p = fx.parts, x = b.x[i]!, y = b.a[i]! >= 0 ? Transform.y[b.a[i]!]! : 0, z = b.z[i]!, n = Math.max(1, b.b[i]!), k = Math.min(1, n / HUM.most), size = 0.8 + 0.5 * k;
  if (fx.time !== burstsAt) { burstsAt = fx.time; bursts = 0; }
  bursts++;
  fx.arcs.play(letGo, x, y, z, rnd() * 6.283, size);
  if (n > 1) fx.arcs.play(letGoLow, x, y, z, rnd() * 6.283, size * 0.85, 0.03);
  // Many at once share the glare, or ten of them are one white blot.
  const share = 1 / Math.sqrt(bursts);
  p.spawn(goldFlare, x, y + 1, z, 0, 0, 0, (0.8 + 0.6 * k) * (0.5 + 0.5 * share)); if (bursts <= 5) p.spawn(goldFlash, x, y + 0.95, z, 0, 0, 0, (0.5 + 0.5 * k) * share);
  p.ring(brassSpark, 5 + 5 * n, x, y + 1, z, 0.3, 3.5 + 2 * k, 1.6); p.burst(greenSpark, 3 * n, x, y + 1, z, 0.2, 2.4, 1.8, b.dx[i]! * 2, b.dz[i]! * 2);
  if (n > 1) fx.solids.chips(PATINA, 0.08, 2 + n, x, y + 1, z, y, b.dx[i]! * 2.5, b.dz[i]! * 2.5, 2.2, 3, 0.07);
  fx.stamp(D.Shock, x, y, z, 1.1 + 0.7 * k, 0, 1, 0.35, GOLD, 0.5 + 0.3 * k, 0.1, 0.34);
  if (bursts <= 4) fx.lights.flash(x, y + 1.2, z, GOLD, 0.8 + 0.9 * k, 3.6, 0.22);
}

export const ringer: KitFx = {
  cast(fx, g, i, yaw) {
    const b = g.events, p = fx.parts, e = b.a[i]!, who = e >= 0 ? g.world.ref(e) : 0, x = b.x[i]!, y = e >= 0 ? Transform.y[e]! : 0, z = b.z[i]!, dx = b.dx[i]!, dz = b.dz[i]!, wait = b.w[i]!, reach = b.v[i]!;
    switch (b.c[i]) {
      case SkillId.Toll:
        // The middle of the sweep is the blow.
        if (b.b[i] === 2) fx.arcs.play(down, x, y, z, yaw, reach * 0.85, wait - 0.1, who);
        else fx.arcs.play(b.b[i] === 1 ? sweepBack : sweep, x, y, z, yaw, reach, wait - 0.085, who);
        break;
      case SkillId.Peal:
        // Every ring in the room is drawn in to the bell for a moment.
        for (let s = 0; s < 22 * p.share; s++) { const a = rnd() * 6.283, r = 1.2 + rnd() * 1.6; p.spawn(greenSpark, x + Math.cos(a) * r, y + 0.5 + rnd() * 1.2, z + Math.sin(a) * r, -Math.cos(a) * r * 4, 0.3, -Math.sin(a) * r * 4, 1, rnd() * wait * 0.5); }
        break;
      case SkillId.PassingBell: p.burst(R.dust, 4, x + dx * 0.9, y + 0.2, z + dz * 0.9, 0.3, 0.7, 0.3); break;
      case SkillId.Muffle: fx.stamp(D.Dark, x, y, z, 1.6, 0, 1, 0, DUST, 0, 0.5, 0.45); p.ring(R.dust, 9, x, y + 0.3, z, 1.3, -2.2, 0.5, 0.8); p.ring(scale, 10, x, y + 1, z, 1.1, -2, 0.4); break;
      case SkillId.Sally: p.burst(R.dust, 7, x, y + 0.2, z, 0.35, 1, 0.4, -dx * 2.5, -dz * 2.5); p.burst(brassSpark, 8, x, y + 0.2, z, 0.2, 1.5, 1.4, -dx * 4, -dz * 4); break;
      case SkillId.NineTailors:
        fx.stamp(D.Dark, x, y, z, 4.5, 0, 1, 0, DUST, 0, 0.5, 0.5);
        for (let s = 0; s < 34 * p.share; s++) { const a = rnd() * 6.283, r = 1.5 + rnd() * 2.4; p.spawn(R.gather, x + Math.cos(a) * r, y + 0.2 + rnd() * 1.7, z + Math.sin(a) * r, -Math.sin(a) * 2, 0.4, Math.cos(a) * 2, 1, rnd() * 0.1); }
        break;
      case SkillId.Backstroke:
        fx.arcs.play(sweepBack, x, y, z, yaw, 1.7, 0.02, who);
        p.burst(R.dust, 6, x, y + 0.2, z, 0.25, 0.9, 0.3, -dx * 1.8, -dz * 1.8);
        for (let s = 0; s < 12 * p.share; s++) p.spawn(s & 1 ? brassSpark : greenSpark, x + spread(0.35), y + 0.3 + rnd() * 1.2, z + spread(0.35), dx * (6 + rnd() * 5), 0.3, dz * (6 + rnd() * 5), 1, rnd() * 0.12);
        fx.stamp(D.Shock, x, y, z, 1.3, 0, 1, 0.35, GOLD, 0.45, 0.1, 0.35);
        break;
    }
  },

  impact(fx, g, i) {
    const b = g.events, p = fx.parts, e = b.a[i]!, x = b.x[i]!, z = b.z[i]!, y = e >= 0 ? Transform.y[e]! : 0, r = b.v[i]!, dx = b.dx[i]!, dz = b.dz[i]!;
    switch (b.c[i]) {
      case SkillId.Hum: {
        if (r > 0) { burst(fx, g, i); break; }
        // It goes on to somebody else: a run of light from the one to the other.
        for (let s = 0; s < 9; s++) p.spawn(R.goldMote, x + dx * s * 0.11, y + 1 + Math.sin(s * 0.39) * 0.5, z + dz * s * 0.11, dx * 0.4, 0, dz * 0.4, 1.6, s * 0.018);
        p.spawn(goldFlare, x + dx, y + 1, z + dz, 0, 0, 0, 0.9, 0.16);
        break;
      }
      case SkillId.Toll: {
        if (b.b[i] !== 2) { p.spawn(goldFlash, x + dx * 1.7, y + 0.95, z + dz * 1.7, 0, 0, 0, 0.35); break; }
        sound(fx, x, y, z, r * 1.5, 0.35);
        fx.stamp(D.Cracks, x, y, z, r * 0.62, 0, 1, 0, BRASS, 0.6, 0.6, 3.5);
        p.ring(R.dust, 13, x, y + 0.15, z, 0.4, 3, 0.5); p.ring(brassSpark, 14, x, y + 0.2, z, 0.2, 4.2, 2.4); p.spawn(goldFlare, x, y + 0.5, z, 0, 0, 0, 1.6);
        fx.solids.chips(STONE, 0.05, 6, x, y + 0.1, z, y, 0, 0, 2.4, 3.6, 0.09);
        fx.lights.flash(x, y + 1, z, GOLD, 2.4, 5, 0.22);
        break;
      }
      case SkillId.Peal:
        sound(fx, x, y, z, r, 1);
        fx.arcs.play(wave, x, y, z, rnd() * 6, r * 0.75, 0.07); fx.arcs.play(waveLow, x, y, z, rnd() * 6, r * 0.55, 0.12);
        fx.stamp(D.Glow, x, y, z, r * 1.1, 0, 1, 0, GOLD, 0.07, 0, 0.4);
        p.spawn(goldFlare, x, y + 1.6, z, 0, 0, 0, 1.7); p.spawn(goldFlash, x, y + 1.4, z, 0, 0, 0, 0.7);
        p.ring(R.dust, 18, x, y + 0.15, z, 0.5, r * 1.6, 0.3, 0.9); p.ring(greenSpark, 26, x, y + 1.2, z, 0.4, r * 1.9, 1.4);
        fx.lights.flash(x, y + 1.8, z, GOLD, 2.8, r * 1.6, 0.36, true);
        break;
      case SkillId.PassingBell:
        if (b.b[i] === 0) { p.ring(R.dust, 12, x, y + 0.15, z, 0.3, 1.8, 0.4); p.burst(greenSpark, 8, x, y + 1, z, 0.2, 1.8, 1.5); fx.stamp(D.Shock, x, y, z, 1.6, 0, 1, 0.3, DUST, 0.5, 0.3, 0.4); break; }
        sound(fx, x, y, z, r, 0.2);
        p.spawn(goldFlare, x, y + 1.35, z, 0, 0, 0, 1.2); p.ring(scale, 5, x, y + 1.3, z, 0.25, 0.8, 0.4);
        fx.lights.flash(x, y + 1.4, z, GOLD, 2.2, r * 1.5, 0.4);
        break;
      case SkillId.Muffle:
        sound(fx, x, y, z, r, 1);
        fx.arcs.play(waveHigh, x, y, z, 1, r * 0.7, 0.05);
        p.ring(R.dust, 24, x, y + 0.2, z, 0.6, r * 2, 0.6, 1.2); p.ring(greenSpark, 34, x, y + 0.9, z, 0.5, r * 2.2, 2.2); p.burst(scale, 14, x, y + 1.1, z, 0.4, 1.6, 0.8);
        p.spawn(goldFlare, x, y + 1.2, z, 0, 0, 0, 1.6);
        fx.lights.flash(x, y + 1.5, z, VERDIGRIS, 4, r * 1.9, 0.4, true);
        break;
      case SkillId.Sally: {
        const k = b.b[i] === 1 ? 1.35 : 1;
        sound(fx, x, y, z, r * 1.3 * k, 0.7);
        fx.stamp(D.Cracks, x, y, z, r * 0.95 * k, 0, 1, 0, BRASS, 0.8, 0.8, 5);
        fx.stamp(D.Shock, x, y, z, r * 1.5 * k, 0, 1, 0.24, DUST, 0.5, 0.4, 0.42);
        p.ring(R.dust, 20, x, y + 0.2, z, 0.5, 3.6 * k, 0.7, 1.2); p.burst(R.ironSpark, 18, x + dx * 0.4, y + 0.4, z + dz * 0.4, 0.15, 5, 3); p.spawn(goldFlare, x, y + 0.8, z, 0, 0, 0, 1.5 * k); p.spawn(goldFlash, x, y + 0.7, z, 0, 0, 0, 0.7 * k);
        fx.solids.chips(STONE, 0, 12 * k, x, y + 0.1, z, y, dx * 2, dz * 2, 3.4, 4.4, 0.13, 3);
        fx.lights.flash(x, y + 1.1, z, GOLD, 4 * k, 7, 0.3);
        break;
      }
      case SkillId.NineTailors: {
        const k = saturate((r - NINE_TAILORS.from) / (NINE_TAILORS.to - NINE_TAILORS.from)), last = k > 0.99;
        sound(fx, x, y, z, r, last ? 1 : 0.35 + 0.3 * k);
        p.spawn(goldFlare, x, y + 1.7, z, 0, 0, 0, 0.9 + 0.7 * k); p.ring(brassSpark, 10 + 10 * k, x, y + 1.2, z, 0.4, r * 1.5, 1.2);
        fx.lights.flash(x, y + 2, z, GOLD, 2.4 + 2 * k, r * 1.5, 0.34, last);
        if (!last) break;
        fx.arcs.play(wave, x, y, z, 2, r * 0.8, 0.06); fx.arcs.play(waveLow, x, y, z, 4, r * 0.62, 0.11); fx.arcs.play(waveHigh, x, y, z, 1, r * 0.5, 0.16);
        fx.stamp(D.Glow, x, y, z, r * 1.15, 0, 1, 0, GOLD, 0.12, 0, 0.6); fx.stamp(D.Cracks, x, y, z, 2.6, 0, 1, 0, BRASS, 1, 0.7, 6);
        p.spawn(R.column, x, y, z, 0, 6, 0, 1.6); p.spawn(goldFlare, x, y + 1.5, z, 0, 0, 0, 2.6); p.spawn(goldFlash, x, y + 1.3, z, 0, 0, 0, 1.2);
        p.ring(R.dust, 34, x, y + 0.2, z, 0.7, r * 1.7, 0.7, 1.4); p.ring(greenSpark, 50, x, y + 1.1, z, 0.5, r * 2, 3); p.ring(brassSpark, 40, x, y + 0.7, z, 0.5, r * 1.8, 3.5);
        fx.solids.chips(PATINA, 0.1, 22, x, y + 1.2, z, y, 0, 0, 5, 5, 0.11, 3);
        fx.lights.flash(x, y + 2.4, z, GOLD, 4.2, r * 1.8, 0.6, true);
        break;
      }
      case SkillId.Backstroke: break;
      default: wayImpact(fx, i, g);
    }
  },
  done(fx, g, i) { wayDone(fx, i, g); },
  patch(fx, _g, e) { wayPatch(fx, e); },

  frame(fx, g, alpha) {
    wayFrame(fx, g);
    const p = fx.parts, dt = fx.dt, t = fx.time;
    // The hums. Nearest cells first is good enough: there is room for more rings than anybody can count.
    const n = fighters.near(fx.px, fx.pz, 15, seen), faint = 1 / (1 + Math.max(0, choir - 4) * 0.045);
    choir = 0;
    for (let i = 0; i < n; i++) {
      const e = seen[i]!, hums = g.world.isAlive(e) && !g.world.has(e, Corpse) ? humsOn(g, e) : 0;
      if (hums === 0) continue;
      choir++;
      drawHums(fx, e, hums, saturate(humLeft(g, e) * 1.6) * faint, alpha);
      if (hums >= HUM.most && rnd() < dt * 3 * p.share) p.spawn(scale, Transform.x[e]! + spread(0.4), Transform.y[e]! + 0.6 + rnd() * 0.8, Transform.z[e]! + spread(0.4), 0, 0.4, 0, 0.8);
    }
    const m = muffled(g);
    if (m > 0) muffledFrame(fx, m, t);
    const bell = hangingBell(g);
    if (bell >= 0) {
      const k = 1 - Model.dissolve[bell]!, x = lerp(Transform.px[bell]!, Transform.x[bell]!, alpha), y = Transform.y[bell]!, z = lerp(Transform.pz[bell]!, Transform.z[bell]!, alpha);
      fx.decals.push(D.Vigil, x, y, z, PASSING_BELL.radius * Model.scale[bell]!, 0, 1, 0, GOLD, 0.42, 0.06, k, 0.31);
      fx.lights.hold(4001, x, y + 1.6, z, GOLD, 0.9 * k, 5, LightFlag.NoShadow);
    }
    if (rushing() && !g.ps.dead) {
      const e = g.player, r = Transform.rot[e]!, dx = Math.sin(r), dz = Math.cos(r);
      if (t - bowAt > 0.05 || t < bowAt) { bowAt = t; fx.arcs.play(bow, fx.px, fx.py, fx.pz, r, SALLY.ahead, 0, g.world.ref(e)); }
      owed[0] = owed[0]! + dt * 90 * p.share;
      while (owed[0]! >= 1) {
        owed[0] = owed[0]! - 1;
        const back = rnd() * 0.5, side = spread(0.6);
        p.spawn(rnd() < 0.35 ? R.dust : rnd() < 0.6 ? brassSpark : greenSpark, fx.px + dx * (0.4 - back) + dz * side, fx.py + 0.15 + rnd() * 0.5, fx.pz + dz * (0.4 - back) - dx * side, dx * 3 + spread(0.8), 0.6 + rnd(), dz * 3 + spread(0.8), 0.7);
      }
      fx.lights.hold(4002, fx.px + dx, fx.py + 1.1, fx.pz + dz, GOLD, 1.8, 5, LightFlag.NoShadow);
    }
  },
};

/** Rings shaking round a body: one for each hum, at different heights, each leaning its own way. */
function drawHums(fx: Fx, e: number, hums: number, left: number, alpha: number) {
  const q = fx.arcs.q, k = Model.scale[e]!, id = Model.id[e]!, seed = Model.seed[e]!, t = fx.time, wide = 0.13 + Math.min(Motion.radius[e]!, 0.8) * 0.66;
  const tall = (id === ModelId.Tollman || id === ModelId.Lockman || id === ModelId.Coalman ? 1.9 : id === ModelId.Osmer || id === ModelId.Hester ? 2.2 : id === ModelId.Wickhound || id === ModelId.Goose ? 0.75 : 1.35) * k;
  q[0] = lerp(Transform.px[e]!, Transform.x[e]!, alpha); q[1] = lerp(Transform.py[e]!, Transform.y[e]!, alpha); q[2] = lerp(Transform.pz[e]!, Transform.z[e]!, alpha);
  for (let s = 0; s < hums; s++) {
    const a = t * (31 + s * 5) + seed * 40 + s * 2.1, shake = Math.sin(a), other = Math.sin(a * 0.73 + 1.3), r = wide + s * 0.035 + shake * 0.022;
    q[3] = r - 0.05; q[4] = r + 0.016;
    q[5] = tall * (0.36 + 0.24 * (s % 3)) + (s > 2 ? 0.14 : 0) + other * 0.02;
    q[6] = 0.2 * shake + 0.1 * (s - 1); q[7] = 0.2 * other - 0.08 * (s - 1); q[8] = seed * 6 + s * 2.4 + t * (s & 1 ? 1.7 : -1.4);
    q[9] = left * (0.55 + 0.2 * hums + 0.2 * shake); q[10] = 0;
    fx.arcs.ring(GOLD);
  }
}

/** Leather round the bell: two dull green rings close about him, and a line on the floor that says how long it lasts. */
function muffledFrame(fx: Fx, left: number, t: number) {
  const q = fx.arcs.q, p = fx.parts;
  q[0] = fx.px; q[1] = fx.py; q[2] = fx.pz;
  for (let s = 0; s < 3; s++) {
    const a = t * 2.2 + s * 2.1, r = 0.78 + 0.03 * Math.sin(t * 9 + s);
    q[3] = r - 0.13; q[4] = r + 0.02; q[5] = 0.45 + s * 0.45 + 0.04 * Math.sin(a); q[6] = 0.12 * Math.sin(a); q[7] = 0.12 * Math.cos(a); q[8] = a * (s & 1 ? 1 : -1); q[9] = 0.85; q[10] = 0.25;
    fx.arcs.ring(VERDIGRIS);
  }
  fx.decals.push(D.Progress, fx.px, fx.py, fx.pz, 1.15, 0, 1, 0, VERDIGRIS, 0.75, 0.3, left, 0.2);
  fx.lights.hold(4003, fx.px, fx.py + 1.2, fx.pz, VERDIGRIS, 0.8, 3.5, LightFlag.NoShadow);
  owed[1] = owed[1]! + fx.dt * 9 * p.share;
  while (owed[1]! >= 1) { owed[1] = owed[1]! - 1; const a = rnd() * 6.283; p.spawn(scale, fx.px + Math.cos(a) * 0.8, fx.py + 0.3 + rnd() * 1.2, fx.pz + Math.sin(a) * 0.8, 0, 0.3, 0, 0.9); }
}

