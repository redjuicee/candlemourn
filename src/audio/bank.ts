import { FIRST_JOBS, SOUND_NAMES, jobs, type Baked, type Instrument, type SoundName } from './sounds.ts';

export const RATE = 44100;

/** All the baked samples as AudioBuffers. Needs no AudioContext, so it can be filled before the first click. */
export class Bank {
  /** By index in SOUND_NAMES, then take. */
  readonly sounds: AudioBuffer[][] = SOUND_NAMES.map(() => []);
  readonly band: Record<Instrument, AudioBuffer[]> = { solo: [], low: [], short: [], hum: [], pluck: [] };
  readonly drum: AudioBuffer[] = []; readonly rooms: AudioBuffer[] = [];
  air: AudioBuffer | null = null; flame: AudioBuffer | null = null; rain: AudioBuffer | null = null;
  bytes = 0; failed = 0;
  /** Settles when everything the mix is built around is here. Single sounds may still be on their way: until then they are silent. */
  readonly rooted: Promise<void>; private root!: () => void; private roots = 0;
  constructor() { this.rooted = new Promise((ok) => { this.root = ok; }); }

  put(b: Baked) {
    const x = new AudioBuffer({ length: b.data.length, sampleRate: RATE, numberOfChannels: b.extra ? 2 : 1 });
    x.copyToChannel(b.data, 0); if (b.extra) x.copyToChannel(b.extra, 1);
    this.bytes += b.data.length * 4 * (b.extra ? 2 : 1);
    if ((b.name === '@air' || b.name === '@flame' || b.name === '@rain' || b.name === '@room') && ++this.roots === FIRST_JOBS) this.root();
    if (b.name === '@air') this.air = x; else if (b.name === '@flame') this.flame = x; else if (b.name === '@rain') this.rain = x; else if (b.name === '@drum') this.drum[b.take] = x; else if (b.name === '@room') this.rooms[b.take] = x;
    else if (b.name[0] === '@') this.band[b.name.slice(1) as Instrument][b.take] = x;
    else this.sounds[SOUND_NAMES.indexOf(b.name as SoundName)]![b.take] = x;
  }

  /** Bakes in two workers. Sound is never a reason not to start: if a worker cannot run, those sounds are missing. */
  fill(onProgress?: (share: number) => void): Promise<void> {
    const total = jobs(RATE).length, parts = Math.min(2, Math.max(1, (navigator.hardwareConcurrency || 2) - 1)); let done = 0;
    return Promise.all(Array.from({ length: parts }, (_, part) => new Promise<void>((ok) => {
      const w = new Worker(new URL('./bake.worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent<Baked | null>) => { if (e.data) { this.put(e.data); onProgress?.(++done / total); } else { w.terminate(); ok(); } };
      w.onerror = () => { this.failed++; w.terminate(); ok(); };
      w.postMessage({ sr: RATE, part, parts });
    }))).then(() => { this.root(); });
  }
}
