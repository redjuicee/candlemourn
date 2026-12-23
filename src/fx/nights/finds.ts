/**
 * What the finds look like when they do something (Ev.Find), each in a way of its own and small: they come often, and the blow they belong to
 * is hers. With them, a beloved thing that got better (Ev.Fond), another year in the trade (Ev.Year) and a deed written down (Ev.Deed).
 */
import { saturate, smooth, TAU } from '../../core/math.ts';
import { LightFlag } from '../../engine/lights.ts';
import { Health, Transform } from '../../game/components.ts';
import { BELOVED, FIND, Find, worth } from '../../game/data/finds.ts';
import type { Game } from '../../game/game.ts';
import { Rarity } from '../../game/ids.ts';
import { anchor, at, Bone } from '../anchors.ts';
import { A, type Swing } from '../arcs.ts';
import { D } from '../decals.ts';
import type { Fx } from '../index.ts';
import { EMBER, FLAME, FLAME_HOT, HEAL, HOME, MOLTEN, type Rgb } from '../palette.ts';
import { P, rnd, spread, type Spec } from '../particles.ts';
import * as R from '../recipes.ts';
import { S } from '../solids.ts';
import { HERS, OWN_LIGHT, PALE_GOLD, WINDOW } from './colors.ts';

/** The rose gold of a beloved thing, as on its label. */
export const DEAR: Rgb = [2.0, 0.92, 1.05];
const WASH: Rgb = [0.62, 0.86, 0.95], CHALK: Rgb = [0.95, 0.95, 0.88], LINEN: Rgb = [0.75, 0.85, 0.95], WOOL: Rgb = [1.5, 0.5, 0.42], RUBBLE: Rgb = [0.3, 0.3, 0.31], BEAN: Rgb = [0.24, 0.32, 0.09], CHINA: Rgb = [0.8, 0.84, 0.9], CHINA_BLUE: Rgb = [0.12, 0.2, 0.5], SEAL: Rgb = [0.62, 0.035, 0.028], SEAL_LIP: Rgb = [0.72, 0.045, 0.034], BRASS: Rgb = [0.85, 0.40, 0.10], BLACK: Rgb = [0, 0, 0], RAIN: Rgb = [0.55, 0.72, 0.85], CLOTH: Rgb = [1.4, 1.2, 0.95], GREEN: Rgb = [0.75, 1, 0.35];
const suds: Spec = { ...R.drop, color: LINEN, life: 0.75, size: 0.055, end: 0.045, gravity: 1.4, drag: 2.6, wobble: 0.3 };
const feather: Spec = { kind: P.Straw, color: [0.85, 0.82, 0.74], life: 1.5, size: 0.15, end: 0.13, gravity: 1.2, drag: 2.8, spin: 7, wobble: 0.45, cover: 0.95, vary: 0.4 };
const petal: Spec = { ...feather, color: [0.95, 0.78, 0.74], size: 0.085, end: 0.07, life: 0.9 };
const cold: Spec = { ...R.drop, color: RAIN, life: 0.6, size: 0.05, end: 0.03 };
const milky: Spec = { ...R.paleMote, color: [1.5, 1.3, 1.0], life: 1.1, size: 0.05 };
const drop: Spec = { ...R.drop, color: [1.5, 0.12, 0.1], life: 0.55, size: 0.05, end: 0.03 };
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

// The seventeen that only change a number: each has one small sign, seen where it counts and gone in half a second.
const PLAID: Rgb = [0.3, 0.05, 0.045], WHISPER: Rgb = [0.8, 0.72, 1.7], CREAM: Rgb = [1.5, 1.25, 0.85], STEEL: Rgb = [1.1, 1.2, 1.4], CRUST: Rgb = [0.62, 0.34, 0.12], EARTH: Rgb = [0.2, 0.125, 0.075], MOSS = OWN_LIGHT[2]!, BRONZE = OWN_LIGHT[1]!, HIVE = OWN_LIGHT[3]!, RIBBON = OWN_LIGHT[4]!, OIL: Rgb = [1.9, 1.05, 0.32];
/** A blanket held up round her on the side the blow came from. */
const blanket: Swing = { kind: A.Wax, color: PLAID, gain: 0, cover: 0.8, from: 1.5, to: -1.5, r0: 0.58, h0: 0.25, r1: 0.66, h1: 1.3, sweep: 0.1, linger: 0.34, tail: 1 };
/** The ham hook's own reach: only the outermost hand's breadth of the swing. */
const hook: Swing = { ...R.reap1, color: STEEL, gain: 1.15, cover: 0, from: 1.15, to: -1.15, r0: 0.86, h0: 0.95, h1: 0.92, sweep: 0.1, linger: 0.2, tail: 0.9 };
const fluff: Spec = { ...feather, color: [0.5, 0.2, 0.13], size: 0.07, end: 0.05, life: 0.9 };
const hush: Spec = { ...R.wisp, color: [0.3, 0.27, 0.5], life: 0.8, size: 0.09, end: 0.34, cover: 0.42, gravity: -0.5 };
/** Steam that is seen: from a kettle, a pie, a hot dish. */
const puff: Spec = { ...R.wisp, color: [1.0, 0.92, 0.8], life: 1, size: 0.1, end: 0.38, cover: 0.42 };
const psst: Spec = { ...R.flare, color: WHISPER, life: 0.2 };
const oil: Spec = { ...R.moltenDrop, color: OIL, life: 0.5, size: 0.038 };
const rush: Spec = { kind: P.Spark, color: PALE_GOLD, life: 0.34, size: 0.03, end: 0.006, drag: 2.4, stretch: 0.12, vary: 0.4 };
const rest: Spec = { ...R.gather, color: [MOSS[0] * 1.2, MOSS[1] * 1.2, MOSS[2] * 1.2], life: 0.85, size: 0.06 };
const pollen: Spec = { ...R.goldMote, color: HIVE, life: 0.8, size: 0.045 };
const ribbon: Spec = { ...feather, color: [0.75, 0.76, 0.8], size: 0.12, end: 0.1, life: 1.1 };
const crape: Spec = { ...ribbon, color: [0.02, 0.02, 0.024] };
/** Drawn in from all sides, into the bell. */
const gathers: Spec = { ...R.gather, color: [BRONZE[0] * 1.4, BRONZE[1] * 1.4, BRONZE[2] * 1.4], life: 0.42, size: 0.05 };
/** Sound that can be seen: bronze, and it flies straight. */
const chimes: Spec = { ...R.glint, color: [BRONZE[0] * 1.8, BRONZE[1] * 1.8, BRONZE[2] * 1.8], life: 0.6, size: 0.11, end: 0.04 };
const smoked: Spec = { ...R.wisp, color: [0.85, 0.7, 0.45], life: 1.6, size: 0.16, end: 0.65, cover: 0.42, gravity: -0.35 };
const earthDust: Spec = { ...R.dust, color: [0.36, 0.26, 0.18], life: 0.8, size: 0.24, end: 0.7, cover: 0.45 };

/** What the lamp, the boots and the gloves she wears leave of themselves, by their id; the others are the colour of all that is hers. Only what is cherished or beloved. */
const TINTS: Readonly<Record<string, Rgb>> = {
  skerry_lamp: WINDOW, turley_lamp: OIL, attley_lamp: CREAM, duchess_boots: RAIN, last_boots: PALE_GOLD, sparrow_boots: [1.5, 0.75, 0.3], dray_gloves: [1.9, 0.95, 0.9], thornley_mitts: WOOL, fipps_gloves: MOSS,
};
const WORN_LANTERN = 2, WORN_GLOVES = 5, WORN_BOOTS = 6;
const step: Spec = { ...R.mote, life: 0.9, size: 0.046, end: 0.012, gravity: -0.35, wobble: 0.2, vary: 0.3 }, touch: Spec = { ...R.spark, life: 0.3, size: 0.018 };
/** One recipe for each colour that is worn, made once: a recipe is read as it stands. */
const STEPS = new Map<Rgb, Spec>(), TOUCHES = new Map<Rgb, Spec>();
for (const c of [HERS, ...Object.values(TINTS)]) { STEPS.set(c, { ...step, color: [c[0] * 1.5, c[1] * 1.5, c[2] * 1.5] }); TOUCHES.set(c, { ...touch, color: [c[0] * 1.5, c[1] * 1.5, c[2] * 1.5] }); }

/** Seconds a seal is seen, when the stamp comes down on it, and how long the lantern stands open. */
const SEALED = 2.7, PRESSED = 0.42, FLARED = 1.8;

export class Finds {
  private readonly fx: Fx;
  /** How long ago a deed was sealed, and a year began (-1: long). How much goes off just now, as in kind.ts. */
  private readonly s = new Float32Array([-1, -1, 0]);
  /** What is worn: when it was last looked at; how bright lamp, boots, gloves and whatever is beloved are (0: none of it); how far she has walked since the last mote, and from where. */
  private seen = -1; private readonly w = new Float32Array(7); private lamp: Rgb = HERS; private boots: Spec = step; private gloves: Spec = touch;
  constructor(fx: Fx) { this.fx = fx; }

  /** Three things she wears that can be told from across the room, and a mote that goes round with whatever is beloved. Reads her things only when they change. */
  private wear(g: Game) {
    const { ps } = g, w = this.w;
    this.seen = ps.itemsVersion; w[0] = w[1] = w[2] = w[3] = 0;
    for (let i = 0; i < ps.equipped.length; i++) {
      const it = ps.equipped[i];
      if (!it || it.rarity < Rarity.Cherished) continue;
      const dear = it.rarity === Rarity.Beloved, k = dear ? 1.3 + 0.7 * saturate(it.count / (BELOVED.each * BELOVED.most)) : 1, c = TINTS[it.base] ?? HERS;
      if (dear) w[3] = Math.max(w[3]!, k);
      if (i === WORN_LANTERN) { w[0] = k; this.lamp = c; } else if (i === WORN_BOOTS) { w[1] = k; this.boots = STEPS.get(c) ?? step; } else if (i === WORN_GLOVES) { w[2] = k; this.gloves = TOUCHES.get(c) ?? touch; }
    }
  }
  /** Her hands have done something: a few sparks off the gloves. */
  worked(g: Game) { const k = this.w[2]!; if (k <= 0) return; anchor(g.player, Bone.Weapon, this.fx.px, this.fx.py, this.fx.pz, Transform.rot[g.player]!); this.fx.parts.burst(this.gloves, 3 * k, at[0]!, at[1]!, at[2]!, 0.08, 1.8, 0.9); }
  private worn(g: Game) {
    const fx = this.fx, p = fx.parts, w = this.w;
    if (this.seen !== g.ps.itemsVersion) this.wear(g);
    // Old Esther Quay's: the less she has, the higher the light in her hand burns, for as long as that is so.
    const nearly = g.ps.dead ? 0 : worth(g.ps, Find.ofQuay) > 0 ? saturate(1 - Health.hp[g.player]! / Math.max(1, Health.max[g.player]!) / FIND.ofQuay.under) : 0;
    if (nearly > 0.05) {
      this.lantern(g);
      const beat = nearly * (0.85 + 0.15 * Math.sin(fx.time * 7.3));
      p.show(P.Glow, OIL, 0.5 * beat, at[0]!, at[1]! + 0.1, at[2]!, 0, 1, 0, 0.9 + 0.7 * nearly, 0.9 + 0.7 * nearly, 0.7, 0.35);
      if (rnd() < fx.dt * 16 * nearly) p.spawn(R.fireSmall, at[0]! + spread(0.05), at[1]! + 0.12, at[2]! + spread(0.05), 0, 0.9 + nearly, 0, 0.5 + 0.4 * nearly);
      if (rnd() < fx.dt * 9 * nearly) p.spawn(R.ember, at[0]! + spread(0.1), at[1]! + 0.2, at[2]! + spread(0.1), spread(0.4), 1.4, spread(0.4), 1);
    }
    if (w[0]! + w[1]! + w[3]! <= 0 || g.ps.dead) return;
    if (w[0]! > 0) {
      this.lantern(g);
      const beat = w[0]! * (0.92 + 0.08 * Math.sin(fx.time * 2.1));
      p.show(P.Glow, this.lamp, 0.16 * beat, at[0]!, at[1]!, at[2]!, 0, 1, 0, 0.62, 0.62, 0.7, 0.35);
      if (rnd() < fx.dt * 1.6 * w[0]!) p.spawn(STEPS.get(this.lamp) ?? step, at[0]! + spread(0.12), at[1]!, at[2]! + spread(0.12), 0, 0.1, 0, 0.8);
    }
    if (w[1]! > 0) {
      const dx = fx.px - w[5]!, dz = fx.pz - w[6]!, d = Math.sqrt(dx * dx + dz * dz);
      w[5] = fx.px; w[6] = fx.pz;
      if (d < 1.5) w[4] = w[4]! + d;
      if (w[4]! > 0.5 / w[1]!) { w[4] = 0; for (let k = 0; k < 2; k++) p.spawn(this.boots, fx.px + spread(0.14), fx.py + 0.06, fx.pz + spread(0.14), 0, 0.15, 0, 1); }
    }
    if (w[3]! > 0) { const a = fx.time * 0.9; p.show(P.Glow, DEAR, 0.5 * w[3]! * (0.8 + 0.2 * Math.sin(fx.time * 3.1)), fx.px + Math.cos(a) * 0.5, fx.py + 1.05 + 0.12 * Math.sin(a * 1.7), fx.pz + Math.sin(a) * 0.5, 0, 1, 0, 0.05 + 0.02 * w[3]!, 0.05 + 0.02 * w[3]!, 0.2, 0.1); }
  }
  clear() { this.seen = -1; this.s[0] = this.s[1] = -1; this.s[2] = 0; }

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
      // Three rings of bow wave where she pushed off.
      case Find.ofTallis: for (let k = 0; k < 3; k++) fx.stamp(D.Shock, x, y, z, r * (0.6 + k * 0.3), 0, 1, 0.14, WASH, 0.75 - k * 0.2, 0.05, 0.5 + k * 0.12, k * 0.07); p.ring(suds, 18 * few + 6, x, y + 0.15, z, 0.5, r * 1.5, 1.3, 0.8); break;
      // One ring of a hand bell, and everybody looks for a bench.
      case Find.sitDown: for (let k = 0; k < 2; k++) fx.stamp(D.Shock, x, y, z, r * (0.7 + k * 0.35), 0, 1, 0.16, CHALK, 0.6 - k * 0.2, 0.04, 0.6, k * 0.14); p.ring(milky, 16, x, y + 1.1, z, 0.5, r * 0.8, 0.4, 1); break;
      // Something small, brought back at a run.
      case Find.bringsBack: { const d = Math.max(0.01, Math.sqrt(dx * dx + dz * dz)); for (let k = 0; k < 7; k++) { const t = 0.35 + 0.65 * (k / 7); p.spawn(R.goldMote, x + dx * t, y + 0.35 + 0.25 * Math.abs(Math.sin(t * 9)), z + dz * t, dx / d, 0.3, dz / d, 0.9, k * 0.03); } break; }
      // A line round where she stands, and it is hers now.
      case Find.holdsFast: for (let k = 0; k < 2; k++) fx.stamp(D.Shock, x, y, z, r * (1 - k * 0.2), 0, 1, 0.1, PALE_GOLD, 0.8 - k * 0.3, 0.05, 0.9, k * 0.12); p.ring(R.goldMote, 14, x, y + 0.1, z, r * 0.9, -0.2, 1.1, 1); break;
      // A block of stone, from nowhere anybody was looking.
      case Find.wedge: fx.solids.chips(RUBBLE, 0, 14 * few + 6, x, y + 1.6, z, y, 0, 0, 3.4, 1.6, 0.2, 2.6); p.burst(R.dust, 9, x, y + 0.3, z, 0.7, 1.8, 0.6, 0, 0, 1.4); fx.stamp(D.Shock, x, y, z, r * 1.1, 0, 1, 0.28, RUBBLE, 1.4, 0.2, 0.55); break;
      // It went past her, and what it stirred up goes into the lantern.
      case Find.goodMiss: { const turn = Transform.rot[g.player]!; fx.arcs.play(past, fx.px, fx.py, fx.pz, turn + Math.PI, 1.15); for (let k = 0; k < 9; k++) p.spawn(R.gather, fx.px + spread(1), fx.py + 0.3 + rnd(), fx.pz + spread(1), spread(1.5), 1, spread(1.5), 0.9, k * 0.02); for (let k = -1; k <= 1; k += 2) fx.stamp(D.Print, fx.px + Math.cos(turn) * 0.14 * k, fx.py, fx.pz - Math.sin(turn) * 0.14 * k, 0.17, Math.sin(turn), Math.cos(turn), 0, BLACK, 1, 0.5, 1.6); break; }
      // The face of a clock at her feet, going round once.
      case Find.ofTasker: fx.stamp(D.Mark, fx.px, fx.py, fx.pz, 1.15, 0, 1, 12, PALE_GOLD, 0.85, 0.35, 1.1); p.spawn(R.glint, fx.px, fx.py + 1.3, fx.pz, 0, 0, 0, 1.2); break;
      // Straight through a puddle.
      case Find.dryFeet: p.ring(cold, 14, fx.px, fx.py + 0.1, fx.pz, 0.25, 2.2, 2.6); fx.stamp(D.Ripple, fx.px, fx.py, fx.pz, 1.5, 0, 1, 0.5, RAIN, 0.8, 0.2, 0.7); break;
      // A blanket: it settles round her knees, and then it is what the blow lands on.
      case Find.stoodStill:
        if (r <= 0) { fx.stamp(D.Vigil, fx.px, fx.py, fx.pz, 0.95, 0, 1, 0, WOOL, 0.35, 0.12, 0.9); p.ring(fluff, 6, fx.px, fx.py + 0.5, fx.pz, 0.45, 0.2, 0.3); }
        else { fx.arcs.play(blanket, fx.px, fx.py, fx.pz, Transform.rot[g.player]!, 1.05); p.burst(fluff, 7, fx.px, fx.py + 0.9, fx.pz, 0.4, 0.9, 0.5); }
        break;
      // Too full: it runs over, and what runs over is alight.
      case Find.brimful: this.lantern(g); p.burst(oil, 5, at[0]!, at[1]!, at[2]!, 0.06, 1.1, 0.8, (x - fx.px) * 0.8, (z - fx.pz) * 0.8); p.spawn(R.flash, at[0]!, at[1]!, at[2]!, 0, 0, 0, 0.5); p.burst(R.fireSmall, 2, x, y + 0.9, z, 0.15, 0.5, 0.6); break;
      // The same joke, once more: a point more on the ring each time, until she laughs.
      case Find.insist: fx.stamp(D.Mark, x, y, z, 0.42 + 0.035 * r, 0, 1, r, PALE_GOLD, 0.35 + 0.05 * r, 0.15, 0.55); if (r >= 7.5) p.spawn(R.glint, x, y + 1.2, z, 0, 0, 0, 1.5); break;
      // The dark man has moved. Now the pale one.
      case Find.turnAbout: fx.stamp(D.Shock, fx.px, fx.py, fx.pz, 0.9, 0, 1, 0.3, BLACK, 0, 0.7, 0.26); fx.stamp(D.Shock, fx.px, fx.py, fx.pz, 1.25, 0, 1, 0.2, CREAM, 0.75, 0, 0.34, 0.09); anchor(g.player, Bone.Weapon, fx.px, fx.py, fx.pz, Transform.rot[g.player]!); p.spawn(R.paleFlare, at[0]!, at[1]!, at[2]!, 0, 0, 0, 0.45, 0.06); break;
      // Somebody whispered.
      case Find.unawares: fx.stamp(D.Dark, x, y, z, 1, 0, 1, 0, BLACK, 0, 0.55, 0.6); p.burst(hush, 4, x, y + 1.35, z, 0.18, 0.35, 0.2); p.spawn(psst, x, y + 1.45, z, 0, 0, 0, 0.55); break;
      // All the way from back there.
      case Find.goodRun: { const turn = Transform.rot[g.player]!, fxd = Math.sin(turn), fzd = Math.cos(turn), n = 4 + 10 * r; for (let k = 0; k < n; k++) p.spawn(rush, fx.px - fxd * (0.5 + rnd() * 1.1) + spread(0.35), fx.py + 0.25 + rnd() * 1.1, fx.pz - fzd * (0.5 + rnd() * 1.1) + spread(0.35), fxd * 6.5, 0, fzd * 6.5, 1, rnd() * 0.08); p.burst(R.dust, 3, fx.px - fxd * 0.5, fx.py + 0.12, fx.pz - fzd * 0.5, 0.2, 0.6, 0.2, -fxd, -fzd, 0.6); break; }
      // It has begun to sing.
      case Find.kettle: for (let k = 0; k < 6; k++) p.spawn(puff, fx.px + spread(0.16), fx.py + 1.25, fx.pz + spread(0.16), spread(0.35), 0.9, spread(0.35), 0.9, k * 0.1); p.ring(R.gather, 8, fx.px, fx.py + 0.5, fx.pz, 0.75, 0.3, 0.5, 1.2); break;
      // Tied from the lamp to her.
      case Find.saveString: fx.nights.pull(g, x, 1.3, z, g.player, fx.px, fx.pz, CREAM); fx.stamp(D.Mark, fx.px, fx.py, fx.pz, 0.9, 0, 1, Math.max(1, r), CREAM, 0.7, 0.2, 1.4); break;
      case Find.longReach: fx.arcs.play(hook, x, y, z, Math.atan2(dx, dz), r); break;
      // It comes along, and drips.
      case Find.carried: p.burst(R.moltenDrop, 3, x, y + 0.5, z, 0.06, 0.5, 0.6); fx.stamp(D.Glow, x, y, z, 0.7, 0, 1, 0, CREAM, 0.3, 0, 0.8); break;
      // Two of them, one inside the other, a little out of tune.
      case Find.twoHums: for (let k = 0; k < 2; k++) fx.stamp(D.Shock, x, y, z, 0.75 + 0.4 * k, 0, 1, 0.1, BRONZE, 0.6, 0, 0.42, k * 0.13); break;
      case Find.ringHome: fx.solids.chips(CRUST, 0.06, 9, fx.px, fx.py + 0.4, fx.pz, fx.py, 0, 0, 2.2, 2.6, 0.085, 1.7); fx.stamp(D.Shock, fx.px, fx.py, fx.pz, r * 0.5, 0, 1, 0.16, CREAM, 0.45, 0, 0.34); p.ring(R.dust, 6, fx.px, fx.py + 0.12, fx.pz, 0.35, r * 0.9, 0.2, 0.6); for (let k = 0; k < 3; k++) p.spawn(puff, fx.px + spread(0.3), fx.py + 0.25, fx.pz + spread(0.3), 0, 0.6, 0, 0.8, k * 0.08); break;
      // Over the shoulder: it leaves from behind her head.
      case Find.overShoulder: fx.solids.chips(EARTH, 0, 14, fx.px, fx.py + 1.5, fx.pz, fx.py, dx * 4.5, dz * 4.5, 1.1, 2.2, 0.12, 1.9); p.burst(earthDust, 4, fx.px + dx * 0.5, fx.py + 1.3, fx.pz + dz * 0.5, 0.2, 0.5, 0.2, dx * 2.4, dz * 2.4); break;
      // Somebody rests, and it does her good.
      case Find.restful: for (let k = 0; k < 7; k++) p.spawn(rest, x + spread(0.4), 0.25, z + spread(0.4), spread(0.6), 1.3, spread(0.6), 1, k * 0.05); fx.stamp(D.Glow, x, 0, z, 0.9, 0, 1, 0, MOSS, 0.22, 0, 0.7); break;
      // Heard in the hive: it hums, on the side of whoever was meant.
      case Find.callHome: { const d = Math.max(0.01, Math.sqrt(dx * dx + dz * dz)); fx.stamp(D.Shock, x, 0, z, 1.05, 0, 1, 0.16, HIVE, 0.7, 0, 0.4); p.burst(pollen, 8, x, 0.7, z, 0.25, 0.8, 0.5, dx / d * 2.2, dz / d * 2.2); break; }
      case Find.smokedHoney: for (let k = 0; k < 4; k++) { const a = rnd() * TAU, o = Math.sqrt(rnd()) * r * 0.8; p.spawn(smoked, x + Math.cos(a) * o, 0.12, z + Math.sin(a) * o, spread(0.12), 0.25, spread(0.12), 1, rnd() * 0.5); } break;
      // Called by name: black ribbon and white, and everybody looks round.
      case Find.firstName: p.ring(ribbon, 5, x, y + 1.7, z, 0.25, 0.7, 0.8); p.ring(crape, 5, x, y + 1.7, z, 0.25, 0.6, 0.9); fx.stamp(D.Shock, x, y, z, 1.2, 0, 1, 0.18, RIBBON, 0.65, 0, 0.45); p.spawn(R.paleFlare, x, y + 1.75, z, 0, 0, 0, 0.9); break;
      // A ball off a wall, and into the hand again.
      case Find.comesHome: case Find.throwStaff: if (r > 0) { anchor(g.player, Bone.Weapon, fx.px, fx.py, fx.pz, Transform.rot[g.player]!); p.spawn(R.paleFlare, at[0]!, at[1]!, at[2]!, 0, 0, 0, 0.8); p.burst(R.goldMote, 6, at[0]!, at[1]!, at[2]!, 0.1, 0.8, 0.5); fx.stamp(D.Shock, fx.px, fx.py, fx.pz, 0.9, 0, 1, 0.14, CREAM, 0.6, 0, 0.3); } else { p.spawn(R.glint, x, 1.1, z, 0, 0, 0, 1.2); fx.stamp(D.Shock, x, y, z, 0.9, 0, 1, 0.14, CREAM, 0.5, 0, 0.3); } break;
      // One pin out of the cushion, and later it is put back.
      case Find.ownHand: case Find.ownCrust: if (b.b[i] === 0) { p.burst(drop, 6, fx.px, fx.py + 1.15, fx.pz, 0.12, 0.9, 0.7); fx.stamp(D.Shock, fx.px, fx.py, fx.pz, 0.8, 0, 1, 0.16, WOOL, 0.55, 0.1, 0.35); } else { const d = Math.max(0.01, Math.sqrt(dx * dx + dz * dz)); for (let k = 0; k < 8; k++) { const t = k / 8; p.spawn(R.goldMote, x + dx * t, 0.6 + 0.5 * Math.sin(t * Math.PI), z + dz * t, dx / d, 0.3, dz / d, 0.8, t * 0.25); } } break;
      // The breath goes out of him: as many rings as he held.
      case Find.holdIt: if (r < 0) {
        // It gathers in his arms: a ring on the floor that closes round him, and a glint when it is all there.
        const all = Math.min(1, -r); p.ring(gathers, 3 + 3 * all, x, y + 0.7, z, 1.5 - all, -1.6, 0.5, 1); fx.stamp(D.Shock, x, y, z, 1.7 - 0.9 * all, 0, 1, 0.08, BRONZE, 0.3 + 0.4 * all, 0, 0.2);
        if (r <= -1) { anchor(g.player, Bone.Weapon, fx.px, fx.py, fx.pz, Transform.rot[g.player]!); p.spawn(R.paleFlare, at[0]!, at[1]!, at[2]!, 0, 0, 0, 1.1); p.burst(R.goldMote, 6, at[0]!, at[1]!, at[2]!, 0.1, 0.9, 0.6); fx.stamp(D.Shock, x, y, z, 1.1, 0, 1, 0.2, CREAM, 0.7, 0, 0.35); }
        break;
      }
        for (let k = 0; k < 1 + 2 * r; k++) fx.stamp(D.Shock, x, y, z, 1 + k * 0.8 + r, 0, 1, 0.12 + 0.1 * r, BRONZE, 0.5 + 0.4 * r, 0, 0.4 + 0.1 * k, k * 0.06); break;
      // It rang, and nobody is at the door.
      case Find.ringOut: {
        // From where they went out, as far as it reaches: three strokes one after the other (one each, when many go at once), a door with a light behind it, and a string of sound back to him.
        for (let k = 0; k < (few > 0.6 ? 3 : 1); k++) fx.stamp(D.Shock, x, y, z, r * (1 - k * 0.12), 0, 1, 0.18 - k * 0.04, BRONZE, (0.85 - k * 0.2) * (0.3 + 0.7 * few), 0, 0.62, k * 0.13);
        fx.stamp(D.Window, x, y, z, 0.8, 0, 1, 0.95, BRONZE, 0.95, 0, 1.1); p.spawn(R.paleFlare, x, y + 1.25, z, 0, 0, 0, 0.5 + 0.6 * few); p.ring(chimes, 14 * few + 5, x, y + 1.1, z, 0.35, r * 1.1, 0.8);
        const ex = fx.px - x, ez = fx.pz - z; for (let k = 0; k < 9; k++) p.spawn(chimes, x + ex * k / 9, y + 1.15 + 0.2 * Math.sin(k * 1.4), z + ez * k / 9, ex * 0.3, 0.2, ez * 0.3, 0.9, k * 0.035);
        fx.lights.flash(x, y + 1.3, z, BRONZE, 1.6, r * 1.5, 0.45); break;
      }
      // The ground opens by itself, and somebody stands a lamp at the edge of it.
      case Find.ownAccord:
        fx.solids.chips(EARTH, 0, 20 * few + 6, x, y + 0.25, z, y, 0, 0, 2.6, 3.6, 0.13, 2.2); p.burst(earthDust, 12, x, y + 0.2, z, 0.7, 1.4, 1.2);
        fx.stamp(D.Shock, x, y, z, r * 1.2, 0, 1, 0.24, EARTH, 1.4, 0.35, 0.5); fx.stamp(D.Shock, x, y, z, r * 1.15, 0, 1, 0.09, OIL, 1, 0, 1.9, 0.1); fx.stamp(D.Glow, x, y, z, r * 1.7, 0, 1, 0, OIL, 0.3, 0, 2.2, 0.1);
        p.spawn(R.flare, x + r * 0.7, y + 0.35, z - r * 0.7, 0, 0, 0, 1.3, 0.12); for (let k = 0; k < 9; k++) p.spawn(rest, x + spread(r), 0.2, z + spread(r), 0, 1.2, 0, 1.2, k * 0.08);
        fx.lights.flash(x, y + 1, z, HOME, 2, r * 3.2, 1.1); break;
      // Counted down to nothing.
      // She may be asked now: a light runs once round the top of it.
      case Find.allUp: if (r < 0) { p.ring(R.goldMote, 7, x, y + 1.15, z, 0.35, 0.5, 0.5, 1); p.spawn(R.glint, x, y + 1.3, z, 0, 0, 0, 1.3); fx.stamp(D.Shock, x, y, z, 0.9, 0, 1, 0.16, EMBER, 0.7, 0, 0.4); break; }
        fx.solids.chips(RUBBLE, 0.3, 16 * few + 6, x, y + 0.6, z, y, 0, 0, 4.4, 3.4, 0.17, 2.4); p.burst(R.fireSmall, 12, x, y + 0.5, z, 0.3, 2.6, 1); fx.stamp(D.Glow, x, y, z, r, 0, 1, 0, EMBER, 0.5, 0, 0.45); fx.lights.flash(x, y + 1, z, FLAME_HOT, 3, 6, 0.3); break;
      case Find.oneBee: { const d = Math.max(0.01, Math.sqrt(dx * dx + dz * dz)); for (let k = 0; k < 4; k++) p.spawn(pollen, x + dx * k / 6, 1.15, z + dz * k / 6, dx / d * 1.5, 0.2, dz / d * 1.5, 0.7, k * 0.03); break; }
      // Off home, to say who it was.
      case Find.oldHive: for (let k = 0; k < 6; k++) { const t = k / 6; p.spawn(pollen, x + dx * t, 0.8 + 0.3 * Math.sin(t * 9), z + dz * t, 0, 0.2, 0, 1, t * 0.4); } fx.stamp(D.Shock, x + dx, 0, z + dz, 0.8 + 0.6 * r, 0, 1, 0.12, HIVE, 0.4 + 0.3 * r, 0, 0.6, 0.35); break;
      // Up again, and brushed down.
      case Find.standsUp:
        // Two boots set down, light round them on the floor, and whoever was in them is up again.
        for (let k = -1; k <= 1; k += 2) fx.stamp(D.Print, x + 0.17 * k, y, z + 0.05, 0.24, 0, 1, k, CREAM, 1.3, 0.2, 2.4);
        p.burst(R.dust, 8, x, y + 0.2, z, 0.45, 1, 0.8); fx.stamp(D.Glow, x, y, z, 1.5, 0, 1, 0, RIBBON, 0.42, 0, 1.5); fx.stamp(D.Shock, x, y, z, 1.35, 0, 1, 0.16, RIBBON, 1.2, 0, 0.7); fx.stamp(D.Vigil, x, y, z, 1.1, 0, 1, 0, RIBBON, 0.8, 0.1, 1.6);
        for (let k = 0; k < 3; k++) p.ring(ribbon, 5, x, y + 0.3 + k * 0.65, z, 0.42, 0.25, 1.1); p.spawn(R.paleFlare, x, y + 1.6, z, 0, 0, 0, 1.3); fx.lights.flash(x, y + 1.2, z, RIBBON, 1.3, 4.5, 0.6); break;
      case Find.heldOut: if (r < 0) { p.burst(puff, 3, x, y + 1.15, z, 0.2, 0.5, 0.7); p.spawn(R.glint, x, y + 1.35, z, 0, 0, 0, 1 - r); fx.stamp(D.Shock, x, y, z, 1.1 - r, 0, 1, 0.14, CREAM, 0.6, 0, 0.35); }
        else if (r > 0.25) { p.burst(puff, 3 + 6 * r, x, y + 1.1, z, 0.25, 0.7, 0.9); fx.stamp(D.Shock, x, y, z, 1 + 2 * r, 0, 1, 0.2, CREAM, 0.7, 0.05, 0.5); } break;
      // Somebody waits here: one wide pool of light on the floor, that breathes.
      case Find.ofLisle: fx.stamp(D.Glow, x, y, z, r, 0, 1, 0, WINDOW, 0.34, 0, 0.95); fx.stamp(D.Shock, x, y, z, r, 0, 1, 0.07, WINDOW, 0.5, 0, 0.8); p.ring(R.goldMote, 5 + 2 * r, x, y + 0.08, z, r * 0.95, 0, 0.5, 1); break;
      // A coat tail, gone.
      case Find.ofRook: if (who === g.player) p.ring(rush, 8, x, y + 0.6, z, 0.4, 1.6, 0.4); else { const d = Math.max(0.01, Math.sqrt(dx * dx + dz * dz)); p.burst(rush, 8 * few + 2, x + dx, y + 0.9, z + dz, 0.2, 2.4, 0.5, dx / d * 2, dz / d * 2); fx.stamp(D.Shock, x + dx, y, z + dz, 0.8, 0, 1, 0.16, PALE_GOLD, 0.6 * few, 0, 0.26); } break;
      // Nearly out, and it burns the higher for it.
      case Find.ofQuay: this.lantern(g); p.spawn(R.flare, at[0]!, at[1]!, at[2]!, 0, 0, 0, 0.5 + 0.7 * r); p.burst(R.ember, 3 + 5 * r, at[0]!, at[1]!, at[2]!, 0.05, 1.2, 0.9); break;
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
    this.worn(g);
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
