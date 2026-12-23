import type { Bench } from '../dsp.ts';
import type { SoundSpec } from '../sounds.ts';

/** Blackthorn on wax: hard, dry, with no ring to it. */
const stick = (b: Bench, t: number, gain: number) => b
  .modes({ t, f: [b.vary(310, 0.05), 742, 1290, 2150], g: [1, 0.55, 0.3, 0.14], d: [0.07, 0.045, 0.03, 0.02], gain: gain * 0.7, spread: 0.04 })
  .noise({ t, a: 0.0008, d: 0.03, type: 'bp', f0: 1800, f1: 800, q: 0.8, gain: gain * 0.6 })
  .tone({ t, a: 0.001, d: 0.08, f0: b.vary(170, 0.06), f1: 78, glide: 0.15, gain: gain * 0.7 });
/** Maple, as wide as two hands. */
const wood = (b: Bench, t: number, f: number, gain: number) => b.modes({ t, f: [f, f * 2.41, f * 4.1, f * 6.2], g: [1, 0.45, 0.2, 0.1], d: [0.2, 0.11, 0.06, 0.04], gain, spread: 0.02 }).noise({ t, a: 0.0008, d: 0.02, type: 'bp', f0: f * 5, q: 0.8, gain: gain * 0.3 });
/** A crust breaking. */
const crust = (b: Bench, t: number, dur: number, n: number, gain: number) => { b.scatter(t, dur, n, (at) => { b.noise({ t: at, a: 0.0005, d: 0.012 + b.rng.next() * 0.018, type: 'bp', f0: b.vary(2100, 0.4), q: 1.6, gain: gain * (0.4 + b.rng.next() * 0.6) }); }, 1.6); return b; };
/** One swallow, with the mouth shut: low, round, over at once. */
const swallow = (b: Bench, t: number, gain: number) => b.tone({ t, a: 0.012, d: 0.1, f0: b.vary(210, 0.05), f1: 105, glide: 0.5, gain }).tone({ t: t + 0.085, a: 0.008, d: 0.09, f0: 125, f1: 190, glide: 0.4, gain: gain * 0.5 });
const cup = (b: Bench, t: number, gain: number) => b.modes({ t, f: [b.vary(1180, 0.12), b.vary(2570, 0.06), 4100], g: [1, 0.5, 0.25], d: [0.16, 0.1, 0.05], gain, spread: 0.03 });
const air = (b: Bench, t: number, a: number, d: number, f: number, gain: number) => b.noise({ t, a, d, type: 'bp', f0: f * 0.6, f1: f * 1.5, f2: f * 0.7, q: 1.1, gain });

/** The Sin-Eater's own sounds: bread, wood, pewter, and a cloak too warm for the time of year. Names begin with 'eater'. */
export const EATER_SOUNDS = {
  eaterSwing: { len: 0.4, takes: 3, loud: -28, prio: 5, room: 0.12, make(b) { air(b, 0, 0.09, 0.15, 520, 1); b.noise({ t: 0.05, a: 0.07, d: 0.18, type: 'lp', f0: 700, f1: 300, gain: 0.3, flutter: 0.6, rate: 17 }); } },
  eaterTap: { len: 0.32, takes: 4, loud: -21, prio: 6, room: 0.2, make(b) { stick(b, 0, 1); } },
  /** The heavy one, and what comes of it. */
  eaterGrace: { len: 0.7, takes: 3, loud: -18, prio: 6, room: 0.25, make(b) { stick(b, 0, 1.2); b.tone({ a: 0.002, d: 0.22, f0: 104, f1: 42, glide: 0.3, gain: 1 }); swallow(b, 0.16, 0.4); } },
  /** One more in the bowl. Heard often, so it is hardly there. */
  eaterSin: { len: 0.42, takes: 4, gap: 0.07, loud: -27, prio: 4, room: 0.25, make(b) { wood(b, 0, b.vary(236, 0.07), 0.8); swallow(b, 0.05, 0.6); } },
  eaterCrust: { len: 0.5, takes: 3, loud: -23, prio: 6, room: 0.15, make(b) { crust(b, 0, 0.1, 10, 1); air(b, 0.06, 0.06, 0.2, 800, 0.8); } },
  eaterBreak: { len: 0.4, takes: 4, gap: 0.05, loud: -21, prio: 5, room: 0.2, make(b) { crust(b, 0, 0.16, 26, 1); b.tone({ a: 0.001, d: 0.07, f0: 190, f1: 90, glide: 0.2, gain: 0.8 }); } },
  /** The bowl goes out, and the whole room leans over. */
  eaterBowl: { len: 1.1, takes: 2, loud: -19, prio: 7, room: 0.4, make(b) { wood(b, 0, 176, 1); b.noise({ t: 0.04, a: 0.5, d: 0.1, type: 'bp', f0: 260, f1: 900, q: 1.4, gain: 0.9, flutter: 0.3, rate: 8 }); for (const f of [98, 147]) b.tone({ t: 0.05, a: 0.42, d: 0.2, f0: f, f1: f * 1.06, glide: 0.6, gain: 0.24 }); } },
  eaterDrunk: { len: 0.95, takes: 2, loud: -16, prio: 7, room: 0.35, make(b) { swallow(b, 0, 1.1); swallow(b, 0.2, 0.9); b.tone({ a: 0.003, d: 0.3, f0: 96, f1: 40, glide: 0.3, gain: 1 }); wood(b, 0.44, 150, 0.7); } },
  eaterLoaf: { len: 0.7, takes: 3, loud: -20, prio: 6, room: 0.3, make(b) { b.tone({ a: 0.002, d: 0.2, f0: 120, f1: 46, glide: 0.25, gain: 1.2 }).noise({ a: 0.003, d: 0.12, type: 'lp', f0: 700, f1: 200, gain: 0.8 }); crust(b, 0.02, 0.2, 8, 0.4); } },
  /** Somebody has it now. */
  eaterCarry: { len: 0.6, takes: 3, gap: 0.08, loud: -26, prio: 4, room: 0.3, make(b) { b.throat({ a: 0.06, d: 0.3, f0: b.vary(118), f1: 92, vowel: [320, 680, 2250], vowel2: [430, 780, 2350], buzz: 0.15, air: 0.9, gain: 0.9 }); } },
  /** A pewter lid, over the head. */
  eaterLid: { len: 1.2, takes: 2, loud: -18, prio: 7, room: 0.4, make(b) { b.modes({ f: [214, 497, 861, 1330, 2010], g: [1, 0.6, 0.42, 0.25, 0.14], d: [0.6, 0.42, 0.28, 0.16, 0.1], gain: 0.8, spread: 0.02 }); b.tone({ a: 0.003, d: 0.2, f0: 110, f1: 60, glide: 0.3, gain: 0.8 }); } },
  eaterKept: { len: 0.4, takes: 4, gap: 0.04, loud: -20, prio: 6, room: 0.25, make(b) { b.modes({ f: [b.vary(268, 0.05), 611, 1080, 1720], g: [1, 0.6, 0.4, 0.2], d: [0.18, 0.12, 0.08, 0.05], gain: 0.9, spread: 0.03 }).noise({ a: 0.001, d: 0.03, type: 'bp', f0: 1400, q: 0.8, gain: 0.5 }); } },
  /** And all of it back. */
  eaterBack: { len: 1.6, takes: 2, loud: -13, prio: 8, room: 0.5, make(b) { b.modes({ f: [151, 352, 610, 944, 1420], g: [1, 0.7, 0.5, 0.3, 0.2], d: [0.9, 0.6, 0.4, 0.24, 0.14], gain: 0.9, spread: 0.03 }); b.tone({ a: 0.002, d: 0.6, f0: 104, f1: 34, glide: 0.3, gain: 1.5 }).noise({ a: 0.004, d: 0.5, type: 'lp', f0: 1500, f1: 180, gain: 1.1 }).drive(1.5); } },
  /** A cloth, a hundred plates, and all the chairs pulled in. */
  eaterLaid: { len: 2.2, takes: 1, loud: -14, prio: 9, room: 0.55, make(b) {
    b.noise({ a: 0.1, d: 0.35, type: 'bp', f0: 500, f1: 1500, f2: 400, q: 0.7, gain: 0.8, flutter: 0.5, rate: 12 });
    b.tone({ t: 0.32, a: 0.003, d: 0.5, f0: 98, f1: 38, glide: 0.3, gain: 1.3 }).noise({ t: 0.32, a: 0.003, d: 0.2, type: 'lp', f0: 900, f1: 220, gain: 0.8 });
    b.scatter(0.36, 0.7, 24, (t) => { cup(b, t, 0.12 + b.rng.next() * 0.12); });
    for (let i = 0; i < 6; i++) b.noise({ t: 0.5 + i * 0.08 + b.rng.next() * 0.05, a: 0.03, d: 0.12, type: 'bp', f0: b.vary(320, 0.3), f1: 240, q: 2.4, gain: 0.45, flutter: 0.8, rate: 60 }); } },
  /** It is all gone. Then it is quiet. */
  eaterDined: { len: 2.8, takes: 1, loud: -11, prio: 9, room: 0.7, make(b) {
    b.tone({ a: 0.002, d: 1.2, f0: 88, f1: 29, glide: 0.3, gain: 1.7 }).noise({ a: 0.003, d: 0.6, type: 'lp', f0: 1800, f1: 160, gain: 1.2 });
    b.scatter(0.01, 0.45, 36, (t) => { cup(b, t, 0.1 + b.rng.next() * 0.16); }, 1.8); crust(b, 0, 0.3, 30, 0.6); b.drive(1.5);
    for (const f of [73.4, 110, 146.8]) b.tone({ t: 0.25, a: 0.4, hold: 0.3, d: 1.5, f0: f, gain: 0.09 }); } },
  /** Pushed back from the table. */
  eaterLeave: { len: 0.7, takes: 3, loud: -23, prio: 6, room: 0.25, make(b) { b.noise({ a: 0.02, d: 0.13, type: 'bp', f0: 290, f1: 420, q: 2.6, gain: 1, flutter: 0.9, rate: 70 }); stick(b, 0.2, 0.7); wood(b, 0.27, 198, 0.4); air(b, 0.02, 0.06, 0.2, 620, 0.6); } },
  eaterChairHit: { len: 0.35, takes: 3, gap: 0.05, loud: -25, prio: 3, room: 0.2, make(b) { wood(b, 0, b.vary(205, 0.1), 1); stick(b, 0, 0.4); } },
  eaterChairGoes: { len: 0.7, takes: 3, gap: 0.06, loud: -23, prio: 4, room: 0.3, make(b) { b.scatter(0, 0.18, 6, (t) => { stick(b, t, 0.3 + b.rng.next() * 0.5); }, 1.3); wood(b, 0.02, 170, 0.7); } },
} satisfies Record<string, SoundSpec>;
