import { A, type Swing } from './arcs.ts';
import { BLADE, COPPER, DAWN, DUST, EMBER, FLAME, FLAME_HOT, HEAL, HOME, MOLTEN, SMOKE, SOOT, SOUL, WAX, type Rgb } from './palette.ts';
import { Homing, P, type Spec } from './particles.ts';

const gain = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k];

// Particles ---------------------------------------------------------------------------------------
export const spark: Spec = { kind: P.Spark, color: EMBER, life: 0.42, size: 0.022, end: 0.008, gravity: 9, drag: 2.2, stretch: 0.035, vary: 0.45 };
export const hotSpark: Spec = { ...spark, color: FLAME_HOT, life: 0.55, size: 0.03, end: 0.01, stretch: 0.045 };
export const ironSpark: Spec = { ...spark, color: [3.2, 2.5, 1.7], life: 0.3, drag: 3.5, stretch: 0.03 };
export const ember: Spec = { kind: P.Glow, color: gain(EMBER, 1.5), life: 1.5, size: 0.05, end: 0.02, gravity: -0.9, drag: 1.6, wobble: 0.5, vary: 0.5 };
/** Goes straight up, slowly, and takes its time. */
export const goodnight: Spec = { ...ember, life: 2.1, size: 0.06, gravity: -1.7, drag: 1.1, wobble: 0.22 };
export const emberFall: Spec = { ...ember, life: 1.1, gravity: 3.2, wobble: 0.25 };
export const fire: Spec = { kind: P.Fire, color: FLAME, life: 0.5, size: 0.22, end: 0.42, gravity: -3.2, drag: 3, spin: 2, cover: 0.35, vary: 0.35 };
export const fireSmall: Spec = { ...fire, life: 0.38, size: 0.15, end: 0.27, cover: 0.25 };
export const fireBig: Spec = { ...fire, color: FLAME_HOT, life: 0.7, size: 0.5, end: 1.05, gravity: -2.2, cover: 0.5, soft: 0.6 };
export const smoke: Spec = { kind: P.Smoke, color: SMOKE, life: 1.5, size: 0.22, end: 0.8, gravity: -0.9, drag: 1.7, spin: 0.8, cover: 0.34, wobble: 0.25, soft: 0.5, filler: true };
export const soot: Spec = { ...smoke, color: SOOT, life: 1.2, cover: 0.5 };
export const wisp: Spec = { ...smoke, color: gain(SMOKE, 1.5), life: 1.8, size: 0.035, end: 0.2, gravity: -0.75, drag: 1.1, cover: 0.4, wobble: 0.16, soft: 0.1, filler: false };
export const dust: Spec = { ...smoke, color: DUST, life: 1.1, size: 0.3, end: 0.95, gravity: -0.1, drag: 3.2, cover: 0.3, wobble: 0.1, soft: 0.45 };
export const drop: Spec = { kind: P.Drop, color: WAX, life: 0.7, size: 0.05, end: 0.035, gravity: 11, drag: 0.6, vary: 0.5, soft: 0.08 };
/** Rain that has found its way in, and what jumps out of the bucket. */
export const rainDrop: Spec = { kind: P.Drop, color: [0.5, 0.75, 1.1], life: 0.72, size: 0.035, end: 0.035, gravity: 11, drag: 0, stretch: 0.02, vary: 0 };
export const rainSplash: Spec = { kind: P.Drop, color: [0.45, 0.7, 1.0], life: 0.3, size: 0.02, end: 0.008, gravity: 7, drag: 0.4, vary: 0.4 };
export const moltenDrop: Spec = { kind: P.Spark, color: MOLTEN, life: 0.65, size: 0.045, end: 0.03, gravity: 11, drag: 0.6, stretch: 0.018, vary: 0.45 };
export const blood: Spec = { ...drop, color: [0.2, 0.018, 0.014], size: 0.04, end: 0.03 };
export const flash: Spec = { kind: P.Glow, color: gain(FLAME_HOT, 0.8), life: 0.13, size: 0.7, end: 1.0, vary: 0.1 };
export const flare: Spec = { kind: P.Flare, color: gain(FLAME_HOT, 1.1), life: 0.14, size: 0.55, end: 0.75, vary: 0.2 };
export const paleFlare: Spec = { ...flare, color: gain([1.5, 1.35, 1.0], 1.2), life: 0.18 };
export const gather: Spec = { kind: P.Glow, color: gain(FLAME_HOT, 0.8), life: 0.55, size: 0.055, end: 0.03, homing: Homing.Player, vary: 0.12 };
export const soul: Spec = { kind: P.Glow, color: gain(SOUL, 1.6), life: 0.85, size: 0.09, end: 0.045, gravity: -2.4, drag: 1.6, homing: Homing.Player, vary: 0 };
export const stolen: Spec = { ...soul, color: gain(FLAME_HOT, 1.2), life: 1.15, size: 0.15, end: 0.07, homing: Homing.Boss };
/** The same as threads of light instead of beads: drawn out along their way to whoever takes them. */
export const soulThread: Spec = { ...soul, kind: P.Spark, color: [2.0, 1.5, 0.85], size: 0.024, end: 0.012, stretch: 0.05, gravity: -1.6 };
export const mote: Spec = { kind: P.Glow, color: gain(HEAL, 1.2), life: 1.2, size: 0.045, end: 0.015, gravity: -1.5, drag: 1.2, wobble: 0.35, vary: 0.4 };
export const paleMote: Spec = { ...mote, color: SOUL };
export const airDust: Spec = { kind: P.Smoke, color: [0.9, 0.85, 0.75], life: 6, size: 0.022, end: 0.022, gravity: 0.02, drag: 0.05, wobble: 0.7, cover: 0.5, soft: 0.1 };
// The Late House ----------------------------------------------------------------------------------
/** A penny: lit copper, thrown up and then drawn to her. */
export const coin: Spec = { kind: P.Drop, color: COPPER, life: 0.95, size: 0.066, end: 0.045, gravity: 4.4, drag: 0.9, homing: Homing.Player, vary: 0.1, soft: 0.05 };
export const glint: Spec = { kind: P.Flare, color: gain(COPPER, 1.6), life: 0.2, size: 0.3, end: 0.42, vary: 0.05 };
export const goldMote: Spec = { ...mote, color: gain(HOME, 2), life: 0.95, size: 0.05, gravity: -0.5, vary: 0.35 };
/** What drifts out of an open door. */
export const drift: Spec = { ...mote, color: gain(HOME, 1.3), life: 2.6, size: 0.026, end: 0.012, gravity: -0.08, drag: 0.5, wobble: 0.35 };
export const beckon: Spec = { ...mote, color: gain(HOME, 1.5), life: 2.4, size: 0.036, end: 0.012, gravity: -0.35, drag: 0.7, wobble: 0.3 };
export const breath: Spec = { kind: P.Glow, color: gain(HOME, 0.5), life: 0.65, size: 1.0, end: 2.9, vary: 0 };
/** For a beam, `size` is its width and `end` its height. */
/** The first line of light down a door, as it comes open. */
export const doorLine: Spec = { kind: P.Beam, color: gain(HOME, 1.3), life: 0.75, size: 0.3, end: 2.5, vary: 0 };
export const column: Spec = { kind: P.Beam, color: gain(DAWN, 0.5), life: 0.8, size: 0.5, end: 4, vary: 0 };

// Blows as they are everywhere but in the Long Field -----------------------------------------------
/** The flash of a blow in the direction it went, `size` wide, `end` long. */
export const burst: Spec = { kind: P.Burst, color: gain(FLAME_HOT, 0.85), life: 0.13, size: 0.34, end: 1.15, vary: 0.25, cover: 0.25, soft: 0.25 };
export const palerBurst: Spec = { ...burst, color: [2.6, 2.0, 1.35], life: 0.11, size: 0.26, end: 0.9 };
/** Soft wax knocked off: glows as it goes, sets as it lies. */
export const gob: Spec = { ...moltenDrop, color: [2.5, 0.60, 0.08], life: 0.75, size: 0.05, end: 0.034, stretch: 0.03, drag: 0.9, vary: 0.55 };
/** Off the front of a swing. */
export const flung: Spec = { ...spark, color: [3.2, 0.95, 0.14], life: 0.5, size: 0.026, end: 0.010, stretch: 0.05, gravity: 7, drag: 2.6, vary: 0.6 };
/** Out of the floor, towards the middle of what is coming. */
export const kindle: Spec = { ...ember, color: gain(EMBER, 1.3), life: 0.6, size: 0.034, end: 0.012, gravity: -0.6, drag: 0.6, wobble: 0.18, vary: 0.5 };
export const tatter: Spec = { ...fireSmall, life: 0.36, size: 0.17, end: 0.40, drag: 4, cover: 0.15, gravity: -2.6, vary: 0.5 };
const HOT: Rgb = [2.7, 0.80, 0.125];
export const slash1: Swing = { kind: A.Slash, color: HOT, gain: 1.05, cover: 0.85, from: 1.35, to: -1.35, r0: 0.34, h0: 1.18, r1: 1, h1: 0.92, roll: 0.1, sweep: 0.12, linger: 0.24, tail: 0.95, light: 2.0, sheds: 260 };
export const slash2: Swing = { ...slash1, from: -1.35, to: 1.35, roll: -0.12 };
export const slash3: Swing = { ...slash1, gain: 1.25, from: 1.75, to: -1.75, r0: 0.26, h0: 1.3, h1: 0.72, roll: 0.22, sweep: 0.14, linger: 0.34, tail: 1.1, grow: 0.05, light: 2.8, sheds: 420 };
/** What hangs from the edge of it: the same sheet, seen from the side, so that a swing has a thickness. */
export const slash1Hem: Swing = { ...slash1, gain: 0.8, cover: 0.6, r0: 0.90, h0: 0.42, h1: 0.90, tail: 0.6, linger: 0.18, light: 0, sheds: 0 };
export const slash2Hem: Swing = { ...slash1Hem, from: -1.35, to: 1.35, roll: -0.12 };
export const slash3Hem: Swing = { ...slash3, gain: 0.95, cover: 0.6, r0: 0.90, h0: 0.12, h1: 0.70, tail: 0.75, linger: 0.26, light: 0, sheds: 0 };
export const slashDown: Swing = { ...slash1, gain: 1.3, from: 2.5, to: -0.42, r0: 0.36, h0: 1.15, h1: 1.15, roll: 99, sweep: 0.13, linger: 0.28, light: 2.4, sheds: 300 };
export const slung: Swing = { kind: A.Slung, color: [2.4, 0.62, 0.09], gain: 0.8, cover: 0.62, from: 1.0, to: -1.0, r0: 0.52, h0: 1.2, r1: 1.0, h1: 0.82, sweep: 0.13, linger: 0.26, tail: 0.8, light: 1, sheds: 110 };
export const slungLadle: Swing = { ...slung, gain: 1.25, from: -1.2, to: 1.1, r0: 0.42, h0: 1.15, h1: 0.66, sweep: 0.15, linger: 0.32, tail: 1, light: 2.4, sheds: 150 };

/** Iron with old wax on it: dull, wide, with little light of its own. */
export const ironDown: Swing = { ...slashDown, color: [1.7, 0.72, 0.26], gain: 0.62, cover: 0.7, from: 2.6, to: -0.5, h0: 1.6, h1: 1.6, r0: 0.62, sweep: 0.17, light: 1.2, sheds: 90 };
export const ironSweep: Swing = { ...slash1, color: [1.7, 0.72, 0.26], gain: 0.7, cover: 0.75, from: 1.9, to: -1.7, r0: 0.45, h0: 1.2, h1: 0.55, sweep: 0.2, linger: 0.32, light: 1.8, sheds: 160 };

// Swings. Radii are shares of the skill's reach, heights in metres. -------------------------------
export const reap1: Swing = { kind: A.Blade, color: BLADE, gain: 1.5, cover: 0.1, from: 1.25, to: -1.25, r0: 0.38, h0: 1.12, r1: 1, h1: 0.92, roll: 0.1, sweep: 0.12, linger: 0.17, tail: 0.95 };
export const reap2: Swing = { ...reap1, from: -1.25, to: 1.25, roll: -0.12 };
export const reap3: Swing = { ...reap1, gain: 1.9, from: 1.7, to: -1.7, h0: 1.2, h1: 0.75, roll: 0.22, sweep: 0.14, linger: 0.26, tail: 1.1, grow: 0.06 };
export const reap3Fire: Swing = { kind: A.Fire, color: FLAME, gain: 0.9, cover: 0.2, from: 1.6, to: -1.7, r0: 0.55, h0: 1.05, r1: 0.97, h1: 0.72, roll: 0.22, sweep: 0.16, linger: 0.34, tail: 0.8 };
/** roll 99 stands the arc upright: angles then run from straight ahead (0) up over the head. */
export const snuffDown: Swing = { kind: A.Blade, color: BLADE, gain: 1.9, cover: 0.15, from: 2.5, to: -0.42, r0: 0.45, h0: 1.15, r1: 1, h1: 1.15, roll: 99, sweep: 0.13, linger: 0.22, tail: 0.9 };
export const dawnWall: Swing = { kind: A.Wall, color: FLAME, gain: 1, cover: 0.3, from: 0, to: 6.2832, r0: 0.16, h0: 0, r1: 0.2, h1: 1.7, sweep: 0.01, linger: 0.5, tail: 50, grow: 4.4 };
export const tallow: Swing = { kind: A.Wax, color: MOLTEN, gain: 0.3, cover: 0.42, from: 0.9, to: -0.9, r0: 0.62, h0: 1.12, r1: 1, h1: 0.88, sweep: 0.13, linger: 0.2, tail: 0.8 };
export const claw: Swing = { kind: A.Blade, color: [1.1, 0.8, 0.5], gain: 1.1, from: 0.7, to: -0.7, r0: 0.55, h0: 0.75, r1: 1, h1: 0.45, sweep: 0.09, linger: 0.13, tail: 1 };
export const ladle: Swing = { kind: A.Wax, color: MOLTEN, gain: 0.55, cover: 0.5, from: -1.2, to: 1.1, r0: 0.55, h0: 1.05, r1: 1, h1: 0.7, sweep: 0.15, linger: 0.28, tail: 0.9 };
export const tollSweep: Swing = { kind: A.Blade, color: [0.8, 0.66, 0.5], gain: 1.2, cover: 0.25, from: 1.9, to: -1.7, r0: 0.42, h0: 1.2, r1: 1, h1: 0.55, sweep: 0.2, linger: 0.3, tail: 0.8 };
export const tollSlam: Swing = { ...snuffDown, color: [0.8, 0.66, 0.5], gain: 1.3, from: 2.6, to: -0.5, h0: 1.6, h1: 1.6, sweep: 0.17 };
export const osmerSweep: Swing = { kind: A.Wax, color: MOLTEN, gain: 1.4, cover: 0.92, from: 1.5, to: -1.5, r0: 0.72, h0: 0, r1: 1, h1: 1.35, sweep: 0.34, linger: 0.55, tail: 0.75 };
export const osmerFrenzy: Swing = { kind: A.Fire, color: EMBER, gain: 0.9, cover: 0.3, from: 1.4, to: -1.4, r0: 0.45, h0: 1.7, r1: 1, h1: 1.1, sweep: 0.12, linger: 0.22, tail: 0.9 };
export const osmerFrenzyBack: Swing = { ...osmerFrenzy, from: -1.4, to: 1.4 };
export const waxWall: Swing = { kind: A.Wax, color: MOLTEN, gain: 1.2, cover: 0.9, from: 0, to: 6.2832, r0: 0.17, h0: 0, r1: 0.215, h1: 0.95, sweep: 0.01, linger: 0.75, tail: 50, grow: 4 };
/** A piece of such a wall, by half its angle: made once for each angle there is. */
const pieces: Swing[] = [];
export function waxPiece(half: number): Swing {
  for (let i = 0; i < pieces.length; i++) if (Math.abs(pieces[i]!.from - half) < 0.02) return pieces[i]!;
  const s: Swing = { ...waxWall, from: half, to: -half, r0: 0.95, r1: 1.05, linger: 0.6, grow: 0.1 }; // alloc-ok: once for each angle
  pieces.push(s); // alloc-ok: once for each angle
  return s;
}
