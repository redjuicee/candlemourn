/** What every small job sounds like when it begins and ends, and what the Toll House and the Quarry have of their own (docs/JOBS.md). Made only for whoever goes there (`needs` in sounds.ts). */
import { midi, type Bench } from '../dsp.ts';
import type { SoundSpec } from '../sounds.ts';

const thud = (b: Bench, t: number, f: number, d: number, gain: number) => b.tone({ t, f0: b.vary(f * 2.1), f1: b.vary(f), glide: 0.18, a: 0.001, d, gain });
const wood = (b: Bench, t: number, f: number, d: number, gain: number) => b.modes({ t, f: [b.vary(f, 0.04), f * 2.4, f * 4.1], g: [1, 0.45, 0.2], d, gain });
const iron = (b: Bench, t: number, f: number, d: number, gain: number) => b.modes({ t, f: [b.vary(f, 0.02), f * 1.52, f * 2.71, f * 3.9], g: [1, 0.6, 0.4, 0.2], d, gain });
const stone = (b: Bench, t: number, f: number, gain: number) => { b.modes({ t, f: [b.vary(f, 0.05), f * 1.83, f * 2.77], g: [1, 0.5, 0.3], d: 0.05, gain }); b.noise({ t, a: 0.001, d: 0.06, type: 'bp', f0: f * 5, q: 1.2, gain: gain * 0.7 }); };
const warm = (b: Bench, t: number, notes: readonly number[], d: number, gain: number, apart: number) => { notes.forEach((n, i) => { for (const s of [0.9985, 1.0015]) b.tone({ t: t + i * apart, a: 0.03, d, f0: midi(n) * s, shape: 'tri', gain }); }); };

export const WORK_SOUNDS = {
  /** Two knocks on a door that is open already, and somebody's bell. */
  jobBegins: { len: 2.4, takes: 1, gap: 0.5, loud: -20, prio: 9, room: 0.35, make(b) { for (const t of [0, 0.2]) { wood(b, t, 230, 0.09, 1); thud(b, t, 92, 0.09, 0.8); } iron(b, 0.52, 740, 1.5, 0.34); warm(b, 0.5, [57, 64], 1.5, 0.07, 0.02); } },
  /** Done: coins put down on a table, one after another, and a chord that is pleased but does not make a fuss. */
  jobDone: { len: 4, takes: 1, gap: 0.5, loud: -18, prio: 10, room: 0.45, make(b) { for (let i = 0; i < 5; i++) { const t = 0.1 + i * 0.11 + i * i * 0.008; iron(b, t, 1900 + i * 90, 0.2, 0.4); wood(b, t, 300, 0.05, 0.5); } warm(b, 0.55, [50, 57, 62, 66, 69], 2.9, 0.1, 0.09); } },
  /** Not done: the bar comes down by itself. */
  jobLost: { len: 2.8, takes: 1, gap: 0.5, loud: -20, prio: 10, room: 0.45, make(b) { wood(b, 0, 150, 0.14, 1); thud(b, 0.01, 58, 0.3, 1); warm(b, 0.35, [57, 53, 50], 1.6, 0.1, 0.28); } },
} satisfies Record<string, SoundSpec>;

export const TOLL_SOUNDS = {
  /** A penny on a road. */
  pennyFalls: { len: 0.5, takes: 3, gap: 0.05, loud: -29, prio: 3, make(b) { const f = b.vary(2300, 0.1); iron(b, 0, f, 0.16, 0.7); iron(b, 0.11 + b.rng.next() * 0.03, f * 1.02, 0.12, 0.4); iron(b, 0.19 + b.rng.next() * 0.03, f * 1.03, 0.09, 0.25); } },
  /** Into the gate with it: a hammer, a nail, and it holds again. */
  gateMended: { len: 0.9, takes: 3, gap: 0.08, loud: -22, prio: 6, room: 0.2, make(b) { iron(b, 0, 2100, 0.12, 0.4); wood(b, 0.1, b.vary(260, 0.06), 0.09, 1); iron(b, 0.1, 1250, 0.1, 0.35); warm(b, 0.12, [62, 69], 0.6, 0.06, 0.05); } },
  /** A blow on five bars of oak: the wood, and the latch jumping. */
  gateStruck: { len: 0.7, takes: 4, gap: 0.09, loud: -20, prio: 6, room: 0.25, make(b) { thud(b, 0, b.vary(74, 0.06), 0.14, 1); wood(b, 0.002, b.vary(170, 0.08), 0.12, 0.9); iron(b, 0.05 + b.rng.next() * 0.03, b.vary(880, 0.05), 0.1, 0.25); b.crackle(0.01, 0.14, 6, 0.3); } },
  /** It is down. */
  gateFalls: { len: 2.6, takes: 1, gap: 0.5, loud: -15, prio: 10, room: 0.45, make(b) { b.crackle(0, 0.5, 26, 0.7); for (const [t, f] of [[0, 160], [0.18, 128], [0.42, 105], [0.7, 88]] as const) { wood(b, t, f, 0.18, 0.9); thud(b, t, f * 0.42, 0.22, 0.9); } iron(b, 0.74, 520, 0.7, 0.35); b.noise({ t: 0.7, a: 0.02, d: 0.9, type: 'lp', f0: 900, f1: 260, gain: 0.35 }); } },
} satisfies Record<string, SoundSpec>;

export const QUARRY_SOUNDS = {
  /** A block that has had one more than is good for it. */
  stoneCracks: { len: 0.9, takes: 3, gap: 0.12, loud: -19, prio: 7, room: 0.4, make(b) { stone(b, 0, b.vary(310, 0.08), 1); thud(b, 0, 88, 0.1, 0.8); b.crackle(0.02, 0.4, 16, 0.6); for (let i = 0; i < 4; i++) stone(b, 0.12 + b.rng.next() * 0.45, 700 + b.rng.next() * 700, 0.2); } },
  /** It goes over: half a second of leaning, and then all of it at once. The blow is 0.5 s in. */
  stoneGoes: { len: 2.8, takes: 2, gap: 0.2, loud: -14, prio: 9, room: 0.5, make(b) { b.noise({ a: 0.4, d: 0.12, type: 'bp', f0: 180, f1: 520, q: 1.6, gain: 0.5, flutter: 0.7, rate: 24 }); thud(b, 0.5, 46, 0.42, 1.3); stone(b, 0.5, 190, 1.1); b.noise({ t: 0.5, a: 0.002, d: 0.5, type: 'lp', f0: 1500, f1: 240, gain: 0.8 }); b.scatter(0.55, 1.2, 15, (t, p) => stone(b, t, 380 + b.rng.next() * 900, 0.32 * (1 - p * 0.7))); } },
  /** Something has let go of the rim: grit first, then the air in front of it, then it is there. The blow is 1.3 s in. */
  stoneAbove: { len: 3.2, takes: 1, gap: 0.3, loud: -15, prio: 9, room: 0.5, make(b) { b.scatter(0, 1.1, 14, (t) => stone(b, t, 900 + b.rng.next() * 1400, 0.16)); b.noise({ t: 0.5, a: 0.76, d: 0.05, type: 'bp', f0: 900, f1: 260, q: 1.1, gain: 0.5 }); thud(b, 1.3, 40, 0.5, 1.4); stone(b, 1.3, 150, 1.2); b.noise({ t: 1.3, a: 0.002, d: 0.6, type: 'lp', f0: 1300, f1: 200, gain: 0.8 }); b.scatter(1.36, 0.9, 10, (t, p) => stone(b, t, 420 + b.rng.next() * 700, 0.25 * (1 - p * 0.7))); } },
} satisfies Record<string, SoundSpec>;
