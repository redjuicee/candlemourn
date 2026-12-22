import { GPU_TARGET_MS, FRAME_MS } from './quality.ts';
import { clamp } from '../core/math.ts';

/**
 * Dynamic resolution. Lowers the render scale before frames are missed and raises it slowly when
 * there is room. It steers by GPU time where the browser exposes it, and by frame intervals where
 * it does not. The scale only moves a viewport inside fixed targets, so a change costs nothing.
 */
export class DynamicResolution {
  scale = 1;
  enabled = true;
  /** Smoothed GPU milliseconds, or -1 when the browser gives none. */
  gpuMs = -1;
  private slowFrames = 0;
  private calm = 0;
  min: number;
  constructor(min: number) { this.min = min; }

  onGpuTime(ms: number) {
    this.gpuMs = this.gpuMs < 0 ? ms : ms > this.gpuMs ? this.gpuMs * 0.4 + ms * 0.6 : this.gpuMs * 0.85 + ms * 0.15;
  }

  /** Call once per rendered frame with the interval since the last one and the main thread's own work. */
  update(frameMs: number, cpuMs: number) {
    if (!this.enabled) return;
    if (this.gpuMs >= 0) {
      if (this.gpuMs > GPU_TARGET_MS) {
        // Cost is close to proportional to pixels, so aim straight at the target.
        const want = this.scale * Math.sqrt(GPU_TARGET_MS / this.gpuMs);
        this.scale = clamp(this.scale + (want - this.scale) * 0.35, this.min, 1);
        this.calm = 0;
      } else if (this.gpuMs < GPU_TARGET_MS * 0.8 && ++this.calm > 45) {
        this.scale = Math.min(1, this.scale + 0.004);
      }
      return;
    }
    // Without GPU times: a late frame that the main thread did not cause is the GPU's.
    if (frameMs > FRAME_MS * 1.25 && cpuMs < FRAME_MS * 0.7) {
      this.calm = 0;
      if (++this.slowFrames >= 2) { this.scale = Math.max(this.min, this.scale - 0.06); this.slowFrames = 0; }
    } else {
      this.slowFrames = 0;
      if (++this.calm > 240) this.scale = Math.min(1, this.scale + 0.002);
    }
  }
}
