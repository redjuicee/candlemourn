/** What the Ferry School sounds like, and its dead (docs/PLACES-4.md): baked only for a night that is spent there. Everything in it is small, close and a little damp; the fog has the rest. */
import { midi, type Bench } from '../dsp.ts';
import type { SoundSpec } from '../sounds.ts';

const AH = [640, 1090, 2400], OH = [430, 780, 2350], OO = [320, 680, 2250], EH = [520, 1650, 2450], MM = [260, 900, 2100];
const thud = (b: Bench, t: number, f: number, d: number, gain: number) => b.tone({ t, f0: b.vary(f * 2.1), f1: b.vary(f), glide: 0.18, a: 0.001, d, gain });
/** A plank with nothing under it but air and river. */
const plank = (b: Bench, t: number, f: number, d: number, gain: number) => b.modes({ t, f: [f, f * 2.2, f * 3.7], g: [1, 0.45, 0.16], d, gain, spread: 0.04 });
const drops = (b: Bench, t: number, dur: number, n: number, gain: number, low = 380, high = 1250) => b.scatter(t, dur, n, (at, p) => { const f = low + b.rng.next() * (high - low); b.tone({ t: at, a: 0.002, d: 0.03 + b.rng.next() * 0.04, f0: f, f1: f * (1.3 + b.rng.next() * 0.6), glide: 0.8, gain: gain * (0.25 + b.rng.next() * 0.75) * (1 - p * 0.4) }); }, 1.3);
const creak = (b: Bench, t: number, dur: number, n: number, f: number, up: number, gain: number) => b.scatter(t, dur, n, (at, p) => b.modes({ t: at, f: [f * (1 + p * up), f * 2.6 * (1 + p * up), f * 4.3], g: [1, 0.45, 0.16], d: 0.045, gain: gain * (0.4 + b.rng.next() * 0.6), spread: 0.015 }), 0.9);
/** A heavy coat, buttoned. */
const cloth = (b: Bench, t: number, d: number, gain: number) => b.noise({ t, a: d * 0.35, d, type: 'bp', f0: 620, f1: 1050, f2: 540, q: 0.7, gain, flutter: 0.7, rate: 26 });
/** Chalk on slate: a dry stroke that catches as it goes. Kept under where it would set anybody's teeth. */
const chalk = (b: Bench, t: number, d: number, gain: number, up = 1.15) => b.noise({ t, a: d * 0.15, hold: d * 0.55, d: d * 0.35, type: 'bp', f0: 1650, f1: 1650 * up, q: 2.2, gain: gain * 0.7, flutter: 0.85, rate: 62 }).modes({ t, f: [b.vary(890, 0.08), 1810], g: [1, 0.35], d: 0.03, gain: gain * 0.5 });
/** A slate knocked or broken: flat, dry, no ring to speak of. */
const slate = (b: Bench, t: number, gain: number, f = 1180) => b.modes({ t, f: [b.vary(f, 0.12), f * 1.58, f * 2.42], g: [1, 0.6, 0.3], d: 0.055, gain, spread: 0.05 }).noise({ t, a: 0.0006, d: 0.035, type: 'bp', f0: 2100, f1: 1200, q: 0.9, gain: gain * 0.6 });
/** The Monitor's bell: brass, a handle, and a clapper that has been looked after. */
const brass = (b: Bench, t: number, d: number, gain: number, f = 742) => b.modes({ t, f: [f, f * 1.51, f * 2.04, f * 2.98, f * 4.1], g: [0.9, 0.5, 0.62, 0.3, 0.12], d: [d, d * 0.8, d * 0.6, d * 0.4, d * 0.22], gain, a: 0.0012, spread: 0.004 });
/** The bell on its post, that is rung with a rope. */
const post = (b: Bench, t: number, d: number, gain: number) => b.modes({ t, f: [311, 374, 622, 933, 1244, 1700], g: [1, 0.55, 0.6, 0.34, 0.2, 0.08], d: [d, d * 0.75, d * 0.62, d * 0.42, d * 0.3, d * 0.16], gain, a: 0.002, spread: 0.002 });
const iron = (b: Bench, t: number, f: number, d: number, gain: number) => b.modes({ t, f: [f, f * 2.32, f * 3.17, f * 4.78], g: [1, 0.7, 0.45, 0.2], d: [d, d * 0.75, d * 0.55, d * 0.35], gain, spread: 0.025 });
const page = (b: Bench, t: number, d: number, gain: number) => b.noise({ t, a: d * 0.55, d: d * 0.6, type: 'bp', f0: 1000, f1: 2500, f2: 1300, q: 0.7, gain, flutter: 0.5, rate: 34 });

export const SCHOOL_SOUNDS = {
  // ---------------------------------------------------------------- underfoot
  /** Boards with the river going by under them. */
  footPlank: { len: 0.34, takes: 5, loud: -26, prio: 2, room: 0.12, make(b) { thud(b, 0, 86, 0.08, 0.8); plank(b, 0, b.vary(172, 0.1), 0.11, 0.6); b.noise({ a: 0.003, d: 0.05, type: 'lp', f0: 900, f1: 400, gain: 0.5 }); drops(b, 0.06, 0.18, 2, 0.1, 240, 520); } },
  // ---------------------------------------------------------------- the school by itself
  /** The stove: iron with the heat going out of it. */
  stoveTick: { len: 0.8, takes: 4, loud: -38, prio: 0, room: 0.25, make(b, k) { for (let i = 0; i < 2 + (k & 1); i++) b.modes({ t: i * b.vary(0.21, 0.35), f: [b.vary(1120, 0.12), 2380], g: [1, 0.35], d: 0.045, gain: 0.7 / (1 + i * 0.7) }); if (k > 1) b.noise({ t: 0.1, a: 0.12, d: 0.45, type: 'lp', f0: 420, f1: 260, gain: 0.35, flutter: 0.8, rate: 14 }); } },
  /** Somebody doing a sum in the next room. There is nobody in the next room. */
  chalkFar: { len: 1.7, takes: 4, loud: -41, prio: 0, room: 0.7, make(b, k) { const n = 3 + (k & 1); let t = 0; for (let i = 0; i < n; i++) { const d = b.vary(0.16, 0.4); chalk(b, t, d, 0.8, i % 2 ? 0.85 : 1.2); t += d + b.vary(0.16, 0.4); } b.filter('lp', 2100); } },
  /** The painter of a boat round its post, taking up the slack and letting it out again. */
  postRope: { len: 2.1, takes: 4, loud: -36, prio: 0, room: 0.3, make(b) { creak(b, 0, 0.9, 20, b.vary(205, 0.15), 0.25, 0.5); b.modes({ t: 1, f: [b.vary(124, 0.06), 262], g: [1, 0.4], d: 0.16, gain: 0.7 }); creak(b, 1.2, 0.6, 11, b.vary(190, 0.15), -0.2, 0.34); } },
  /** A gull, over the fog, where it is a fine afternoon. */
  gull: { len: 3, takes: 3, loud: -39, prio: 1, room: 0.8, make(b, k) { const n = 3 + k; for (let i = 0; i < n; i++) { const t = i * b.vary(0.4, 0.08), f = b.vary(720, 0.04) * (1 - i * 0.02); b.throat({ t, a: 0.04, hold: 0.05, d: 0.26, f0: f * 1.16, f1: f * 0.82, vowel: EH, vowel2: AH, buzz: 0.5, air: 0.25, rough: 0.25, roughRate: 44, gain: 1 / (1 + i * 0.35) }); } b.filter('lp', 1700); } },
  /** The ferry's bell on the other bank, a good way off, and in no hurry. */
  ferryBell: { len: 5, takes: 2, loud: -37, prio: 1, room: 0.8, make(b, k) { for (const [t, g] of (k ? [[0, 1], [1.4, 0.6]] : [[0, 1]]) as [number, number][]) b.modes({ t, f: [392, 471, 784, 1176], g: [1, 0.45, 0.4, 0.14], d: [3, 2.2, 1.5, 0.8], gain: 0.6 * g, a: 0.012, spread: 0.0015 }); b.filter('lp', 760); } },
  /** One big swallow of river under the floor. */
  under: { len: 1.5, takes: 4, loud: -37, prio: 0, room: 0.3, make(b) { b.noise({ a: 0.22, d: 0.5, type: 'lp', f0: 260, f1: 420, f2: 180, gain: 1 }); for (let i = 0; i < 2; i++) { const f = b.vary(130, 0.2); b.tone({ t: 0.3 + i * b.vary(0.26, 0.3), a: 0.03, d: 0.14, f0: f, f1: f * 2, glide: 1.2, gain: 0.7 / (1 + i) }); } } },

  // ---------------------------------------------------------------- the Monitor
  hitCoat: { len: 0.42, takes: 4, loud: -17, prio: 6, room: 0.12, make(b) { thud(b, 0, 70, 0.16, 1.1); b.noise({ a: 0.002, d: 0.1, type: 'bp', f0: 760, f1: 340, q: 0.7, gain: 1 }); cloth(b, 0.02, 0.14, 0.4); b.drive(1.35); } },
  footMonitor: { len: 0.46, takes: 3, loud: -24, prio: 4, room: 0.2, make(b) { thud(b, 0, 58, 0.14, 1.1); plank(b, 0.002, b.vary(148, 0.06), 0.1, 0.6); b.modes({ t: 0.035, f: [1900, 3100], d: 0.02, gain: 0.12 }); } },
  /** He clears his throat. It used to be enough. */
  noticeMonitor: { len: 1.2, takes: 2, gap: 0.3, loud: -22, prio: 6, room: 0.3, make(b) { b.throat({ a: 0.03, d: 0.18, f0: 108, f1: 96, vowel: AH, vowel2: MM, buzz: 0.45, air: 0.9, rough: 0.6, roughRate: 31, gain: 1 }); b.throat({ t: 0.26, a: 0.03, hold: 0.05, d: 0.3, f0: 118, f1: 90, vowel: EH, vowel2: MM, buzz: 0.6, air: 0.7, rough: 0.4, roughRate: 24, gain: 1 }); brass(b, 0.62, 0.2, 0.13); b.modes({ t: 0.6, f: [410, 980], d: 0.05, gain: 0.4 }); } },
  /** The bell taken by its handle and lifted: the clapper held, then let go of just too early. It sounds at 0.9. */
  bellUp: { len: 0.98, takes: 2, gap: 0.3, loud: -17, prio: 8, room: 0.2, make(b) { cloth(b, 0, 0.35, 0.8); b.throat({ t: 0.1, a: 0.45, d: 0.24, f0: 88, f1: 142, vowel: OO, vowel2: AH, buzz: 0.5, air: 0.8, gain: 0.8 }); for (let i = 0; i < 6; i++) brass(b, 0.3 + i * 0.1, 0.07, 0.05 + i * 0.03); b.noise({ t: 0.35, a: 0.42, d: 0.1, type: 'bp', f0: 420, f1: 1200, q: 1.2, gain: 0.6 }); } },
  /** And rung: up and down, up and down, as if there were still a yard full of them. */
  bellRing: { len: 2.6, takes: 2, gap: 0.6, loud: -16, prio: 8, room: 0.45, make(b, k) { for (let i = 0; i < 9; i++) brass(b, i * 0.128 + (i % 2) * 0.014, 1.1, (i % 2 ? 0.62 : 0.9) * (1 - i * 0.045), 742 * (k ? 1.004 : 1)); } },
  /** Swung by the handle, for want of anything else to say (at 0.6). */
  bellSwing: { len: 1.1, takes: 2, gap: 0.12, loud: -14.5, prio: 8, room: 0.25, make(b) { cloth(b, 0, 0.3, 0.5); b.noise({ t: 0.1, a: 0.46, d: 0.36, type: 'lp', f0: 180, f1: 760, f2: 240, q: 1.3, gain: 1.4 }); b.noise({ t: 0.3, a: 0.26, d: 0.2, type: 'bp', f0: 480, f1: 1300, f2: 700, q: 1.2, gain: 0.6 }); brass(b, 0.58, 0.35, 0.18); } },
  bellHit: { len: 0.9, takes: 2, loud: -17, prio: 7, room: 0.25, make(b) { thud(b, 0, 62, 0.2, 1.2); brass(b, 0, 0.5, 0.4, 690); b.noise({ a: 0.001, d: 0.08, type: 'lp', f0: 1500, f1: 400, gain: 0.8 }); b.drive(1.3); } },
  /** Down, and the bell a moment after him, which goes round once on its rim and stops. */
  fallMonitor: { len: 2.8, takes: 2, loud: -16, prio: 7, room: 0.35, make(b) { b.throat({ a: 0.08, d: 0.8, f0: 104, f1: 62, vowel: OH, vowel2: MM, buzz: 0.45, air: 0.7, gain: 0.9 }); thud(b, 0.5, 48, 0.36, 1.4); plank(b, 0.5, 118, 0.2, 0.7); cloth(b, 0.45, 0.4, 0.7); brass(b, 0.86, 0.6, 0.55); let t = 1.12; for (let i = 0; i < 9; i++) { brass(b, t, 0.14, 0.24 * (1 - i * 0.09)); t += 0.17 - i * 0.012; } } },

  // ---------------------------------------------------------------- the Slates
  /** Small quick steps of somebody who hopes not to be heard. */
  stepSlate: { len: 0.2, takes: 6, gap: 0.03, loud: -34, prio: 2, room: 0.15, make(b) { plank(b, 0, b.vary(236, 0.14), 0.05, 0.6); b.noise({ a: 0.006, d: 0.06, type: 'bp', f0: 900, f1: 560, q: 0.8, gain: 0.7 }); } },
  /** She has turned round: the last step not taken, a shoe drawn in, and one tick of chalk. */
  stopSlate: { len: 0.42, takes: 5, gap: 0.09, loud: -27, prio: 4, room: 0.2, make(b) { b.noise({ a: 0.03, d: 0.05, type: 'bp', f0: 560, f1: 1100, q: 1.3, gain: 0.6 }); chalk(b, 0.09, 0.07, 1, 1.3); slate(b, 0.16, 0.25, b.vary(980, 0.1)); } },
  noticeSlate: { len: 0.85, takes: 4, gap: 0.2, loud: -29, prio: 3, room: 0.25, make(b) { slate(b, 0, 0.35, 860); b.throat({ t: 0.08, a: 0.14, d: 0.2, f0: b.vary(182, 0.1), f1: 214, vowel: EH, vowel2: AH, buzz: 0.08, air: 1, gain: 0.7 }); chalk(b, 0.34, 0.24, 0.7); } },
  hitSlate: { len: 0.4, takes: 4, loud: -19, prio: 5, room: 0.12, make(b) { thud(b, 0, 104, 0.1, 0.8); slate(b, 0, 0.9, 940); b.noise({ a: 0.001, d: 0.09, type: 'bp', f0: 1000, f1: 460, q: 0.7, gain: 0.8 }); b.drive(1.2); } },
  /** It breaks in three, one after another, and then there is a coat on the floor. */
  fallSlate: { len: 1.4, takes: 4, loud: -20, prio: 5, room: 0.25, make(b) { slate(b, 0, 1, 1240); b.throat({ t: 0.03, a: 0.06, d: 0.5, f0: b.vary(164, 0.12), f1: 108, vowel: AH, vowel2: OO, buzz: 0.15, air: 0.9, gain: 0.7 }); cloth(b, 0.16, 0.4, 0.8); thud(b, 0.3, 80, 0.13, 0.8); for (const [t, f] of [[0.32, 1010], [0.43, 1350], [0.6, 1130]] as const) slate(b, t, 0.55, f); b.crumbs(0.45, 0.5, 14, 0.18); } },
  /** Three of them right behind her, and they have been there for some time. */
  threeStand: { len: 1.5, takes: 2, gap: 1.2, loud: -20, prio: 8, room: 0.35, make(b) { b.throat({ a: 0.03, d: 0.5, f0: 172, f1: 121, vowel: AH, vowel2: OO, buzz: 0.06, air: 1, gain: 0.7 }); [0, 0.11, 0.25].forEach((t, i) => { slate(b, t, 0.8, 880 + i * 90); chalk(b, t + 0.03, 0.06, 0.6, 1.3); }); b.tone({ a: 0.004, d: 0.9, f0: 98, f1: 92, shape: 'tri', gain: 0.55 }).tone({ a: 0.006, d: 0.8, f0: 104, f1: 98, shape: 'tri', gain: 0.4 }); } },
  /** An inkwell uncorked and thrown (off at 0.35). */
  inkThrow: { len: 0.7, takes: 3, gap: 0.08, loud: -24, prio: 4, room: 0.12, make(b) { b.modes({ f: [760, 1630, 2500], g: [1, 0.4, 0.15], d: 0.035, gain: 0.8 }); cloth(b, 0.05, 0.22, 0.7); b.noise({ t: 0.18, a: 0.16, d: 0.2, type: 'bp', f0: 420, f1: 1100, q: 1.3, gain: 0.9 }); drops(b, 0.3, 0.25, 4, 0.25, 260, 560); } },
  inkLands: { len: 0.6, takes: 3, gap: 0.05, loud: -21, prio: 5, room: 0.15, make(b) { b.noise({ a: 0.002, d: 0.12, type: 'lp', f0: 1200, f1: 320, gain: 1 }); thud(b, 0, 92, 0.08, 0.6); b.modes({ t: 0.004, f: [1720, 2650, 3900], g: [1, 0.6, 0.3], d: 0.05, gain: 0.3 }); drops(b, 0.04, 0.4, 9, 0.4, 210, 620); } },
  /** A sleeve, and an arm put out (there at 0.4). */
  handOut: { len: 0.6, takes: 4, gap: 0.05, loud: -26, prio: 4, room: 0.12, make(b) { cloth(b, 0.02, 0.3, 1); b.throat({ t: 0.08, a: 0.26, d: 0.1, f0: 196, f1: 246, vowel: EH, buzz: 0.06, air: 1, gain: 0.4 }); } },
  handOn: { len: 0.3, takes: 4, loud: -25, prio: 4, room: 0.1, make(b) { b.noise({ a: 0.002, d: 0.07, type: 'lp', f0: 1100, f1: 420, gain: 1 }); thud(b, 0, 128, 0.05, 0.6); chalk(b, 0.03, 0.06, 0.25); } },
  /** Out. Three taps on the slate, and three strokes to keep the score. */
  outThree: { len: 2, takes: 1, gap: 0.8, loud: -20, prio: 8, room: 0.3, make(b) { for (let i = 0; i < 3; i++) { slate(b, i * 0.13, 0.9 - i * 0.1, 900 + i * 130); chalk(b, 0.62 + i * 0.27, 0.13, 0.9, 1.25); } b.tone({ a: 0.01, d: 0.5, f0: 196, f1: 139, glide: 0.7, shape: 'tri', gain: 0.3 }); } },

  // ---------------------------------------------------------------- Farthing
  stepPaw: { len: 0.18, takes: 5, gap: 0.04, loud: -31, prio: 2, room: 0.1, make(b) { for (let i = 0; i < 2; i++) b.modes({ t: i * b.vary(0.032, 0.3), f: [b.vary(1750, 0.15), 2900], d: 0.012, gain: 0.35 }); b.noise({ a: 0.003, d: 0.04, type: 'bp', f0: 700, f1: 420, q: 0.8, gain: 0.8 }); drops(b, 0.03, 0.08, 1, 0.12, 500, 900); } },
  hitDog: { len: 0.4, takes: 3, loud: -21, prio: 5, room: 0.12, make(b) { thud(b, 0, 96, 0.1, 0.9); b.noise({ a: 0.001, d: 0.08, type: 'lp', f0: 1700, f1: 500, gain: 0.8 }); b.throat({ t: 0.05, a: 0.02, d: 0.16, f0: b.vary(410, 0.06), f1: 300, vowel: OO, vowel2: OH, buzz: 0.4, air: 0.5, gain: 0.45 }); } },
  /** One word, under his breath: he has seen you, and he is glad. */
  noticeDog: { len: 0.8, takes: 3, gap: 0.3, loud: -25, prio: 5, room: 0.2, make(b) { b.throat({ a: 0.02, d: 0.15, f0: b.vary(176, 0.06), f1: 128, vowel: OO, vowel2: OH, buzz: 0.6, air: 0.6, gain: 1 }); for (let i = 0; i < 4; i++) b.noise({ t: 0.24 + i * 0.11, a: 0.012, d: 0.05, type: 'bp', f0: i % 2 ? 1250 : 900, q: 1.2, gain: 0.22 }); } },
  /** All of the river out of all of the dog, ears last. */
  dogShake: { len: 1.4, takes: 2, gap: 0.6, loud: -24, prio: 4, room: 0.15, make(b) { for (let i = 0; i < 9; i++) { const t = i * 0.075, g = Math.sin((i + 1) * 0.32); b.noise({ t, a: 0.02, d: 0.07, type: 'bp', f0: i % 2 ? 900 : 640, q: 0.8, gain: g }); b.noise({ t: t + 0.01, a: 0.002, d: 0.02, type: 'bp', f0: 1900, q: 1, gain: 0.25 * g }); } drops(b, 0.1, 0.9, 26, 0.35, 420, 1300); } },
  /** He has something, and it is not his. */
  dogHas: { len: 0.7, takes: 3, gap: 0.2, loud: -23, prio: 6, room: 0.12, make(b) { b.modes({ f: [1240, 2010, 3100], g: [1, 0.5, 0.2], d: 0.12, gain: 0.5 }); b.noise({ a: 0.01, d: 0.06, type: 'bp', f0: 760, q: 1, gain: 0.6 }); b.throat({ t: 0.08, a: 0.06, d: 0.3, f0: 128, f1: 158, vowel: MM, buzz: 0.5, air: 0.5, rough: 0.6, roughRate: 23, gain: 0.5 }); } },
  /** Put down, and looked at. The tail goes on the boards three times. */
  dogGives: { len: 1.2, takes: 2, gap: 0.3, loud: -23, prio: 6, room: 0.2, make(b) { b.modes({ f: [1180, 1930, 2950], g: [1, 0.5, 0.2], d: 0.2, gain: 0.55 }); b.modes({ t: 0.08, f: [1230, 2010], d: 0.08, gain: 0.3 }); for (let i = 0; i < 3; i++) { thud(b, 0.36 + i * 0.2, 92, 0.06, 0.6); plank(b, 0.36 + i * 0.2, 210, 0.05, 0.4); } } },
  /** He only lies down: round once, the elbows, and a breath out through the nose. */
  dogLies: { len: 2.1, takes: 1, gap: 0.3, loud: -23, prio: 6, room: 0.2, make(b) { for (const [t, g] of [[0.05, 0.5], [0.22, 0.4], [0.5, 1], [0.62, 0.7]] as const) { thud(b, t, 84, 0.08, g); plank(b, t, 190, 0.06, g * 0.5); } cloth(b, 0.45, 0.3, 0.35); b.throat({ t: 0.95, a: 0.2, d: 0.85, f0: 116, f1: 78, vowel: MM, vowel2: OO, buzz: 0.16, air: 1, gain: 0.9 }); } },

  // ---------------------------------------------------------------- the bell on the rope
  /** The rope taken, the arm it is tied to, and the bell of the school. */
  ropeRing: { len: 4.6, takes: 1, gap: 0.5, loud: -14.5, prio: 9, room: 0.6, make(b) { creak(b, 0, 0.12, 5, 240, 0.4, 0.5); post(b, 0.1, 3.8, 0.9); b.modes({ t: 0.1, f: [1480, 2230], g: [1, 0.4], d: 0.09, gain: 0.25 }); post(b, 0.74, 3, 0.5); creak(b, 0.5, 0.5, 9, 180, -0.2, 0.25); } },
  /** Everybody sits down. One does, whatever one was doing. */
  allSit: { len: 1.2, takes: 2, gap: 0.5, loud: -21, prio: 7, room: 0.25, make(b) { b.scatter(0.02, 0.45, 9, (t) => { thud(b, t, 78 + b.rng.next() * 26, 0.09, 0.8); plank(b, t, 150 + b.rng.next() * 90, 0.09, 0.6); }); cloth(b, 0, 0.5, 1); creak(b, 0.35, 0.5, 12, 260, 0.2, 0.25); } },
  /** And gets up again. */
  allRise: { len: 1, takes: 2, gap: 0.5, loud: -26, prio: 5, room: 0.25, make(b) { cloth(b, 0, 0.55, 1); b.scatter(0.05, 0.5, 5, (t) => b.noise({ t, a: 0.03, d: 0.08, type: 'bp', f0: 420 + b.rng.next() * 200, f1: 760, q: 1.6, gain: 0.5, flutter: 0.6, rate: 45 })); } },

  // ---------------------------------------------------------------- Miss Allbright
  hitAllbright: { len: 0.42, takes: 4, loud: -17, prio: 6, room: 0.15, make(b) { thud(b, 0, 78, 0.15, 1.05); b.noise({ a: 0.002, d: 0.1, type: 'bp', f0: 940, f1: 420, q: 0.7, gain: 1 }); slate(b, 0.004, 0.2, 760); b.drive(1.35); } },
  /** A sensible heel. */
  footAllbright: { len: 0.32, takes: 4, loud: -25, prio: 4, room: 0.25, make(b) { b.modes({ f: [b.vary(420, 0.06), 1010, 1720], g: [1, 0.5, 0.2], d: 0.045, gain: 0.8 }); thud(b, 0, 92, 0.07, 0.8); plank(b, 0.06, 176, 0.08, 0.3); } },
  /** A line ruled, left to right, without lifting: chalk all the way, and the full stop where the blow is (at 0.9). */
  ruleLine: { len: 1.15, takes: 3, gap: 0.16, loud: -14.5, prio: 8, room: 0.25, make(b) { b.modes({ t: 0.02, f: [520, 1240], d: 0.05, gain: 0.4 }); b.noise({ t: 0.08, a: 0.5, hold: 0.24, d: 0.06, type: 'bp', f0: 1050, f1: 1500, f2: 2050, q: 2, gain: 0.9, flutter: 0.6, rate: 66 }); b.noise({ t: 0.2, a: 0.62, d: 0.08, type: 'lp', f0: 220, f1: 640, gain: 1 }); slate(b, 0.9, 0.6, 1050); } },
  lineLands: { len: 0.7, takes: 3, gap: 0.05, loud: -18, prio: 7, room: 0.25, make(b) { thud(b, 0, 72, 0.16, 1.1); plank(b, 0, 138, 0.14, 0.8); b.noise({ a: 0.001, d: 0.12, type: 'bp', f0: 1700, f1: 700, q: 0.7, gain: 0.8 }).noise({ t: 0.04, a: 0.05, d: 0.45, type: 'hp', f0: 2300, gain: 0.08 }); b.drive(1.25); } },
  /** The pointer on the edge of the desk, twice, and then on whatever she means (at 0.6). */
  pointer: { len: 0.72, takes: 2, gap: 0.14, loud: -15.5, prio: 8, room: 0.3, make(b) { for (const [t, g] of [[0.02, 0.5], [0.2, 0.7]] as const) b.modes({ t, f: [b.vary(690, 0.03), 1560, 2480], g: [1, 0.55, 0.25], d: 0.05, gain: g }); b.noise({ t: 0.28, a: 0.3, d: 0.1, type: 'bp', f0: 520, f1: 1650, q: 1.4, gain: 0.8 }); } },
  pointerDown: { len: 0.5, takes: 3, gap: 0.05, loud: -17, prio: 7, room: 0.3, make(b) { b.modes({ f: [b.vary(560, 0.05), 1290, 2140], g: [1, 0.6, 0.3], d: 0.07, gain: 1 }); thud(b, 0, 88, 0.12, 0.9); plank(b, 0, 165, 0.1, 0.5); } },
  /** The end of a page. She wets a finger, and looks down the names. */
  pageTurn: { len: 1.5, takes: 2, gap: 0.6, loud: -21, prio: 8, room: 0.3, make(b) { page(b, 0.1, 0.5, 1); b.noise({ t: 0.62, a: 0.01, d: 0.12, type: 'lp', f0: 620, f1: 240, gain: 0.9 }); b.throat({ t: 0.78, a: 0.1, d: 0.5, f0: 208, f1: 186, vowel: MM, buzz: 0.35, air: 0.5, gain: 0.5 }); } },
  /** The lamp's crank: a pawl on a wheel, and the glass turning after it. */
  crank: { len: 1.7, takes: 3, gap: 0.5, loud: -23, prio: 7, room: 0.35, make(b) { for (let i = 0; i < 9; i++) b.modes({ t: i * 0.15 + (i % 3 === 0 ? 0 : 0.012), f: [b.vary(880, 0.02), 1980, 3150], g: [1, 0.45, 0.15], d: 0.04, gain: i % 3 === 0 ? 0.8 : 0.5 }); b.noise({ a: 0.4, hold: 0.7, d: 0.4, type: 'bp', f0: 310, f1: 370, q: 5, gain: 0.5, flutter: 0.5, rate: 12 }); } },
  /** It stops, and thinks, and goes the other way. */
  crankBack: { len: 1.4, takes: 1, gap: 0.6, loud: -16.5, prio: 9, room: 0.35, make(b) { iron(b, 0, 440, 0.35, 0.8); thud(b, 0, 80, 0.12, 0.7); creak(b, 0.25, 0.5, 16, 230, 0.5, 0.6); for (let i = 0; i < 5; i++) b.modes({ t: 0.72 + i * 0.12, f: [b.vary(760, 0.02), 1720], g: [1, 0.4], d: 0.045, gain: 0.7 }); } },
  /** The beam going over: warm, wide, and not kind (one pass). */
  beamOver: { len: 1, takes: 2, gap: 0.3, loud: -18.5, prio: 6, room: 0.2, make(b) { b.noise({ a: 0.3, d: 0.5, type: 'bp', f0: 420, f1: 1150, f2: 480, q: 0.9, gain: 1 }).tone({ a: 0.28, d: 0.5, f0: 146, f1: 155, shape: 'tri', gain: 0.4 }); b.crackle(0.15, 0.5, 9, 0.3); } },
  /** Two claps. Everybody who was ever at a school has already stopped talking. */
  clap: { len: 0.9, takes: 2, gap: 0.5, loud: -17, prio: 9, room: 0.6, make(b) { for (const t of [0, 0.26]) { b.noise({ t, a: 0.0008, d: 0.045, type: 'bp', f0: 1300, f1: 950, q: 0.8, gain: 1 }); b.noise({ t: t + 0.007, a: 0.0008, d: 0.035, type: 'bp', f0: 2100, q: 0.8, gain: 0.5 }); thud(b, t, 190, 0.03, 0.5); } } },
  /** The lamp comes off its post. */
  lampOff: { len: 2.2, takes: 1, gap: 0.6, loud: -18, prio: 9, room: 0.4, make(b) { b.modes({ f: [590, 1380], d: 0.06, gain: 0.7 }); creak(b, 0.15, 0.7, 20, 290, 0.6, 0.6); iron(b, 0.95, 392, 0.7, 0.7); iron(b, 1.02, 588, 0.4, 0.3); b.noise({ t: 0.95, a: 0.03, d: 0.6, type: 'lp', f0: 330, f1: 700, gain: 0.8, flutter: 0.6, rate: 15 }); } },
  /** One step and it comes round (at 0.5). */
  lampSwing: { len: 0.95, takes: 3, gap: 0.12, loud: -14.5, prio: 8, room: 0.3, make(b) { b.throat({ a: 0.32, d: 0.2, f0: 196, f1: 262, vowel: OO, vowel2: AH, buzz: 0.35, air: 0.8, gain: 0.6 }); b.noise({ t: 0.08, a: 0.4, d: 0.32, type: 'lp', f0: 220, f1: 900, f2: 280, q: 1.2, gain: 1.3 }).noise({ t: 0.2, a: 0.28, d: 0.3, type: 'bp', f0: 900, f1: 2100, q: 0.8, gain: 0.35, flutter: 0.6, rate: 24 }); iron(b, 0.5, 620, 0.16, 0.18); } },
  /** Held out over the water, as far as an arm goes: the ring of the handle, the flame, and nothing. */
  lampHeld: { len: 3.2, takes: 1, gap: 1.5, loud: -22, prio: 8, room: 0.6, make(b) { for (const [t, g] of [[0, 1], [0.5, 0.6], [1.05, 0.35]] as const) creak(b, t, 0.28, 8, 340, t ? -0.15 : 0.2, 0.7 * g); b.noise({ t: 0.1, a: 0.4, hold: 1, d: 1.4, type: 'lp', f0: 300, f1: 420, gain: 0.6, flutter: 0.8, rate: 9 }); drops(b, 0.8, 1.8, 5, 0.3, 300, 640); } },
  /** She calls across. It is a name, or it would be if she had it. */
  callOver: { len: 2.8, takes: 2, gap: 1, loud: -18, prio: 9, room: 0.8, make(b, k) { const f = k ? 311 : 294; for (const [t, h] of [[0, 1], [0.52, 1.335]] as const) { b.throat({ t, a: 0.09, hold: 0.2, d: t ? 0.9 : 0.24, f0: f * h, f1: f * h * (t ? 0.92 : 1), vowel: t ? OO : AH, vowel2: t ? OH : AH, buzz: 0.65, air: 0.35, gain: 0.9 }); } b.filter('lp', 2600); } },
  /** The wick turned down, the last inch of it slowly. */
  lampDown: { len: 4.6, takes: 1, gap: 2, loud: -21, prio: 9, room: 0.6, make(b) { for (let i = 0; i < 6; i++) b.modes({ t: 0.1 + i * (0.2 + i * 0.05), f: [1050, 2350], g: [1, 0.3], d: 0.035, gain: 0.5 - i * 0.04 }); b.noise({ a: 0.3, hold: 1.1, d: 2.2, type: 'lp', f0: 520, f1: 200, gain: 0.8, flutter: 0.6, rate: 10 }); b.tone({ t: 0.4, a: 0.4, d: 3.4, f0: midi(57), f1: midi(50), glide: 1.2, gain: 0.35 }); } },
  /** A window on the other bank, seen rather than heard: one note of nine, on the school's own harmonium. Pitch it with the rate; as baked it is D. */
  window: { len: 3.4, takes: 1, loud: -23, prio: 9, room: 0.7, make(b) { [1, 2, 3, 4, 5, 6].forEach((h, i) => { for (const s of [0.9988, 1.0014]) b.tone({ a: 0.12, hold: 0.5, d: 2.5 - i * 0.25, f0: midi(62) * h * s, gain: [0.5, 0.24, 0.17, 0.09, 0.06, 0.04][i]! }); }); b.noise({ a: 0.08, d: 0.3, type: 'bp', f0: 900, q: 1, gain: 0.05 }); } },
} satisfies Record<string, SoundSpec>;
