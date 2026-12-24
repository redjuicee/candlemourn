/**
 * What each of the dead looks like, out of one model and one set of textures: which of its parts are on (`_PART`, docs/LOOK.md), what
 * colour its wax and its cloth have gone, how it is built, how it carries itself. Chosen once, when somebody is first drawn, so that it is
 * unlike whoever of its kind stands near. For the eye only. No three.js in here: test/engine/looks.test.ts asks it.
 */
import { MAX_ENTITIES } from '../core/ecs.ts';
import { Model, Transform } from '../game/components.ts';
import { ModelId } from '../game/ids.ts';
import { LOOKS_WEIR } from './looks_weir.ts';
import { SCHOOL_HABITS, SCHOOL_LOOKS } from './looks_school.ts';
import { FIELD_HABITS, FIELD_LOOKS } from './looks_field.ts';
import { HABITS_SNOW, LOOKS_SNOW } from './looks_snow.ts';

type Three = readonly [number, number, number];
/** Wax and the rest times these. `grime` over 0: mud and old blood from the feet up; under 0: burnt from the head down. */
export interface Coat { readonly wax: Three; readonly cloth: Three; readonly grime: number }
export interface Looks { readonly parts: readonly number[]; readonly coats: readonly Coat[] }
/** Bit 0 is the body itself: always there. */
const on = (...parts: number[]) => parts.reduce((m, p) => m | (1 << p), 1);
const coat = (wax: Three, cloth: Three, grime: number): Coat => ({ wax, cloth, grime });

/** Numbers of the parts, as the art scripts write them (`PART` in tools/art/hi/<id>.py). */
const A = { skirt: 1, rope: 2, pan: 3, hood: 4, candles: 5, hat: 6, wrap: 7 }, B = { pailL: 1, pailR: 2, endL: 3, endR: 4, brokenL: 5, brokenR: 6, apron: 7, hood: 8, rack: 9, sheaf: 10, chainL: 11, chainR: 12 };
const C = { cape: 1, apron: 2, dips: 3, tools: 4, frame: 5, candles: 6 }, T = { coil: 1, hang: 2 }, W = { crestF: 1, crestB: 2 };

/** By ModelId. Nobody but the Mourner is red: the darkest cloth is dried blood and no more. */
export const LOOKS: Partial<Record<number, Looks>> = {
  ...LOOKS_WEIR,
  ...SCHOOL_LOOKS,
  ...FIELD_LOOKS,
  ...LOOKS_SNOW,
  [ModelId.TallowedA]: {
    parts: [on(A.skirt, A.rope, A.pan), on(A.skirt, A.rope, A.hood), on(A.wrap, A.rope, A.candles), on(A.skirt, A.hat), on(A.wrap, A.hood, A.pan), on(A.skirt, A.candles), on(A.wrap, A.rope, A.hat)],
    coats: [coat([1.12, 1.12, 1.12], [1, 1, 1], 0.15), coat([1.10, 0.88, 0.50], [2.7, 1.5, 0.62], 0.35), coat([0.92, 1.08, 1.28], [0.42, 0.50, 0.58], 0.0), coat([0.80, 0.64, 0.50], [0.34, 0.31, 0.30], -0.75), coat([1.10, 1.08, 0.94], [2.9, 2.5, 1.75], 0.75), coat([1.12, 1.00, 0.76], [1.05, 0.62, 0.52], 0.5)],
  },
  [ModelId.TallowedB]: {
    parts: [on(B.pailL, B.pailR, B.endL, B.endR, B.apron), on(B.pailL, B.endL, B.brokenR, B.apron, B.hood), on(B.endL, B.endR, B.rack, B.chainL, B.chainR), on(B.pailR, B.endR, B.brokenL, B.sheaf), on(B.brokenL, B.brokenR, B.rack, B.apron, B.hood), on(B.pailL, B.pailR, B.endL, B.endR, B.hood, B.sheaf), on(B.endL, B.brokenR, B.chainL, B.sheaf, B.apron)],
    coats: [coat([1.15, 1.2, 1.3], [1, 1, 1], 0.2), coat([1.2, 1.6, 2.5], [0.55, 0.78, 1.15], 0.1), coat([0.8, 0.7, 0.7], [0.42, 0.40, 0.42], -0.7), coat([1.25, 1.1, 0.9], [1.9, 1.9, 1.6], 0.65), coat([0.86, 0.80, 0.95], [0.62, 0.36, 0.32], 0.45)],
  },
  [ModelId.Chandler]: {
    parts: [on(C.cape, C.apron, C.dips, C.tools), on(C.cape, C.apron, C.tools, C.frame), on(C.cape, C.dips, C.candles), on(C.apron, C.tools, C.candles), on(C.cape, C.dips, C.frame), on(C.cape, C.apron, C.candles)],
    coats: [coat([1, 1, 1], [1, 1, 1], 0.1), coat([0.98, 0.78, 0.46], [2.3, 1.65, 1.0], 0.2), coat([0.76, 0.86, 1.0], [1.0, 1.35, 1.7], 0), coat([0.62, 0.50, 0.42], [0.7, 0.6, 0.55], -0.6)],
  },
  [ModelId.Wickhound]: {
    parts: [on(W.crestF, W.crestB), on(W.crestF), on(W.crestB), on()],
    coats: [coat([1, 1, 1], [1, 1, 1], 0), coat([0.92, 0.74, 0.46], [1.7, 1.25, 0.9], 0.2), coat([0.80, 0.92, 1.08], [1.25, 1.4, 1.6], 0)],
  },
  [ModelId.Tollman]: {
    parts: [on(T.coil, T.hang), on(T.coil), on(T.hang), on()],
    coats: [coat([1, 1, 1], [1, 1, 1], 0.1), coat([0.9, 0.74, 0.46], [1.35, 1.02, 0.72], 0.4), coat([0.74, 0.84, 1.0], [0.8, 0.98, 1.2], 0), coat([0.62, 0.5, 0.42], [0.5, 0.46, 0.46], -0.6)],
  },
};
/** Everything on: whoever has no look of their own, the hero among them. */
export const ALL_PARTS = 0xffffff;

/** How somebody carries himself (engine/gait.ts). */
export const Habit = { Plain: 0, Drags: 1, Reaches: 2, Hangs: 3, Sways: 4 } as const;
/** By ModelId: what they may do. Whoever has his arms along a yoke can't reach. */
export const HABITS: Partial<Record<number, readonly number[]>> = {
  ...SCHOOL_HABITS,
  ...FIELD_HABITS,
  ...HABITS_SNOW,
  [ModelId.TallowedA]: [Habit.Plain, Habit.Drags, Habit.Reaches, Habit.Hangs, Habit.Sways], [ModelId.TallowedB]: [Habit.Plain, Habit.Drags, Habit.Hangs, Habit.Sways],
  [ModelId.Drowned]: [Habit.Plain, Habit.Drags, Habit.Hangs, Habit.Sways], [ModelId.Eelwife]: [Habit.Plain, Habit.Hangs, Habit.Sways], [ModelId.Lockman]: [Habit.Plain, Habit.Sways], [ModelId.Wickhound]: [Habit.Plain], [ModelId.Chandler]: [Habit.Plain, Habit.Hangs, Habit.Sways], [ModelId.Tollman]: [Habit.Plain, Habit.Sways],
};
/** How far builds differ, to either side of what was modelled: how broad above the hips, how large the head, how tall. */
export const BUILD = { wide: 0.10, head: 0.09, tall: 0.055 } as const;
/** Bodies further apart than this (metres) may look the same. */
const NEAR = 7, MOST = 16;

export class Wardrobe {
  readonly look = new Uint8Array(MAX_ENTITIES); readonly coat = new Uint8Array(MAX_ENTITIES); readonly habit = new Uint8Array(MAX_ENTITIES);
  /** Shares of what was modelled: broad, head, tall. And a number of its own, 0..1, that nothing else follows. */
  readonly wide = new Float32Array(MAX_ENTITIES).fill(1); readonly head = new Float32Array(MAX_ENTITIES).fill(1); readonly tall = new Float32Array(MAX_ENTITIES).fill(1); readonly own = new Float32Array(MAX_ENTITIES);
  /** Whom each of the above was chosen for: a place is used again. */
  private readonly who = new Int32Array(MAX_ENTITIES).fill(-1);
  private readonly crowded = new Float32Array(MOST * 3);

  /** True if `e` (whose handle is `ref`) had to be dressed. `ids` and `count`: everybody, to look round. */
  dress(e: number, ref: number, ids: Int32Array, count: number): boolean {
    if (this.who[e] === ref) return false;
    this.who[e] = ref;
    const id = Model.id[e]!, l = LOOKS[id], h = HABITS[id], { crowded, own } = this;
    // Handles and seeds follow one another: mixed, so that those who came in one after the other share nothing.
    let q = Math.imul(ref ^ 0x5bd1e995, 0x2545f491) ^ ((Model.seed[e]! * 65521) | 0); q ^= q >>> 15; q = Math.imul(q, 0x2c1b3c6d); q ^= q >>> 13;
    own[e] = (q & 0xffff) / 65536;
    const b = (q >>> 16) & 255, c = (q >>> 24) & 255, d = (q >>> 8) & 255;
    this.wide[e] = 1 + BUILD.wide * (b / 127.5 - 1); this.head[e] = 1 + BUILD.head * (c / 127.5 - 1); this.tall[e] = 1 + BUILD.tall * (d / 127.5 - 1);
    this.look[e] = this.coat[e] = this.habit[e] = 0;
    if (!l && !h) return true;
    crowded.fill(0);
    for (let i = 0; i < count; i++) {
      const o = ids[i]!;
      if (o === e || Model.id[o] !== id || this.who[o]! < 0) continue;
      const x = Transform.x[o]! - Transform.x[e]!, z = Transform.z[o]! - Transform.z[e]!, far = x * x + z * z;
      if (far > NEAR * NEAR) continue;
      const w = 1 / (0.6 + far);
      crowded[this.look[o]!] = crowded[this.look[o]!]! + w; crowded[MOST + this.coat[o]!] = crowded[MOST + this.coat[o]!]! + w; crowded[MOST * 2 + this.habit[o]!] = crowded[MOST * 2 + this.habit[o]!]! + w;
    }
    if (l) { this.look[e] = this.least(0, l.parts.length, q >>> 3); this.coat[e] = this.least(MOST, l.coats.length, q >>> 7); }
    if (h) this.habit[e] = h[this.least(MOST * 2, h.length, q >>> 11)]!;
    return true;
  }
  /** Of `many` numbers the one that is seen least round here; the first one tried is by chance. */
  private least(from: number, many: number, start: number): number {
    let best = 0, low = Infinity;
    for (let i = 0; i < many; i++) { const k = (i + (start >>> 0)) % many, v = this.crowded[from + k]!; if (v < low - 1e-6) { low = v; best = k; } }
    return best;
  }
}
