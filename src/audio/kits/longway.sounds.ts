/** What the Long Way Home sounds like (docs/LONGWAY.md): one hum for everybody whose light burns, feet, the post, a light going out, what goes over the narrow places, a door at the end. Baked only for that road. */
import { midi, type Bench } from '../dsp.ts';
import type { SoundSpec } from '../sounds.ts';

const MM = [250, 1000, 2200] as const, OO = [320, 800, 2300] as const, AH = [700, 1150, 2500] as const, EH = [520, 1700, 2500] as const;
const thud = (b: Bench, t: number, f: number, d: number, gain: number) => b.tone({ t, f0: b.vary(f * 2.1), f1: b.vary(f), glide: 0.18, a: 0.001, d, gain });
const wood = (b: Bench, t: number, f: number, d: number, gain: number) => b.modes({ t, f: [b.vary(f, 0.04), f * 2.4, f * 4.1], g: [1, 0.45, 0.2], d, gain });
const creak = (b: Bench, t: number, dur: number, n: number, f: number, up: number, gain: number) => b.scatter(t, dur, n, (at, p) => b.modes({ t: at, f: [f * (1 + p * up), f * 2.6 * (1 + p * up), f * 4.3], g: [1, 0.45, 0.16], d: 0.05, gain: gain * (0.5 + b.rng.next() * 0.5) }));
const glow = (b: Bench, t: number, notes: readonly number[], apart: number, d: number, gain: number) => notes.forEach((n, i) => { for (const s of [0.9985, 1.0015]) b.tone({ t: t + i * apart, a: 0.03, d, f0: midi(n) * s, gain }); b.tone({ t: t + i * apart, a: 0.004, d: d * 0.4, f0: midi(n) * 3.01, gain: gain * 0.14 }); });
/** The pitch the two hums are made at. */
export const HUM_LOW = 54, HUM_HIGH = 66;
const hum = (b: Bench, n: number, buzz: number) => { const f = midi(n); b.throat({ a: 0.08, hold: 0.24, d: 0.5, f0: f * 0.992, f1: f, vowel: MM, vowel2: OO, buzz, air: 0.1, gain: 1 }); b.tone({ a: 0.08, d: 0.6, f0: f, gain: 0.35 }).tone({ a: 0.1, d: 0.5, f0: f * 2.003, gain: 0.09 }); };

export const LONGWAY_SOUNDS = {
  /** One note under somebody's breath: a deep one and a light one, bent to whatever note is wanted. */
  walkHumLow: { len: 1.0, takes: 2, tuned: true, loud: -27, prio: 3, room: 0.4, make(b, k) { hum(b, HUM_LOW, 0.42 + 0.2 * k); } },
  walkHumHigh: { len: 1.0, takes: 2, tuned: true, loud: -28, prio: 3, room: 0.4, make(b, k) { hum(b, HUM_HIGH, 0.3 + 0.2 * k); } },
  /** Somebody else's shoe. */
  walkFoot: { len: 0.22, takes: 6, loud: -35, prio: 1, room: 0.15, make(b) { thud(b, 0, b.vary(92, 0.18), 0.05, 0.8); b.noise({ a: 0.004, d: 0.07, type: 'bp', f0: b.vary(900, 0.3), f1: 500, q: 0.7, gain: 0.5 }); } },
  /** The post turns its arms a little, and the gates are open. */
  postCreaks: { len: 1.9, takes: 2, gap: 0.5, loud: -23, prio: 8, room: 0.4, make(b) { creak(b, 0, 0.75, 22, b.vary(240, 0.1), 0.5, 0.8); wood(b, 0.8, 190, 0.12, 0.9); thud(b, 0.8, 74, 0.12, 0.7); creak(b, 1.0, 0.5, 9, 330, -0.2, 0.35); } },
  /** One of them falls in: a match, and three notes that go up. */
  walkJoins: { len: 2.0, takes: 1, gap: 0.3, loud: -20, prio: 8, room: 0.4, make(b) { b.noise({ a: 0.02, d: 0.16, type: 'bp', f0: 2600, f1: 1200, q: 0.6, gain: 0.6, flutter: 0.6, rate: 40 }); glow(b, 0.1, [62, 66, 69], 0.13, 1.3, 0.14); } },
  /** One breath, and the last two of those notes the other way. */
  walkOut: { len: 2.2, takes: 1, gap: 0.2, loud: -19, prio: 9, room: 0.5, make(b) { b.noise({ a: 0.05, d: 0.34, type: 'bp', f0: 900, f1: 320, q: 0.7, gain: 1 }); glow(b, 0.12, [66, 64, 57], 0.22, 1.2, 0.13); wood(b, 0.6, 150, 0.08, 0.4); } },
  walkAgain: { len: 1.8, takes: 1, gap: 0.2, loud: -20, prio: 8, room: 0.4, make(b) { b.noise({ a: 0.02, d: 0.16, type: 'bp', f0: 2600, f1: 1200, q: 0.6, gain: 0.6, flutter: 0.6, rate: 40 }); glow(b, 0.1, [57, 64, 66], 0.1, 1.1, 0.14); } },
  /** Down, and nobody hurt. */
  walkDucks: { len: 0.5, takes: 3, gap: 0.1, loud: -26, prio: 5, room: 0.2, make(b) { b.noise({ a: 0.02, d: 0.14, type: 'bp', f0: 1500, f1: 600, q: 0.6, gain: 0.8, flutter: 0.5, rate: 30 }); thud(b, 0.12, 80, 0.08, 0.7); } },
  /** She sits, and the bench says what it thinks of that. */
  benchSits: { len: 1.6, takes: 1, gap: 0.5, loud: -22, prio: 7, room: 0.25, make(b) { creak(b, 0, 0.4, 9, 210, -0.3, 0.8); wood(b, 0.32, 140, 0.12, 0.8); b.noise({ t: 0.4, a: 0.3, d: 0.7, type: 'bp', f0: 700, f1: 420, q: 0.7, gain: 0.35 }); glow(b, 0.5, [57, 62], 0.05, 0.9, 0.08); } },
  /** Over the side of the cart, and the penny into the other hand. */
  cartSells: { len: 1.0, takes: 1, gap: 0.2, loud: -21, prio: 7, room: 0.2, make(b) { wood(b, 0, 220, 0.09, 1); for (const [t, f] of [[0.18, 1900], [0.27, 2050], [0.38, 1980]] as const) b.modes({ t, f: [f, f * 1.52, f * 2.71], g: [1, 0.6, 0.3], d: 0.16, gain: 0.35 }); } },
  /** Two seconds of oak on stones. */
  barrelRolls: { len: 2.6, takes: 3, gap: 0.1, loud: -20, prio: 6, room: 0.35, make(b) { b.noise({ a: 0.25, hold: 1.2, d: 1.1, type: 'lp', f0: 150, f1: 240, f2: 130, gain: 1.1, flutter: 0.7, rate: 9 }); for (let t = 0.1; t < 2.1; t += 0.19 + b.rng.next() * 0.05) { const k = Math.sin(t / 2.2 * 3.14); wood(b, t, b.vary(118, 0.1), 0.09, 0.75 * k); thud(b, t, 56, 0.08, 0.6 * k); } } },
  /** A bell on a strap, feet, and an opinion. */
  sheepPass: { len: 2.2, takes: 3, gap: 0.1, loud: -22, prio: 6, room: 0.3, make(b, k) { b.scatter(0, 1.7, 26, (t) => thud(b, t, b.vary(130, 0.2), 0.03, 0.4)); for (const t of [0.1, 0.52, 0.8, 1.3]) b.modes({ t, f: [620, 1010, 1730], g: [1, 0.7, 0.3], d: 0.16, gain: 0.3 }); b.throat({ t: 0.35 + 0.2 * k, a: 0.05, hold: 0.3, d: 0.3, f0: 260 - 30 * k, f1: 205 - 20 * k, vowel: EH, vowel2: AH, buzz: 0.9, air: 0.25, gain: 0.8 }); } },
  /** Over the planks, under them, and gone. */
  tideWashes: { len: 2.6, takes: 3, gap: 0.1, loud: -21, prio: 6, room: 0.3, make(b) { b.noise({ a: 0.7, hold: 0.3, d: 1.5, type: 'bp', f0: 380, f1: 1300, f2: 520, q: 0.5, gain: 1, flutter: 0.5, rate: 14 }).noise({ a: 0.6, d: 1.4, type: 'lp', f0: 110, f1: 180, gain: 0.8 }); b.scatter(0.7, 1.5, 24, (t) => { const f = 400 + b.rng.next() * 900; b.tone({ t, a: 0.002, d: 0.05, f0: f, f1: f * 1.7, glide: 0.9, gain: 0.1 }); }); } },
  /** It has been told where the lights are: first far off, then through them. */
  gustComes: { len: 3.4, takes: 1, gap: 1, loud: -19, prio: 9, room: 0.5, make(b) { b.noise({ a: 2.2, d: 1.1, type: 'bp', f0: 260, f1: 520, f2: 1100, q: 1.4, gain: 1, flutter: 0.4, rate: 7 }); b.tone({ a: 2, d: 1, f0: 180, f1: 330, glide: 2.6, vib: 0.02, vibRate: 3, gain: 0.1 }); } },
  gustGoes: { len: 2.6, takes: 1, gap: 1, loud: -16, prio: 9, room: 0.5, make(b) { b.noise({ a: 0.12, hold: 0.3, d: 2, type: 'bp', f0: 1300, f1: 700, f2: 260, q: 0.6, gain: 1.2, flutter: 0.6, rate: 13 }).noise({ a: 0.08, d: 0.9, type: 'lp', f0: 160, f1: 90, gain: 1 }); } },
  /** A latch, a hinge, and for as long as it is open a kitchen: a pan, two people, a chair. Then it is shut. */
  doorHome: { len: 3.2, takes: 3, gap: 0.2, loud: -18, prio: 9, room: 0.35, make(b, k) {
    b.modes({ f: [1100, 1720, 2900], g: [1, 0.6, 0.3], d: 0.07, gain: 0.5 }); wood(b, 0.03, 210, 0.07, 0.8); creak(b, 0.1, 0.5, 12, 300 - 40 * k, 0.4, 0.45);
    glow(b, 0.35, [[62, 66, 69], [57, 62, 66], [64, 69, 73]][k]!, 0.06, 1.7, 0.09); b.modes({ t: 0.8, f: [840, 1330, 2210], g: [1, 0.6, 0.3], d: 0.22, gain: 0.16 });
    b.throat({ t: 0.7, a: 0.04, hold: 0.12, d: 0.22, f0: 205 - 45 * k, f1: 230 - 45 * k, vowel: AH, vowel2: OO, buzz: 0.4, air: 0.4, gain: 0.4 }); b.throat({ t: 1.05, a: 0.04, hold: 0.16, d: 0.3, f0: 150 + 40 * k, f1: 128 + 40 * k, vowel: EH, vowel2: AH, buzz: 0.4, air: 0.4, gain: 0.35 });
    wood(b, 2.1, 150, 0.14, 1); thud(b, 2.1, 66, 0.16, 0.9); b.modes({ t: 2.16, f: [980, 1500], g: [1, 0.5], d: 0.05, gain: 0.3 });
  } },
} satisfies Record<string, SoundSpec>;
