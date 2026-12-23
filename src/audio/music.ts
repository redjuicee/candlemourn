/**
 * The band: a few bowed strings, a skin drum, and somebody humming.
 *
 * Everything is written in eighths, six to the bar, one long lilting tempo for the whole night. There
 * is one song in it. It belongs to Linnet, its line has nine notes, and she always lost her place at
 * nine, so whenever a piece of it is heard before the end it stops after the eighth. At the very
 * end it is sung through, and the ninth note is there.
 *
 * In the Late House somebody plays it on a small gut-strung thing, all of it, as often as you like,
 * with the ninth note in its place every time. Nobody has told them that she died.
 *
 * Down at the Weir the same tunes go in a slow three, on low strings and wet glasses. In the Long Field they
 * lie over a drone, on a reed, and whatever beats there beats one, two, and wide. At the Ferry School they are on a
 * harmonium with a key that sticks, played by somebody with a class to keep an eye on. With every lamp that takes, one hand
 * more is wanted elsewhere; at the very end all of it is there. Up the lane, in the snow, a bass walks from gate to gate
 * and somebody whistles a round of his own over it, which never gets its last note until he is in.
 */
import { Rng } from '../core/math.ts';
import { AreaId, type Place } from '../game/ids.ts';
import type { Bank } from './bank.ts';
import type { Mixer } from './mixer.ts';
import { NOTES, type Instrument } from './sounds.ts';

export type MusicState = 'none' | 'walk' | 'fight' | 'stair' | 'boss1' | 'boss2' | 'boss3' | 'naming' | 'song' | 'after' | 'dead' | 'home';
export const EIGHTH = 0.345;

/** Her song. Eight notes, long and short by turns, then the ninth, which is held. */
export const SONG: readonly (readonly number[])[] = [
  [62, 65, 67, 69, 72, 69, 67, 64, 62],
  [62, 65, 67, 69, 72, 74, 72, 69, 67],
  [69, 72, 74, 72, 69, 67, 69, 65, 64],
  [62, 65, 67, 69, 72, 69, 65, 64, 62],
];
/** Bass under it, three bars to a line; the last bar of all turns to the major. */
const UNDER = [[38, 33, 38], [38, 34, 36], [41, 31, 33], [34, 33, 38]] as const;
const WALK: Record<Place, readonly number[]> = {
  stair: [38, 38, 34, 33], well: [38, 36, 34, 36], pouring: [33, 36, 38, 31], belfry: [31, 31, 33, 34], names: [38, 41, 34, 33], ninth: [38, 38, 38, 38], keeping: [38, 34, 38, 39], house: [41, 36, 38, 36],
  landing: [38, 38, 34, 33], towpath: [38, 36, 34, 36], nets: [33, 36, 38, 31], lane: [38, 41, 34, 33], eels: [31, 31, 33, 34], race: [38, 38, 38, 38], wheelhouse: [38, 34, 38, 39],
  gap: [38, 38, 34, 33], headland: [38, 36, 34, 36], barn: [33, 36, 38, 31], corn: [38, 41, 34, 33], stackyard: [31, 31, 33, 34], lastrow: [38, 38, 38, 38], topfield: [38, 34, 38, 39],
  stage: [38, 38, 34, 33], yard: [38, 36, 34, 36], infants: [33, 36, 38, 31], cloaks: [31, 31, 33, 34], longroom: [38, 41, 34, 33], causeway: [38, 38, 38, 38], lamphead: [38, 34, 38, 39],
  lanetop: [40, 40, 36, 35], green: [40, 38, 36, 38], smithy: [35, 38, 40, 33], gardens: [33, 33, 35, 36], row: [40, 43, 36, 35], stones: [40, 40, 40, 40], lastlane: [40, 36, 40, 41],
};
const TONES = [50, 52, 53, 55, 57, 60, 62, 64, 65] as const;
/** Which eighths the short strokes fall on, from hardly any to all of them. */
const PULSE = [[1, 0, 0, 0.55, 0, 0], [1, 0, 0.5, 0.75, 0, 0.4], [1, 0.4, 0.55, 0.85, 0.4, 0.6]] as const;

/** How long an eighth is in each place, by AreaId. The song and the house keep their own. */
const PACE = [EIGHTH, 0.4, 0.375, 0.36, 0.33] as const;
/** What brings the three scores to the same loudness (test/qa/ears.mjs --area=). */
const LEVEL = [1, 1.25, 1.33, 1.3, 1.3] as const;
/** The Weir: the first of three, and two that lean on it. */
const THREE = [[1, 0, 0.42, 0, 0.5, 0], [1, 0, 0.6, 0.3, 0.68, 0], [1, 0.36, 0.7, 0.42, 0.78, 0.5]] as const;
/** The river under her: up and over and down again, in semitones over the root. */
const RIVER = [0, 7, 12, 15, 12, 7] as const, SWELL = [0.75, 0.6, 0.8, 1, 0.8, 0.6] as const;
/** The Field: one, two, and wide. */
const REAP = [[0.9, 0, 0.72, 0, 1, 0], [1, 0, 0.8, 0, 1.1, 0.4], [1, 0.3, 0.86, 0.3, 1.15, 0.55]] as const, SWING = [0, 0, 2, 2, 7, 5] as const;

/** The Ferry School: a skipping rope, which has six in a bar and minds if you come in late. */
const SKIP = [[1, 0, 0, 0.7, 0, 0.45], [1, 0, 0.5, 0.82, 0, 0.6], [1, 0, 0.62, 0.92, 0.5, 0.68]] as const, TABLE = [0, 0, 7, 12, 10, 7] as const;
/** Her lamp: five notes to a bar of six, so that it comes round somewhere else each time, as a beam does. */
const BEAM = [0, 3, 7, 10, 7] as const, BEAM_AT = [-0.45, -0.15, 0.2, 0.45, 0.1] as const;
/** The key that sticks, a shade flat because everybody hits it. */
const STICKS = 65;

/**
 * The Round: the tune he whistles, four lines of nine, long and short by turns as hers is. The ninth is the gate at the end of the lane, and he never gets to
 * it: every line stops with a foot in the air. In E, a step above everything of hers, until the last time, when it is in her key and all there.
 */
const ROUND = [[64, 67, 69, 71, 69, 67, 66, 62, 64], [64, 67, 69, 71, 74, 71, 69, 67, 66], [71, 74, 76, 74, 71, 69, 71, 69, 67], [64, 67, 69, 71, 69, 67, 66, 62, 64]] as const;
/** Two steps to a bar, and what lies between them: the bass walks root, fifth, and up to the next gate. */
const STEPS = [0, 7, 12, 7, 3, 7, 10, 7] as const;
/** A brisk walk, a trot, and somebody with nine more to do before dark. */
const TROT = [[1, 0, 0, 0.8, 0, 0], [1, 0, 0.45, 0.88, 0, 0.55], [1, 0, 0.62, 0.95, 0.4, 0.72]] as const;

const STAIR = [50, 53, 55, 57, 60, 57, 55, 52] as const;
/** Which note of a bar starts on each eighth: long, short, long, short. */
const LILT = [0, -1, 1, 2, -1, 3] as const;

const turn = (p: AudioParam, v: number, now: number, slow: number) => { p.cancelScheduledValues(now); p.setTargetAtTime(v, now, slow); };
/** The chord that is turned over between one time through and the next, in semitones over its root. */
const TURN = [19, 24, 28] as const;

export class Music {
  state: MusicState = 'none'; place: Place = 'stair';
  /** 0 to 1: how much of a fight it is. */
  heat = 0;
  /** How many lamps have taken: at the school fewer hands play then. */
  lamps = 0; private stuck = 0;
  private readonly area: number; private beat: number = EIGHTH;
  private readonly m: Mixer; private readonly bank: Bank; private readonly rng: Rng; private readonly out: GainNode; private readonly dark: BiquadFilterNode; private readonly far: GainNode;
  /** The house has its own way out, so that one can go down while the other comes up. */
  private readonly home: GainNode; private readonly homeFar: GainNode;
  private next = 0; private step = 0; private bar = 0; private melody = 4; private song = 0; private sinceSong = 0; private rest = 0;

  constructor(m: Mixer, bank: Bank, seed = 9) {
    this.m = m; this.bank = bank; this.area = bank.night.area; this.rng = new Rng(seed);
    const { ctx } = m;
    this.out = ctx.createGain(); this.dark = ctx.createBiquadFilter(); this.dark.type = 'lowpass'; this.dark.frequency.value = 6500; this.dark.Q.value = 0.2;
    this.out.connect(this.dark); const level = ctx.createGain(); level.gain.value = 1.9 * (LEVEL[this.area] ?? 1); this.dark.connect(level);
    // Strings this low turn to mud on small speakers: a little less under 110 Hz, a little more wood above.
    const floor = ctx.createBiquadFilter(); floor.type = 'lowshelf'; floor.frequency.value = 110; floor.gain.value = -3.5; const wood = ctx.createBiquadFilter(); wood.type = 'peaking'; wood.frequency.value = 1000; wood.Q.value = 0.5; wood.gain.value = 5;
    level.connect(floor); floor.connect(wood); wood.connect(m.musicDuck);
    this.far = ctx.createGain(); this.far.gain.value = 0.75; this.far.connect(m.musicSend);
    this.home = ctx.createGain(); this.home.gain.value = 0; this.home.connect(this.dark); this.homeFar = ctx.createGain(); this.homeFar.gain.value = 0; this.homeFar.connect(m.musicSend);
  }

  set(state: MusicState) {
    if (state === this.state) return;
    const was = this.state; this.state = state;
    const now = this.m.ctx.currentTime, quiet = state === 'naming' || state === 'dead' || state === 'none';
    if (state === 'home' || was === 'home') return this.cross(state, now);
    const g = this.out.gain;
    if (quiet || state === 'song') { g.cancelScheduledValues(now); g.setTargetAtTime(0.0001, now, quiet ? 0.5 : 0.25); g.setTargetAtTime(1, now + (state === 'dead' ? 3.2 : 1.6), 0.6); }
    if (state === 'song') { this.whistles = true; this.song = 0; this.step = 0; this.bar = 0; this.next = now + 3; }
    else if (was === 'none') { this.step = 0; this.next = now + 0.4; }
    if (state.startsWith('boss')) { this.bar = 0; this.step = 0; }
  }

  /** Through a door: one kind of music under the other, a second and a half of both. */
  private cross(to: MusicState, now: number) {
    const inside = to === 'home', up = inside ? 0.5 : 0.7, down = 0.45;
    turn(this.out.gain, inside ? 0 : 1, now, inside ? down : up); turn(this.far.gain, inside ? 0 : 0.75, now, inside ? down : up);
    turn(this.home.gain, inside ? 1.12 : 0, now, inside ? up : down); turn(this.homeFar.gain, inside ? 0.36 : 0, now, inside ? up : down);
    this.step = 0; this.bar = 0; this.song = 0; this.next = now + (inside ? 1 : 0.7); this.rest = 1;
  }

  /** Writes ahead: everything that starts before `now + ahead`. Call every frame. */
  tick(now: number, ahead = 0.25) {
    if (this.next < now - 1) this.next = now + 0.05;
    const st = this.state; this.beat = st === 'song' || st === 'home' || st === 'after' ? EIGHTH : PACE[this.area] ?? EIGHTH;
    while (this.next < now + ahead) {
      if (this.state !== 'none') this.write(this.next);
      this.next += this.beat; this.sinceSong += this.beat; this.rest -= this.beat;
      if (++this.step === 6) { this.step = 0; this.bar++; }
    }
  }

  /** One note: the nearest baked one, bent to pitch. seconds 0 lets it ring. */
  private note(ins: Instrument, n: number, t: number, gain: number, seconds = 0, pan = 0, far = 0.5, cutoff = 0) {
    const notes = NOTES[ins]; let k = 0;
    for (let i = 1; i < notes.length; i++) if (Math.abs(notes[i]! - n) < Math.abs(notes[k]! - n)) k = i;
    const buf = this.bank.band[ins][k]; if (!buf) return;
    this.sound(buf, Math.pow(2, (n - notes[k]!) / 12), t, gain, seconds, pan, far, cutoff);
  }
  private sound(buf: AudioBuffer, rate: number, t: number, gain: number, seconds: number, pan: number, far: number, cutoff: number) {
    const { ctx } = this.m, src = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner();
    src.buffer = buf; src.playbackRate.value = rate; g.gain.value = gain; p.pan.value = pan;
    if (cutoff > 0) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; f.Q.value = 0.3; src.connect(f); f.connect(g); } else src.connect(g);
    const inside = this.state === 'home'; g.connect(p); p.connect(inside ? this.home : this.out);
    const s = ctx.createGain(); s.gain.value = far; p.connect(s); s.connect(inside ? this.homeFar : this.far);
    src.start(t);
    if (seconds > 0) { g.gain.setValueAtTime(gain, t + seconds); g.gain.setTargetAtTime(0, t + seconds, 0.14); src.stop(t + seconds + 0.9); }
  }
  private drum(t: number, hard: boolean, gain: number) { const b = this.bank.drum[hard ? 1 : 0]; if (b) this.sound(b, 0.97 + this.rng.next() * 0.05, t, gain, 0, 0, 0.35, 0); }

  /** A line of her song from this step on, always without the last note. count: 4 or 8. */
  private fragment(t: number, line: number, count: number, ins: Instrument, gain: number, shift: number, slow = 1) {
    let at = t; const s = SONG[line % SONG.length]!;
    for (let i = 0; i < count; i++) { const long = i % 2 === 0, d = (long ? 2 : 1) * this.beat * slow; this.note(ins, s[i]! + shift, at, gain * (long ? 1 : 0.82), d * (i === count - 1 ? 1.8 : 1.04), 0.15, 1, ins === 'hum' ? 1500 : 2300); at += d; }
    this.sinceSong = 0; this.rest = (at - t) + 3;
  }

  private write(t: number) {
    const { step, bar, rng } = this, st = this.state;
    if (st === 'song') return this.sing(t);
    if (st === 'home') return this.kitchen(t);
    // The Round's own tune, once, by somebody who is in: it has its ninth note now.
    if (st === 'after' && this.area === AreaId.Snow && step === 0 && bar === 2 && this.whistles) { this.whistles = false; this.whistle(t, 3, 9, 0.17, 10, 1.25); }
    if (st === 'after') { if (step === 0 && bar % 4 === 0) { this.note('low', 38, t, 0.4); this.note('solo', 54, t + 0.5, 0.12); this.note('solo', 57, t + 1.1, 0.12); } return; }
    if (st === 'dead' || st === 'naming') { if (step === 0 && bar % 3 === 0) this.note('low', st === 'dead' ? 33 : 38, t, 0.32, 0, 0, 0.8, 500); return; }
    if (this.area === AreaId.Weir) return this.river(t); if (this.area === AreaId.Field) return this.evening(t); if (this.area === AreaId.School) return this.lesson(t); if (this.area === AreaId.Snow) return this.round(t);
    if (st === 'stair') {
      // Eight footsteps going up, and a gap.
      const k = (bar % 8) * 2 + (step >= 3 ? 1 : 0);
      if (step % 3 === 0 && k < 8) this.note('short', STAIR[k]!, t, 0.3, 0, 0, 1, 1200);
      return;
    }
    const line = WALK[this.place], root = line[Math.floor(bar / 2) % line.length]!, boss = st.startsWith('boss'), heat = boss ? (st === 'boss2' ? 0.5 : st === 'boss3' ? 1 : 0.8) : this.heat;
    // The ground: one low note breathing in as the last breathes out.
    if (step === 0 && bar % 2 === 0) { this.note('low', root, t, 0.42 + 0.12 * heat, 0, -0.1, 0.5); if (heat > 0.5 && !boss) this.note('low', root + 7, t + EIGHTH, 0.2, 0, 0.2, 0.5); }

    if (st === 'walk' && heat < 0.3) {
      if (step === 0 && this.rest <= 0) {
        // Every minute or so, far off, somebody starts a song.
        if (this.sinceSong > 38 && rng.chance(0.3)) { this.fragment(t, rng.int(0, 2), rng.chance(0.6) ? 8 : 4, 'hum', 0.15, 0); return; }
        if (rng.chance(0.42)) {
          this.melody = Math.max(0, Math.min(TONES.length - 1, this.melody + rng.int(-2, 3)));
          const late = rng.chance(0.4) ? 3 * EIGHTH : 0; this.note('solo', TONES[this.melody]!, t + late, 0.2, 0, rng.range(-0.35, 0.35), 0.7, 2600);
          this.rest = rng.range(2.5, 6);
        }
      }
      return;
    }

    // Fighting: short strokes and skin. They thicken with the heat rather than getting faster.
    if (st !== 'boss2') {
      const p = PULSE[heat > 0.78 ? 2 : heat > 0.5 ? 1 : 0]![step]!, turn = bar % 4 === 3;
      if (p > 0) { const n = root + (turn && step >= 3 ? 1 : step === 5 ? 3 : 0); this.note('short', n, t, 0.44 * p * (0.6 + 0.4 * heat), 0, -0.22, 0.25); if (heat > 0.6) this.note('short', n + 12, t, 0.2 * p, 0, 0.25, 0.25); }
      if (step === 0) this.drum(t, heat > 0.7, 0.55 + 0.25 * heat); else if (step === 3 && heat > 0.45) this.drum(t, false, 0.45); else if (step === 5 && heat > 0.75 && bar % 2) this.drum(t, false, 0.35);
    }
    if (step === 0 && !boss && heat > 0.6 && bar % 4 === 1) { this.note('solo', root + 25, t, 0.13, 0, 0.3, 0.6); this.note('solo', root + 24, t + 0.04, 0.13, 0, -0.3, 0.6); }
    if (st === 'boss1') { if (step === 0 && bar % 4 === 2) { this.note('solo', 57, t, 0.17, 0, -0.2, 0.6); this.note('solo', 58, t + 3 * EIGHTH, 0.17, 0, 0.2, 0.6); } if (step === 3 && bar % 2) this.drum(t, true, 0.6); }
    if (st === 'boss2') {
      // The lamps are out. A heart, a cluster, and the song an octave too low.
      if (step === 0) this.drum(t, false, 0.75); if (step === 1) this.drum(t + 0.03, false, 0.45);
      if (step === 0 && bar % 2 === 0) { this.note('low', 39, t + 0.2, 0.24, 0, 0.25, 0.7); this.note('solo', 51 - (bar % 4 ? 1 : 0), t, 0.15, 0, 0.3, 0.8, 1400); }
      if (step === 0 && bar % 8 === 5) this.fragment(t, 0, 8, 'solo', 0.17, -12, 1.2);
    }
    if (st === 'boss3') { if (step === 0 && bar % 4 === 0) this.fragment(t, (bar / 4) % 4, 8, 'solo', 0.27, 0, 1); if (step === 0) this.note('solo', root + 12, t, 0.12, 0, -0.3, 0.5); }
  }

  /** The Weir. Low strings on the first of three, glasses above them, and in a fight all of it leans on that first beat. */
  private river(t: number) {
    const { step, bar, rng, beat } = this, st = this.state, line = WALK[this.place], root = line[Math.floor(bar / 2) % line.length]!;
    if (st === 'stair') {
      // Drops off the wheel, going down, and a gap to hear it turn in.
      const k = (bar % 8) * 2 + (step >= 3 ? 1 : 0);
      if (step === 0 && bar % 4 === 0) this.note('low', 38, t, 0.24, 0, 0, 0.6, 700);
      if (step % 3 === 0 && k < 8) this.note('glass', STAIR[7 - k]! + 12, t, 0.1, 1.6, k % 2 ? 0.25 : -0.25, 1, 2400);
      return;
    }
    const heat = st === 'fight' || st === 'walk' ? this.heat : 0.85;
    if (step === 0 && bar % 2 === 0) { this.note('low', root, t, st === 'boss3' ? 0.42 : 0.42 + 0.12 * heat + (st === 'walk' ? 0.05 : 0), 0, -0.1, 0.5); if (st === 'fight' && heat > 0.5) this.note('low', root + 7, t + beat, 0.2, 0, 0.2, 0.5); }
    if (st === 'walk') {
      // The second and the third of the three are hardly there: a boat moving at its rope.
      if (bar % 2 === 1 && (step === 2 || step === 4)) this.note('low', root + (step === 2 ? 7 : 12), t, 0.085, 1.1, 0.15, 0.7, 700);
      if (step !== 0 || this.rest > 0) return;
      if (this.sinceSong > 34 && rng.chance(0.32)) { this.fragment(t, rng.int(0, 2), rng.chance(0.6) ? 8 : 4, rng.chance(0.5) ? 'hum' : 'glass', 0.14, 0, 1.1); return; }
      if (rng.chance(0.5)) {
        // Two or three glasses, one after the other, mostly going down.
        const n = rng.chance(0.4) ? 3 : 2; let k = Math.min(TONES.length - 1, 5 + rng.int(0, 3));
        for (let i = 0; i < n; i++) { this.note('glass', TONES[k]!, t + i * 2 * beat, 0.2 - i * 0.03, 0, rng.range(-0.4, 0.4), 0.9, 3000); k = Math.max(0, k - rng.int(1, 2)); }
        this.rest = rng.range(4, 8);
      }
      return;
    }
    if (st === 'fight') {
      const p = THREE[heat > 0.78 ? 2 : heat > 0.5 ? 1 : 0]![step]!, turn = bar % 4 === 3;
      if (p > 0) { const n = root + (step === 0 ? 0 : step === 4 && turn ? 8 : step > 3 ? 7 : 12); this.note('short', n, t, 0.5 * p * (0.6 + 0.4 * heat), 0, -0.22, 0.25); if (heat > 0.6) this.note('short', n + 12, t, 0.2 * p, 0, 0.25, 0.25); }
      if (step === 0) this.drum(t, heat > 0.7, 0.6 + 0.25 * heat); else if (step === 4 && heat > 0.45) this.drum(t, false, 0.4); else if (step === 2 && heat > 0.75) this.drum(t, false, 0.32);
      if (step === 0 && heat > 0.6 && bar % 4 === 1) { this.note('glass', root + 25, t, 0.11, 2.4, 0.3, 0.7); this.note('glass', root + 24, t + 0.05, 0.11, 2.4, -0.3, 0.7); }
      return;
    }
    if (st === 'boss1') {
      // The river, and it does not stop for breath.
      const k = SWELL[step]! * (0.85 + 0.15 * (bar % 4)); this.note('short', root + RIVER[step]!, t, 0.42 * k, 0, step < 3 ? -0.2 : 0.2, 0.4); if (step % 2 === 0) this.note('short', root + 12 + RIVER[step]!, t, 0.15 * k, 0, 0.3, 0.4);
      if (step === 0) this.drum(t, bar % 4 === 0, 0.75); else if (step === 4) this.drum(t, false, 0.45);
      if (step === 0 && bar % 4 === 2) { this.note('glass', 69, t, 0.15, 0, -0.25, 0.8); this.note('glass', 70, t + 2 * beat, 0.13, 0, 0.25, 0.8); }
      if (step === 0 && bar % 8 === 5) this.fragment(t, 2, 4, 'solo', 0.17, -12, 1);
      return;
    }
    if (st === 'boss2') {
      // The wheel: two to a bar, dead even, whatever the strings think. The song has to get in between.
      if (step === 0 || step === 3) { this.drum(t, step === 0, step === 0 ? 0.85 : 0.6); this.note('short', step === 0 ? 38 : bar % 2 ? 44 : 45, t, step === 0 ? 0.52 : 0.4, 0, -0.1, 0.3); this.note('short', step === 0 ? 26 : 33, t, 0.36, 0, 0, 0.3); }
      else if (step === 5 || step === 2) this.note('short', 50 + (bar % 4 === 3 ? 1 : 0), t, 0.16, 0, 0.3, 0.4);
      if (step === 0 && bar % 4 === 0) { this.note('low', 39, t + 0.2, 0.2, 0, 0.25, 0.7); this.note('glass', 63, t, 0.12, 0, 0.3, 0.9, 2200); }
      if (step === 1 && bar % 8 === 5) this.fragment(t, 0, 8, 'solo', 0.17, -12, 1);
      return;
    }
    // Only her. The first beat of each bar, and the song, which she never knew was one.
    if (step === 0) { this.drum(t, false, 0.6); this.note('short', root, t, 0.36, 0, 0, 0.4); this.note('solo', root + 12, t, 0.13, 0, -0.3, 0.5); }
    if (step === 0 && bar % 4 === 0) { this.fragment(t, (bar / 4) % 4, 8, 'solo', 0.29, 0, 1); this.fragment(t + 0.03, (bar / 4) % 4, 8, 'glass', 0.12, 12, 1); }
  }

  /** The Long Field. The drone does not move, so everything over it is either at home or waiting to be. */
  private evening(t: number) {
    const { step, bar, rng, beat } = this, st = this.state, line = WALK[this.place], root = line[Math.floor(bar / 2) % line.length]!;
    if (st === 'stair') {
      if (step === 0 && bar % 3 === 0) this.note('drone', 38, t, 0.075, 0, 0, 0.5, 900);
      const k = (bar % 8) * 2 + (step >= 3 ? 1 : 0); if (step % 3 === 0 && k < 8) this.note('pluck', STAIR[k]!, t, 0.13, 0, k % 2 ? 0.2 : -0.2, 1, 1500);
      return;
    }
    if (step === 0 && bar % 2 === 0 && st !== 'boss3') { const g = st === 'walk' ? 0.13 : 0.16; this.note('drone', st === 'boss2' ? 31 : 38, t, g, 0, -0.2, 0.4, st === 'walk' ? 1500 : 2200); this.note('drone', st === 'boss2' ? 38 : 45, t, g * 0.7, 0, 0.2, 0.4, 1500); }
    const heat = st === 'fight' || st === 'walk' ? this.heat : 1;
    if (st === 'walk') {
      if (step === 0 && bar % 4 === 0) this.note('low', root, t, 0.22, 0, 0, 0.5);
      if (step !== 0 || this.rest > 0) return;
      // The evening tune is the song, at the pace of somebody walking home with it, and it is lost at nine here too.
      if (this.sinceSong > 26 && rng.chance(0.4)) { this.fragment(t, rng.int(0, 3), 8, rng.chance(0.25) ? 'hum' : 'reed', 0.15, rng.chance(0.3) ? -12 : 0, 1.6); return; }
      if (rng.chance(0.4)) { this.melody = Math.max(1, Math.min(TONES.length - 1, this.melody + rng.int(-2, 3))); this.note('reed', TONES[this.melody]!, t, 0.13, 0, rng.range(-0.35, 0.35), 0.8, 2400); if (rng.chance(0.5)) this.note('reed', TONES[this.melody - 1]!, t + 3 * beat, 0.11, 0, 0.1, 0.8, 2200); this.rest = rng.range(4, 8); }
      return;
    }
    if (st === 'fight' || st === 'boss1') {
      // One, two, wide. A step up for the second and a fifth for the third, which takes the rest of the bar with it.
      const p = REAP[heat > 0.78 ? 2 : heat > 0.5 ? 1 : 0]![step]!, n = root + SWING[step]!;
      if (p > 0) { this.note('short', n, t, 0.52 * p * (0.6 + 0.4 * heat), 0, step === 2 ? 0.25 : -0.25, 0.25); if (heat > 0.6) this.note('short', n + 12, t, 0.2 * p, 0, step === 2 ? -0.25 : 0.25, 0.25); }
      if (step === 0) this.drum(t, false, 0.55 + 0.25 * heat); else if (step === 2 && heat > 0.4) this.drum(t, false, 0.5); else if (step === 4) this.drum(t, heat > 0.6, 0.6 + 0.25 * heat);
      if (step === 4 && heat > 0.55 && bar % 2) this.note('solo', root + 19, t, 0.14, 2 * beat, 0.3, 0.5);
      if (st === 'fight') { if (step === 0 && heat > 0.6 && bar % 4 === 1) { this.note('reed', 62, t, 0.09, 1.8, -0.3, 0.6, 2600); this.note('reed', 63, t + 0.03, 0.08, 1.8, 0.3, 0.6, 2600); } return; }
      if (step === 0 && bar % 8 === 2) this.fragment(t, 1, 8, 'reed', 0.23, 0, 1); else if (step === 0 && bar % 8 === 6) { this.note('solo', 57, t, 0.17, 0, -0.2, 0.6); this.note('solo', 58, t + 4 * beat, 0.17, 0, 0.2, 0.6); }
      return;
    }
    if (st === 'boss2') {
      // Dusk: a rustle in the strings that grows for four bars and then is gone, which is when to look round.
      const grow = bar % 4 === 3 && step > 3 ? 0 : ((bar % 4) * 6 + step) / 24;
      if (grow > 0) { this.note('short', 31 + (step % 2 ? 12 : 7), t, 0.18 + 0.42 * grow, 0, step % 2 ? 0.35 : -0.35, 0.4); if (bar % 4 > 1) this.note('short', 43 + (step % 2), t, 0.3 * grow, 0, step % 2 ? -0.3 : 0.3, 0.4); }
      if (step === 0 || step === 1) this.drum(t, false, step ? 0.5 : 0.9); if (step === 0 && bar % 4 === 0) this.note('low', 31, t, 0.5, 0, 0, 0.5);
      if (step === 0 && bar % 8 === 1) this.fragment(t, 3, 4, 'reed', 0.14, -12, 1.4);
      return;
    }
    // Harvey, not hurrying. Three strokes, a bar of nothing, three strokes. The tune once in a while, slower than anybody could mow to.
    if (bar % 2 === 0 && step % 2 === 0) { this.note('short', 38 + SWING[step]!, t, step === 4 ? 0.42 : 0.3, 0, 0, 0.7, 1500); this.drum(t, false, step === 4 ? 0.62 : 0.4); }
    if (step === 0 && bar % 4 === 0) this.note('low', 38, t, 0.32, 0, 0, 0.7, 900);
    if (step === 0 && bar % 8 === 3) this.fragment(t, 0, 8, 'reed', 0.18, 0, 1.6);
  }

  /** One key of the harmonium. If it is that one it stays down until somebody has knocked on the case. */
  private key(n: number, t: number, gain: number, seconds: number, pan: number, cutoff = 2400) {
    this.note('harm', n, t, gain, seconds, pan, 0.45, cutoff);
    if (n !== STICKS || t < this.stuck) return;
    const on = this.rng.range(1.8, 3.6); this.stuck = t + seconds + on + 5;
    this.note('harm', n - 0.14, t + seconds * 0.9, Math.min(0.05, gain * 0.5), on, pan, 0.45, 1500); this.sound(this.bank.drum[0]!, 1.7, t + seconds * 0.9 + on, 0.12, 0, pan, 0.4, 900);
  }
  /** A line of the song on it, as fragment(). */
  private hymn(t: number, line: number, count: number, gain: number, shift: number, slow: number, pan = 0.12) {
    let at = t; const s = SONG[line % SONG.length]!;
    for (let i = 0; i < count; i++) { const long = i % 2 === 0, d = (long ? 2 : 1) * this.beat * slow; this.key(s[i]! + shift, at, gain * (long ? 1 : 0.85), d * (i === count - 1 ? 1.7 : 0.96), pan); at += d; }
    this.sinceSong = 0; this.rest = (at - t) + 2.5;
  }
  /** The Ferry School. */
  private lesson(t: number) {
    const { step, bar, rng, beat, lamps } = this, st = this.state, line = WALK[this.place], root = line[Math.floor(bar / 2) % line.length]!;
    if (st === 'stair') {
      // Over the boards: up the scale, one key to a plank, and the gap where the new one is.
      const k = (bar % 8) * 2 + (step >= 3 ? 1 : 0); if (step === 0 && bar % 4 === 0) this.note('low', 38, t, 0.26, 0, 0, 0.6, 600);
      if (step % 3 === 0 && k < 8) this.key(STAIR[k]!, t, 0.075, 0.8, k % 2 ? 0.2 : -0.2, 1500);
      return;
    }
    if (st === 'walk') {
      // Feet, left hand, right hand. The feet go first, then the left hand.
      if (step === 0 && bar % 2 === 0) { this.note('low', root, t, 0.34, 0, 0, 0.5, 900); if (lamps < 3) this.note('harm', root + 12, t, 0.064, 3.7, -0.25, 0.4, 1100); if (lamps < 2) this.note('harm', root + 19, t, 0.048, 3.7, -0.1, 0.4, 1200); }
      if (step === 3 && bar % 2 === 1 && lamps < 1) this.note('harm', root + (root === 34 || root === 36 || root === 31 || root === 41 ? 28 : 27), t, 0.043, 1, 0, 0.4, 1300);
      if (step !== 0 || this.rest > 0) return;
      if (this.sinceSong > 24 && rng.chance(0.42)) {
        const l = rng.int(0, 2);
        // Half of the class comes in a bar late, on purpose, and that is a round. There is nobody left for it when two lamps have taken.
        this.hymn(t, l, 8, 0.155, 0, 1.15); if (lamps < 2 && rng.chance(0.6)) { this.fragment(t + 6 * beat * 1.15, l, 8, rng.chance(0.5) ? 'hum' : 'pluck', 0.15, 0, 1.15); this.rest += 2; }
        return;
      }
      if (rng.chance(0.5)) { this.melody = Math.max(1, Math.min(TONES.length - 1, this.melody + rng.int(-2, 3))); this.key(TONES[this.melody]!, t, 0.128, 3 * beat, 0.15); this.key(TONES[this.melody - 1]!, t + 3 * beat, 0.108, 2.6 * beat, 0.15); this.rest = rng.range(3.5, 7); }
      return;
    }
    const heat = st === 'fight' ? this.heat : 0.85;
    if (st === 'fight' || st === 'boss1') {
      const p = SKIP[heat > 0.78 ? 2 : heat > 0.5 ? 1 : 0]![step]!, n = root + (bar % 4 === 3 && step > 3 ? 8 : TABLE[step]!);
      if (step === 0 && bar % 2 === 0) this.note('low', root, t, 0.4 + 0.12 * heat, 0, -0.1, 0.5);
      if (p > 0) { this.note('short', n, t, 0.44 * p * (0.6 + 0.4 * heat), 0, step % 2 ? 0.25 : -0.25, 0.25); if (heat > 0.6) this.note('short', n + 12, t, 0.19 * p, 0, step % 2 ? -0.25 : 0.25, 0.25); }
      if (step === 0) this.drum(t, heat > 0.7, 0.52 + 0.22 * heat); else if (step === 3 && heat > 0.4) this.drum(t, false, 0.5); else if (step === 5 && heat > 0.7) this.drum(t, false, 0.34);
      // Chords put down between two looks at the class.
      if (step === 3 && bar % 2 === 1 && (st === 'fight' ? lamps < 3 : bar % 4 === 1)) { this.note('harm', root + 12, t, 0.075, 0.42, -0.2, 0.4, 2000); this.note('harm', root + 19, t, 0.065, 0.42, 0, 0.4, 2200); if (lamps < 2) this.key(root > 36 ? STICKS : 62, t, 0.06, 0.42, 0.2, 2400); }
      if (st === 'fight') { if (step === 0 && heat > 0.6 && bar % 4 === 1) { this.note('solo', root + 25, t, 0.12, 0, 0.3, 0.6); this.note('solo', root + 24, t + 0.04, 0.12, 0, -0.3, 0.6); } return; }
      // The lesson: a line, and the class says it after her.
      if (step === 0 && bar % 8 === 0) { this.hymn(t, (bar / 8) % 3, 8, 0.17, 0, 1); this.fragment(t + 24 * beat, (bar / 8) % 3, 8, 'solo', 0.2, -12, 1); }
      return;
    }
    if (st === 'boss2') {
      // The lamp goes round.
      const k = (bar * 6 + step) % 5, full = (bar * 6 + step) % 30 === 0;
      this.note('short', 38 + BEAM[k]!, t, k === 0 ? 0.55 : 0.32, 0, BEAM_AT[k]!, 0.35); if (k === 0) { this.drum(t, full, full ? 0.9 : 0.55); this.note('short', 26, t, 0.32, 0, 0, 0.3); }
      if (step === 0 && bar % 2 === 0) { this.note('harm', bar % 8 > 5 ? 51 : 50, t, 0.085, 4.2, -0.2, 0.6, 1300); this.note('harm', 57, t, 0.065, 4.2, 0.2, 0.6, 1300); }
      if (step === 0 && bar % 4 === 0) this.note('low', bar % 8 ? 39 : 38, t, 0.36, 0, 0, 0.6);
      if (step === 0 && bar % 8 === 4) this.hymn(t, 0, 4, 0.17, -12, 1.4, -0.2);
      return;
    }
    // Three steps and a swing, and then she listens, and so does everybody. One hand, one line; the bars after it are left open for an answer.
    const part = bar % 6;
    if (part < 3) { if (step % 2 === 0) { this.note('short', 38 + (step === 4 ? 7 : step), t, step === 4 ? 0.42 : 0.3, 0, 0, 0.5, 1700); this.drum(t, false, step === 4 ? 0.62 : 0.42); } }
    if (step === 0 && bar % 6 === 0) this.hymn(t, (bar / 6) % 4, 8, 0.17, 0, 1); if (step === 0 && bar % 3 === 0) this.note('low', part ? 33 : 38, t, 0.32, 0, 0, 0.7, 900);
  }

  /** Set when her song begins, so that his comes after it once. */ private whistles = false;
  /** So many notes of a line of his tune, from this step on. */
  private whistle(t: number, line: number, count: number, gain: number, shift = 12, slow = 1, ins: Instrument = 'whistle') {
    let at = t; const s = ROUND[line % ROUND.length]!;
    for (let i = 0; i < count; i++) { const long = i % 2 === 0, d = (long ? 2 : 1) * this.beat * slow; this.note(ins, s[i]! + shift, at, gain * (long ? 1 : 0.8), d * (i === 8 ? 3 : i === count - 1 ? 1.5 : 0.94), 0.12, 0.8, ins === 'whistle' ? 3600 : 2300); at += d; }
    this.sinceSong = 0; this.rest = (at - t) + 3;
  }
  /** The Round. Two feet, one after the other; a gate every fourth bar; and over it, when he thinks that nobody is about, the tune. */
  private round(t: number) {
    const { step, bar, rng, beat, lamps } = this, st = this.state, line = WALK[this.place], root = line[Math.floor(bar / 2) % line.length]!, foot = (bar % 4) * 2 + (step >= 3 ? 1 : 0);
    if (st === 'stair') {
      // Stones across a brook: one note to a stone, and one of them has been swept.
      const k = (bar % 8) * 2 + (step >= 3 ? 1 : 0); if (step === 0 && bar % 4 === 0) this.note('low', 40, t, 0.24, 0, 0, 0.5, 600);
      if (step % 3 === 0 && k < 8) { this.note('pluck', STAIR[k]! + 2, t, k === 4 ? 0.2 : 0.13, 0, k % 2 ? 0.25 : -0.25, 0.9, k === 4 ? 0 : 1500); if (k === 4) this.note('pluck', STAIR[k]! + 14, t, 0.1, 0, 0, 1); }
      return;
    }
    if (st === 'walk') {
      if (step === 0 && bar % 4 === 0) this.note('low', root, t, 0.25, 0, 0, 0.45, 800);
      // He stops at the gate, looks at the front of it, and knocks. Where the lamps have taken there is one house fewer to try.
      const stands = bar % 8 === 7;
      if (stands) { if (step === 0 || step === 2) this.drum(t, false, step ? 0.2 : 0.16); }
      else if (step % 3 === 0) this.note('pluck', root + STEPS[foot]!, t, step ? 0.15 : 0.2, 0, step ? 0.14 : -0.14, 0.3, 1300);
      if (step !== 0 || this.rest > 0 || stands) return;
      if (this.sinceSong > 22 - lamps * 3 && rng.chance(0.45)) {
        // Hers, some of the time. He will have heard it from the abbey, on his way over.
        if (rng.chance(0.25)) this.fragment(t, rng.int(0, 2), 8, 'whistle', 0.09, 14, 1.1); else this.whistle(t, rng.int(0, 4), rng.chance(0.7) ? 8 : 5, 0.11, 12, 1.1);
        return;
      }
      if (rng.chance(0.35)) { this.melody = Math.max(1, Math.min(TONES.length - 1, this.melody + rng.int(-2, 3))); this.note('solo', TONES[this.melody]! + 2, t, 0.13, 0, rng.range(-0.3, 0.3), 0.6, 2000); this.rest = rng.range(4, 8); }
      return;
    }
    const heat = st === 'fight' ? this.heat : 0.85;
    if (st === 'fight' || st === 'boss1') {
      const p = TROT[heat > 0.78 ? 2 : heat > 0.5 ? 1 : 0]![step]!, n = root + (step % 3 === 0 ? STEPS[foot]! : step === 5 ? (bar % 2 ? 5 : 3) : 12);
      if (step === 0 && bar % 2 === 0) this.note('low', root, t, 0.38 + 0.12 * heat, 0, -0.1, 0.45);
      if (p > 0) { this.note('short', n, t, 0.48 * p * (0.6 + 0.4 * heat), 0, step < 3 ? -0.24 : 0.24, 0.2); if (heat > 0.6) this.note('short', n + 12, t, 0.18 * p, 0, step < 3 ? 0.24 : -0.24, 0.2); if (step % 3 === 0) this.note('pluck', n, t, 0.2 * p, 0, step ? 0.14 : -0.14, 0.2, 1800); }
      // Two boots. The left one comes down harder; that is the side he has the bag on.
      if (step === 0) this.drum(t, heat > 0.7, 0.55 + 0.25 * heat); else if (step === 3) this.drum(t, false, 0.34 + 0.18 * heat); else if (step === 5 && heat > 0.75 && bar % 2) this.drum(t, false, 0.3);
      if (st === 'fight') { if (step === 0 && heat > 0.6 && bar % 4 === 1) { this.note('solo', root + 25, t, 0.12, 0, 0.3, 0.5); this.note('solo', root + 24, t + 0.04, 0.12, 0, -0.3, 0.5); } return; }
      // From gate to gate: the tune, and at every third one he knocks, and everybody hears it.
      if (step === 0 && bar % 8 === 0) { const l = (bar / 8) % 4; this.whistle(t, l, 8, 0.13); this.whistle(t, l, 8, 0.2, 0, 1, 'solo'); }
      if (bar % 12 === 11 && step < 3) this.drum(t, true, 0.7);
      return;
    }
    if (st === 'boss2') {
      // Nobody can see three metres. The feet go on, and stop, and are somewhere else; the tune begins in one key and is found again in another.
      const gone = bar % 5 === 4, at = (bar * 7) % 3 - 1;
      if (step === 0 && bar % 2 === 0) { this.note('low', 40 + (bar % 8 > 5 ? 1 : 0), t, 0.42, 0, 0, 0.7, 700); this.note('low', 47, t + 2 * beat, 0.2, 0, 0.2, 0.7, 700); }
      if (!gone) { if (step % 3 === 0) { this.note('short', 40 + at + STEPS[foot]!, t, step ? 0.34 : 0.46, 0, at * 0.6, 0.5, 1900); this.drum(t, false, step ? 0.4 : 0.68); } else if (step === 5) this.note('short', 52 + at, t, 0.18, 0, -at * 0.6, 0.5); }
      else if (step === 0) this.note('solo', 53, t, 0.14, 0, 0.3, 0.8, 1300);
      if (step === 0 && bar % 5 === 1) this.whistle(t, bar % 4, 4, 0.12, 12 + at, 1.2);
      return;
    }
    // Up to the window, which is four steps, and put back, which is a bar of nothing. He tries it with the tune, slowly. He has all of it but the end.
    const part = bar % 4;
    if (part < 2 && step % 3 === 0) { const k = part * 2 + (step ? 1 : 0); this.note('short', 40 + (k < 2 ? k * 3 : k * 2 + 1), t, 0.28 + k * 0.05, 0, 0, 0.5, 1700); this.drum(t, false, 0.4 + k * 0.07); }
    if (part === 2 && step === 0) this.drum(t, true, 0.62);
    if (step === 0 && part === 0) this.note('low', 40, t, 0.32, 0, 0, 0.6, 900);
    if (step === 0 && bar % 8 === 2) { const l = Math.floor(bar / 8) % 4; this.whistle(t, l, 8, 0.12, 12, 1.3); this.whistle(t, l, 8, 0.2, 0, 1.3, 'solo'); }
  }

  /**
   * All of it, to the ninth note, by the fire. Twice through, the second time with one bowed string under it,
   * then a while of nothing but a chord turned over now and then, and again from the start.
   */
  private kitchen(t: number) {
    const { step, rng } = this, bar = this.song % 36, verse = bar < 12 ? 0 : bar >= 14 && bar < 26 ? 1 : -1, soft = rng.range(0.9, 1.08);
    if (step === 5) this.song++;
    if (verse < 0) {
      if (step === 0 && bar % 2 === 0) { const r = bar % 4 === 0 ? 38 : 41; this.note('pluck', r, t, 0.2, 0, -0.15, 0.5); for (let i = 0; i < 3; i++) this.note('pluck', r + TURN[i]! + (r === 41 && i === 2 ? -1 : 0), t + (i + 1) * EIGHTH, 0.12 * soft, 0, 0.1 * i, 0.5); }
      return;
    }
    const b = verse ? bar - 14 : bar, line = Math.floor(b / 3), inLine = b % 3, last = line === 3 && inLine === 2, s = SONG[line]!, under = UNDER[line]![inLine]!, third = last || (under !== 38 && under !== 33 && under !== 31) ? 16 : 15;
    // The thumb: root, then the chord on the way up.
    if (step === 0) this.note('pluck', under, t, 0.3 * soft, 0, -0.18, 0.4);
    else if (step === 2 || step === 4) this.note('pluck', under + (step === 2 ? 12 : third), t, 0.11 * soft, 0, -0.1, 0.4);
    else if (step === 3) this.note('pluck', under + 7, t, 0.15 * soft, 0, -0.14, 0.4);
    let n = -1, d = 0;
    if (inLine < 2) { const k = LILT[step]!; if (k >= 0) { n = s[inLine * 4 + k]!; d = k % 2 ? 1 : 2; } } else if (step === 0) { n = s[8]!; d = 5; }
    if (n < 0) return;
    // Hands are not clocks.
    const late = rng.range(0, 0.018);
    this.note('pluck', n, t + late, (d === 1 ? 0.27 : 0.34) * soft, 0, 0.08, 0.5);
    if (d === 5) { this.note('pluck', n + (last ? 4 : 7), t + late + 0.05, 0.15, 0, 0.14, 0.5); this.note('pluck', n + 12, t + late + 0.1, 0.12, 0, 0.18, 0.5); }
    if (verse) this.note('solo', n - 12, t, 0.1, d * EIGHTH * 1.1, 0.25, 0.5, 1700);
  }

  /** All of it, twice: first she sings alone, then the strings know it too. */
  private sing(t: number) {
    const verse = Math.floor(this.song / 12), b = this.song % 12, line = Math.floor(b / 3), inLine = b % 3, last = line === 3 && inLine === 2, { step } = this, s = SONG[line]!;
    if (verse < 2) {
      const under = UNDER[line]![inLine]!;
      if (step === 0) {
        this.note('low', under, t, verse ? 0.4 : 0.26, 0, -0.1, 0.5);
        if (verse) { this.note('solo', under + 19, t, 0.13, 2.4, 0.3, 0.6); this.note('solo', last ? 54 : under + 12 + (under === 38 || under === 33 || under === 31 ? 3 : 4), t, 0.15, 2.4, -0.35, 0.6); }
        else if (last) { this.note('solo', 54, t + EIGHTH, 0.14, 0, 0.2, 0.6); this.note('solo', 57, t + 2 * EIGHTH, 0.12, 0, -0.2, 0.6); }
      }
      // Both hands, and the feet, and no key sticks.
      if (this.area === AreaId.School && step === 0) { const third = last || (under !== 38 && under !== 33 && under !== 31) ? 16 : 15, g = verse ? 0.075 : 0.05; this.note('harm', under + 12, t, g, 2.1, -0.2, 0.5, 1800); this.note('harm', under + 19, t, g * 0.8, 2.1, 0, 0.5, 1800); this.note('harm', under + 12 + third, t, g * 0.7, 2.1, 0.2, 0.5, 2000); }
      let n = -1, d = 0;
      if (inLine < 2) { const k = LILT[step]!; if (k >= 0) { n = s[inLine * 4 + k]!; d = k % 2 ? 1 : 2; } } else if (step === 0) { n = s[8]!; d = 5; }
      if (n >= 0) { this.note('hum', n, t, 0.3, d * EIGHTH * 1.05, 0.05, 0.75, 3200); if (verse) { this.note('solo', n - 12, t, 0.2, d * EIGHTH * 1.1, -0.15, 0.6); if (this.area !== AreaId.Abbey) this.note(this.area === AreaId.Weir ? 'glass' : this.area === AreaId.School ? 'harm' : this.area === AreaId.Snow ? 'whistle' : 'reed', this.area === AreaId.Snow ? n + 12 : n, t, 0.09, d * EIGHTH * 1.2, 0.3, 0.8, 2600); } }
    }
    if (step === 5) { this.song++; if (this.song >= 25) { this.state = 'after'; this.bar = 1; } }
  }
}
