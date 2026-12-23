/**
 * What only the Ferry School has: fog that lies on the river and creeps between the benches, and is pushed by whoever walks through it,
 * until the hall's lamp takes; breath in the cold; chalk where hands and blows land; slates that break in three; a wet dog's feet; and the
 * two bells: the Monitor's, which hurries, and the one on the rope, which goes out over a hall like a hand over a table.
 */
import { MAX_ENTITIES, type Query } from '../../core/ecs.ts';
import { Ev, HitFlag } from '../../core/events.ts';
import { saturate, TAU } from '../../core/math.ts';
import type { View } from '../../engine/view.ts';
import { Anim, Brain, Corpse, Model, Transform } from '../../game/components.ts';
import { hurried, mouths } from '../../game/enemies/school.ts';
import type { Game } from '../../game/game.ts';
import { Clip, ModelId, SkillId } from '../../game/ids.ts';
import { waterAt } from '../../game/water.ts';
import { Tile } from '../../world/types.ts';
import { A, type Swing } from '../arcs.ts';
import { D } from '../decals.ts';
import type { Fx } from '../index.ts';
import type { Rgb } from '../palette.ts';
import { P, rnd, spread, type Spec } from '../particles.ts';
import { drop, dust, glint, ironSpark, paleFlare, soul, tollSweep } from '../recipes.ts';
import { S } from '../solids.ts';
import { makeNoise } from '../textures.ts';
import { Fog } from './fog.ts';

const CHALK: Rgb = [1.05, 1.3, 1.55], SLATE: Rgb = [0.20, 0.23, 0.26], BRASS: Rgb = [1.5, 1.0, 0.42], WATER: Rgb = [0.42, 0.52, 0.54], INK: Rgb = [0.016, 0.022, 0.055], SHEEN: Rgb = [0.10, 0.17, 0.46];
const chalkDust: Spec = { ...dust, color: CHALK, life: 1.05, size: 0.14, end: 0.62, cover: 0.32, drag: 2.8 };
/** Crumbs of it, which fall. */
const chalkBit: Spec = { kind: P.Drop, color: CHALK, life: 0.6, size: 0.022, end: 0.016, gravity: 9, drag: 1, vary: 0.5, soft: 0.05 };
/** Cold, whatever lamp stands beside it. */
const breath: Spec = { kind: P.Glow, color: [0.085, 0.1, 0.11], life: 1.4, size: 0.07, end: 0.36, gravity: -0.12, drag: 1.9, wobble: 0.1, soft: 0.2, vary: 0.25 };
const drip: Spec = { ...drop, color: WATER, life: 0.72, size: 0.022, end: 0.02, gravity: 10, drag: 0, vary: 0 };
const spray: Spec = { ...drop, color: WATER, life: 0.62, size: 0.036, end: 0.024, gravity: 9, vary: 0.55 };
const inkDrop: Spec = { ...drop, color: INK, life: 0.6, size: 0.05, end: 0.035, gravity: 10, vary: 0.55 };
const shine: Spec = { kind: P.Glow, color: [0.75, 0.5, 0.2], life: 0.5, size: 0.05, end: 0.02, gravity: -0.6, drag: 1.5, vary: 0.4 };

const bellSwing: Swing = { ...tollSweep, color: BRASS, gain: 1.2, cover: 0.2 };
/** A sleeve put out, and white fingers at the end of it. */
const hand: Swing = { kind: A.Blade, color: [0.8, 0.82, 0.8], gain: 0.8, cover: 0.35, from: 0.5, to: -0.5, r0: 0.5, h0: 1.0, r1: 1, h1: 0.85, sweep: 0.09, linger: 0.16, tail: 1 };

const PRINTS = 40, PRINT_LIFE = 6, PIECES = 36, Q = 12;

export class SchoolFx {
  private readonly fx: Fx; private bodies: Query | null = null;
  private readonly fog: Fog;
  /** Seconds until somebody's next breath, and who was sitting when last looked at. */
  private readonly next = new Float32Array(MAX_ENTITIES); private readonly sat = new Uint8Array(MAX_ENTITIES);
  /** A dog's feet: x, z, turned, age. */
  private readonly prints = new Float32Array(PRINTS * 4).fill(99); private pNext = 0;
  /** Broken slates: x, y, z, vx, vy, vz, turned, turning, tilt axis x and z, age, size. */
  private readonly bits = new Float32Array(PIECES * Q); private bNext = 0;
  /** 0 how long chalk still comes off her, 1 her own breath, 2 drips owed, 3 hurry owed. */
  private readonly s = new Float32Array(4);

  private readonly foggy: boolean;
  /** `foggy`: false where only its dead have come, and left the fog at home. */
  constructor(fx: Fx, v: View, foggy = true) { this.fx = fx; this.foggy = foggy; this.fog = new Fog(v.lights, makeNoise()); if (foggy) this.fog.add(v.fxScene); }
  attach(g: Game) {
    this.bodies = g.world.query(Brain, Model, Transform);
    this.fog.attach(g); this.next.fill(0); this.sat.fill(0); this.prints.fill(99); this.s.fill(0); for (let i = 0; i < PIECES; i++) this.bits[i * Q + 10] = 99;
  }

  chalk(x: number, y: number, z: number, n: number, dx = 0, dz = 0) { const p = this.fx.parts; p.burst(chalkDust, n * 0.6, x, y, z, 0.12, 0.8, 0.4, dx, dz); p.burst(chalkBit, n, x, y, z, 0.1, 1.5, 1.1, dx, dz); }

  /** What somebody carried before the face, in three. */
  private breaks(x: number, y: number, z: number, dx: number, dz: number) {
    const a0 = rnd() * TAU, d = this.bits;
    for (let i = 0; i < 3; i++) {
      const o = this.bNext * Q, a = a0 + i * 2.094 + spread(0.4), k = 0.9 + rnd() * 0.9; this.bNext = (this.bNext + 1) % PIECES;
      d[o] = x + Math.cos(a) * 0.1; d[o + 1] = y + spread(0.08); d[o + 2] = z + Math.sin(a) * 0.1; d[o + 3] = Math.cos(a) * k + dx * 1.6; d[o + 4] = 1.4 + rnd() * 1.2; d[o + 5] = Math.sin(a) * k + dz * 1.6;
      d[o + 6] = rnd() * TAU; d[o + 7] = spread(9); d[o + 8] = Math.cos(a + 1.5); d[o + 9] = Math.sin(a + 1.5); d[o + 10] = 0; d[o + 11] = 0.8 + rnd() * 0.45;
    }
  }

  /** Ink in the air: `(dx, dz)` is the way it goes. */
  ink(e: number, x: number, y: number, z: number, dx: number, dz: number) {
    const fx = this.fx; fx.solids.show(S.Glob, INK, 1, 0, x, y, z, 0.15, 0.12, 0.18, 0.71, 0, 0.71, fx.time * 8 + e, (e * 0.137) % 1);
    if (rnd() < fx.dt * 46 * fx.parts.share) fx.parts.spawn(inkDrop, x + spread(0.07), y, z + spread(0.07), -dx, 0.3, -dz, 0.8);
  }
  /** Where it came down, for as long as it stays wet: black, uneven, and blue where the light gets at it. */
  blot(x: number, y: number, z: number, r: number, age: number, left: number, id: number) {
    const on = saturate(age * 7) * saturate(left * 1.4), d = this.fx.decals;
    d.push(D.Dark, x, y, z, r * 1.12, 0, 1, 0, INK, 0, 0.32 * on, 0, id); d.push(D.Scorch, x, y, z, r * 1.22 * (0.82 + 0.18 * saturate(age * 5)), 0, 1, 0, SHEEN, 0.75 * on, 0.96 * on, 0.02, id);
  }

  event(g: Game, i: number): boolean {
    const b = g.events, fx = this.fx, p = fx.parts, e = b.a[i]!, c = b.c[i]!, x = b.x[i]!, z = b.z[i]!, v = b.v[i]!, dx = b.dx[i]!, dz = b.dz[i]!;
    switch (b.type[i]) {
      case Ev.HandBell:
        if (c === 0) { for (let k = 0; k < 4; k++) fx.stamp(D.Shock, x, 0, z, 0.8 + k * 0.22, 0, 1, 0.3, BRASS, 0.22 + k * 0.06, 0, 0.34, k * b.w[i]! * 0.22); return true; }
        // Up and down, up and down: four of them, and the last is the widest.
        for (let k = 0; k < 4; k++) fx.stamp(D.Shock, x, 0, z, v * (0.55 + k * 0.15), 0, 1, 0.12, BRASS, 0.6 - k * 0.07, 0.08, 0.75, k * 0.13);
        p.ring(shine, 16, x, 1.6, z, 0.3, 3.4, 0.8); fx.lights.flash(x, 1.9, z, BRASS, 1.6, 6, 0.4);
        return true;
      case Ev.Rope:
        // It goes out over the hall, and where it has been they are sitting.
        for (let k = 0; k < 3; k++) fx.stamp(D.Shock, x, 0, z, 15 - k * 3.5, 0, 1, 0.14 + k * 0.05, CHALK, 0.7 - k * 0.17, 0.16, 1.15 + k * 0.12, 0.08 + k * 0.62);
        p.ring(chalkDust, 14, x, 0.15, z, 0.5, 5.6, 0.2, 0.8, 0.1); p.ring(shine, 14, x, 2.2, z, 0.2, 1.8, 0.4); this.fog.clear(x, z, 16);
        return true;
      case Ev.Stare:
        // It has always stood there. Only the chalk has not settled yet. And three of them, a hand's breadth behind her.
        if (c === 0) this.chalk(x, 0.15, z, 3); else if (c === 2) { fx.stamp(D.Shock, fx.px, 0, fx.pz, 2.6, 0, 1, 0.35, CHALK, 0.4, 0.2, 0.45); this.fog.clear(fx.px, fx.pz, 3.5); }
        return true;
      case Ev.Out:
        // Three hands, and all the chalk that was on them.
        for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.5; this.chalk(x + Math.sin(a) * 0.32, 1.0 + k * 0.16, z + Math.cos(a) * 0.32, 11, Math.sin(a), Math.cos(a)); }
        fx.stamp(D.Shock, x, 0, z, 2.3, 0, 1, 0.25, CHALK, 0.6, 0.15, 0.5); p.spawn(paleFlare, x, 1.2, z, 0, 0, 0, 1.2); this.s[0] = Math.max(0.6, b.w[i]!);
        return true;
      case Ev.Fetched:
        if (c === 0) p.spawn(glint, x, 0.45, z, 0, 0, 0, 1.1);
        else if (c === 2) { p.ring(spray, 26, x, 0.5, z, 0.2, 2.3, 2.2, 1, 0.75); p.ring(spray, 18, x, 0.6, z, 0.2, 1.6, 2.8, 0.8, 0.95); fx.stamp(D.Print, x, 0, z, 0.55, 0, 1, 0, WATER, 1, 0.6, 7, 0.9); p.spawn(glint, x, 0.2, z, 0, 0, 0, 1.2, 0.2); }
        else { p.burst(spray, 9, x, 0.5, z, 0.2, 1.4, 1.4); p.spawn(glint, x, 0.35, z, 0, 0, 0, 1.4); }
        return true;
      case Ev.Hit:
        if (e >= 0 && !(c & (HitFlag.Burn | HitFlag.OnPlayer))) { const m = Model.id[e]!; if (m === ModelId.Slate) this.chalk(x, b.y[i]! + 0.1, z, c & HitFlag.Heavy ? 9 : 5, dx * 1.6, dz * 1.6); else if (m === ModelId.FerryDog) p.burst(spray, 8, x, 0.5, z, 0.15, 1.5, 1.6, dx * 1.4, dz * 1.4); else if (m === ModelId.Allbright) this.chalk(x, b.y[i]!, z, 5, dx, dz); }
        return false;
      case Ev.Death:
        if (c === ModelId.Slate) { this.breaks(x, 1.0, z, dx, dz); this.chalk(x, 1.0, z, 15, dx * 1.6, dz * 1.6); }
        else if (c === ModelId.Monitor) { p.burst(ironSpark, 9, x, 1.2, z, 0.2, 2.6, 2); this.chalk(x, 1.5, z, 10); }
        // He only lies down. There is nothing on him to break.
        else if (c === ModelId.FerryDog) { fx.leave(soul, x, 0.5, z); fx.stamp(D.Print, x, 0, z, 0.8, 0, 1, 0, WATER, 1, 0.6, 9, 0.5); p.spawn(breath, x, 0.3, z, 0, 0.1, 0, 1.6, 1.0); return true; }
        return false;
      case Ev.Step: {
        if (e < 0) return false;
        const wet = waterAt(g, x, z) > 0.15;
        if (wet) { p.burst(spray, 3, x, 0.05, z, 0.08, 0.8, 1.5); if (e === g.player || v >= 1.4) fx.stamp(D.Ripple, x, 0, z, 0.9, 0, 1, 0.2, WATER, 0.5, 0.2, 0.8); return true; }
        if (Model.id[e] === ModelId.FerryDog) {
          const o = this.pNext * 4, r = Transform.rot[e]!, sn = Math.sin(r), cs = Math.cos(r), side = c === 0 ? 0.1 : -0.1, d = this.prints; this.pNext = (this.pNext + 1) % PRINTS;
          d[o] = x + cs * side; d[o + 1] = z - sn * side; d[o + 2] = r; d[o + 3] = 0;
          return true;
        }
        return false;
      }
      default: return false;
    }
  }

  /** What a blow of one of these looks like as it lands. True when it is one of theirs; Miss Allbright's are fx/allbright.ts. */
  blow(skill: number, who: number, x: number, y: number, z: number, dx: number, dz: number, r: number): boolean {
    const fx = this.fx, p = fx.parts, yaw = Math.atan2(dx, dz);
    if (skill === SkillId.MonitorSwing) { fx.smear(bellSwing, x, y, z, yaw, r, who); p.burst(dust, 5, x + dx * r * 0.6, y + 0.2, z + dz * r * 0.6, r * 0.35, 1, 0.4, dx * 1.5, dz * 1.5); fx.stamp(D.Shock, x + dx * r * 0.7, y, z + dz * r * 0.7, 1.6, 0, 1, 0.25, BRASS, 0.35, 0.1, 0.4); this.fog.clear(x + dx * r * 0.6, z + dz * r * 0.6, 2.6); return true; }
    if (skill === SkillId.SlateHand) { fx.smear(hand, x, y, z, yaw, r, who); this.chalk(x + dx * r * 0.75, y + 0.95, z + dz * r * 0.75, 4, dx, dz); return true; }
    if (skill === SkillId.InkThrow) { p.ring(inkDrop, 16, x, y + 0.12, z, 0.15, 2.4, 2, 1.1); p.burst(inkDrop, 9, x, y + 0.25, z, 0.1, 1.2, 3); fx.stamp(D.Shock, x, y, z, r * 1.2, 0, 1, 0.3, SHEEN, 0.9, 0.4, 0.35); this.fog.clear(x, z, 1.8); return true; }
    return skill === SkillId.MonitorBell;
  }

  frame(v: View, g: Game, warm: boolean) {
    if (this.foggy) this.fog.frame(v, g, this.fx.dt, this.bodies, warm);
    const fx = this.fx, p = fx.parts, s = this.s, dt = fx.dt, d = fx.decals.q, q = fx.solids.q;
    // Whoever is about: breath, and the dust when they sit down all at once.
    const all = this.bodies;
    if (all !== null) for (let i = 0; i < all.count; i++) {
      const e = all.ids[i]!, m = Model.id[e]!;
      if (m < ModelId.Monitor || m > ModelId.Allbright) continue;
      const x = Transform.x[e]!, z = Transform.z[e]!, ax = x - v.focusX, az = z - v.focusZ; if (ax * ax + az * az > 240 || g.world.has(e, Corpse)) continue;
      const sits = Anim.clip[e] === Clip.sit ? 1 : 0;
      if (sits === 1 && this.sat[e] === 0 && this.next[e]! > 0) p.ring(chalkDust, 5, x, Transform.y[e]! + 0.2, z, 0.25, 0.9, 0.3, 0.9);
      this.sat[e] = sits;
      const wait = this.next[e]! - dt; this.next[e] = wait;
      if (wait > 0) continue;
      this.next[e] = m === ModelId.FerryDog ? 0.7 + rnd() * 0.5 : 2.4 + rnd() * 2.2;
      const r = Transform.rot[e]!, sn = Math.sin(r), cs = Math.cos(r), up = Transform.y[e]! + (m === ModelId.Monitor ? 1.95 : m === ModelId.Slate ? 1.12 : m === ModelId.FerryDog ? 0.58 : 1.62) - sits * 0.35, on = m === ModelId.Monitor ? 0.36 : m === ModelId.FerryDog ? 0.55 : 0.26, big = m === ModelId.FerryDog ? 0.6 : m === ModelId.Monitor ? 1.35 : 1;
      for (let k = 0; k < 2; k++) p.spawn(breath, x + sn * on, up, z + cs * on, sn * 0.7 + spread(0.08), 0.05, cs * 0.7 + spread(0.08), big, k * 0.14);
    }
    if (!g.home.inside && g.player >= 0 && !g.ps.dead && (s[1] = s[1]! - dt) <= 0) { s[1] = 3 + rnd() * 1.4; const r = Transform.rot[g.player]!; p.spawn(breath, fx.px + Math.sin(r) * 0.24, fx.py + 1.52, fx.pz + Math.cos(r) * 0.24, Math.sin(r) * 0.6, 0.06, Math.cos(r) * 0.6, 0.8); }
    // Out: chalk comes off her for as long as it lasts.
    if (s[0]! > 0) { s[0] = s[0]! - dt; if (rnd() < dt * 26 * p.share) p.spawn(chalkBit, fx.px + spread(0.25), fx.py + 0.5 + rnd() * 0.9, fx.pz + spread(0.25), spread(0.3), 0.2, spread(0.3), 1.1); if (rnd() < dt * 8) p.spawn(chalkDust, fx.px + spread(0.2), fx.py + 0.5, fx.pz + spread(0.2), 0, 0.2, 0, 0.9); }
    // Whoever the bell has hurried has it at their heels.
    s[3] = Math.min(3, s[3]! + dt * 30 * p.share);
    while (s[3]! >= 1) { s[3] = s[3]! - 1; const w = hurried.who[Math.floor(rnd() * hurried.who.length)]!, e = w !== 0 ? g.world.deref(w) : -1; if (e >= 0) p.spawn(shine, Transform.x[e]! + spread(0.22), Transform.y[e]! + 0.12 + rnd() * 0.3, Transform.z[e]! + spread(0.22), 0, 0.5, 0, 1.2); }
    // What the dog has in his mouth, as far as anybody can see.
    for (let k = 0; k < mouths.who.length; k++) if (mouths.who[k] !== 0 && mouths.doing[k]! > 1) {
      const e = g.world.deref(mouths.who[k]!); if (e < 0) continue;
      const lies = mouths.doing[k] === 3, r = Transform.rot[e]!, x = Transform.x[e]! + Math.sin(r) * 0.62, z = Transform.z[e]! + Math.cos(r) * 0.62, y = Transform.y[e]! + (lies ? 0.04 : 0.56);
      if (mouths.what[k] === 1) fx.solids.show(S.Plate, CHALK, 0.35, 0, x, y, z, 0.17, 0.17, 0.022, 1, 0, 0, -Math.PI / 2, 0.2); else fx.solids.show(S.Plate, BRASS, 0.32, 0.12, x, y, z, 0.07, 0.07, 0.014, 1, 0, 0, lies ? -Math.PI / 2 : 0.3, 0.6);
      if (!lies && rnd() < dt * 14 * p.share) p.spawn(spray, Transform.x[e]! + spread(0.2), 0.4, Transform.z[e]! + spread(0.2), 0, 0.4, 0, 0.7);
    }
    // Off the gutters, the coats and the ropes.
    const l = g.level.place; s[2] = Math.min(3, s[2]! + (g.home.inside ? 0 : l === 'cloaks' || l === 'causeway' || l === 'yard' ? 2.2 : 0.8) * dt);
    if (s[2]! >= 1) { s[2] = s[2]! - 1; const x = v.focusX + spread(9), z = v.focusZ + spread(9), k = this.tileAt(g, x, z); if (k === Tile.Floor) { p.spawn(drip, x, 2.6, z); fx.stamp(D.Ripple, x, 0, z, 0.26, 0, 1, 0.4, WATER, 0.5, 0.1, 0.5, 0.7); } }
    for (let i = 0; i < PRINTS; i++) {
      const o = i * 4, a = this.prints[o + 3]!; if (a > PRINT_LIFE) continue;
      const r = this.prints[o + 2]!; this.prints[o + 3] = a + dt;
      d[0] = this.prints[o]!; d[1] = 0; d[2] = this.prints[o + 1]!; d[3] = 0.12; d[4] = Math.sin(r); d[5] = Math.cos(r); d[6] = 0; d[7] = 1; d[8] = 0.7 * (1 - a / PRINT_LIFE); d[9] = 0; d[10] = i * 0.21; d[11] = 1; fx.decals.lay(D.Print, WATER);
    }
    for (let i = 0; i < PIECES; i++) {
      const b = this.bits, o = i * Q, a = b[o + 10]!; if (a > 7) continue;
      b[o + 10] = a + dt;
      if (b[o + 1]! > 0.03 || b[o + 4]! > 0) {
        b[o + 4] = b[o + 4]! - 12 * dt; b[o] = b[o]! + b[o + 3]! * dt; b[o + 1] = b[o + 1]! + b[o + 4]! * dt; b[o + 2] = b[o + 2]! + b[o + 5]! * dt; b[o + 6] = b[o + 6]! + b[o + 7]! * dt;
        // Down flat, with a click of chalk, and it lies as it fell.
        if (b[o + 1]! <= 0.03 && b[o + 4]! < 0) { b[o + 1] = 0.03; b[o + 4] = 0; b[o + 6] = Math.round(b[o + 6]! / Math.PI) * Math.PI; p.spawn(chalkDust, b[o]!, 0.06, b[o + 2]!, 0, 0.1, 0, 0.5); }
      }
      const k = b[o + 11]! * saturate((7 - a) * 1.4);
      q[0] = b[o]!; q[1] = b[o + 1]!; q[2] = b[o + 2]!; q[3] = 0.15 * k; q[4] = 0.014 * k + 0.002; q[5] = 0.11 * k; q[6] = b[o + 8]!; q[7] = 0; q[8] = b[o + 9]!; q[9] = 1; q[10] = 0; q[11] = b[o + 6]!; q[12] = i * 0.13; fx.solids.put(S.Plank, SLATE);
    }
  }
  private tileAt(g: Game, x: number, z: number) { const d = g.dungeon, a = Math.floor(x), b = Math.floor(z); return a < 0 || b < 0 || a >= d.w || b >= d.h ? 0 : d.tile[b * d.w + a]!; }
}
