/**
 * What only the Weir has: water that is walked in, broken and thrown, the Drowned and what runs off them, the net, the lines, the hands
 * round her hem, the sluices, and the river over Hester's floor. Reads `game/held.ts`, `game/water.ts` and the events; see events.ts for Net, Splash and Held.
 */
import { MAX_ENTITIES } from '../../core/ecs.ts';
import { Ev } from '../../core/events.ts';
import { lerp, saturate, smooth, TAU } from '../../core/math.ts';
import type { View } from '../../engine/view.ts';
import { Corpse, Fighter, Model, Transform } from '../../game/components.ts';
import { isBig } from '../../game/foes.ts';
import type { Game } from '../../game/game.ts';
import { held, hook, net, NetIs } from '../../game/held.ts';
import { ModelId, Side, SkillId } from '../../game/ids.ts';
import { waterAt } from '../../game/water.ts';
import { RIVER } from '../../world/kit.ts';
import { A, type Swing } from '../arcs.ts';
import { D } from '../decals.ts';
import type { Fx } from '../index.ts';
import type { Rgb } from '../palette.ts';
import { P, rnd, spread, type Spec } from '../particles.ts';
import { drop, dust, ironSpark, tollSweep } from '../recipes.ts';
import { S } from '../solids.ts';
import { makeNoise } from '../textures.ts';
import { Lines, Net } from './net.ts';
import { HESTER_MOVES } from '../../game/data/hester.ts';
import { Wave } from './wave.ts';

/** River water at night: what little light there is, and a green in it. */
export const FOAM: Rgb = [0.42, 0.55, 0.49];
const SPRAY: Rgb = [0.24, 0.36, 0.38], HANDS: Rgb = [0.34, 0.44, 0.38], ROPE: Rgb = [0.26, 0.21, 0.125], WET_WOOD: Rgb = [0.075, 0.066, 0.045], MOSS: Rgb = [0.045, 0.075, 0.04], BOARD: Rgb = [0.10, 0.078, 0.05], BLACK: Rgb = [0, 0, 0];
export const splash: Spec = { ...drop, color: [0.26, 0.46, 0.5], life: 0.8, size: 0.06, end: 0.035, gravity: 10, vary: 0.55 };
const drip: Spec = { ...splash, life: 0.42, size: 0.036, end: 0.026, gravity: 8 };
export const spray: Spec = { ...dust, color: SPRAY, life: 0.85, size: 0.42, end: 1.35, gravity: 0.8, drag: 2.4, cover: 0.3 };
/** What a mill wheel throws up: white where it goes in, and a mist that hangs over the race and comes across the wall. No lamp stands out there, so they carry the moon with them. */
const white: Spec = { kind: P.Spark, color: [0.30, 0.44, 0.39], life: 0.8, size: 0.05, end: 0.02, gravity: 9, stretch: 0.05, vary: 0.5 }, mist: Spec = { kind: P.Glow, color: [0.012, 0.019, 0.017], life: 1.9, size: 0.7, end: 2.6, gravity: -0.12, drag: 1.1, vary: 0.4 };
const fibre: Spec = { kind: P.Straw, color: [0.36, 0.28, 0.15], life: 0.75, size: 0.17, end: 0.13, gravity: 8, drag: 1.3, spin: 14, cover: 1, vary: 0.4 };
/** Water thrown up in a ring, as somebody comes through it. */
export const crown: Swing = { kind: A.Water, color: FOAM, gain: 0.75, cover: 0.7, from: 0, to: TAU, r0: 0.45, h0: 0, r1: 0.85, h1: 0.8, sweep: 0.01, linger: 0.42, tail: 50, grow: 0.9 };
/** Their arms, and what comes off them. */
const slap: Swing = { kind: A.Water, color: FOAM, gain: 0.9, cover: 0.55, from: 0.9, to: -0.9, r0: 0.55, h0: 1.2, r1: 1, h1: 0.8, sweep: 0.13, linger: 0.24, tail: 0.85 };
const boatHook: Swing = { ...tollSweep, color: [0.85, 0.95, 0.9], gain: 1.3 };
const hookWater: Swing = { kind: A.Water, color: FOAM, gain: 0.9, cover: 0.6, from: 1.6, to: -1.6, r0: 0.7, h0: 0, r1: 1, h1: 0.55, sweep: 0.2, linger: 0.4, tail: 0.6 };

/** From the axle of a mill wheel to the edge of its paddles, at size 1. */
const WHEEL = 4.4;
const PRINTS = 44, PRINT_LIFE = 4.5, PADDLES = 14, POURS = 4;
/** Half the way of a paddle over the floor, how high its axle hangs, and how long before and after it strikes it is seen. */
const REACH = 13, AXLE = 15.5, SWING = 0.46;
const TURN = Math.asin(REACH / AXLE);

/** One wave: how many of its warnings came, when the first and the second row land, and where its ends are. */
class Told { readonly v = new Float64Array(12); rows = 0; by = 0; broken = 1; wave!: Wave }

export class WeirFx {
  readonly net: Net; readonly lines = new Lines();
  private readonly fx: Fx;
  /** How wet each of them is, 0..1: what drips, and what their feet leave. */
  private readonly wet = new Float32Array(MAX_ENTITIES);
  private readonly fx_ = new Float32Array(PRINTS); private readonly fz = new Float32Array(PRINTS); private readonly fy = new Float32Array(PRINTS); private readonly fa = new Float32Array(PRINTS); private readonly fr = new Float32Array(PRINTS); private readonly fAge = new Float32Array(PRINTS).fill(99); private readonly fWet = new Float32Array(PRINTS); private fNext = 0;
  /** The net: 0 turned, 1 how long it is over (or lying), 2 torn since (-1: not), 3 jerk, 4 lying since (-1), 5 the reeling, 6-8 where the thrower's hand was. */
  private readonly s = new Float32Array([0, 0, -1, 0, -1, 0, 0, 0, 0]);
  private readonly at = new Float32Array(3);
  /** The hands: how far they have closed. */
  private grip = 0;
  /** The waves, as their warnings said. The second is only there when two cross. */
  private readonly waves: readonly [Told, Told] = [new Told(), new Told()];
  // Paddles on their way: near end of the lane, its way, when it strikes.
  private readonly pOn = new Uint8Array(PADDLES); private readonly px = new Float32Array(PADDLES); private readonly pz = new Float32Array(PADDLES); private readonly pdx = new Float32Array(PADDLES); private readonly pdz = new Float32Array(PADDLES); private readonly pw = new Float32Array(PADDLES); private readonly pAt = new Float64Array(PADDLES); private pNext = 0;
  /** Sluices that have just gone down: where, and how long the river still pours through. */
  private readonly gx = new Float32Array(POURS); private readonly gz = new Float32Array(POURS); private readonly gLeft = new Float32Array(POURS); private gNext = 0;

  constructor(fx: Fx, v: View) {
    this.fx = fx;
    const noise = makeNoise();
    this.net = new Net(noise); this.waves[0].wave = new Wave(noise); this.waves[1].wave = new Wave(noise);
    this.net.add(v.scene); this.lines.add(v.scene); for (const w of this.waves) w.wave.add(v.scene);
  }
  clear() {
    this.wet.fill(0); this.fAge.fill(99); this.s.fill(0); this.s[2] = this.s[4] = -1; this.grip = 0; for (const w of this.waves) { w.rows = 0; w.broken = 1; } this.pOn.fill(0); this.gLeft.fill(0);
  }

  /** Rings, a crown of water, and drops: somebody came through it, or something fell in. */
  burst(x: number, y: number, z: number, size: number) {
    const fx = this.fx, p = fx.parts;
    fx.arcs.play(crown, x, y - 0.05, z, rnd() * TAU, size);
    fx.stamp(D.Ripple, x, y, z, 2.7 * size, 0, 1, 1, FOAM, 0.9, 0.5, 1.3);
    p.ring(splash, 15 * size, x, y + 0.2, z, 0.3 * size, 1.9, 4.4, 1.05); p.burst(splash, 9 * size, x, y + 0.5, z, 0.2, 1.1, 3.4); p.ring(spray, 5, x, y + 0.25, z, 0.35, 0.9, 0.6, 0.9 * size);
  }

  event(g: Game, i: number): boolean {
    const b = g.events, fx = this.fx, p = fx.parts, s = this.s, x = b.x[i]!, z = b.z[i]!, e = b.a[i]!;
    switch (b.type[i]) {
      case Ev.Splash: {
        const y = e >= 0 ? Math.max(0, Transform.y[e]!) : 0;
        if (e >= 0) this.wet[e] = 1;
        if (b.c[i] === 0) { this.burst(x, y, z, 1); break; }
        // Out of a dry floor: boards go up, and the river comes with it.
        fx.solids.chips(BOARD, 0, 9, x, y + 0.15, z, y, 0, 0, 2.2, 4.2, 0.17, 2.6); p.ring(dust, 9, x, y + 0.15, z, 0.3, 1.6, 0.6, 0.9); p.burst(splash, 9, x, y + 0.2, z, 0.2, 1.2, 3);
        fx.stamp(D.Cracks, x, y, z, 1.15, 0, 1, 0, BLACK, 0, 0.9, 6); fx.stamp(D.Print, x, y, z, 1.1, 0, 1, 0, FOAM, 1, 0.7, 6);
        break;
      }
      case Ev.Net: this.netted(g, i); break;
      case Ev.Held: {
        if (b.c[i] === 1) { this.grip = Math.min(this.grip, 0.25); p.burst(splash, 6, x, 0.4, z, 0.4, 1.2, 1.4); if (waterAt(g, x, z) > 0.15) fx.stamp(D.Ripple, x, 0, z, 1.9, 0, 1, 0.4, FOAM, 0.7, 0.3, 0.9); }
        else if (b.v[i] === 0) { p.ring(splash, 12, x, 0.25, z, 0.5, 2.3, 1.8, 0.9); fx.stamp(D.Shock, x, 0, z, 1.7, 0, 1, 0.25, FOAM, 0.6, 0.1, 0.35); }
        break;
      }
      case Ev.GateOpen: {
        const n = this.gNext; this.gNext = (n + 1) % POURS; this.gx[n] = x; this.gz[n] = z; this.gLeft[n] = 2.6;
        fx.arcs.play(crown, x, 0, z, 0, 2.3); fx.stamp(D.Ripple, x, 0, z, 5, 0, 1, 1, FOAM, 0.9, 0.5, 1.8); p.ring(splash, 34, x, 0.3, z, 1, 3.4, 4.6, 1.2); p.ring(spray, 14, x, 0.3, z, 1, 2, 1, 1.3);
        break;
      }
      case Ev.Step: this.step(g, i); break;
      case Ev.Telegraph: this.told(g, i); return false;
      case Ev.TelegraphEnd: if (e >= 0 && !g.world.has(e, Corpse)) { const by = g.world.ref(e); for (let k = 0; k < 2; k++) { const w = this.waves[k]!; if (w.by === by && g.time < w.v[8]! - 0.1) w.broken = 0; } for (let k = 0; k < PADDLES; k++) if (this.pOn[k] && g.time < this.pAt[k]! - SWING) this.pOn[k] = 0; } return false;
      case Ev.Death: {
        // A coat full of river, let go of.
        const m = b.c[i]!, wet = waterAt(g, x, z);
        if (e !== g.player && wet > 0.15) { const air = fx.lands(e), k = isBig(m) ? 1.6 : 1, lx = x + b.dx[i]! * 0.4, lz = z + b.dz[i]! * 0.4; p.ring(splash, 12 * k, lx, 0.15, lz, 0.35 * k, 1.5, 2.2, 1, air); fx.stamp(D.Ripple, lx, 0, lz, 1.7 * k, b.dx[i]!, b.dz[i]!, 1, FOAM, 0.7, 0.4, 1.3, air); }
        if (m === ModelId.Drowned || m === ModelId.Eelwife || m === ModelId.Lockman) { const k = m === ModelId.Lockman ? 1.7 : 1; p.burst(splash, 13 * k, x, 0.9 * k, z, 0.25, 1.6, 1.6, b.dx[i]! * 1.6, b.dz[i]! * 1.6); fx.stamp(waterAt(g, x, z) > 0.15 ? D.Ripple : D.Print, x, 0, z, 1.25 * k, b.dx[i]! || 0.6, b.dz[i]! || 0.8, 0.4, FOAM, 0.8, 0.65, waterAt(g, x, z) > 0.15 ? 1.4 : 5); }
        return false;
      }
      default: return false;
    }
    void s;
    return true;
  }

  /** Whoever comes out of the water leaves it on the stones for a while. */
  private step(g: Game, i: number) {
    const b = g.events, e = b.a[i]!, x = b.x[i]!, z = b.z[i]!, fx = this.fx;
    if (e < 0) return;
    const deep = waterAt(g, x, z), rot = Transform.rot[e]!, s = Math.sin(rot), c = Math.cos(rot), heavy = b.v[i]!, side = (b.c[i]! === 0 ? 1 : -1) * (heavy >= 1.5 ? 0.3 : 0.13);
    if (deep > 0.15) {
      this.wet[e] = 1;
      fx.parts.burst(drip, heavy >= 1.5 ? 9 : 2, x + c * side, 0.06, z - s * side, 0.08, 0.7, heavy >= 1.5 ? 2.6 : 1.5, s * 0.8, c * 0.8, heavy >= 1.5 ? 1.7 : 1.2);
      if (heavy >= 1.5) fx.stamp(D.Ripple, x, 0, z, 1.8, 0, 1, 0.3, FOAM, 0.6, 0.25, 1);
      return;
    }
    if (heavy >= 1.5) fx.parts.ring(dust, 3, x, Transform.y[e]! + 0.1, z, 0.3, 0.8, 0.1, 0.55);
    if (this.wet[e]! < 0.12) return;
    const n = this.fNext; this.fNext = (n + 1) % PRINTS;
    this.fx_[n] = x + c * side; this.fz[n] = z - s * side; this.fy[n] = Transform.y[e]!; this.fa[n] = rot + (b.c[i]! === 0 ? 0.16 : -0.16); this.fr[n] = heavy >= 1.5 ? 0.3 : 0.19; this.fAge[n] = 0; this.fWet[n] = this.wet[e]!;
  }

  private netted(g: Game, i: number) {
    const b = g.events, fx = this.fx, p = fx.parts, s = this.s, x = b.x[i]!, z = b.z[i]!;
    switch (b.c[i]) {
      case 0: s[0] = 0; s[1] = 0; s[2] = s[4] = -1; s[3] = 0; p.burst(drip, 8, net.fromX, 1.6, net.fromZ, 0.2, 1.5, 0.8, b.dx[i]! * 3, b.dz[i]! * 3); break;
      case 1: s[1] = 0; s[3] = 1; p.ring(splash, 14, x, 0.9, z, 0.6, 1.4, 0.8, 0.8); p.ring(dust, 5, x, 0.15, z, 0.9, 1, 0.2, 0.7); fx.stamp(D.Shock, x, 0, z, 2, 0, 1, 0.25, FOAM, 0.6, 0.2, 0.35); break;
      case 2: s[4] = 0; s[1] = 0; if (waterAt(g, x, z) > 0.15) fx.stamp(D.Ripple, x, 0, z, 2.2, 0, 1, 0.5, FOAM, 0.8, 0.3, 1); else p.ring(dust, 6, x, 0.12, z, 0.7, 1.3, 0.2, 0.7); p.ring(splash, 8, x, 0.12, z, 0.7, 1.4, 1.4, 0.8); break;
      case 3: s[3] = 1; s[5] = 1; p.burst(splash, 9, x, 0.2, z, 0.3, 0.8, 1.4, b.dx[i]! * 2.6, b.dz[i]! * 2.6); break;
      case 4: s[3] = 1; p.burst(fibre, 12, x, 1.15, z, 0.35, 2.4, 1.8); p.spawn(ironSpark, x, 1.2, z, 0, 1, 0); fx.stamp(D.Shock, x, 0, z, 1.5, 0, 1, 0.2, FOAM, 0.5, 0, 0.25); break;
      case 5: s[2] = 0; p.burst(fibre, 30, x, 1.0, z, 0.5, 3.4, 2.6); p.ring(splash, 12, x, 0.7, z, 0.5, 2.6, 1.6, 0.8); fx.stamp(D.Shock, x, 0, z, 2.6, 0, 1, 0.22, FOAM, 0.8, 0.1, 0.4); break;
    }
  }

  /** What Hester's warnings say about the water that is coming. */
  private told(g: Game, i: number) {
    const b = g.events, skill = b.b[i]!, x = b.x[i]!, z = b.z[i]!, dx = b.dx[i]!, dz = b.dz[i]!, long = b.v[i]!, lands = g.time + b.w[i]!;
    if (skill === SkillId.HesterWheel) {
      const n = this.pNext; this.pNext = (n + 1) % PADDLES;
      this.pOn[n] = 1; this.px[n] = x + dx * long * 0.5; this.pz[n] = z + dz * long * 0.5; this.pdx[n] = dx; this.pdz[n] = dz; this.pw[n] = b.y[i]!; this.pAt[n] = lands;
      return;
    }
    if (skill !== SkillId.HesterWave) return;
    const by = b.a[i]! >= 0 ? g.world.ref(b.a[i]!) : 0;
    // Its rows come one after another in the same step: the first two are the two halves of the first, the third says which way it goes and how fast.
    // All the rows of one, and then still more: another one crosses it.
    const one = this.waves[0], w = one.rows >= HESTER_MOVES.wave.rows * 2 && g.time <= one.v[9]! ? this.waves[1] : one, v = w.v;
    if (w.rows === 0 || g.time > v[9]!) { w.rows = 0; v[9] = g.time + 0.05; w.by = by; w.broken = 1; }
    const n = w.rows++;
    if (n === 0) { v[0] = x; v[1] = z; v[2] = dx; v[3] = dz; v[4] = long; v[7] = lands; }
    else if (n === 1) { v[5] = (x - v[0]!) * v[2]! + (z - v[1]!) * v[3]!; v[6] = long; }
    else if (n === 2) { const wx = x - v[0]!, wz = z - v[1]!, d = Math.max(0.01, Math.sqrt(wx * wx + wz * wz)); v[10] = d / Math.max(0.02, lands - v[7]!); w.wave.floor.value.set(v[0]! + v[2]! * v[5]! * 0.5, wx / d, v[1]! + v[3]! * v[5]! * 0.5, wz / d); }
    v[8] = lands;
  }

  /** What a blow of one of these looks like. True when it was one of theirs. */
  blow(g: Game, skill: number, who: number, x: number, y: number, z: number, dx: number, dz: number, r: number): boolean {
    const fx = this.fx, p = fx.parts, yaw = Math.atan2(dx, dz);
    switch (skill) {
      case SkillId.DrownedSlap: fx.smear(slap, x, y, z, yaw, r, who); p.burst(splash, 6, x + dx * r * 0.6, y + 0.9, z + dz * r * 0.6, 0.25, 1.4, 0.8, dx * 1.6, dz * 1.6); return true;
      case SkillId.DrownedHold: p.burst(splash, 8, x + dx * r * 0.5, y + 0.8, z + dz * r * 0.5, 0.35, 1.2, 0.8, dx, dz); return true;
      case SkillId.HookSweep: case SkillId.HookBlow: {
        const wet = waterAt(g, x + dx * r * 0.7, z + dz * r * 0.7) > 0.15;
        fx.smear(boatHook, x, y, z, yaw, r, who); if (wet) fx.smear(hookWater, x, y, z, yaw, r, who);
        for (let s = 0; s < 14 * p.share; s++) { const a = yaw + spread(1.4), q = Math.sin(a), c = Math.cos(a); p.spawn(wet ? splash : drip, x + q * r * 0.85, y + 0.15, z + c * r * 0.85, q * 1.8 + c * 2, 1.4 + rnd() * 1.6, c * 1.8 - q * 2, 1.2, rnd() * 0.1); }
        return true;
      }
      case SkillId.HookPull: for (let d = 0.8; d < r; d += 0.5) p.spawn(splash, x + dx * d + spread(0.2), y + 0.2, z + dz * d + spread(0.2), dx * 2 + spread(0.6), 1.2 + rnd() * 1.3, dz * 2 + spread(0.6), 0.9, d * 0.012); p.burst(ironSpark, 6, x + dx * r, y + 0.4, z + dz * r, 0.05, 3, 1.5); return true;
      default: return false;
    }
  }

  /** What runs off somebody who stands at (x, z). Called for whoever is in the picture. */
  /** `at` is where it stands. Numbers handed over one by one would each become an object, for each of the dead in each frame. */
  body(g: Game, e: number, at: Float32Array) {
    const fx = this.fx, x = at[0]!, y = at[1]!, z = at[2]!, k = Model.scale[e]!, model = Model.id[e]!, drowned = model === ModelId.Drowned || model === ModelId.Lockman, w = this.wet;
    if (Model.hidden[e] || Fighter.side[e] === undefined) return;
    if (waterAt(g, x, z) > 0.3) w[e] = Math.max(w[e]!, 0.9); else w[e] = Math.max(drowned ? 0.45 : 0, w[e]! - fx.dt / 5);
    if (w[e]! > 0.2 && rnd() < fx.dt * (Fighter.side[e] === Side.Dead ? 9 : 5) * w[e]! * fx.parts.share) fx.parts.spawn(drip, x + spread(0.3 * k), y + (0.35 + rnd() * 0.7) * k, z + spread(0.3 * k), 0, 0, 0, 1);
  }

  private hand(v: View, e: number, bone: 'handL' | 'handR' | 'weapon', up: number, alpha: number) {
    const at = this.at;
    if (v.crowd && v.crowd.socket(e, bone, at)) return;
    at[0] = lerp(Transform.px[e]!, Transform.x[e]!, alpha); at[1] = Transform.y[e]! + up; at[2] = lerp(Transform.pz[e]!, Transform.z[e]!, alpha);
  }

  private throwing(v: View, g: Game, alpha: number, warm: boolean) {
    const fx = this.fx, dt = fx.dt, s = this.s, n = this.net, now = g.time - (1 - alpha) / 60, by = net.by !== 0 ? g.world.deref(net.by) : -1, at = n.at.value, way = n.way.value, how = n.how.value, q = this.lines.q;
    s[3] = Math.max(0, s[3]! - dt * 2.6); s[5] = Math.max(0, s[5]! - dt * 2.2);
    let seen = false, slack = 0.25;
    if (net.state === NetIs.Flying) {
      const t = saturate((now - net.thrown) / Math.max(0.05, net.lands - net.thrown)), dx = net.x - net.fromX, dz = net.z - net.fromZ, d = Math.max(0.01, Math.sqrt(dx * dx + dz * dz));
      s[0] = s[0]! + dt * 7; seen = true;
      at.set(net.fromX + dx * t, 1.6 + Math.sin(t * Math.PI) * 0.7 + 0.25 * t, net.fromZ + dz * t); way.set(dx / d, s[0]!, dz / d, smooth(0, 0.55, t)); how.set(smooth(0.86, 1, t) * 0.6, 0, 0, 0);
      fx.decals.push(D.Dark, at.x, 0, at.z, 0.5 + 1.1 * way.w, 0, 1, 0, BLACK, 0, 0.55, 0, 0);
      if (rnd() < dt * 50 * fx.parts.share) fx.parts.spawn(drip, at.x + spread(0.8), at.y + spread(0.5), at.z + spread(0.8), dx / d * 3, 0, dz / d * 3, 1);
    } else if (net.state === NetIs.Over) {
      s[1] = s[1]! + dt; seen = true; s[4] = s[2] = -1; slack = 0.05 + 0.35 * (1 - s[5]!);
      at.set(fx.px, fx.py, fx.pz); way.w = 1; how.set(smooth(-0.02, 0.09, s[1]!) * 0.4 + 0.6, 0, net.cuts < 2 ? 0.28 : 0, s[3]!);
    } else if (s[2]! >= 0) {
      s[2] = s[2]! + dt * 2.1; seen = s[2]! < 1; how.set(1, 0, 0.28 + 0.72 * s[2]!, 0); if (!seen) s[2] = -1;
    } else if (s[4]! >= 0) {
      // Nobody in it: it lies there, and then goes home along its line.
      s[4] = s[4]! + dt; const t = s[4]!; seen = t < 1.5; how.set(1, smooth(0, 0.22, t), 0, 0); at.y = 0;
      if (t > 0.6 && s[6] !== 0) { const k = Math.min(1, dt * 3.2); at.x += (s[6]! - at.x) * k; at.z += (s[8]! - at.z) * k; }
      if (!seen) s[4] = -1; slack = 0.1;
    }
    n.mesh.visible = seen || warm;
    if (warm && !seen) at.set(0, -60, 0);
    if (seen && s[2]! < 0) {
      // Its line, from whoever threw it.
      if (by >= 0 && !g.world.has(by, Corpse)) { this.hand(v, by, 'handL', 1.2, alpha); s[6] = this.at[0]!; s[7] = this.at[1]!; s[8] = this.at[2]!; }
      else if (s[4]! < 0) return;
      q[0] = s[6]!; q[1] = s[7]!; q[2] = s[8]!; q[3] = at.x; q[4] = net.state === NetIs.Over ? 1.15 : at.y + 0.06; q[5] = at.z; q[6] = slack; q[7] = 0.032; q[8] = s[3]! * 0.05;
      this.lines.put(ROPE);
    }
  }

  private hooked(v: View, g: Game, alpha: number) {
    const e = hook.by !== 0 ? g.world.deref(hook.by) : -1;
    if (e < 0) return;
    const fx = this.fx, q = this.lines.q;
    this.hand(v, e, 'handL', 1.6, alpha);
    q[0] = this.at[0]!; q[1] = this.at[1]!; q[2] = this.at[2]!; q[3] = fx.px; q[4] = fx.py + 1.0; q[5] = fx.pz; q[6] = 0; q[7] = 0.038; q[8] = 0.045 * Math.sin(fx.time * 47);
    this.lines.put(ROPE);
    // She is drawn over the floor: it sprays from her heels.
    if (rnd() < fx.dt * 60 * fx.parts.share) fx.parts.spawn(waterAt(g, fx.px, fx.pz) > 0.15 ? splash : dust, fx.px + spread(0.25), fx.py + 0.1, fx.pz + spread(0.25), spread(1), 1.6, spread(1), 0.7);
  }

  private gripping(g: Game) {
    const fx = this.fx, n = held.count;
    this.grip = n > 0 ? Math.min(1, this.grip + fx.dt * 4.5) : Math.max(0, this.grip - fx.dt * 7);
    if (this.grip <= 0.01) return;
    if (n > 0) this.hands = n;
    const pull = Math.sin(fx.time * 9) * 0.05, on = Math.min(1, this.grip * 1.6);
    fx.over.push(D.Grip, fx.px, fx.py, fx.pz, 1.3, 0, 1, this.hands, HANDS, 1, on, saturate(this.grip * 0.95 + pull), 0.13, 1);
    if (n > 0 && rnd() < fx.dt * 16 * fx.parts.share) { const a = rnd() * TAU; fx.parts.spawn(drip, fx.px + Math.cos(a) * 0.8, 0.1, fx.pz + Math.sin(a) * 0.8, -Math.cos(a), 1.5, -Math.sin(a), 1.2); }
    void g;
  }
  private hands = 1;

  /** A wall of water, exactly where its warnings land: the crest is over the middle of a row when that row strikes. */
  private crossing(g: Game, alpha: number, warm: boolean, told: Told) {
    const v = told.v, w = told.wave, fx = this.fx, p = fx.parts, now = g.time - (1 - alpha) / 60;
    const on = told.rows > 2 && told.broken > 0 && now > v[7]! - 0.55 && now < v[8]! + 0.4;
    w.mesh.visible = on || warm;
    if (!on) { if (warm) w.how.value.set(0, 0, 0, 1); return; }
    const f = w.floor.value, speed = v[10]!, from = speed * (now - v[7]!), all = speed * (v[8]! - v[7]!);
    // Across runs along (v2, v3); the shader counts it along (dz, -dx) of its way.
    const flip = v[2]! * f.w - v[3]! * f.y > 0 ? 1 : -1, half = Math.abs(v[5]!) * 0.5, a = half + v[4]!, b = half + v[6]!;
    const high = smooth(-0.5, -0.12, now - v[7]!) * smooth(all + 5.2, all + 1.4, from);
    w.how.value.set(from, high, 0, half); w.ends.value.set(flip > 0 ? -b : -a, flip > 0 ? a : b, fx.time, 0);
    // Spray torn off its crest, foam where it stands on the dry way's edge.
    const n = fx.dt * 260 * p.share * high;
    for (let i = 0; i < n || (i < n + 1 && rnd() < n - i); i++) {
      const u = lerp(w.ends.value.x, w.ends.value.y, rnd()); if (Math.abs(u) < half + 0.4) continue;
      const x = f.x + f.w * u + f.y * (from + 0.2), z = f.z - f.y * u + f.w * (from + 0.2);
      p.spawn(splash, x, 0.7 + rnd() * 0.45, z, f.y * 7 + spread(1), 1.4 + rnd() * 1.6, f.w * 7 + spread(1), 0.95);
      if (i % 6 === 0) p.spawn(spray, x, 0.7, z, f.y * 5, 0.6, f.w * 5, 0.8);
    }
  }

  /** The wheel comes over the floor: its shadow first, then a paddle the width of the lane. */
  private paddles(g: Game, alpha: number) {
    const fx = this.fx, so = fx.solids, p = fx.parts, now = g.time - (1 - alpha) / 60, q = so.q;
    for (let i = 0; i < PADDLES; i++) {
      if (!this.pOn[i]) continue;
      const t = now - this.pAt[i]!, dx = this.pdx[i]!, dz = this.pdz[i]!, half = this.pw[i]!;
      if (t > SWING * 0.95) { this.pOn[i] = 0; continue; }
      if (t < -1) continue;
      // The shadow runs ahead of the board, darker the lower that hangs.
      const lead = (t + 0.13) / SWING, sh = Math.sin(Math.max(-1, Math.min(1, lead)) * TURN) * AXLE, dark = t < -SWING ? smooth(-1, -SWING, t) * 0.55 : 0.55 + 0.3 * (1 - Math.min(1, Math.abs(lead)));
      if (lead < 0.95) fx.decals.push(D.Dark, this.px[i]! + dx * sh, 0, this.pz[i]! + dz * sh, half * 1.5, 0, 1, 0, BLACK, 0, dark, 0, 0);
      if (t < -SWING) continue;
      const a = (t / SWING) * TURN, w = Math.sin(a) * AXLE, h = AXLE - Math.cos(a) * AXLE, yaw = Math.atan2(dx, dz), x = this.px[i]! + dx * w, z = this.pz[i]! + dz * w;
      // Three boards one over the other, and the two arms that hold them. Their turn is that of the lane and then that of the wheel, as one axis.
      const cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2), cp = Math.cos(-a / 2), sp = Math.sin(-a / 2), qw = cy * cp, qx = cy * sp, qy = sy * cp, qz = -sy * sp, l = Math.max(1e-4, Math.sqrt(qx * qx + qy * qy + qz * qz)), rot = 2 * Math.atan2(l, qw);
      const ux = -Math.sin(a) * dx, uy = Math.cos(a), uz = -Math.sin(a) * dz, sx = dz, sz = -dx;
      q[6] = l > 2e-4 ? qx / l : 0; q[7] = l > 2e-4 ? qy / l : 1; q[8] = l > 2e-4 ? qz / l : 0; q[10] = 0; q[11] = rot;
      for (let k = 0; k < 3; k++) { const up = 0.32 + k * 0.6; q[0] = x + ux * up; q[1] = h + uy * up; q[2] = z + uz * up; q[3] = half * 0.94; q[4] = 0.28; q[5] = 0.075; q[9] = 1.1 - k * 0.12; q[12] = 0.2 + k * 0.3; so.put(S.Plank, k === 0 ? MOSS : WET_WOOD); }
      for (let k = -1; k <= 1; k += 2) { const up = 2.1; q[0] = x + ux * up + sx * half * 0.62 * k - dx * 0.12; q[1] = h + uy * up; q[2] = z + uz * up + sz * half * 0.62 * k - dz * 0.12; q[3] = 0.13; q[4] = 2.1; q[5] = 0.13; q[9] = 1; q[12] = 0.5; so.put(S.Plank, WET_WOOD); }
      // The water it drives before it, and what falls off it.
      if (h < 3.2) for (let k = 0; k < fx.dt * 420 * p.share; k++) { const o = spread(half * 0.95); p.spawn(splash, x + dx * 0.4 + dz * o, 0.1, z + dz * 0.4 - dx * o, dx * (9 + rnd() * 6), 2 + rnd() * 3.4, dz * (9 + rnd() * 6), 1.15); if (k % 5 === 0) p.spawn(spray, x + dz * o, 0.3, z - dx * o, dx * 6, 0.8, dz * 6, 1.05); }
      for (let k = 0; k < fx.dt * 70 * p.share; k++) { const o = spread(half * 0.9); p.spawn(drip, x + dz * o, h + 0.2, z - dx * o, dx * 3, 0, dz * 3, 1.6); }
    }
  }

  private pours() {
    const fx = this.fx, p = fx.parts;
    for (let i = 0; i < POURS; i++) {
      if (this.gLeft[i]! <= 0) continue;
      const k = Math.min(1, (this.gLeft[i] = this.gLeft[i]! - fx.dt) * 0.8);
      for (let n = 0; n < fx.dt * 150 * p.share * k; n++) { const a = rnd() * TAU, r = 1.2 + rnd() * 0.8, c = Math.cos(a), s = Math.sin(a); p.spawn(rnd() < 0.8 ? splash : spray, this.gx[i]! + c * r, 0.15, this.gz[i]! + s * r, c * 2.6, 1 + rnd() * 2.2, s * 2.6, 1.1); }
      if (rnd() < fx.dt * 3) fx.stamp(D.Ripple, this.gx[i]! + spread(1), 0, this.gz[i]! + spread(1), 3, 0, 1, 0.8, FOAM, 0.6 * k, 0.3, 1.2);
    }
  }

  /** Where the wheels turn: x, z, which way the rim runs there, how big, and how high the axle hangs. Read out of the plan once. */
  private readonly wheels: number[] = []; private plan: Game['dungeon'] | null = null;
  private find(g: Game) {
    const d = g.dungeon, P = d.pieces, id = d.pieceNames.indexOf('great_wheel'); this.plan = d; this.wheels.length = 0;
    // Its axle lies along z at rot 0, so its rim runs along x.
    for (let i = 0; i < P.count; i++) if (P.piece[i] === id) this.wheels.push(P.x[i]!, P.z[i]!, Math.cos(P.rot[i]!), -Math.sin(P.rot[i]!), P.scale[i]!, P.y[i]!);
  }
  /** A mill wheel at work: white water where the paddles go in and come out, what runs off them on the way up, and mist over all of it. */
  private mill(g: Game) {
    if (this.plan !== g.dungeon) this.find(g);
    if (g.level.state === 'ended') return;
    const w = this.wheels, fx = this.fx, p = fx.parts, much = g.level.bossPhase >= 2 ? 1.8 : 1;
    for (let i = 0; i < w.length; i += 6) {
      const x = w[i]!, z = w[i + 1]!, dx = w[i + 2]!, dz = w[i + 3]!, k = w[i + 4]!, axle = w[i + 5]!, ox = fx.px - x, oz = fx.pz - z;
      if (ox * ox + oz * oz > 19 * 19) continue;
      const R = WHEEL * k, dip = Math.min(R * 0.98, Math.max(0.2, axle - RIVER)), at = Math.sqrt(R * R - dip * dip), n = fx.dt * 380 * p.share * much;
      for (let j = 0; j < n || (j < n + 1 && rnd() < n - j); j++) {
        const side = rnd() < 0.62 ? 1 : -1, u = side * (at + spread(0.5)), o = spread(0.75 * k), X = x + dx * u + dz * o, Z = z + dz * u - dx * o, out = side * (0.8 + rnd() * 1.9);
        if (j % 9 === 0) p.spawn(mist, X, RIVER + 0.4, Z, dx * out * 0.4 + 0.5, 1.1 + rnd() * 1.1, dz * out * 0.4 + 0.5, 1);
        else p.spawn(white, X, RIVER + 0.1, Z, dx * out + spread(0.6), 2.6 + rnd() * 3.2, dz * out + spread(0.6), 1.1);
      }
      if (rnd() < fx.dt * 55 * p.share) { const a = 0.4 + rnd() * 2.2, o = spread(0.75 * k); p.spawn(white, x + dx * Math.cos(a) * R + dz * o, axle + Math.sin(a) * R, z + dz * Math.cos(a) * R - dx * o, 0, 0, 0, 1.5); }
    }
  }

  frame(v: View, g: Game, alpha: number, warm: boolean) {
    const fx = this.fx, dt = fx.dt, d = fx.decals.q;
    this.lines.begin(); this.net.begin();
    for (let i = 0; i < PRINTS; i++) {
      const a = this.fAge[i]!; if (a > PRINT_LIFE) continue;
      this.fAge[i] = a + dt;
      const r = this.fr[i]!; d[0] = this.fx_[i]!; d[1] = this.fy[i]!; d[2] = this.fz[i]!; d[3] = r; d[4] = Math.sin(this.fa[i]!); d[5] = Math.cos(this.fa[i]!); d[6] = 0; d[7] = 1; d[8] = 0.62 * this.fWet[i]! * (1 - a / PRINT_LIFE); d[9] = 0; d[10] = i * 0.17; d[11] = 1;
      fx.decals.lay(D.Print, FOAM);
    }
    this.throwing(v, g, alpha, warm); this.hooked(v, g, alpha); this.gripping(g); this.crossing(g, alpha, warm, this.waves[0]); this.crossing(g, alpha, warm, this.waves[1]); this.paddles(g, alpha); this.pours(); this.mill(g);
    if (warm) { const q = this.lines.q; q.fill(0); q[1] = q[4] = -60; q[3] = 1; q[7] = 0.01; this.lines.put(ROPE); }
    this.lines.end(warm); this.net.end();
  }
}
