/**
 * What the finds look like when they do something (Ev.Find), each in a way of its own and small: they come often, and the blow they belong to
 * is hers. With them, a beloved thing that got better (Ev.Fond), another year in the trade (Ev.Year) and a deed written down (Ev.Deed).
 */
import { saturate, smooth, TAU } from '../../core/math.ts';
import { LightFlag } from '../../engine/lights.ts';
import { Transform } from '../../game/components.ts';
import { Find } from '../../game/data/finds.ts';
import type { Game } from '../../game/game.ts';
import { anchor, at, Bone } from '../anchors.ts';
import { A, type Swing } from '../arcs.ts';
import { D } from '../decals.ts';
import type { Fx } from '../index.ts';
import { EMBER, FLAME, FLAME_HOT, HEAL, HOME, MOLTEN, type Rgb } from '../palette.ts';
import { P, rnd, spread, type Spec } from '../particles.ts';
import * as R from '../recipes.ts';
import { S } from '../solids.ts';
import { HERS, PALE_GOLD, WINDOW } from './colors.ts';

const LINEN: Rgb = [0.75, 0.85, 0.95], WOOL: Rgb = [1.5, 0.5, 0.42], BEAN: Rgb = [0.24, 0.32, 0.09], CHINA: Rgb = [0.8, 0.84, 0.9], CHINA_BLUE: Rgb = [0.12, 0.2, 0.5], SEAL: Rgb = [0.62, 0.035, 0.028], SEAL_LIP: Rgb = [0.72, 0.045, 0.034], BRASS: Rgb = [0.85, 0.40, 0.10], BLACK: Rgb = [0, 0, 0], RAIN: Rgb = [0.55, 0.72, 0.85], CLOTH: Rgb = [1.4, 1.2, 0.95], GREEN: Rgb = [0.75, 1, 0.35];
const suds: Spec = { ...R.drop, color: LINEN, life: 0.75, size: 0.055, end: 0.045, gravity: 1.4, drag: 2.6, wobble: 0.3 };
const feather: Spec = { kind: P.Straw, color: [0.85, 0.82, 0.74], life: 1.5, size: 0.15, end: 0.13, gravity: 1.2, drag: 2.8, spin: 7, wobble: 0.45, cover: 0.95, vary: 0.4 };
const petal: Spec = { ...feather, color: [0.95, 0.78, 0.74], size: 0.085, end: 0.07, life: 0.9 };
const cold: Spec = { ...R.drop, color: RAIN, life: 0.6, size: 0.05, end: 0.03 };
const milky: Spec = { ...R.paleMote, color: [1.5, 1.3, 1.0], life: 1.1, size: 0.05 };
const steam: Spec = { ...R.wisp, color: [0.42, 0.38, 0.32], life: 1.1, size: 0.1, end: 0.4, cover: 0.3 };
const ping: Spec = { ...R.flare, color: [1.7, 1.9, 2.3], life: 0.16 };
/** A wet sheet cracked in the air, all round. */
const sheet: Swing = { kind: A.Blade, color: LINEN, gain: 0.5, cover: 0.2, from: 2.6, to: -2.6, r0: 0.45, h0: 1.25, r1: 1, h1: 0.7, sweep: 0.16, linger: 0.22, tail: 1 };
/** Two mittens that close on somebody, one from each side. */
const left: Swing = { kind: A.Blade, color: WOOL, gain: 1.3, cover: 0.35, from: 2.9, to: 0.15, r0: 0.62, h0: 1.05, r1: 1, h1: 1.15, sweep: 0.14, linger: 0.3, tail: 0.8 };
const right: Swing = { ...left, from: -2.9, to: -0.15 };
/** The blow that went by, seen going by. */
const past: Swing = { ...R.reap1, color: [1.2, 1.25, 1.35], gain: 1, cover: 0, from: 1.9, to: 0.2, r0: 0.7, h0: 1.4, h1: 0.5, linger: 0.12 };
const oven: Swing = { ...R.dawnWall, color: [2.4, 0.95, 0.25], gain: 0.75, cover: 0.12, h1: 0.8, linger: 0.4 };

/** Seconds a seal is seen, when the stamp comes down on it, and how long the lantern stands open. */
const SEALED = 2.7, PRESSED = 0.42, FLARED = 1.8;

export class Finds {
  private readonly fx: Fx;
  /** How long ago a deed was sealed, and a year began (-1: long). How much goes off just now, as in kind.ts. */
  private readonly s = new Float32Array([-1, -1, 0]);
  constructor(fx: Fx) { this.fx = fx; }
  clear() { this.s[0] = this.s[1] = -1; this.s[2] = 0; }

  /** True when that find has a look of its own. */
  event(g: Game, i: number): boolean {
    const b = g.events, fx = this.fx, p = fx.parts, a = b.a[i]!, who = a >= 0 && g.world.isAlive(a) ? a : -1, r = b.v[i]!, dx = b.dx[i]!, dz = b.dz[i]!, few = 1 / (1 + this.s[2]! * 0.45);
    const some = b.x[i] !== 0 || b.z[i] !== 0, x = some ? b.x[i]! : who >= 0 ? Transform.x[who]! : fx.px, z = some ? b.z[i]! : who >= 0 ? Transform.z[who]! : fx.pz, y = who >= 0 ? Transform.y[who]! : fx.py;
    this.s[2] = Math.min(12, this.s[2]! + 1);
    switch (b.c[i]) {
      case Find.washday: fx.arcs.play(sheet, x, y, z, rnd() * TAU, r * 0.85); p.ring(suds, 24, x, y + 0.9, z, 0.4, r * 1.9, 1.2, 1.1); fx.stamp(D.Shock, x, y, z, r, 0, 1, 0.16, LINEN, 0.4, 0.08, 0.32); break;
      // Nine hens, all at once.
      case Find.crowdIn: p.burst(feather, 20 * few + 5, x, y + 0.6, z, 0.3, 2.6, 1.8); p.ring(feather, 9, x, y + 0.3, z, 0.4, r * 1.3, 1.4); p.ring(R.dust, 6, x, y + 0.15, z, 0.4, r, 0.2, 0.8); fx.stamp(D.Shock, x, y, z, r, 0, 1, 0.2, LINEN, 0.4 * few, 0.1, 0.28); break;
      // A clean cloth held out: everything stops at its edge.
      case Find.ofVoss: fx.stamp(D.Vigil, x, y, z, r, 0, 1, 0, CLOTH, 0.8, 0.1, 0.9); fx.stamp(D.Shock, x, y, z, r * 1.05, 0, 1, 0.3, CLOTH, 0.8, 0.06, 0.45); p.ring(milky, 26, x, y + 0.2, z, r * 0.55, 0.4, 2.2, 1.2); fx.lights.flash(x, y + 1.5, z, HOME, 2, r * 1.6, 0.4); break;
      // The oven door: one low breath of heat, and the steam after it.
      case Find.ofThorpe: fx.arcs.play(oven, x, y, z, rnd() * TAU, r); fx.stamp(D.Glow, x, y, z, r, 0, 1, 0, EMBER, 0.3, 0, 0.6); p.ring(R.fireSmall, 16, x, y + 0.2, z, 0.5, r * 2, 0.5); for (let n = 0; n < 5; n++) p.spawn(steam, x + spread(0.8), y + 0.5, z + spread(0.8), spread(0.3), 0.6, spread(0.3), 1.3, 0.15 + n * 0.07); fx.lights.flash(x, y + 0.8, z, FLAME, 2.6, r * 1.5, 0.35); break;
      // The gate lamp in their eyes: a square of light from her to them.
      case Find.atTheDoor: { const ex = x - fx.px, ez = z - fx.pz, d = Math.max(0.5, Math.sqrt(ex * ex + ez * ez)); fx.stamp(D.Window, x, y, z, 0.62, ex / d, ez / d, 0.95, WINDOW, 0.75, 0, 0.95); p.spawn(R.paleFlare, x - ex / d * 0.3, y + 1.45, z - ez / d * 0.3, 0, 0, 0, 1); break; }
      // Beans, everywhere.
      case Find.ofSlate: fx.solids.chips(BEAN, 0.05, 10 * few + 4, fx.px, fx.py + 0.8, fx.pz, fx.py, (x - fx.px) * 1.4, (z - fx.pz) * 1.4, 2.4, 3, 0.055, 2.6); p.burst(R.ember, 6, x, y + 0.8, z, 0.2, 1.2, 1); fx.stamp(D.Shock, fx.px, fx.py, fx.pz, 1.5, 0, 1, 0.16, GREEN, 0.5, 0, 0.28); break;
      case Find.grip: { const turn = Math.atan2(x - fx.px, z - fx.pz); fx.arcs.play(left, x, y, z, turn, 0.85); fx.arcs.play(right, x, y, z, turn, 0.85); p.spawn(R.paleFlare, x, y + 1.1, z, 0, 0, 0, 0.9); break; }
      // From one of them to the next, as at a wedding: petals, and somebody's weight.
      case Find.fallsOn: { const d = Math.max(0.01, Math.sqrt(dx * dx + dz * dz)), n = 12 * few + 3; for (let k = 0; k < n; k++) { const t = k / n; p.spawn(petal, x + dx * t + spread(0.2), 0.8 + Math.sin(t * Math.PI) * 0.7, z + dz * t + spread(0.2), (dx / d) * 1.6, 0.3, (dz / d) * 1.6, 1, t * 0.12); } p.ring(R.dust, 5, x + dx, 0.15, z + dz, 0.3, 1.5, 0.2, 0.7); break; }
      // One good plate.
      case Find.ofPellow: { const tx = who >= 0 ? Transform.x[who]! : x + dx, tz = who >= 0 ? Transform.z[who]! : z + dz; fx.solids.chips(CHINA, 0, 5 * few + 2, tx, y + 1.1, tz, y, 0, 0, 2.6, 2.4, 0.095, 1.7); fx.solids.chips(CHINA_BLUE, 0, 2, tx, y + 1.1, tz, y, 0, 0, 2.6, 2.4, 0.07, 1.7); p.spawn(ping, tx, y + 1.15, tz, 0, 0, 0, 0.6 + 0.6 * few); break; }
      // It went past her, and what it stirred up goes into the lantern.
      case Find.goodMiss: { const turn = Transform.rot[g.player]!; fx.arcs.play(past, fx.px, fx.py, fx.pz, turn + Math.PI, 1.15); for (let k = 0; k < 9; k++) p.spawn(R.gather, fx.px + spread(1), fx.py + 0.3 + rnd(), fx.pz + spread(1), spread(1.5), 1, spread(1.5), 0.9, k * 0.02); for (let k = -1; k <= 1; k += 2) fx.stamp(D.Print, fx.px + Math.cos(turn) * 0.14 * k, fx.py, fx.pz - Math.sin(turn) * 0.14 * k, 0.17, Math.sin(turn), Math.cos(turn), 0, BLACK, 1, 0.5, 1.6); break; }
      // The face of a clock at her feet, going round once.
      case Find.ofTasker: fx.stamp(D.Mark, fx.px, fx.py, fx.pz, 1.15, 0, 1, 12, PALE_GOLD, 0.85, 0.35, 1.1); p.spawn(R.glint, fx.px, fx.py + 1.3, fx.pz, 0, 0, 0, 1.2); break;
      // Straight through a puddle.
      case Find.dryFeet: p.ring(cold, 14, fx.px, fx.py + 0.1, fx.pz, 0.25, 2.2, 2.6); fx.stamp(D.Ripple, fx.px, fx.py, fx.pz, 1.5, 0, 1, 0.5, RAIN, 0.8, 0.2, 0.7); break;
      default: return false;
    }
    return true;
  }

  /** It has got a little better: a glint off it, and the ring of a thing that is hers. */
  fond() { const fx = this.fx, p = fx.parts; p.spawn(R.glint, fx.px, fx.py + 1.2, fx.pz, 0, 0, 0, 1.5); p.burst(R.goldMote, 8, fx.px, fx.py + 1.1, fx.pz, 0.25, 0.5, 0.6); fx.stamp(D.Shock, fx.px, fx.py, fx.pz, 1.1, 0, 1, 0.2, HERS, 0.6, 0, 0.6); }

  /** Another year: the lantern stands open once, and its wax runs. */
  year(g: Game) {
    const fx = this.fx, p = fx.parts;
    this.lantern(g);
    const x = at[0]!, y = at[1]!, z = at[2]!;
    this.s[1] = 0;
    p.spawn(R.column, x, y - 0.1, z, 0, 4.6, 0, 1); p.spawn(R.flare, x, y, z, 0, 0, 0, 2.6); p.burst(R.ember, 26, x, y, z, 0.1, 1.5, 1.4); p.ring(R.mote, 24, fx.px, fx.py + 0.1, fx.pz, 0.6, 0.4, 2.6, 1.3);
    fx.stamp(D.Shock, fx.px, fx.py, fx.pz, 3.6, 0, 1, 0.3, HEAL, 0.9, 0.05, 0.9); fx.lights.flash(x, y + 0.6, z, FLAME_HOT, 7, 9, 0.9, true);
  }
  private lantern(g: Game) { const e = g.player; anchor(e, Bone.Lantern, this.fx.px, this.fx.py, this.fx.pz, Transform.rot[e]!); }

  /** A deed: wax is dropped over her, and somebody presses a seal into it. */
  deed() { this.s[0] = 0; }

  frame(g: Game) {
    const fx = this.fx, s = this.s, p = fx.parts, so = fx.solids;
    s[2] = Math.max(0, s[2]! - fx.dt * 9);
    if (s[1]! >= 0) {
      const was = s[1]!, t = (s[1] = was + fx.dt);
      if (t > FLARED) s[1] = -1;
      else {
        this.lantern(g);
        const x = at[0]!, y = at[1]!, z = at[2]!, k = smooth(0, 0.08, t) * smooth(FLARED, 0.3, t);
        fx.flame(x, y - 0.05, z, 0.16 * k, 0.75 * k, 1.1, 0.42); p.show(P.Glow, FLAME_HOT, 0.45 * k, x, y, z, 0, 1, 0, 0.95, 0.95, 0.3, 0.4); fx.lights.hold(2003, x, y + 0.4, z, FLAME_HOT, 3.4 * k, 7, LightFlag.Flicker);
        if (t > 0.2 && rnd() < fx.dt * 30) p.spawn(R.moltenDrop, x + spread(0.06), y - 0.12, z + spread(0.06), 0, -0.2, 0, 1.1);
        if (was < 0.55 && t >= 0.55) fx.stamp(D.Puddle, x, fx.py, z, 0.34, 0, 1, 0, MOLTEN, 0.9, 0.95, 6);
      }
    }
    if (s[0]! < 0) return;
    const was = s[0]!, t = (s[0] = was + fx.dt);
    if (t > SEALED) { s[0] = -1; return; }
    // Turned to the camera, a little above her head: a drop that falls and spreads, the stamp, and the seal it leaves.
    const x = fx.px, y = fx.py + 2.75, z = fx.pz, hit = smooth(PRESSED - 0.05, PRESSED, t), gone = smooth(SEALED, SEALED - 0.35, t), wide = (0.13 + 0.2 * smooth(0.12, PRESSED - 0.06, t) + 0.09 * hit) * gone, hot = 0.5 * saturate(1 - (t - 0.15) * 0.9);
    if (t < 0.14) { so.show(S.Glob, SEAL_LIP, 1, 0.5, x, y + 1.1 * (1 - t / 0.14), z, 0.12, 0.17, 0.12, 0, 1, 0, 0, 0.3); return; }
    // The plate's front is its z: tipped back by so much it looks at whoever plays, who sees from the south-east and above.
    so.show(S.Plate, SEAL, 1, hot, x, y, z, wide, wide * 0.97, 0.07 + 0.05 * hit, FACE[0]!, FACE[1]!, FACE[2]!, FACE[3]!, 0.4);
    if (hit > 0.5) { for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + 0.4 + 0.2 * Math.sin(k * 5), o = wide * (0.86 + 0.09 * Math.sin(k * 2.3)), w = wide * (0.3 + 0.08 * Math.sin(k * 3.7)); so.show(S.Glob, SEAL_LIP, 1, hot * 0.6, x + (EX[0]! * Math.cos(a) + EY[0]! * Math.sin(a)) * o, y + (EX[1]! * Math.cos(a) + EY[1]! * Math.sin(a)) * o, z + (EX[2]! * Math.cos(a) + EY[2]! * Math.sin(a)) * o, w, w, w * 0.6, FACE[0]!, FACE[1]!, FACE[2]!, FACE[3]!, (k * 0.13) % 1); }
      // What is on it: a candle, and its flame.
      so.show(S.Candle, SEAL_LIP, 1.5, hot * 0.4, x + EZ[0]! * 0.05 - EY[0]! * wide * 0.22, y + EZ[1]! * 0.05 - EY[1]! * wide * 0.22, z + EZ[2]! * 0.05 - EY[2]! * wide * 0.22, wide * 0.17, wide * 0.32, wide * 0.17, 0, 1, 0, 0, 0.2);
      p.show(P.Flame, FLAME, 0.9 * gone, x + EZ[0]! * 0.12, y + EZ[1]! * 0.12 + wide * 0.12, z + EZ[2]! * 0.12, 0, 1, 0, wide * 0.34, wide * 0.95, 0.4, 0.02, 0.3);
    }
    // The stamp comes down along the way it looks, and goes away again.
    const off = t < PRESSED ? 1.3 * (1 - smooth(0.2, PRESSED, t)) : 1.6 * smooth(PRESSED + 0.12, PRESSED + 0.42, t);
    if (off < 1.25 && t > 0.2) so.show(S.Glob, BRASS, 1, 0, x + EZ[0]! * (0.2 + off), y + EZ[1]! * (0.2 + off), z + EZ[2]! * (0.2 + off), 0.24, 0.24, 0.16, FACE[0]!, FACE[1]!, FACE[2]!, FACE[3]!, 0.1);
    if (was < PRESSED && t >= PRESSED) { p.spawn(R.flare, x, y, z, 0, 0, 0, 1.7); p.burst(R.moltenDrop, 14, x, y, z, 0.2, 2.2, 1); p.burst(R.goldMote, 14, x, y, z, 0.3, 1, 0.5); fx.stamp(D.Shock, fx.px, fx.py, fx.pz, 2.2, 0, 1, 0.25, HERS, 0.8, 0, 0.6); fx.lights.flash(x, y + 0.3, z, HOME, 3, 5, 0.5); }
  }
}

/** The camera stands to the south-east (+x, +z) and looks down by about 50 degrees: the way a thing faces that looks back at it, what is right and up for it, and the turn that brings z there, as an axis and an angle. */
const DOWN = 0.87, EZ = [Math.SQRT1_2 * Math.cos(DOWN), Math.sin(DOWN), Math.SQRT1_2 * Math.cos(DOWN)], EX = [Math.SQRT1_2, 0, -Math.SQRT1_2], EY = [-Math.SQRT1_2 * Math.sin(DOWN), Math.cos(DOWN), -Math.SQRT1_2 * Math.sin(DOWN)];
const FACE = (() => {
  // Round y by 45 degrees, then back round its own x.
  const cy = Math.cos(Math.PI / 8), sy = Math.sin(Math.PI / 8), cp = Math.cos(-DOWN / 2), sp = Math.sin(-DOWN / 2), w = cy * cp, x = cy * sp, y = sy * cp, z = -sy * sp, l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l, 2 * Math.atan2(l, w)];
})();
