import { DOG } from '../game/data/farthing.ts';
import type { Game } from '../game/game.ts';
import { farthing } from '../game/systems/farthing.ts';
import type { Rig } from './rig.ts';

/**
 * The ferryman's dog has more on him than anybody shows at one time: the wax he was found in, Bess's scarf, and his bowl, which stands apart
 * and is a body of its own. All of it is one mesh and one draw (tools/art/hi/ferry_dog.py). Whatever is not wanted is folded into a point here, bone by bone.
 */
const WAX = ['waxH', 'waxC', 'waxP'], SCARF = ['scarf', 'scarfT'], BOWL = 'bowl';
/** Metres to his left at which the bowl is modelled (BOWL in tools/art/lib/school_people.py). */
const APART = 1.6;
/** Each scarf's wool. Dark and full, because the lantern bleaches. */
const WOOL: readonly (readonly [number, number, number])[] = [[0.036, 0.072, 0.165], [0.36, 0.185, 0.022], [0.048, 0.092, 0.034]];

/** What his coat is times: wet through, as he was found and when he has been in the river; dry it is as it was painted. */
const WET = [0.70, 0.62, 0.54] as const;
/** And at home, dried by the fire and brushed: his fur was painted for the dark, and on Bess's rug it was a black hole. */
const BRUSHED = [2.1, 1.6, 1.15] as const;
/** The scarf's wool is painted this bright, in white (tools/art/hi/ferry_dog.py). `_PART` 1 has pale stripes, 2 dark ones: which of them goes with which wool. */
const WHITE = 0.62, STRIPES = [1, 2, 1] as const;
/** How much brighter than the lantern's own measure the wool is: the picture brings its folds and shadows with it. */
const FULL = 1.1;

export class DogParts {
  private readonly wax: number[]; private readonly scarf: number[]; private readonly bowl: number; private readonly bones: number; private wet = 0;
  constructor(rig: Rig) {
    const of = (n: string) => rig.socket.get(n)?.bone ?? -1;
    this.wax = WAX.map(of); this.scarf = SCARF.map(of); this.bowl = of(BOWL); this.bones = rig.bones;
  }
  /**
   * After the pose of body `e` is written at `o` (its first bone): what he has on, and nothing else. `c` is where its coat lies in the same row
   * (`wears` in characters.ts): wax, which here is the scarf's wool, then a bit for each part, then his fur.
   */
  fold(g: Game, e: number, data: Float32Array, o: number, c: number) {
    const ref = g.world.ref(e);
    if (ref === farthing.bowl) {
      for (let b = 0; b < this.bones; b++) if (b !== this.bowl) none(data, o + b * 12);
      data[o + this.bowl * 12 + 3]! -= APART;
      return;
    }
    if (this.bowl >= 0) none(data, o + this.bowl * 12);
    const his = ref === farthing.ref, which = his ? g.home.register.counts[DOG.scarf] ?? 0 : 0;
    if (!his) for (let k = 0; k < 3; k++) data[c + k] = 0.8;
    this.wet = his ? Math.min(1, Math.max(0, farthing.wet)) : 1;
    for (let k = 0; k < 3; k++) data[c + 4 + k] = (1 + (WET[k]! - 1) * this.wet) * (g.home.inside ? BRUSHED[k]! : 1);
    if (his) for (let i = 0; i < this.wax.length; i++) none(data, o + this.wax[i]! * 12);
    if (which < 1 || which > 3) { for (let i = 0; i < this.scarf.length; i++) none(data, o + this.scarf[i]! * 12); return; }
    const w = WOOL[which - 1]!;
    for (let k = 0; k < 3; k++) data[c + k] = w[k]! / WHITE * FULL;
    data[c + 3] = 1 | (1 << STRIPES[which - 1]!);
  }
}
function none(d: Float32Array, o: number) { for (let i = 0; i < 12; i++) d[o + i] = 0; }
