import { midi, type Bench } from '../dsp.ts';
import type { SoundSpec } from '../sounds.ts';

const AH = [640, 1090, 2400], OH = [430, 780, 2350], OO = [320, 680, 2250], EH = [520, 1650, 2450], MM = [260, 900, 2100];
/** Pewter set down on stone: dull, with a little ring in it. */
const pewter = (b: Bench, t: number, gain: number, d = 0.16) => b
  .modes({ t, f: [b.vary(910, 0.05), 1630, 2540, 3720], g: [1, 0.6, 0.35, 0.18], d: [d, d * 0.7, d * 0.5, d * 0.35], gain: gain * 0.5, spread: 0.03 })
  .tone({ t, f0: 210, f1: 120, glide: 0.2, a: 0.001, d: 0.05, gain: gain * 0.5 });
/** A wick that takes. */
const wick = (b: Bench, t: number, gain: number) => b.noise({ t, a: 0.03, d: 0.26, type: 'bp', f0: 500, f1: 1900, f2: 800, q: 0.8, gain, flutter: 0.4, rate: 24 }).crackle(t + 0.02, 0.2, 5, gain * 0.5);
/** And one that goes out. */
const pinch = (b: Bench, t: number, gain: number) => b.noise({ t, a: 0.004, d: 0.2, type: 'bp', f0: 2600, f1: 900, f2: 400, q: 0.7, gain });
const thud = (b: Bench, t: number, f: number, d: number, gain: number) => b.tone({ t, f0: b.vary(f * 2.1), f1: b.vary(f), glide: 0.18, a: 0.001, d, gain });
/** Notes that are simply there after a moment, two to each, a hair apart. */
const glow = (b: Bench, t: number, notes: readonly number[], a: number, d: number, gain: number, apart = 0) => { notes.forEach((n, i) => { for (const s of [0.998, 1.002]) b.tone({ t: t + i * apart, a, d, f0: midi(n) * s, gain: gain / (1 + i * 0.25) }); }); return b; };
const china = (b: Bench, t: number, gain: number) => { const f = 1100 + b.rng.next() * 2600; b.modes({ t, f: [f, f * 1.61, f * 2.43], g: [1, 0.7, 0.4], d: 0.04 + b.rng.next() * 0.09, gain: gain * (0.3 + b.rng.next() * 0.7), spread: 0.06 }); };

/** More nights (docs/NIGHTS.md): dishes, kindnesses, the well-remembered, stubs of candle. */
export const NIGHTS_SOUNDS = {
  // ---------------------------------------------------------------- dishes
  /** Three dishes put down one after the other, and their ends of candle catch. */
  kindSet: { len: 1.5, takes: 2, loud: -23, prio: 6, room: 0.4, make(b) { for (let i = 0; i < 3; i++) { const t = 0.02 + i * 0.17; pewter(b, t, 0.9); wick(b, t + 0.12, 0.55); } glow(b, 0.25, [74, 78, 81], 0.12, 0.9, 0.05, 0.17); } },
  /** The light leaves its wick, comes over, and is hers (at 0.55). The other two go out. */
  kindTaken: { len: 2.4, takes: 1, loud: -18, prio: 8, room: 0.5, make(b) { pewter(b, 0, 0.35); b.noise({ a: 0.4, d: 0.35, type: 'bp', f0: 500, f1: 2100, f2: 900, q: 1, gain: 0.55, flutter: 0.3, rate: 18 }); pinch(b, 0.1, 0.3); pinch(b, 0.22, 0.25); glow(b, 0.06, [62, 66], 0.35, 0.8, 0.09); glow(b, 0.55, [62, 69, 74, 78, 81], 0.02, 1.7, 0.17, 0.045); } },

  // ---------------------------------------------------------------- what they do by themselves
  kindChestnut: { len: 0.55, takes: 4, gap: 0.05, loud: -21, prio: 5, room: 0.2, make(b) { b.noise({ a: 0.0004, d: 0.03, type: 'bp', f0: 2100, f1: 900, q: 0.7, gain: 1.3 }).tone({ f0: 420, f1: 105, glide: 0.2, a: 0.0008, d: 0.12, gain: 1 }).crackle(0.03, 0.35, 11, 0.55).crumbs(0.03, 0.25, 8, 0.35); } },
  /** A sewing thread pulled tight, and plucked. */
  kindThread: { len: 0.5, takes: 4, gap: 0.05, loud: -26, prio: 4, room: 0.25, make(b) { const f = b.vary(740, 0.04); b.modes({ f: [f, f * 2.01, f * 3.03, f * 4.08], g: [1, 0.55, 0.4, 0.2], d: [0.32, 0.2, 0.13, 0.08], gain: 0.6, spread: 0.004 }).noise({ a: 0.03, d: 0.07, type: 'bp', f0: 1500, f1: 4200, q: 1.6, gain: 0.3 }); } },
  kindMilk: { len: 0.4, takes: 4, gap: 0.25, loud: -33, prio: 2, room: 0.15, make(b) { b.noise({ a: 0.004, d: 0.11, type: 'lp', f0: 1500, f1: 500, gain: 0.8 }); for (let i = 0; i < 4; i++) { const f = b.vary(420, 0.35); b.tone({ t: 0.03 + b.rng.next() * 0.16, a: 0.004, d: 0.05, f0: f, f1: f * 1.9, glide: 0.8, gain: 0.35 }); } } },
  kindElbow: { len: 0.45, takes: 3, gap: 0.06, loud: -21, prio: 5, room: 0.15, make(b) { thud(b, 0, 92, 0.13, 1); b.noise({ a: 0.002, d: 0.08, type: 'bp', f0: 760, f1: 320, q: 0.7, gain: 0.9 }).throat({ t: 0.02, a: 0.01, d: 0.16, f0: b.vary(135, 0.12), f1: 96, vowel: OH, vowel2: OO, buzz: 0.3, air: 0.7, gain: 0.8 }); } },
  /** The same again, from the other end of a corridor. */
  kindTwice: { len: 0.9, takes: 2, loud: -25, prio: 5, room: 0.6, make(b) { for (const [t, g] of [[0, 1], [0.16, 0.6]] as const) b.modes({ t, f: [587, 1174, 1764], g: [1, 0.35, 0.15], d: [0.5, 0.3, 0.2], a: 0.006, gain: 0.5 * g, spread: 0.003 }); b.noise({ a: 0.05, d: 0.4, type: 'bp', f0: 900, f1: 1500, q: 1.2, gain: 0.25 }); } },
  /** Four feet put down, one after the other, and a coat over the back. */
  kindChair: { len: 0.95, takes: 2, loud: -22, prio: 6, room: 0.3, make(b) { [0, 0.035, 0.12, 0.15].forEach((t, i) => b.modes({ t, f: [b.vary(330, 0.08), 610, 1040], g: [1, 0.6, 0.3], d: 0.07, gain: 0.7 / (1 + i * 0.2) }).tone({ t, f0: 190, f1: 90, glide: 0.2, a: 0.001, d: 0.06, gain: 0.5 })); b.noise({ t: 0.18, a: 0.08, d: 0.3, type: 'lp', f0: 1100, f1: 500, gain: 0.5, flutter: 0.4, rate: 12 }).noise({ t: 0.42, a: 0.09, d: 0.22, type: 'bp', f0: 620, f1: 480, q: 9, gain: 0.35 }); } },
  kindLight: { len: 0.32, takes: 4, gap: 0.09, loud: -31, prio: 2, room: 0.1, make(b) { b.noise({ a: 0.004, d: 0.16, type: 'bp', f0: 1300, f1: 2800, f2: 1500, q: 0.8, gain: 0.8 }).crackle(0, 0.18, 6, 0.6); } },
  /** Somebody opens a curtain: rings along a rod, and the light has a note. */
  kindWindow: { len: 1.4, takes: 3, loud: -23, prio: 5, room: 0.5, make(b) { for (let i = 0; i < 6; i++) b.modes({ t: i * 0.022, f: [b.vary(3300, 0.1), 5200], d: 0.035, gain: 0.16 }); b.noise({ a: 0.05, d: 0.2, type: 'bp', f0: 900, f1: 2300, q: 0.7, gain: 0.35 }).tone({ t: 0.05, f0: 150, f1: 92, glide: 0.3, a: 0.002, d: 0.16, gain: 0.5 }); glow(b, 0.06, [74, 81, 86], 0.02, 1.1, 0.13); } },
  /** One small bark, rather pleased. */
  kindDogCome: { len: 0.8, takes: 2, loud: -22, prio: 6, room: 0.35, make(b) { for (const [t, f] of [[0, 380], [0.21, 430]] as const) b.throat({ t, a: 0.008, d: 0.14, f0: b.vary(f, 0.05), f1: f * 0.72, vowel: AH, vowel2: OH, buzz: 0.75, air: 0.35, gain: 1 }); b.scatter(0.38, 0.3, 7, (t) => b.modes({ t, f: [2600, 4200], d: 0.02, gain: 0.16, spread: 0.12 })); } },
  kindDogBite: { len: 0.4, takes: 4, gap: 0.12, loud: -27, prio: 4, room: 0.15, make(b) { b.throat({ a: 0.02, d: 0.16, f0: b.vary(190, 0.1), f1: 250, vowel: EH, vowel2: AH, buzz: 0.9, air: 0.3, rough: 0.6, roughRate: 34, gain: 0.8 }).modes({ t: 0.09, f: [1900, 3100], d: 0.02, gain: 0.5, spread: 0.08 }).noise({ t: 0.09, a: 0.001, d: 0.05, type: 'lp', f0: 1200, f1: 400, gain: 0.7 }); } },
  /** It lies down with a long breath through the nose. */
  kindDogDown: { len: 1.5, takes: 2, loud: -23, prio: 6, room: 0.35, make(b) { b.throat({ a: 0.05, d: 0.4, f0: 620, f1: 400, vowel: EH, vowel2: OO, buzz: 0.6, air: 0.3, gain: 0.5 }); thud(b, 0.32, 76, 0.16, 0.8); b.noise({ t: 0.5, a: 0.16, d: 0.7, type: 'bp', f0: 1100, f1: 480, q: 1.1, gain: 0.6 }); } },
  kindDogUp: { len: 0.75, takes: 2, loud: -25, prio: 5, room: 0.3, make(b) { b.noise({ a: 0.05, d: 0.32, type: 'bp', f0: 700, f1: 1400, q: 0.8, gain: 0.6, flutter: 0.95, rate: 36 }); b.throat({ t: 0.4, a: 0.008, d: 0.13, f0: 420, f1: 310, vowel: AH, vowel2: OH, buzz: 0.7, air: 0.35, gain: 0.9 }); } },
  kindNettle: { len: 0.4, takes: 3, gap: 0.08, loud: -24, prio: 4, room: 0.1, make(b) { for (let i = 0; i < 7; i++) b.noise({ t: i * 0.014, a: 0.0006, d: 0.02, type: 'hp', f0: 2600 + b.rng.next() * 2600, gain: 0.5 }); b.noise({ a: 0.012, d: 0.18, type: 'bp', f0: 1300, f1: 2600, q: 1, gain: 0.6, flutter: 0.6, rate: 40 }); } },
  /** A finger flicked against a glass bell. The blow stays outside. */
  kindGlass: { len: 1.3, takes: 2, loud: -20, prio: 7, room: 0.45, make(b) { b.modes({ f: [1318, 2790, 4430, 6200], g: [1, 0.5, 0.3, 0.16], d: [1.1, 0.6, 0.35, 0.2], gain: 0.6, spread: 0.006 }).noise({ a: 0.0008, d: 0.05, type: 'lp', f0: 1400, f1: 500, gain: 0.8 }); } },
  /** A ladle against the side of a pot, and something warm. */
  kindSoup: { len: 0.95, takes: 2, gap: 0.3, loud: -26, prio: 4, room: 0.25, make(b) { b.modes({ f: [540, 1290, 2230], g: [1, 0.5, 0.25], d: 0.2, gain: 0.45 }); for (let i = 0; i < 5; i++) { const f = b.vary(230, 0.25); b.tone({ t: 0.08 + i * 0.07, a: 0.01, d: 0.07, f0: f, f1: f * 1.8, glide: 0.8, gain: 0.35 }); } glow(b, 0.2, [62, 69], 0.12, 0.6, 0.12); } },
  /** Somebody is told they may go, and is glad of it. */
  kindWord: { len: 1.2, takes: 3, gap: 0.1, loud: -24, prio: 5, room: 0.55, make(b) { b.throat({ a: 0.09, d: 0.6, f0: b.vary(165, 0.1), f1: 118, vowel: AH, vowel2: MM, buzz: 0.18, air: 0.8, gain: 1 }); glow(b, 0.08, [74, 78], 0.05, 0.9, 0.09); } },
  /** One more log: the lid of the dark comes down, and then somebody puts wood on. */
  kindLog: { len: 4.6, takes: 1, loud: -11, prio: 9, room: 0.6, make(b) {
    b.modes({ t: 0.02, f: [174, 268, 455, 702], g: [1, 0.7, 0.45, 0.22], d: [0.2, 0.15, 0.1, 0.06], gain: 0.9 }).modes({ t: 0.15, f: [205, 322, 540], g: [1, 0.6, 0.3], d: 0.13, gain: 0.5 });
    b.tone({ t: 0.04, a: 0.002, d: 1.2, f0: 118, f1: 41, glide: 0.25, gain: 1.4 }).noise({ t: 0.07, a: 0.06, d: 1.1, type: 'lp', f0: 500, f1: 2600, f2: 380, q: 0.8, gain: 1.4 }).noise({ t: 0.25, a: 0.3, d: 2.4, type: 'bp', f0: 420, f1: 980, f2: 320, q: 0.6, gain: 0.6, flutter: 0.6, rate: 14 });
    b.drive(1.6); glow(b, 0.12, [38, 50, 57, 62, 66, 69, 74, 78], 0.28, 3.9, 0.1, 0.05); b.crackle(0.12, 3.8, 70, 0.55, 1.1); } },
  /** A bell that is heard coming back. */
  kindBack: { len: 0.75, takes: 2, loud: -23, prio: 5, room: 0.4, make(b) { b.modes({ f: [294, 588, 882, 1190], g: [1, 0.7, 0.4, 0.2], d: 0.7, gain: 0.5 }).noise({ d: 0.6, type: 'bp', f0: 1500, f1: 500, q: 0.8, gain: 0.3 }).reverse(); } },
  kindBell: { len: 2.4, takes: 1, loud: -18, prio: 7, room: 0.6, make(b) { b.modes({ f: [220, 441, 523, 662, 884, 1330, 1770], g: [0.8, 1, 0.55, 0.4, 0.4, 0.2, 0.12], d: [2.3, 1.7, 1.3, 1, 0.8, 0.5, 0.3], gain: 0.5, spread: 0.004 }); thud(b, 0, 80, 0.12, 0.5); } },
  /** Earth and roots, or a spade in it once more. */
  kindEarth: { len: 0.6, takes: 3, gap: 0.12, loud: -26, prio: 4, room: 0.2, make(b) { b.noise({ a: 0.01, d: 0.2, type: 'lp', f0: 900, f1: 300, gain: 0.9 }).crumbs(0.03, 0.35, 16, 0.35).noise({ t: 0.08, a: 0.08, d: 0.24, type: 'bp', f0: 420, f1: 760, q: 5, gain: 0.35 }); } },
  /** Something small of any other kind: a good turn, no more. */
  kindSome: { len: 0.8, takes: 2, gap: 0.12, loud: -27, prio: 4, room: 0.35, make(b) { glow(b, 0, [74, 81], 0.02, 0.65, 0.2, 0.05); wick(b, 0, 0.3); } },

  // ---------------------------------------------------------------- the four bigger happenings
  /** A card put down on boards with a finger on it. */
  cardDown: { len: 0.35, takes: 4, gap: 0.05, loud: -24, prio: 5, room: 0.2, make(b) { b.noise({ a: 0.012, d: 0.07, type: 'bp', f0: 2600, f1: 4200, q: 0.8, gain: 0.7 }).noise({ t: 0.08, a: 0.0008, d: 0.03, type: 'bp', f0: 1500, f1: 700, q: 0.8, gain: 1.1 }); thud(b, 0.08, 150, 0.05, 0.6); } },
  /** A small stone, let go of a good way up, and what the well makes of it. */
  wellDrop: { len: 1.6, takes: 3, gap: 0.2, loud: -20, prio: 7, room: 0.8, make(b) { const f = b.vary(430, 0.07); b.noise({ a: 0.001, d: 0.05, type: 'bp', f0: 1900, f1: 700, q: 0.8, gain: 0.7 }).tone({ t: 0.03, a: 0.004, d: 0.16, f0: f, f1: f * 2.1, glide: 0.5, gain: 1 }).tone({ t: 0.14, a: 0.004, d: 0.1, f0: f * 1.5, f1: f * 2.6, glide: 0.5, gain: 0.4 }).tone({ t: 0.5, a: 0.01, d: 0.12, f0: f, f1: f * 1.9, glide: 0.5, gain: 0.2 }); } },
  /** Soft pencil, on paper with a tooth to it. */
  pencil: { len: 1.1, takes: 2, gap: 0.3, loud: -25, prio: 4, room: 0.2, make(b) { for (let i = 0; i < 5; i++) b.noise({ t: 0.02 + i * 0.17 + b.rng.next() * 0.04, a: 0.02, d: 0.09, type: 'bp', f0: 2300 + (i % 2) * 900, f1: 3300 - (i % 2) * 900, q: 1, gain: 0.8, flutter: 0.8, rate: 60 }); } },

  // ---------------------------------------------------------------- the twelve asked after: one note of each instrument, an A, and never a hair off it (kits/askedtunes.ts)
  tuneBox: { len: 1.3, takes: 1, tuned: true, loud: -22, prio: 6, room: 0.45, make(b) { b.modes({ f: [880, 1762, 2652, 5180], g: [1, 0.35, 0.3, 0.12], d: [0.9, 0.5, 0.25, 0.08], gain: 0.8 }).noise({ a: 0.0006, d: 0.02, type: 'bp', f0: 5200, f1: 3000, q: 0.8, gain: 0.25 }); } },
  /** Somebody humming to themselves. */
  tuneHum: { len: 0.95, takes: 1, tuned: true, loud: -21, prio: 6, room: 0.5, make(b) { b.throat({ a: 0.09, hold: 0.22, d: 0.5, f0: 218, f1: 220, vowel: MM, vowel2: MM, buzz: 0.5, air: 0.12, gain: 1 }); b.tone({ a: 0.09, d: 0.55, f0: 220, gain: 0.35 }).tone({ a: 0.1, d: 0.4, f0: 440, gain: 0.12 }); } },
  tuneString: { len: 1.1, takes: 1, tuned: true, loud: -22, prio: 6, room: 0.4, make(b) { b.modes({ f: [440, 881, 1323, 1766, 2212], g: [1, 0.6, 0.42, 0.24, 0.12], d: [0.75, 0.5, 0.34, 0.2, 0.12], gain: 0.7 }).noise({ a: 0.001, d: 0.02, type: 'bp', f0: 1900, f1: 900, q: 0.8, gain: 0.35 }); } },
  /** Hand-held, and a small one. */
  tuneBell: { len: 1.8, takes: 1, tuned: true, loud: -22, prio: 6, room: 0.6, make(b) { b.modes({ f: [440, 880, 1052, 1318, 1764, 2640], g: [0.5, 1, 0.4, 0.3, 0.35, 0.2], d: [1.5, 1.2, 0.8, 0.6, 0.5, 0.25], gain: 0.6 }).noise({ a: 0.0005, d: 0.015, type: 'bp', f0: 4200, f1: 2600, q: 0.8, gain: 0.3 }); } },

  // ---------------------------------------------------------------- the well-remembered
  /** Six small flames catch, one after the other, over somebody who clears their throat. */
  traitThere: { len: 2.6, takes: 2, loud: -17, prio: 8, room: 0.6, make(b) { for (let i = 0; i < 6; i++) wick(b, 0.05 + i * 0.13, 0.5); b.throat({ t: 0.1, a: 0.3, hold: 0.25, d: 0.8, f0: 82, f1: 70, vowel: MM, vowel2: AH, buzz: 0.6, air: 0.45, rough: 0.35, roughRate: 19, gain: 1 }); glow(b, 0.1, [38, 45, 50, 53], 0.35, 1.9, 0.14); b.modes({ t: 0.84, f: [294, 706, 1180], g: [1, 0.5, 0.25], d: [1.4, 0.8, 0.4], gain: 0.3 }); } },
  /** The flames go up, and it is lighter than before. */
  traitGone: { len: 3.4, takes: 1, loud: -17, prio: 8, room: 0.7, make(b) { b.throat({ a: 0.12, hold: 0.1, d: 1.1, f0: 146, f1: 92, vowel: AH, vowel2: OO, buzz: 0.2, air: 0.8, gain: 1 }); for (let i = 0; i < 6; i++) { pinch(b, i * 0.09, 0.45); b.tone({ t: 0.05 + i * 0.09, a: 0.02, d: 1.6, f0: midi([62, 66, 69, 74, 78, 81][i]!), gain: 0.16 }); } glow(b, 0.1, [50, 57], 0.2, 2.8, 0.16); } },
  /** The whole service. */
  traitPlates: { len: 1.7, takes: 2, loud: -16, prio: 8, room: 0.4, make(b) { thud(b, 0, 110, 0.1, 0.8); b.noise({ a: 0.0006, d: 0.06, type: 'hp', f0: 2100, gain: 0.9 }); b.scatter(0, 0.35, 34, (t) => china(b, t, 0.8), 1.8); b.scatter(0.3, 1.1, 20, (t) => china(b, t, 0.3), 1.5); } },
  /** Put back together, plate by plate. */
  traitPlatesUp: { len: 1, takes: 2, loud: -23, prio: 6, room: 0.35, make(b) { for (let i = 0; i < 8; i++) china(b, 0.02 + i * 0.085, 0.8); } },
  /** Heard before the second blow, and in time with it: the same knock again. */
  traitTwice: { len: 0.6, takes: 2, gap: 0.1, loud: -22, prio: 6, room: 0.35, make(b) { b.modes({ f: [392, 784, 1180], g: [1, 0.5, 0.3], d: 0.5, gain: 0.8, spread: 0.004 }).noise({ d: 0.45, type: 'bp', f0: 1700, f1: 500, q: 0.9, gain: 0.5 }).reverse(); } },
  traitStove: { len: 0.7, takes: 3, gap: 0.35, loud: -30, prio: 2, room: 0.15, make(b) { b.noise({ a: 0.02, d: 0.55, type: 'hp', f0: 2300, f1: 3600, gain: 0.5, flutter: 0.6, rate: 28 }).crackle(0, 0.5, 9, 0.6).noise({ a: 0.05, d: 0.3, type: 'lp', f0: 420, f1: 800, gain: 0.5 }); } },
  /** One mouthful of her light. */
  traitCold: { len: 1, takes: 3, gap: 0.5, loud: -26, prio: 5, room: 0.4, make(b) { b.noise({ a: 0.42, d: 0.2, type: 'bp', f0: 700, f1: 1900, q: 2.2, gain: 0.9 }).tone({ a: 0.4, d: 0.24, f0: 520, f1: 290, glide: 1, gain: 0.12 }).noise({ t: 0.5, a: 0.02, d: 0.35, type: 'bp', f0: 1200, f1: 500, q: 1, gain: 0.4 }); } },
  /** A door behind her, that is not there, comes open. It is in the room at 0.8. */
  traitDoor: { len: 1.05, takes: 2, gap: 0.2, loud: -16, prio: 8, room: 0.3, make(b) { b.noise({ a: 0.55, hold: 0.12, d: 0.12, type: 'bp', f0: 240, f1: 420, f2: 780, q: 11, gain: 1.1, flutter: 0.55, rate: 26 }).tone({ a: 0.6, hold: 0.1, d: 0.12, f0: 96, f1: 205, glide: 1.3, shape: 'tri', gain: 0.5 }).noise({ a: 0.7, d: 0.12, type: 'bp', f0: 500, f1: 2100, q: 0.8, gain: 0.7 }); } },
  traitThrough: { len: 0.7, takes: 2, gap: 0.1, loud: -19, prio: 7, room: 0.35, make(b) { thud(b, 0, 70, 0.2, 1.1); b.noise({ a: 0.004, d: 0.22, type: 'bp', f0: 1500, f1: 380, q: 0.8, gain: 0.9 }).modes({ f: [310, 640], d: 0.06, gain: 0.4 }); } },
  traitCare: { len: 0.8, takes: 2, gap: 0.8, loud: -33, prio: 2, room: 0.5, make(b) { b.throat({ a: 0.14, d: 0.45, f0: 196, f1: 175, vowel: MM, buzz: 0.4, air: 0.3, gain: 0.8 }); } },
  /** One cracks down the middle, and there are two of them breathing. */
  traitTwins: { len: 1.6, takes: 1, loud: -16, prio: 8, room: 0.45, make(b) { b.noise({ a: 0.0008, d: 0.12, type: 'bp', f0: 1300, f1: 480, q: 0.7, gain: 1.4 }).crumbs(0, 0.7, 40, 0.8); thud(b, 0, 64, 0.26, 1.2); b.drive(1.4); for (const [t, f] of [[0.3, 104], [0.42, 156]] as const) b.throat({ t, a: 0.1, d: 0.6, f0: f, f1: f * 1.12, vowel: OH, vowel2: AH, buzz: 0.4, air: 0.6, gain: 0.7 }); } },
  /** As big as it gets. */
  traitGrown: { len: 1.4, takes: 1, loud: -18, prio: 7, room: 0.45, make(b) { b.throat({ a: 0.4, hold: 0.2, d: 0.6, f0: 62, f1: 92, vowel: OO, vowel2: AH, buzz: 0.8, air: 0.35, rough: 0.5, roughRate: 21, gain: 1 }).tone({ a: 0.4, d: 0.8, f0: 55, f1: 82, glide: 1, shape: 'tri', gain: 0.5 }); } },
  /** Somebody who knew everybody calls them by name, 1.2 seconds long. */
  traitCall: { len: 1.9, takes: 2, loud: -18, prio: 8, room: 0.7, make(b) { b.throat({ a: 0.08, hold: 0.12, d: 0.4, f0: 190, f1: 235, vowel: OH, vowel2: AH, buzz: 0.8, air: 0.4, gain: 0.9 }).throat({ t: 0.42, a: 0.06, hold: 0.4, d: 0.7, f0: 262, f1: 185, vowel: AH, vowel2: EH, buzz: 0.8, air: 0.4, gain: 1 }).throat({ t: 0.42, a: 0.06, hold: 0.4, d: 0.7, f0: 131, f1: 93, vowel: AH, vowel2: OH, buzz: 0.7, air: 0.4, gain: 0.5 }); } },
  /** Everything runs towards it, for 0.9 seconds. */
  traitDraw: { len: 1.15, takes: 2, gap: 0.2, loud: -15, prio: 8, room: 0.35, make(b) { b.noise({ a: 0.82, hold: 0.05, d: 0.16, type: 'lp', f0: 240, f1: 700, f2: 1700, q: 1.2, gain: 1.4 }).tone({ a: 0.8, hold: 0.05, d: 0.18, f0: 58, f1: 175, glide: 1.6, shape: 'tri', gain: 0.6 }).noise({ a: 0.8, d: 0.2, type: 'bp', f0: 1500, f1: 3400, q: 3, gain: 0.25, flutter: 0.7, rate: 30 }); } },
  /** A kettle that nobody takes off: louder and quicker, for 1.1 seconds. */
  traitFuse: { len: 1.15, takes: 2, gap: 0.2, loud: -16, prio: 8, room: 0.2, make(b) { b.noise({ a: 1, hold: 0.04, d: 0.05, type: 'bp', f0: 900, f1: 1800, f2: 3600, q: 3, gain: 0.8, flutter: 0.4, rate: 30 }).tone({ a: 0.95, hold: 0.08, d: 0.04, f0: 190, f1: 620, glide: 1.7, shape: 'tri', gain: 0.45 }); for (let i = 0, t = 0; t < 1.05; i++, t += 0.17 * Math.pow(0.87, i)) b.tone({ t, f0: 170, f1: 80, glide: 0.2, a: 0.001, d: 0.06, gain: 0.35 + t * 0.6 }); } },
  traitBang: { len: 1.9, takes: 1, gap: 0.1, loud: -13, prio: 8, room: 0.5, make(b) { b.tone({ a: 0.001, d: 0.7, f0: 135, f1: 38, glide: 0.28, gain: 1.6 }).noise({ a: 0.001, d: 0.3, type: 'lp', f0: 3400, f1: 700, f2: 180, gain: 1.5 }).drive(1.8); b.crackle(0.04, 1.3, 36, 0.5).crumbs(0.05, 0.9, 26, 0.5); } },

  // ---------------------------------------------------------------- sitting up
  /** It burns down: a gutter, a last tick of the wick, and the drip after it. */
  stubOut: { len: 2.6, takes: 1, loud: -17, prio: 9, room: 0.6, make(b) { b.noise({ a: 0.02, hold: 0.35, d: 0.6, type: 'lp', f0: 800, f1: 480, gain: 0.8, flutter: 0.95, rate: 21 }); pinch(b, 0.9, 1); b.modes({ t: 0.9, f: [1760, 2950], d: 0.08, gain: 0.25 }); glow(b, 0.92, [50, 53], 0.05, 1.5, 0.22); b.tone({ t: 1.5, a: 0.004, d: 0.06, f0: 520, f1: 900, glide: 0.8, gain: 0.2 }); } },
  /** One is found after all. */
  stubLit: { len: 1.2, takes: 1, loud: -20, prio: 8, room: 0.4, make(b) { pewter(b, 0, 0.5); wick(b, 0.12, 1); glow(b, 0.2, [62, 69, 74], 0.08, 0.8, 0.14); } },
  /** Another stair: four steps down, a door that falls to over her head, and one light that comes up. */
  nightDeeper: { len: 4.8, takes: 1, loud: -17, prio: 9, room: 0.7, make(b) { for (let i = 0; i < 4; i++) { thud(b, 0.05 + i * 0.42, 74 - i * 5, 0.09, 0.45); b.noise({ t: 0.05 + i * 0.42, a: 0.002, d: 0.06, type: 'bp', f0: 1300, f1: 700, q: 0.8, gain: 0.35 }); } b.tone({ t: 1.85, a: 0.003, d: 1.1, f0: 98, f1: 39, glide: 0.3, gain: 1 }).noise({ t: 1.85, a: 0.003, d: 0.3, type: 'lp', f0: 800, f1: 200, gain: 0.8 }); wick(b, 2.45, 0.6); glow(b, 2.4, [38, 45, 50, 57], 0.6, 2, 0.13); } },
  /** The holes in the vault go dark: the wind stops for a breath. */
  /** Thunder over the roofs, some way off: a tear, and then it rolls down the valley and finds the walls. Made only for a night that has any. */
  nightThunder: { len: 6.5, takes: 2, loud: -22, prio: 4, room: 0.8, make(b, take) {
    b.noise({ a: 0.05, d: 0.5, type: 'lp', f0: 900, f1: 260, gain: 0.5, flutter: 0.6, rate: 19 });
    for (const [t, g] of (take ? [[0.1, 0.8], [1.1, 1], [2.1, 0.5], [3.5, 0.35]] : [[0, 1], [0.8, 0.6], [1.9, 0.75], [3.1, 0.4]]) as [number, number][]) b.noise({ t, a: 0.12, hold: 0.25, d: 1.7, type: 'lp', f0: 210, f1: 120, f2: 70, q: 0.6, gain: g, flutter: 0.75, rate: 7 }).tone({ t, a: 0.1, d: 1.2, f0: b.vary(58), f1: 37, glide: 0.8, gain: g * 0.35 });
  } },
  nightNoMoon: { len: 3.6, takes: 1, loud: -23, prio: 7, room: 0.7, make(b) { b.noise({ a: 0.5, d: 2.2, type: 'lp', f0: 900, f1: 380, f2: 120, gain: 1 }); glow(b, 0.6, [38, 44], 0.9, 2, 0.16); b.throat({ t: 1.5, a: 0.08, d: 0.5, f0: 370, f1: 345, vowel: OO, buzz: 0.25, air: 0.4, gain: 0.35 }).throat({ t: 2.2, a: 0.1, hold: 0.2, d: 0.7, f0: 350, f1: 330, vowel: OO, buzz: 0.25, air: 0.4, gain: 0.35 }); } },
  /** Fog, and somewhere out in it a bell with a cloth round it. */
  nightFog: { len: 4.4, takes: 1, loud: -23, prio: 7, room: 0.8, make(b) { b.noise({ a: 1.1, hold: 0.4, d: 2, type: 'lp', f0: 260, f1: 480, f2: 220, gain: 1 }); for (const [t, g] of [[0.5, 1], [2.1, 0.6]] as const) b.modes({ t, f: [174, 349, 415, 523], g: [1, 0.5, 0.25, 0.1], d: [2, 1.1, 0.7, 0.4], a: 0.012, gain: 0.5 * g }); } },
} satisfies Record<string, SoundSpec>;

/** What a fight says back (engine/moments.ts). Last in the list of sounds: what a sound is made of hangs on its place in it. */
export const MOMENT_SOUNDS = {
  /** Many at once: a big bell touched, not rung, by somebody who does not want to wake anyone. Played slower the more there were. */
  manyBell: { len: 3.4, takes: 1, loud: -24, prio: 7, room: 0.7, make(b) { b.modes({ f: [98, 196, 233, 294, 392, 523], g: [1, 0.8, 0.45, 0.3, 0.25, 0.08], d: [3.2, 2.2, 1.7, 1.2, 0.8, 0.4], gain: 0.5, a: 0.008, spread: 0.002 }); } },
  /** The great skill can be used again: a wick takes, and two notes come with it. */
  greatReady: { len: 1.1, takes: 1, loud: -29, prio: 5, room: 0.3, make(b) { wick(b, 0, 0.5); glow(b, 0.03, [69, 76], 0.05, 0.85, 0.2, 0.09); } },
} satisfies Record<string, SoundSpec>;
