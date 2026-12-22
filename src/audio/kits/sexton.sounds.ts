import type { Bench } from '../dsp.ts';
import type { SoundSpec } from '../sounds.ts';

/** The weight under it. */
const thump = (b: Bench, t: number, f: number, d: number, gain: number) => b.tone({ t, f0: b.vary(f * 2.1), f1: b.vary(f), glide: 0.2, a: 0.001, d, gain });
/** A spade going into gravel: a scrape that bites and stops. */
const bite = (b: Bench, t: number, gain: number, d = 0.12) => b.noise({ t, a: 0.004, d, type: 'bp', f0: b.vary(2700, 0.1), f1: 1300, q: 0.8, gain, flutter: 0.8, rate: 70 }).crumbs(t + 0.01, d * 1.7, 16, gain * 0.9);
/** Loose earth coming down: many small soft knocks, thinning out. */
const falling = (b: Bench, t: number, d: number, n: number, gain: number) => b.scatter(t, d, n, (at, p) => b.noise({ t: at, a: 0.002, d: b.vary(0.045, 0.4), type: 'bp', f0: b.vary(420 + 500 * (1 - p), 0.4), f1: 220, q: 0.7, gain: gain * (1 - p * 0.7) }));
/** Stone against stone, no ring in it. */
const stone = (b: Bench, t: number, f: number, gain: number) => b.modes({ t, f: [f, f * 1.83, f * 2.71, f * 4.1], g: [1, 0.7, 0.5, 0.3], d: [0.09, 0.06, 0.045, 0.03], gain, spread: 0.06 }).noise({ t, a: 0.0006, d: 0.045, type: 'bp', f0: 1500, f1: 700, q: 0.7, gain: gain * 0.9 });
/** The blade itself: thin worn steel, short. */
const blade = (b: Bench, t: number, gain: number) => b.modes({ t, f: [1310, 2240, 3730, 5210], g: [1, 0.6, 0.45, 0.2], d: [0.14, 0.1, 0.07, 0.05], gain, spread: 0.04 });

/** The Sexton's own sounds. Names begin with 'sexton'. */
export const SEXTON_SOUNDS = {
  sextonCut: { len: 0.42, takes: 4, loud: -25, prio: 5, room: 0.12, make(b) { b.noise({ a: 0.09, d: 0.2, type: 'bp', f0: 300, f1: b.vary(900), f2: 380, q: 1.3, gain: 1 }).noise({ t: 0.03, a: 0.07, d: 0.12, type: 'bp', f0: 1500, f1: 2600, q: 0.9, gain: 0.2 }); blade(b, 0.1, 0.05); bite(b, 0.12, 0.35, 0.07); } },
  /** The boot on the shoulder of the blade. */
  sextonStamp: { len: 0.8, takes: 3, loud: -17, prio: 6, room: 0.2, make(b) { thump(b, 0, 56, 0.26, 1.3); bite(b, 0, 0.9, 0.13); blade(b, 0.002, 0.16); b.noise({ a: 0.001, d: 0.09, type: 'lp', f0: 800, f1: 200, gain: 0.9 }).drive(1.5); falling(b, 0.08, 0.45, 12, 0.3); } },
  /** A shovel of ash through the air, still hot. */
  sextonAsh: { len: 0.95, takes: 3, loud: -21, prio: 6, room: 0.22, make(b) { bite(b, 0, 0.45, 0.08); b.noise({ t: 0.03, a: 0.05, d: 0.34, type: 'bp', f0: 500, f1: 1900, f2: 800, q: 0.7, gain: 1.1, flutter: 0.4, rate: 30 }).noise({ t: 0.12, a: 0.08, d: 0.6, type: 'hp', f0: 3200, gain: 0.16, flutter: 0.7, rate: 26 }); b.crackle(0.1, 0.6, 18, 0.45); falling(b, 0.2, 0.5, 14, 0.22); } },
  /** The floor lets go: slabs grate apart, earth runs down, a hollow note from below. */
  sextonOpen: { len: 1.7, takes: 3, loud: -16, prio: 7, room: 0.4, make(b) { thump(b, 0, 48, 0.42, 1.2); bite(b, 0, 0.6, 0.12); stone(b, 0.01, 260, 0.45); stone(b, 0.09, 215, 0.3); b.noise({ t: 0.02, a: 0.04, d: 0.42, type: 'bp', f0: 340, f1: 190, q: 2.4, gain: 0.8, flutter: 0.75, rate: 24 }); falling(b, 0.08, 1.1, 34, 0.42); b.tone({ t: 0.12, a: 0.18, d: 1.1, f0: 78, f1: 66, gain: 0.28 }).drive(1.3); } },
  /** One shoulder of rock pushed up through a floor. */
  sextonStone: { len: 1.3, takes: 2, loud: -15, prio: 7, room: 0.4, make(b) { b.noise({ a: 0.02, d: 0.2, type: 'bp', f0: 240, f1: 640, q: 2.2, gain: 1, flutter: 0.8, rate: 34 }); thump(b, 0.02, 50, 0.4, 1.4); stone(b, 0.02, 196, 0.8); stone(b, 0.13, 232, 0.4); b.drive(1.6); falling(b, 0.12, 0.8, 20, 0.35); b.crumbs(0.1, 0.6, 18, 0.3); } },
  sextonBurst: { len: 1.8, takes: 3, loud: -13, prio: 8, room: 0.45, make(b) { b.noise({ a: 0.0006, d: 0.1, type: 'bp', f0: 1700, f1: 600, q: 0.6, gain: 1.4 }); thump(b, 0, 44, 0.55, 1.5); for (let i = 0; i < 4; i++) stone(b, i * 0.045 * b.vary(1, 0.3), b.vary(240 + i * 60), 0.6 / (1 + i * 0.4)); b.drive(1.9); b.scatter(0.12, 1.1, 13, (t, p) => stone(b, t, b.vary(420 + p * 260, 0.2), 0.26 * (1 - p * 0.75))); b.crumbs(0.05, 1.2, 50, 0.45); } },
  /** Slab after slab, away from him. */
  sextonRoad: { len: 2, takes: 2, loud: -14, prio: 8, room: 0.45, make(b) { for (let i = 0; i < 7; i++) { const t = i * 0.055, k = 1 - i * 0.09; thump(b, t, 52 + (i % 3) * 7, 0.24, 0.9 * k); stone(b, t + 0.008, b.vary(210 + (i % 4) * 34, 0.05), 0.5 * k); } b.noise({ a: 0.05, hold: 0.25, d: 0.5, type: 'lp', f0: 380, f1: 620, f2: 200, gain: 1, flutter: 0.6, rate: 19 }).drive(1.7); falling(b, 0.25, 1.4, 44, 0.42); b.crumbs(0.2, 1.1, 34, 0.3); } },
  /** He spits on his hands, and the floor begins to go. */
  sextonDraw: { len: 0.5, takes: 1, loud: -20, prio: 8, room: 0.3, make(b) { b.noise({ a: 0.003, d: 0.05, type: 'hp', f0: 2400, gain: 0.35 }).noise({ t: 0.06, a: 0.3, d: 0.1, type: 'lp', f0: 180, f1: 560, gain: 1.4, flutter: 0.7, rate: 21 }); b.crumbs(0.08, 0.36, 26, 0.35); } },
  /** One grave shut in. */
  sextonShut: { len: 1.1, takes: 3, loud: -14, prio: 8, room: 0.35, make(b) { thump(b, 0, 42, 0.42, 1.6); b.noise({ a: 0.002, d: 0.2, type: 'lp', f0: 1100, f1: 180, gain: 1.5 }); stone(b, 0.004, 180, 0.35); b.drive(1.8); falling(b, 0.06, 0.8, 26, 0.36); } },
  /** All of it, and then the quiet afterwards. */
  sextonFill: { len: 3.6, takes: 1, loud: -10.5, prio: 9, room: 0.6, make(b) { b.tone({ a: 0.001, d: 1.3, f0: 104, f1: 30, glide: 0.3, gain: 1.8 }).noise({ a: 0.002, d: 0.55, type: 'lp', f0: 2400, f1: 420, f2: 120, gain: 1.8 }).noise({ t: 0.05, a: 0.06, d: 1.1, type: 'lp', f0: 420, f1: 160, gain: 0.9, flutter: 0.5, rate: 13 }); stone(b, 0, 150, 0.7); stone(b, 0.06, 118, 0.5); b.drive(2); falling(b, 0.15, 2.4, 90, 0.5); b.crumbs(0.1, 1.9, 60, 0.35); b.tone({ t: 0.5, a: 0.5, d: 2.4, f0: 73.4, f1: 73.4, gain: 0.12 }); } },
  /** Down, like a mole; and up. */
  sextonUnder: { len: 0.75, takes: 3, loud: -20, prio: 6, room: 0.2, make(b) { thump(b, 0, 70, 0.14, 0.9); bite(b, 0, 0.6, 0.09); b.noise({ t: 0.04, a: 0.08, d: 0.3, type: 'lp', f0: 700, f1: 260, gain: 1.1, flutter: 0.75, rate: 38 }); falling(b, 0.06, 0.5, 20, 0.4); } },
  sextonUp: { len: 0.8, takes: 3, loud: -20, prio: 6, room: 0.25, make(b) { b.noise({ a: 0.03, d: 0.16, type: 'bp', f0: 340, f1: 980, q: 0.9, gain: 1 }); thump(b, 0.02, 84, 0.14, 0.8); falling(b, 0.05, 0.6, 24, 0.45); b.crumbs(0.04, 0.4, 14, 0.3); } },
} satisfies Record<string, SoundSpec>;
