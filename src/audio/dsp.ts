/**
 * A small workbench for making sounds out of arithmetic. No WebAudio in here, so it runs in the
 * baking worker and in Node. A `Bench` is one mono strip of samples that layers are added to.
 */
import { Rng } from '../core/math.ts';

const TAU = Math.PI * 2;
export const db = (x: number) => Math.pow(10, x / 20);
export const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

type Filter = 'lp' | 'bp' | 'hp';
/** Topology-preserving state-variable filter: stays stable while the cutoff moves. */
class Svf {
  private a = 0; private b = 0; private g = 0; private k = 1; private d = 1;
  private readonly sr: number; private readonly type: Filter;
  constructor(sr: number, type: Filter) { this.sr = sr; this.type = type; }
  set(f: number, q: number) { this.g = Math.tan(Math.PI * Math.min(0.46, Math.max(5, f) / this.sr)); this.k = 1 / Math.max(0.3, q); this.d = 1 / (1 + this.g * (this.g + this.k)); }
  run(x: number) {
    const v1 = (this.a + this.g * (x - this.b)) * this.d, v2 = this.b + this.g * v1;
    this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b;
    return this.type === 'lp' ? v2 : this.type === 'bp' ? v1 * this.k : x - this.k * v1 - v2;
  }
}

/** Attack in seconds, then an exponential fall that is down 60 dB after `d`; `hold` stays flat between them. */
export interface Env { t?: number; a?: number; hold?: number; d: number; gain?: number }
const env = (s: number, e: Env) => {
  const a = e.a ?? 0.002, h = e.hold ?? 0;
  if (s < 0) return 0;
  if (s < a) return s / a;
  s -= a; if (s < h) return 1;
  return Math.exp((-6.9 * (s - h)) / e.d);
};
const lasts = (e: Env) => (e.a ?? 0.002) + (e.hold ?? 0) + e.d * 1.05;

export class Bench {
  readonly sr: number; readonly n: number; readonly out: Float32Array; readonly rng: Rng;
  constructor(sr: number, seconds: number, seed: number) { this.sr = sr; this.n = Math.ceil(seconds * sr); this.out = new Float32Array(this.n); this.rng = new Rng(seed); }
  /** A little different each time: x times 1 plus or minus `by`. */
  vary(x: number, by = 0.08) { return x * (1 + (this.rng.next() * 2 - 1) * by); }
  private span(e: Env): [number, number] { const i0 = Math.floor((e.t ?? 0) * this.sr); return [i0, Math.min(this.n, i0 + Math.ceil(lasts(e) * this.sr))]; }

  /** Filtered noise whose cutoff travels f0 to f1 (to f2). The body of every whoosh, thud and hiss. */
  noise(e: Env & { type?: Filter; f0: number; f1?: number; f2?: number; q?: number; flutter?: number; rate?: number }) {
    const [i0, i1] = this.span(e), f = new Svf(this.sr, e.type ?? 'bp'), f1 = e.f1 ?? e.f0, f2 = e.f2 ?? f1, len = i1 - i0, q = e.q ?? 1;
    // A narrow band of noise carries little; make it up, so that a gain of 1 sounds like a tone at 1.
    const mid = Math.sqrt(e.f0 * f1), band = (e.type === 'hp' ? this.sr / 2 - mid : e.type === 'lp' ? mid : mid / q) / (this.sr / 2), g = (e.gain ?? 1) * Math.min(4, Math.max(1, 0.32 / (0.577 * Math.sqrt(band * 1.57))));
    let wob = 0, target = 0, next = 0;
    for (let i = i0; i < i1; i++) {
      const s = (i - i0) / this.sr, p = (i - i0) / len;
      if ((i & 15) === 0) f.set(p < 0.5 ? e.f0 * Math.pow(f1 / e.f0, p * 2) : f1 * Math.pow(f2 / f1, p * 2 - 1), q);
      if (e.flutter) { if (i >= next) { target = this.rng.next(); next = i + (this.sr / (e.rate ?? 14)) * (0.4 + this.rng.next()); } wob += (target - wob) * 0.0016 * (44100 / this.sr); }
      const m = e.flutter ? 1 - e.flutter + e.flutter * wob * 1.6 : 1;
      if (i >= 0) this.out[i] = this.out[i]! + f.run(this.rng.next() * 2 - 1) * env(s, e) * g * m;
    }
    return this;
  }

  /** One pitched oscillator falling or rising from f0 to f1. `glide` is the share of its life that takes. */
  tone(e: Env & { f0: number; f1?: number; glide?: number; shape?: 'sin' | 'tri' | 'saw'; vib?: number; vibRate?: number }) {
    const [i0, i1] = this.span(e), g = e.gain ?? 1, f1 = e.f1 ?? e.f0, dur = (i1 - i0) / this.sr, glide = Math.max(0.002, (e.glide ?? 0.5) * dur);
    let ph = this.rng.next() * 0.02;
    for (let i = Math.max(0, i0); i < i1; i++) {
      const s = (i - i0) / this.sr, k = 1 - Math.exp(-4 * s / glide), v = e.vib ? 1 + e.vib * Math.sin(TAU * (e.vibRate ?? 5) * s) : 1;
      ph += (e.f0 * Math.pow(f1 / e.f0, k) * v) / this.sr; ph -= Math.floor(ph);
      const w = e.shape === 'tri' ? 4 * Math.abs(ph - 0.5) - 1 : e.shape === 'saw' ? 2 * ph - 1 : Math.sin(TAU * ph);
      this.out[i] = this.out[i]! + w * env(s, e) * g;
    }
    return this;
  }

  /** Something struck: a set of ringing modes. `d` are the times each takes to die. */
  modes(o: { t?: number; f: readonly number[]; g?: readonly number[]; d: readonly number[] | number; gain?: number; a?: number; spread?: number }) {
    const i0 = Math.floor((o.t ?? 0) * this.sr), gain = o.gain ?? 1, a = o.a ?? 0.0008;
    o.f.forEach((f0, m) => {
      const f = this.vary(f0, o.spread ?? 0.02), d = typeof o.d === 'number' ? o.d / (1 + m * 0.35) : o.d[m] ?? o.d[o.d.length - 1]!, g = (o.g?.[m] ?? 1 / (1 + m * 0.6)) * gain;
      if (f > this.sr * 0.45) return;
      const w = (TAU * f) / this.sr, r = Math.exp(-6.9 / (d * this.sr)), c = 2 * r * Math.cos(w), rr = r * r;
      let y1 = 0, y2 = -Math.sin(w) / r; y2 = Math.sin(-w) / r;
      const i1 = Math.min(this.n, i0 + Math.ceil(d * this.sr * 1.05));
      for (let i = Math.max(0, i0); i < i1; i++) {
        const y = c * y1 - rr * y2; y2 = y1; y1 = y;
        this.out[i] = this.out[i]! + y * g * Math.min(1, (i - i0) / this.sr / a);
      }
    });
    return this;
  }

  /** Many small events: crackle, falling crumbs, links of a chain. `make` gets a time, and how far along we are. */
  scatter(t0: number, dur: number, count: number, make: (t: number, p: number) => void, bias = 1) {
    for (let i = 0; i < count; i++) { const p = Math.pow(this.rng.next(), bias); make(t0 + p * dur, p); }
    return this;
  }
  /** Fire spitting. */
  crackle(t0: number, dur: number, count: number, gain: number, bias = 1.4) {
    return this.scatter(t0, dur, count, (t, p) => this.noise({ t, a: 0.0004, d: 0.004 + this.rng.next() * 0.012, type: 'bp', f0: 1200 + this.rng.next() * 4200, q: 2.500, gain: gain * (0.25 + this.rng.next()) * (1 - p * 0.6) }), bias);
  }
  /** Cold wax breaking: dull, dry, many small pieces. */
  crumbs(t0: number, dur: number, count: number, gain: number) {
    return this.scatter(t0, dur, count, (t, p) => {
      const f = 380 + this.rng.next() * 1500;
      this.modes({ t, f: [f, f * 1.73], g: [1, 0.5], d: 0.018 + this.rng.next() * 0.03, gain: gain * (0.2 + this.rng.next() * 0.8) * (1 - p * 0.55), spread: 0.1 });
    }, 1.500);
  }
  /** Links of a chain knocking together. */
  links(t0: number, dur: number, count: number, gain: number, pitch = 1) {
    return this.scatter(t0, dur, count, (t) => {
      const f = (1700 + this.rng.next() * 1900) * pitch;
      this.modes({ t, f: [f, f * 1.47, f * 2.09], g: [1, 0.6, 0.35], d: 0.035 + this.rng.next() * 0.06, gain: gain * (0.2 + this.rng.next() * 0.8) });
    });
  }
  /** A breath or a voice behind wax: a buzz and some air through two or three throat resonances. */
  throat(e: Env & { f0: number; f1?: number; air?: number; buzz?: number; vowel: readonly number[]; vowel2?: readonly number[]; rough?: number; roughRate?: number }) {
    const [i0, i1] = this.span(e), g = e.gain ?? 1, bank = e.vowel.map(() => new Svf(this.sr, 'bp')), to = e.vowel2 ?? e.vowel, f1 = e.f1 ?? e.f0, len = i1 - i0;
    let ph = 0, drift = 0;
    for (let i = Math.max(0, i0); i < i1; i++) {
      const s = (i - i0) / this.sr, p = (i - i0) / len;
      if ((i & 31) === 0) { for (let b = 0; b < bank.length; b++) bank[b]!.set(e.vowel[b]! * Math.pow(to[b]! / e.vowel[b]!, p), b === 0 ? 6 : 9); drift = drift * 0.96 + (this.rng.next() - 0.5) * 0.012; }
      ph += (e.f0 * Math.pow(f1 / e.f0, p) * (1 + drift)) / this.sr; ph -= Math.floor(ph);
      const rough = e.rough ? 1 - e.rough * (0.5 + 0.5 * Math.sin(TAU * (e.roughRate ?? 27) * s + Math.sin(s * 31) * 2)) : 1;
      const x = ((1 - 2 * ph) * (e.buzz ?? 0.5) + (this.rng.next() * 2 - 1) * (e.air ?? 0.5)) * rough;
      let y = 0; for (let b = 0; b < bank.length; b++) y += bank[b]!.run(x) / (1 + b * 0.7);
      this.out[i] = this.out[i]! + y * env(s, e) * g;
    }
    return this;
  }

  /** Bends the wave: warmth at 1 to 2, dirt above that. */
  drive(k: number) { const s = 1 / Math.tanh(k); for (let i = 0; i < this.n; i++) this.out[i] = Math.tanh(this.out[i]! * k) * s; return this; }
  filter(type: Filter, f: number, q = 0.7) { const s = new Svf(this.sr, type); s.set(f, q); for (let i = 0; i < this.n; i++) this.out[i] = s.run(this.out[i]!); return this; }
  /** Turns the strip round: what was a tail becomes a drawn breath. */
  reverse() { this.out.reverse(); return this; }
  /** Folds the last `x` seconds over the start, so the strip can go round for ever. Returns the shorter strip. */
  loop(x: number): Float32Array {
    const k = Math.floor(x * this.sr), m = this.n - k, r = this.out.slice(0, m);
    for (let i = 0; i < k; i++) { const p = i / k; r[i] = this.out[i]! * Math.sin(p * Math.PI / 2) + this.out[m + i]! * Math.cos(p * Math.PI / 2); }
    return r;
  }
}

/** Loudest 50 ms, after taking off the deep bass that small speakers never play. In dBFS. */
export function loudness(x: Float32Array, sr: number): number {
  const w = Math.max(1, Math.floor(sr * 0.05)); let lp = 0, sum = 0, best = 0; const k = 1 - Math.exp((-TAU * 90) / sr), hist = new Float32Array(w);
  for (let i = 0; i < x.length; i++) { lp += (x[i]! - lp) * k; const y = x[i]! - lp * 0.85, e = y * y, j = i % w; sum += e - hist[j]!; hist[j] = e; if (sum > best) best = sum; }
  return 10 * Math.log10(best / w + 1e-12);
}

/** Takes out anything below hearing, brings the sound to a loudness without letting the peak pass, and closes the ends. */
export function finish(x: Float32Array, sr: number, loud: number, peak = 0.9, seamless = false): Float32Array {
  let a = 0; const k = 1 - Math.exp((-TAU * 24) / sr);
  // Two gentle high-passes, so no strip carries a standing offset. A loop is run once first, to settle.
  for (let pass = 0; pass < 2; pass++) { a = 0; if (seamless) for (let i = 0; i < x.length; i++) a += (x[i]! - a) * k; for (let i = 0; i < x.length; i++) { a += (x[i]! - a) * k; x[i] = x[i]! - a; } }
  if (!seamless) { const f = Math.min(x.length, Math.floor(sr * 0.02)); for (let i = 0; i < f; i++) { const p = i / f; x[x.length - 1 - i] = x[x.length - 1 - i]! * p; } const h = Math.min(x.length, 16); for (let i = 0; i < h; i++) x[i] = x[i]! * (i / h); }
  let p = 0; for (let i = 0; i < x.length; i++) p = Math.max(p, Math.abs(x[i]!));
  const g = Math.min(db(loud - loudness(x, sr)), peak / Math.max(1e-6, p));
  for (let i = 0; i < x.length; i++) x[i] = x[i]! * g;
  return x;
}

/** The answer of a stone room: early knocks from the walls, then a tail whose top dies first. Stereo. */
export function roomImpulse(sr: number, seconds: number, size: number, dull: number, seed: number): [Float32Array, Float32Array] {
  const n = Math.ceil(seconds * sr), rng = new Rng(seed), make = () => {
    const x = new Float32Array(n), pre = Math.floor(size * 0.0021 * sr); let lp = 0;
    for (let i = pre; i < n; i++) {
      const s = (i - pre) / sr, p = s / seconds, k = Math.max(0.03, Math.min(1, dull * Math.pow(1 - p, 2.200)));
      lp += (rng.next() * 2 - 1 - lp) * k;
      x[i] = lp * Math.exp(-6.9 * p) * Math.min(1, s / (size * 0.0032)) / Math.sqrt(k);
    }
    for (let r = 0; r < 9; r++) { const at = Math.floor((0.35 + r * 0.42 + rng.next() * 0.5) * size * 0.0029 * sr); if (at < n) x[at] = x[at]! + (rng.next() < 0.5 ? -1 : 1) * 3.200 / (1 + r * 0.55); }
    return x;
  };
  const l = make(), r = make(); let e = 0; for (let i = 0; i < n; i++) e += l[i]! * l[i]! + r[i]! * r[i]!;
  const g = 1 / Math.sqrt(e / 2); for (let i = 0; i < n; i++) { l[i] = l[i]! * g; r[i] = r[i]! * g; }
  return [l, r];
}

/**
 * A bowed string, near enough: a sawtooth's harmonics shaped by a wooden body, played from three
 * wavetables that go from dull to bright as the bow bites, with bow noise, drift and a late vibrato.
 */
export function bowed(sr: number, hz: number, seconds: number, seed: number, opt: { players?: number; bite?: number; bright?: number; attack?: number; release?: number; vib?: number; short?: boolean } = {}): Float32Array {
  const n = Math.ceil(seconds * sr), out = new Float32Array(n), rng = new Rng(seed), T = 2048;
  const body = (f: number) => { let g = 0.25; for (const [c, w, a] of [[105, 0.5, 1], [185, 0.35, 1.200], [290, 0.3, 0.9], [460, 0.35, 0.7], [700, 0.4, 0.4], [1500, 0.35, 0.35], [2400, 0.3, 0.22]] as const) { const d = Math.log2(f / c) / w; g += a * Math.exp(-d * d); } return g * (f < 60 ? f / 60 : 1); };
  const table = (slope: number, top: number) => {
    const t = new Float32Array(T + 1);
    for (let h = 1; h * hz < Math.min(top, sr * 0.42) && h < 90; h++) { const a = body(h * hz) / Math.pow(h, slope), ph = h * h * 0.37; for (let i = 0; i <= T; i++) t[i] = t[i]! + a * Math.sin((TAU * h * i) / T + ph); }
    let p = 0; for (const v of t) p = Math.max(p, Math.abs(v)); for (let i = 0; i <= T; i++) t[i] = t[i]! / p; return t;
  };
  const b = opt.bright ?? 1, dull = table(2.100, 700 * b), mid = table(1.350, 2200 * b), raw = table(1, 5200 * b);
  const players = opt.players ?? 1, at = opt.attack ?? 0.5, rel = opt.release ?? 0.8, vib = opt.vib ?? 0.0045;
  for (let pl = 0; pl < players; pl++) {
    const det = players > 1 ? 1 + (pl - (players - 1) / 2) * 0.0026 + (rng.next() - 0.5) * 0.0015 : 1, f = new Svf(sr, 'bp'); f.set(Math.min(5200, hz * 7 + 900), 0.8);
    let ph = rng.next(), drift = 0, dt = 0, press = 0.5, pt = 0.5; const late = rng.next() * 0.08 * at, vr = 4.600 + rng.next() * 0.7;
    for (let i = 0; i < n; i++) {
      const s = i / sr - late; if (s < 0) continue;
      if ((i & 511) === 0) { dt = (rng.next() - 0.5) * 0.004; pt = 0.42 + rng.next() * 0.42; }
      drift += (dt - drift) * 0.0004; press += (pt - press) * 0.00025;
      const e = Math.min(1, s / at), a = opt.short ? Math.min(1, s / 0.02) * Math.exp(-s * 5.500) : e * e * (3 - 2 * e) * Math.min(1, Math.max(0, seconds - late - s) / rel);
      const v = 1 + vib * Math.min(1, Math.max(0, (s - 0.7) / 1.200)) * Math.sin(TAU * vr * s) + drift * 0.6 - (opt.short ? 0 : 0.012 * Math.exp(-s * 14));
      ph += (hz * det * v) / sr; ph -= Math.floor(ph);
      const x = ph * T, j = x | 0, u = x - j, w = Math.min(1, press * a * (opt.bite ?? 1) * (opt.short ? 1.500 : 1));
      const A = dull[j]! + (dull[j + 1]! - dull[j]!) * u, B = mid[j]! + (mid[j + 1]! - mid[j]!) * u, C = raw[j]! + (raw[j + 1]! - raw[j]!) * u;
      const y = w < 0.5 ? A + (B - A) * w * 2 : B + (C - B) * (w * 2 - 1);
      const rosin = f.run(rng.next() * 2 - 1) * (0.05 + 0.32 * Math.exp(-s * 16)) * (0.75 + 0.25 * Math.sin(TAU * ph));
      out[i] = out[i]! + (y + rosin) * a / Math.sqrt(players);
    }
  }
  return out;
}

/** A gut string plucked with a thumb, on something small enough to keep on a kitchen wall. */
export function plucked(sr: number, hz: number, seconds: number, seed: number): Float32Array {
  const n = Math.ceil(seconds * sr), out = new Float32Array(n), rng = new Rng(seed), len = sr / hz - (1 - Math.min(0.86, 0.52 + hz / 1300)), size = Math.ceil(len) + 2, line = new Float32Array(size), soft = new Svf(sr, 'lp'); soft.set(Math.min(3400, hz * 7), 0.6);
  // The thumb: a dull burst, with the comb of being plucked a fifth of the way along.
  const raw = new Float32Array(size); for (let i = 0; i < size; i++) raw[i] = soft.run(rng.next() * 2 - 1);
  const k = Math.max(1, Math.round(len * 0.21)); for (let i = 0; i < size; i++) line[i] = raw[i]! - 0.8 * raw[(i + size - k) % size]!;
  // Longer low, shorter high, the way strings are.
  const whole = Math.floor(len), part = len - whole, hold = Math.pow(0.001, 1 / (hz * (3.4 * Math.pow(220 / hz, 0.45)))), wood = new Svf(sr, 'bp'), box = new Svf(sr, 'bp'); wood.set(240, 1.6); box.set(520, 1.4);
  // Thin strings lose their shine more slowly for each time round, or they would be over at once.
  const keep = Math.min(0.86, 0.52 + hz / 1300); let last = 0, w = 0;
  for (let i = 0; i < n; i++) {
    const a = line[(w + size - whole) % size]!, b = line[(w + size - whole - 1) % size]!, x = a + (b - a) * part, y = (x * keep + last * (1 - keep)) * hold; last = x;
    if (i >= size) line[w] = y; else line[w] = i < whole ? line[w]! : y;
    w = (w + 1) % size;
    const s = i / sr, tap = rng.next() * 2 - 1, e = Math.min(1, s / 0.0015) * Math.min(1, (seconds - s) / 0.12);
    out[i] = (x + wood.run(x) * 0.5 + box.run(x) * 0.25 + tap * 0.12 * Math.exp(-s * 160)) * e;
  }
  return out;
}

/** Somebody humming with her mouth shut, a long way down a corridor. */
export function hum(sr: number, hz: number, seconds: number, seed: number): Float32Array {
  const n = Math.ceil(seconds * sr), out = new Float32Array(n), rng = new Rng(seed), f = new Svf(sr, 'bp'); f.set(hz * 2.300, 0.7);
  let ph = 0, d = 0, dt = 0;
  for (let i = 0; i < n; i++) {
    const s = i / sr; if ((i & 1023) === 0) dt = (rng.next() - 0.5) * 0.006; d += (dt - d) * 0.0005;
    const a = Math.min(1, s / 0.09) ** 1.500 * Math.min(1, (seconds - s) / 0.3), v = 1 + d + 0.007 * Math.min(1, s / 0.6) * Math.sin(TAU * 5.200 * s) - 0.02 * Math.exp(-s * 18);
    ph += (hz * v) / sr;
    const x = Math.sin(TAU * ph) + 0.3 * Math.sin(TAU * 2 * ph + 0.4) + 0.1 * Math.sin(TAU * 3 * ph + 1) + 0.035 * Math.sin(TAU * 4 * ph);
    out[i] = (x + f.run(rng.next() * 2 - 1) * 0.12) * a;
  }
  return out;
}

/** What each of these is made of: share of each harmonic, seconds to speak and to stop, how much finger or breath is in it, how much it wavers. */
const BLOWN = {
  /** Nearly nothing but the note, and the note comes and goes with the finger going round. */
  glass: { h: [1, 0.1, 0.035, 0.012], a: 0.3, r: 1.9, air: 0.05, vib: 0.0012, rate: 3.4, beat: 0.22 },
  /** Mostly the odd ones, the way a stopped reed is; soft on top, or it would be a wasp. */
  reed: { h: [1, 0.26, 0.62, 0.2, 0.34, 0.1, 0.14, 0.05, 0.05], a: 0.09, r: 0.5, air: 0.09, vib: 0.0045, rate: 4.7, beat: 0.06 },
  /** Two brass tongues to a note, a little apart, and a leather bag with a hole in it. */
  harm: { h: [1, 0.62, 0.4, 0.34, 0.2, 0.17, 0.09, 0.08, 0.04], a: 0.14, r: 0.7, air: 0.07, vib: 0.0004, rate: 2.2, beat: 0.09 },
  /** Two of them, not quite together, for as long as there is air in the bag. */
  drone: { h: [0.8, 0.7, 0.75, 0.42, 0.4, 0.26, 0.2, 0.12, 0.1, 0.06, 0.05], a: 1.3, r: 2.2, air: 0.05, vib: 0.0008, rate: 1.1, beat: 0.12 },
  /** Breath and one note, by a man with his mouth full of cold air. */
  whistle: { h: [1, 0.05, 0.02], a: 0.05, r: 0.35, air: 0.16, vib: 0.0065, rate: 5.4, beat: 0.05 },
} as const;
/** Glass, reed, drone, harmonium and somebody whistling: one round of the wave worked out once, then read out by two hands a hair apart. */
export function blown(sr: number, hz: number, seconds: number, seed: number, kind: keyof typeof BLOWN): Float32Array {
  const o = BLOWN[kind], n = Math.ceil(seconds * sr), out = new Float32Array(n), rng = new Rng(seed), T = 2048, table = new Float32Array(T + 1), f = new Svf(sr, 'bp'); f.set(Math.min(3200, hz * 3.2), 1.1);
  o.h.forEach((g, k) => { if ((k + 1) * hz < 5200) for (let i = 0; i <= T; i++) table[i] = table[i]! + g * Math.sin((TAU * (k + 1) * i) / T + k * 0.9); });
  const apart = kind === 'glass' ? 1.0011 : kind === 'reed' ? 1.0004 : kind === 'harm' ? 1.0021 : kind === 'whistle' ? 1.0002 : 1.0032; let p1 = 0, p2 = rng.next(), d = 0, dt = 0; const br = 1.3 + rng.next() * 0.5;
  for (let i = 0; i < n; i++) {
    const s = i / sr; if ((i & 1023) === 0) dt = (rng.next() - 0.5) * (kind === 'glass' ? 0.0012 : 0.003); d += (dt - d) * 0.0005;
    const e = Math.min(1, s / o.a), a = e * e * (3 - 2 * e) * Math.min(1, (seconds - s) / o.r) ** 1.4, v = 1 + d + o.vib * Math.min(1, s / 0.7) * Math.sin(TAU * o.rate * s) - (kind === 'reed' ? 0.014 * Math.exp(-s * 22) : 0);
    p1 += (hz * v) / sr; p1 -= Math.floor(p1); p2 += (hz * v * apart) / sr; p2 -= Math.floor(p2);
    const x = p1 * T, j = x | 0, y = p2 * T, k = y | 0;
    out[i] = (table[j]! + (table[j + 1]! - table[j]!) * (x - j) + 0.6 * (table[k]! + (table[k + 1]! - table[k]!) * (y - k)) + f.run(rng.next() * 2 - 1) * o.air * (1 + 5 * Math.exp(-s * 12))) * a * (1 - o.beat * (0.5 + 0.5 * Math.sin(TAU * br * s + 1)));
  }
  return out;
}
