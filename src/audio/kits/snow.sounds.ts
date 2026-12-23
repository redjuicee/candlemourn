/** What the Round sounds like, and its dead (docs/PLACES-5.md): baked only for a night that is spent there. Snow takes the top off everything and gives nothing back, so whatever is near is very near, and whatever is far is a dog. */
import { midi, type Bench } from '../dsp.ts';
import type { SoundSpec } from '../sounds.ts';

const AH = [640, 1090, 2400], OH = [430, 780, 2350], OO = [320, 680, 2250], EH = [520, 1650, 2450], MM = [260, 900, 2100];
const thud = (b: Bench, t: number, f: number, d: number, gain: number) => b.tone({ t, f0: b.vary(f * 2.1), f1: b.vary(f), glide: 0.18, a: 0.001, d, gain });
/** Snow under a boot: grains that give way one after another, faster as the weight comes on. It creaks when it is cold enough, and it is. */
const crunch = (b: Bench, t: number, d: number, n: number, gain: number) => b.scatter(t, d, n, (at, p) => { const f = 620 + b.rng.next() * 900 + p * 260; b.noise({ t: at, a: 0.001, d: 0.012 + b.rng.next() * 0.018, type: 'bp', f0: f, f1: f * 0.82, q: 1.6, gain: gain * (0.35 + b.rng.next() * 0.65) }); }, 0.85);
const squeak = (b: Bench, t: number, d: number, f: number, gain: number) => b.scatter(t, d, 13, (at, p) => b.modes({ t: at, f: [f * (1 + p * 0.3), f * 2.2 * (1 + p * 0.3)], g: [1, 0.35], d: 0.018, gain: gain * (0.4 + b.rng.next() * 0.6), spread: 0.02 }), 1);
/** Loose snow thrown or falling: it lands like flour. */
const powder = (b: Bench, t: number, d: number, gain: number) => b.noise({ t, a: d * 0.18, d, type: 'bp', f0: 1150, f1: 640, f2: 380, q: 0.6, gain, flutter: 0.45, rate: 24 });
const wool = (b: Bench, t: number, d: number, gain: number) => b.noise({ t, a: d * 0.35, d, type: 'bp', f0: 480, f1: 820, f2: 430, q: 0.7, gain, flutter: 0.6, rate: 22 });
const iron = (b: Bench, t: number, f: number, d: number, gain: number) => b.modes({ t, f: [f, f * 2.32, f * 3.17, f * 4.78], g: [1, 0.7, 0.45, 0.2], d: [d, d * 0.75, d * 0.55, d * 0.35], gain, spread: 0.025 });
const wood = (b: Bench, t: number, f: number, d: number, gain: number) => b.modes({ t, f: [f, f * 2.2, f * 3.7], g: [1, 0.45, 0.16], d, gain, spread: 0.03 });
const creak = (b: Bench, t: number, dur: number, n: number, f: number, up: number, gain: number) => b.scatter(t, dur, n, (at, p) => b.modes({ t: at, f: [f * (1 + p * up), f * 2.6 * (1 + p * up), f * 4.3], g: [1, 0.45, 0.16], d: 0.045, gain: gain * (0.4 + b.rng.next() * 0.6), spread: 0.015 }), 0.9);
const flame = (b: Bench, t: number, d: number, gain: number) => b.noise({ t, a: 0.03, d, type: 'lp', f0: 260, f1: 1100, f2: 300, q: 0.8, gain, flutter: 0.5, rate: 20 }).crackle(t + 0.03, d * 0.8, 9, gain * 0.5);
/** Stiff paper, moved. */
const paper = (b: Bench, t: number, d: number, gain: number) => b.noise({ t, a: d * 0.4, d: d * 0.7, type: 'bp', f0: 1100, f1: 2300, f2: 1300, q: 0.8, gain, flutter: 0.6, rate: 38 });
const pencil = (b: Bench, t: number, d: number, gain: number, up = 1.15) => b.noise({ t, a: d * 0.2, hold: d * 0.45, d: d * 0.4, type: 'bp', f0: 1250, f1: 1250 * up, q: 1.8, gain, flutter: 0.85, rate: 48 });
/** One goose, who means it. */
const honk = (b: Bench, t: number, f: number, d: number, gain: number) => b.throat({ t, a: 0.014, hold: d * 0.3, d, f0: f, f1: f * 0.88, vowel: EH, vowel2: AH, buzz: 0.95, air: 0.2, rough: 0.35, roughRate: 52, gain });
const lumps = (b: Bench, t: number, dur: number, n: number, gain: number) => b.scatter(t, dur, n, (at) => b.modes({ t: at, f: [b.vary(520, 0.35), b.vary(1240, 0.3)], g: [1, 0.4], d: 0.03 + b.rng.next() * 0.03, gain: gain * (0.3 + b.rng.next() * 0.7) }), 1.3);

export const SNOW_SOUNDS = {
  // ---------------------------------------------------------------- underfoot
  /** Knee deep: it gives, and creaks, and gives again. */
  footSnow: { len: 0.46, takes: 6, loud: -25, prio: 2, room: 0.04, make(b) { b.noise({ a: 0.05, d: 0.16, type: 'lp', f0: 520, f1: 230, gain: 0.9 }); crunch(b, 0, 0.2, 26, 0.9); squeak(b, 0.06, 0.15, b.vary(410, 0.14), 0.32); powder(b, 0.2, 0.18, 0.28); } },
  /** Where somebody has been already: short, and hard, and hardly a creak. */
  footTrodden: { len: 0.24, takes: 6, loud: -28, prio: 2, room: 0.06, make(b) { thud(b, 0, 92, 0.05, 0.6); crunch(b, 0, 0.07, 11, 0.9); } },
  /** Everybody else's. */
  stepSnow: { len: 0.32, takes: 6, gap: 0.03, loud: -34, prio: 1, room: 0.05, make(b) { crunch(b, 0, 0.14, 15, 0.8); b.noise({ a: 0.03, d: 0.1, type: 'lp', f0: 480, f1: 240, gain: 0.6 }); } },
  footIce: { len: 0.4, takes: 5, loud: -27, prio: 2, room: 0.2, make(b) { b.modes({ f: [b.vary(540, 0.1), 1130, 1870], g: [1, 0.4, 0.2], d: 0.07, gain: 0.6 }); b.noise({ t: 0.02, a: 0.05, d: 0.16, type: 'bp', f0: 1500, f1: 1050, q: 1.2, gain: 0.45, flutter: 0.6, rate: 40 }); thud(b, 0, 118, 0.05, 0.5); } },
  // ---------------------------------------------------------------- the lane by itself
  /** The wind over a chimney pot: one low note that is not sure of itself. */
  chimney: { len: 4.2, takes: 3, loud: -37, prio: 0, room: 0.4, make(b, k) { const f = [131, 147, 117][k]!; b.noise({ a: 1.3, hold: 0.5, d: 2.2, type: 'bp', f0: f, f1: f * 1.09, f2: f * 0.97, q: 14, gain: 1, flutter: 0.4, rate: 2 }).noise({ a: 1.5, hold: 0.3, d: 2, type: 'bp', f0: f * 2.01, f1: f * 2.2, f2: f * 1.95, q: 12, gain: 0.3, flutter: 0.5, rate: 2 }); } },
  /** A dog, two farms off. He has heard something. It was himself. */
  dogFar: { len: 2.6, takes: 4, loud: -39, prio: 1, room: 0.9, make(b, k) { const n = 2 + (k % 3); for (let i = 0; i < n; i++) b.throat({ t: i * b.vary(0.42, 0.12) + (i > 1 ? 0.25 : 0), a: 0.012, d: 0.13, f0: b.vary(265, 0.05), f1: 176, vowel: OH, vowel2: AH, buzz: 0.7, air: 0.5, gain: 1 / (1 + i * 0.2) }); b.filter('lp', 900); } },
  /** A clock, through a wall. It is somebody else's evening. */
  clockFar: { len: 4.4, takes: 2, loud: -41, prio: 0, room: 0.2, make(b, k) { for (let i = 0; i < 4; i++) wood(b, i, i % 2 ? 470 : 560, 0.035, 0.5); if (k) for (const [t, g] of [[0.5, 1], [1.7, 0.9]] as const) b.modes({ t, f: [523, 1046, 1410], g: [1, 0.4, 0.2], d: [1.9, 1, 0.5], gain: 0.6 * g, a: 0.004 }); b.filter('lp', 1000); } },
  /** Two frozen shirts, shoulder to shoulder. */
  washKnock: { len: 1.4, takes: 4, loud: -35, prio: 0, room: 0.12, make(b) { let t = 0; for (let i = 0; i < 4; i++) { wood(b, t, b.vary(230, 0.14), 0.06, 0.8 / (1 + i * 0.5)); b.noise({ t, a: 0.002, d: 0.05, type: 'bp', f0: 900, f1: 600, q: 0.8, gain: 0.4 / (1 + i) }); t += b.vary(0.21, 0.3); } creak(b, 0.1, 0.9, 10, 330, 0.15, 0.2); } },
  /** The pond: a crack that runs right across and sings as it goes. Nobody is on it. */
  iceSing: { len: 3.4, takes: 3, loud: -34, prio: 1, room: 0.6, make(b, k) { const f = [690, 820, 590][k]!; b.tone({ a: 0.004, d: 1.1, f0: f, f1: f * 0.3, glide: 0.5, gain: 0.55 }).tone({ t: 0.03, a: 0.004, d: 0.8, f0: f * 1.52, f1: f * 0.42, glide: 0.45, gain: 0.25 }); b.tone({ t: 0.36, a: 0.05, d: 2.2, f0: f * 0.33, f1: f * 0.25, glide: 1.1, gain: 0.3 }); b.noise({ a: 0.0008, d: 0.05, type: 'bp', f0: 1500, q: 0.8, gain: 0.5 }); if (k) b.tone({ t: 0.9, a: 0.004, d: 0.7, f0: f * 0.8, f1: f * 0.28, glide: 0.5, gain: 0.22 }); } },
  /** Geese, high up and going somewhere. These ones have been told. */
  geeseFar: { len: 4, takes: 3, loud: -40, prio: 1, room: 0.9, make(b) { b.scatter(0, 3.2, 13, (t, p) => honk(b, t, b.vary(390, 0.16), 0.13, 0.5 + 0.5 * Math.sin(p * 3.14)), 1); b.filter('lp', 1300); } },
  /** A roof lets go of some. */
  snowSlip: { len: 1.8, takes: 3, loud: -36, prio: 0, room: 0.1, make(b) { b.noise({ a: 0.5, d: 0.35, type: 'bp', f0: 420, f1: 820, q: 0.8, gain: 0.7, flutter: 0.6, rate: 18 }); thud(b, 0.72, 74, 0.16, 0.9); powder(b, 0.72, 0.5, 1); } },

  // ---------------------------------------------------------------- the Neighbours
  hitWool: { len: 0.36, takes: 4, loud: -18.5, prio: 5, room: 0.05, make(b) { thud(b, 0, 82, 0.13, 1.1); wool(b, 0, 0.12, 0.9); powder(b, 0.02, 0.14, 0.4); b.drive(1.25); } },
  /** Oh! It is only you. */
  noticeNeighbour: { len: 1, takes: 4, gap: 0.2, loud: -27, prio: 4, room: 0.15, make(b, k) { const f = [148, 214, 172, 236][k]!; b.throat({ a: 0.05, hold: 0.06, d: 0.3, f0: f, f1: f * 1.28, vowel: OH, vowel2: OO, buzz: 0.4, air: 0.6, gain: 1 }); b.throat({ t: 0.42, a: 0.04, d: 0.3, f0: f * 1.1, f1: f * 0.92, vowel: MM, vowel2: AH, buzz: 0.4, air: 0.5, gain: 0.6 }); } },
  /** Three of them step off on the same foot, and swing round together (at 0.8). */
  sweepThree: { len: 1.2, takes: 3, gap: 0.14, loud: -15, prio: 8, room: 0.12, make(b) { for (const t of [0, 0.27, 0.54]) { crunch(b, t, 0.12, 14, 0.7); thud(b, t, 66, 0.1, 0.8); } b.throat({ t: 0.12, a: 0.5, d: 0.2, f0: 131, f1: 165, vowel: OO, vowel2: AH, buzz: 0.5, air: 0.5, gain: 0.6 }).throat({ t: 0.16, a: 0.46, d: 0.2, f0: 196, f1: 247, vowel: OO, vowel2: AH, buzz: 0.4, air: 0.6, gain: 0.4 }); b.noise({ t: 0.35, a: 0.42, d: 0.26, type: 'lp', f0: 200, f1: 760, f2: 260, q: 1.1, gain: 1.4 }); } },
  sweepLands: { len: 0.6, takes: 3, gap: 0.05, loud: -17, prio: 7, room: 0.08, make(b) { thud(b, 0, 60, 0.2, 1.3); wool(b, 0, 0.2, 0.8); powder(b, 0.02, 0.35, 1); b.drive(1.3); } },
  /** An arm through hers, and patted. */
  armTaken: { len: 0.7, takes: 2, gap: 0.3, loud: -20, prio: 7, room: 0.08, make(b) { wool(b, 0, 0.3, 1); for (const t of [0.24, 0.37]) thud(b, t, 126, 0.05, 0.6); b.throat({ t: 0.1, a: 0.08, d: 0.34, f0: 188, f1: 158, vowel: MM, buzz: 0.5, air: 0.4, gain: 0.5 }); } },
  /** They have lost each other. One of them calls, and it is a question. */
  whereAre: { len: 1.5, takes: 3, gap: 0.4, loud: -22, prio: 7, room: 0.4, make(b, k) { const f = [165, 220, 196][k]!; wool(b, 0, 0.22, 0.6); b.throat({ t: 0.14, a: 0.06, hold: 0.1, d: 0.24, f0: f, f1: f, vowel: AH, vowel2: EH, buzz: 0.55, air: 0.4, gain: 0.8 }); b.throat({ t: 0.52, a: 0.06, hold: 0.22, d: 0.5, f0: f * 1.12, f1: f * 1.42, vowel: EH, vowel2: OO, buzz: 0.5, air: 0.5, gain: 0.9 }); } },
  /** Down into it, softly, as one sits down in snow. Somewhere a door is shut for the night. */
  fallNeighbour: { len: 1.5, takes: 4, loud: -20, prio: 5, room: 0.15, make(b) { b.throat({ a: 0.06, d: 0.55, f0: b.vary(150, 0.2), f1: 92, vowel: AH, vowel2: OO, buzz: 0.18, air: 0.8, gain: 0.8 }); wool(b, 0.18, 0.3, 0.7); thud(b, 0.36, 62, 0.18, 0.9); powder(b, 0.36, 0.5, 0.9); crunch(b, 0.36, 0.2, 16, 0.5); wood(b, 0.98, 150, 0.08, 0.22); } },

  // ---------------------------------------------------------------- the Lamplighter
  /** Long steps, and the foot of the pole between them. */
  footPole: { len: 0.44, takes: 4, loud: -29, prio: 3, room: 0.08, make(b) { crunch(b, 0, 0.13, 14, 0.8); wood(b, 0.17, b.vary(310, 0.06), 0.05, 0.5); iron(b, 0.17, 1150, 0.05, 0.08); } },
  noticeLamplighter: { len: 1.2, takes: 2, gap: 0.3, loud: -26, prio: 5, room: 0.2, make(b) { b.throat({ a: 0.05, hold: 0.1, d: 0.26, f0: 142, f1: 154, vowel: EH, vowel2: MM, buzz: 0.6, air: 0.35, gain: 0.8 }); b.throat({ t: 0.36, a: 0.04, d: 0.34, f0: 158, f1: 120, vowel: EH, vowel2: OO, buzz: 0.55, air: 0.35, gain: 0.8 }); wood(b, 0.72, 290, 0.06, 0.5); } },
  /** The hook comes down with a light on it, and he lets it off as if it were asleep (at 1.0). */
  lightComes: { len: 1.1, takes: 3, gap: 0.12, loud: -18, prio: 7, room: 0.15, make(b) { creak(b, 0, 0.7, 13, 260, 0.35, 0.4); iron(b, 0.05, 980, 0.12, 0.2); b.noise({ t: 0.1, a: 0.8, d: 0.14, type: 'bp', f0: 380, f1: 1350, q: 1.2, gain: 0.8, flutter: 0.6, rate: 17 }).tone({ t: 0.1, a: 0.8, d: 0.12, f0: 294, f1: 440, glide: 1.3, shape: 'tri', gain: 0.22 }); } },
  /** It is down, and burns, and the snow round it says so. */
  lightDown: { len: 1.5, takes: 3, gap: 0.05, loud: -19, prio: 6, room: 0.12, make(b) { iron(b, 0, 760, 0.12, 0.3); thud(b, 0, 96, 0.08, 0.5); flame(b, 0, 0.6, 1); b.noise({ t: 0.05, a: 0.1, d: 1.2, type: 'hp', f0: 2600, f1: 1700, gain: 0.16, flutter: 0.6, rate: 22 }); } },
  /** The pole, end on (at 0.6). */
  polePoke: { len: 0.85, takes: 2, gap: 0.1, loud: -15.5, prio: 8, room: 0.12, make(b) { creak(b, 0, 0.3, 9, 300, 0.3, 0.4); b.throat({ t: 0.12, a: 0.4, d: 0.14, f0: 118, f1: 158, vowel: OO, vowel2: EH, buzz: 0.5, air: 0.7, gain: 0.6 }); b.noise({ t: 0.28, a: 0.3, d: 0.16, type: 'bp', f0: 460, f1: 1700, q: 1.6, gain: 1 }); } },
  poled: { len: 0.5, takes: 3, gap: 0.04, loud: -18, prio: 6, room: 0.1, make(b) { wood(b, 0, 250, 0.09, 1); thud(b, 0, 84, 0.11, 0.9); powder(b, 0.02, 0.2, 0.5); } },
  /** He goes over slowly, being so long. The pole falls after him, and then the hook of flame goes out in the snow. */
  fallLamplighter: { len: 2.2, takes: 2, loud: -18, prio: 6, room: 0.2, make(b) { b.throat({ a: 0.08, d: 0.7, f0: 128, f1: 78, vowel: OH, vowel2: MM, buzz: 0.4, air: 0.7, gain: 0.8 }); thud(b, 0.55, 58, 0.24, 1.1); powder(b, 0.55, 0.45, 0.9); wood(b, 0.86, 246, 0.14, 0.7); wood(b, 1.02, 252, 0.09, 0.4); b.noise({ t: 1.08, a: 0.004, d: 0.9, type: 'bp', f0: 1900, f1: 900, q: 0.6, gain: 0.4, flutter: 0.4, rate: 26 }); } },

  // ---------------------------------------------------------------- the Coalman
  /** A blow on a sack with a man under it. */
  hitSack: { len: 0.5, takes: 4, loud: -17, prio: 6, room: 0.08, make(b) { thud(b, 0, 58, 0.18, 1.3); b.noise({ a: 0.002, d: 0.11, type: 'lp', f0: 900, f1: 300, gain: 0.9 }); lumps(b, 0.01, 0.2, 9, 0.5); b.drive(1.35); } },
  footCoalman: { len: 0.55, takes: 4, loud: -23, prio: 4, room: 0.08, make(b) { thud(b, 0, 48, 0.18, 1.2); crunch(b, 0, 0.2, 26, 0.8); lumps(b, 0.05, 0.16, 4, 0.18); } },
  noticeCoalman: { len: 1.5, takes: 2, gap: 0.4, loud: -21, prio: 6, room: 0.2, make(b) { b.throat({ a: 0.12, hold: 0.25, d: 0.5, f0: 82, f1: 98, vowel: OH, vowel2: AH, buzz: 0.75, air: 0.35, rough: 0.35, roughRate: 21, gain: 1 }); lumps(b, 0.55, 0.4, 14, 0.5); thud(b, 0.6, 62, 0.14, 0.6); } },
  /** Up off his back and over his shoulder, and all of it with it (at 1.1). */
  sackUp: { len: 1.18, takes: 2, gap: 0.12, loud: -15, prio: 9, room: 0.12, make(b) { lumps(b, 0, 0.9, 26, 0.5); b.throat({ t: 0.08, a: 0.85, d: 0.2, f0: 72, f1: 124, vowel: OO, vowel2: AH, buzz: 0.7, air: 0.6, rough: 0.3, gain: 0.9 }); b.noise({ t: 0.3, a: 0.72, d: 0.12, type: 'bp', f0: 220, f1: 860, q: 1.3, gain: 1.1 }); } },
  sackDown: { len: 1.7, takes: 3, gap: 0.12, loud: -12.5, prio: 8, room: 0.2, make(b) { b.tone({ a: 0.001, d: 0.5, f0: 104, f1: 36, glide: 0.3, gain: 1.5 }).noise({ a: 0.001, d: 0.2, type: 'lp', f0: 1700, f1: 420, f2: 150, gain: 1.3 }); powder(b, 0.01, 0.8, 1.1); lumps(b, 0.03, 0.9, 40, 0.7); b.drive(1.6); } },
  /** Coals, rolling out of it and lying where they melt. */
  coalsOut: { len: 1.8, takes: 2, gap: 0.3, loud: -22, prio: 6, room: 0.1, make(b) { lumps(b, 0, 0.8, 24, 0.8); b.noise({ t: 0.15, a: 0.2, d: 1.4, type: 'hp', f0: 2400, f1: 1500, gain: 0.2, flutter: 0.7, rate: 20 }).crackle(0.2, 1.3, 18, 0.35); } },
  /** An empty sack, and two hands beaten together. It is cold work, once it stops. */
  handsBeat: { len: 2.3, takes: 1, gap: 1, loud: -20, prio: 7, room: 0.12, make(b) { wool(b, 0, 0.4, 0.7); for (let i = 0; i < 7; i++) { const t = 0.42 + i * 0.23; b.noise({ t, a: 0.001, d: 0.05, type: 'lp', f0: 1150, f1: 500, gain: 0.9 }); thud(b, t, 140, 0.04, 0.5); } b.throat({ t: 1.3, a: 0.1, d: 0.6, f0: 90, f1: 80, vowel: OO, buzz: 0.1, air: 1, gain: 0.6 }); } },
  fallCoalman: { len: 2.6, takes: 2, loud: -15, prio: 7, room: 0.2, make(b) { b.throat({ a: 0.1, d: 0.9, f0: 84, f1: 50, vowel: OH, vowel2: OO, buzz: 0.55, air: 0.5, gain: 1 }); thud(b, 0.55, 42, 0.4, 1.5); powder(b, 0.55, 0.8, 1.1); lumps(b, 0.6, 1.1, 34, 0.6); wood(b, 1.6, 170, 0.1, 0.25); b.drive(1.25); } },

  // ---------------------------------------------------------------- the geese
  hitGoose: { len: 0.4, takes: 3, loud: -20, prio: 5, room: 0.08, make(b) { thud(b, 0, 118, 0.09, 0.9); b.noise({ a: 0.002, d: 0.12, type: 'bp', f0: 980, f1: 560, q: 0.6, gain: 0.8 }); honk(b, 0.03, b.vary(430, 0.08), 0.09, 0.5); } },
  stepGoose: { len: 0.16, takes: 5, gap: 0.04, loud: -36, prio: 1, room: 0.05, make(b) { for (const t of [0, 0.045]) { b.noise({ t, a: 0.002, d: 0.03, type: 'bp', f0: b.vary(820, 0.15), q: 1.1, gain: 0.8 }); } } },
  noticeGoose: { len: 0.8, takes: 4, gap: 0.12, loud: -24, prio: 5, room: 0.2, make(b, k) { const f = b.vary(400, 0.08); honk(b, 0, f, 0.15, 1); if (k & 1) honk(b, 0.24, f * 1.16, 0.18, 0.8); } },
  /** Necks out, and the hiss of all of them (they go at 0.7). */
  geeseHiss: { len: 0.95, takes: 3, gap: 0.14, loud: -15.5, prio: 8, room: 0.08, make(b) { b.noise({ a: 0.5, hold: 0.12, d: 0.14, type: 'bp', f0: 1500, f1: 2500, f2: 2300, q: 0.9, gain: 1 }).noise({ a: 0.4, hold: 0.2, d: 0.14, type: 'bp', f0: 780, f1: 1150, q: 0.9, gain: 0.7, flutter: 0.4, rate: 30 }); honk(b, 0.66, 440, 0.16, 0.9); } },
  /** Through, wings out, all at once. */
  geeseThrough: { len: 1.2, takes: 3, gap: 0.12, loud: -16, prio: 7, room: 0.12, make(b) { for (let i = 0; i < 9; i++) { b.noise({ t: i * 0.085, a: 0.02, d: 0.09, type: 'lp', f0: 420, f1: 820, gain: 0.9 * (1 - i * 0.07) }); } b.scatter(0, 0.7, 6, (t) => honk(b, t, b.vary(420, 0.16), 0.12, 0.7)); powder(b, 0, 0.6, 0.5); } },
  /** One word less than usual, and a feather. */
  fallGoose: { len: 1.1, takes: 3, loud: -22, prio: 5, room: 0.15, make(b) { honk(b, 0, 372, 0.22, 0.8); for (let i = 0; i < 4; i++) b.noise({ t: 0.16 + i * 0.09, a: 0.015, d: 0.07, type: 'lp', f0: 620, f1: 380, gain: 0.6 / (1 + i * 0.5) }); powder(b, 0.46, 0.3, 0.6); } },

  // ---------------------------------------------------------------- the doors
  /** Three, on somebody else's door. Not too loud. It is late. */
  knockThree: { len: 1.1, takes: 3, gap: 0.3, loud: -18, prio: 9, room: 0.15, make(b, k) { const f = [196, 224, 178][k]!; for (const [t, g] of [[0, 0.8], [0.23, 0.9], [0.46, 1]] as const) { wood(b, t, f, 0.1, g); thud(b, t, 98, 0.07, 0.7 * g); if (k === 1) iron(b, t, 690, 0.12, 0.2 * g); } } },
  /** The latch, the door, and with it a warm room: a kettle that is nearly there, and a chair pushed back. */
  latch: { len: 5, takes: 2, gap: 0.6, loud: -19, prio: 9, room: 0.15, make(b, k) { iron(b, 0, 840, 0.07, 0.6); iron(b, 0.12, 610, 0.09, 0.5); creak(b, 0.2, 0.55, 18, k ? 250 : 215, 0.4, 0.5); b.noise({ t: 0.35, a: 0.5, hold: 2.6, d: 1.4, type: 'lp', f0: 380, f1: 460, gain: 0.45, flutter: 0.6, rate: 9 }); wood(b, 0.95, 190, 0.1, 0.4); creak(b, 0.92, 0.22, 8, 330, -0.1, 0.3); b.noise({ t: 0.9, a: 1.6, hold: 0.9, d: 1.2, type: 'bp', f0: 1250, f1: 1700, f2: 1800, q: 9, gain: 0.22, flutter: 0.35, rate: 6 }); b.scatter(1, 3, 22, (t) => { const f = 240 + b.rng.next() * 300; b.tone({ t, a: 0.01, d: 0.05, f0: f, f1: f * 1.8, glide: 1, gain: 0.1 }); }); } },
  /** All of them, bareheaded. */
  hatsOff: { len: 0.9, takes: 2, gap: 0.5, loud: -25, prio: 6, room: 0.1, make(b) { b.scatter(0, 0.35, 5, (t) => wool(b, t, 0.14, 0.7)); b.throat({ t: 0.32, a: 0.12, d: 0.4, f0: 118, f1: 104, vowel: MM, buzz: 0.4, air: 0.6, gain: 0.5 }); } },
  /** Shut again, and the bolt. */
  shutAgain: { len: 1, takes: 2, gap: 0.5, loud: -23, prio: 7, room: 0.1, make(b) { creak(b, 0, 0.3, 8, 260, -0.25, 0.35); wood(b, 0.36, 128, 0.14, 1); thud(b, 0.36, 70, 0.14, 0.9); iron(b, 0.56, 520, 0.07, 0.4); } },
  /** A hot brick, in flannel, put into two hands. */
  hotBrick: { len: 1.5, takes: 1, gap: 0.6, loud: -21, prio: 8, room: 0.1, make(b) { wool(b, 0, 0.26, 0.9); b.modes({ t: 0.1, f: [330, 790], g: [1, 0.4], d: 0.05, gain: 0.7 }); b.noise({ t: 0.1, a: 0.2, d: 1.1, type: 'lp', f0: 420, f1: 260, gain: 0.7, flutter: 0.4, rate: 7 }); for (const n of [57, 62, 66]) b.tone({ t: 0.18, a: 0.16, d: 1.1, f0: midi(n), gain: 0.16 }); } },

  // ---------------------------------------------------------------- Perrin Lowe
  hitPerrin: { len: 0.44, takes: 4, loud: -17, prio: 6, room: 0.08, make(b) { thud(b, 0, 72, 0.16, 1.1); wool(b, 0, 0.13, 0.9); paper(b, 0.03, 0.1, 0.35); b.drive(1.3); } },
  /** He has done this lane so often that he steps where he stepped. */
  footPerrin: { len: 0.42, takes: 5, loud: -24, prio: 4, room: 0.08, make(b) { thud(b, 0, 70, 0.1, 0.9); crunch(b, 0, 0.16, 20, 0.9); b.modes({ t: 0.1, f: [1240, 2050], g: [1, 0.4], d: 0.05, gain: 0.08 }); wood(b, 0.2, 340, 0.035, 0.25); } },
  /** Letters, out over the snow: each says one long word and stops (read out at 1.0). */
  letterSlide: { len: 1.12, takes: 3, gap: 0.14, loud: -15.5, prio: 8, room: 0.1, make(b) { paper(b, 0, 0.16, 0.7); b.noise({ t: 0.08, a: 0.5, hold: 0.2, d: 0.2, type: 'bp', f0: 1050, f1: 1900, q: 1.3, gain: 0.9, flutter: 0.45, rate: 46 }); b.noise({ t: 0.1, a: 0.7, d: 0.16, type: 'lp', f0: 200, f1: 560, gain: 0.9 }); wood(b, 0.98, 420, 0.03, 0.3); } },
  /** And that one was not for you. */
  letterGoes: { len: 0.7, takes: 4, gap: 0.05, loud: -18, prio: 7, room: 0.1, make(b) { thud(b, 0, 80, 0.14, 1.1); paper(b, 0, 0.16, 1); powder(b, 0.01, 0.4, 0.9); b.modes({ f: [640, 1490], g: [1, 0.4], d: 0.05, gain: 0.35 }); } },
  /** Somebody's gate: up with the latch, and it swings, and it remembers. */
  gateSwing: { len: 1.5, takes: 3, gap: 0.3, loud: -20, prio: 7, room: 0.15, make(b, k) { iron(b, 0, 720, 0.07, 0.6); creak(b, 0.1, 0.7, 22, [230, 270, 205][k]!, 0.7, 0.55); iron(b, 1, 480, 0.12, 0.5); wood(b, 1, 170, 0.08, 0.5); } },
  /** The one that will not open. It has been oiled, too. */
  gateHolds: { len: 1.2, takes: 2, gap: 0.4, loud: -16, prio: 8, room: 0.15, make(b) { iron(b, 0, 390, 0.3, 0.9); wood(b, 0, 130, 0.18, 1); thud(b, 0, 58, 0.22, 1.2); for (const [t, g] of [[0.2, 0.5], [0.34, 0.3], [0.45, 0.16]] as const) iron(b, t, 640, 0.07, g); } },
  /** The cough there was about. */
  perrinCough: { len: 1.5, takes: 3, gap: 0.6, loud: -20, prio: 7, room: 0.12, make(b, k) { for (const [t, g] of (k === 2 ? [[0, 1], [0.24, 0.8], [0.62, 0.6]] : [[0, 1], [0.28, 0.7]]) as [number, number][]) { b.throat({ t, a: 0.008, d: 0.15, f0: 132, f1: 94, vowel: AH, vowel2: OH, buzz: 0.35, air: 1, rough: 0.6, roughRate: 36, gain: g }); b.noise({ t, a: 0.002, d: 0.06, type: 'bp', f0: 1200, f1: 700, q: 0.8, gain: 0.45 * g }); } b.throat({ t: 0.86, a: 0.18, d: 0.4, f0: 102, f1: 92, vowel: OO, buzz: 0.05, air: 1, gain: 0.45 }); } },
  /** He holds it to the lantern, and reads the front of it, and then the back. */
  readsFront: { len: 1.7, takes: 2, gap: 1, loud: -22, prio: 7, room: 0.12, make(b) { iron(b, 0, 560, 0.2, 0.35); paper(b, 0.2, 0.24, 0.9); b.throat({ t: 0.5, a: 0.08, hold: 0.3, d: 0.4, f0: 116, f1: 128, vowel: MM, buzz: 0.6, air: 0.4, gain: 0.6 }); paper(b, 1.05, 0.22, 0.8); } },
  /** It comes across in one long bank, and has no idea that you are there. */
  driftRolls: { len: 2.1, takes: 2, gap: 0.4, loud: -16, prio: 8, room: 0.15, make(b) { b.noise({ a: 1.1, hold: 0.2, d: 0.7, type: 'lp', f0: 220, f1: 680, f2: 260, q: 0.8, gain: 1.3, flutter: 0.3, rate: 8 }).noise({ a: 1.2, hold: 0.1, d: 0.7, type: 'bp', f0: 900, f1: 1700, f2: 1000, q: 0.7, gain: 0.45, flutter: 0.5, rate: 20 }); b.tone({ a: 1, d: 0.9, f0: 58, f1: 74, glide: 1.2, gain: 0.6 }); } },
  /** All of the snow there is comes down at once. */
  whiteOut: { len: 4.6, takes: 1, gap: 2, loud: -16, prio: 9, room: 0.3, make(b) { b.noise({ a: 1.2, hold: 0.5, d: 2.8, type: 'bp', f0: 260, f1: 640, f2: 330, q: 0.7, gain: 1.2, flutter: 0.45, rate: 5 }).noise({ a: 1.6, hold: 0.3, d: 2.4, type: 'bp', f0: 420, f1: 495, f2: 400, q: 11, gain: 0.5, flutter: 0.6, rate: 3 }); powder(b, 0.8, 2.6, 0.5); } },
  /** The stick, for whoever is in his way (at 0.5). */
  stickSwing: { len: 0.95, takes: 3, gap: 0.12, loud: -14.5, prio: 8, room: 0.12, make(b) { b.throat({ a: 0.34, d: 0.2, f0: 112, f1: 164, vowel: OH, vowel2: AH, buzz: 0.45, air: 0.8, gain: 0.7 }); b.noise({ t: 0.1, a: 0.38, d: 0.28, type: 'bp', f0: 380, f1: 1500, f2: 600, q: 1.4, gain: 1.2 }).noise({ t: 0.08, a: 0.4, d: 0.3, type: 'lp', f0: 180, f1: 640, gain: 0.9 }); } },
  stickDown: { len: 0.6, takes: 3, gap: 0.05, loud: -17, prio: 7, room: 0.1, make(b) { wood(b, 0, 290, 0.07, 0.9); thud(b, 0, 66, 0.17, 1.1); powder(b, 0.01, 0.3, 0.8); b.drive(1.2); } },
  /** He sits down in it, and gets out the pencil. A line, and a line put through it. */
  pencilOut: { len: 2.6, takes: 3, gap: 1, loud: -24, prio: 8, room: 0.08, make(b, k) { crunch(b, 0, 0.3, 26, 0.6); wool(b, 0.05, 0.3, 0.5); paper(b, 0.42, 0.18, 0.6); let t = 0.8; for (let i = 0; i < 5 + k; i++) { const d = b.vary(0.13, 0.35); pencil(b, t, d, 0.7, i % 2 ? 0.86 : 1.2); t += d + b.vary(0.07, 0.4); } pencil(b, Math.min(2.1, t + 0.1), 0.3, 1, 1.05); } },
  /** Six gates, one after another, and each of them somebody he knows. As baked it is A; pitch it with the rate. */
  gateLit: { len: 1.5, takes: 1, gap: 0.05, loud: -19, prio: 8, room: 0.3, make(b) { flame(b, 0, 0.4, 0.6); b.modes({ t: 0.02, f: [440, 880, 1330], g: [1, 0.4, 0.15], d: [1.3, 0.8, 0.4], gain: 0.7, a: 0.006, spread: 0.002 }); } },
  /** The flap of a bag with nothing in it. */
  bagEmpty: { len: 1.9, takes: 1, gap: 1, loud: -19, prio: 9, room: 0.15, make(b) { wool(b, 0, 0.4, 1); thud(b, 0.3, 92, 0.1, 0.8); iron(b, 0.34, 940, 0.09, 0.3); b.throat({ t: 0.6, a: 0.25, d: 0.8, f0: 124, f1: 98, vowel: OO, vowel2: MM, buzz: 0.15, air: 1, gain: 0.8 }); } },
  /** The lamp in the window, turned down; and it has stopped snowing, which is a sound as well. */
  windowDown: { len: 5, takes: 1, gap: 2, loud: -22, prio: 9, room: 0.4, make(b) { for (let i = 0; i < 5; i++) b.modes({ t: 0.1 + i * (0.24 + i * 0.05), f: [980, 2210], g: [1, 0.3], d: 0.035, gain: 0.5 - i * 0.05 }); b.noise({ a: 0.4, hold: 1.2, d: 2.6, type: 'lp', f0: 480, f1: 170, gain: 0.8, flutter: 0.5, rate: 8 }); b.tone({ t: 0.5, a: 0.5, d: 3.6, f0: midi(59), f1: midi(52), glide: 1.2, gain: 0.35 }); wood(b, 3.3, 150, 0.1, 0.4); } },
  /** Down the lane a pair of boots comes off, and is put by a door. */
  bootsOff: { len: 0.9, takes: 4, loud: -27, prio: 9, room: 0.3, make(b) { const f = b.vary(150, 0.15); wool(b, 0, 0.2, 0.4); for (const t of [0.16, 0.5]) { thud(b, t, 82, 0.09, 0.9); wood(b, t, f, 0.07, 0.6); } b.filter('lp', 1500); } },
} satisfies Record<string, SoundSpec>;
