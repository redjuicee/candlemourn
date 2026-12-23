/** Farthing, once he is hers: baked last, and only when he is. At the Ferry School he sounds a little wetter (school.sounds.ts). */
import type { Bench } from '../dsp.ts';
import type { SoundSpec } from '../sounds.ts';

const AH = [640, 1090, 2400], OH = [430, 780, 2350], OO = [320, 680, 2250], EH = [520, 1650, 2450], MM = [260, 900, 2100];
const thud = (b: Bench, t: number, f: number, d: number, gain: number) => b.tone({ t, f0: b.vary(f * 2.1), f1: b.vary(f), glide: 0.18, a: 0.001, d, gain });
/** Once, from the chest: it begins with a push and is over at once. */
const woof = (b: Bench, t: number, f: number, gain: number) => b.throat({ t, a: 0.006, d: 0.15, f0: b.vary(f, 0.05), f1: f * 0.66, vowel: AH, vowel2: OH, buzz: 0.8, air: 0.35, rough: 0.35, roughRate: 38, gain }).noise({ t, a: 0.002, d: 0.05, type: 'bp', f0: 900, f1: 500, q: 0.9, gain: gain * 0.45 });
export const FARTHING_SOUNDS = {
  /** Two of them, and the second means it. */
  hisBark: { len: 1.1, takes: 3, gap: 0.4, loud: -19, prio: 7, room: 0.4, make(b) { woof(b, 0.2, 330, 0.85); woof(b, 0.47, 365, 1); } },
  /** He leans on her: a long breath out with a note in it, and the tail on the floor. */
  hisLean: { len: 2.6, takes: 3, gap: 1.5, loud: -24, prio: 7, room: 0.12, make(b) { b.throat({ t: 0.05, a: 0.25, d: 1.1, f0: b.vary(142, 0.06), f1: 96, vowel: MM, vowel2: OO, buzz: 0.35, air: 0.9, gain: 1 }); for (let i = 0; i < 8; i++) thud(b, 0.3 + i * 0.26 + b.rng.next() * 0.03, 92, 0.06, 0.32); } },
  /** All of it, ears last. */
  hisShake: { len: 1.4, takes: 2, gap: 0.6, loud: -24, prio: 4, room: 0.15, make(b) { for (let i = 0; i < 9; i++) { const t = 0.1 + i * 0.085, g = Math.sin((i + 1) * 0.32); b.noise({ t, a: 0.02, d: 0.07, type: 'bp', f0: i % 2 ? 900 : 640, q: 0.8, gain: g }); b.noise({ t: t + 0.01, a: 0.002, d: 0.02, type: 'bp', f0: 1900, q: 1, gain: 0.25 * g }); } b.scatter(0.2, 0.8, 18, (t) => b.tone({ t, a: 0.002, d: 0.04, f0: 420 + b.rng.next() * 800, f1: 900, gain: 0.1 })); } },
  hisHas: { len: 0.6, takes: 3, gap: 0.2, loud: -26, prio: 5, room: 0.12, make(b) { b.modes({ f: [1240, 2010, 3100], g: [1, 0.5, 0.2], d: 0.1, gain: 0.45 }); b.noise({ a: 0.01, d: 0.06, type: 'bp', f0: 760, q: 1, gain: 0.6 }); b.throat({ t: 0.08, a: 0.06, d: 0.26, f0: 128, f1: 158, vowel: MM, buzz: 0.5, air: 0.5, gain: 0.45 }); } },
  /** Put down, and looked at. */
  hisGives: { len: 1.1, takes: 3, gap: 0.3, loud: -23, prio: 6, room: 0.16, make(b) { b.modes({ f: [1180, 1930, 2950], g: [1, 0.5, 0.2], d: 0.18, gain: 0.5 }); thud(b, 0.02, 130, 0.05, 0.5); woof(b, 0.3, 300, 0.3); for (let i = 0; i < 3; i++) thud(b, 0.5 + i * 0.17, 92, 0.06, 0.45); } },
  hisLies: { len: 1.8, takes: 2, gap: 0.5, loud: -25, prio: 5, room: 0.18, make(b) { for (const [t, g] of [[0.05, 0.5], [0.22, 0.4], [0.5, 1], [0.62, 0.7]] as const) thud(b, t, 84, 0.08, g); b.throat({ t: 0.85, a: 0.2, d: 0.7, f0: 116, f1: 78, vowel: MM, vowel2: OO, buzz: 0.16, air: 1, gain: 0.9 }); } },
  /** A knock, and one small word about it. */
  hisDown: { len: 1.2, takes: 2, gap: 0.5, loud: -21, prio: 7, room: 0.3, make(b) { b.throat({ a: 0.02, d: 0.32, f0: 560, f1: 380, vowel: EH, vowel2: OO, buzz: 0.55, air: 0.35, gain: 0.55 }); thud(b, 0.24, 80, 0.14, 0.9); } },
  hisDig: { len: 0.3, takes: 4, gap: 0.05, loud: -27, prio: 3, room: 0.12, make(b) { b.noise({ a: 0.02, d: 0.12, type: 'bp', f0: 620, f1: 1300, q: 0.8, gain: 1, flutter: 0.7, rate: 60 }); b.scatter(0.05, 0.2, 5, (t) => b.modes({ t, f: [900 + b.rng.next() * 900], d: 0.015, gain: 0.3 })); } },
  /** Low, and for somebody else. */
  hisGrowl: { len: 1.7, takes: 2, gap: 1, loud: -24, prio: 8, room: 0.25, make(b) { b.throat({ a: 0.3, d: 1.1, f0: b.vary(82, 0.04), f1: 96, vowel: EH, vowel2: MM, buzz: 1, air: 0.4, rough: 0.9, roughRate: 27, gain: 1 }); } },
  /** He has something to show her: in through the nose, and still. */
  hisNose: { len: 0.7, takes: 3, gap: 0.5, loud: -29, prio: 4, room: 0.12, make(b) { for (let i = 0; i < 4; i++) b.noise({ t: i * 0.11, a: 0.012, d: 0.05, type: 'bp', f0: i % 2 ? 1250 : 900, q: 1.2, gain: 0.7 }); b.throat({ t: 0.48, a: 0.01, d: 0.12, f0: 210, f1: 170, vowel: OO, buzz: 0.4, air: 0.6, gain: 0.35 }); } },
  hisPaw: { len: 0.16, takes: 5, gap: 0.05, loud: -34, prio: 1, room: 0.1, make(b) { for (let i = 0; i < 2; i++) b.modes({ t: i * b.vary(0.032, 0.3), f: [b.vary(1750, 0.15), 2900], d: 0.012, gain: 0.4 }); b.noise({ a: 0.003, d: 0.035, type: 'bp', f0: 640, f1: 420, q: 0.8, gain: 0.7 }); } },
} satisfies Record<string, SoundSpec>;
