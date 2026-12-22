/** What the Long Field sounds like, and its dead (docs/PLACES.md): baked only for a night that is spent there. Everything in it is dry. */
import type { Bench } from '../dsp.ts';
import type { SoundSpec } from '../sounds.ts';

const AH = [640, 1090, 2400], OH = [430, 780, 2350], OO = [320, 680, 2250], EH = [520, 1650, 2450], MM = [260, 900, 2100];
const thud = (b: Bench, t: number, f: number, d: number, gain: number) => b.tone({ t, f0: b.vary(f * 2.1), f1: b.vary(f), glide: 0.18, a: 0.001, d, gain });
/** Straw giving way: many short dry snaps, none of them the same. */
const straw = (b: Bench, t: number, dur: number, n: number, gain: number, bias = 1.2) => b.scatter(t, dur, n, (at, p) => b.noise({ t: at, a: 0.0006, d: 0.008 + b.rng.next() * 0.02, type: 'bp', f0: 800 + b.rng.next() * 1900, q: 1.5, gain: gain * (0.3 + b.rng.next() * 0.7) * (1 - p * 0.4) }), bias);
/** Heads of corn brushing past cloth. */
const brush = (b: Bench, t: number, a: number, d: number, gain: number) => b.noise({ t, a, d, type: 'bp', f0: 1000, f1: 1750, f2: 1100, q: 1, gain, flutter: 0.75, rate: 38 });
const creak = (b: Bench, t: number, dur: number, n: number, f: number, up: number, gain: number) => b.scatter(t, dur, n, (at, p) => b.modes({ t: at, f: [f * (1 + p * up), f * 2.7 * (1 + p * up), f * 4.6], g: [1, 0.4, 0.14], d: 0.04, gain: gain * (0.4 + b.rng.next() * 0.6), spread: 0.015 }), 0.9);
/** The blade going through a row: the air of it, and under that the stalks, all in one stroke. */
const swish = (b: Bench, t: number, a: number, d: number, gain: number, low = 420) => b.noise({ t, a, d, type: 'bp', f0: low, f1: low * 2.9, f2: low * 1.2, q: 1.1, gain }).noise({ t: t + a * 0.3, a: a * 0.75, d: d * 0.7, type: 'bp', f0: low * 3.4, f1: low * 5, f2: low * 3, q: 0.8, gain: gain * 0.35, flutter: 0.85, rate: 75 }).noise({ t, a, d, type: 'lp', f0: 170, f1: 330, gain: gain * 0.8 });
/** A stone along an edge, one way. Kept down in the middle of the ear, where steel is not a knife yet. */
const whet = (b: Bench, t: number, d: number, up: number, gain: number) => b.noise({ t, a: d * 0.35, d: d * 0.8, type: 'bp', f0: 1500 * up, f1: 2300 * up, q: 2.4, gain: gain * 0.7, flutter: 0.3, rate: 80 }).modes({ t: t + d * 0.2, f: [930 * up, 1510 * up, 2270 * up], g: [1, 0.6, 0.25], d: 0.32, a: d * 0.3, gain: gain * 0.22 });

export const FIELD_SOUNDS = {
  // ---------------------------------------------------------------- underfoot
  footStubble: { len: 0.28, takes: 5, loud: -26, prio: 2, room: 0.08, make(b) { thud(b, 0, 82, 0.06, 0.7); straw(b, 0, 0.15, 9, 0.6); b.noise({ a: 0.004, d: 0.06, type: 'lp', f0: 700, f1: 300, gain: 0.6 }); } },
  footEarth: { len: 0.24, takes: 5, loud: -27, prio: 2, room: 0.08, make(b) { thud(b, 0, 74, 0.07, 1); b.noise({ a: 0.004, d: 0.08, type: 'lp', f0: 620, f1: 260, gain: 0.9 }); straw(b, 0.02, 0.08, 2, 0.25); } },
  /** Shoulder high, and all of it lets you know. */
  footCorn: { len: 0.55, takes: 5, loud: -25, prio: 2, room: 0.08, make(b) { thud(b, 0, 78, 0.06, 0.5); brush(b, 0, 0.12, 0.36, 0.9); straw(b, 0.02, 0.35, 11, 0.4, 1); } },
  footStrawSoft: { len: 0.3, takes: 4, gap: 0.05, loud: -39, prio: 0, room: 0.1, make(b) { brush(b, 0, 0.05, 0.2, 0.7); straw(b, 0, 0.18, 6, 0.6); } },
  // ---------------------------------------------------------------- the field by itself
  rustle: { len: 2.6, takes: 4, loud: -35, prio: 0, room: 0.2, make(b) { brush(b, 0, 0.9, 1.6, 1); b.noise({ a: 1, d: 1.5, type: 'bp', f0: 620, f1: 900, q: 0.7, gain: 0.5, flutter: 0.4, rate: 5 }); straw(b, 0.4, 1.7, 14, 0.14, 1); } },
  /** One rook, going home. There is no wood over there any more. */
  rook: { len: 2.2, takes: 3, loud: -37, prio: 1, room: 0.9, make(b, k) { for (let i = 0; i < 2 + (k & 1); i++) b.throat({ t: i * 0.52, a: 0.03, hold: 0.09, d: 0.22, f0: b.vary(258, 0.04), f1: 214, vowel: AH, vowel2: OH, buzz: 0.6, air: 0.5, rough: 0.75, roughRate: 62, gain: 1 / (1 + i * 0.3) }); b.filter('lp', 1900); } },
  /** A gate nobody has latched. */
  hinge: { len: 2.8, takes: 3, loud: -36, prio: 0, room: 0.4, make(b) { creak(b, 0, 1.1, 34, b.vary(330, 0.1), 0.3, 0.5); creak(b, 1.35, 0.8, 20, b.vary(385, 0.1), -0.22, 0.35); b.modes({ t: 2.3, f: [205, 480, 840], g: [1, 0.5, 0.2], d: 0.12, gain: 0.8 }); } },
  /** Heat going out of old timber. */
  tick: { len: 0.5, takes: 4, loud: -38, prio: 0, room: 0.4, make(b) { for (let i = 0; i < 2; i++) b.modes({ t: i * b.vary(0.16, 0.4), f: [b.vary(640, 0.2), 1490], d: 0.05, gain: 0.7 / (1 + i) }); } },

  // ---------------------------------------------------------------- the Gleaner
  hitStraw: { len: 0.36, takes: 4, loud: -19, prio: 5, room: 0.1, make(b) { thud(b, 0, 98, 0.11, 1); b.noise({ a: 0.001, d: 0.08, type: 'bp', f0: 900, f1: 420, q: 0.7, gain: 1 }); straw(b, 0, 0.17, 16, 0.7); b.drive(1.25); } },
  fallStraw: { len: 1.3, takes: 4, loud: -20, prio: 5, room: 0.2, make(b) { b.throat({ a: 0.05, d: 0.5, f0: b.vary(168, 0.12), f1: 104, vowel: EH, vowel2: OO, buzz: 0.2, air: 0.85, gain: 0.8 }); thud(b, 0.28, 74, 0.15, 0.9); b.noise({ t: 0.28, a: 0.01, d: 0.4, type: 'bp', f0: 1100, f1: 700, q: 0.6, gain: 0.7, flutter: 0.6, rate: 30 }); straw(b, 0.26, 0.8, 34, 0.45); } },
  noticeGlean: { len: 0.8, takes: 4, gap: 0.18, loud: -28, prio: 3, room: 0.25, make(b) { for (let i = 0; i < 2; i++) b.throat({ t: i * 0.17, a: 0.03, d: 0.15, f0: b.vary(196, 0.08), f1: 236, vowel: EH, vowel2: AH, buzz: 0.2, air: 0.85, gain: 0.9 }); brush(b, 0.05, 0.2, 0.4, 0.5); } },
  /** Quick fingers (there at 0.2). */
  snatch: { len: 0.45, takes: 4, loud: -25, prio: 3, room: 0.1, make(b) { b.noise({ a: 0.16, d: 0.2, type: 'bp', f0: 480, f1: 1300, f2: 650, q: 1.3, gain: 1 }); straw(b, 0.16, 0.12, 6, 0.5); b.throat({ t: 0.05, a: 0.05, d: 0.14, f0: 210, f1: 176, vowel: EH, air: 0.9, buzz: 0.15, gain: 0.4 }); } },
  /** A clod picked up and thrown (off at 0.3). */
  clod: { len: 0.6, takes: 3, loud: -24, prio: 4, room: 0.12, make(b) { b.noise({ a: 0.03, d: 0.14, type: 'lp', f0: 800, f1: 300, gain: 0.7 }); b.throat({ t: 0.08, a: 0.12, d: 0.16, f0: 172, f1: 226, vowel: OH, vowel2: EH, buzz: 0.25, air: 0.8, gain: 0.6 }); b.noise({ t: 0.18, a: 0.12, d: 0.2, type: 'bp', f0: 420, f1: 1000, q: 1.3, gain: 0.9 }); } },
  clodLands: { len: 0.45, takes: 3, gap: 0.05, loud: -22, prio: 4, room: 0.12, make(b) { thud(b, 0, 82, 0.12, 1); b.noise({ a: 0.001, d: 0.1, type: 'lp', f0: 1300, f1: 380, gain: 1 }); b.crumbs(0.02, 0.28, 14, 0.4); } },
  /** Off with something of yours. */
  runsOff: { len: 0.9, takes: 2, gap: 0.3, loud: -23, prio: 6, room: 0.15, make(b) { b.modes({ f: [430, 1020, 1760], d: 0.07, gain: 0.5 }); for (let i = 0; i < 5; i++) straw(b, 0.12 + i * 0.13, 0.07, 5, 0.6); brush(b, 0.1, 0.15, 0.6, 0.6); } },

  // ---------------------------------------------------------------- the Crowman
  /** A pole, a crossbar, and the straw in between, when nobody is looking. Quiet on purpose: this is all the warning there is that it has moved. */
  crowShift: { len: 0.8, takes: 5, gap: 0.12, loud: -26, prio: 5, room: 0.15, make(b) { creak(b, 0, 0.34, 13, b.vary(255, 0.12), 0.45, 0.8); straw(b, 0.05, 0.35, 15, 0.4); b.modes({ t: 0.36, f: [b.vary(188, 0.06), 460], d: 0.09, gain: 0.7 }); } },
  noticeCrow: { len: 1.2, takes: 2, gap: 0.3, loud: -23, prio: 6, room: 0.25, make(b) { creak(b, 0, 0.75, 30, 210, 0.7, 0.8); straw(b, 0.1, 0.8, 30, 0.45); b.noise({ t: 0.2, a: 0.4, d: 0.4, type: 'bp', f0: 380, f1: 620, q: 1.4, gain: 0.5 }); } },
  /** Both sticks round at once (at 0.5): a creak that winds up, and stops. */
  crowStrike: { len: 0.8, takes: 3, gap: 0.12, loud: -18, prio: 8, room: 0.15, make(b) { creak(b, 0, 0.45, 26, 195, 1.1, 1); b.noise({ t: 0.18, a: 0.3, d: 0.22, type: 'bp', f0: 320, f1: 1150, f2: 600, q: 1.2, gain: 1.1 }); straw(b, 0.3, 0.3, 14, 0.5); } },
  crowHit: { len: 0.4, takes: 3, loud: -20, prio: 5, room: 0.12, make(b) { b.modes({ f: [212, 520, 930], g: [1, 0.55, 0.25], d: 0.1, gain: 1 }); thud(b, 0, 86, 0.1, 0.8); straw(b, 0, 0.2, 14, 0.6); } },
  /** It opens its coat and they all go up: thirty pairs of wings and a few opinions (out at 0.8). */
  birds: { len: 2.8, takes: 2, gap: 0.5, loud: -17, prio: 8, room: 0.35, make(b) { b.noise({ a: 0.6, d: 0.3, type: 'bp', f0: 420, f1: 900, q: 0.9, gain: 0.5, flutter: 0.7, rate: 20 }); b.scatter(0.35, 1.7, 64, (t, p) => b.noise({ t, a: 0.012, d: 0.05, type: 'bp', f0: 420 + b.rng.next() * 520, q: 0.9, gain: (0.35 + b.rng.next() * 0.6) * (1 - p * 0.7) }), 1.4); for (const [t, f, g] of [[0.5, 268, 0.5], [0.72, 232, 0.6], [0.98, 284, 0.45], [1.35, 240, 0.35], [1.7, 262, 0.2]] as const) b.throat({ t, a: 0.02, hold: 0.06, d: 0.18, f0: f, f1: f * 0.85, vowel: AH, vowel2: OH, buzz: 0.6, air: 0.5, rough: 0.75, roughRate: 62, gain: g }); } },
  fallCrow: { len: 1.5, takes: 2, loud: -19, prio: 6, room: 0.25, make(b) { b.modes({ f: [172, 416, 760], g: [1, 0.5, 0.3], d: 0.16, gain: 1 }); b.noise({ t: 0.02, a: 0.002, d: 0.06, type: 'bp', f0: 1300, f1: 600, q: 0.8, gain: 0.8 }); creak(b, 0.05, 0.3, 14, 230, -0.4, 0.7); thud(b, 0.42, 72, 0.14, 0.8); b.modes({ t: 0.42, f: [226, 540], d: 0.1, gain: 0.6 }); straw(b, 0.05, 1.1, 60, 0.5); b.noise({ t: 0.4, a: 0.04, d: 0.8, type: 'bp', f0: 1200, f1: 700, q: 0.6, gain: 0.4, flutter: 0.6, rate: 26 }); } },

  // ---------------------------------------------------------------- the Mower, and what Harvey has in common with him
  hitMower: { len: 0.42, takes: 4, loud: -17, prio: 6, room: 0.12, make(b) { thud(b, 0, 66, 0.17, 1.2); b.noise({ a: 0.002, d: 0.1, type: 'bp', f0: 800, f1: 360, q: 0.7, gain: 1 }); straw(b, 0.01, 0.2, 9, 0.4); b.drive(1.4); } },
  /** He stops, stands the thing on its end, and gives it three strokes with the stone. */
  noticeMower: { len: 1.6, takes: 2, loud: -21, prio: 6, room: 0.35, make(b) { whet(b, 0.05, 0.3, 0.92, 1); whet(b, 0.46, 0.3, 1.04, 0.9); whet(b, 0.85, 0.42, 0.96, 1); b.throat({ t: 0.2, a: 0.4, d: 0.8, f0: 74, f1: 62, vowel: OO, vowel2: MM, buzz: 0.6, air: 0.5, gain: 0.5 }); } },
  fallMower: { len: 2.4, takes: 2, loud: -15, prio: 7, room: 0.35, make(b) { b.throat({ a: 0.1, d: 0.9, f0: 82, f1: 48, vowel: OH, vowel2: OO, buzz: 0.4, air: 0.75, gain: 1 }); for (const [t, g] of [[0.6, 1], [0.86, 0.4]] as const) { thud(b, t, 45, 0.4, 1.5 * g); b.noise({ t, a: 0.004, d: 0.25, type: 'lp', f0: 900, f1: 250, gain: g }); } straw(b, 0.6, 1.1, 50, 0.5); b.modes({ t: 1, f: [610, 1470, 2260], g: [1, 0.5, 0.2], d: 0.5, a: 0.002, gain: 0.25 }); b.drive(1.3); } },
  footMower: { len: 0.5, takes: 3, loud: -23, prio: 4, room: 0.2, make(b) { thud(b, 0, 50, 0.18, 1.2); b.noise({ a: 0.004, d: 0.12, type: 'lp', f0: 520, f1: 210, gain: 0.8 }); straw(b, 0.01, 0.24, 14, 0.5); } },
  /** One (through at 0.6): drawn back over the ground, then the stroke. */
  scytheOne: { len: 1.1, takes: 2, gap: 0.15, loud: -14.5, prio: 8, room: 0.25, make(b) { b.noise({ a: 0.24, d: 0.12, type: 'bp', f0: 900, f1: 600, q: 1.4, gain: 0.35 }); swish(b, 0.28, 0.32, 0.42, 1.2, 400); straw(b, 0.54, 0.4, 24, 0.35); } },
  /** Two, coming back the other way, a tone up. */
  scytheTwo: { len: 1.1, takes: 2, gap: 0.15, loud: -14.5, prio: 8, room: 0.25, make(b) { b.noise({ a: 0.24, d: 0.12, type: 'bp', f0: 700, f1: 1000, q: 1.4, gain: 0.35 }); swish(b, 0.28, 0.32, 0.4, 1.2, 480); straw(b, 0.54, 0.4, 24, 0.35); } },
  /** And wide: he breathes in for it, the edge rings while it waits, and it takes everything (at 1.0). */
  scytheWide: { len: 1.9, takes: 2, gap: 0.2, loud: -13, prio: 9, room: 0.35, make(b) { b.throat({ a: 0.5, d: 0.3, f0: 78, f1: 118, vowel: OO, vowel2: AH, buzz: 0.55, air: 0.8, gain: 0.8 }); b.modes({ t: 0.1, f: [465, 930, 1510], g: [1, 0.4, 0.15], d: 1, a: 0.3, gain: 0.3 }); swish(b, 0.5, 0.52, 0.75, 1.6, 300); straw(b, 0.9, 0.8, 60, 0.4); } },
  /** What stood there, down. */
  cornDown: { len: 1.2, takes: 3, gap: 0.12, loud: -21, prio: 5, room: 0.15, make(b) { straw(b, 0, 0.35, 40, 0.6); b.noise({ t: 0.03, a: 0.12, d: 0.7, type: 'bp', f0: 1900, f1: 900, q: 0.6, gain: 0.8, flutter: 0.6, rate: 32 }); thud(b, 0.3, 70, 0.12, 0.35); } },

  // ---------------------------------------------------------------- Harvey
  footHarvey: { len: 0.5, takes: 3, loud: -22, prio: 4, room: 0.2, make(b) { thud(b, 0, 56, 0.16, 1.1); b.noise({ a: 0.004, d: 0.1, type: 'lp', f0: 560, f1: 230, gain: 0.8 }); straw(b, 0.01, 0.2, 10, 0.45); } },
  /** The stone along the whole length of it, twice, not hurrying. */
  whetstone: { len: 2.4, takes: 1, gap: 1, loud: -17, prio: 9, room: 0.5, make(b) { whet(b, 0.05, 0.62, 0.86, 1); whet(b, 0.95, 0.75, 0.96, 1); b.modes({ t: 1.55, f: [465, 930], g: [1, 0.3], d: 0.8, a: 0.05, gain: 0.16 }); } },
  /** He looks at the sun, and it goes. The whole field breathes out, and starts to grow. */
  dusk: { len: 5, takes: 1, gap: 1, loud: -16, prio: 9, room: 0.6, make(b) { b.tone({ a: 0.8, hold: 0.6, d: 3.2, f0: 73, f1: 55, glide: 1, shape: 'tri', gain: 0.6 }); b.noise({ a: 1.6, hold: 0.5, d: 2.6, type: 'bp', f0: 500, f1: 1700, f2: 900, q: 0.6, gain: 0.8, flutter: 0.5, rate: 16 }); straw(b, 0.4, 3.4, 110, 0.35, 0.9); creak(b, 0.5, 2.6, 40, 150, 0.6, 0.25); } },
  /** Something goes along inside the corn. */
  inCorn: { len: 1.2, takes: 4, gap: 0.2, loud: -21, prio: 7, room: 0.2, make(b) { brush(b, 0, 0.4, 0.7, 1); straw(b, 0.1, 0.8, 26, 0.4, 1); thud(b, 0.25, 54, 0.14, 0.6); thud(b, 0.72, 54, 0.14, 0.5); } },
  /** Two fingers and a farm whistle, a good way off and through straw. */
  whistle: { len: 1.6, takes: 1, gap: 1, loud: -22, prio: 9, room: 0.8, make(b) { b.tone({ a: 0.04, hold: 0.12, d: 0.16, f0: 880, f1: 1175, glide: 0.9, gain: 0.7 }); b.tone({ t: 0.34, a: 0.04, hold: 0.22, d: 0.5, f0: 1175, f1: 784, glide: 1.2, gain: 0.7 }); b.noise({ a: 0.05, hold: 0.6, d: 0.4, type: 'bp', f0: 1100, q: 3, gain: 0.12 }); } },
  /** Straight down, and into the ground up to the back of the blade (at 0.9). */
  overhead: { len: 1, takes: 2, gap: 0.2, loud: -15, prio: 9, room: 0.3, make(b) { b.throat({ a: 0.6, hold: 0.1, d: 0.2, f0: 88, f1: 156, vowel: OO, vowel2: AH, buzz: 0.6, air: 0.8, gain: 1 }); b.modes({ t: 0.05, f: [465, 930, 1510], g: [1, 0.4, 0.15], d: 0.9, a: 0.4, gain: 0.25 }); b.noise({ t: 0.5, a: 0.38, d: 0.1, type: 'bp', f0: 360, f1: 1400, q: 1, gain: 1.2 }); } },
  stuck: { len: 1.8, takes: 1, loud: -14, prio: 8, room: 0.3, make(b) { thud(b, 0, 44, 0.45, 1.6); b.noise({ a: 0.001, d: 0.2, type: 'lp', f0: 1500, f1: 320, gain: 1.2 }); b.drive(1.6); b.modes({ t: 0.01, f: [218, 465, 930], g: [1, 0.7, 0.25], d: 1.1, a: 0.004, gain: 0.3 }); b.crumbs(0.05, 0.7, 24, 0.35); } },
  /** The last row lies down by itself. */
  lastRow: { len: 5.5, takes: 1, gap: 2, loud: -20, prio: 9, room: 0.5, make(b) { straw(b, 0.1, 3.2, 130, 0.5, 0.8); b.noise({ t: 0.3, a: 1.6, d: 3, type: 'bp', f0: 1500, f1: 900, f2: 500, q: 0.6, gain: 0.8, flutter: 0.6, rate: 18 }); b.noise({ t: 1.2, a: 1, d: 3, type: 'lp', f0: 420, f1: 200, gain: 0.5 }); } },
} satisfies Record<string, SoundSpec>;
