import { midi, type Bench } from '../dsp.ts';
import type { SoundSpec } from '../sounds.ts';

/**
 * A bell with its real partials: the hum an octave under the note, the note, the minor third that makes it a bell, the fifth, the octave, and what rings above.
 * `d` is how long the note itself lasts. Hand-held bells are damped by the hand, so in a crowd they stay short.
 */
const bell = (b: Bench, t: number, f: number, d: number, gain: number) => b.modes({
  t, f: [f * 0.5, f, f * 1.2, f * 1.5, f * 2, f * 2.67, f * 4.02, f * 5.3], g: [0.55, 0.8, 0.62, 0.3, 0.7, 0.34, 0.2, 0.1], d: [d * 1.5, d, d * 0.85, d * 0.55, d * 0.6, d * 0.35, d * 0.22, d * 0.14], gain, a: 0.0012, spread: 0.0025,
});
/** The clapper itself: iron on bronze, over at once. */
const clapper = (b: Bench, t: number, gain: number) => b.noise({ t, a: 0.0005, d: 0.03, type: 'bp', f0: 2600, f1: 1400, q: 0.9, gain }).modes({ t, f: [1730, 2890, 4310], g: [1, 0.6, 0.35], d: 0.05, gain: gain * 0.35, spread: 0.03 });
const thud = (b: Bench, t: number, f: number, d: number, gain: number) => b.tone({ t, f0: b.vary(f * 2.2), f1: b.vary(f), glide: 0.18, a: 0.001, d, gain });

/** Everything of his is in D, with the third of the mode the whole game is in: D, F, A. */
const D3 = midi(50), A3 = midi(57), D4 = midi(62), F4 = midi(65), A4 = midi(69);

/** The Ringer's own sounds. Names begin with 'ringer'. */
export const RINGER_SOUNDS = {
  /** A pole with a bell on it going round: more air than a blade, and the bell just awake in it. */
  ringerSwing: { len: 0.55, takes: 3, loud: -25, prio: 5, room: 0.15, make(b) {
    b.noise({ a: 0.16, d: 0.26, type: 'bp', f0: 210, f1: b.vary(620), f2: 260, q: 1.3, gain: 1 }).noise({ t: 0.05, a: 0.12, d: 0.18, type: 'bp', f0: 1300, f1: 2100, f2: 900, q: 0.8, gain: 0.18 }); bell(b, 0.12, A4, 0.22, 0.03); } },
  ringerToll: { len: 0.8, takes: 4, gap: 0.05, loud: -20, prio: 6, room: 0.3, make(b, k) { clapper(b, 0, 0.4); bell(b, 0, [D4, F4, D4, A4][k]!, 0.6, 0.6); thud(b, 0, 92, 0.1, 0.7); } },
  ringerTollLow: { len: 1.5, takes: 2, gap: 0.05, loud: -15, prio: 7, room: 0.4, make(b) {
    clapper(b, 0, 0.7); bell(b, 0, A3, 1.05, 0.8); thud(b, 0, 52, 0.3, 1.2); b.noise({ a: 0.001, d: 0.12, type: 'lp', f0: 900, f1: 220, gain: 0.8 }).crumbs(0.02, 0.3, 12, 0.3).drive(1.4); } },
  /** One stroke, and the ring that goes out from it: the low bell under it, air pushed away over it. */
  ringerPeal: { len: 2.4, takes: 2, loud: -13, prio: 8, room: 0.5, make(b) {
    clapper(b, 0, 0.8); bell(b, 0, D3 * 2, 1.7, 0.7); bell(b, 0.004, D3, 1.5, 0.5); thud(b, 0, 58, 0.35, 0.9);
    b.noise({ a: 0.03, d: 0.55, type: 'bp', f0: 420, f1: 1500, f2: 700, q: 0.8, gain: 0.55 }).drive(1.25); } },
  /** The hum of one body let go: a glass note and a crack. Ten of them in a third of a second are a handful of bells, not a noise. */
  ringerBurst: { len: 0.6, takes: 6, gap: 0.03, loud: -21, prio: 5, room: 0.35, make(b, k) {
    const f = [A4, D4 * 2, F4 * 2, A4 * 2, D4 * 2, F4][k]!; b.modes({ f: [f, f * 1.2, f * 2, f * 2.67], g: [1, 0.5, 0.5, 0.2], d: [0.42, 0.3, 0.2, 0.1], gain: 0.7, spread: 0.004 });
    b.noise({ a: 0.0006, d: 0.07, type: 'bp', f0: b.vary(1500, 0.2), f1: 500, q: 1, gain: 0.9 }); thud(b, 0, 110, 0.08, 0.6); b.crumbs(0.005, 0.16, 10, 0.5); } },
  /** The spare bell put up: two feet on stone, a yoke dropping into its place. */
  ringerHang: { len: 0.7, takes: 2, loud: -21, prio: 6, room: 0.25, make(b) {
    thud(b, 0, 96, 0.1, 1); thud(b, 0.07, 110, 0.08, 0.7); b.modes({ f: [240, 610, 1130], g: [1, 0.5, 0.25], d: 0.07, gain: 0.7, spread: 0.06 }).modes({ t: 0.16, f: [330, 790, 1490], g: [1, 0.6, 0.3], d: 0.08, gain: 0.5, spread: 0.05 }); b.links(0.1, 0.25, 4, 0.14, 0.7); } },
  /** It tolls by itself, seven times. Further off than his own, and rounder. */
  ringerBell: { len: 1.5, takes: 2, gap: 0.2, loud: -21, prio: 5, room: 0.6, make(b) { bell(b, 0, F4, 1.05, 0.7); b.noise({ a: 0.001, d: 0.04, type: 'bp', f0: 1100, q: 0.8, gain: 0.35 }); b.filter('lp', 3400); } },
  /** Leather buckled round the clapper. */
  ringerMuffle: { len: 0.6, takes: 2, loud: -20, prio: 7, room: 0.15, make(b) {
    b.noise({ a: 0.02, d: 0.16, type: 'bp', f0: 520, f1: 260, q: 0.9, gain: 1 }).noise({ t: 0.05, a: 0.05, d: 0.2, type: 'bp', f0: 1900, f1: 1200, q: 0.8, gain: 0.2, flutter: 0.6, rate: 30 }); thud(b, 0.1, 74, 0.2, 1.1); bell(b, 0.1, D4, 0.35, 0.4); b.filter('lp', 760); } },
  /** All that was kept in, at once. */
  ringerLetGo: { len: 2.2, takes: 1, loud: -13, prio: 8, room: 0.5, make(b) {
    clapper(b, 0, 0.6); bell(b, 0, A3, 1.6, 0.6); bell(b, 0.02, D3, 1.6, 0.6); thud(b, 0, 46, 0.5, 1.3); b.noise({ a: 0.012, d: 0.7, type: 'lp', f0: 1900, f1: 700, f2: 180, gain: 1 }).drive(1.6); } },
  ringerRush: { len: 0.75, takes: 2, loud: -20, prio: 6, room: 0.2, make(b) {
    b.noise({ a: 0.1, hold: 0.2, d: 0.32, type: 'bp', f0: 240, f1: 760, f2: 420, q: 1, gain: 1 }); for (let i = 0; i < 4; i++) { const t = 0.02 + i * 0.12; thud(b, t, 84, 0.07, 0.6); bell(b, t + 0.03, D4 * (i % 2 ? 1 : 1.2), 0.14, 0.12); } } },
  ringerSlam: { len: 1.9, takes: 2, loud: -13, prio: 8, room: 0.45, make(b) {
    clapper(b, 0, 0.9); bell(b, 0, D4, 0.9, 0.6); bell(b, 0.003, D3 * 1.004, 0.9, 0.4); b.tone({ a: 0.001, d: 0.5, f0: 112, f1: 38, glide: 0.3, gain: 1.4 }).noise({ a: 0.001, d: 0.22, type: 'lp', f0: 2400, f1: 500, f2: 150, gain: 1.2 }).crumbs(0.03, 0.8, 34, 0.6).drive(1.7); } },
  /** One of the nine. Cut short by the next. */
  ringerNine: { len: 1.1, takes: 2, gap: 0.1, loud: -17, prio: 8, room: 0.5, make(b) { clapper(b, 0, 0.6); bell(b, 0, D4, 0.75, 0.7); bell(b, 0.002, D3, 0.8, 0.35); thud(b, 0, 66, 0.2, 0.7); } },
  ringerNinth: { len: 4, takes: 1, loud: -11, prio: 9, room: 0.7, make(b) {
    clapper(b, 0, 1); bell(b, 0, D3, 3.3, 0.8); bell(b, 0.004, A3, 2.4, 0.3); bell(b, 0.006, D4, 2.6, 0.45); b.tone({ a: 0.002, d: 1, f0: 116, f1: 36, glide: 0.25, gain: 1.4 }).noise({ a: 0.002, d: 0.9, type: 'lp', f0: 3200, f1: 800, f2: 170, gain: 1.1 }).drive(1.5); } },
  ringerStep: { len: 0.5, takes: 3, loud: -23, prio: 6, room: 0.2, make(b) { b.noise({ a: 0.03, d: 0.2, type: 'bp', f0: 300, f1: 1100, f2: 380, q: 1, gain: 1 }); thud(b, 0.02, 90, 0.09, 0.8); bell(b, 0.05, F4, 0.25, 0.2); } },
} satisfies Record<string, SoundSpec>;
