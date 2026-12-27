/**
 * What is given up while the card is behind, and in which order. drs.ts says how much room there is, as one number: the side of a picture that the card could draw in time if nothing but its
 * size could shrink. This turns that number into a size and a list of things done with less or not at all, so that what nobody would miss goes before the picture gets coarse.
 *
 * To join: `pipeline.ladder.add('reflect', 2, (level) => { steps.value = level ? 6 : 11; mirror.skip = level > 1; }, (k) => { strength.value = k; })` while the pipeline is built. The name
 * has to stand in `LADDER`. Level 0 is all of it, each further one less, the last of a thing that fades is without it. A level is a uniform or a pass that is left out: nothing may be compiled,
 * allocated or resized by it. Warnings, the hero, pick-ups, numbers, wicks and the interface are not on the ladder, ever.
 */
export type Rung = readonly [name: string, level: number, /** Share of all that shrinks with the picture that it spares, about: docs/PERFORMANCE.md, "what each pass costs". */ share: number] | readonly [size: number];

/** From what goes first to what goes last. One number alone: how small the picture may get before the next one goes. */
export const LADDER: readonly Rung[] = [
  ['streaks', 1, 0.01], ['haze', 1, 0.01], ['air', 1, 0.01],
  [0.86],
  ['reflect', 1, 0.02], ['contact', 1, 0.02], ['shadows', 1, 0.02], ['eye', 1, 0.005],
  [0.76],
  ['occlusion', 1, 0.015], ['lights', 1, 0.03], ['streaks', 2, 0.02], ['haze', 2, 0.01],
  [0.68],
  ['reflect', 2, 0.02], ['contact', 2, 0.02], ['air', 2, 0.01], ['lights', 2, 0.04],
  [0.5],
];

interface Thing { levels: number; set(level: number): void; fade: ((k: number) => void) | null; /** What it has, and what it shall have. */ level: number; wants: number; k: number }
/** A step of the ladder as it is on this machine: of `thing` (none: the size) down to `to`; `left` is what is left of the work at a given size once it is taken. */
interface Step { thing: Thing | null; to: number; left: number }

/** Seconds there must have been room for more before one thing comes back; twice as many each time it was too soon, and how many seconds make it too soon. */
const PATIENCE = 1.5, MOST = 24, SOON = 15;
/** And how much more room than it needs. */
const MARGIN = 0.012;
/** Seconds in which a thing that fades is gone. */
const FADE = 0.35;

export class Ladder {
  private readonly things = new Map<string, Thing>();
  private steps: Step[] = [];
  /** The picture's side, 0..1 of its full one, and how many steps are taken. */ size = 1; rung = 0;
  /** Pictures drawn with so many steps taken, for the speed test. */ private tally = new Uint32Array(1);
  private wait = 0; private patience = PATIENCE; private sinceBack = SOON; private held = -1;

  /** `levels`: how many times it can get less. `fade`: how much of it is seen, 1 to 0, before the last of them is set, and back again after. */
  add(name: string, levels: number, set: (level: number) => void, fade: ((k: number) => void) | null = null) {
    if (!LADDER.some((r) => r[0] === name)) throw new Error(`${name} is not on the ladder (engine/post/ladder.ts)`);
    this.things.set(name, { levels, set, fade, level: 0, wants: 0, k: 1 });
  }
  /** Once everything has joined. `smallest`: the least size this tier may have. Returns the least room that makes any difference. */
  close(smallest: number): number {
    let left = 1, size = 1; this.steps = [];
    for (const r of LADDER) {
      if (r.length === 1) { const to = Math.max(smallest, r[0]); if (to < size) this.steps.push({ thing: null, to: (size = to), left }); continue; }
      const thing = this.things.get(r[0]); if (thing && r[1] <= thing.levels) this.steps.push({ thing, to: r[1], left: (left -= r[2]) });
    }
    if (size > smallest) this.steps.push({ thing: null, to: (size = smallest), left });
    this.tally = new Uint32Array(this.steps.length + 1);
    return Math.sqrt(size * size * left);
  }
  /** For a picture: this size and so many steps, whatever the card says. A negative one lets go. */
  hold(size: number, rung: number) { this.held = rung; this.size = size; if (rung >= 0) this.take(rung, true); }

  /** Steps that have to be taken for this much room. */
  private down(room: number): number {
    const work = room * room + 1e-3; let size = 1, left = 1, n = 0;
    for (; n < this.steps.length && work < size * size * left; n++) { const s = this.steps[n]!; left = s.left; if (s.thing === null) { if (work > s.to * s.to * left) return n; size = s.to; } }
    return n;
  }
  /** Once a frame. `now`: the card is being asked how it does with all there is, so nothing waits. */
  frame(room: number, seconds: number, now = false) {
    if (this.held < 0) {
      const need = this.down(room); this.sinceBack += seconds;
      if (need > this.rung) { if (this.sinceBack < SOON) this.patience = Math.min(MOST, this.patience * 2); this.sinceBack = SOON; this.wait = this.patience; this.take(need, now); }
      else if (need < this.rung) {
        if (now) this.take(need, true);
        // The size follows at once, below. Things come back one by one.
        else if (room < 1 && this.down(room - MARGIN) >= this.rung) this.wait = this.patience;
        else if ((this.wait -= seconds) <= 0) { let n = this.rung - 1; while (n > need && this.steps[n]!.thing === null) n--; this.take(n, false); this.wait = this.patience; this.sinceBack = 0; }
      } else if (this.sinceBack > 60) this.patience = PATIENCE;
      const left = this.rung > 0 ? this.steps[this.rung - 1]!.left : 1, last = this.steps[this.steps.length - 1];
      this.size = Math.max(last && last.thing === null ? last.to : 1, Math.min(1, Math.sqrt((room * room) / left))); // shader-ok: no shader
    }
    this.tally[this.rung] = this.tally[this.rung]! + 1;
    for (let i = 0; i < this.steps.length; i++) { const t = this.steps[i]!.thing; if (t !== null) this.towards(t, seconds); }
  }
  clear() { this.tally.fill(0); }
  /** What had to go, and for how much of the time: a line for the speed test. */
  text(): string {
    const all = this.tally.reduce((a, b) => a + b, 0), out: string[] = []; let gone = 0;
    for (let i = this.steps.length; i > 0; i--) { gone += this.tally[i]!; const s = this.steps[i - 1]!; if (gone > 0) out.unshift(`${s.thing ? `${[...this.things].find((t) => t[1] === s.thing)![0]} ${s.to < s.thing.levels ? 'less' : 'least'}` : `size to ${(s.to * 100).toFixed(0)}%`} ${((gone / all) * 100).toFixed(0)}%`); } // shader-ok: no shader, and somebody was counted
    return `given up          ${out.length ? `${out.join(', ')} of the time` : 'nothing'}`;
  }
  private take(n: number, now: boolean) {
    this.rung = Math.min(n, this.steps.length);
    for (let i = 0; i < this.steps.length; i++) { const t = this.steps[i]!.thing; if (t !== null) t.wants = 0; }
    for (let i = 0; i < this.rung; i++) { const s = this.steps[i]!; if (s.thing !== null) s.thing.wants = s.to; }
    if (now) for (let i = 0; i < this.steps.length; i++) { const t = this.steps[i]!.thing; if (t !== null) this.towards(t, 1e9); }
  }
  /** Its level where it is to be; what would be seen going goes over a third of a second, and comes the same way. */
  private towards(t: Thing, seconds: number) {
    const gone = t.wants === t.levels && t.fade !== null;
    if (!gone && t.level !== t.wants) { t.level = t.wants; t.set(t.level); }
    if (t.fade === null || t.k === (gone ? 0 : 1)) return;
    t.k = gone ? Math.max(0, t.k - seconds / FADE) : Math.min(1, t.k + seconds / FADE); t.fade(t.k);
    if (gone && t.k === 0) { t.level = t.levels; t.set(t.level); }
  }
}
