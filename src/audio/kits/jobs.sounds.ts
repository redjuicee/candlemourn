/** What two of the small jobs sound like: the Top Orchard and the Sea Gate. Baked only for whoever goes there. */
import { midi, type Bench } from '../dsp.ts';
import type { SoundSpec } from '../sounds.ts';

const thud = (b: Bench, t: number, f: number, d: number, gain: number) => b.tone({ t, f0: b.vary(f * 2.1), f1: b.vary(f), glide: 0.18, a: 0.001, d, gain });
const wood = (b: Bench, t: number, f: number, d: number, gain: number) => b.modes({ t, f: [b.vary(f, 0.04), f * 2.4, f * 4.1], g: [1, 0.45, 0.2], d, gain });
const iron = (b: Bench, t: number, f: number, d: number, gain: number) => b.modes({ t, f: [f, f * 2.32, f * 3.17, f * 4.78], g: [1, 0.7, 0.45, 0.2], d: [d, d * 0.75, d * 0.55, d * 0.35], gain, spread: 0.025 });
const creak = (b: Bench, t: number, dur: number, n: number, f: number, up: number, gain: number) => b.scatter(t, dur, n, (at, p) => b.modes({ t: at, f: [f * (1 + p * up), f * 2.6 * (1 + p * up), f * 4.3], g: [1, 0.45, 0.16], d: 0.05, gain: gain * (0.5 + b.rng.next() * 0.5) }));
const drops = (b: Bench, t: number, dur: number, n: number, gain: number, low = 380, high = 1250) => b.scatter(t, dur, n, (at) => { const f = low + b.rng.next() * (high - low); b.tone({ t: at, a: 0.002, d: 0.03 + b.rng.next() * 0.05, f0: f, f1: f * 1.7, glide: 0.9, gain: gain * (0.4 + b.rng.next() * 0.6) }); });
/** Notes laid one after the other and left to ring, warm. */
const glow = (b: Bench, t: number, notes: readonly number[], apart: number, d: number, gain: number) => notes.forEach((n, i) => { for (const s of [0.9985, 1.0015]) b.tone({ t: t + i * apart, a: 0.03, d, f0: midi(n) * s, gain }); b.tone({ t: t + i * apart, a: 0.004, d: d * 0.4, f0: midi(n) * 3.01, gain: gain * 0.14 }); });
/** Thin ice: small bright things that do not agree with each other. */
const ice = (b: Bench, t: number, dur: number, n: number, gain: number) => b.scatter(t, dur, n, (at) => { const f = 2300 + b.rng.next() * 3800; b.modes({ t: at, f: [f, f * 1.47, f * 2.09], g: [1, 0.6, 0.3], d: 0.02 + b.rng.next() * 0.09, gain: gain * (0.3 + b.rng.next() * 0.7) }); });

export const ORCHARD_SOUNDS = {
  /** A match, a wick that takes, a little tin door. */
  lanternLit: { len: 1.5, takes: 3, loud: -20, prio: 7, room: 0.35, make(b) { b.noise({ a: 0.02, d: 0.16, type: 'bp', f0: 2600, f1: 1200, q: 0.6, gain: 0.7, flutter: 0.6, rate: 40 }).noise({ t: 0.1, a: 0.06, d: 0.3, type: 'lp', f0: 260, f1: 620, gain: 0.8 }); iron(b, 0.2, b.vary(910, 0.03), 0.12, 0.25); glow(b, 0.12, [69, 74, 78], 0.06, 0.9, 0.11); } },
  /** One breath, and what is left of it. */
  lanternOut: { len: 1.7, takes: 3, loud: -21, prio: 7, room: 0.5, make(b) { b.noise({ a: 0.05, d: 0.3, type: 'bp', f0: 900, f1: 340, q: 0.7, gain: 0.9 }); glow(b, 0.05, [69, 65, 62], 0.13, 0.7, 0.09); ice(b, 0.25, 0.9, 16, 0.09); } },
  /** An apple on grass, and once more. */
  appleFalls: { len: 0.4, takes: 4, loud: -28, prio: 2, room: 0.2, make(b) { thud(b, 0, 128, 0.07, 1); b.noise({ a: 0.002, d: 0.05, type: 'lp', f0: 1500, f1: 500, gain: 0.5 }); thud(b, 0.17, 150, 0.04, 0.35); } },
  /** Into the crook of the arm. */
  appleGot: { len: 0.5, takes: 4, loud: -23, prio: 6, room: 0.15, make(b) { wood(b, 0, 330, 0.05, 0.8); b.noise({ a: 0.01, d: 0.08, type: 'bp', f0: 1100, f1: 700, q: 0.8, gain: 0.4 }); glow(b, 0.02, [81], 0, 0.3, 0.12); } },
  /** On to the others. The cart is hollow, and gets less so. */
  appleIn: { len: 0.45, takes: 4, gap: 0.03, loud: -23, prio: 6, room: 0.2, make(b) { wood(b, 0, 196, 0.09, 1); thud(b, 0.004, 105, 0.07, 0.7); wood(b, 0.09, 262, 0.05, 0.3); } },
  /** Ten more of them. */
  appleTen: { len: 2.2, takes: 1, loud: -20, prio: 8, room: 0.4, make(b) { glow(b, 0, [62, 69, 74, 78], 0.09, 1.4, 0.12); wood(b, 0, 180, 0.12, 0.6); } },
  appleLost: { len: 0.7, takes: 3, loud: -21, prio: 7, room: 0.2, make(b) { for (const [t, g] of [[0, 1], [0.13, 0.55], [0.23, 0.35], [0.3, 0.2]] as const) { wood(b, t, 290, 0.045, g); thud(b, t, 130, 0.05, g * 0.7); } } },
  /** Somebody has one under the apron. */
  appleTaken: { len: 0.8, takes: 3, gap: 0.3, loud: -24, prio: 6, room: 0.35, make(b) { b.noise({ a: 0.08, d: 0.24, type: 'bp', f0: 700, f1: 1700, q: 0.8, gain: 0.8, flutter: 0.8, rate: 28 }); glow(b, 0.05, [70, 69], 0.12, 0.35, 0.12); } },
  /** It takes hold of her hem. */
  frostBite: { len: 0.7, takes: 4, gap: 0.35, loud: -25, prio: 5, room: 0.25, make(b) { ice(b, 0, 0.35, 16, 0.4); b.noise({ a: 0.01, d: 0.18, type: 'hp', f0: 3600, f1: 5200, gain: 0.3, flutter: 0.8, rate: 50 }); } },
  /** By itself, somewhere along the edge: grass going stiff. */
  frostCreeps: { len: 2.4, takes: 4, loud: -35, prio: 0, room: 0.6, make(b) { ice(b, 0, 2, 34, 0.25); creak(b, 0.3, 1.3, 14, b.vary(420, 0.2), 0.3, 0.12); } },
  frostHasIt: { len: 4.5, takes: 1, loud: -18, prio: 9, room: 0.7, make(b) { ice(b, 0, 2.6, 90, 0.3); b.noise({ a: 1.1, d: 2.6, type: 'bp', f0: 300, f1: 1500, f2: 420, q: 0.7, gain: 0.7 }); glow(b, 0.2, [62, 57, 50], 0.5, 2.2, 0.13); } },
  orchardIn: { len: 4.6, takes: 1, loud: -17, prio: 9, room: 0.55, make(b) { glow(b, 0, [50, 57, 62, 66, 69, 74, 78], 0.13, 3, 0.12); for (let i = 0; i < 9; i++) iron(b, 0.35 + i * 0.11, 900 + i * 62, 0.16, 0.09); wood(b, 0, 140, 0.25, 0.7); } },
} satisfies Record<string, SoundSpec>;

export const GATE_SOUNDS = {
  /** One tooth of the pawl, and the links behind it. */
  chainTooth: { len: 0.55, takes: 5, gap: 0.06, loud: -23, prio: 5, room: 0.3, make(b) { iron(b, 0, b.vary(410, 0.05), 0.09, 0.9); thud(b, 0, 92, 0.08, 0.8); b.links(0.03, 0.3, 5, 0.3, 0.8); creak(b, 0.05, 0.3, 5, 150, 0.15, 0.25); } },
  /** The same the other way. Nobody means it kindly. */
  chainSlips: { len: 0.6, takes: 4, gap: 0.09, loud: -23, prio: 6, room: 0.35, make(b) { b.links(0, 0.34, 11, 0.5, 0.62); iron(b, 0.26, b.vary(300, 0.05), 0.1, 0.7); thud(b, 0.26, 70, 0.1, 0.6); } },
  /** It is round, the pawl drops, and a leaf of the gate moves that has not moved for eleven years. */
  wheelRound: { len: 4.4, takes: 1, gap: 0.5, loud: -15, prio: 9, room: 0.6, make(b) { iron(b, 0, 196, 0.6, 1); thud(b, 0, 52, 0.4, 1.2); b.links(0.1, 1.4, 26, 0.4, 0.55); creak(b, 0.35, 1.5, 34, 66, 0.3, 0.9); thud(b, 1.9, 40, 0.5, 1); b.noise({ t: 0.7, a: 0.6, hold: 0.5, d: 2, type: 'bp', f0: 380, f1: 900, f2: 420, q: 0.6, gain: 0.8, flutter: 0.5, rate: 17 }); glow(b, 0.1, [50, 57, 62, 69], 0.1, 2.4, 0.09); } },
  /** A buoy, out there in the dark: whoever hears it has two breaths. */
  tideBell: { len: 3.4, takes: 1, loud: -20, prio: 9, room: 0.8, make(b) { for (const [t, g] of [[0, 1], [0.62, 0.6], [1.4, 0.85]] as const) b.modes({ t, f: [294, 588, 702, 1176, 1590], g: [0.5, 1, 0.55, 0.4, 0.2], d: [1.6, 1.3, 1, 0.6, 0.3], a: 0.003, gain: g }); b.noise({ a: 1.5, d: 1.7, type: 'lp', f0: 180, f1: 420, gain: 0.5 }); } },
  /** It comes: under the gate, over the stones, round your knees. */
  tideComes: { len: 5, takes: 1, loud: -17, prio: 8, room: 0.45, make(b) { b.noise({ a: 1.3, hold: 0.8, d: 2.6, type: 'bp', f0: 260, f1: 900, f2: 420, q: 0.5, gain: 1, flutter: 0.5, rate: 13 }).noise({ t: 0.4, a: 1, hold: 0.6, d: 2.4, type: 'hp', f0: 2200, f1: 3300, gain: 0.22, flutter: 0.6, rate: 22 }).noise({ a: 0.9, hold: 1, d: 2.6, type: 'lp', f0: 90, f1: 150, gain: 1 }); drops(b, 0.8, 3.4, 60, 0.12); } },
  /** And goes, over shingle, taking some of it along. */
  tideGoes: { len: 5, takes: 1, loud: -20, prio: 7, room: 0.45, make(b) { b.noise({ a: 0.5, hold: 0.8, d: 3.2, type: 'bp', f0: 1500, f1: 700, f2: 380, q: 0.6, gain: 1, flutter: 0.6, rate: 15 }); b.scatter(0.2, 3.6, 120, (t) => wood(b, t, 900 + b.rng.next() * 1500, 0.012, 0.09)); drops(b, 1.5, 3, 30, 0.12); } },
  /** Back in with you. */
  fishBack: { len: 0.9, takes: 3, loud: -21, prio: 6, room: 0.3, make(b) { b.noise({ a: 0.003, d: 0.12, type: 'bp', f0: 800, f1: 1700, q: 0.7, gain: 1 }); thud(b, 0, 150, 0.06, 0.6); drops(b, 0.03, 0.4, 12, 0.4, 500, 1500); glow(b, 0.1, [74, 81], 0.07, 0.5, 0.09); } },
  /** All three: the sea breathes in. Low, long, and then a quiet that is not empty. */
  seaDraws: { len: 7, takes: 1, loud: -17, prio: 9, room: 0.6, make(b) { b.noise({ a: 0.3, hold: 1.2, d: 3.6, type: 'bp', f0: 1300, f1: 340, f2: 160, q: 0.6, gain: 0.9, flutter: 0.4, rate: 11 }); b.scatter(0.1, 4, 150, (t, p) => wood(b, t, 700 + b.rng.next() * 1500, 0.014, 0.1 * (1 - p * 0.7))); b.tone({ t: 1, a: 3, hold: 1.4, d: 1.5, f0: 41, f1: 49, glide: 5, gain: 0.9 }).tone({ t: 2, a: 3, hold: 1, d: 0.9, f0: 61.5, f1: 73, glide: 4, gain: 0.45 }); iron(b, 0.05, 147, 1.6, 0.8); b.links(0.2, 1.8, 30, 0.35, 0.5); } },
  /** Eleven years, all at once: far off, then everywhere (it is over her at 1.6), then going away for a long time. */
  seaBreaks: { len: 9.5, takes: 1, loud: -8, prio: 9, room: 0.5, make(b) {
    b.noise({ a: 1.5, hold: 0.5, d: 6, type: 'lp', f0: 70, f1: 420, f2: 90, gain: 1.6 }).noise({ a: 1.45, hold: 0.7, d: 5, type: 'bp', f0: 240, f1: 1500, f2: 420, q: 0.4, gain: 1.2, flutter: 0.35, rate: 9 }).noise({ t: 0.5, a: 1.05, hold: 0.4, d: 4, type: 'hp', f0: 1800, f1: 4200, f2: 2600, gain: 0.35, flutter: 0.45, rate: 21 });
    b.tone({ a: 1.5, hold: 0.6, d: 3.6, f0: 34, f1: 46, glide: 2.2, gain: 1.5 }); thud(b, 1.55, 31, 0.9, 1.6); thud(b, 2.35, 38, 0.6, 0.9);
    // The gate goes up, and what was built against it goes with it.
    creak(b, 1.6, 1.5, 60, 74, 0.4, 0.8); for (let i = 0; i < 7; i++) wood(b, 2 + i * 0.13 + b.rng.next() * 0.06, 120 + b.rng.next() * 90, 0.16, 0.7); b.links(1.7, 1.2, 40, 0.4, 0.5); b.drive(1.25);
    glow(b, 3.6, [50, 57, 62, 66, 69, 74], 0.24, 3.8, 0.10);
  } },
} satisfies Record<string, SoundSpec>;
