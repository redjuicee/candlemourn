import type { Bench } from '../dsp.ts';
import type { SoundSpec } from '../sounds.ts';

/** Wings: many small saws about the pitch bees keep, each drifting on its own, and the air they push. `n` of them make it thick. */
const wings = (b: Bench, t: number, n: number, f: number, a: number, hold: number, d: number, gain: number, f1 = f) => {
  for (let i = 0; i < n; i++) { const k = b.vary(1, 0.07) * (i % 5 === 4 ? 0.5 : 1); b.tone({ t: t + b.rng.next() * a * 0.5, a, hold, d, f0: f * k, f1: f1 * k, glide: 0.9, shape: i % 2 ? 'saw' : 'tri', vib: 0.018 + b.rng.next() * 0.02, vibRate: 5 + b.rng.next() * 13, gain: gain / Math.sqrt(n) }); }
  return b.noise({ t, a, hold, d, type: 'bp', f0: f * 8, f1: f1 * 9, q: 0.9, gain: gain * 0.28, flutter: 0.8, rate: 26 });
};
/** An iron key on a door that somebody is behind. */
const onWood = (b: Bench, t: number, f: number, gain: number) => b.modes({ t, f: [f, f * 2.21, f * 3.62, f * 5.3], g: [1, 0.62, 0.34, 0.16], d: [0.085, 0.055, 0.035, 0.02], gain, spread: 0.03 })
  .tone({ t, a: 0.001, d: 0.09, f0: f * 0.62, f1: f * 0.36, glide: 0.2, gain: gain * 0.8 }).noise({ t, a: 0.0005, d: 0.012, type: 'bp', f0: 2700, q: 0.8, gain: gain * 0.5 }).modes({ t: t + 0.002, f: [3260, 5140], d: 0.05, gain: gain * 0.07 });
const straw = (b: Bench, t: number, d: number, n: number, gain: number) => b.scatter(t, d, n, (s, p) => b.noise({ t: s, a: 0.001, d: 0.012 + b.rng.next() * 0.03, type: 'bp', f0: 1700 + b.rng.next() * 3000, q: 1.6, gain: gain * (0.3 + b.rng.next() * 0.7) * (1 - p * 0.6) }));
/** Something thick letting go of something else, a little at a time. */
const sticky = (b: Bench, t: number, d: number, n: number, gain: number) => b.scatter(t, d, n, (s, p) => { const f = 190 + b.rng.next() * 260; b.tone({ t: s, a: 0.012, d: 0.05 + b.rng.next() * 0.06, f0: f, f1: f * (1.5 + b.rng.next()), glide: 0.9, gain: gain * (0.3 + 0.7 * b.rng.next()) * (1 - p * 0.5) }); });

/** The Teller's own sounds. Names begin with 'teller'. */
export const TELLER_SOUNDS = {
  tellerKnock: { len: 0.4, takes: 4, loud: -22, prio: 5, room: 0.3, make(b) { onWood(b, 0, b.vary(205, 0.05), 1); wings(b, 0.02, 3, 235, 0.03, 0.05, 0.22, 0.13, 330); } },
  tellerKnockLast: { len: 0.7, takes: 3, loud: -18, prio: 6, room: 0.45, make(b) { onWood(b, 0, b.vary(148, 0.04), 1.2); onWood(b, 0.004, 236, 0.4); b.noise({ a: 0.002, d: 0.12, type: 'lp', f0: 500, f1: 180, gain: 0.7 }); wings(b, 0.02, 7, 225, 0.04, 0.1, 0.4, 0.22, 345).drive(1.2); } },
  /** One sting among many: a prick and a short angry buzz. */
  tellerPrick: { len: 0.16, takes: 4, gap: 0.09, loud: -36, prio: 1, make(b) { b.tone({ a: 0.004, d: 0.1, f0: b.vary(330, 0.15), f1: 210, glide: 0.8, shape: 'saw', gain: 0.5 }).noise({ a: 0.001, d: 0.02, type: 'bp', f0: 3600, q: 1, gain: 0.5 }).filter('lp', 2600); } },
  /** The bellows: leather, then a soft round breath of smoke. */
  tellerPuff: { len: 0.9, takes: 3, loud: -23, prio: 5, room: 0.25, make(b) {
    b.noise({ a: 0.05, d: 0.09, type: 'bp', f0: 820, f1: 560, q: 5, gain: 0.35, flutter: 0.7, rate: 60 });
    b.noise({ t: 0.06, a: 0.03, d: 0.3, type: 'bp', f0: 340, f1: 720, f2: 260, q: 0.7, gain: 1 }).noise({ t: 0.08, a: 0.06, d: 0.62, type: 'lp', f0: 1500, f1: 420, gain: 0.5, flutter: 0.4, rate: 9 }); } },
  tellerSkep: { len: 1.2, takes: 2, loud: -20, prio: 6, room: 0.25, make(b) { b.tone({ a: 0.001, d: 0.14, f0: 150, f1: 68, glide: 0.2, gain: 1 }).noise({ a: 0.002, d: 0.11, type: 'lp', f0: 900, f1: 300, gain: 0.7 }); straw(b, 0, 0.3, 18, 0.5); wings(b, 0.12, 8, 170, 0.22, 0.15, 0.6, 0.5, 232); } },
  tellerSkepGone: { len: 0.8, takes: 2, loud: -28, prio: 3, room: 0.25, make(b) { straw(b, 0, 0.45, 26, 0.7); b.noise({ a: 0.02, d: 0.25, type: 'lp', f0: 520, f1: 200, gain: 0.6 }); wings(b, 0.03, 5, 230, 0.08, 0.05, 0.5, 0.3, 330); } },
  tellerThrow: { len: 0.4, takes: 3, loud: -28, prio: 4, room: 0.1, make(b) { b.noise({ a: 0.1, d: 0.22, type: 'bp', f0: 300, f1: 760, f2: 380, q: 1.4, gain: 1 }); sticky(b, 0, 0.12, 3, 0.5); } },
  /** A comb breaking open on stone: wax cracks, then something heavy and sweet that will not stop spreading. */
  tellerHoney: { len: 1.6, takes: 3, loud: -20, prio: 6, room: 0.25, make(b) {
    b.tone({ a: 0.001, d: 0.12, f0: 210, f1: 92, glide: 0.2, gain: 0.9 }).crumbs(0, 0.13, 16, 0.6).noise({ a: 0.003, d: 0.16, type: 'lp', f0: 1500, f1: 380, gain: 1 });
    b.noise({ t: 0.06, a: 0.1, d: 0.9, type: 'bp', f0: 420, f1: 260, q: 2.2, gain: 0.55, flutter: 0.75, rate: 12 }); sticky(b, 0.08, 1.1, 20, 0.42); } },
  /** The ribbon pulled tight, and the whole swarm turning to look. */
  tellerRibbon: { len: 1.2, takes: 2, loud: -20, prio: 6, room: 0.3, make(b) { b.noise({ a: 0.05, d: 0.08, type: 'bp', f0: 900, f1: 2800, q: 1.2, gain: 0.8 }).noise({ t: 0.09, a: 0.0006, d: 0.03, type: 'hp', f0: 1500, gain: 0.8 }); wings(b, 0.05, 11, 205, 0.12, 0.25, 0.6, 0.75, 300).drive(1.4); } },
  tellerRibbonOn: { len: 0.7, takes: 3, gap: 0.12, loud: -25, prio: 4, room: 0.3, make(b) { wings(b, 0, 7, 330, 0.03, 0.08, 0.45, 0.7, 215); } },
  tellerDrift: { len: 0.75, takes: 3, loud: -21, prio: 6, room: 0.2, make(b) { b.noise({ a: 0.05, d: 0.34, type: 'bp', f0: 420, f1: 1500, f2: 480, q: 0.9, gain: 0.8, flutter: 0.6, rate: 44 }); wings(b, 0, 10, 210, 0.05, 0.12, 0.4, 0.75, 320).drive(1.3); } },
  /** She asks for her: everything holds its breath, and one long note comes up from under the floor. */
  tellerAsk: { len: 0.8, takes: 1, loud: -21, prio: 8, room: 0.35, make(b) { wings(b, 0, 9, 118, 0.5, 0.05, 0.2, 0.7, 236); b.tone({ a: 0.5, d: 0.25, f0: 59, f1: 118, glide: 1, shape: 'tri', gain: 0.6 }); } },
  /** Three seconds that climb. The last sting falls at 3.0. */
  tellerQueen: { len: 3.9, takes: 1, loud: -14, prio: 9, room: 0.5, make(b) {
    b.tone({ a: 0.002, d: 0.5, f0: 130, f1: 48, glide: 0.3, gain: 1 });
    for (let i = 0; i < 6; i++) wings(b, i * 0.42, 6, 196 + i * 13, 0.5, Math.max(0.1, 2.35 - i * 0.42), 0.28, 0.24 + i * 0.075, 236 + i * 20);
    // Her own note over all the others: queens pipe.
    for (const s of [0.996, 1.004]) b.tone({ t: 0.35, a: 0.5, hold: 1.9, d: 0.5, f0: 392 * s, f1: 440 * s, glide: 1, shape: 'tri', vib: 0.006, vibRate: 6, gain: 0.16 });
    b.drive(1.5).tone({ t: 3, a: 0.002, d: 0.5, f0: 160, f1: 44, glide: 0.3, gain: 1.5 }).noise({ t: 3, a: 0.002, d: 0.4, type: 'bp', f0: 1400, f1: 500, q: 0.6, gain: 1.1, flutter: 0.5, rate: 40 }); } },
  /** The air about her while they are out. Two loops: a few of them, and very many. */
  tellerFew: { len: 3.2, takes: 1, loud: -36, prio: 3, room: 0.15, loop: 0.6, make(b) { wings(b, -0.2, 5, 228, 0.05, 3.4, 0.1, 0.8); b.filter('lp', 1900); } },
  tellerMany: { len: 3.6, takes: 1, loud: -28, prio: 4, room: 0.3, loop: 0.7, make(b) { wings(b, -0.2, 16, 214, 0.05, 3.9, 0.1, 1); b.noise({ a: 0.01, hold: 3.6, d: 0.1, type: 'lp', f0: 300, gain: 0.3, flutter: 0.7, rate: 7 }).filter('lp', 2400).drive(1.2); } },
} satisfies Record<string, SoundSpec>;
