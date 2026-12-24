/**
 * What Perrin Lowe does as it is seen: letters that slide out over the snow and lie till they are read out, banks of drift, the white in which only his lantern and his tracks show, the gates that
 * light up one after another, the lamp in the last window, and the windows down the lane that go out at the end. The warnings are drawn like everybody else's. Reads `lane` (game/lane.ts) and the events.
 */
import { type EventReader, Ev } from '../core/events.ts';
import { smooth } from '../core/math.ts';
import { lieAt } from '../engine/lie.ts';
import { LightFlag } from '../engine/lights.ts';
import type { View } from '../engine/view.ts';
import { Anim, Model, Transform } from '../game/components.ts';
import { LAST, PERRIN_MOVES, PERRIN_STATS, ROUNDS } from '../game/data/perrin.ts';
import type { Game } from '../game/game.ts';
import { AreaId, Clip, ModelId, SkillId } from '../game/ids.ts';
import { lane, PRINTS } from '../game/lane.ts';
import type { Swing } from './arcs.ts';
import { D } from './decals.ts';
import type { Fx } from './index.ts';
import type { Rgb } from './palette.ts';
import { P, rnd, spread, type Spec } from './particles.ts';
import { White } from './places/white.ts';
import { dust, tollSweep } from './recipes.ts';
import { S } from './solids.ts';
import { makeNoise } from './textures.ts';

const SNOW: Rgb = [0.9, 1.05, 1.3], /** In the air it takes the colour of whatever light there is, and must stay snow by a lamp. */ FLOWN: Rgb = [1.0, 1.3, 1.8], PAPER: Rgb = [0.92, 0.86, 0.72], LETTER: Rgb = [1, 0.97, 0.88], SEAL: Rgb = [0.55, 0.05, 0.04], STONE: Rgb = [0.2, 0.23, 0.3], CAP: Rgb = [0.62, 0.74, 1], LAMP: Rgb = [2.3, 1.3, 0.45], LAMP_HOT: Rgb = [3.2, 2.0, 0.85], WINDOW: Rgb = [3.0, 1.5, 0.42], DARK: Rgb = [0, 0, 0];
const powder: Spec = { ...dust, color: FLOWN, life: 1, size: 0.16, end: 0.7, cover: 0.34, drag: 2.6 };
/** What a bank of it is made of: thick, and with the wind. */
const heap: Spec = { ...dust, color: FLOWN, life: 0.95, size: 0.5, end: 1.35, cover: 0.62, drag: 1.7, gravity: 0.6, soft: 0.5 };
const crumb: Spec = { kind: P.Drop, color: SNOW, life: 0.6, size: 0.026, end: 0.018, gravity: 8, drag: 1, vary: 0.5, soft: 0.05 };
const leaf: Spec = { kind: P.Straw, color: [1.25, 1.18, 1], life: 1.5, size: 0.17, end: 0.16, gravity: 2.2, drag: 2, spin: 6, cover: 0.95, vary: 0.35, wobble: 0.8, soft: 0.05 };
const stick: Swing = { ...tollSweep, color: SNOW, gain: 1, cover: 0.28, sweep: 0.15 };

/** Keys of the lights that are held, far from those of bodies and bolts. */
const KEY = 92000;
/** Letters on their way or lying: where from, where to, which way, since when, for how long, from what height, which one, and half a side of its square. */
const LETTERS = 48, Q = 10, N = ROUNDS.gates;

/** With more letters than this about they go unsealed: there is room for so many small things in a picture, and what lies on the floor has to have some of it. */
const SEALED = 26;

export class PerrinFx {
  private readonly fx: Fx; private readonly white: White; private events: EventReader | null = null;
  private readonly post = new Float64Array(LETTERS * Q); private next = 0;
  /** How bright each gate's light is; then each window down the lane. */
  /** How plainly his lantern says that this is the time. */ private open = 0; private stepWas = 0; private many = 0;
  private readonly on = new Float32Array(ROUNDS.gates); /** Where he has been. */ private readonly up = new Float32Array(ROUNDS.gates); private readonly lit = new Float32Array(LAST.count).fill(1);
  constructor(fx: Fx, v: View) { this.fx = fx; this.white = new White(makeNoise()); v.fxScene.add(this.white.mesh); }
  attach(g: Game) { this.events = g.events.reader(); this.post.fill(-99); this.on.fill(0); this.up.fill(0); this.lit.fill(1); this.open = this.stepWas = 0; }

  /** His blows as they land. `wide`: half the width of a line. True when it was one of his. */
  blow(skill: number, who: number, x: number, y: number, z: number, dx: number, dz: number, r: number, wide: number): boolean {
    if (skill < SkillId.PerrinLetters || skill > SkillId.PerrinLast) return false;
    const fx = this.fx, p = fx.parts, share = p.share, yaw = Math.atan2(dx, dz);
    switch (skill) {
      case SkillId.PerrinLetters: {
        const cx = x + dx * r * 0.5, cz = z + dz * r * 0.5;
        p.burst(powder, 5, cx, y + 0.12, cz, r * 0.3, 1.1, 0.7); p.burst(crumb, 7, cx, y + 0.1, cz, r * 0.25, 1.3, 2.1); p.burst(leaf, 3, cx, y + 0.2, cz, 0.15, 0.8, 2.6);
        fx.stamp(D.Shock, cx, y, cz, r * 0.75, 0, 1, 0.3, PAPER, 0.8, 0.2, 0.35);
        return true;
      }
      case SkillId.PerrinDrift: {
        // A strip of the bank: it goes on a little way with the wind, and the next one takes over.
        const wx = Math.sin(lane.wind), wz = Math.cos(lane.wind), n = r * 1.25 * share;
        for (let i = 0; i < n; i++) { const d = rnd() * r, off = spread(wide), px = x + dx * d + wx * off, pz = z + dz * d + wz * off; p.spawn(i % 4 === 3 ? powder : heap, px, y + 0.25 + rnd() * 0.5, pz, wx * 5 + spread(0.5), 0.6, wz * 5 + spread(0.5), 1); }
        return true;
      }
      case SkillId.PerrinStick:
        fx.smear(stick, x, y, z, yaw, r, who);
        for (let i = 0; i < 16 * share; i++) { const a = yaw + spread(0.95), q = Math.sin(a), c = Math.cos(a), d = r * (0.5 + rnd() * 0.45); p.spawn(i % 3 ? crumb : powder, x + q * d, y + 0.15, z + c * d, q * 1.8, 1.4, c * 1.8, 1, rnd() * 0.08); }
        return true;
      case SkillId.PerrinGates:
        // Through the door and across the floor: whoever stood there has had hers.
        for (let i = 0; i < N; i++) {
          if (!(lane.called & (1 << i))) continue;
          const gx = lane.gates[i * 2]!, gz = lane.gates[i * 2 + 1]!, l = Math.max(1, Math.sqrt((x - gx) ** 2 + (z - gz) ** 2)), ux = (x - gx) / l, uz = (z - gz) / l;
          for (let k = 0; k < 7 * share; k++) { const d = rnd() * l, off = spread((l - d) * 0.45), px = gx + ux * d + uz * off, pz = gz + uz * d - ux * off; p.spawn(k % 2 ? leaf : powder, px, y + 0.3, pz, ux * 5, 1.2, uz * 5, 1); }
          for (let k = 0; k < 9 * share; k++) p.spawn(leaf, gx + spread(0.4), y + 1 + rnd() * 0.5, gz + spread(0.4), ux * 7 + spread(1.5), 0.8, uz * 7 + spread(1.5), 1, rnd() * 0.1);
        }
        return true;
      default: // The gate that will not open.
        for (let i = 0; i < 44 * share; i++) { const a = yaw + spread(wide), q = Math.sin(a), c = Math.cos(a), d = rnd() * r * 0.8; p.spawn(i % 3 ? powder : crumb, x + q * d, y + 0.2 + rnd() * 0.6, z + c * d, q * 5, 0.7 + rnd(), c * 5, 1.1); }
        fx.stamp(D.Shock, x, y, z, r, 0, 1, 0.25, SNOW, 0.7, 0.2, 0.5);
        return true;
    }
  }

  /** He has begun another part. */
  phase(e: number, phase: number) {
    const fx = this.fx, p = fx.parts, x = Transform.x[e]!, y = Transform.y[e]!, z = Transform.z[e]!;
    fx.stamp(D.Shock, x, y, z, 12, 0, 1, 0.22, phase === 2 ? SNOW : LAMP, 0.6, 0.2, 1.3);
    p.ring(powder, 34, x, y + 0.3, z, 0.8, 4.2, 0.7, 1.5);
    // The bag comes open.
    if (phase === 3) for (let i = 0; i < 22 * p.share; i++) p.spawn(leaf, x + spread(0.3), y + 1 + rnd() * 0.4, z + spread(0.3), spread(2.8), 1.8 + rnd() * 2, spread(2.8), 1, rnd() * 0.25);
  }

  /** After the warnings. */
  frame(g: Game, warm: boolean) {
    const fx = this.fx, e = g.world.deref(g.level.boss), here = e >= 0 && Model.id[e] === ModelId.Perrin, w = this.white, k = here ? lane.white : 0;
    this.read(g); this.letters(g);
    w.mesh.visible = warm || k > 0.004;
    if (w.mesh.visible) {
      const h = w.hero.value, l = w.lantern.value, a = w.wind.value; h.x = fx.px; h.y = fx.py; h.z = fx.pz; h.w = smooth(0, 1, k);
      l.x = lane.lanternX; l.y = lane.lanternZ; l.z = here ? 1 + 0.06 * Math.sin(fx.time * 9) : 0; l.w = fx.time; a.x = Math.sin(lane.wind); a.y = Math.cos(lane.wind);
    }
    if (here) { this.lantern(k, this.stands(g, e)); this.gates(g); this.window(); this.step(); }
  }

  /** What has been thrown, and whose door was knocked at. */
  private read(g: Game) {
    const r = this.events, b = g.events, q = this.post;
    if (r === null) return;
    while (r.next()) {
      const i = r.i;
      if (b.type[i] === Ev.Telegraph && b.b[i] === SkillId.PerrinLetters && b.a[i]! >= 0) {
        const o = this.next * Q, e = b.a[i]!, h = b.v[i]! * 0.5; this.next = (this.next + 1) % LETTERS;
        q[o] = Transform.x[e]!; q[o + 1] = Transform.z[e]!; q[o + 2] = b.x[i]! + b.dx[i]! * h; q[o + 3] = b.z[i]! + b.dz[i]! * h; q[o + 4] = Math.atan2(b.dx[i]!, b.dz[i]!); q[o + 5] = g.time; q[o + 6] = b.w[i]!; q[o + 7] = Transform.y[e]!; q[o + 8] = rnd(); q[o + 9] = b.y[i]!;
      } else if (b.type[i] === Ev.TelegraphEnd) { const e = g.world.deref(g.level.boss); if (e >= 0 && b.a[i] === e) for (let k = 0; k < LETTERS; k++) q[k * Q + 5] = -99; }
      else if (b.type[i] === Ev.Impact && b.c[i] === SkillId.PerrinKnock) {
        // Somebody opens a crack.
        const x = b.x[i]!, z = b.z[i]!, dx = b.dx[i]!, dz = b.dz[i]!;
        this.fx.stamp(D.Window, x + dx * 2.4, 0, z + dz * 2.4, 0.8, dx, dz, 2.6, LAMP, 0.55, 0, 2.6); this.fx.lights.flash(x + dx * 0.6, 1.4, z + dz * 0.6, LAMP_HOT, 5, 7, 1.6);
        this.fx.parts.burst(powder, 12, x, 1.2, z, 0.4, 0.8, 0.4, dx, dz);
      }
    }
  }
  /** Out of the bag, over the snow, turning; and there they lie. */
  private letters(g: Game) {
    const q = this.post, solids = this.fx.solids, slide = PERRIN_MOVES.letters.slide, sealed = this.many <= SEALED;
    this.many = 0;
    for (let i = 0; i < LETTERS; i++) {
      const o = i * Q, t = g.time - q[o + 5]!;
      if (t < 0 || t > q[o + 6]!) continue;
      const k = Math.min(1, t / (slide + q[o + 8]! * 0.12)), m = 1 - (1 - k) ** 3, left = q[o + 6]! - t, x = q[o]! + (q[o + 2]! - q[o]!) * m, z = q[o + 1]! + (q[o + 3]! - q[o + 1]!) * m;
      // Read out, it stirs.
      const up = left < 0.25 ? (0.25 - left) * 1.6 : 0;
      const wide = q[o + 9]! * 0.46, high = q[o + 7]! + 0.05 + lieAt(x, z) + 0.35 * (1 - m) + up, a = q[o + 4]! + (q[o + 8]! - 0.5) * 0.7 + (1 - m) * 9;
      // As large as its square will take, and sealed: from up here it has to be a letter.
      solids.show(S.Plank, LETTER, 1.35, 0.2, x, high, z, wide, 0.018, wide * 0.66, 0, 1, 0, a, q[o + 8]!);
      this.many++;
      if (sealed) solids.show(S.Plank, SEAL, 1, 0.1, x, high + 0.02, z, wide * 0.17, 0.014, wide * 0.17, 0, 1, 0, a + 0.785, q[o + 8]!);
      if (k < 1 && rnd() < this.fx.dt * 9 * this.fx.parts.share) this.fx.parts.spawn(powder, x, 0.1, z, 0, 0.3, 0, 0.5);
    }
  }

  /** Bent over an address, lost, or sitting with the pencil: his lantern burns up, and there is a round of light on the snow to come into. */
  private stands(g: Game, e: number): number {
    const c = Anim.clip[e], to = g.level.state === 'playing' && (c === Clip.kneel || c === Clip.circle || c === Clip.sit) ? 1 : 0;
    return (this.open += (to - this.open) * Math.min(1, this.fx.dt * (to ? 5 : 7)));
  }
  /** The step that was under the snow all along: he sits down on it at the end. */
  private step() {
    const k = lane.step, fx = this.fx, s = PERRIN_STATS.scale; if (k <= 0) { this.stepWas = 0; return; }
    const fdx = Math.sin(lane.seatRot), fdz = Math.cos(lane.seatRot), high = 0.36 * s, e = k * k * (3 - 2 * k), top = high * e - 0.02 * (1 - e), x = lane.seatX - fdx * 0.34 * s, z = lane.seatZ - fdz * 0.34 * s;
    fx.solids.show(S.Plank, STONE, 1, 0, x, top - high * 0.5 - 0.03, z, 0.86, high * 0.5, 0.34 * s, 0, 1, 0, lane.seatRot, 0.3);
    // What is left on it, but where he will sit.
    for (let i = -1; i < 2; i += 2) fx.solids.show(S.Plank, CAP, 1.2, 0, x + fdz * i * 0.6, top - 0.02, z - fdx * i * 0.6, 0.27, 0.05, 0.33 * s, 0, 1, 0, lane.seatRot, 0.6 + i * 0.1);
    if (k < 1 && k > this.stepWas) for (let i = 0; i < 2; i++) if (rnd() < 0.5) { const o = spread(0.9), q = 0.1 + rnd() * 0.7; fx.parts.spawn(i ? crumb : powder, x + fdz * o, top + 0.05, z - fdx * o, fdx * q, 0.7, fdz * q, 0.8); }
    this.stepWas = k;
  }

  /** It is all one sees of him in the white, that and his tracks: both are drawn over it. */
  private lantern(white: number, open: number) {
    const fx = this.fx, x = lane.lanternX, z = lane.lanternZ, flick = 1 + 0.06 * Math.sin(fx.time * 11) + 0.04 * Math.sin(fx.time * 17.3), lit = lane.lamp;
    if (lit > 0.01) {
      fx.parts.show(P.Glow, LAMP_HOT, (0.3 + 0.12 * open) * flick * lit * (1 - 0.35 * white), x, 1.05, z, 0, 1, 0, 0.35, 0.35, 0.63, 0.4);
      fx.decals.push(D.Glow, x, 0, z, 3.2 + open, 0, 1, 0, LAMP, (0.16 + 0.3 * open) * flick * lit, 0, 0, 0.4); fx.lights.hold(KEY, x, 1.3, z, LAMP, (1.5 + 1.3 * open) * flick * lit, 7, LightFlag.Flicker);
    }
    if (white < 0.02) return;
    fx.over.push(D.Glow, x, 0, z, 3, 0, 1, 0, LAMP, 0.2 * white * flick, 0, 0, 0.7);
    const q = lane.prints;
    for (let i = 0; i < PRINTS; i++) {
      const o = i * 4, order = (i - lane.next + PRINTS) % PRINTS, fresh = order / (PRINTS - 1);
      if (q[o + 3]! < 0) continue;
      fx.over.push(D.Print, q[o]!, 0, q[o + 1]!, 0.34, Math.sin(q[o + 2]!), Math.cos(q[o + 2]!), 0, DARK, 0, (0.25 + 0.65 * fresh) * white, 0, i * 0.13);
    }
  }

  /** Six names on six doors: they light up one after another, and whichever are read out stay lit until it has come. */
  private gates(g: Game) {
    const fx = this.fx, on = this.on, open = g.time < lane.till, since = g.time - lane.from;
    for (let i = 0; i < N; i++) {
      const read = open && (lane.called & (1 << i)) !== 0 && since > i * 0.07, passing = open && Math.abs(since - i * 0.07) < 0.06, to = read ? 1 : passing ? 0.6 : 0;
      on[i] = on[i]! + (to - on[i]!) * Math.min(1, fx.dt * (to > on[i]! ? 16 : 5));
      const k = on[i]!, x = lane.gates[i * 2]!, z = lane.gates[i * 2 + 1]!, up = this.up[i]! + ((lane.been >> i & 1) - this.up[i]!) * Math.min(1, fx.dt * 1.6);
      if (up > 0.01) {
        // He has been here, and there is somebody up. When the last letter is all he has, they go to bed.
        if (this.up[i]! === 0) { fx.lights.flash(x, 1.4, z, LAMP_HOT, 3, 5, 1.2); fx.parts.burst(powder, 6, x, 1.1, z, 0.3, 0.6, 0.4); }
        const w = up * (1 - k) * (1 + 0.05 * Math.sin(fx.time * 5 + i * 2)); fx.parts.show(P.Glow, WINDOW, 0.34 * w, x, 1.35, z, 0, 1, 0, 0.42, 0.42, 0.2 + i * 0.1, 0.2); fx.decals.push(D.Glow, x, 0, z, 2, 0, 1, 0, LAMP, 0.26 * w, 0, 0, i * 0.3);
      }
      this.up[i] = up > 0.01 ? up : 0;
      if (k < 0.02) continue;
      const b = k * (1 + 0.06 * Math.sin(fx.time * 8 + i));
      fx.parts.show(P.Glow, LAMP_HOT, 0.5 * b, x, 1.5, z, 0, 1, 0, 0.7, 0.9, 0.2 + i * 0.1, 0.3); fx.parts.show(P.Beam, LAMP, 0.22 * b, x, 0, z, 0, 1, 0, 0.9, 3.6, i * 0.17);
      fx.decals.push(D.Glow, x, 0, z, 3.4, 0, 1, 0, LAMP, 0.35 * b, 0, 0, i * 0.3); fx.lights.hold(KEY + 1 + i, x, 1.5, z, LAMP, 1.5 * b, 5, LightFlag.NoShadow);
    }
  }

  /** The lamp in the last window; and, behind it, whoever else is still up. */
  private window() {
    const fx = this.fx, p = fx.parts, ox = lane.windowX - lane.stepX, oz = lane.windowZ - lane.stepZ, d = Math.max(1, Math.sqrt(ox * ox + oz * oz)), ux = ox / d, uz = oz / d, k = lane.lamp * (1 + 0.03 * Math.sin(fx.time * 6.3));
    if (k > 0.01) {
      // Out of the window, over the gate and on to the snow, as far as he ever gets.
      p.show(P.Glow, WINDOW, 0.3 * k, lane.windowX, 1.75, lane.windowZ, 0, 1, 0, 0.7, 0.7, 0.3, 0.05); p.show(P.Glow, WINDOW, 0.05 * k, lane.windowX, 1.75, lane.windowZ, 0, 1, 0, 3, 3, 0.7, 0.2);
      // It is the first thing anybody sees of the house: a long bar of it, as far as the way in. Never so bright that a warning pales in it.
      fx.decals.push(D.Glow, lane.stepX - ux * 2, 0, lane.stepZ - uz * 2, 7, -ux, -uz, 0, LAMP, 0.11 * k, 0, 0, 0.2);
      fx.decals.push(D.Window, lane.stepX - ux * 8.6, 0, lane.stepZ - uz * 8.6, 1.5, -ux, -uz, 9.4, LAMP, 0.2 * k, 0, 0.05, 0.2);
      fx.lights.hold(KEY + 20, lane.stepX - ux * 1.5, 1.7, lane.stepZ - uz * 1.5, LAMP, 1.25 * k, 9, LightFlag.NoShadow);
    }
    for (let i = 0; i < LAST.count; i++) {
      // To the left and the right by turns, further and further off, and out from the far end. On the side that is nearer to the camera they go back up the hill, or the last picture would not hold them.
      const to = lane.dark > LAST.count - 1 - i ? 0 : 1, was = this.lit[i]!, now = (this.lit[i] = was + (to - was) * Math.min(1, fx.dt * 3)); if (now < 0.02) continue;
      const side = i % 2 ? 1 : -1, near = side * (uz - ux) > 0, k = i >> 1, off = side * (near ? 5.5 + k * 1 : 7 + k * 4.2), out = 5 + ((i * 7) % 5) * 0.9 + (near ? k * 3 : 0), x = lane.stepX + ux * out + uz * off, z = lane.stepZ + uz * out - ux * off, y = 1.2 + ((i * 3) % 4) * 0.35;
      p.show(P.Glow, WINDOW, 0.8 * now, x - uz * 0.13, y, z + ux * 0.13, 0, 1, 0, 0.13, 0.2, 0.1 + i * 0.12, 0.03); p.show(P.Glow, WINDOW, 0.8 * now, x + uz * 0.13, y, z - ux * 0.13, 0, 1, 0, 0.13, 0.2, 0.16 + i * 0.12, 0.03); p.show(P.Glow, WINDOW, 0.02 * now, x, y, z, 0, 1, 0, 1.3, 1.3, 0.5, 0.1);
    }
  }
}
/** Only where he is. */
export const forPerrin = (fx: Fx, v: View, area: number): PerrinFx | null => (area === AreaId.Snow ? new PerrinFx(fx, v) : null);
