import type { Bench } from '../dsp.ts';
import type { SoundSpec } from '../sounds.ts';

/** Knuckles on a door that somebody has already heard you coming up to: oak, and the room behind it. */
const door = (b: Bench, t: number, gain: number) => b
  .tone({ t, f0: b.vary(230, 0.04), f1: b.vary(96, 0.04), glide: 0.12, a: 0.001, d: 0.13, gain })
  .modes({ t, f: [162, 247, 391, 610, 905], g: [1, 0.7, 0.45, 0.26, 0.12], d: [0.16, 0.12, 0.08, 0.05, 0.035], gain: gain * 0.6, spread: 0.02 })
  .noise({ t, a: 0.0006, d: 0.028, type: 'bp', f0: 1500, f1: 700, q: 0.9, gain: gain * 0.55 });
/** One slow boot, heel and then sole, on stone. */
const boot = (b: Bench, t: number, gain: number) => b
  .tone({ t, f0: b.vary(150, 0.12), f1: b.vary(62, 0.1), glide: 0.2, a: 0.002, d: 0.1, gain })
  .noise({ t, a: 0.002, d: 0.05, type: 'bp', f0: b.vary(900, 0.15), f1: 480, q: 0.8, gain: gain * 0.6 })
  .noise({ t: t + 0.055, a: 0.008, d: 0.07, type: 'lp', f0: 620, f1: 260, gain: gain * 0.5 });
/** Iron on flags. */
const hoof = (b: Bench, t: number, gain: number) => b
  .modes({ t, f: [b.vary(640, 0.08), 1330, 2280, 3150], g: [1, 0.6, 0.34, 0.2], d: [0.05, 0.035, 0.025, 0.02], gain: gain * 0.55, spread: 0.05 })
  .tone({ t, f0: b.vary(190, 0.1), f1: 58, glide: 0.2, a: 0.001, d: 0.12, gain })
  .noise({ t, a: 0.0008, d: 0.035, type: 'bp', f0: 1200, f1: 600, q: 0.7, gain: gain * 0.5 });
const air = (b: Bench, t: number, a: number, d: number, f: number, gain: number) => b.noise({ t, a, d, type: 'bp', f0: f * 0.6, f1: f * 1.5, f2: f * 0.7, q: 1.1, gain });

/** The Bidder's own sounds. Names begin with 'bidder'. */
export const BIDDER_SOUNDS = {
  /** The staff through the air, with its ribbons after it. */
  bidderSwing: { len: 0.45, takes: 3, loud: -28, prio: 5, room: 0.12, make(b) { air(b, 0, 0.1, 0.16, 480, 1); b.noise({ t: 0.08, a: 0.08, d: 0.2, type: 'hp', f0: 2600, f1: 1700, gain: 0.16, flutter: 0.9, rate: 34 }); } },
  /** One knock. It lands on whoever was meant. */
  bidderKnock: { len: 0.4, takes: 4, loud: -21, prio: 6, room: 0.22, make(b) { door(b, 0, 1); } },
  bidderShove: { len: 0.55, takes: 3, loud: -18, prio: 6, room: 0.25, make(b) { door(b, 0, 1.2); b.tone({ a: 0.002, d: 0.24, f0: 110, f1: 44, glide: 0.3, gain: 1 }).noise({ a: 0.004, d: 0.14, type: 'lp', f0: 800, f1: 220, gain: 0.7 }); } },
  /** Three knocks at a door. You know who it is, and what about. */
  bidderAsk: { len: 0.95, takes: 2, loud: -18, prio: 7, room: 0.5, make(b) { door(b, 0, 1); door(b, 0.13, 0.9); door(b, 0.28, 1.1); } },
  /** Somebody steps out: two slow boots, and his coat. */
  bidderCome: { len: 0.95, takes: 4, gap: 0.05, loud: -25, prio: 5, room: 0.4, make(b) { b.noise({ a: 0.18, d: 0.3, type: 'lp', f0: 420, f1: 700, f2: 260, gain: 0.5, flutter: 0.4, rate: 9 }); boot(b, 0.1, 1); boot(b, 0.47, 0.8); } },
  /** And goes. */
  bidderGo: { len: 0.8, takes: 3, gap: 0.05, loud: -30, prio: 3, room: 0.5, make(b) { boot(b, 0, 0.6); b.noise({ a: 0.12, d: 0.5, type: 'lp', f0: 520, f1: 240, gain: 0.6 }); } },
  /** He sits down first, as a big man does. */
  bidderFell: { len: 1.2, takes: 3, gap: 0.06, loud: -22, prio: 5, room: 0.45, make(b) { b.throat({ a: 0.06, d: 0.5, f0: b.vary(96), f1: 70, vowel: [430, 780, 2350], vowel2: [320, 680, 2250], buzz: 0.2, air: 0.8, gain: 0.8 }); b.tone({ t: 0.24, a: 0.003, d: 0.22, f0: 98, f1: 40, glide: 0.3, gain: 1.1 }).noise({ t: 0.24, a: 0.004, d: 0.16, type: 'lp', f0: 520, f1: 200, gain: 0.7 }); } },
  /** A whole room breathes in, and up it goes. */
  bidderNod: { len: 0.6, takes: 2, loud: -24, prio: 6, room: 0.3, make(b) { [0, 0.05, 0.11, 0.15, 0.2, 0.26].forEach((t) => boot(b, t, 0.7)); b.noise({ a: 0.24, d: 0.18, type: 'bp', f0: 700, f1: 1200, q: 0.9, gain: 0.45 }); } },
  bidderHeave: { len: 1.3, takes: 2, loud: -14, prio: 8, room: 0.45, make(b) {
    b.tone({ a: 0.002, d: 0.42, f0: 130, f1: 38, glide: 0.25, gain: 1.5 }).noise({ a: 0.002, d: 0.24, type: 'lp', f0: 1600, f1: 300, gain: 1.1 });
    for (const f of [88, 104, 117]) b.throat({ t: 0.01, a: 0.03, d: 0.32, f0: b.vary(f), f1: f * 0.8, vowel: [430, 780, 2350], vowel2: [640, 1090, 2400], buzz: 0.35, air: 0.55, gain: 0.45 });
    b.crumbs(0.06, 0.8, 22, 0.5).drive(1.5); } },
  /** They come in close. Boots, all together. */
  bidderRanks: { len: 1, takes: 2, loud: -18, prio: 7, room: 0.4, make(b) { for (const t of [0, 0.32]) for (let i = 0; i < 4; i++) boot(b, t + b.rng.next() * 0.022, 0.8); door(b, 0.33, 0.5); } },
  bidderHorse: { len: 2.1, takes: 2, loud: -13, prio: 8, room: 0.5, make(b) {
    // Four beats to a stride, coming up from behind and going off the other side.
    for (let s = 0; s < 4; s++) { const k = [0.55, 1.2, 1, 0.5][s]!; [0, 0.075, 0.15, 0.2].forEach((t) => hoof(b, 0.08 + s * 0.3 + t + b.rng.next() * 0.008, k)); }
    b.throat({ t: 0.05, a: 0.03, d: 0.4, f0: b.vary(410), f1: 250, vowel: [520, 1650, 2450], vowel2: [430, 780, 2350], buzz: 0.6, air: 0.7, rough: 0.5, roughRate: 24, gain: 0.45 });
    b.noise({ a: 0.35, hold: 0.2, d: 0.8, type: 'lp', f0: 220, f1: 420, f2: 180, gain: 0.8, flutter: 0.5, rate: 13 }).links(0.1, 1.1, 14, 0.12, 0.3); } },
  bidderTrample: { len: 0.45, takes: 3, gap: 0.04, loud: -17, prio: 7, room: 0.25, make(b) { hoof(b, 0, 1); hoof(b, 0.06, 0.7); b.noise({ a: 0.002, d: 0.12, type: 'lp', f0: 900, f1: 260, gain: 0.9 }).drive(1.4); } },
  /** At every door there is. */
  bidderVillage: { len: 3.4, takes: 1, loud: -13, prio: 9, room: 0.7, make(b) {
    for (let i = 0; i < 3; i++) { const t = i * 0.19; door(b, t, 1.3); door(b, t + 0.03, 0.6); door(b, t + 0.055, 0.45); }
    b.tone({ t: 0.38, a: 0.004, d: 1.1, f0: 92, f1: 36, glide: 0.3, gain: 1.2 });
    for (let i = 0; i < 26; i++) boot(b, 0.62 + Math.floor(i / 5) * 0.36 + b.rng.next() * 0.05, 0.55);
    for (const f of [98, 146.8, 196, 220]) for (const s of [0.997, 1.003]) b.tone({ t: 0.5, a: 0.5, hold: 0.5, d: 1.7, f0: f * s, gain: 0.07 }); } },
  /** Excuse me. */
  bidderPass: { len: 0.6, takes: 3, loud: -24, prio: 6, room: 0.2, make(b) { air(b, 0, 0.05, 0.2, 700, 1); boot(b, 0.02, 0.5); boot(b, 0.15, 0.6); b.noise({ t: 0.03, a: 0.06, d: 0.24, type: 'hp', f0: 2400, gain: 0.12, flutter: 0.9, rate: 28 }); } },
} satisfies Record<string, SoundSpec>;
