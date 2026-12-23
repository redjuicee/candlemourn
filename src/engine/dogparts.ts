import type { BufferGeometry } from 'three/webgpu';
import { DOG } from '../game/data/farthing.ts';
import type { Game } from '../game/game.ts';
import { farthing } from '../game/systems/farthing.ts';
import type { Rig } from './rig.ts';

/**
 * The ferryman's dog has more on him than anybody shows at one time: the wax he was found in, Bess's scarf, and his bowl, which stands apart
 * and is a body of its own. All of it is one mesh and one draw. Whatever is not wanted is folded into a point here, bone by bone.
 */
const DRY = [2.1, 1.75, 1.5] as const;
const WAX = ['waxH', 'waxC', 'waxP'], SCARF = ['scarf', 'scarfT'], BOWL = 'bowl';
/** Each scarf: its wool, then its stripes. Dark and full, because the lantern bleaches. */
const WOOL: readonly (readonly [number, number, number, number, number, number])[] = [[0.03, 0.085, 0.24, 0.42, 0.40, 0.34], [0.46, 0.24, 0.018, 0.13, 0.06, 0.018], [0.05, 0.13, 0.035, 0.50, 0.44, 0.30]];

export class DogParts {
  private readonly wax: number[]; private readonly scarf: number[]; private readonly bowl: number; private readonly bowlX: number; private readonly bones: number;
  /** Corners of the scarf, how light each is, and whether it is a stripe; which scarf they are dyed for. */
  private readonly at: number[] = []; private readonly light: number[] = []; private readonly stripe: boolean[] = []; private dyed = 0;
  private readonly geometry: BufferGeometry;
  constructor(rig: Rig, dry: boolean) {
    const of = (n: string) => rig.socket.get(n)?.bone ?? -1, c = rig.geometry.getAttribute('color'), skin = rig.geometry.getAttribute('skin');
    this.wax = WAX.map(of); this.scarf = SCARF.map(of); this.bowl = of(BOWL); this.bowlX = rig.socket.get(BOWL)?.x ?? 0; this.bones = rig.bones; this.geometry = rig.geometry;
    // He has been dry for a while: his own brown, which the river had made black.
    const other = [...this.wax, ...this.scarf, this.bowl];
    if (dry) for (let i = 0; i < c.count; i++) if (!other.includes(skin.getX(i))) c.setXYZ(i, Math.min(1, c.getX(i) * DRY[0]), Math.min(1, c.getY(i) * DRY[1]), Math.min(1, c.getZ(i) * DRY[2]));
    for (let i = 0; i < c.count; i++) if (this.scarf.includes(skin.getX(i))) { const r = c.getX(i); this.at.push(i); this.light.push(Math.min(1.6, r / 0.8)); this.stripe.push(c.getZ(i) < r * 0.5); }
  }
  /** The scarf he has on in its own colours. Nothing to do on almost every frame. */
  dye(g: Game) {
    const which = g.home.register.counts[DOG.scarf] ?? 0;
    if (which === this.dyed || which < 1 || which > 3) return;
    this.dyed = which;
    const c = this.geometry.getAttribute('color'), w = WOOL[which - 1]!;
    for (let k = 0; k < this.at.length; k++) { const o = this.stripe[k] ? 3 : 0, l = this.light[k]!; c.setXYZ(this.at[k]!, w[o]! * l, w[o + 1]! * l, w[o + 2]! * l); }
    c.needsUpdate = true;
  }
  /** After the pose of body `e` is written at `o` (its first bone): what he has on, and nothing else. */
  fold(g: Game, e: number, data: Float32Array, o: number) {
    const ref = g.world.ref(e);
    if (ref === farthing.bowl) {
      for (let b = 0; b < this.bones; b++) if (b !== this.bowl) none(data, o + b * 12);
      const b = o + this.bowl * 12; none(data, b); data[b] = data[b + 5] = data[b + 10] = 1; data[b + 3] = -this.bowlX;
      return;
    }
    if (this.bowl >= 0) none(data, o + this.bowl * 12);
    const his = ref === farthing.ref;
    if (his) for (let i = 0; i < this.wax.length; i++) none(data, o + this.wax[i]! * 12);
    if (!his || !((g.home.register.counts[DOG.scarf] ?? 0) > 0)) for (let i = 0; i < this.scarf.length; i++) none(data, o + this.scarf[i]! * 12);
  }
}
function none(d: Float32Array, o: number) { for (let i = 0; i < 12; i++) d[o + i] = 0; }
