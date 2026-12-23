/** What the Night of the Notice sounds like (docs/NOTICE.md): the six voices of the abbey's song, its bells, what goes and how, and the kettle at the end. Baked only for that night. No sudden loudness: the loudest of it is a kettle. */
import { midi, plucked, type Bench } from '../dsp.ts';
import type { SoundSpec } from '../sounds.ts';

const MM = [250, 1000, 2200] as const, OO = [320, 800, 2300] as const, OH = [430, 820, 2400] as const, AH = [700, 1150, 2500] as const;
const thud = (b: Bench, t: number, f: number, d: number, gain: number) => b.tone({ t, f0: b.vary(f * 2.1), f1: b.vary(f), glide: 0.18, a: 0.001, d, gain });
const wood = (b: Bench, t: number, f: number, d: number, gain: number) => b.modes({ t, f: [b.vary(f, 0.03), f * 2.4, f * 4.1], g: [1, 0.45, 0.2], d, gain });
const glow = (b: Bench, t: number, notes: readonly number[], apart: number, d: number, gain: number) => notes.forEach((n, i) => { for (const s of [0.9985, 1.0015]) b.tone({ t: t + i * apart, a: 0.05, d, f0: midi(n) * s, gain }); b.tone({ t: t + i * apart, a: 0.01, d: d * 0.4, f0: midi(n) * 3.01, gain: gain * 0.1 }); });
const bell = (b: Bench, n: number, d: number, gain: number) => { const f = midi(n); b.modes({ a: 0.003, f: [f * 0.5, f, f * 1.183, f * 1.506, f * 2, f * 2.514, f * 3.01], g: [0.5, 1, 0.5, 0.26, 0.62, 0.2, 0.14], d: [d, d * 0.8, d * 0.55, d * 0.4, d * 0.34, d * 0.2, d * 0.14], gain, spread: 0.001 }); };
/** The pitch each voice is made at. */
export const PLUCK_AT = 69, BELL_AT = 74, HUM_AT = 64, DEEP_AT = 50, TOWER_AT = 62;

export const NOTICE_SOUNDS = {
  /** The Mourner: a gut string, and a thumb. */
  songPluck: { len: 1.9, takes: 2, tuned: true, loud: -24, prio: 4, room: 0.4, make(b, k) { const s = plucked(b.sr, midi(PLUCK_AT), 1.85, 11 + k * 7), n = Math.min(s.length, b.out.length); for (let i = 0; i < n; i++) b.out[i] = b.out[i]! + s[i]!; } },
  /** The Ringer: a bell one can hold. */
  songBell: { len: 3, takes: 1, tuned: true, loud: -29, prio: 4, room: 0.6, make(b) { bell(b, BELL_AT, 2.9, 1); } },
  /** The Sexton: the spade, set down on stone. */
  songSpade: { len: 0.5, takes: 3, tuned: true, loud: -30, prio: 4, room: 0.4, make(b) { b.modes({ f: [b.vary(1180, 0.04), 2030, 3320, 4700], g: [1, 0.7, 0.4, 0.2], d: 0.16, gain: 0.7 }); thud(b, 0, 150, 0.05, 0.7); b.noise({ a: 0.001, d: 0.05, type: 'bp', f0: 2600, f1: 1500, q: 0.7, gain: 0.5 }); } },
  /** The Teller: under the breath, as to a hive. */
  songHum: { len: 1.8, takes: 2, tuned: true, loud: -26, prio: 4, room: 0.5, make(b, k) { const f = midi(HUM_AT); b.throat({ a: 0.12, hold: 0.7, d: 0.85, f0: f * 0.994, f1: f, vowel: MM, vowel2: OO, buzz: 0.4 + 0.15 * k, air: 0.08, gain: 1 }); b.tone({ a: 0.14, hold: 0.6, d: 0.8, f0: f, gain: 0.35 }).tone({ a: 0.16, hold: 0.5, d: 0.7, f0: f * 2.003, gain: 0.08 }); } },
  /** The Bidder: the staff on the floor. */
  songStaff: { len: 0.4, takes: 3, tuned: true, loud: -28, prio: 4, room: 0.4, make(b) { wood(b, 0, 168, 0.13, 1); thud(b, 0, 82, 0.09, 0.9); } },
  /** The Sin-Eater: low, with the mouth nearly shut. */
  songDeep: { len: 2.2, takes: 2, tuned: true, loud: -25, prio: 4, room: 0.5, make(b, k) { const f = midi(DEEP_AT); b.throat({ a: 0.14, hold: 0.9, d: 1.1, f0: f * 0.992, f1: f, vowel: OO, vowel2: k ? OH : OO, buzz: 0.62, air: 0.06, gain: 1 }); b.tone({ a: 0.16, hold: 0.8, d: 1, f0: f, gain: 0.45 }); } },
  /** The abbey's own, high up, before they are asked to stop. */
  towerBell: { len: 3.6, takes: 1, tuned: true, loud: -27, prio: 3, room: 0.9, make(b) { bell(b, TOWER_AT, 3.5, 1); b.noise({ a: 0.001, d: 0.03, type: 'bp', f0: 1800, f1: 900, q: 0.8, gain: 0.2 }); } },

  /** One candle out of the row: the little pull with which it comes off the board. */
  rowTaken: { len: 0.8, takes: 1, loud: -25, prio: 7, room: 0.5, make(b) { b.noise({ a: 0.05, d: 0.07, type: 'bp', f0: 500, f1: 1500, q: 1.4, gain: 0.7 }); b.tone({ t: 0.08, a: 0.002, d: 0.08, f0: 320, f1: 620, gain: 0.6 }); wood(b, 0.3, 260, 0.05, 0.3); } },
  rowMelts: { len: 2.6, takes: 1, loud: -26, prio: 7, room: 0.5, make(b) { b.noise({ a: 0.3, d: 2, type: 'bp', f0: 2400, f1: 1500, f2: 800, q: 0.6, gain: 0.7, flutter: 0.8, rate: 22 }); b.scatter(0.2, 1.8, 16, (t) => { const f = 160 + b.rng.next() * 260; b.tone({ t, a: 0.02, d: 0.05, f0: f, f1: f * 1.9, gain: 0.3 }); }); } },
  /** A name in gold, and then a niche. */
  nameOut: { len: 0.7, takes: 4, gap: 0.12, loud: -31, prio: 4, room: 0.6, make(b, k) { b.noise({ a: 0.02, d: 0.24, type: 'bp', f0: 1500 - 160 * k, f1: 500, q: 0.7, gain: 0.8 }); b.modes({ f: [1900 - 130 * k, 3100], g: [1, 0.4], d: 0.12, gain: 0.16 }); } },
  /** Somebody sits down by a wall. Cloth, and what they carried is put down. */
  sitsByWall: { len: 1.6, takes: 2, loud: -25, prio: 8, room: 0.4, make(b) { b.noise({ a: 0.12, d: 0.5, type: 'bp', f0: 900, f1: 420, q: 0.5, gain: 0.6, flutter: 0.5, rate: 18 }); thud(b, 0.42, 78, 0.12, 0.6); wood(b, 0.9, 190, 0.1, 0.45); } },
  /** What they knew comes over: a long thread, and it arrives. */
  comesOver: { len: 2.8, takes: 1, gap: 0.5, loud: -22, prio: 8, room: 0.6, make(b) { glow(b, 0, [57, 62, 65, 69, 74], 0.2, 1.6, 0.1); b.noise({ a: 1.1, d: 1, type: 'bp', f0: 800, f1: 2600, q: 1.2, gain: 0.16, flutter: 0.4, rate: 12 }); } },
  /** Two things are held out. */
  heldOut: { len: 1.2, takes: 1, loud: -25, prio: 8, room: 0.4, make(b) { glow(b, 0, [57], 0, 0.7, 0.14); glow(b, 0.16, [64], 0, 0.8, 0.14); } },
  /** One of them goes: a picture taken off a wall. The nail stays. */
  offTheWall: { len: 2, takes: 1, loud: -23, prio: 9, room: 0.6, make(b) { b.noise({ a: 0.03, d: 0.3, type: 'bp', f0: 700, f1: 260, q: 0.6, gain: 0.7 }); wood(b, 0.02, 240, 0.05, 0.4); glow(b, 0.1, [64, 57], 0.26, 1.1, 0.12); } },
  /** In the Keeping: hers beats, and the lantern turns on its ring. */
  candleBeats: { len: 0.9, takes: 1, loud: -24, prio: 8, room: 0.35, make(b) { b.tone({ a: 0.012, d: 0.24, f0: 84, f1: 54, gain: 1 }); b.tone({ t: 0.26, a: 0.012, d: 0.3, f0: 70, f1: 47, gain: 0.72 }); b.noise({ a: 0.02, d: 0.16, type: 'lp', f0: 340, f1: 120, gain: 0.25 }); } },
  lanternTurns: { len: 1.3, takes: 3, loud: -33, prio: 3, room: 0.3, make(b, k) { b.scatter(0, 0.6, 5, (t) => b.modes({ t, f: [b.vary(2300 + 300 * k, 0.1), 3500], g: [1, 0.5], d: 0.05, gain: 0.3 })); b.noise({ a: 0.3, d: 0.8, type: 'lp', f0: 600, f1: 380, gain: 0.35, flutter: 0.9, rate: 16 }); } },
  /** The last thing has gone. A long breath, not hers. */
  allGone: { len: 3.6, takes: 1, loud: -23, prio: 9, room: 0.8, make(b) { b.noise({ a: 0.5, d: 2.8, type: 'bp', f0: 620, f1: 300, f2: 150, q: 0.6, gain: 1 }); b.tone({ a: 0.4, d: 2.8, f0: midi(45), f1: midi(38), glide: 0.9, gain: 0.4 }); } },
  /** One of eight steps, by herself. */
  stepDown: { len: 0.5, takes: 4, loud: -27, prio: 7, room: 0.7, make(b) { thud(b, 0, 96, 0.06, 0.8); b.noise({ a: 0.003, d: 0.08, type: 'bp', f0: 1100, f1: 600, q: 0.7, gain: 0.5 }); } },
  /** A log is put on, and after a while the kettle has something to say. */
  kettleOn: { len: 7.5, takes: 1, loud: -23, prio: 9, room: 0.25, make(b) {
    wood(b, 0.1, 130, 0.16, 0.8); thud(b, 0.12, 60, 0.14, 0.6); b.crackle(0.2, 6.4, 46, 0.5, 1); b.noise({ t: 0.3, a: 1, hold: 3.6, d: 1.8, type: 'lp', f0: 420, f1: 520, f2: 420, gain: 0.3, flutter: 0.8, rate: 11 });
    b.noise({ t: 1.4, a: 2.6, hold: 0.9, d: 1.4, type: 'bp', f0: 1500, f1: 2100, f2: 1700, q: 3, gain: 0.3, flutter: 0.5, rate: 19 }); b.tone({ t: 3.5, a: 1.3, hold: 0.5, d: 1.1, f0: 1180, f1: 1560, glide: 0.5, vib: 0.006, vibRate: 11, gain: 0.1 });
    b.modes({ t: 6.1, f: [840, 1330, 2210], g: [1, 0.6, 0.3], d: 0.2, gain: 0.25 }); b.throat({ t: 0.9, a: 0.05, hold: 0.1, d: 0.28, f0: 205, f1: 188, vowel: OH, vowel2: AH, buzz: 0.35, air: 0.4, gain: 0.28 });
  } },
} satisfies Record<string, SoundSpec>;
