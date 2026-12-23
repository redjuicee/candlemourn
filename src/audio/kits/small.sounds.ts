/** Small things that are wanted everywhere: the register, the years in the trade, what somebody has grown fond of. */
import { midi, type Bench } from '../dsp.ts';
import type { SoundSpec } from '../sounds.ts';

const thud = (b: Bench, t: number, f: number, d: number, gain: number) => b.tone({ t, f0: b.vary(f * 2.1), f1: b.vary(f), glide: 0.18, a: 0.001, d, gain });
const warm = (b: Bench, t: number, notes: readonly number[], a: number, d: number, gain: number, apart: number) => { notes.forEach((n, i) => { for (const s of [0.9985, 1.0015]) b.tone({ t: t + i * apart, a, d, f0: midi(n) * s, gain: gain / (1 + i * 0.2) }); }); return b; };
const wood = (b: Bench, t: number, f: number, d: number, gain: number) => b.modes({ t, f: [b.vary(f, 0.04), f * 2.4, f * 4.1], g: [1, 0.45, 0.2], d, gain });

export const SMALL_SOUNDS = {
  /** Wax dropped on paper, the seal pressed into it and lifted off again: that is written down now. */
  deedSeal: { len: 2.3, takes: 1, gap: 0.5, loud: -21, prio: 8, room: 0.3, make(b) { b.noise({ a: 0.02, d: 0.16, type: 'lp', f0: 700, f1: 340, gain: 0.5 }).crackle(0, 0.2, 5, 0.25); thud(b, 0.3, 84, 0.13, 1); b.noise({ t: 0.3, a: 0.004, d: 0.1, type: 'lp', f0: 900, f1: 300, gain: 0.7 }); b.tone({ t: 0.62, a: 0.012, d: 0.06, f0: 260, f1: 520, gain: 0.25 }); warm(b, 0.42, [62, 69, 74], 0.08, 1.6, 0.13, 0.09); } },
  /** One more notch in the handle: two cuts, and the chip flicked out. The last note is the year. */
  yearNotch: { len: 2.6, takes: 1, gap: 0.5, loud: -20, prio: 9, room: 0.35, make(b) { for (const [t, f] of [[0, 560], [0.26, 640]] as const) { b.noise({ t, a: 0.05, d: 0.1, type: 'bp', f0: f * 1.6, f1: f * 3, q: 1.5, gain: 0.7, flutter: 0.5, rate: 70 }); wood(b, t + 0.09, f, 0.05, 0.6); } wood(b, 0.52, 980, 0.035, 0.45); warm(b, 0.56, [50, 57, 62, 66], 0.07, 1.9, 0.14, 0.11); } },
  /** A point given to something: the peg goes into its hole. */
  pointSpent: { len: 0.9, takes: 2, loud: -25, prio: 6, make(b) { wood(b, 0, 420, 0.05, 0.8); thud(b, 0.004, 130, 0.06, 0.6); wood(b, 0.1, 510, 0.04, 0.5); warm(b, 0.08, [69, 74], 0.02, 0.6, 0.08, 0.06); } },
  /** All of them out again, into a tin. */
  pointsBack: { len: 1, takes: 1, loud: -25, prio: 6, make(b) { b.scatter(0, 0.6, 12, (t) => { const f = 420 + b.rng.next() * 380; b.modes({ t, f: [f, f * 2.3], d: 0.045, gain: 0.5 }); }); thud(b, 0.66, 120, 0.06, 0.6); } },
  /** A leaf of the register, which is a heavy book. */
  leaf: { len: 0.6, takes: 3, loud: -29, prio: 5, make(b) { b.noise({ a: 0.14, d: 0.24, type: 'bp', f0: 1100, f1: 2700, f2: 1500, q: 0.7, gain: 1, flutter: 0.45, rate: 36 }); b.noise({ t: 0.3, a: 0.01, d: 0.1, type: 'lp', f0: 620, f1: 260, gain: 0.7 }); } },
  /** Something old that she carries is a little better at being what it is. */
  fonder: { len: 2.4, takes: 1, gap: 0.5, loud: -22, prio: 8, room: 0.4, make(b) { b.noise({ a: 0.08, d: 0.3, type: 'bp', f0: 620, f1: 1300, q: 0.8, gain: 0.35, flutter: 0.4 }); for (const [i, n] of [62, 65, 67].entries()) b.tone({ t: 0.1 + i * 0.17, a: 0.014, d: 1.5, f0: midi(n + 12), gain: 0.26, vib: 0.003, vibRate: 4.6 }).tone({ t: 0.1 + i * 0.17, a: 0.01, d: 0.7, f0: midi(n + 12) * 2, gain: 0.05 }); warm(b, 0.1, [50, 57], 0.12, 1.8, 0.12, 0); } },
  /** A find that does its own small thing. */
  findDoes: { len: 0.6, takes: 3, gap: 0.12, loud: -27, prio: 4, room: 0.25, make(b) { b.modes({ f: [b.vary(620, 0.04), 1470, 2350], g: [1, 0.4, 0.15], d: 0.22, a: 0.004, gain: 0.6 }); b.noise({ a: 0.02, d: 0.14, type: 'bp', f0: 900, f1: 1700, q: 0.8, gain: 0.3 }); } },
  /** Somebody was at it before she came in: five on one nail, three on another, and the hammer put down. */
  hammering: { len: 2.7, takes: 1, gap: 2, loud: -22, prio: 8, room: 0.3, make(b) { for (const [t, f] of [[0, 330], [0.26, 340], [0.52, 352], [0.78, 366], [1.02, 392], [1.46, 300], [1.72, 312], [1.96, 334]] as const) { wood(b, t, f, 0.05, 0.9); thud(b, t, 118, 0.05, 0.6); b.modes({ t, f: [b.vary(2350, 0.03), 3900], d: 0.05, gain: 0.16 }); } wood(b, 2.38, 210, 0.07, 0.5); wood(b, 2.45, 240, 0.05, 0.3); } },
  /** The small one over the door. It means well. */
  doorBell: { len: 1.6, takes: 2, gap: 0.4, loud: -27, prio: 6, room: 0.25, make(b) { for (const [t, g] of [[0, 1], [0.15, 0.7], [0.31, 0.45], [0.5, 0.2]] as const) b.modes({ t, f: [b.vary(1720, 0.01), 3480, 4760], g: [1, 0.4, 0.2], d: 0.75, gain: 0.35 * g, a: 0.002 }); } },
  /** Rain, into a bucket. */
  bucketDrop: { len: 0.5, takes: 4, loud: -34, prio: 1, room: 0.2, make(b) { const f = b.vary(640, 0.14); b.tone({ a: 0.002, d: 0.1, f0: f, f1: f * 1.9, glide: 0.08, gain: 0.7 }); b.modes({ f: [310, 730], d: 0.07, gain: 0.2 }); } },
  /** One beat of a clock that only wanted winding. */
  clockTick: { len: 0.2, takes: 2, loud: -38, prio: 1, room: 0.15, make(b, k) { wood(b, 0, k ? 880 : 1050, 0.022, 0.8); wood(b, 0.012, 420, 0.03, 0.3); } },
} satisfies Record<string, SoundSpec>;
