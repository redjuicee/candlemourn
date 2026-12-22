/** What the Weir sounds like, and its dead (docs/PLACES.md): baked only for a night that is spent there. */
import type { Bench } from '../dsp.ts';
import type { SoundSpec } from '../sounds.ts';

const AH = [640, 1090, 2400], OH = [430, 780, 2350], OO = [320, 680, 2250], EH = [520, 1650, 2450], MM = [260, 900, 2100];
const thud = (b: Bench, t: number, f: number, d: number, gain: number) => b.tone({ t, f0: b.vary(f * 2.1), f1: b.vary(f), glide: 0.18, a: 0.001, d, gain });
/** Drops: small round things that jump up at the end. */
const drops = (b: Bench, t: number, dur: number, n: number, gain: number, low = 380, high = 1250, bias = 1.3) => b.scatter(t, dur, n, (at, p) => { const f = low + b.rng.next() * (high - low); b.tone({ t: at, a: 0.002, d: 0.03 + b.rng.next() * 0.04, f0: f, f1: f * (1.3 + b.rng.next() * 0.6), glide: 0.8, gain: gain * (0.25 + b.rng.next() * 0.75) * (1 - p * 0.5) }); }, bias);
/** Water let go of: a body of it, and the hiss of it running off. */
const pour = (b: Bench, t: number, d: number, gain: number) => b.noise({ t, a: 0.05, d, type: 'bp', f0: 900, f1: 1500, f2: 700, q: 0.6, gain, flutter: 0.6, rate: 19 }).noise({ t, a: 0.04, d: d * 0.8, type: 'hp', f0: 2400, f1: 3300, gain: gain * 0.16, flutter: 0.6, rate: 24 });
/** Something heavy and soaked put down flat. */
const slap = (b: Bench, t: number, gain: number) => b.noise({ t, a: 0.001, d: 0.09, type: 'lp', f0: 2300, f1: 600, gain }).noise({ t: t + 0.01, a: 0.01, d: 0.16, type: 'bp', f0: 1300, f1: 700, q: 0.8, gain: gain * 0.5 });
/** Rope under load, wood under a rope: stick and slip, a run of dull knocks whose pitch creeps. */
const creak = (b: Bench, t: number, dur: number, n: number, f: number, up: number, gain: number) => b.scatter(t, dur, n, (at, p) => b.modes({ t: at, f: [f * (1 + p * up), f * 2.6 * (1 + p * up), f * 4.3], g: [1, 0.45, 0.16], d: 0.045, gain: gain * (0.4 + b.rng.next() * 0.6), spread: 0.015 }), 0.9);
/** Oilskin: stiff, close, dry even in the rain. */
const oilskin = (b: Bench, t: number, d: number, gain: number) => b.noise({ t, a: d * 0.3, d, type: 'bp', f0: 1100, f1: 1900, f2: 900, q: 0.8, gain, flutter: 0.95, rate: 34 });
const iron = (b: Bench, t: number, f: number, d: number, gain: number) => b.modes({ t, f: [f, f * 2.32, f * 3.17, f * 4.78], g: [1, 0.7, 0.45, 0.2], d: [d, d * 0.75, d * 0.55, d * 0.35], gain, spread: 0.025 });

export const WEIR_SOUNDS = {
  // ---------------------------------------------------------------- underfoot
  /** Boot on wet cobbles: the same stone, with a film on it. */
  footCobble: { len: 0.26, takes: 5, loud: -27, prio: 2, room: 0.2, make(b) { thud(b, 0, 88, 0.05, 0.55); b.noise({ a: 0.002, d: 0.05, type: 'bp', f0: b.vary(1350, 0.2), f1: 700, q: 0.8, gain: 0.7 }).noise({ t: 0.035, a: 0.012, d: 0.09, type: 'bp', f0: 2500, f1: 1700, q: 0.7, gain: 0.2 }); drops(b, 0.05, 0.1, 2, 0.12, 700, 1500); } },
  /** A hand deep: in, and the pull of it coming out again. */
  footWade: { len: 0.5, takes: 5, loud: -25, prio: 2, room: 0.2, make(b) { thud(b, 0, 96, 0.06, 0.4); b.noise({ a: 0.004, d: 0.13, type: 'bp', f0: b.vary(760, 0.2), f1: 1300, f2: 600, q: 0.7, gain: 0.9 }).noise({ t: 0.05, a: 0.05, d: 0.26, type: 'bp', f0: 2300, q: 0.8, gain: 0.1, flutter: 0.6, rate: 22 }); drops(b, 0.09, 0.3, 6, 0.3, 320, 900); } },
  /** One of them walking in it. Far too quiet for its size. */
  footWadeSoft: { len: 0.4, takes: 4, gap: 0.05, loud: -39, prio: 0, room: 0.25, make(b) { b.noise({ a: 0.02, d: 0.16, type: 'bp', f0: 620, f1: 1000, f2: 500, q: 0.8, gain: 0.7 }); drops(b, 0.06, 0.25, 4, 0.35, 300, 800); } },
  // ---------------------------------------------------------------- the river and what stands in it, by themselves
  lap: { len: 1.6, takes: 4, loud: -36, prio: 0, room: 0.4, make(b) { for (let i = 0; i < 3; i++) { const t = i * b.vary(0.38, 0.2); b.noise({ t, a: 0.09, d: 0.26, type: 'bp', f0: b.vary(420, 0.2), f1: 800, f2: 380, q: 1.1, gain: 0.8 / (1 + i * 0.4) }); drops(b, t + 0.08, 0.2, 3, 0.25, 260, 620); } } },
  rope: { len: 1.9, takes: 4, loud: -36, prio: 0, room: 0.5, make(b) { creak(b, 0, 0.8, 22, b.vary(240, 0.2), 0.22, 0.5); creak(b, 1, 0.6, 14, b.vary(215, 0.2), -0.16, 0.36); } },
  hull: { len: 1.2, takes: 3, loud: -37, prio: 0, room: 0.7, make(b) { for (const [t, g] of [[0, 1], [0.34, 0.5], [0.52, 0.25]] as const) b.modes({ t, f: [b.vary(112, 0.05), 205, 338], g: [1, 0.5, 0.2], d: 0.22, gain: g, spread: 0.02 }); } },
  /** A long way off, over the water, and it is not about you. */
  owl: { len: 3.2, takes: 2, loud: -38, prio: 1, room: 1, make(b, k) { const f = k ? 392 : 370; b.tone({ t: 0, a: 0.06, hold: 0.22, d: 0.3, f0: f * 0.97, f1: f, gain: 0.8 }); for (let i = 0; i < 6; i++) b.tone({ t: 1.05 + i * 0.125, a: 0.03, d: 0.13, f0: f * 0.95, f1: f * 0.93, gain: 0.35 + i * 0.05 }); b.tone({ t: 1.85, a: 0.05, hold: 0.3, d: 0.55, f0: f, f1: f * 0.94, glide: 1, gain: 0.8, vib: 0.012, vibRate: 7 }); b.noise({ a: 0.05, hold: 2, d: 0.6, type: 'bp', f0: f * 2, q: 3, gain: 0.03 }); } },
  /** The great wheel, one paddle's worth: the axle, the bucket, and what it was carrying. */
  wheelTurn: { len: 3.4, takes: 3, loud: -31, prio: 1, room: 0.5, make(b) { creak(b, 0, 1.5, 30, b.vary(92, 0.06), 0.16, 0.7); b.modes({ t: 1.3, f: [86, 171, 262], g: [1, 0.6, 0.25], d: 0.4, gain: 0.7, a: 0.004 }); pour(b, 1.35, 1.3, 0.5); drops(b, 1.5, 1.6, 22, 0.25, 300, 1000); } },
  /** A hall's lamp has caught, its sluice goes up, and eleven years of water find the way out. */
  sluice: { len: 5.4, takes: 1, loud: -20, prio: 7, room: 0.5, make(b) { creak(b, 0, 1, 26, 128, 0.35, 0.8); thud(b, 1.05, 58, 0.3, 1); b.noise({ t: 0.7, a: 0.7, hold: 1.4, d: 2.8, type: 'lp', f0: 420, f1: 900, f2: 260, gain: 1.1, flutter: 0.4, rate: 8 }).noise({ t: 0.8, a: 0.8, hold: 1, d: 2.6, type: 'bp', f0: 1500, f1: 1100, q: 0.6, gain: 0.3, flutter: 0.5, rate: 14 }); b.scatter(2.6, 2.4, 22, (t) => { const f = 110 + b.rng.next() * 210; b.tone({ t, a: 0.02, d: 0.07, f0: f, f1: f * 1.9, glide: 1.3, gain: 0.35 }); }); } },

  // ---------------------------------------------------------------- the Drowned
  hitWet: { len: 0.42, takes: 4, loud: -17, prio: 5, room: 0.12, make(b) { thud(b, 0, 88, 0.13, 1); slap(b, 0, 0.85); b.drive(1.3); drops(b, 0.05, 0.28, 7, 0.22, 450, 1200); } },
  /** The coat gives back what was in it, and there is hardly anything left to fall. */
  fallWet: { len: 1.7, takes: 4, loud: -19, prio: 5, room: 0.3, make(b) { b.throat({ a: 0.06, d: 0.6, f0: b.vary(112, 0.12), f1: 70, vowel: OH, vowel2: OO, buzz: 0.18, air: 0.8, rough: 0.35, roughRate: 21, gain: 0.8 }); thud(b, 0.3, 62, 0.2, 0.9); slap(b, 0.3, 0.6); pour(b, 0.28, 0.8, 0.6); drops(b, 0.4, 1.1, 24, 0.3, 280, 950); } },
  /** It notices, through water. */
  noticeWet: { len: 1, takes: 4, gap: 0.18, loud: -29, prio: 3, room: 0.45, make(b) { b.throat({ a: 0.22, d: 0.55, f0: b.vary(108, 0.15), f1: b.vary(132, 0.12), vowel: MM, vowel2: OH, buzz: 0.22, air: 0.7, rough: 0.7, roughRate: 15, gain: 1 }); b.scatter(0.1, 0.6, 7, (t) => { const f = b.vary(210, 0.35); b.tone({ t, a: 0.015, d: 0.05, f0: f, f1: f * 2, glide: 1.2, gain: 0.4 }); }); } },
  /** Up out of the river: it swells, breaks, runs off him, and then he breathes in. On his feet at 0.85. */
  riseWet: { len: 1.8, takes: 4, gap: 0.07, loud: -21, prio: 7, room: 0.35, make(b) { b.scatter(0, 0.3, 9, (t) => { const f = 120 + b.rng.next() * 180; b.tone({ t, a: 0.02, d: 0.06, f0: f, f1: f * 2, glide: 1.2, gain: 0.4 }); }); b.noise({ t: 0.12, a: 0.09, d: 0.4, type: 'lp', f0: 700, f1: 1500, f2: 500, gain: 1 }); pour(b, 0.26, 0.9, 0.8); drops(b, 0.4, 1.2, 20, 0.28, 320, 1100); b.throat({ t: 0.42, a: 0.36, d: 0.34, f0: 118, f1: 160, vowel: OO, vowel2: AH, buzz: 0.1, air: 1, rough: 0.35, roughRate: 19, gain: 0.8 }); } },
  /** Or through a floor: a knock from below, and the boards. */
  riseBoards: { len: 1.5, takes: 2, gap: 0.07, loud: -21, prio: 7, room: 0.35, make(b) { for (const [t, g] of [[0, 0.6], [0.17, 1]] as const) { thud(b, t, 74, 0.13, g); b.modes({ t, f: [168, 402, 690], g: [1, 0.5, 0.25], d: 0.09, gain: 0.7 * g }); } creak(b, 0.24, 0.45, 16, 205, 0.4, 0.6); drops(b, 0.5, 0.9, 12, 0.25, 350, 1100); b.throat({ t: 0.42, a: 0.33, d: 0.3, f0: 118, f1: 158, vowel: OO, vowel2: AH, buzz: 0.1, air: 1, gain: 0.7 }); } },
  /** A sleeve full of river, swung (lands at 0.16). */
  slapWet: { len: 0.45, takes: 4, loud: -24.5, prio: 3, room: 0.15, make(b) { b.noise({ a: 0.13, d: 0.22, type: 'bp', f0: 240, f1: 620, f2: 300, q: 1.3, gain: 1 }).noise({ t: 0.06, a: 0.08, d: 0.2, type: 'hp', f0: 2300, gain: 0.12, flutter: 0.7, rate: 30 }); b.throat({ a: 0.05, d: 0.2, f0: b.vary(116, 0.12), f1: 92, vowel: OH, vowel2: OO, buzz: 0.2, air: 0.7, gain: 0.45 }); } },
  /** Both arms open, and a breath that cannot get past the water (shut at 0.5). Not loud: low, and unlike the slap. */
  armsOpen: { len: 0.8, takes: 3, gap: 0.12, loud: -20, prio: 7, room: 0.25, make(b) { b.throat({ a: 0.4, hold: 0.06, d: 0.24, f0: b.vary(98, 0.08), f1: 176, vowel: OO, vowel2: AH, buzz: 0.5, air: 0.8, rough: 0.6, roughRate: 17, gain: 1 }); b.noise({ t: 0.1, a: 0.32, d: 0.2, type: 'bp', f0: 320, f1: 900, q: 1.2, gain: 0.7, flutter: 0.5, rate: 26 }); } },
  /** Shut. */
  holdOn: { len: 0.7, takes: 3, loud: -20, prio: 7, room: 0.15, make(b) { slap(b, 0, 0.7); thud(b, 0.01, 80, 0.12, 0.8); b.noise({ t: 0.05, a: 0.08, d: 0.45, type: 'bp', f0: 520, f1: 380, q: 1.4, gain: 0.6, flutter: 0.8, rate: 20 }); drops(b, 0.08, 0.45, 8, 0.22, 350, 900); } },
  letGo: { len: 0.6, takes: 2, loud: -27, prio: 4, room: 0.2, make(b) { b.noise({ a: 0.03, d: 0.22, type: 'bp', f0: 480, f1: 1300, q: 0.9, gain: 0.8, flutter: 0.4 }); drops(b, 0.05, 0.4, 8, 0.3, 400, 1200); b.throat({ t: 0.06, a: 0.06, d: 0.3, f0: 128, f1: 96, vowel: AH, vowel2: OO, buzz: 0.05, air: 1, gain: 0.4 }); } },

  // ---------------------------------------------------------------- the Eelwife
  noticeEel: { len: 1.1, takes: 3, gap: 0.2, loud: -27, prio: 4, room: 0.45, make(b) { for (let i = 0; i < 3; i++) b.throat({ t: i * 0.2, a: 0.03, d: 0.16, f0: b.vary(208 + i * 16, 0.04), f1: 186, vowel: i % 2 ? AH : EH, vowel2: OH, buzz: 0.4, air: 0.3, rough: 0.3, gain: 0.8 }); b.scatter(0.1, 0.8, 5, (t) => b.modes({ t, f: [b.vary(1450, 0.1), 2700], d: 0.05, gain: 0.12 })); } },
  fallEel: { len: 1.6, takes: 3, loud: -20, prio: 5, room: 0.35, make(b) { b.throat({ a: 0.07, d: 0.7, f0: b.vary(196), f1: 118, vowel: EH, vowel2: OO, buzz: 0.35, air: 0.55, gain: 0.8 }); thud(b, 0.38, 70, 0.18, 0.9); slap(b, 0.38, 0.5); drops(b, 0.45, 0.9, 16, 0.3, 280, 900); b.scatter(0.42, 0.5, 6, (t) => b.modes({ t, f: [b.vary(1380, 0.12), 2450], d: 0.07, gain: 0.14 })); } },
  /** Three times round her head, each quicker and nearer than the last. It leaves her hand at 0.65. */
  netWhirl: { len: 0.85, takes: 3, gap: 0.2, loud: -18, prio: 8, room: 0.3, make(b) { [[0, 0.24, 0.55], [0.23, 0.21, 0.8], [0.43, 0.2, 1.1]].forEach(([t, d, g]) => b.noise({ t: t!, a: d! * 0.55, d: d! * 0.75, type: 'bp', f0: 330, f1: 880 + g! * 260, f2: 420, q: 1.5, gain: g! }).noise({ t: t!, a: d! * 0.55, d: d! * 0.6, type: 'bp', f0: 1500, f1: 2300, q: 0.9, gain: g! * 0.2, flutter: 0.7, rate: 60 })); b.scatter(0.1, 0.55, 6, (t) => b.modes({ t, f: [b.vary(1350, 0.1), 2550], d: 0.04, gain: 0.13 })); } },
  /** In the air, opening. */
  netFly: { len: 0.55, takes: 3, loud: -23, prio: 6, room: 0.2, make(b) { b.noise({ a: 0.1, d: 0.32, type: 'bp', f0: 480, f1: 1250, f2: 600, q: 0.8, gain: 1, flutter: 0.75, rate: 70 }).noise({ a: 0.08, d: 0.3, type: 'lp', f0: 240, gain: 0.6 }); } },
  /** Down over somebody: wet cord everywhere, the floats last. */
  netOver: { len: 1, takes: 2, loud: -17, prio: 8, room: 0.2, make(b) { slap(b, 0, 1); thud(b, 0, 92, 0.1, 0.7); b.scatter(0.01, 0.2, 14, (t) => b.noise({ t, a: 0.001, d: 0.03, type: 'bp', f0: 700 + b.rng.next() * 1400, q: 1.4, gain: 0.5 })); b.scatter(0.05, 0.4, 7, (t) => b.modes({ t, f: [b.vary(1180, 0.12), 2160, 3050], g: [1, 0.5, 0.2], d: 0.09, gain: 0.24 })); creak(b, 0.3, 0.5, 14, 300, 0.3, 0.4); } },
  /** Down over nobody. */
  netMiss: { len: 0.8, takes: 2, loud: -24, prio: 5, room: 0.25, make(b) { slap(b, 0, 0.7); b.scatter(0.02, 0.45, 6, (t) => b.modes({ t, f: [b.vary(1180, 0.14), 2160], d: 0.07, gain: 0.2 })); drops(b, 0.05, 0.4, 6, 0.2, 400, 1100); } },
  /** One long pull, hand over hand. */
  netHaul: { len: 0.65, takes: 3, loud: -20, prio: 7, room: 0.2, make(b) { creak(b, 0, 0.32, 20, b.vary(265, 0.06), 0.5, 0.8); b.noise({ a: 0.12, d: 0.35, type: 'bp', f0: 520, f1: 1000, f2: 500, q: 1, gain: 0.8, flutter: 0.6, rate: 30 }); b.throat({ t: 0.02, a: 0.06, d: 0.2, f0: 190, f1: 158, vowel: EH, vowel2: OH, buzz: 0.4, air: 0.6, gain: 0.45 }); } },
  /** A strand gives. */
  netCut: { len: 0.45, takes: 3, loud: -19, prio: 7, room: 0.15, make(b) { b.noise({ a: 0.0008, d: 0.05, type: 'bp', f0: 1500, f1: 600, q: 0.8, gain: 1 }).tone({ a: 0.001, d: 0.12, f0: 330, f1: 120, glide: 0.3, gain: 0.6 }); b.scatter(0.01, 0.16, 7, (t) => b.noise({ t, a: 0.001, d: 0.02, type: 'bp', f0: 900 + b.rng.next() * 900, q: 1.3, gain: 0.5 })); } },
  netOff: { len: 0.7, takes: 2, loud: -21, prio: 7, room: 0.25, make(b) { b.noise({ a: 0.07, d: 0.34, type: 'bp', f0: 500, f1: 1500, f2: 800, q: 0.7, gain: 1, flutter: 0.55, rate: 44 }); b.scatter(0.12, 0.4, 5, (t) => b.modes({ t, f: [b.vary(1180, 0.12), 2160], d: 0.08, gain: 0.2 })); drops(b, 0.1, 0.4, 7, 0.2, 400, 1200); } },

  // ---------------------------------------------------------------- the Lockman
  hitOil: { len: 0.45, takes: 4, loud: -17, prio: 6, room: 0.15, make(b) { thud(b, 0, 68, 0.17, 1.1); b.noise({ a: 0.002, d: 0.08, type: 'bp', f0: 1000, f1: 460, q: 0.7, gain: 1 }); oilskin(b, 0.02, 0.2, 0.35); b.drive(1.4); } },
  /** He turns round: the coat, a chain he forgot he was wearing, and a voice from a long way down. */
  noticeLock: { len: 1.9, takes: 2, loud: -20, prio: 6, room: 0.5, make(b) { b.throat({ a: 0.3, hold: 0.35, d: 0.9, f0: 62, f1: 54, vowel: OO, vowel2: MM, buzz: 0.75, air: 0.4, rough: 0.3, roughRate: 13, gain: 1 }); oilskin(b, 0, 0.7, 0.4); b.links(0.2, 1, 9, 0.12, 0.42); } },
  fallLock: { len: 2.7, takes: 2, loud: -15, prio: 7, room: 0.45, make(b) { b.throat({ a: 0.1, d: 1, f0: 70, f1: 42, vowel: OH, vowel2: OO, buzz: 0.5, air: 0.6, gain: 1 }); for (const [t, g] of [[0.55, 1], [0.8, 0.45]] as const) { thud(b, t, 44, 0.42, 1.5 * g); slap(b, t, 0.9 * g); } b.modes({ t: 0.92, f: [196, 470, 820], g: [1, 0.5, 0.25], d: 0.18, gain: 0.6 }); iron(b, 1.02, 610, 0.5, 0.25); b.links(0.6, 0.9, 12, 0.16, 0.42); pour(b, 0.6, 1.4, 0.5); b.drive(1.3); } },
  /** A big boot, water in it. */
  footLock: { len: 0.65, takes: 3, loud: -23, prio: 4, room: 0.4, make(b) { thud(b, 0, 50, 0.2, 1.2); b.noise({ a: 0.004, d: 0.14, type: 'lp', f0: 620, f1: 240, gain: 0.8 }); oilskin(b, 0.12, 0.26, 0.2); drops(b, 0.06, 0.4, 6, 0.2, 260, 700); } },
  /** Two men's length of ash with an iron at the end of it, coming round (at 0.7). */
  hookSweep: { len: 1.15, takes: 3, gap: 0.1, loud: -16, prio: 8, room: 0.3, make(b) { oilskin(b, 0, 0.3, 0.5); b.throat({ t: 0.05, a: 0.3, d: 0.35, f0: 66, f1: 92, vowel: OO, vowel2: OH, buzz: 0.7, air: 0.4, gain: 0.7 }); b.noise({ t: 0.2, a: 0.46, d: 0.4, type: 'lp', f0: 180, f1: 760, f2: 240, q: 1.3, gain: 1.4 }).noise({ t: 0.36, a: 0.32, d: 0.3, type: 'bp', f0: 900, f1: 1500, f2: 700, q: 1.6, gain: 0.4 }); } },
  /** Drawn back along the boards, iron dragging; then it comes (at 0.8). */
  hookDraw: { len: 1.05, takes: 2, gap: 0.1, loud: -16, prio: 8, room: 0.3, make(b) { creak(b, 0, 0.5, 24, 170, 0.45, 0.7); b.noise({ t: 0.05, a: 0.4, d: 0.1, type: 'bp', f0: 640, f1: 1150, q: 2.6, gain: 0.7, flutter: 0.4, rate: 40 }); b.tone({ a: 0.55, hold: 0.05, d: 0.1, f0: 98, f1: 196, glide: 1.6, shape: 'tri', gain: 0.4 }); b.noise({ t: 0.56, a: 0.2, d: 0.2, type: 'bp', f0: 420, f1: 1500, q: 1, gain: 1.1 }); } },
  /** It has gone in somewhere. */
  hookBite: { len: 0.8, takes: 2, loud: -16, prio: 8, room: 0.25, make(b) { iron(b, 0, 420, 0.3, 0.5); thud(b, 0, 70, 0.16, 1.1); b.noise({ a: 0.001, d: 0.06, type: 'bp', f0: 1600, f1: 700, q: 0.8, gain: 0.8 }); b.links(0.05, 0.45, 12, 0.22, 0.5); b.drive(1.3); } },
  hookDown: { len: 0.9, takes: 2, loud: -16, prio: 7, room: 0.3, make(b) { thud(b, 0, 54, 0.32, 1.3); slap(b, 0, 0.9); b.modes({ f: [182, 430, 760], g: [1, 0.5, 0.2], d: 0.14, gain: 0.6 }); iron(b, 0.02, 520, 0.25, 0.2); drops(b, 0.1, 0.6, 10, 0.25, 300, 900); b.drive(1.4); } },

  // ---------------------------------------------------------------- Hester
  hitHester: { len: 0.45, takes: 4, loud: -17, prio: 6, room: 0.15, make(b) { thud(b, 0, 72, 0.16, 1.1); b.noise({ a: 0.002, d: 0.11, type: 'bp', f0: 900, f1: 400, q: 0.7, gain: 1 }); slap(b, 0.005, 0.4); b.drive(1.4); } },
  footHester: { len: 0.5, takes: 3, loud: -25, prio: 4, room: 0.35, make(b) { thud(b, 0, 64, 0.13, 0.9); b.noise({ a: 0.006, d: 0.15, type: 'bp', f0: 620, f1: 1050, f2: 520, q: 0.7, gain: 0.8 }); drops(b, 0.08, 0.35, 5, 0.25, 280, 750); } },
  /** The key: a yard of iron that remembers being a bar. Swung low (at 0.75). */
  keySwing: { len: 1.2, takes: 2, gap: 0.2, loud: -15, prio: 8, room: 0.35, make(b) { b.throat({ a: 0.5, d: 0.28, f0: 156, f1: 214, vowel: OO, vowel2: AH, buzz: 0.4, air: 0.7, gain: 0.6 }); b.noise({ t: 0.18, a: 0.55, d: 0.42, type: 'lp', f0: 200, f1: 880, f2: 260, q: 1.2, gain: 1.4 }).noise({ t: 0.3, a: 0.42, d: 0.34, type: 'bp', f0: 1200, f1: 1900, f2: 900, q: 1.2, gain: 0.35 }); b.tone({ t: 0.25, a: 0.45, d: 0.4, f0: 294, f1: 311, gain: 0.1 }); } },
  /** Straight ahead, and the river gathers itself behind it (at 0.7). */
  keyThrust: { len: 1, takes: 2, gap: 0.2, loud: -15, prio: 8, room: 0.35, make(b) { b.noise({ a: 0.62, hold: 0.06, d: 0.18, type: 'bp', f0: 260, f1: 760, f2: 1500, q: 1, gain: 1.3 }); b.throat({ a: 0.6, d: 0.2, f0: 165, f1: 262, vowel: OO, vowel2: EH, buzz: 0.4, air: 0.7, gain: 0.6 }); } },
  /** Lifted in both hands. The ring of it climbs, and stops where it goes through the floor (at 1.2). */
  keyLift: { len: 1.3, takes: 1, gap: 1, loud: -15, prio: 9, room: 0.35, make(b) { iron(b, 0.02, 294, 1.2, 0.7); iron(b, 0.05, 440, 0.9, 0.4); b.reverse(); b.throat({ a: 0.9, hold: 0.2, d: 0.08, f0: 147, f1: 262, vowel: OO, vowel2: AH, buzz: 0.45, air: 0.7, gain: 0.8 }).noise({ a: 1, hold: 0.1, d: 0.08, type: 'lp', f0: 220, f1: 700, f2: 1000, gain: 0.9 }); } },
  /** Through the floor. The first ring of water starts here. */
  keyDown: { len: 2, takes: 1, gap: 0.4, loud: -13, prio: 8, room: 0.5, make(b) { b.tone({ a: 0.001, d: 0.7, f0: 104, f1: 36, glide: 0.3, gain: 1.5 }); iron(b, 0, 147, 1.1, 0.7); b.noise({ a: 0.002, d: 0.24, type: 'lp', f0: 2200, f1: 480, gain: 1.1 }); pour(b, 0.05, 1.4, 0.8); b.drive(1.7); } },
  /** The river, let in at the far side: a long swell that has weight before it has edges. The first of it arrives at 1.35. */
  waveCome: { len: 3.4, takes: 1, gap: 2.4, loud: -15, prio: 9, room: 0.4, make(b) { b.noise({ a: 1.25, hold: 1.1, d: 0.9, type: 'lp', f0: 180, f1: 760, f2: 420, q: 0.8, gain: 1.3, flutter: 0.3, rate: 5 }).noise({ t: 0.4, a: 1, hold: 1, d: 0.8, type: 'bp', f0: 700, f1: 1700, f2: 1000, q: 0.6, gain: 0.35, flutter: 0.5, rate: 13 }).tone({ a: 1.1, hold: 0.3, d: 1.4, f0: 49, f1: 73, glide: 1.4, shape: 'tri', gain: 0.5 }); } },
  /** One row of it going by. */
  waveRow: { len: 1.3, takes: 4, gap: 0.05, loud: -17, prio: 7, room: 0.4, make(b) { thud(b, 0, 70, 0.17, 0.7); b.noise({ a: 0.03, d: 0.4, type: 'lp', f0: 800, f1: 1100, f2: 300, gain: 1.1 }); pour(b, 0.04, 0.8, 0.6); drops(b, 0.15, 0.9, 12, 0.22, 280, 900); } },
  /** A paddle coming down out of the dark: the axle first, then all of it (at 1.0). */
  paddleCome: { len: 1.15, takes: 3, gap: 0.3, loud: -16, prio: 9, room: 0.35, make(b) { creak(b, 0, 0.85, 26, b.vary(108, 0.04), 0.7, 0.9); b.noise({ t: 0.25, a: 0.7, d: 0.16, type: 'bp', f0: 170, f1: 480, f2: 900, q: 1.1, gain: 1.2 }); b.tone({ a: 0.85, hold: 0.1, d: 0.08, f0: 73, f1: 147, glide: 1.6, shape: 'tri', gain: 0.45 }); } },
  paddleDown: { len: 1.6, takes: 3, gap: 0.05, loud: -14, prio: 8, room: 0.45, make(b) { b.tone({ a: 0.001, d: 0.45, f0: 118, f1: 41, glide: 0.25, gain: 1.4 }); b.modes({ f: [132, 306, 545, 870], g: [1, 0.6, 0.35, 0.15], d: 0.22, gain: 0.8 }); slap(b, 0, 1); pour(b, 0.06, 1, 0.8); b.drive(1.5); } },
  /** The lever, and the wheel hears it: down (at 1.2), a pawl, and then it is moving. */
  lever: { len: 4.6, takes: 1, loud: -15, prio: 9, room: 0.6, make(b) { creak(b, 0.35, 0.75, 22, 150, 0.5, 0.8); iron(b, 1.2, 164, 0.9, 0.9); thud(b, 1.2, 46, 0.45, 1.3); for (let i = 0; i < 5; i++) b.modes({ t: 1.55 + i * (0.42 - i * 0.045), f: [540, 1210, 2050], g: [1, 0.5, 0.2], d: 0.07, gain: 0.4 }); creak(b, 1.7, 2.3, 50, 82, 0.5, 0.8); b.noise({ t: 1.8, a: 1.2, d: 1.6, type: 'lp', f0: 260, f1: 700, f2: 300, gain: 1, flutter: 0.4, rate: 6 }); } },
  /** She calls him. One syllable, across eleven years of water. */
  callWat: { len: 2.6, takes: 2, gap: 1, loud: -17, prio: 9, room: 0.8, make(b, k) { const f = k ? 294 : 330; b.throat({ a: 0.14, hold: 0.45, d: 0.9, f0: f, f1: f * 0.78, vowel: OH, vowel2: AH, buzz: 0.75, air: 0.3, gain: 0.9 }); b.throat({ t: 0.05, a: 0.2, hold: 0.4, d: 0.8, f0: f * 1.004, f1: f * 0.785, vowel: OO, vowel2: AH, buzz: 0.4, air: 0.6, gain: 0.4 }); } },
  /** Without the key: she runs at you through her own water (there at 0.7). */
  hesterRun: { len: 1.05, takes: 2, gap: 0.2, loud: -16, prio: 8, room: 0.3, make(b) { b.throat({ a: 0.36, d: 0.34, f0: 190, f1: 282, vowel: OH, vowel2: AH, buzz: 0.4, air: 0.9, gain: 0.9 }); for (let i = 0; i < 3; i++) { const t = 0.34 + i * 0.13; thud(b, t, 78, 0.08, 0.5); b.noise({ t, a: 0.01, d: 0.16, type: 'bp', f0: 700, f1: 1400, q: 0.7, gain: 0.5 + i * 0.2 }); } } },
  /** Bare hands: a breath in, and the first of the two (at 0.5). */
  hesterReach: { len: 0.75, takes: 3, gap: 0.3, loud: -17, prio: 8, room: 0.25, make(b) { b.throat({ a: 0.38, d: 0.18, f0: b.vary(178), f1: 248, vowel: EH, vowel2: AH, buzz: 0.25, air: 1, gain: 1 }); b.noise({ t: 0.2, a: 0.26, d: 0.2, type: 'bp', f0: 360, f1: 980, q: 1.2, gain: 0.8 }); } },
  hesterHand: { len: 0.6, takes: 3, gap: 0.05, loud: -18, prio: 6, room: 0.2, make(b) { slap(b, 0, 1); thud(b, 0, 78, 0.14, 0.9); drops(b, 0.05, 0.4, 8, 0.25, 350, 1000); b.drive(1.2); } },
  /** She lets go, and there is nowhere for the water to be any more. */
  riverGone: { len: 6, takes: 1, loud: -18, prio: 9, room: 0.5, make(b) { iron(b, 0.05, 196, 1.4, 0.5); iron(b, 0.32, 185, 0.7, 0.25); b.noise({ t: 0.3, a: 0.7, hold: 1.2, d: 3.6, type: 'lp', f0: 800, f1: 500, f2: 150, gain: 1.1, flutter: 0.45, rate: 7 }); b.scatter(1.6, 3.6, 40, (t, p) => { const f = 100 + b.rng.next() * 260; b.tone({ t, a: 0.02, d: 0.07, f0: f, f1: f * 1.9, glide: 1.3, gain: 0.35 * (1 - p * 0.6) }); }); } },
} satisfies Record<string, SoundSpec>;
