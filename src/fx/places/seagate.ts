/**
 * What the Sea Gate looks like: three leaves that go up as their capstans go round, the tide with its line of foam, fish on the stones, and the
 * whole sea going out at once. Reads `sea` (game/jobs/gate.ts) and Ev.Job with GateDoes; the water itself is engine/water.ts.
 */
import { Vector4 } from 'three/webgpu';
import { Ev } from '../../core/events.ts';
import { lerp, saturate, smooth, TAU } from '../../core/math.ts';
import type { View } from '../../engine/view.ts';
import { Fighter, Model, Transform } from '../../game/components.ts';
import { SEAGATE as K } from '../../game/data/jobs2.ts';
import type { Game } from '../../game/game.ts';
import { depth, GateDoes as Does, Lies, sea as G, Tide } from '../../game/jobs/gate.ts';
import type { Query } from '../../core/ecs.ts';
import { D } from '../decals.ts';
import type { Fx } from '../index.ts';
import { Props } from '../nights/props.ts';
import type { Rgb } from '../palette.ts';
import { P, rnd, spread, type Spec } from '../particles.ts';
import { flash, goldMote, ironSpark, mote } from '../recipes.ts';
import { S } from '../solids.ts';
import { makeNoise } from '../textures.ts';
import { fishGeometry, footGeometry, leafGeometry, sluiceGeometry, stoneGeometry, wheelGeometry } from './gateart.ts';
import { Wave } from './wave.ts';
import { crown, FOAM, splash, spray } from './weir.ts';

const WHITE: Rgb = [1, 1, 1], LAMP: Rgb = [2.0, 0.95, 0.30], SEA: Rgb = [0.30, 0.85, 1.05], CLOTH: Rgb = [0.24, 0.15, 0.09], MOON: Rgb = [0.55, 0.80, 0.95], BACK: Rgb = [1.5, 0.30, 0.10];
/** White water, thrown high, and what is left of it in the air. */
const lash: Spec = { kind: P.Drop, color: [0.55, 0.70, 0.72], life: 1.1, size: 0.045, end: 0.02, gravity: 11, drag: 0.5, vary: 0.6, soft: 0.06 };
const cloud: Spec = { ...spray, color: [0.30, 0.46, 0.53], life: 1.9, size: 0.8, end: 2.9, gravity: 0.5, drag: 1.5, cover: 0.25 };
const mist: Spec = { kind: P.Smoke, color: [0.26, 0.34, 0.38], life: 5, size: 1.6, end: 4.2, gravity: -0.02, drag: 0.6, cover: 0.10, wobble: 0.3, soft: 1 };
const glitter: Spec = { ...mote, color: [0.7, 1.05, 1.2], life: 1.8, size: 0.03, gravity: -0.3 };
/** How far a leaf goes up when it is round, and in the end. */
const RISES = 1.5, FLIES = 4.6;

export class SeaGateFx {
  private readonly fx: Fx; private readonly wave: Wave;
  private readonly leaves: Props; private readonly sluice: Props; private readonly wheels: Props; private readonly feet: Props; private readonly stone: Props; private readonly fish: Props;
  /** By wheel: how far round it is drawn, how high its leaf hangs, how fast it shook lately. */
  private readonly round = new Float32Array(3); private readonly lift = new Float32Array(3); private readonly shook = new Float32Array(3);
  private readonly owed = new Float32Array(4); private crossed = 0; private people!: Query;

  constructor(fx: Fx, v: View) {
    this.fx = fx;
    const noise = makeNoise();
    this.wave = new Wave(noise); this.wave.add(v.scene);
    this.leaves = new Props('fx leaves', leafGeometry(), 3, noise, true); this.sluice = new Props('fx sluice', sluiceGeometry(), 1, noise, true); this.wheels = new Props('fx capstans', wheelGeometry(), 3, noise, true);
    this.feet = new Props('fx capstan feet', footGeometry(), 3, noise, false); this.stone = new Props('fx high stone', stoneGeometry(), 1, noise, true); this.fish = new Props('fx fish', fishGeometry(), G.is.length, noise, true);
    for (const p of [this.leaves, this.sluice, this.wheels, this.feet, this.stone, this.fish]) p.add(v.scene);
  }
  attach(g: Game) { this.round.fill(0); this.lift.fill(0); this.shook.fill(0); this.owed.fill(0); this.crossed = 0; this.people = g.world.query(Fighter, Model, Transform); }

  event(g: Game, i: number): boolean {
    const b = g.events; if (b.type[i] !== Ev.Job || b.c[i]! < Does.Round) return false;
    const fx = this.fx, p = fx.parts, x = b.x[i]!, z = b.z[i]!, n = b.b[i]!, y = depth();
    switch (b.c[i]) {
      case Does.Clicks: p.burst(ironSpark, 3, x, 1.0, z, 0.35, 1.4, 1.2); this.shook[n] = 1; return true;
      case Does.TurnedBack: p.burst(ironSpark, 2, x, 1.0, z, 0.35, 1, 0.8); this.shook[n] = 1; return true;
      case Does.Round:
        p.burst(ironSpark, 26, x, 1.1, z, 0.5, 3.4, 2.4); p.burst(goldMote, 26, x, 1.2, z, 0.7, 2.2, 1.6); p.spawn(flash, x, 1.2, z, 0, 0, 0, 2); fx.stamp(D.Shock, x, y, z, 5, 0, 1, 0.5, LAMP, 0.8, 0, 0.9); fx.lights.flash(x, 1.6, z, LAMP, 14, 9, 0.7);
        this.pour(n, 26);
        return true;
      case Does.Warn: for (let k = 0; k < 3; k++) this.pour(k, 6); return true;
      case Does.Comes: for (let k = 0; k < 3; k++) this.pour(k, 30); return true;
      case Does.Fish: { fx.stamp(D.Ripple, x, y, z, 1.4, 0, 1, 1, FOAM, 0.8, 0.4, 0.9); p.burst(splash, 9, x, 0.3, z, 0.15, 1.8, 2.6); p.burst(glitter, 10, x, 0.6, z, 0.3, 0.8, 1); return true; }
      case Does.Purse: p.burst(goldMote, 14, x, 0.4, z, 0.2, 1.4, 1.6); return true;
      case Does.Draws: fx.stamp(D.Shock, G.x, 0, G.z, G.r + 4, 0, 1, 0.3, SEA, 0.35, 0, 2.4); fx.stamp(D.Shock, G.stoneX, 0.95, G.stoneZ, 4, 0, 1, 0.5, LAMP, 0.8, 0, 1.2); return true;
      case Does.Breaks: return true;
      case Does.Passes: case Does.Swept: p.ring(cloud, 9, x, 1.2, z, 1.1, 1.8, 1.2, 1); p.ring(lash, 46, x, 0.9, z, 1.1, 3.6, 5.4, 1.2); return true;
      default: return true;
    }
  }
  /** Water that comes through at the foot of a leaf. */
  private pour(leaf: number, n: number) {
    const p = this.fx.parts, x = this.leafX(leaf), z = this.leafZ(leaf);
    for (let k = 0; k < n * p.share; k++) { const s = spread(1.7), vx = -G.ux * (2 + rnd() * 2.6), vz = -G.uz * (2 + rnd() * 2.6); p.spawn(k % 4 ? lash : cloud, x + G.uz * s, 0.15 + rnd() * 0.3, z - G.ux * s, vx + spread(0.5), rnd() * 1.6, vz + spread(0.5), k % 4 ? 1 : 0.45, rnd() * 0.5); }
  }
  private leafX(i: number) { return G.x + G.ux * G.r + G.uz * (i - 1) * 4; }
  private leafZ(i: number) { return G.z + G.uz * G.r - G.ux * (i - 1) * 4; }

  frame(v: View, g: Game, _alpha: number, warm: boolean) {
    const fx = this.fx, p = fx.parts, t = fx.time, dt = fx.dt, turn = Math.atan2(-G.ux, -G.uz), { leaves, sluice, wheels, feet, stone, fish } = this, y = depth(), over = G.end >= 2;
    leaves.begin(); sluice.begin(); wheels.begin(); feet.begin(); stone.begin(); fish.begin();
    let q = sluice.q; q[0] = G.x + G.ux * G.r; q[1] = 0; q[2] = G.z + G.uz * G.r; q[3] = 1; q[4] = turn + TAU; q[5] = 0; sluice.put(WHITE);
    q = stone.q; q[0] = G.stoneX; q[1] = 0; q[2] = G.stoneZ; q[3] = 1; q[4] = turn + TAU; q[5] = 0; stone.put(WHITE);
    for (let i = 0; i < 3; i++) {
      const w = G.turned[i]!, x = G.wx[i]!, z = G.wz[i]!, leaf = i;
      this.round[i] = this.round[i]! + (w - this.round[i]!) * Math.min(1, dt * 8); this.shook[i] = Math.max(0, this.shook[i]! - dt * 4);
      q = feet.q; q[0] = x; q[1] = 0; q[2] = z; q[3] = 1; q[4] = 0; q[5] = 0; feet.put(WHITE);
      q = wheels.q; q[0] = x; q[1] = 0.1; q[2] = z; q[3] = 1; q[4] = (this.round[i]! * 3 * TAU) % TAU + 0.02 * this.shook[i]!; q[5] = 0; wheels.put(WHITE);
      // A leaf stands as high as its wheel is round, and in the end they all go up at once.
      const high = over ? FLIES : w * RISES * (0.75 + 0.25 * G.done[i]!) + (G.end === 1 ? 0.10 * Math.sin(t * 31 + i) : 0);
      this.lift[i] = this.lift[i]! + (high - this.lift[i]!) * Math.min(1, dt * (over ? 2.2 : 5));
      q = leaves.q; q[0] = this.leafX(leaf); q[1] = this.lift[i]! - 0.35 + 0.015 * this.shook[i]! * Math.sin(t * 60); q[2] = this.leafZ(leaf); q[3] = 1; q[4] = turn + TAU; q[5] = 0; leaves.put(WHITE);
      if (G.end > 0) continue;
      if (!G.done[i]) {
        const near = G.hers[i] === 1, back = G.back[i]! > 0, k = 0.75 + 0.25 * Math.sin(t * (near ? 7 : 2.4));
        fx.over.push(D.Hearth, x, y, z, K.wheel.near, 0, 1, 0, back ? BACK : LAMP, (near ? 0.9 : 0.45) * k, 0, 0);
        fx.over.push(D.Progress, x, y, z, K.wheel.near + 0.28, 0, 1, 0, back ? BACK : LAMP, 1.6, 0, w);
      }
      p.show(P.Glow, LAMP, G.done[i] ? 0.22 : 0.08 + 0.10 * (G.hers[i] ?? 0), x, 1.35, z, 0, 1, 0, 1.5, 1.5, i * 0.3, 0.4);
    }
    this.things(g, t);
    this.tide(dt, y);
    this.wades(g, y);
    this.out(v, g, dt, t);
    leaves.end(warm); sluice.end(warm); wheels.end(warm); feet.end(warm); stone.end(warm); fish.end(warm);
    if (warm) this.wave.mesh.visible = true;
  }

  private things(g: Game, t: number) {
    const fx = this.fx;
    for (let i = 0; i < G.is.length; i++) {
      if (G.is[i] === Lies.None) continue;
      const x = G.lx[i]!, z = G.lz[i]!, y = depth(), age = g.time - G.lay[i]!, up = smooth(0, 0.4, age);
      if (G.is[i] === Lies.Fish) {
        // It lies still, and then it does not.
        const beat = (t * 0.55 + i * 0.37) % 1, leap = beat < 0.34 ? Math.sin(beat / 0.34 * Math.PI) : 0, q = this.fish.q;
        q[0] = x; q[1] = y + 0.1 + leap * 0.42; q[2] = z; q[3] = 1.35 * up; q[4] = i * 1.3 + 1 + (leap > 0 ? Math.sin(t * 34) * 0.5 : 0) + Math.floor(t * 0.55 + i * 0.37) * 1.1 % TAU; q[5] = 0; this.fish.put(WHITE);
        fx.decals.push(D.Glow, x, y, z, 0.8, 0, 1, 0, SEA, 0.16 + 0.10 * leap, 0, 0);
      } else { fx.solids.show(S.Parcel, CLOTH, 1.4, 0, x, y + 0.16, z, 0.19 * up, 0.16 * up, 0.17 * up, 0, 1, 0, i, 0.4); fx.decals.push(D.Glow, x, y, z, 0.8, 0, 1, 0, LAMP, 0.18 + 0.05 * Math.sin(t * 3 + i), 0, 0); }
    }
  }
  /** The line it comes and goes by, mist over it, and what runs through under the gate all the time. */
  private tide(dt: number, y: number) {
    const fx = this.fx, p = fx.parts, o = this.owed, moving = G.end === 0 && (G.tide === Tide.Comes || G.tide === Tide.Goes), wants = G.nDone + (G.tide === Tide.Comes ? 3 : 0);
    o[0] = Math.min(8, o[0]! + dt * p.share * (moving ? 46 : 3)); o[1] = Math.min(6, o[1]! + dt * p.share * (3 + wants * 9)); o[2] = Math.min(3, o[2]! + dt * p.share * 1.6);
    while (o[0]! >= 1) {
      o[0] = o[0]! - 1; const a = rnd() * TAU, r = Math.sqrt(rnd()) * G.r, x = G.x + Math.sin(a) * r, z = G.z + Math.cos(a) * r, way = G.tide === Tide.Comes ? -1 : 1;
      if ((x - fx.px) ** 2 + (z - fx.pz) ** 2 > 230 || !moving) continue;
      p.spawn(splash, x, y + 0.05, z, G.ux * way * 2.4 + spread(0.6), 0.6 + rnd(), G.uz * way * 2.4 + spread(0.6), 0.9); if (rnd() < 0.16) fx.stamp(D.Ripple, x, y, z, 1.1 + rnd(), 0, 1, 1, FOAM, 0.6, 0.35, 1);
    }
    while (o[1]! >= 1) { o[1] = o[1]! - 1; const k = Math.floor(rnd() * 3), s = spread(1.7); if (this.lift[k]! < 0.05 && wants === 0 && rnd() < 0.7) continue; p.spawn(rnd() < 0.2 ? cloud : lash, this.leafX(k) + G.uz * s, y + 0.1, this.leafZ(k) - G.ux * s, -G.ux * (1 + rnd() * 2) + spread(0.4), rnd() * 1.1, -G.uz * (1 + rnd() * 2) + spread(0.4), 0.5); }
    while (o[2]! >= 1) { o[2] = o[2]! - 1; p.spawn(mist, G.x + spread(G.r), 0.4 + y, G.z + spread(G.r), G.ux * 0.4, 0, G.uz * 0.4); }
  }
  /** Rings and drops round everybody who goes through deep water: the Weir's own are for a hand's depth, down on the floor. */
  private wades(g: Game, y: number) {
    if (y < 0.12) return;
    const fx = this.fx, p = fx.parts, { people } = this;
    for (let i = 0; i < people.count; i++) {
      const e = people.ids[i]!; if (Model.hidden[e] || (g.tick + e * 7) % 12 !== 0 || Transform.y[e]! > y) continue;
      const x = Transform.x[e]!, z = Transform.z[e]!, vx = (x - Transform.px[e]!) * 60, vz = (z - Transform.pz[e]!) * 60, fast = Math.sqrt(vx * vx + vz * vz);
      if ((x - fx.px) ** 2 + (z - fx.pz) ** 2 > 200) continue;
      fx.stamp(D.Ripple, x, y, z, 0.8 + fast * 0.13, 0, 1, fast > 1.5 ? 1 : 0.2, FOAM, 0.35 + 0.08 * Math.min(6, fast), 0.2, 0.8);
      if (fast > 2) p.burst(splash, 3, x, y + 0.05, z, 0.3, 0.8, 1.5, vx * 0.35, vz * 0.35, 0.8);
    }
  }

  /** The end of it. Everything there is in one wall, and what it does to whatever stands in its way. */
  private out(v: View, g: Game, dt: number, t: number) {
    const fx = this.fx, p = fx.parts, w = this.wave;
    if (G.end === 1) {
      // The way up on to the stone, and a sky that has gone quiet.
      const k = saturate((g.time - G.at) / K.end.quiet), pulse = 0.6 + 0.4 * Math.sin(t * lerp(4, 11, k));
      fx.over.push(D.Hearth, G.stoneX, 0.95, G.stoneZ, K.end.stone, 0, 1, 0, LAMP, 1.3 * pulse, 0, 0); fx.over.push(D.Progress, G.stoneX, 0, G.stoneZ, 2.9, 0, 1, 0, LAMP, 1.8, 0, 1 - k);
      p.show(P.Glow, LAMP, 0.35 * pulse, G.stoneX, 1.8, G.stoneZ, 0, 1, 0, 3, 3, 0.7, 0.5);
      if (rnd() < dt * 40) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * G.r; p.spawn(glitter, G.x + Math.sin(a) * r, 0.1, G.z + Math.cos(a) * r, -G.ux * 1.6, 0.5, -G.uz * 1.6, 1.4); }
      v.shake(0.03 + 0.13 * k * k, 0.12);
    }
    const run = G.end === 2 ? saturate((G.front + K.end.from) / 5) * smooth(K.end.past, K.end.past - 5, G.front) : 0;
    w.mesh.visible = run > 0.01; if (run <= 0.01) return;
    (w.floor.value as Vector4).set(G.x, G.ux, G.z, G.uz); (w.how.value as Vector4).set(G.front, 2.95 * run, 0, -6); (w.ends.value as Vector4).set(-19, 19, t, 0);
    const o = this.owed; o[3] = Math.min(40, o[3]! + dt * p.share * 420);
    while (o[3]! >= 1) {
      o[3] = o[3]! - 1; const s = spread(17), back = rnd() * rnd() * 5, x = G.x + G.uz * s + G.ux * (G.front - back + 0.7), z = G.z - G.ux * s + G.uz * (G.front - back + 0.7), u = K.end.speed * (0.45 + rnd() * 0.5);
      if ((x - fx.px) ** 2 + (z - fx.pz) ** 2 > 420) continue;
      if (rnd() < 0.24) p.spawn(cloud, x, 1.4 + rnd() * 1.6, z, G.ux * u, 1 + rnd() * 2, G.uz * u, 0.8 + rnd() * 0.8); else p.spawn(lash, x, 2 + rnd() * 1.6, z, G.ux * u + spread(2), 1.5 + rnd() * 3.4, G.uz * u + spread(2), 1 + rnd() * 1.3);
    }
    // What stands in the way of it throws it up: the stone she is on, the capstans, the piers.
    this.strikes(G.stoneX, G.stoneZ, 1, 2.3); for (let i = 0; i < 3; i++) this.strikes(G.wx[i]!, G.wz[i]!, 2 << i, 1.2); for (let i = 0; i < 4; i++) this.strikes(this.leafX(0) + G.uz * (i * 4 - 2), this.leafZ(0) - G.ux * (i * 4 - 2), 16 << i, 1.7);
    fx.lights.hold(9001, G.x + G.ux * (G.front - 1), 4.5, G.z + G.uz * (G.front - 1), MOON, 16 * run, 15);
    if (g.world.isAlive(g.player)) fx.decals.push(D.Glow, G.stoneX, 0.95, G.stoneZ, 2, 0, 1, 0, LAMP, 0.2, 0, 0);
  }
  private strikes(x: number, z: number, bit: number, size: number) {
    if (this.crossed & bit || (x - G.x) * G.ux + (z - G.z) * G.uz > G.front + 0.5) return;
    this.crossed |= bit; const fx = this.fx, p = fx.parts;
    fx.arcs.play(crown, x, 0.6, z, rnd() * TAU, size * 1.5); p.ring(lash, 40 * size, x - G.ux * size, 1.2, z - G.uz * size, size, 3.2, 6.5, 1.4); p.burst(cloud, 7 * size, x, 2, z, size, 2.2, 3, G.ux * 3, G.uz * 3, 1.1); fx.lights.flash(x, 3, z, MOON, 12, 9, 0.5);
  }
}
