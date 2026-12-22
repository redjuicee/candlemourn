import { GPU_TARGET_MS, FRAME_MS } from './quality.ts';
import { clamp } from '../core/math.ts';

/** Part of a frame's GPU time that does not shrink with the picture: shadows, vertices, uploads. */
const FIXED_MS = 2;
/** An answer from a frame drawn at a scale further away than this says nothing about the present one. */
const SAME = 0.025;
/** A frame this long was late, on any screen from 60 Hz up. */
const LATE_MS = FRAME_MS * 1.12;
/** Longer than this and it was no slow frame but a hidden tab, a debugger or a computer waking up. */
const GONE_MS = 250;
/** Frames between a change of scale and the first interval that shows it: what is queued has to drain. */
const SETTLE = 4;
const STEP_UP = 0.03;

/**
 * Dynamic resolution. Lowers the render scale before frames are missed and raises it slowly when
 * there is room. The scale only moves a viewport inside fixed targets, so a change costs nothing.
 *
 * With GPU timestamps it steers by GPU time. Answers are late, so each comes with the scale it was
 * measured at, and one from before the last real change is thrown away: acting on it would push the
 * scale down again for a load that has already been dealt with.
 *
 * Without them there are only the intervals between frames, and on a 60 Hz screen an interval of
 * 16.7 ms is the same whether the GPU needed 5 ms or 16. The only way to learn that there is room is
 * to try: one small step up, watched closely, taken back at the first late frame. The scale that
 * failed is remembered, and each failure doubles the wait before it is tried again.
 */
export class DynamicResolution {
  scale = 1;
  enabled = true;
  /** Smoothed GPU milliseconds, or -1 when the browser gives none. */
  gpuMs = -1;
  min: number;
  /** The scale that last proved too much, 2 when none has, and the seconds left before going there again. */
  failedAt = 2; hold = 0;
  private wait = 0;
  private sinceFail = 1e9;
  private sinceAnswer = 1e9;
  private over = 0;
  private prevCpu = 0;
  /** One bit per recent frame, newest lowest: 1 when it was late and the GPU's doing. */
  private late = 0;
  private settle = 0;
  private calm = 0;
  private probing = 0;
  private from = 1;
  /** Shortest interval seen lately, which is the screen's refresh time or a little under it. */
  private refresh = FRAME_MS; private shortest = 1e9; private window = 0;

  constructor(min: number) { this.min = min; }

  /** Whether GPU times are coming in. */
  get timed() { return this.sinceAnswer < 90; }

  /** A frame drawn at `scale` took the GPU `ms`. */
  onGpuTime(ms: number, scale = this.scale) {
    this.sinceAnswer = 0;
    if (Math.abs(scale - this.scale) > SAME) return;
    this.gpuMs = this.gpuMs < 0 ? ms : ms > this.gpuMs ? this.gpuMs * 0.4 + ms * 0.6 : this.gpuMs * 0.8 + ms * 0.2;
    if (!this.enabled) return;
    if (ms > GPU_TARGET_MS) {
      // Real overload is dealt with at once. A little over the target may be one odd frame, so ask twice.
      if (ms < FRAME_MS * 0.9 && ++this.over < 3) return;
      this.over = 0;
      // Loads that keep coming back (a skill on a short cooldown) hold the scale down for longer each time.
      if (this.hold <= 0) this.wait = this.sinceFail < 10 + this.wait * 2 ? Math.min(this.wait * 2, 16) : 1;
      this.hold = this.wait; this.sinceFail = 0;
      this.scale = clamp(this.fit(ms, GPU_TARGET_MS * 0.97), this.min, 1);
      this.gpuMs = Math.min(this.gpuMs, GPU_TARGET_MS);
      return;
    }
    this.over = 0;
    const want = Math.min(1, this.fit(this.gpuMs, GPU_TARGET_MS * 0.95));
    if (this.hold <= 0 && this.scale < 1 && (want > this.scale + 0.01 || want === 1)) this.scale = Math.min(1, this.scale + clamp((want - this.scale) * 0.1, 0.001, 0.006));
  }

  /** The scale at which a frame that took `ms` at the present scale would take `target`. */
  private fit(ms: number, target: number) {
    const fixed = Math.min(FIXED_MS, ms * 0.25);
    return this.scale * Math.sqrt((target - fixed) / (ms - fixed));
  }

  /** Without a timer: remembers a scale that was too much. Failing near the same place again doubles the wait. */
  private fail(at: number) {
    this.wait = this.failedAt < 2 && at > this.failedAt - 0.05 ? Math.min(this.wait * 2, 120) : 6;
    this.failedAt = at; this.hold = this.wait; this.sinceFail = 0;
  }

  /** Call once per rendered frame with the interval since the last one and the main thread's own work in this one. */
  update(frameMs: number, cpuMs: number) {
    // The interval that ends now was spent on the frame before this one.
    const cpu = this.prevCpu; this.prevCpu = cpuMs;
    this.sinceAnswer++; this.sinceFail += frameMs / 1000;
    if (frameMs > GONE_MS) { this.late = 0; this.settle = SETTLE; this.probing = 0; return; }
    if (this.hold > 0) this.hold -= frameMs / 1000;
    // Once it has lived with the failed scale for a while, that failure is history.
    else if (this.failedAt < 2 && this.scale >= this.failedAt - 0.01 && this.sinceFail > this.wait * 3) this.failedAt = 2;
    this.shortest = Math.min(this.shortest, frameMs);
    if (++this.window >= 120) { this.refresh = clamp(this.shortest * 1.03, 3, FRAME_MS); this.shortest = 1e9; this.window = 0; }
    if (!this.enabled || this.timed) return;
    this.gpuMs = -1;

    if (this.settle > 0) { this.settle--; this.late = 0; return; }
    const late = frameMs > LATE_MS && cpu < FRAME_MS * 0.7 ? 1 : 0;
    this.late = ((this.late << 1) | late) & 0xfff;
    if (late) {
      this.calm = 0;
      if (this.probing > 0) {
        // The step up was one too many: back to where it was fine.
        this.probing = 0; this.fail(this.scale); this.set(this.from);
        return;
      }
      // One late frame can be anybody's fault. Two of the last twelve, or one of 50 ms, is a load.
      if ((this.late & (this.late - 1)) === 0 && frameMs < 45) return;
      this.fail(this.scale);
      // The work took longer than the refreshes before the one it missed.
      const least = Math.max(FRAME_MS * 1.08, frameMs - this.refresh);
      this.set(this.fit(least, GPU_TARGET_MS));
      return;
    }
    if (this.probing > 0 && --this.probing === 0) this.calm = 0;
    if (this.probing > 0 || this.scale >= 1) return;
    this.calm += frameMs;
    // On a fast screen a frame inside one refresh proves room without any trying.
    const proven = this.refresh < 10 && frameMs < this.refresh * 1.3;
    const next = Math.min(1, this.scale + STEP_UP);
    if (this.calm < (proven ? 250 : 1000) || (this.hold > 0 && next > this.failedAt - 0.015)) return;
    this.calm = 0; this.from = this.scale;
    this.set(next);
    this.settle = 0; this.probing = SETTLE + 24;
  }

  private set(scale: number) { this.scale = clamp(scale, this.min, 1); this.late = 0; this.settle = SETTLE; this.calm = 0; }
}
