import { roomImpulse } from './dsp.ts';
import type { Bank } from './bank.ts';
import { SOUNDS, SOUND_NAMES, roomShapes, type SoundName, type SoundSpec } from './sounds.ts';

export const Group = { Sound: 0, Room: 1, Music: 2, Voice: 3, Ui: 4, /** What is about to hurt. Kept apart, so that the crowd can step back under it. */ Warn: 5 } as const;
/** How many voices each group owns. 37 in all; music makes its own nodes. */
const VOICES = [22, 5, 0, 2, 4, 4] as const;
const SPECS: SoundSpec[] = SOUND_NAMES.map((n) => SOUNDS[n]);
export const soundId = (n: SoundName) => SOUND_NAMES.indexOf(n);
/** Echo sizes: a stair, a hall, a tower. Elsewhere something of about that size (sounds.ts). */
export const Space = { Small: 0, Hall: 1, Vast: 2 } as const;

interface Voice { gain: GainNode; filter: BiquadFilterNode; pan: StereoPannerNode; send: GainNode; src: AudioBufferSourceNode | null; ends: number; prio: number; level: number }

/**
 * voices ─► group volume ─► sum ─► glue ─► ceiling ─► out
 *    └─► send ─► one of three stone rooms ─┘
 * A fixed set of voices is made once. Playing a sound makes one source node and nothing else.
 */
export class Mixer {
  readonly ctx: BaseAudioContext; readonly groups: GainNode[] = [];
  /** Dips under loud moments. */
  readonly musicDuck: GainNode; readonly musicSend: GainNode; private readonly crowd: GainNode; private crowdUntil = 0;
  readonly sum: GainNode; private readonly glue: DynamicsCompressorNode;
  private readonly rooms: GainNode[] = []; private readonly wet: GainNode;
  private readonly voices: Voice[][] = [];
  private readonly bank: Bank;
  /** When each sound last started, three deep. */
  private readonly recent = new Float64Array(SPECS.length * 3).fill(-9); private readonly at = new Uint8Array(SPECS.length); private readonly take = new Uint8Array(SPECS.length);
  private duckUntil = 0; private n = 1;
  played = 0; dropped = 0;
  /** Where the ears are. */
  x = 0; z = 0;

  constructor(ctx: BaseAudioContext, bank: Bank, out: AudioNode = ctx.destination) {
    this.ctx = ctx; this.bank = bank;
    const gain = (v: number, to?: AudioNode) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    // The ceiling: a fast limiter, and after it a curve that cannot pass 0.98 whatever arrives.
    const curve = new Float32Array(new ArrayBuffer(4 * 4097)); for (let i = 0; i < 4097; i++) { const v = (i / 2048 - 1) * 2, a = Math.abs(v); curve[i] = Math.sign(v) * (a < 0.72 ? a : 0.72 + 0.26 * Math.tanh((a - 0.72) / 0.26)); }
    const shaper = ctx.createWaveShaper(); shaper.curve = curve; shaper.connect(out);
    const half = gain(0.5, shaper);
    // The browser's compressor turns itself up afterwards; the gains here take that back out (measured in audio/offline).
    const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -5; limit.knee.value = 0; limit.ratio.value = 20; limit.attack.value = 0.001; limit.release.value = 0.09;
    limit.connect(gain(1.1, half));
    const glue = (this.glue = ctx.createDynamicsCompressor()); glue.threshold.value = -17; glue.knee.value = 12; glue.ratio.value = 3; glue.attack.value = 0.006; glue.release.value = 0.2;
    glue.connect(gain(0.9, limit));
    // Blows live around 100 Hz. What lies under them only shakes the desk and makes everything else duck.
    const shelf = ctx.createBiquadFilter(), floor = ctx.createBiquadFilter(); shelf.type = 'lowshelf'; shelf.frequency.value = 75; shelf.gain.value = -4; floor.type = 'highpass'; floor.frequency.value = 32; floor.Q.value = 0.6;
    floor.connect(shelf); shelf.connect(glue);
    this.sum = gain(1, floor); this.crowd = gain(1, this.sum);
    for (let i = 0; i < VOICES.length; i++) this.groups.push(gain(1, i === Group.Sound ? this.crowd : this.sum));
    this.musicDuck = gain(1, this.groups[Group.Music]!);
    this.wet = gain(0.55, this.sum);
    for (let i = 0; i < 3; i++) {
      const c = ctx.createConvolver(); let ir = bank.rooms[i];
      if (!ir || ir.sampleRate !== ctx.sampleRate) { const [s, size, dull, seed] = roomShapes(bank.night.area)[i]!, [l, r] = roomImpulse(ctx.sampleRate, s, size, dull, seed); ir = ctx.createBuffer(2, l.length, ctx.sampleRate); ir.copyToChannel(l as Float32Array<ArrayBuffer>, 0); ir.copyToChannel(r as Float32Array<ArrayBuffer>, 1); }
      c.normalize = false; c.buffer = ir;
      const low = ctx.createBiquadFilter(); low.type = 'highpass'; low.frequency.value = 130; low.connect(c); c.connect(gain(0.32, this.wet));
      this.rooms.push(gain(0, low));
    }
    this.musicSend = gain(1); for (const r of this.rooms) this.musicSend.connect(r);
    VOICES.forEach((count, group) => {
      const list: Voice[] = [];
      for (let i = 0; i < count; i++) {
        const send = gain(0), pan = ctx.createStereoPanner(), filter = ctx.createBiquadFilter(), g = gain(0, pan);
        filter.type = 'lowpass'; filter.frequency.value = 18000; filter.Q.value = 0.3; filter.connect(g);
        pan.connect(this.groups[group]!); pan.connect(send); for (const r of this.rooms) send.connect(r);
        list.push({ gain: g, filter, pan, send, src: null, ends: 0, prio: 0, level: 0 });
      }
      this.voices.push(list);
    });
  }

  volume(group: number, v: number, seconds = 0.05) { this.groups[group]!.gain.setTargetAtTime(Math.pow(v, 1.5), this.ctx.currentTime, seconds); }
  space(which: number, seconds = 0.8) { for (let i = 0; i < 3; i++) this.rooms[i]!.gain.setTargetAtTime(i === which ? 1 : 0, this.ctx.currentTime, seconds / 3); }
  /** The band makes way for `hold` seconds. Never raises it. */
  duck(to: number, hold: number, at = this.ctx.currentTime) {
    if (at + hold < this.duckUntil) return;
    this.duckUntil = at + hold; const g = this.musicDuck.gain;
    g.cancelScheduledValues(at); g.setTargetAtTime(to, at, 0.03); g.setTargetAtTime(1, at + hold, 0.5);
  }
  /** The band and the crowd both step back while somebody winds up. */
  heed(hold: number) {
    this.duck(0.5, hold);
    const at = this.ctx.currentTime; if (at + hold < this.crowdUntil) return;
    this.crowdUntil = at + hold; const g = this.crowd.gain;
    g.cancelScheduledValues(at); g.setTargetAtTime(0.62, at, 0.04); g.setTargetAtTime(1, at + hold, 0.06);
  }
  private random() { this.n = (Math.imul(this.n, 1664525) + 1013904223) >>> 0; return this.n / 4294967296; }

  /** Somewhere in the world. Falls off with distance, duller too; screen left and right are the camera's. */
  playAt(id: number, x: number, z: number, gain = 1, rate = 1, when = 0, group: number = Group.Sound) { const q = this.q; q[0] = x; q[1] = z; q[2] = gain; q[3] = rate; q[4] = when; this.placed(id, group); }
  /** The numbers of the sound that is asked for. Small doors fill them in where they are called, because a fraction handed to a function that is not inlined becomes a heap object. */
  private readonly q = new Float64Array(7);
  private placed(id: number, group: number) {
    const q = this.q, x = q[0]!, z = q[1]!, dx = x - this.x, dz = z - this.z, d = Math.sqrt(dx * dx + dz * dz);
    if (d > 26) return;
    const side = (dx - dz) * Math.SQRT1_2, near = 1 / (1 + Math.max(0, d - 2.5) * 0.17), edge = Math.min(1, (26 - d) / 6);
    const rate = q[3]!, when = q[4]!;
    this.play(id, q[2]! * near * edge, rate, Math.max(-0.75, Math.min(0.75, side / 11)), 18000 / (1 + Math.max(0, d - 4) * 0.16), when, group, 1 + d * 0.06);
  }

  play(id: number, gain = 1, rate = 1, pan = 0, cutoff = 18000, when = 0, group: number = Group.Sound, far = 1): Voice | null { const q = this.q; q[0] = gain; q[1] = rate; q[2] = pan; q[3] = cutoff; q[4] = when; q[5] = far; return this.playing(id, group); }
  private playing(id: number, group: number): Voice | null {
    const q = this.q, gain = q[0]!, rate = q[1]!, pan = q[2]!, cutoff = q[3]!, when = q[4]!, far = q[5]!;
    const s = SPECS[id], takes = this.bank.sounds[id];
    if (!s || !takes || takes.length === 0 || gain < 0.003) return null;
    const now = this.ctx.currentTime, t = when > now ? when : now, r = id * 3, newest = this.recent[r + (this.at[id]! + 2) % 3]!;
    // No more than three of a kind in 60 ms: the fourth only adds noise.
    if (t - this.recent[r + this.at[id]!]! < 0.06 || (s.gap !== undefined && t - newest < s.gap && t >= newest)) { this.dropped++; return null; }
    q[6] = now; const v = this.pick(group, s.prio);
    if (!v) { this.dropped++; return null; }
    this.recent[r + this.at[id]!] = t; this.at[id] = (this.at[id]! + 1) % 3;
    // Never the same take twice running.
    const k = takes.length, take = k === 1 ? 0 : (this.take[id]! + 1 + Math.floor(this.random() * (k - 1))) % k; this.take[id] = take;
    const buf = takes[take]; if (!buf) return null;
    const start = v.src && v.ends > now ? t + 0.012 : t, src = this.ctx.createBufferSource(), speed = rate * (s.loop || s.tuned ? 1 : 0.955 + this.random() * 0.09);
    if (v.src && v.ends > now) { v.gain.gain.cancelScheduledValues(now); v.gain.gain.setTargetAtTime(0, now, 0.003); v.src.stop(start); }
    src.buffer = buf; src.playbackRate.value = speed; src.loop = s.loop !== undefined; src.connect(v.filter);
    v.gain.gain.setValueAtTime(gain, start); v.pan.pan.setValueAtTime(pan, start); v.filter.frequency.setValueAtTime(cutoff, start);
    v.send.gain.setValueAtTime((s.room ?? 0) * 0.8 * far, start);
    src.start(start); v.src = src; v.ends = src.loop ? Infinity : start + buf.duration / speed; v.prio = s.prio; v.level = gain;
    this.played++;
    return v;
  }
  /** A note of a tune that was baked as a sound (kits/notice.ts), by the band's way out: it keeps time, goes by the music's own volume, and makes way when the band does. It makes its nodes as the band does (music.ts). */
  strain(id: number, when: number, gain: number, rate = 1, pan = 0, far = 0.7) {
    const takes = this.bank.sounds[id], buf = takes && takes.length ? takes[(this.take[id] = (this.take[id]! + 1) % takes.length)] : undefined; if (!buf || gain < 0.003) return;
    const { ctx } = this, src = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(), s = ctx.createGain();
    src.buffer = buf; src.playbackRate.value = rate; g.gain.value = gain; p.pan.value = pan; s.gain.value = far; src.connect(g); g.connect(p); p.connect(this.musicDuck); p.connect(s); s.connect(this.musicSend); src.start(Math.max(when, ctx.currentTime)); this.played++;
  }
  /** Who plays it: the loudness in q[0], the time in q[6]. */
  private pick(group: number, prio: number): Voice | null {
    const gain = this.q[0]!, now = this.q[6]!, list = this.voices[group]!; let worst: Voice | null = null, score = Infinity;
    for (let i = 0; i < list.length; i++) {
      const v = list[i]!; if (v.ends <= now) return v;
      // Weak, unimportant and nearly over goes first.
      const s = v.prio + Math.min(1, v.level) + Math.min(1, (v.ends - now) * 0.4);
      if (s < score) { score = s; worst = v; }
    }
    return worst && score < prio + gain + 0.6 ? worst : null;
  }
  /** Ends a looping voice softly. */
  release(v: Voice, seconds = 0.12) { const now = this.ctx.currentTime; v.gain.gain.cancelScheduledValues(now); v.gain.gain.setTargetAtTime(0, now, seconds / 3); v.src?.stop(now + seconds * 1.6); v.ends = now + seconds * 1.6; }
  busy() { let n = 0; const now = this.ctx.currentTime; for (const l of this.voices) for (const v of l) if (v.ends > now) n++; return n; }
  get squeeze() { return this.glue.reduction; }
}
export type { Voice };
