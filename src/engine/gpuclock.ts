import { GPUTimer, type WebGPURenderer } from 'three/webgpu';

/** How many frames may be waiting for their answer at once. */
const FLIGHT = 4;

/**
 * Times frames on the GPU without ever waiting for it. An answer arrives a few frames late, so each
 * one is handed on together with the render scale its frame was drawn at.
 */
export class GpuClock {
  supported = true;
  /** The newest answer in milliseconds, and how many have come. */
  last = -1; answers = 0;
  /** Times one frame in this many. The speed test sets 1. */
  every = 2;
  private readonly timers: GPUTimer[] = [];
  private readonly scale = new Float32Array(FLIGHT);
  private readonly busy = new Uint8Array(FLIGHT);
  private readonly done: ((r: { delta: number } | null) => void)[] = [];
  private armed = -1; private n = 0; private empty = 0;

  constructor(renderer: WebGPURenderer, onTime: (ms: number, scale: number) => void) {
    for (let i = 0; i < FLIGHT; i++) {
      this.timers.push(new GPUTimer(renderer));
      this.done.push((r) => {
        this.busy[i] = 0;
        // A driver that changed its clocks loses one answer. Only a long row of nothing means there is no timer.
        if (!r || !(r.delta > 0)) { if (++this.empty > 20 && this.answers === 0) this.supported = false; return; }
        this.empty = 0; this.answers++; this.last = r.delta;
        onTime(r.delta, this.scale[i]!);
      });
    }
  }
  private readonly failed = () => { this.supported = false; };
  begin(scale: number) {
    if (!this.supported || this.n++ % this.every !== 0) return;
    for (let i = 0; i < FLIGHT; i++) if (!this.busy[i]) { this.scale[i] = scale; this.timers[i]!.begin(); this.armed = i; return; }
  }
  end() { const i = this.armed; if (i >= 0) { this.armed = -1; this.busy[i] = 1; this.timers[i]!.end().then(this.done[i], this.failed); } }
}
