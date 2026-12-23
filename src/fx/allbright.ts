/**
 * What Miss Allbright does as it is seen: chalk lines that are written across the deck and stay a while, a margin in red ink, a pointer that comes down, the beam of the lamp going
 * round and the lamp in her hand, the squares of the register, and at the end ten windows across the water. The warnings are drawn like everybody else's.
 * Reads `level.lamp` and the events. Nothing here has a mesh of its own.
 */
import { LightFlag } from '../engine/lights.ts';
import { saturate, smooth } from '../core/math.ts';
import { Transform } from '../game/components.ts';
import { AGAIN } from '../game/data/again.ts';
import { ALLBRIGHT_MOVES, squareAlong, squareAside, SQUARES } from '../game/data/allbright.ts';
import type { Game } from '../game/game.ts';
import { AreaId, SkillId } from '../game/ids.ts';
import { RIVER } from '../world/kit.ts';
import { A, type Swing } from './arcs.ts';
import { D } from './decals.ts';
import type { Fx } from './index.ts';
import type { Rgb } from './palette.ts';
import { P, rnd, spread, type Spec } from './particles.ts';
import { dust, ember, mote, paleFlare, snuffDown, wisp } from './recipes.ts';

const CHALK: Rgb = [0.95, 1.0, 0.98], INK: Rgb = [2.1, 0.16, 0.09], LAMP: Rgb = [2.3, 1.35, 0.5], LAMP_HOT: Rgb = [3.2, 2.1, 0.95], WINDOW: Rgb = [3.0, 1.5, 0.42], DARK: Rgb = [0, 0, 0];
const powder: Spec = { ...dust, color: [1.45, 1.45, 1.38], life: 0.95, size: 0.12, end: 0.5, cover: 0.3, drag: 2.8 };
const crumb: Spec = { kind: P.Drop, color: [1.45, 1.45, 1.38], life: 0.55, size: 0.022, end: 0.016, gravity: 9, drag: 1, vary: 0.5, soft: 0.05 };
/** What floats in the beam. */
const lit: Spec = { kind: P.Glow, color: [1.7, 1.15, 0.55], life: 1.1, size: 0.02, end: 0.014, gravity: 0.03, drag: 0.6, wobble: 0.4, vary: 0.5 };
const wood: Swing = { ...snuffDown, color: CHALK, gain: 1.2, cover: 0.2, sweep: 0.1 };
/** The lamp at the end of her arm: one way, and back. */
const out: Swing = { kind: A.Fire, color: LAMP, gain: 1.1, cover: 0.15, from: 1.3, to: -1.3, r0: 0.62, h0: 1.35, r1: 1, h1: 0.95, sweep: 0.24, linger: 0.34, tail: 0.95 }, home: Swing = { ...out, from: -1.25, to: 1.25 };

/** Where the windows are, from the lamp: across the water, straight on for whoever looks. `ROW`: metres from one to the next. */
const BANK = 25, ROW = 2.5, HIGH = [1.6, 2.3, 1.5, 1.9, 2.6, 1.6, 2.1, 1.5, 2.4] as const, S = Math.SQRT1_2;
/** Keys of the lights that are held, far from those of bodies and bolts. */
const KEY = 91000;

export class AllbrightFx {
  private readonly fx: Fx;
  private other = false;
  /** How bright the beam is, how bright the lamp in her hand, how far the squares are there, what is still owed to the air; then the ten windows. */
  private readonly s = new Float32Array(5); private readonly on = new Float32Array(10);
  constructor(fx: Fx) { this.fx = fx; }
  attach() { this.s.fill(0); this.on.fill(0); }

  /** Her blows as they land. `wide`: half the width of a line. True when it was one of hers. */
  blow(g: Game, skill: number, who: number, x: number, y: number, z: number, dx: number, dz: number, r: number, wide: number): boolean {
    if (skill < SkillId.AllbrightLines || skill > SkillId.AllbrightAgain) return false;
    const fx = this.fx, p = fx.parts, share = p.share, yaw = Math.atan2(dx, dz);
    switch (skill) {
      case SkillId.AllbrightLines: case SkillId.AllbrightPage: {
        // Written from its near end to its far one, and it stays until the page is turned.
        const red = skill === SkillId.AllbrightPage, half = r / 2;
        fx.stamp(D.FireLine, x + dx * half, y, z + dz * half, red ? 0.15 : 0.15, dx, dz, half, red ? INK : CHALK, red ? 0.9 : 0.85, 0, red ? 5 : 3.2);
        fx.stamp(D.FireLine, x + dx * half, y, z + dz * half, wide * 0.9, dx, dz, half, red ? INK : CHALK, 0.22, 0, 0.7);
        for (let i = 0; i < r * 2.2 * share; i++) { const d = rnd() * r, late = d * 0.012, off = spread(wide * 0.5), px = x + dx * d + dz * off, pz = z + dz * d - dx * off; p.spawn(i % 3 === 0 ? powder : crumb, px, y + 0.08, pz, spread(0.5) + dx, i % 3 === 0 ? 0.35 : 1.3 + rnd(), spread(0.5) + dz, 1, late); }
        return true;
      }
      case SkillId.AllbrightPoint:
        fx.smear(wood, x - S * 0.9, y, z - S * 0.9, Math.PI / 4, 1.5, 0);
        fx.stamp(D.Cracks, x, y, z, r * 0.8, 0, 1, 0, DARK, 0, 0.55, 3.5); fx.stamp(D.Shock, x, y, z, r * 1.1, 0, 1, 0.3, CHALK, 0.8, 0.2, 0.4);
        p.burst(crumb, 16, x, y + 0.1, z, 0.15, 2.4, 2.2); p.ring(powder, 9, x, y + 0.12, z, 0.3, 1.9, 0.3); p.spawn(paleFlare, x, y + 0.2, z, 0, 0, 0, 0.9);
        return true;
      case SkillId.AllbrightBeam:
        // The light itself is drawn below, all the time. Where it comes over somebody it hisses a little.
        if (g.player >= 0) { const ox = fx.px - x, oz = fx.pz - z, d = Math.sqrt(ox * ox + oz * oz); if (d < r && d > 0.1 && (ox * dx + oz * dz) / d > Math.cos(wide)) { p.burst(mote, 7, fx.px, fx.py + 0.9, fx.pz, 0.35, 0.7, 0.8); p.spawn(wisp, fx.px, fx.py + 1.3, fx.pz, 0, 0.4, 0, 1.3); } }
        return true;
      case SkillId.AllbrightSwing: {
        this.other = !this.other;
        fx.smear(this.other ? out : home, x, y, z, yaw, r, who);
        for (let i = 0; i < 20 * share; i++) { const a = yaw + spread(1.15), q = Math.sin(a), c = Math.cos(a); p.spawn(i % 2 ? ember : lit, x + q * r * 0.88, y + 0.7 + rnd() * 0.5, z + c * r * 0.88, q * 1.4 + c * 2, 0.5, c * 1.4 - q * 2, 1, rnd() * 0.12); }
        fx.lights.flash(x + dx * r * 0.6, y + 1.2, z + dz * r * 0.6, LAMP_HOT, 2.6, 6, 0.3);
        return true;
      }
      case SkillId.AllbrightCall:
        // The light falls on the spot, from high up on her side of it.
        p.show(P.Beam, LAMP, 0.5, x, y, z, 0, 1, 0, r * 0.9, 5, rnd()); fx.stamp(D.Glow, x, y, z, r * 1.25, 0, 1, 0, LAMP, 0.9, 0, 0.7); fx.stamp(D.Shock, x, y, z, r, 0, 1, 0.2, LAMP_HOT, 0.7, 0, 0.4);
        p.ring(ember, 14, x, y + 0.1, z, r * 0.8, 0.5, 1.8, 0.9); fx.lights.flash(x, y + 1.6, z, LAMP_HOT, 3, 5, 0.4);
        return true;
      default: // The register: what was not hers to stand on.
        for (let d = 1.5; d < r; d += 3) { const k = Math.min(wide, 9); for (let i = 0; i < 2 * share; i++) { const off = spread(k), px = x + dx * d + dz * off, pz = z + dz * d - dx * off; if (i === 0) p.spawn(powder, px, y + 0.1, pz, spread(0.6), 0.5, spread(0.6), 0.7, rnd() * 0.08); p.spawn(crumb, px, y + 0.1, pz, spread(0.8), 1.8, spread(0.8)); } }
        return true;
    }
  }

  /** She has begun another part. */
  phase(e: number, phase: number) {
    const fx = this.fx, p = fx.parts, x = Transform.x[e]!, y = Transform.y[e]!, z = Transform.z[e]!;
    fx.stamp(D.Shock, x, y, z, 12, 0, 1, 0.22, phase === 2 ? LAMP : CHALK, 0.7, 0.2, 1.3);
    p.ring(powder, 34, x, y + 0.3, z, 0.8, 4.2, 0.7, 1.5); p.ring(crumb, 26, x, y + 0.8, z, 0.5, 2.6, 2.4);
    // The leaves of the book go up.
    for (let i = 0; i < 26 * p.share; i++) p.spawn(leaf, x + spread(0.3), y + 1.1 + rnd() * 0.4, z + spread(0.3), spread(2.6), 1.6 + rnd() * 2, spread(2.6), 1, rnd() * 0.25);
  }

  /** The light, the squares and the windows. After the warnings, so that chalk lies over the dark of them. */
  frame(g: Game) {
    const fx = this.fx, l = g.level.lamp, dt = fx.dt, s = this.s, playing = g.level.bossPhase > 0;
    s[0] = playing ? l.beam : Math.max(0, s[0]! - dt); s[1] = s[1]! + ((l.held && l.lit > 0 ? 1 : 0) - s[1]!) * Math.min(1, dt * 5);
    if (s[0]! > 0.01) this.beam(l.x, l.z, l.angle, s[0]!);
    if (s[1]! > 0.02) this.hand(g, s[1]!);
    this.squares(g);
    if (l.windows > 0 || this.on[0]! > 0) this.windows(g);
  }

  private beam(x: number, z: number, angle: number, k: number) {
    const fx = this.fx, p = fx.parts, dx = Math.sin(angle), dz = Math.cos(angle), reach = ALLBRIGHT_MOVES.beam.reach, flick = 1 + 0.05 * Math.sin(fx.time * 13) + 0.04 * Math.sin(fx.time * 21.3), b = k * flick;
    // In the air, from the lamp down to the end of the deck; and where it lies on the boards.
    p.show(P.Beam, LAMP, 0.26 * b, x + dx * 0.3, 2.7, z + dz * 0.3, dx, -0.2, dz, 1.5, reach * 1.05, 0.31);
    p.show(P.Beam, LAMP_HOT, 0.15 * b, x + dx * 0.3, 2.7, z + dz * 0.3, dx, -0.2, dz, 0.55, reach * 0.9, 0.77);
    for (let i = 0; i < 11; i++) { const d = 1.2 + i * 1.08; fx.decals.push(D.Glow, x + dx * d, 0, z + dz * d, 0.75 + d * 0.16, 0, 1, 0, LAMP, 0.085 * b * (1 - i * 0.035), 0, 0, i * 0.2); }
    for (let i = 0; i < 3; i++) { const d = 3 + i * 3.8; fx.lights.hold(KEY + i, x + dx * d, 1.5, z + dz * d, LAMP, 1.15 * b, 4.4, LightFlag.NoShadow); }
    p.show(P.Glow, LAMP_HOT, 0.14 * b, x, 2.75, z, 0, 1, 0, 0.8, 0.8, 0.5, 0.6);
    const s = this.s; s[3] = Math.min(4, s[3]! + fx.dt * 34 * p.share * k);
    while (s[3]! >= 1) { s[3] = s[3]! - 1; const d = 1.5 + rnd() * (reach - 2), off = spread(d * 0.13); p.spawn(lit, x + dx * d + dz * off, 0.4 + rnd() * 1.9, z + dz * d - dx * off, spread(0.2), spread(0.1), spread(0.2)); }
  }

  /** The lamp she carries. */
  private hand(g: Game, k: number) {
    const fx = this.fx, p = fx.parts, l = g.level.lamp, y = 1.25, b = k * l.lit * (1 + 0.06 * Math.sin(fx.time * 11));
    fx.flame(l.x, y - 0.12, l.z, 0.085, 0.3 * b, 1, 0.63);
    p.show(P.Glow, LAMP_HOT, 0.34 * b, l.x, y, l.z, 0, 1, 0, 0.75, 0.75, 0.63, 0.4); p.show(P.Glow, LAMP, 0.07 * b, l.x, y, l.z, 0, 1, 0, 2.2, 2.2, 0.2, 0.8);
    fx.decals.push(D.Glow, l.x, 0, l.z, 3.4, 0, 1, 0, LAMP, 0.3 * b, 0, 0, 0.4);
    fx.lights.hold(KEY + 4, l.x, y + 0.4, l.z, LAMP, 2.2 * b, 8.5, LightFlag.Flicker);
  }

  /** Ten squares in chalk. They light up in their order, and the count stops at the one she calls. */
  private squares(g: Game) {
    const fx = this.fx, c = g.level.lamp.course, s = this.s, here = g.time < c.till && c.called > 0;
    s[2] = saturate(s[2]! + (here ? fx.dt * 5 : -fx.dt * 2.5));
    if (s[2]! < 0.02 || c.called === 0) return;
    const half = SQUARES.size / 2, since = g.time - c.from, upTo = Math.floor(since / AGAIN.allbright.count) + 1;
    for (let n = 1; n <= SQUARES.count; n++) {
      const a = squareAlong(n), b = squareAside(n), x = c.x + c.ux * a + c.uz * b, z = c.z + c.uz * a - c.ux * b, called = n === c.called && upTo >= n, lights = !called && upTo === n;
      // Chalk, a hand's breadth inside its place.
      for (let k = 0; k < 4; k++) { const sx = k === 0 ? 1 : k === 1 ? -1 : 0, sz = k === 2 ? 1 : k === 3 ? -1 : 0, e = half - 0.09; fx.decals.push(D.FireLine, x + sx * e, 0, z + sz * e, called ? 0.12 : 0.085, sz === 0 ? 0 : 1, sz === 0 ? 1 : 0, e, called ? LAMP_HOT : CHALK, (called ? 1.3 : lights ? 1.4 : 0.6) * s[2]!, 0, 0, n * 0.17 + k * 0.05); }
      if (called || lights) fx.decals.push(D.Glow, x, 0, z, half * 1.25, 0, 1, 0, called ? LAMP : CHALK, (called ? 0.34 + 0.1 * Math.sin(fx.time * 9) : 0.4) * s[2]!, 0, 0, n * 0.3);
      if (called) { fx.parts.show(P.Beam, LAMP, 0.16 * s[2]!, x, 0, z, 0, 1, 0, half * 0.9, 3.4, n * 0.1); fx.lights.hold(KEY + 5, x, 1.4, z, LAMP, 0.8 * s[2]!, 3.6, LightFlag.NoShadow); }
    }
  }

  /** Nine across the water, one after the other, and then, lower down and by itself, the one at the ferry house. */
  private windows(g: Game) {
    const fx = this.fx, p = fx.parts, l = g.level.lamp, on = this.on, dt = fx.dt;
    for (let i = 0; i < 10; i++) {
      const k = (on[i] = l.windows > i ? Math.min(1, on[i]! + dt * 1.6) : 0); if (k <= 0) continue;
      const ferry = i === 9, across = ferry ? -5.7 * ROW : (i - 4) * ROW + ((i * 7) % 3 - 1) * 0.35, far = ferry ? BANK - 6 : BANK + ((i * 5) % 4) * 0.8, y = ferry ? 0.7 : HIGH[i]!, x = l.x - S * far + S * across, z = l.z - S * far - S * across, e = smooth(0, 1, k), b = e * (1 + 0.04 * Math.sin(fx.time * 7 + i * 2.1)), first = 1 + 1.4 * saturate(1 - Math.abs(k - 0.5) * 2);
      const w = ferry ? 0.42 : 0.3;
      // Two panes, a glow round them, and a streak on the river.
      p.show(P.Glow, WINDOW, 0.9 * b * first, x, y, z, 0, 1, 0, w, w * 1.25, 0.1 + i * 0.09, 0.05); p.show(P.Glow, WINDOW, 0.11 * b * first, x, y, z, 0, 1, 0, 2.1, 2.1, 0.5, 0.1);
      p.show(P.Beam, WINDOW, 0.13 * b, x + S * 1.4, RIVER + 0.12, z + S * 1.4, S, 0.02, S, 0.24, 4.6, 0.2 + i * 0.07);
    }
  }
}
const leaf: Spec = { kind: P.Straw, color: [1.1, 1.08, 0.98], life: 2.4, size: 0.2, end: 0.19, gravity: 1.4, drag: 1.9, spin: 5, cover: 0.95, vary: 0.4, wobble: 0.9, soft: 0.05 };
/** Only where she is. */
export const forAllbright = (fx: Fx, area: number): AllbrightFx | null => (area === AreaId.School ? new AllbrightFx(fx) : null);
