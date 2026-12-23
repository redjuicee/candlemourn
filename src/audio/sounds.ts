/**
 * Every effect in the game as a short recipe. Nothing here plays anything: `bake` returns samples.
 * `loud` is the loudest 50 ms in dBFS after baking, so the balance of the whole game reads down one column.
 */
import { BIDDER_SOUNDS } from './kits/bidder.sounds.ts';
import { EATER_SOUNDS } from './kits/eater.sounds.ts';
import { FARTHING_SOUNDS } from './kits/farthing.sounds.ts';
import { FIELD_SOUNDS } from './kits/field.sounds.ts';
import { MOMENT_SOUNDS, NIGHTS_SOUNDS } from './kits/nights.sounds.ts';
import { RINGER_SOUNDS } from './kits/ringer.sounds.ts';
import { JobId } from '../game/data/jobs.ts';
import { GATE_SOUNDS, ORCHARD_SOUNDS } from './kits/jobs.sounds.ts';
import { NOTICE_SOUNDS } from './kits/notice.sounds.ts';
import { LONGWAY_SOUNDS } from './kits/longway.sounds.ts';
import { SCHOOL_SOUNDS } from './kits/school.sounds.ts';
import { SNOW_SOUNDS } from './kits/snow.sounds.ts';
import { SEXTON_SOUNDS } from './kits/sexton.sounds.ts';
import { QUARRY_SOUNDS, TOLL_SOUNDS, WORK_SOUNDS } from './kits/work.sounds.ts';
import { SMALL_SOUNDS } from './kits/small.sounds.ts';
import { TELLER_SOUNDS } from './kits/teller.sounds.ts';
import { WEIR_SOUNDS } from './kits/weir.sounds.ts';
import { Bench, blown, bowed, finish, hum, midi, plucked, roomImpulse } from './dsp.ts';

export interface SoundSpec {
  /** Seconds. */
  len: number;
  /** Different takes of it. */
  takes: number;
  loud: number;
  /** 0 to 9: what may push what out when every voice is busy. */
  prio: number;
  /** Share sent to the room's echo. */
  room?: number;
  /** Least seconds between two of them. */
  gap?: number;
  /** Seconds folded over to make it go round without a seam. */
  loop?: number;
  /** A note of a tune: played exactly as high as it is asked for. */
  tuned?: boolean;
  make(b: Bench, take: number): void;
}
const S = <T extends Record<string, SoundSpec>>(t: T) => t;

/** The weight under a blow. Small speakers lose it, so nothing leans on it alone. */
const thud = (b: Bench, t: number, f: number, d: number, gain: number) => b.tone({ t, f0: b.vary(f * 2.2), f1: b.vary(f), glide: 0.18, a: 0.001, d, gain: gain * 0.8 });
const waxCrack = (b: Bench, t: number, gain: number) => b.noise({ t, f0: b.vary(1100, 0.2), f1: 420, q: 1.1, a: 0.0006, d: 0.055, gain: gain * 1.3 }).crumbs(t + 0.004, 0.11, 14, gain * 1.1);
const ironOn = (b: Bench, t: number, f: number, d: number, gain: number) => b.modes({ t, f: [f, f * 2.32, f * 3.17, f * 4.78, f * 6.13, f * 8.4], g: [1, 0.8, 0.62, 0.5, 0.34, 0.2], d: [d, d * 0.8, d * 0.62, d * 0.45, d * 0.3, d * 0.2], gain, spread: 0.025 });
const catchFire = (b: Bench, t: number, gain: number, d = 0.5) => b.noise({ t, type: 'lp', f0: 260, f1: 1500, f2: 300, q: 0.8, a: 0.05, d, gain, flutter: 0.35, rate: 22 }).noise({ t, type: 'bp', f0: 1800, f1: 3400, f2: 1200, q: 0.6, a: 0.03, d: d * 0.6, gain: gain * 0.3 }).crackle(t + 0.03, d * 0.9, 14, gain * 0.7);
const puff = (b: Bench, t: number, gain: number) => b.noise({ t, type: 'bp', f0: 2600, f1: 900, f2: 380, q: 0.6, a: 0.004, d: 0.16, gain });
/** The hum of a bell with the stroke taken out of it. */
const bellHum = (b: Bench, t: number, f: number, a: number, hold: number, d: number, gain: number) => {
  [[0.5, 1], [1, 0.62], [1.2, 0.36], [1.5, 0.3], [2, 0.2], [2.67, 0.06]].forEach(([r, g]) => { for (const s of [0.9985, 1.0015]) b.tone({ t, a, hold, d, f0: f * r! * s, gain: gain * g! * 0.5 }); });
  return b;
};
const V = { ah: [640, 1090, 2400], oh: [430, 780, 2350], oo: [320, 680, 2250], eh: [520, 1650, 2450], mm: [260, 900, 2100] } as const;
const whoosh = (b: Bench, d: number, f: number, gain = 1) => b.noise({ a: d * 0.42, d: d * 0.75, type: 'bp', f0: f * 0.55, f1: b.vary(f * 1.55), f2: f * 0.6, q: 1.5, gain }).noise({ t: d * 0.12, a: d * 0.3, d: d * 0.5, type: 'bp', f0: f * 2.4, f1: f * 4.2, f2: f * 1.8, q: 0.9, gain: gain * 0.22 });

export const SOUNDS = S({
  ...RINGER_SOUNDS, ...SEXTON_SOUNDS, ...TELLER_SOUNDS, ...BIDDER_SOUNDS, ...EATER_SOUNDS, ...NIGHTS_SOUNDS,
  // ---------------------------------------------------------------- the Mourner's own
  swing: { len: 0.34, takes: 4, loud: -27, prio: 5, room: 0.12, make(b) { whoosh(b, 0.26, 620); b.modes({ t: 0.1, f: [2950, 4270], g: [1, 0.5], d: 0.12, a: 0.03, gain: 0.02 }); } },
  swingHeavy: { len: 0.55, takes: 3, loud: -23, prio: 6, room: 0.18, make(b) { whoosh(b, 0.42, 360); b.noise({ a: 0.18, d: 0.3, type: 'lp', f0: 160, f1: 320, gain: 1.4 }); b.modes({ t: 0.16, f: [1980, 2890], d: 0.2, a: 0.04, gain: 0.02 }); } },
  lanceCast: { len: 0.9, takes: 3, loud: -20, prio: 6, room: 0.25, make(b) {
    b.noise({ a: 0.012, d: 0.28, type: 'bp', f0: 480, f1: 2300, f2: 700, q: 0.9, gain: 1.1 }).tone({ a: 0.004, d: 0.2, f0: 300, f1: 78, gain: 0.5 });
    b.noise({ t: 0.08, a: 0.1, d: 0.6, type: 'bp', f0: 1500, f1: 2600, f2: 1600, q: 0.7, gain: 0.32, flutter: 0.6, rate: 30 }).crackle(0.02, 0.6, 16, 0.5); } },
  lanceBurst: { len: 0.9, takes: 4, loud: -19, prio: 6, room: 0.35, make(b) { thud(b, 0, 62, 0.3, 1); catchFire(b, 0, 0.9, 0.42); b.noise({ a: 0.001, d: 0.07, type: 'hp', f0: 1500, gain: 0.5 }).crackle(0.02, 0.7, 26, 0.5).drive(1.4); } },
  censer: { len: 1.6, takes: 1, loud: -24, prio: 7, room: 0.2, loop: 0.4, make(b) {
    // Two turns of the chain; each turn swells once, on the near side.
    for (let k = -1; k < 3; k++) { const t = k * 0.6; b.noise({ t, a: 0.26, d: 0.42, type: 'bp', f0: 260, f1: 760, f2: 300, q: 1.6, gain: 1.3 }).noise({ t: t + 0.1, a: 0.2, d: 0.3, type: 'bp', f0: 1400, f1: 2400, q: 0.8, gain: 0.22, flutter: 0.5 }); if (t > -0.3) b.links(t + 0.1, 0.4, 7, 0.16); }
    b.noise({ a: 0.01, hold: 1.7, d: 0.2, type: 'lp', f0: 240, gain: 0.5, flutter: 0.7, rate: 12 }); } },
  vigilPlant: { len: 1.1, takes: 2, loud: -20, prio: 6, room: 0.3, make(b) { thud(b, 0, 88, 0.14, 1); waxCrack(b, 0, 0.35); catchFire(b, 0.07, 0.6, 0.6); } },
  vigilHum: { len: 6.4, takes: 1, loud: -29, prio: 4, room: 0.4, make(b) { bellHum(b, 0.1, 146.8, 0.7, 4.3, 1.6, 0.5); b.noise({ a: 0.6, hold: 4.6, d: 1.2, type: 'lp', f0: 620, gain: 0.12, flutter: 0.85, rate: 11 }).crackle(0.3, 5.2, 34, 0.12, 1); } },
  snuffFall: { len: 0.55, takes: 2, loud: -23, prio: 6, room: 0.15, make(b) { b.noise({ a: 0.2, hold: 0.06, d: 0.22, type: 'bp', f0: 1500, f1: 700, f2: 240, q: 2.2, gain: 1 }).tone({ a: 0.12, d: 0.36, f0: 420, f1: 110, glide: 1, gain: 0.12 }); } },
  snuffLand: { len: 0.8, takes: 3, loud: -16, prio: 7, room: 0.3, make(b) { thud(b, 0, 52, 0.34, 1.2); ironOn(b, 0, 318, 0.16, 0.28); waxCrack(b, 0.002, 0.8); b.noise({ a: 0.001, d: 0.12, type: 'lp', f0: 900, f1: 200, gain: 1 }).drive(1.8); puff(b, 0.09, 0.4); } },
  /** One finished cleanly: the pinch of a wick, and a breath let go. */
  finish: { len: 1.1, takes: 4, gap: 0.08, loud: -24, prio: 6, room: 0.5, make(b) { puff(b, 0, 1); b.throat({ t: 0.05, a: 0.12, d: 0.7, f0: b.vary(150, 0.2), f1: 105, vowel: V.ah, vowel2: V.oh, buzz: 0.1, air: 0.9, gain: 1.1 }); b.tone({ t: 0.03, a: 0.05, d: 0.9, f0: 587.3, f1: 587.3, gain: 0.05 }); } },
  dawnDraw: { len: 0.75, takes: 1, loud: -19, prio: 9, room: 0.3, make(b) { b.noise({ a: 0.0008, d: 0.8, type: 'bp', f0: 2600, f1: 900, f2: 260, q: 0.9, gain: 1 }).tone({ d: 0.7, f0: 210, f1: 60, glide: 1, gain: 0.5 }).crackle(0, 0.6, 20, 0.3).reverse(); } },
  dawnBurst: { len: 3.6, takes: 1, loud: -11, prio: 9, room: 0.6, make(b) {
    b.tone({ a: 0.002, d: 1.1, f0: 120, f1: 34, glide: 0.25, gain: 1.5 }).noise({ a: 0.002, d: 0.5, type: 'lp', f0: 3800, f1: 700, f2: 160, gain: 1.7 }).noise({ a: 0.02, d: 1.9, type: 'bp', f0: 500, f1: 1200, f2: 300, q: 0.6, gain: 0.8, flutter: 0.45, rate: 16 });
    b.drive(1.7); for (const n of [50, 57, 62, 66, 69, 74]) for (const s of [0.997, 1.003]) b.tone({ t: 0.05, a: 0.22, d: 3.2, f0: midi(n) * s, gain: 0.055 }); b.crackle(0.1, 2.6, 60, 0.4); } },
  gutter: { len: 1.5, takes: 2, loud: -28, prio: 5, room: 0.2, make(b) { b.noise({ a: 0.02, d: 1.4, type: 'lp', f0: 700, f1: 420, f2: 160, gain: 1, flutter: 0.95, rate: 17 }).crackle(0, 0.9, 10, 0.3); } },
  step: { len: 0.7, takes: 3, loud: -22, prio: 6, room: 0.2, make(b) { b.noise({ a: 0.03, d: 0.2, type: 'bp', f0: 380, f1: 1700, f2: 520, q: 1, gain: 1 }).noise({ a: 0.01, d: 0.12, type: 'lp', f0: 300, gain: 1.1 }); catchFire(b, 0.09, 0.45, 0.42); } },
  drink: { len: 1.5, takes: 2, loud: -23, prio: 7, room: 0.25, make(b) {
    b.modes({ f: [3150, 5080], d: 0.09, gain: 0.25 }); for (let i = 0; i < 3; i++) b.tone({ t: 0.1 + i * 0.12, a: 0.012, d: 0.09, f0: b.vary(210), f1: b.vary(430), glide: 0.8, gain: 0.5 });
    [62, 69, 74, 78].forEach((n, i) => b.tone({ t: 0.28 + i * 0.05, a: 0.18, d: 1.05, f0: midi(n), gain: 0.16 / (1 + i * 0.4) })); } },
  hurt: { len: 0.5, takes: 4, loud: -18, prio: 8, room: 0.1, make(b) { thud(b, 0, 78, 0.17, 1.2); b.noise({ a: 0.001, d: 0.08, type: 'bp', f0: 700, f1: 260, q: 0.8, gain: 1 }).throat({ t: 0.02, a: 0.02, d: 0.22, f0: b.vary(150), f1: 110, vowel: V.eh, vowel2: V.oh, buzz: 0.35, air: 0.5, gain: 0.7 }).drive(1.5); } },
  /** A pin dropping out of the candle: a quarter of your wax is gone. */
  pin: { len: 0.7, takes: 2, loud: -28, prio: 6, room: 0.3, make(b) { [0, 0.13, 0.21, 0.26].forEach((t, i) => b.modes({ t, f: [3720, 6100, 8350], g: [1, 0.55, 0.3], d: 0.16 / (1 + i * 0.5), gain: 0.6 / (1 + i * 1.1), spread: 0.03 })); } },
  low: { len: 0.6, takes: 1, loud: -27, prio: 4, make(b) { thud(b, 0, 46, 0.14, 1); thud(b, 0.19, 42, 0.16, 0.7); } },
  footStone: { len: 0.2, takes: 4, loud: -27, prio: 2, room: 0.25, make(b) { thud(b, 0, 92, 0.05, 0.6); b.noise({ a: 0.002, d: 0.05, type: 'bp', f0: b.vary(1700, 0.2), f1: 900, q: 0.8, gain: 0.75 }).noise({ t: 0.03, a: 0.01, d: 0.07, type: 'hp', f0: 3000, gain: 0.12 }); } },
  footWax: { len: 0.24, takes: 4, loud: -27, prio: 2, room: 0.15, make(b) { thud(b, 0, 80, 0.06, 1); b.noise({ a: 0.006, d: 0.07, type: 'lp', f0: 800, f1: 300, gain: 0.7 }).tone({ t: 0.07, a: 0.01, d: 0.05, f0: b.vary(280, 0.2), f1: 620, gain: 0.16 }); } },

  // ---------------------------------------------------------------- hits, by what was hit
  hitWax: { len: 0.34, takes: 4, loud: -19, prio: 5, room: 0.12, make(b) { thud(b, 0, 96, 0.11, 1); waxCrack(b, 0, 0.75); b.drive(1.3); } },
  hitHound: { len: 0.4, takes: 4, loud: -20, prio: 5, room: 0.12, make(b) { thud(b, 0, 128, 0.09, 0.8); waxCrack(b, 0, 0.5); b.throat({ t: 0.03, a: 0.008, d: 0.17, f0: b.vary(520, 0.12), f1: 330, vowel: V.eh, buzz: 0.6, air: 0.25, gain: 0.55 }); } },
  hitCloth: { len: 0.32, takes: 4, loud: -20, prio: 5, room: 0.12, make(b) { thud(b, 0, 86, 0.12, 1); b.noise({ a: 0.003, d: 0.1, type: 'bp', f0: 620, f1: 340, q: 0.7, gain: 1 }).noise({ t: 0.02, a: 0.02, d: 0.09, type: 'bp', f0: 2300, q: 0.7, gain: 0.2 }); } },
  hitIron: { len: 0.75, takes: 4, loud: -18, prio: 6, room: 0.3, make(b, k) { ironOn(b, 0, [214, 236, 198, 251][k]!, 0.5, 0.6); thud(b, 0, 74, 0.13, 0.8); b.noise({ a: 0.0005, d: 0.03, type: 'hp', f0: 2400, gain: 0.5 }); } },
  hitOsmer: { len: 0.5, takes: 4, loud: -18, prio: 6, room: 0.2, make(b) { thud(b, 0, 60, 0.2, 1.2); waxCrack(b, 0, 0.8); b.noise({ a: 0.004, d: 0.16, type: 'lp', f0: 620, f1: 180, gain: 0.9 }).drive(1.5); } },
  /** Laid over a hit that told. */
  crit: { len: 0.55, takes: 3, loud: -17, prio: 7, room: 0.25, make(b) { b.noise({ a: 0.0006, d: 0.09, type: 'bp', f0: 1900, f1: 620, q: 0.8, gain: 1.2 });
    b.noise({ a: 0.0004, d: 0.035, type: 'hp', f0: 1900, gain: 1 }).tone({ a: 0.001, d: 0.32, f0: 170, f1: 44, glide: 0.4, gain: 1.1 }).modes({ f: [1240, 2210, 3480], g: [1, 0.7, 0.4], d: 0.14, gain: 0.22 }).drive(1.9); } },
  burnTick: { len: 0.22, takes: 4, gap: 0.07, loud: -35, prio: 1, make(b) { b.noise({ a: 0.01, d: 0.14, type: 'bp', f0: 3000, f1: 1700, q: 0.7, gain: 0.7 }).crackle(0, 0.12, 5, 0.7); } },

  // ---------------------------------------------------------------- the dead
  fallWax: { len: 1.3, takes: 4, loud: -20, prio: 5, room: 0.3, make(b) { b.throat({ a: 0.05, d: 0.6, f0: b.vary(118, 0.15), f1: 74, vowel: V.ah, vowel2: V.oo, buzz: 0.22, air: 0.75, gain: 1 }); thud(b, 0.32, 66, 0.2, 1); thud(b, 0.48, 82, 0.12, 0.5); b.crumbs(0.3, 0.75, 34, 0.5).noise({ t: 0.31, a: 0.004, d: 0.22, type: 'lp', f0: 900, f1: 250, gain: 0.7 }); puff(b, 0.02, 0.3); } },
  fallHound: { len: 1.1, takes: 3, loud: -21, prio: 5, room: 0.3, make(b) { b.throat({ a: 0.02, d: 0.42, f0: b.vary(610), f1: 290, vowel: V.eh, vowel2: V.oo, buzz: 0.6, air: 0.3, gain: 0.8 }); thud(b, 0.3, 92, 0.12, 0.8); b.crumbs(0.28, 0.6, 22, 0.45); } },
  fallMonk: { len: 1.5, takes: 3, loud: -20, prio: 5, room: 0.35, make(b) { b.throat({ a: 0.08, d: 0.75, f0: b.vary(104), f1: 66, vowel: V.oh, vowel2: V.oo, buzz: 0.4, air: 0.5, gain: 0.9 }); thud(b, 0.4, 70, 0.18, 0.9); ironOn(b, 0.55, 640, 0.32, 0.2); ironOn(b, 0.71, 655, 0.2, 0.09); b.noise({ t: 0.42, a: 0.02, d: 0.5, type: 'lp', f0: 760, f1: 300, gain: 0.55 }); } },
  fallIron: { len: 2.6, takes: 2, loud: -15, prio: 7, room: 0.45, make(b) { b.throat({ a: 0.1, d: 0.9, f0: 74, f1: 44, vowel: V.oh, vowel2: V.oo, buzz: 0.6, air: 0.4, gain: 1 }); [[0.55, 1], [0.78, 0.5], [0.93, 0.34], [1.02, 0.22], [1.08, 0.15]].forEach(([t, g]) => { ironOn(b, t!, b.vary(142, 0.04), 0.9 * g! + 0.2, 0.7 * g!); thud(b, t!, 42, 0.4, 1.3 * g!); }); b.crumbs(0.6, 1.1, 40, 0.5).drive(1.4); } },
  noticeWax: { len: 0.9, takes: 4, gap: 0.18, loud: -29, prio: 3, room: 0.45, make(b) { b.throat({ a: 0.25, d: 0.5, f0: b.vary(122, 0.2), f1: b.vary(150, 0.15), vowel: V.mm, vowel2: V.ah, buzz: 0.25, air: 0.7, gain: 1, rough: 0.3 }); } },
  noticeHound: { len: 1.2, takes: 3, loud: -25, prio: 5, room: 0.45, make(b) { b.throat({ a: 0.12, hold: 0.35, d: 0.6, f0: b.vary(84), f1: 104, vowel: V.oh, vowel2: V.ah, buzz: 0.8, air: 0.35, rough: 0.85, roughRate: 26, gain: 1 }); } },
  noticeMonk: { len: 1.1, takes: 3, loud: -28, prio: 4, room: 0.5, make(b) { for (let i = 0; i < 4; i++) b.throat({ t: i * 0.2, a: 0.04, d: 0.2, f0: b.vary(112, 0.06), f1: 102, vowel: i % 2 ? V.oh : V.eh, vowel2: V.mm, buzz: 0.5, air: 0.2, gain: 0.8 }); } },
  noticeIron: { len: 1.8, takes: 2, loud: -20, prio: 6, room: 0.5, make(b) { b.throat({ a: 0.3, hold: 0.3, d: 0.9, f0: 58, f1: 68, vowel: V.oo, vowel2: V.oh, buzz: 0.8, air: 0.3, rough: 0.35, roughRate: 17, gain: 1 }); b.links(0.1, 1.1, 9, 0.12, 0.45); ironOn(b, 0.9, 131, 0.7, 0.2); } },
  /** Panting at the edge of the light, and claws. */
  houndBreath: { len: 1.5, takes: 3, loud: -32, prio: 3, room: 0.4, make(b) { for (let i = 0; i < 5; i++) b.noise({ t: i * 0.27, a: 0.05, d: 0.15, type: 'bp', f0: i % 2 ? 900 : 1500, f1: i % 2 ? 620 : 2000, q: 1.3, gain: 0.8 }); b.scatter(0, 1.3, 8, (t) => b.modes({ t, f: [2700, 4300], d: 0.018, gain: 0.22, spread: 0.12 })); } },
  claws: { len: 0.16, takes: 4, loud: -38, prio: 1, room: 0.3, make(b) { for (let i = 0; i < 3; i++) b.modes({ t: i * 0.022 + b.rng.next() * 0.01, f: [2500, 4100, 6200], d: 0.016, gain: 0.5, spread: 0.12 }); thud(b, 0.01, 130, 0.03, 0.25); } },
  footHeavy: { len: 0.6, takes: 3, loud: -23, prio: 4, room: 0.4, make(b) { thud(b, 0, 48, 0.2, 1.2); b.noise({ a: 0.003, d: 0.13, type: 'lp', f0: 520, f1: 200, gain: 0.8 }); ironOn(b, 0.06, 176, 0.22, 0.1); b.noise({ t: 0.12, a: 0.06, d: 0.32, type: 'bp', f0: 1500, f1: 1050, q: 3, gain: 0.12 }); } },
  footSoft: { len: 0.2, takes: 4, loud: -40, prio: 0, room: 0.2, make(b) { thud(b, 0, 74, 0.05, 0.8); b.noise({ a: 0.012, d: 0.1, type: 'bp', f0: 640, f1: 380, q: 0.8, gain: 0.6 }); } },
  swipeWax: { len: 0.4, takes: 4, loud: -27, prio: 3, room: 0.15, make(b) { whoosh(b, 0.28, 340); b.throat({ a: 0.05, d: 0.2, f0: b.vary(128, 0.15), f1: 100, vowel: V.eh, vowel2: V.oh, buzz: 0.25, air: 0.6, gain: 0.5 }); } },
  lunge: { len: 0.65, takes: 3, loud: -24, prio: 4, room: 0.2, make(b) { b.throat({ a: 0.1, d: 0.42, f0: b.vary(112), f1: 168, vowel: V.oh, vowel2: V.ah, buzz: 0.45, air: 0.6, rough: 0.35, gain: 1 }); whoosh(b, 0.45, 300, 0.7); } },
  /** Crouched, a snarl climbing; then he is in the air. The jaws arrive at 0.62. */
  leap: { len: 0.8, takes: 3, gap: 0.1, loud: -16, prio: 8, room: 0.25, make(b) {
    b.throat({ a: 0.05, hold: 0.2, d: 0.35, f0: b.vary(128), f1: 330, vowel: V.oh, vowel2: V.eh, buzz: 0.9, air: 0.35, rough: 0.8, roughRate: 31, gain: 0.8 }).drive(1.7);
    b.throat({ t: 0.27, a: 0.012, d: 0.22, f0: b.vary(420), f1: 300, vowel: V.ah, vowel2: V.eh, buzz: 0.75, air: 0.35, gain: 0.9 }); whoosh(b, 0.42, 560, 0.4); } },
  lob: { len: 0.8, takes: 3, loud: -25, prio: 4, room: 0.25, make(b) { ironOn(b, 0, b.vary(720), 0.16, 0.22); b.noise({ t: 0.02, a: 0.08, d: 0.22, type: 'bp', f0: 1300, f1: 700, q: 2, gain: 0.35 }); b.noise({ t: 0.2, a: 0.16, d: 0.35, type: 'bp', f0: 380, f1: 820, f2: 500, q: 1.4, gain: 0.8 }); bubbles(b, 0.05, 0.5, 7, 0.35); } },
  splat: { len: 1.5, takes: 4, gap: 0.06, loud: -22, prio: 4, room: 0.25, make(b) { thud(b, 0, 98, 0.1, 0.8); b.noise({ a: 0.002, d: 0.13, type: 'lp', f0: 1900, f1: 500, gain: 1 }); bubbles(b, 0.03, 0.9, 16, 0.4); b.noise({ t: 0.05, a: 0.1, d: 1.2, type: 'hp', f0: 3400, gain: 0.13, flutter: 0.6, rate: 24 }); } },
  bubble: { len: 1.6, takes: 4, loud: -33, prio: 1, room: 0.3, make(b) { bubbles(b, 0, 1.4, 9, 0.6); } },
  /** The clapper going up: a struck bell heard backwards, climbing, cut off where it falls (at 1.0). */
  slamRise: { len: 1.05, takes: 2, gap: 0.1, loud: -15, prio: 9, room: 0.3, make(b) {
    ironOn(b, 0, 262, 1, 0.8); ironOn(b, 0.02, 393, 0.8, 0.5); b.reverse(); b.tone({ a: 0.75, hold: 0.2, d: 0.06, f0: 196, f1: 415, glide: 1.6, shape: 'tri', gain: 0.4 }); b.links(0, 0.8, 14, 0.2, 0.42); b.tone({ a: 0.5, d: 0.6, f0: 66, f1: 132, glide: 1.4, shape: 'tri', gain: 0.4 }).noise({ a: 0.6, d: 0.4, type: 'bp', f0: 220, f1: 420, f2: 700, q: 1.8, gain: 0.9 }); b.throat({ t: 0.1, a: 0.4, d: 0.5, f0: 62, f1: 86, vowel: V.oo, vowel2: V.ah, buzz: 0.7, air: 0.3, gain: 0.6 }); } },
  slam: { len: 2.2, takes: 3, gap: 0.12, loud: -12, prio: 8, room: 0.5, make(b) { b.tone({ a: 0.001, d: 0.7, f0: 110, f1: 33, glide: 0.3, gain: 1.7 }).noise({ a: 0.001, d: 0.26, type: 'lp', f0: 2600, f1: 520, f2: 140, gain: 1.5 }); ironOn(b, 0, b.vary(118), 1, 0.7); b.crumbs(0.05, 1, 46, 0.7).noise({ t: 0.06, a: 0.05, d: 0.9, type: 'lp', f0: 420, f1: 160, gain: 0.5, flutter: 0.4 }).drive(2); } },
  sweepIron: { len: 0.95, takes: 2, loud: -18, prio: 6, room: 0.3, make(b) { b.noise({ a: 0.34, d: 0.5, type: 'lp', f0: 160, f1: 620, f2: 200, q: 1.4, gain: 1.3 }).noise({ a: 0.2, d: 0.6, type: 'bp', f0: 1800, f1: 1400, q: 6, gain: 0.22 }); b.links(0.1, 0.6, 9, 0.15, 0.4); } },

  // ---------------------------------------------------------------- Osmer
  osmerSweep: { len: 1.6, takes: 2, loud: -15, prio: 7, room: 0.4, make(b) { b.throat({ a: 0.7, d: 0.35, f0: 98, f1: 175, vowel: V.oo, vowel2: V.oh, buzz: 0.7, air: 0.5, gain: 0.8 }).noise({ a: 0.8, d: 0.7, type: 'lp', f0: 200, f1: 900, f2: 240, q: 1, gain: 1.6 }).noise({ t: 0.5, a: 0.35, d: 0.5, type: 'bp', f0: 1500, f1: 2600, f2: 1200, q: 0.8, gain: 0.25 }); bubbles(b, 0.4, 0.9, 20, 0.4); } },
  /** Before the floor opens: a long breath in, a chord sliding up, wax coming to the boil. It stops where the blow lands (at 1.25). */
  osmerRise: { len: 1.3, takes: 1, gap: 0.5, loud: -15, prio: 9, room: 0.35, make(b) {
    b.throat({ a: 1.05, hold: 0.15, d: 0.08, f0: 147, f1: 294, vowel: V.oo, vowel2: V.ah, buzz: 0.6, air: 0.6, gain: 1 }).throat({ a: 1.05, hold: 0.15, d: 0.08, f0: 220, f1: 466, vowel: V.oh, vowel2: V.ah, buzz: 0.6, air: 0.3, gain: 0.6 });
    b.noise({ a: 1.1, hold: 0.1, d: 0.08, type: 'bp', f0: 300, f1: 900, f2: 1500, q: 1.2, gain: 0.7 }); bubbles(b, 0.4, 0.8, 26, 0.4); } },
  /** Phase three: a gasp before each pair of blows. */
  osmerGasp: { len: 0.6, takes: 3, gap: 0.5, loud: -17, prio: 8, room: 0.3, make(b) { b.throat({ a: 0.3, d: 0.16, f0: b.vary(150), f1: 262, vowel: V.eh, vowel2: V.ah, buzz: 0.35, air: 1, gain: 1 }); b.noise({ a: 0.3, d: 0.14, type: 'bp', f0: 700, f1: 1700, q: 1.3, gain: 0.5 }); } },
  osmerFloor: { len: 2.8, takes: 2, gap: 0.35, loud: -13, prio: 8, room: 0.5, make(b) { b.tone({ a: 0.01, d: 1.4, f0: 88, f1: 36, glide: 0.4, gain: 1.4 }).noise({ a: 0.02, d: 1.5, type: 'lp', f0: 300, f1: 760, f2: 160, gain: 1.6, flutter: 0.5, rate: 9 }); bubbles(b, 0.1, 1.9, 44, 0.5); b.crumbs(0, 0.9, 26, 0.4).drive(1.6); } },
  osmerReach: { len: 1.2, takes: 2, loud: -16, prio: 7, room: 0.35, make(b) { b.tone({ a: 0.2, hold: 0.2, d: 0.6, f0: 92, f1: 240, glide: 1, shape: 'saw', gain: 0.22 }).noise({ a: 0.25, d: 0.7, type: 'bp', f0: 400, f1: 1500, q: 3, gain: 0.9, flutter: 0.75, rate: 34 }); b.filter('lp', 2600); b.scatter(0.1, 0.7, 14, (t) => b.modes({ t, f: [b.vary(420, 0.4)], d: 0.05, gain: 0.3 })); } },
  osmerSnuffout: { len: 2.4, takes: 1, gap: 1, loud: -17, prio: 9, room: 0.6, make(b) { b.noise({ a: 0.9, d: 0.35, type: 'bp', f0: 260, f1: 900, f2: 2600, q: 1.1, gain: 1.1 }); b.throat({ a: 0.8, d: 0.4, f0: 90, f1: 130, vowel: V.oo, vowel2: V.ah, air: 1, buzz: 0.1, gain: 0.8 }); [1.18, 1.3, 1.4, 1.53].forEach((t) => { puff(b, t, 1.3); thud(b, t, 58, 0.22, 0.7); }); } },
  osmerSummon: { len: 3, takes: 1, loud: -18, prio: 8, room: 0.6, make(b) { [38, 45, 50, 51].forEach((n, i) => b.throat({ t: i * 0.12, a: 0.7, hold: 0.7, d: 1.3, f0: midi(n) * (1 + (i - 1.5) * 0.004), vowel: V.oo, vowel2: V.ah, buzz: 0.7, air: 0.25, gain: 0.5 })); b.crumbs(0.8, 1.6, 34, 0.25); } },
  osmerStrike: { len: 0.7, takes: 3, loud: -18, prio: 6, room: 0.25, make(b) { whoosh(b, 0.3, 300, 0.9); thud(b, 0.16, 56, 0.24, 1); b.noise({ t: 0.16, a: 0.002, d: 0.12, type: 'lp', f0: 1100, f1: 260, gain: 0.9 }).drive(1.5); } },
  phase: { len: 5, takes: 1, loud: -15, prio: 9, room: 0.7, make(b) { for (const n of [26, 33, 38, 39]) add(b, bowed(b.sr, midi(n), 4.6, n * 7, { players: 2, attack: 0.05, release: 2.6, bite: 1.5 }), 0.3); b.tone({ a: 0.002, d: 1.6, f0: 90, f1: 32, glide: 0.3, gain: 1.1 }); puff(b, 0, 0.7); } },
  /** He speaks in murmurs; the words are on the screen. */
  murmur: { len: 2.1, takes: 5, loud: -23, prio: 8, room: 0.4, make(b, k) {
    const beat = [[0, 0.21, 0.4, 0.75, 0.92], [0, 0.18, 0.5, 0.7], [0, 0.26, 0.42, 0.63, 0.98, 1.15], [0, 0.33, 0.55], [0, 0.16, 0.31, 0.62, 0.8, 1.05, 1.24]][k]!, mouth = [V.oh, V.ah, V.eh, V.oo, V.mm];
    beat.forEach((t, i) => { const last = i === beat.length - 1, f = 92 * (1 + 0.1 * Math.sin(i * 2.1 + k)) * (last ? 0.86 : 1); b.throat({ t, a: 0.035, hold: last ? 0.14 : 0.04, d: last ? 0.42 : 0.18, f0: f, f1: f * (last ? 0.82 : 0.95), vowel: mouth[(i * 2 + k) % 5]!, vowel2: mouth[(i * 3 + k + 1) % 5]!, buzz: 0.75, air: 0.18, gain: 0.8 }); if (i % 2) b.noise({ t: t - 0.02, a: 0.008, d: 0.05, type: 'bp', f0: 2600 + 700 * (i % 3), q: 1, gain: 0.1 }); }); } },

  // ---------------------------------------------------------------- the place
  lampLit: { len: 4.6, takes: 1, loud: -17, prio: 9, room: 0.6, make(b) { catchFire(b, 0, 1, 1.3); b.tone({ a: 0.02, d: 0.7, f0: 60, f1: 74, gain: 0.8 }); bellHum(b, 0.25, 146.8, 0.6, 1.2, 2.5, 0.42); for (const n of [62, 66, 69]) b.tone({ t: 0.5, a: 0.8, hold: 0.6, d: 2.4, f0: midi(n), gain: 0.1 }); } },
  lampOut: { len: 1.6, takes: 2, gap: 0.1, loud: -20, prio: 7, room: 0.5, make(b) { puff(b, 0, 1.2); b.noise({ t: 0.05, a: 0.02, d: 1.3, type: 'hp', f0: 3000, f1: 1900, gain: 0.16 }); thud(b, 0, 64, 0.25, 0.6); } },
  gate: { len: 3.2, takes: 1, loud: -16, prio: 8, room: 0.6, make(b) { b.links(0, 2.3, 60, 0.42, 0.55); b.noise({ a: 0.15, hold: 1.7, d: 0.4, type: 'bp', f0: 340, f1: 420, q: 4, gain: 0.8, flutter: 0.7, rate: 16 }).noise({ a: 0.1, hold: 1.8, d: 0.3, type: 'bp', f0: 1250, f1: 1420, q: 9, gain: 0.35, flutter: 0.6, rate: 21 }); ironOn(b, 2.25, 96, 0.9, 0.9); thud(b, 2.25, 44, 0.5, 1.3); } },
  chest: { len: 1.2, takes: 2, loud: -21, prio: 7, room: 0.3, make(b) { ironOn(b, 0, 860, 0.09, 0.35); b.scatter(0.1, 0.55, 22, (t, p) => b.modes({ t, f: [310 + p * 260, 730 + p * 300], d: 0.03, gain: 0.35, spread: 0.08 })); thud(b, 0.72, 104, 0.12, 0.9); b.noise({ t: 0.72, a: 0.002, d: 0.07, type: 'lp', f0: 1200, f1: 400, gain: 0.5 }); } },
  lootPlain: { len: 0.35, takes: 3, loud: -28, prio: 5, room: 0.2, make(b) { b.modes({ f: [410, 980, 1710], d: 0.06, gain: 0.7, spread: 0.08 }); b.modes({ t: 0.09, f: [430, 1010], d: 0.04, gain: 0.3 }); } },
  lootKept: { len: 1, takes: 2, loud: -25, prio: 6, room: 0.35, make(b) { b.modes({ f: [410, 980], d: 0.06, gain: 0.5 }); glass(b, 0.06, 69, 0.8, 0.5); glass(b, 0.17, 74, 0.8, 0.5); } },
  /** The first notes of her song, on a wet glass. */
  lootCherished: { len: 2.6, takes: 1, loud: -20, prio: 9, room: 0.6, make(b) { catchFire(b, 0, 0.4, 0.5); [62, 65, 67, 69].forEach((n, i) => glass(b, 0.08 + [0, 0.32, 0.48, 0.8][i]!, n + 12, 1.9, 0.5)); } },
  pickup: { len: 0.35, takes: 3, loud: -28, prio: 5, make(b) { b.noise({ a: 0.03, d: 0.12, type: 'bp', f0: 900, f1: 2200, q: 0.8, gain: 0.8 }); b.modes({ t: 0.09, f: [620, 1490], d: 0.07, gain: 0.5 }); } },
  levelUp: { len: 3.4, takes: 1, loud: -18, prio: 9, room: 0.5, make(b) { catchFire(b, 0, 0.6, 0.8); [50, 57, 62, 66, 69].forEach((n, i) => { b.tone({ t: i * 0.09, a: 0.1, d: 2.9, f0: midi(n), gain: 0.3 / (1 + i * 0.15) }); b.tone({ t: i * 0.09, a: 0.16, d: 2.2, f0: midi(n) * 2.003, gain: 0.07 }); }); } },
  denied: { len: 0.25, takes: 2, loud: -28, prio: 6, make(b) { b.noise({ a: 0.002, d: 0.06, type: 'bp', f0: 1500, f1: 800, q: 1, gain: 0.6 }); b.modes({ f: [240, 560], d: 0.05, gain: 0.8 }); b.modes({ t: 0.08, f: [225, 530], d: 0.05, gain: 0.5 }); } },
  wentOut: { len: 3.6, takes: 1, loud: -17, prio: 9, room: 0.6, make(b) { puff(b, 0, 1.2); b.tone({ a: 0.01, d: 1.6, f0: 98, f1: 41, glide: 0.9, gain: 1 }); b.throat({ t: 0.1, a: 0.2, d: 1.4, f0: 130, f1: 80, vowel: V.ah, vowel2: V.oo, air: 0.9, buzz: 0.12, gain: 0.8 }); b.noise({ t: 0.2, a: 0.4, d: 2.7, type: 'lp', f0: 500, f1: 180, gain: 0.35 }); } },
  relit: { len: 1.8, takes: 1, loud: -20, prio: 8, room: 0.4, make(b) { b.noise({ a: 0.0005, d: 0.05, type: 'bp', f0: 3600, q: 1, gain: 0.8 }); catchFire(b, 0.1, 1, 1); b.tone({ t: 0.15, a: 0.3, d: 1.2, f0: midi(62), gain: 0.14 }); } },
  /** The Great Candle, put out. Then nothing. */
  greatOut: { len: 5, takes: 1, loud: -13, prio: 9, room: 0.8, make(b) { b.noise({ a: 0.003, d: 0.9, type: 'bp', f0: 1900, f1: 600, f2: 180, q: 0.5, gain: 1.6 }).tone({ a: 0.004, d: 2.6, f0: 72, f1: 29, glide: 0.6, gain: 1.3 }).noise({ t: 0.3, a: 0.5, d: 3.6, type: 'lp', f0: 700, f1: 260, f2: 110, gain: 0.5 }); b.throat({ t: 0.5, a: 0.9, d: 2.8, f0: 98, f1: 70, vowel: V.ah, vowel2: V.oo, air: 1, buzz: 0.05, gain: 0.7 }); } },
  /** One bell in the valley, a long way off. The only one in the game. */
  bell: { len: 7, takes: 1, loud: -30, prio: 9, room: 1, make(b) { b.modes({ f: [146.8, 293.7, 352, 440, 587, 784, 1175], g: [0.9, 0.8, 0.5, 0.4, 0.5, 0.2, 0.12], d: [6.6, 4.4, 3.6, 2.8, 2, 1.2, 0.7], gain: 0.5, a: 0.006, spread: 0.0015 }).filter('lp', 1300); } },

  // ---------------------------------------------------------------- what the rooms do by themselves
  drip: { len: 0.5, takes: 4, loud: -36, prio: 0, room: 0.8, make(b, k) { const f = [820, 1040, 690, 1270][k]!; b.tone({ a: 0.001, d: 0.05, f0: f * 0.8, f1: f * 1.7, glide: 0.8, gain: 0.8 }).modes({ t: 0.006, f: [f * 1.3], d: 0.12, gain: 0.2 }); } },
  wood: { len: 1.6, takes: 4, loud: -36, prio: 0, room: 0.7, make(b) { const f = b.vary(180, 0.3), n = 9 + Math.floor(b.rng.next() * 9); b.scatter(0, 1.1, n, (t, p) => b.modes({ t, f: [f * (1 + p * 0.18), f * 2.7, f * 4.4], g: [1, 0.5, 0.2], d: 0.05, gain: 0.5, spread: 0.01 })); } },
  chain: { len: 1.8, takes: 3, loud: -38, prio: 0, room: 0.7, make(b) { b.links(0, 1.4, 8, 0.4, 0.5); b.noise({ a: 0.3, d: 1, type: 'bp', f0: 760, f1: 900, q: 12, gain: 0.4, flutter: 0.6 }); } },
  sigh: { len: 2.2, takes: 3, loud: -39, prio: 0, room: 0.9, make(b) { b.throat({ a: 0.7, d: 1.3, f0: b.vary(170, 0.2), f1: 120, vowel: V.oo, vowel2: V.ah, air: 1, buzz: 0.03, gain: 1 }); } },
  spit: { len: 0.4, takes: 4, loud: -38, prio: 0, room: 0.3, make(b) { b.crackle(0, 0.3, 7, 1); } },

  // ---------------------------------------------------------------- paper and pencil
  uiHover: { len: 0.06, takes: 3, loud: -40, prio: 3, make(b) { b.noise({ a: 0.002, d: 0.035, type: 'bp', f0: b.vary(3200, 0.15), q: 1.2, gain: 1 }); } },
  uiClick: { len: 0.14, takes: 2, loud: -30, prio: 5, make(b) { b.modes({ f: [520, 1290], d: 0.045, gain: 0.8 }); b.noise({ a: 0.001, d: 0.02, type: 'bp', f0: 2400, gain: 0.4 }); } },
  uiOpen: { len: 0.45, takes: 2, loud: -30, prio: 5, make(b) { b.noise({ a: 0.06, d: 0.26, type: 'bp', f0: 1500, f1: 3900, f2: 2200, q: 0.7, gain: 1, flutter: 0.5, rate: 40 }); } },
  uiClose: { len: 0.35, takes: 2, loud: -30, prio: 5, make(b) { b.noise({ a: 0.03, d: 0.2, type: 'bp', f0: 3400, f1: 1300, q: 0.7, gain: 1, flutter: 0.5, rate: 40 }); thud(b, 0.13, 110, 0.05, 0.6); } },
  uiEquip: { len: 0.5, takes: 2, loud: -25, prio: 5, make(b) { b.noise({ a: 0.03, d: 0.14, type: 'bp', f0: 700, f1: 1500, q: 0.8, gain: 0.8 }); ironOn(b, 0.1, 980, 0.12, 0.25); thud(b, 0.1, 120, 0.07, 0.8); } },
  title: { len: 3.2, takes: 1, loud: -20, prio: 9, room: 0.7, make(b) { thud(b, 0, 70, 0.4, 1); b.scatter(0.05, 0.9, 18, (t, p) => b.modes({ t, f: [150 + p * 60, 410], d: 0.06, gain: 0.35, spread: 0.05 })); b.noise({ t: 0.1, a: 0.5, d: 1.9, type: 'lp', f0: 240, f1: 480, f2: 200, gain: 0.7 }); } },
  // ---------------------------------------------------------------- the Late House. New sounds go at the end: the place in this list is the seed.
  /** One penny landing in a pocket with others in it. Many of them are many quiet ones. */
  penny: { len: 0.32, takes: 7, gap: 0.045, loud: -31, prio: 1, room: 0.08, make(b) { const f = b.vary(2350, 0.17); b.modes({ f: [f, f * 1.62, f * 2.74], g: [1, 0.6, 0.25], d: [0.07, 0.05, 0.03], gain: 0.5, spread: 0.02 }); b.modes({ t: 0.035 + b.rng.next() * 0.03, f: [f * 1.06, f * 1.7], d: 0.035, gain: 0.22 }); b.noise({ a: 0.001, d: 0.025, type: 'bp', f0: 900, q: 0.8, gain: 0.3 }); } },
  /** A chest, or Osmer: a purse poured out. */
  purse: { len: 1.2, takes: 2, gap: 0.5, loud: -27, prio: 5, room: 0.15, make(b) { b.scatter(0, 0.75, 20, (t, p) => { const f = b.vary(2300, 0.3); b.modes({ t, f: [f, f * 1.6, f * 2.7], g: [1, 0.6, 0.25], d: [0.08, 0.05, 0.03], gain: 0.4 * (1 - p * 0.5) }); }); b.noise({ a: 0.05, d: 0.5, type: 'bp', f0: 1500, f1: 800, q: 0.7, gain: 0.25, flutter: 0.8, rate: 40 }); thud(b, 0.02, 150, 0.06, 0.4); } },
  /** Counted out on a wooden counter, one, two, and the rest pushed over. */
  coins: { len: 0.8, takes: 3, loud: -26, prio: 5, room: 0.12, make(b, k) {
    [0, 0.12 + k * 0.01, 0.23, 0.31, 0.37].slice(0, 4 + (k % 2)).forEach((t, i) => { const f = b.vary(2050, 0.12); b.modes({ t, f: [f, f * 1.61, f * 2.72], g: [1, 0.55, 0.2], d: [0.09, 0.06, 0.03], gain: 0.5 / (1 + i * 0.12) }); b.modes({ t, f: [240, 610], d: 0.04, gain: 0.4 }); });
    b.noise({ t: 0.42, a: 0.04, d: 0.16, type: 'bp', f0: 1900, f1: 1100, q: 0.8, gain: 0.35, flutter: 0.7, rate: 50 }); } },
  /** In, and out again, and what runs off it. */
  dip: { len: 2, takes: 2, loud: -23, prio: 6, room: 0.3, make(b) {
    b.noise({ a: 0.05, d: 0.32, type: 'lp', f0: 900, f1: 260, gain: 0.9 }).tone({ t: 0.05, a: 0.02, d: 0.2, f0: 190, f1: 95, gain: 0.5 }); bubbles(b, 0.12, 0.5, 9, 0.5);
    b.noise({ t: 0.55, a: 0.12, d: 0.4, type: 'bp', f0: 400, f1: 950, q: 0.8, gain: 0.5 }); b.scatter(0.85, 0.7, 5, (t) => { const f = b.vary(620, 0.3); b.tone({ t, a: 0.004, d: 0.06, f0: f, f1: f * 1.8, glide: 0.8, gain: 0.3 }); });
    [62, 69, 74].forEach((n, i) => b.tone({ t: 0.62 + i * 0.09, a: 0.06, d: 1.1, f0: midi(n), gain: 0.12 / (1 + i * 0.3) })); } },
  /** The same pot, and something comes out that did not go in. */
  dipChange: { len: 2.2, takes: 2, loud: -23, prio: 6, room: 0.4, make(b) {
    b.noise({ a: 0.05, d: 0.32, type: 'lp', f0: 760, f1: 240, gain: 0.9 }).tone({ t: 0.05, a: 0.02, d: 0.22, f0: 170, f1: 84, gain: 0.5 }); bubbles(b, 0.1, 0.8, 16, 0.55);
    glass(b, 0.62, 65, 0.7, 0.32); glass(b, 0.86, 64, 0.7, 0.32); glass(b, 1.1, 69, 1, 0.4); b.noise({ t: 0.6, a: 0.3, d: 0.5, type: 'bp', f0: 700, f1: 1700, q: 0.9, gain: 0.3 }); } },
  /** The cupboard: a latch, a hinge, cloth on a shelf, and shut. */
  cupboard: { len: 0.95, takes: 3, loud: -27, prio: 5, room: 0.15, make(b) {
    b.modes({ f: [980, 2210], d: 0.035, gain: 0.35 }); const f = b.vary(290, 0.15); b.scatter(0.05, 0.22, 11, (t, p) => b.modes({ t, f: [f * (1 + p * 0.3), f * 2.6], g: [1, 0.4], d: 0.028, gain: 0.3, spread: 0.01 }));
    b.noise({ t: 0.26, a: 0.04, d: 0.14, type: 'bp', f0: 750, f1: 420, q: 0.7, gain: 0.45 }); thud(b, 0.5, 118, 0.08, 0.9); b.modes({ t: 0.5, f: [205, 470, 890], d: 0.07, gain: 0.45 }); b.modes({ t: 0.54, f: [1020, 2300], d: 0.03, gain: 0.2 }); } },
  /** Home, heard from the wrong side of a door: the latch, the hinge, and the kitchen's own chord. */
  doorOpen: { len: 3.6, takes: 1, loud: -19, prio: 8, room: 0.45, make(b) {
    b.modes({ f: [760, 1830, 2900], g: [1, 0.5, 0.2], d: 0.06, gain: 0.5 }); thud(b, 0.01, 130, 0.07, 0.6); b.scatter(0.14, 0.75, 26, (t, p) => b.modes({ t, f: [230 + p * 95, 610 + p * 200], g: [1, 0.35], d: 0.035, gain: 0.26 * (1 - p * 0.4), spread: 0.015 }));
    b.noise({ t: 0.25, a: 0.5, d: 1.5, type: 'lp', f0: 300, f1: 900, f2: 380, gain: 0.6 }); [50, 57, 62, 66, 69].forEach((n, i) => { for (const s of [0.9985, 1.0015]) b.tone({ t: 0.35 + i * 0.07, a: 0.5, hold: 0.3, d: 2.2, f0: midi(n) * s, gain: 0.1 / (1 + i * 0.16) }); }); b.crackle(0.8, 2.2, 14, 0.1); } },
  /** Half a second between the cold and the warm. */
  doorPass: { len: 1.7, takes: 2, loud: -20, prio: 8, room: 0.4, make(b) {
    b.noise({ a: 0.22, d: 0.7, type: 'bp', f0: 320, f1: 1500, f2: 480, q: 0.7, gain: 1 }).noise({ a: 0.16, d: 0.5, type: 'lp', f0: 220, f1: 420, gain: 0.7 }); [62, 66, 69, 74].forEach((n, i) => b.tone({ t: 0.16 + i * 0.035, a: 0.12, d: 1.2, f0: midi(n), gain: 0.13 / (1 + i * 0.25) })); thud(b, 0.5, 120, 0.09, 0.5); b.modes({ t: 0.52, f: [700, 1720], d: 0.045, gain: 0.25 }); } },
  /** Everything she was carrying, all at once, on stone. */
  bundleFall: { len: 0.9, takes: 2, loud: -22, prio: 7, room: 0.35, make(b) { b.noise({ a: 0.01, d: 0.16, type: 'lp', f0: 700, f1: 260, gain: 1 }); thud(b, 0.01, 90, 0.12, 0.9); b.scatter(0.04, 0.4, 7, (t, p) => { const f = b.vary(1300, 0.4); b.modes({ t, f: [f, f * 1.7], d: 0.08, gain: 0.2 * (1 - p * 0.6) }); }); } },
  bundleGot: { len: 1.5, takes: 1, loud: -21, prio: 7, room: 0.3, make(b) { b.noise({ a: 0.04, d: 0.22, type: 'bp', f0: 520, f1: 1100, q: 0.7, gain: 0.8 }).noise({ t: 0.16, a: 0.02, d: 0.12, type: 'bp', f0: 1500, f1: 700, q: 0.9, gain: 0.5 }); [57, 62, 66, 69].forEach((n, i) => glass(b, 0.14 + i * 0.085, n, 0.95, 0.42)); } },
  footWood: { len: 0.24, takes: 5, loud: -25.5, prio: 2, room: 0.1, make(b) { thud(b, 0, 104, 0.06, 0.9); const f = b.vary(260, 0.12); b.modes({ f: [f, f * 2.3, f * 3.9], g: [1, 0.4, 0.15], d: 0.05, gain: 0.4 }); b.noise({ a: 0.003, d: 0.05, type: 'bp', f0: 1100, q: 0.8, gain: 0.35 }); } },
  /** Four people saying good evening, without the words. Low and tired, brisk, through the nose, level. */
  idaMurmur: { len: 1.5, takes: 3, loud: -27, prio: 7, room: 0.12, make(b, k) { say(b, 176, [[0, 0.26, V.eh, V.ah, 1], [0.34, 0.2, V.ah, V.oh, 0.94], [0.6, 0.5, V.oh, V.mm, 0.82]], k, 0.5, 0.32); } },
  bessMurmur: { len: 1.1, takes: 3, loud: -27, prio: 7, room: 0.12, make(b, k) { say(b, 222, [[0, 0.13, V.eh, V.eh, 1], [0.17, 0.12, V.ah, V.eh, 1.08], [0.33, 0.13, V.oh, V.ah, 0.98], [0.5, 0.26, V.ah, V.mm, 0.86]], k, 0.24, 0.42); } },
  tobitMurmur: { len: 1.2, takes: 3, loud: -27, prio: 7, room: 0.12, make(b, k) { say(b, 124, [[0, 0.16, V.oh, V.eh, 0.94], [0.21, 0.13, V.eh, V.ah, 1.06], [0.4, 0.4, V.oo, V.eh, 1.2]], k, 0.2, 0.62); } },
  maudMurmur: { len: 1.5, takes: 3, loud: -27, prio: 7, room: 0.12, make(b, k) { say(b, 192, [[0, 0.2, V.oh, V.oo, 1], [0.27, 0.16, V.ah, V.oh, 0.99], [0.5, 0.2, V.eh, V.oh, 0.98], [0.8, 0.34, V.oo, V.mm, 0.96]], k, 0.34, 0.34); } },
  ...SMALL_SOUNDS, ...WEIR_SOUNDS, ...FIELD_SOUNDS,
  ...MOMENT_SOUNDS, ...SCHOOL_SOUNDS, ...ORCHARD_SOUNDS, ...GATE_SOUNDS, ...WORK_SOUNDS, ...TOLL_SOUNDS, ...QUARRY_SOUNDS, ...FARTHING_SOUNDS,
  ...SNOW_SOUNDS, ...LONGWAY_SOUNDS, ...NOTICE_SOUNDS,
  /** One of the dead goes up like an old candle end: it catches, and it spits. */
  burntUp: { len: 1.15, takes: 3, gap: 0.09, loud: -25, prio: 4, room: 0.25, make(b) { catchFire(b, 0, 0.8, 0.55); puff(b, 0.02, 0.5); b.crackle(0.08, 0.9, 14, 0.7); } },
});
export type SoundName = keyof typeof SOUNDS;
export const SOUND_NAMES = Object.keys(SOUNDS) as SoundName[];

/** What only the abbey's own dead and rooms need. A night elsewhere does without. */
const ABBEYS: readonly SoundName[] = ['fallMonk', 'noticeMonk', 'slamRise', 'slam', 'lob', 'splat', 'hitOsmer', 'osmerSweep', 'osmerRise', 'osmerGasp', 'osmerFloor', 'osmerReach', 'osmerSnuffout', 'osmerSummon', 'osmerStrike', 'footWax'];
const ANY_JOB = 99, HIS = 100;
/** Which night needs a sound, by AreaId; -1 all of them; from 10 on a small job, by JobId, and ANY_JOB all of those. */
const NEEDED = Int8Array.from(SOUND_NAMES, (n) => (n in WEIR_SOUNDS ? 1 : n in FIELD_SOUNDS ? 2 : n in SCHOOL_SOUNDS ? 3 : n in SNOW_SOUNDS ? 4 : n in ORCHARD_SOUNDS ? 10 + JobId.Orchard : n in GATE_SOUNDS ? 10 + JobId.Gate : n in TOLL_SOUNDS ? 10 + JobId.Toll : n in QUARRY_SOUNDS ? 10 + JobId.Quarry : n in LONGWAY_SOUNDS ? 10 + JobId.Home : n in NOTICE_SOUNDS ? 10 + JobId.Notice : n in WORK_SOUNDS ? ANY_JOB : n in FARTHING_SOUNDS ? HIS : -1));
/** What the river sounds like at the Weir it sounds like at the Ferry School, which is on the same one. */
const BOTH_BANKS: readonly SoundName[] = ['footCobble', 'footWade', 'footWadeSoft', 'lap', 'hull'];
/** And there is a brook across the lane. */
const BROOK: readonly SoundName[] = ['footWade', 'footWadeSoft'];
/** Which night this is. abbeys: whether the abbey's dead walk there. cls: who goes in. */
export interface Night { area: number; abbeys: boolean; cls: number; /** JobId. */ job?: number; /** Everybody comes: the dead of all four places. */ all?: boolean; /** Farthing goes along. */ dog?: boolean; /** There is thunder tonight. */ thunder?: boolean }
/** What the Wake has from the other jobs: wax that is got, a ring that is full, and the candle that flares. */
const BORROWED: readonly SoundName[] = ['appleGot', 'appleTen', 'gateMended'];
/** Whoever keeps a light stays with it. */
const BOSSES = /hester|harvey|allbright|osmer/i;
/** Whether a sound (by its place in SOUND_NAMES) is made for that night. */
export const needs = (i: number, q: Night) => (SOUND_NAMES[i] === 'nightThunder' && !q.thunder ? false : NEEDED[i]! < 0 ? q.abbeys || !ABBEYS.includes(SOUND_NAMES[i]!) : NEEDED[i] === HIS ? q.dog === true : NEEDED[i] === ANY_JOB ? (q.job ?? 0) > 0 : NEEDED[i]! >= 10 ? NEEDED[i]! - 10 === q.job || (q.all === true && BORROWED.includes(SOUND_NAMES[i]!)) : (q.all === true && NEEDED[i] !== 4 && !BOSSES.test(SOUND_NAMES[i]!)) || NEEDED[i] === q.area || (q.area === 3 && BOTH_BANKS.includes(SOUND_NAMES[i]!)) || (q.area === 4 && BROOK.includes(SOUND_NAMES[i]!)));
const KIT = [{}, RINGER_SOUNDS, SEXTON_SOUNDS, TELLER_SOUNDS, BIDDER_SOUNDS, EATER_SOUNDS] as const;
/** What only somebody who is not going in tonight would make. It is baked last, and nobody waits for it: before the first step they can still change places. */
export const canWait = (name: string, cls: number) => name in FARTHING_SOUNDS || KIT.some((k, i) => i !== cls && name in k);

/** A few syllables: when, how long, from one vowel to another, how high. Every take leans a little differently. */
function say(b: Bench, f: number, words: readonly (readonly [number, number, readonly number[], readonly number[], number])[], take: number, air: number, buzz: number) {
  const up = [1, 1.05, 0.96][take]!, pace = [1, 0.92, 1.1][take]!;
  words.forEach(([t, d, from, to, h], i) => { const p = f * up * h * (take === 1 && i === words.length - 1 ? 1.1 : 1); b.throat({ t: t * pace + 0.02, a: 0.045, hold: d * 0.45 * pace, d: d * pace * 0.9, f0: b.vary(p, 0.03), f1: b.vary(p * 0.93, 0.03), vowel: from, vowel2: to, air, buzz, gain: 1 / (1 + i * 0.12) }); });
}
function bubbles(b: Bench, t0: number, dur: number, n: number, gain: number) {
  b.scatter(t0, dur, n, (t) => { const f = 130 + b.rng.next() * 340, d = 0.03 + b.rng.next() * 0.05; b.tone({ t, a: d * 0.35, d, f0: f, f1: f * 2.1, glide: 1.3, gain: gain * (0.3 + b.rng.next() * 0.7) }); });
}
function glass(b: Bench, t: number, n: number, d: number, gain: number) {
  const f = midi(n); b.tone({ t, a: 0.012, d, f0: f, gain: gain * 0.5, vib: 0.003, vibRate: 4.6 }).tone({ t, a: 0.01, d: d * 0.5, f0: f * 2.76, gain: gain * 0.07 }).tone({ t, a: 0.02, d: d * 0.8, f0: f * 2, gain: gain * 0.12 });
}
function add(b: Bench, x: Float32Array, gain: number) { for (let i = 0; i < Math.min(b.n, x.length); i++) b.out[i] = b.out[i]! + x[i]! * gain; }

// ---------------------------------------------------------------------------------------------- the band

/** A few notes of each instrument; the player bends the nearest one to pitch. */
export const NOTES = {
  /** Long, alone. */ solo: [36, 41, 46, 51, 57, 63], /** Long, three together, low. */ low: [26, 33, 38, 45],
  /** Short strokes. */ short: [26, 33, 38, 45, 51], /** Her. */ hum: [62, 67, 73],
  /** The one in the Late House, on its nail by the hearth. */ pluck: [38, 45, 52, 58, 64, 70, 76],
  /** The Weir's: a wet finger round the rim of a glass. */ glass: [52, 58, 64, 70, 76],
  /** The Long Field's: a reed somebody cut himself, */ reed: [50, 55, 60, 65, 70, 74], /** and what goes on under it. */ drone: [31, 38, 45],
  /** The school's: a harmonium that a parish gave up on, with a foot to blow it. */ harm: [45, 50, 55, 60, 65, 70, 74],
  /** The Round's: somebody whistling under his breath, so as not to wake anybody. */ whistle: [71, 76, 81, 86],
} as const;
export type Instrument = keyof typeof NOTES;
const BAND: Record<Instrument, { len: number; loud: number }> = { solo: { len: 5.6, loud: -20 }, low: { len: 7, loud: -20 }, short: { len: 0.85, loud: -20 }, hum: { len: 2.8, loud: -20 }, pluck: { len: 3.2, loud: -20 }, glass: { len: 4.2, loud: -20 }, reed: { len: 3.4, loud: -20 }, drone: { len: 7, loud: -20 }, harm: { len: 4.4, loud: -20 }, whistle: { len: 2.6, loud: -20 } };
/** Which night an instrument is packed for, by AreaId. Those that are not here always come. */
const PACKED: Partial<Record<Instrument, number>> = { glass: 1, reed: 2, drone: 2, harm: 3, whistle: 4 };

export interface Baked { name: string; take: number; data: Float32Array<ArrayBuffer>; extra?: Float32Array<ArrayBuffer> }
type Job = () => Baked;
const own = (x: Float32Array) => (x.byteOffset === 0 && x.byteLength === x.buffer.byteLength ? x : x.slice()) as Float32Array<ArrayBuffer>;

/**
 * Seconds, size in metres, brightness, seed, by AreaId and then Space. The abbey: a stair, a hall, a tower. The Weir: the same small room (the house is
 * everywhere the same), wet walls with sky over them, and the wheelhouse. The Field: a barn full of straw, a yard between ricks, and open country, which
 * hardly answers and does it late. The Round: snow on everything, which answers nobody.
 */
const ROOMS_OF = [
  [[1.1, 4, 0.5, 11], [2.3, 13, 0.36, 12], [4, 26, 0.26, 13]],
  [[1.1, 4, 0.5, 11], [1.5, 17, 0.42, 21], [3.1, 21, 0.3, 22]],
  [[0.7, 9, 0.3, 31], [0.8, 15, 0.24, 32], [1.7, 44, 0.16, 33]],
  [[0.55, 7, 0.36, 41], [1.05, 14, 0.32, 42], [1.5, 38, 0.1, 43]],
  [[0.5, 7, 0.24, 51], [0.6, 13, 0.16, 52], [1.1, 40, 0.07, 53]],
] as const;
export const roomShapes = (area: number) => ROOMS_OF[area] ?? ROOMS_OF[0]!;

/** How many of the jobs come first because the mix cannot be built without them: the rooms, the air, the flames, the rain, and the two strips of a place outdoors. */
export const firstJobs = (area: number) => (area > 0 ? 8 : 6);
const strip = (sr: number, seconds: number, seed: number, over: number, loud: number, make: (b: Bench) => void) => { const b = new Bench(sr, seconds, seed); make(b); return own(finish(b.loop(over), sr, loud, 0.9, true)); };
/** The near one and the far one of each place, by AreaId. */
const BEDS: readonly (readonly ((sr: number, seed: number) => Float32Array<ArrayBuffer>)[])[] = [[], [
  // The river along a wall: it never does the same thing twice, and never anything else.
  (sr, seed) => strip(sr, 11, seed, 2, -27, (b) => {
    b.noise({ a: 0.001, hold: 10.9, d: 0.1, type: 'bp', f0: 520, f1: 760, f2: 540, q: 0.8, gain: 0.55, flutter: 0.75, rate: 5 }).noise({ a: 0.001, hold: 10.9, d: 0.1, type: 'bp', f0: 1500, f1: 1250, f2: 1500, q: 0.7, gain: 0.16, flutter: 0.8, rate: 9 });
    b.scatter(0, 10.8, 170, (t) => { const f = 240 + b.rng.next() * b.rng.next() * 900; b.tone({ t, a: 0.006, d: 0.03 + b.rng.next() * 0.07, f0: f, f1: f * (1.2 + b.rng.next() * 0.7), glide: 1, gain: 0.3 * b.rng.next() * b.rng.next() }); }, 1);
  }),
  // The weir itself, round a bend: only the weight of it gets here.
  (sr, seed) => strip(sr, 9, seed, 2, -27, (b) => { b.noise({ a: 0.001, hold: 8.9, d: 0.1, type: 'lp', f0: 460, q: 0.5, gain: 1, flutter: 0.25, rate: 2 }).noise({ a: 0.001, hold: 8.9, d: 0.1, type: 'bp', f0: 900, f1: 1050, f2: 900, q: 0.6, gain: 0.16, flutter: 0.4, rate: 3 }); }),
], [
  // Wind in dry corn: it arrives, goes over, and is a while coming again.
  (sr, seed) => strip(sr, 13, seed, 3, -28, (b) => { b.noise({ a: 0.001, hold: 12.9, d: 0.1, type: 'bp', f0: 1500, f1: 2300, f2: 1600, q: 0.6, gain: 0.5, flutter: 0.9, rate: 0.7 }).noise({ a: 0.001, hold: 12.9, d: 0.1, type: 'bp', f0: 2300, f1: 1900, q: 0.8, gain: 0.28, flutter: 0.95, rate: 23 }).noise({ a: 0.001, hold: 12.9, d: 0.1, type: 'bp', f0: 480, f1: 620, f2: 460, q: 0.8, gain: 0.35, flutter: 0.8, rate: 0.6 }); }),
  // Crickets, all along the hedge, none of them near: five or six, each with its own idea of the time.
  (sr, seed) => strip(sr, 9, seed, 1.5, -33, (b) => {
    for (let i = 0; i < 6; i++) { const f = 1950 + b.rng.next() * 600, every = 0.55 + b.rng.next() * 0.55, g = 0.15 + b.rng.next() * 0.35; for (let t = b.rng.next() * every; t < 8.8; t += every * (0.96 + b.rng.next() * 0.08)) for (let k = 0; k < 3; k++) b.tone({ t: t + k * 0.042, a: 0.008, d: 0.034, f0: f, f1: f * 0.985, gain: g }); }
    b.filter('lp', 2700).noise({ a: 0.001, hold: 8.9, d: 0.1, type: 'lp', f0: 700, gain: 0.06, flutter: 0.3, rate: 1 });
  }),
], [
  // The river going by under a floor: slow, close, and with something always knocking in it that isn't at the door.
  (sr, seed) => strip(sr, 12, seed, 2.5, -28, (b) => {
    b.noise({ a: 0.001, hold: 11.9, d: 0.1, type: 'lp', f0: 380, f1: 520, f2: 380, q: 0.6, gain: 0.8, flutter: 0.7, rate: 1.3 }).noise({ a: 0.001, hold: 11.9, d: 0.1, type: 'bp', f0: 760, f1: 620, f2: 760, q: 0.9, gain: 0.3, flutter: 0.85, rate: 3 });
    b.scatter(0, 11.7, 60, (t) => { const f = 150 + b.rng.next() * b.rng.next() * 420; b.tone({ t, a: 0.012, d: 0.05 + b.rng.next() * 0.09, f0: f, f1: f * (1.3 + b.rng.next() * 0.6), glide: 1.1, gain: 0.3 * b.rng.next() * b.rng.next() }); }, 1);
  }),
  // The other bank, when there is one: wide water, wind in a wire, and all of it through wool.
  (sr, seed) => strip(sr, 11, seed, 2.5, -31, (b) => { b.noise({ a: 0.001, hold: 10.9, d: 0.1, type: 'bp', f0: 330, f1: 430, f2: 330, q: 0.6, gain: 1, flutter: 0.5, rate: 0.6 }).noise({ a: 0.001, hold: 10.9, d: 0.1, type: 'bp', f0: 588, f1: 622, f2: 588, q: 9, gain: 0.14, flutter: 0.9, rate: 0.5 }); }),
], [
  // Snow coming down: it can be heard, if one stands still, as wool can be heard. Big flakes, and now and then one that hits a sleeve.
  (sr, seed) => strip(sr, 10, seed, 2, -34, (b) => {
    b.noise({ a: 0.001, hold: 9.9, d: 0.1, type: 'bp', f0: 1500, f1: 1750, f2: 1500, q: 0.5, gain: 0.34, flutter: 0.55, rate: 2 }).noise({ a: 0.001, hold: 9.9, d: 0.1, type: 'lp', f0: 300, f1: 360, f2: 300, gain: 0.4, flutter: 0.5, rate: 0.8 });
    b.scatter(0, 9.8, 120, (t) => b.noise({ t, a: 0.004, d: 0.02 + b.rng.next() * 0.03, type: 'bp', f0: 1200 + b.rng.next() * 1500, q: 1.1, gain: 0.3 * b.rng.next() * b.rng.next() }));
  }),
  // The wind along the roofs, over the wall and down the lane, and round again by the back gardens.
  (sr, seed) => strip(sr, 13, seed, 3, -30, (b) => { b.noise({ a: 0.001, hold: 12.9, d: 0.1, type: 'bp', f0: 260, f1: 400, f2: 270, q: 0.8, gain: 1, flutter: 0.75, rate: 0.5 }).noise({ a: 0.001, hold: 12.9, d: 0.1, type: 'bp', f0: 392, f1: 440, f2: 388, q: 13, gain: 0.2, flutter: 0.92, rate: 0.4 }); }),
]];

/** Everything there is to bake for a night in one place, as a list of small jobs, so that progress can be shown. `only`: names, for tests. */
export function jobs(sr: number, night: Night, only?: ReadonlySet<string>): Job[] {
  const list: Job[] = [], late: Job[] = [], { area, cls } = night;
  roomShapes(area).forEach(([s, size, dull, seed], take) => list.push(() => { const [l, r] = roomImpulse(sr, s, size, dull, seed); return { name: '@room', take, data: own(l), extra: own(r) }; }));
  (BEDS[area] ?? []).forEach((make, take) => list.push(() => ({ name: '@bed', take, data: make(sr, 61 + take * 2 + area * 10), extra: make(sr, 62 + take * 2 + area * 10) })));
  // Air moving through the building: one long strip each side, filtered live for each room.
  list.push(() => {
    const side = (seed: number) => { const b = new Bench(sr, 15, seed); b.noise({ a: 0.001, hold: 14.9, d: 0.1, type: 'lp', f0: 1500, gain: 0.6, flutter: 0.35, rate: 0.6 }).noise({ a: 0.001, hold: 14.9, d: 0.1, type: 'bp', f0: 210, f1: 330, f2: 220, q: 1.4, gain: 1.2, flutter: 0.7, rate: 0.5 }).noise({ a: 0.001, hold: 14.9, d: 0.1, type: 'bp', f0: 610, f1: 470, f2: 600, q: 7, gain: 0.35, flutter: 0.9, rate: 0.8 }); return own(finish(b.loop(3), sr, -24, 0.9, true)); };
    return { name: '@air', take: 0, data: side(41), extra: side(42) };
  });
  // Many flames, seen as sound: a low flutter.
  list.push(() => { const b = new Bench(sr, 9, 77); b.noise({ a: 0.001, hold: 8.9, d: 0.1, type: 'lp', f0: 330, q: 0.6, gain: 1, flutter: 0.92, rate: 11 }).crackle(0, 8.9, 26, 0.1, 1); return { name: '@flame', take: 0, data: own(finish(b.loop(1.5), sr, -24, 0.9, true)) }; });
  // Rain on a roof, and nearer, on glass. The Late House only.
  list.push(() => {
    const b = new Bench(sr, 8, 91); b.noise({ a: 0.001, hold: 7.9, d: 0.1, type: 'lp', f0: 1300, q: 0.5, gain: 0.5, flutter: 0.35, rate: 3 }).noise({ a: 0.001, hold: 7.9, d: 0.1, type: 'hp', f0: 3800, gain: 0.05, flutter: 0.5, rate: 5 });
    b.scatter(0, 7.9, 150, (t) => { const f = b.vary(1500, 0.5); b.tone({ t, a: 0.001, d: 0.02 + b.rng.next() * 0.02, f0: f, f1: f * 1.4, gain: 0.14 * b.rng.next() * b.rng.next() }); });
    return { name: '@rain', take: 0, data: own(finish(b.loop(1.2), sr, -26, 0.9, true)) };
  });
  SOUND_NAMES.forEach((name, i) => {
    if (!needs(i, night) || (only && !only.has(name))) return;
    const s: SoundSpec = SOUNDS[name], to = canWait(name, cls) ? late : list;
    for (let take = 0; take < s.takes; take++) to.push(() => {
      const b = new Bench(sr, s.len, 7919 * (i + 1) + take * 131); s.make(b, take);
      const x = s.loop ? b.loop(s.loop) : b.out;
      return { name, take, data: own(finish(x, sr, s.loud, 0.95, s.loop !== undefined)) };
    });
  });
  (Object.keys(NOTES) as Instrument[]).filter((ins) => (PACKED[ins] ?? area) === area && (!only || only.has(`@${ins}`))).forEach((ins) => NOTES[ins].forEach((n, take) => list.push(() => {
    const { len, loud } = BAND[ins], f = midi(n);
    const x = ins === 'hum' ? hum(sr, f, len, n) : ins === 'pluck' ? plucked(sr, f, len, n * 17 + 3) : ins === 'glass' || ins === 'reed' || ins === 'drone' || ins === 'harm' || ins === 'whistle' ? blown(sr, f, len, n * 13 + 7, ins) : bowed(sr, f, len, n * 31 + 5, ins === 'solo' ? { attack: 0.55, release: 1.6, players: 1 } : ins === 'low' ? { attack: 1.4, release: 2.4, players: 3, bright: 0.7, vib: 0.002 } : { short: true, players: 2, bite: 1.3, attack: 0.02, release: 0.2 });
    return { name: `@${ins}`, take, data: own(finish(x, sr, loud, 0.95)) };
  })));
  // Skin drums, struck soft and hard.
  [0, 1].forEach((take) => list.push(() => {
    const b = new Bench(sr, 1.4, 900 + take); b.tone({ a: 0.002, d: 0.9, f0: take ? 104 : 82, f1: take ? 52 : 47, glide: 0.12, gain: 1 }).modes({ f: [88, 141, 197], g: [1, 0.5, 0.3], d: 0.35, gain: 0.35 }).noise({ a: 0.001, d: 0.05, type: 'lp', f0: take ? 1500 : 620, gain: take ? 0.7 : 0.4 });
    return { name: '@drum', take, data: own(finish(b.out, sr, -18)) };
  }));
  return list.concat(late);
}
