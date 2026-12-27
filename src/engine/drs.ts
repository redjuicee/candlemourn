import { GPU_TARGET_MS, FRAME_MS } from './quality.ts';
import { clamp } from '../core/math.ts';

/**
 * Share of a whole picture's time that does not shrink with it: the shadow map and everybody's corners, and all that has its full size at any scale (gathering over time, laying the effects on,
 * the glow, the colours). Shares and not milliseconds, because a slower card is slower at these as well. How it is reckoned: docs/PERFORMANCE.md, "what each pass costs".
 */
export const FIXED = 0.18;
/**
 * Full size is sharper than any size just under it, because nothing is stretched, so it may cost more of the frame than the rest: it is
 * given up only above this, or a millisecond short of the refresh it has to make, and taken again once a frame at full size would stay this far under
 * that. Each time it is lost the next try asks for more room, and forgets that over two minutes.
 */
const FULL_MS = 14.4, BACK = 0.8, SHY = 0.6;
/** An answer from a frame drawn at a scale further away than this says nothing about the present one. */
const SAME = 0.025;
/** A frame this long was late, on any screen from 60 Hz up. */
const LATE_MS = FRAME_MS * 1.06;
/** A screen's own pace, once it is known, may wobble by this much before a frame counts as late. */
const PACE_SLACK = 1.25;
/** Frames at the lowest scale that say whether the load is still there, and frames at full size that say whether the scale matters at all. */
const LOOK = 24, FULL = 20;
/** Longer than this and it was no slow frame but a hidden tab, a debugger or a computer waking up. */
const GONE_MS = 250;
/** Frames between a change of scale and the first interval that shows it: what is queued has to drain. */
const SETTLE = 4;
const STEP_UP = 0.03;
/** What is aimed for when only the interval says how long a frame took: that is the most it can have been, and often a good deal less. */
const GUESS_MS = 12.8;
/** Frames counted at the lowest scale, and then at full size, to compare how many are late; and how many late ones make it worth asking. */
const TRIAL = 300, ASK = 3;
/** Seconds at the lowest scale after which full size is tried however few frames were late; and at any scale below full, when `ODD` were late there that no step up can be blamed for. */
const LOW = 30, SMALL = 75, ODD = 4;

/**
 * Dynamic resolution. Lowers the render scale before frames are missed and raises it slowly when
 * there is room. The scale only moves a viewport inside fixed targets, so a change costs nothing.
 * `scale` is how much room there is, as if nothing but the size could shrink; what is done with less
 * before and between, and which size that leaves, is post/ladder.ts.
 *
 * With GPU timestamps it steers by GPU time. Answers are late, so each comes with the scale it was
 * measured at, and one from before the last real change is thrown away: acting on it would push the
 * scale down again for a load that has already been dealt with.
 *
 * Without them there are only the intervals between frames, and on a 60 Hz screen an interval of
 * 16.7 ms is the same whether the GPU needed 5 ms or 16. The only way to learn that there is room is
 * to try: one small step up, watched closely, taken back at the first late frame. The scale that
 * failed is remembered, and each failure doubles the wait before it is tried again.
 *
 * Intervals also can't tell a slow card from a screen that shows only 30 or 50 frames a second (a
 * battery saver does that). So when frames are late even at the lowest scale, one short look at full
 * size settles it: if they take no longer there, the scale is not the cause. Then the picture stays
 * sharp, that interval counts as the pace of the screen, and nothing is held against the card.
 *
 * And they can't tell the card from anything else that makes a frame late now and then: another
 * program, the browser itself. One such frame in a hundred would hold the picture at its lowest for
 * good. So when a few frames in 300 go on being late down there, 300 at full size are counted too,
 * ended early if they do worse. If full size is no worse it stays, and that share of late frames is
 * `usual` from then on: only clearly more of them lower the picture again. If it is worse, the next
 * such trial waits twice as long.
 *
 * Rarer ones, one in two or three hundred, are too few to count, and yet each costs a small step down and a longer wait before the next one up.
 * So a picture that has been small for a good while, with late frames nobody can explain, is tried at full size whatever the count. Under a real load that is over after two frames.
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
  private shy = 0;
  private sinceAnswer = 1e9;
  private over = 0;
  /** Whether the last answer was over a frame, and over it at the lowest scale. */
  private above = false; private drowning = false;
  private prevCpu = 0;
  /** One bit per recent frame, newest lowest: 1 when it was late and the GPU's doing. */
  private late = 0;
  /** Late frames of the last ten seconds or so. */
  private beat = 0;
  /** The first frames after loading are nobody's measure. */
  private settle = 12;
  private calm = 0;
  private probing = 0;
  private from = 1;
  /** Shortest interval seen lately, which is the screen's refresh time or a little under it. */
  private refresh = FRAME_MS; private shortest = 1e9; private window = 0;
  /** Shortest interval that can be had here, whatever is drawn. Longer than a 60th only when a look at full size said so. */
  pace = FRAME_MS;
  /** The screen's own interval with nothing being drawn, 0 when nobody measured it. */
  idle = 0;
  /** Seconds at full size with the card done within `easyMs`, counted while the picture is `busy`; one longer frame and it begins anew. Needs the card's own times: intervals can't tell. */
  easy = 0; easyMs = 0; busy = false;
  /** Seconds the lowest scale has not been enough, for a load that does follow the scale. */
  drowned = 0;
  private looking = 0; private looked = 0; private lookSum = 0; private lowest = 0; private longest = 0; private lookLate = 0; private nextLook = 0; private lookWait = 8;
  private short = 0; private forget = 60;
  /** The share of frames that are late here whatever the scale, 0 when there is none to speak of. Two stretches of frames are counted for it. */
  usual = 0;
  private lowFrames = 0; private lowLate = 0; private trying = false; private fullFrames = 0; private fullLate = 0; private nextTrial = 0; private trialWait = 30; private share = 0;
  /** Seconds at the lowest scale and below full, and where a trial goes back to. */
  private low = 0; private small = 0; private odd = 0; private back = 1;
  /** One bit for each of the last 32 frames, for when late ones are usual. */
  private recent = 0;

  constructor(min: number) { this.min = min; }

  /** Whether full size is being tried only to learn something: then everything has to be there at once (post/ladder.ts). */
  get asking() { return this.looking > 0 || this.trying; }

  /** Whether GPU times are coming in. */
  get timed() { return this.sinceAnswer < 90; }

  /** A frame drawn at `scale` took the GPU `ms`. */
  onGpuTime(ms: number, scale = this.scale) {
    this.sinceAnswer = 0;
    if (Math.abs(scale - this.scale) > SAME) return;
    // One answer many times the usual is a hiccup of the driver, not a load. Two in a row are believed.
    const odd = ms > FRAME_MS * 0.9 && !this.above; this.above = ms > FRAME_MS * 0.9;
    this.drowning = this.above && this.scale <= this.min + 0.01;
    if (odd && this.gpuMs >= 0) return;
    this.gpuMs = this.gpuMs < 0 ? ms : ms > this.gpuMs ? this.gpuMs * 0.4 + ms * 0.6 : this.gpuMs * 0.8 + ms * 0.2;
    if (!this.enabled) return;
    if (ms > (this.scale >= 0.999 || this.fit(this.gpuMs, this.enough()) >= 1 ? this.full() : GPU_TARGET_MS)) {
      // Real overload is dealt with at once. A little over the target may be one odd frame, so ask twice.
      if (ms < FRAME_MS * 0.9 && ++this.over < 3) return;
      this.over = 0;
      // Loads that keep coming back (a skill on a short cooldown) hold the scale down for longer each time.
      if (this.hold <= 0) this.wait = this.sinceFail < 10 + this.wait * 2 ? Math.min(this.wait * 2, 16) : 1;
      this.hold = this.wait; this.sinceFail = 0;
      if (this.scale > 0.93) this.shy = Math.min(1.8, this.shy + SHY);
      this.scale = clamp(this.fit(ms, GPU_TARGET_MS * 0.97), this.min, 1);
      this.gpuMs = Math.min(this.gpuMs, GPU_TARGET_MS);
      return;
    }
    this.over = 0;
    const want = this.fit(this.gpuMs, this.enough()) >= 1 ? 1 : Math.min(1, this.fit(this.gpuMs, GPU_TARGET_MS * 0.95));
    if (this.hold <= 0 && this.scale < 1 && (want > this.scale + 0.01 || want === 1)) this.scale = Math.min(1, this.scale + clamp((want - this.scale) * 0.1, 0.001, 0.006));
  }

  /** The most a frame at full size may take: on a fast screen a picture that misses the second refresh waits for the third. */
  private full() { return clamp(Math.floor(17 / this.refresh) * this.refresh - 1, GPU_TARGET_MS, FULL_MS); }
  private enough() { return Math.max(GPU_TARGET_MS * 0.95, this.full() - BACK - this.shy); }

  /** The scale at which a frame that took `ms` at the present scale would take `target`. */
  private fit(ms: number, target: number) {
    const whole = ms / (FIXED + (1 - FIXED) * this.scale * this.scale);
    return Math.sqrt(Math.max(0, (target / whole - FIXED) / (1 - FIXED)));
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
    if (frameMs > GONE_MS) { this.late = this.recent = 0; this.settle = SETTLE; this.probing = 0; return; }
    if (this.shy > 0) this.shy -= frameMs / 120000 * SHY;
    if (this.hold > 0) this.hold -= frameMs / 1000;
    // Once it has lived with the failed scale for a while, that failure is history.
    else if (this.failedAt < 2 && this.scale >= this.failedAt - 0.01 && this.sinceFail > this.wait * 3) this.failedAt = 2;
    this.shortest = Math.min(this.shortest, frameMs);
    if (++this.window >= 120) { this.refresh = clamp(this.shortest * 1.03, 3, this.pace); this.shortest = 1e9; this.window = 0; }
    if (!(this.timed && this.scale >= 0.999 && this.gpuMs >= 0 && this.gpuMs < this.easyMs)) this.easy = 0; else if (this.busy) this.easy += frameMs / 1000;
    if (this.timed) { this.drown(this.drowning, frameMs); this.looking = 0; this.trying = false; this.usual = 0; return; }
    if (!this.enabled) return;
    this.gpuMs = -1; this.above = this.drowning = false;

    if (this.settle > 0) { this.settle--; this.late = 0; return; }
    if (this.pace > FRAME_MS) {
      // Frames that come faster again: the battery saver is off, or it was no screen after all.
      this.short = frameMs < this.pace * 0.8 ? this.short + 1 : Math.max(0, this.short - 3);
      if (this.short >= this.forget) { this.pace = FRAME_MS; this.short = 0; this.forget = Math.min(this.forget * 2, 7200); }
    }
    const late = frameMs > (this.pace > FRAME_MS ? this.pace * PACE_SLACK : LATE_MS) && cpu < FRAME_MS * 0.7 ? 1 : 0;
    this.beat *= 1 - Math.min(0.5, frameMs / 8000);
    if (this.look(frameMs, late)) return;
    if (this.trial(frameMs, late)) return;
    this.late = ((this.late << 1) | late) & 0xfff;
    if (late) {
      this.calm = 0;
      if (this.probing > 0) {
        // The step up was one too many: back to where it was fine.
        this.probing = 0; this.fail(this.scale); this.set(this.from);
        return;
      }
      // Nothing left to give. `look` finds out whether that is the scale's doing.
      if (this.scale <= this.min + 1e-6) return;
      // One late frame can be anybody's fault. Two of the last twelve, or one of 50 ms, is a load.
      if ((this.late & (this.late - 1)) === 0 && frameMs < 45) {
        // But work a hair longer than a frame misses one every few seconds, for ever. A small step ends that.
        if (++this.beat < 2.3) return;
        this.beat = 0; this.fail(this.scale); this.set(this.scale - STEP_UP);
        return;
      }
      this.beat = 0;
      this.fail(this.scale);
      // The work took longer than the refreshes before the one it missed.
      const least = Math.max(FRAME_MS * 1.08, frameMs - this.refresh);
      this.set(this.fit(least, GUESS_MS));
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

  /** Notes whether the lowest scale is still not enough. Forgotten at half the speed it is learned. */
  private drown(yes: boolean, frameMs: number) { this.drowned = Math.max(0, this.drowned + (yes ? frameMs : -frameMs / 2) / 1000); }

  /** Late at the lowest scale: is the scale to blame at all? True while the look at full size goes on. */
  private look(frameMs: number, late: number): boolean {
    this.nextLook -= frameMs / 1000;
    if (this.looking === 0) {
      if (this.scale > this.min + 0.01) { this.looked = this.lookSum = this.lookLate = 0; this.drown(false, frameMs); return false; }
      this.looked++; this.lookSum += frameMs; this.lookLate += late;
      if (this.looked < LOOK) return false;
      // On average, because a load just over a frame is late only every second or third time.
      this.lowest = this.lookSum / this.looked;
      const over = this.lookLate > LOOK / 8 && this.lowest > Math.max(LATE_MS, this.pace > FRAME_MS ? this.pace * PACE_SLACK : 0);
      this.drown(over && this.lowest > this.idle * PACE_SLACK, this.lookSum);
      this.looked = this.lookSum = this.lookLate = 0;
      if (!over || this.nextLook > 0 || this.min >= 0.99) return false;
      this.looking = 1; this.longest = this.probing = 0; this.set(1);
      return true;
    }
    this.lookSum += frameMs; this.looked++; this.longest = Math.max(this.longest, frameMs);
    const mean = this.lookSum / this.looked;
    // A few frames are rounded to whole refreshes, so only a plain answer is taken early.
    if (mean > this.lowest * (this.looked < 3 ? 99 : this.looked < 8 ? 1.7 : this.looked < FULL ? 1.35 : 1.15)) {
      // It takes longer at full size, so the scale does help, and there is none left to give. Look again later, and less and less often.
      this.nextLook = this.lookWait; this.lookWait = Math.min(this.lookWait * 2, 240);
      this.looking = this.looked = this.lookSum = 0; this.set(this.min);
    } else if (this.looked >= FULL) {
      this.pace = clamp(this.longest, FRAME_MS, mean * 1.5); this.drowned = 0; this.failedAt = 2; this.hold = 0; this.wait = 0; this.short = 0;
      this.looking = this.looked = this.lookSum = 0;
    }
    return true;
  }

  /**
   * A few late frames that go on at the lowest scale (many are `look`'s to settle): are there fewer of them there than at full size?
   * True while full size is being tried, and while a late frame there is nothing out of the usual.
   */
  private trial(frameMs: number, late: number): boolean {
    this.nextTrial -= frameMs / 1000;
    if (this.trying) {
      this.fullFrames++; this.fullLate += late;
      const like = this.share * this.fullFrames;
      if (this.fullLate > 2 + like + 2 * Math.sqrt(like) || (this.fullLate > 1 && this.fullFrames < 12)) return this.lose();
      if (this.fullFrames < TRIAL) return true;
      if (this.fullLate > this.lowLate + Math.max(2, 1.5 * Math.sqrt(this.lowLate))) return this.lose();
      this.trying = false; this.usual = Math.max(this.share, (this.fullLate + 1) / TRIAL); this.trialWait = 30; this.low = this.small = this.odd = 0;
      this.failedAt = 2; this.hold = this.wait = this.beat = 0; this.fullFrames = this.fullLate = this.recent = 0;
      return true;
    }
    if (this.usual > 0) {
      if (this.scale < 0.98) { this.usual = 0; return false; }
      this.recent = ((this.recent << 1) | late) >>> 0;
      let n = 0; for (let b = this.recent; b !== 0; b = (b & (b - 1)) >>> 0) n++;
      this.fullFrames++; this.fullLate += late;
      let more = late === 1 && n > Math.min(16, 4 + 96 * this.usual);
      if (this.fullFrames >= TRIAL) {
        const now = this.fullLate / TRIAL;
        more ||= now > this.usual * 2 + 0.03;
        this.usual = this.usual * 0.7 + now * 0.3; if (this.usual < 0.002) this.usual = 0;
        this.fullFrames = this.fullLate = 0;
      }
      if (!more) return true;
      // Clearly more than there used to be: a load after all. The usual rules take it from the next late frame.
      this.usual = 0; this.lowFrames = this.lowLate = 0; this.late = 1;
      return false;
    }
    const lowest = this.scale <= this.min + 0.01;
    this.small = this.scale < 0.98 ? this.small + frameMs / 1000 : 0; this.low = lowest ? this.low + frameMs / 1000 : 0;
    this.odd = this.small === 0 ? 0 : late === 1 && this.probing === 0 ? this.odd + 1 : this.odd;
    const long = (this.small > SMALL && this.odd >= ODD) || this.low > LOW;
    if ((!lowest && !long) || this.min >= 0.99) { this.lowFrames = this.lowLate = 0; return false; }
    this.lowFrames++; this.lowLate += late;
    if (this.lowFrames < TRIAL) return false;
    if ((this.lowLate < ASK && !long) || this.lowLate > TRIAL * 0.3 || this.nextTrial > 0) { this.lowFrames = this.lowLate = 0; return false; }
    this.back = this.scale;
    this.share = this.lowLate / this.lowFrames; this.fullFrames = this.fullLate = 0; this.trying = true; this.probing = 0; this.set(1);
    return true;
  }
  private lose() { this.trying = false; this.nextTrial = this.trialWait; this.trialWait = Math.min(this.trialWait * 2, 480); this.lowFrames = this.lowLate = 0; this.low = this.small = this.odd = 0; this.set(this.back); return true; }

  private set(scale: number) { this.scale = clamp(scale, this.min, 1); this.late = 0; this.settle = SETTLE; this.calm = 0; }
}
