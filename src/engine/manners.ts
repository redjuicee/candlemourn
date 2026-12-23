/**
 * What she does with herself when nobody wants anything of her, in each place something else, and how she holds herself when she is nearly
 * out. Written over whatever she is doing, like petting the dog: no clip was made for it. For the eye only, and gone at the first step.
 */
import { STEP, type Game } from '../game/game.ts';
import { AreaId, Clip } from '../game/ids.ts';
import { Anim, Health, Transform } from '../game/components.ts';
import { farthing } from '../game/systems/farthing.ts';
import { GLADLY, type Bodies } from './bodies.ts';
import type { Petting } from './petting.ts';

export const Manner = { LooksRound: 0, ShakesSleeve: 1, LooksUp: 2, LooksBehind: 3, WarmsHand: 4 } as const;
/** By AreaId. */
export const MANNER_OF: readonly number[] = [Manner.LooksRound, Manner.ShakesSleeve, Manner.LooksUp, Manner.LooksBehind, Manner.WarmsHand];
/** By Manner: how long it takes, in seconds. */
export const MANNER_LASTS: readonly number[] = [4.2, 4.6, 5.4, 2.8, 5];
/** Seconds of standing before the first, and from one to the next. */
export const IDLE = { first: 4.5, again: 11 } as const;
/** Below this share of her health she stoops, all of it at half of that. */
export const STOOP = { under: 0.3, back: 0.2, head: 0.14, breath: 0.035 } as const;

const STOOD = 0, K = 1, LOW = 2, AT = 3, TIME = 4;
const soft = (k: number) => { const c = k < 0 ? 0 : k > 1 ? 1 : k; return c * c * (3 - 2 * c); };

export class Manners {
  what = 0;
  private readonly bodies: Bodies;
  constructor(bodies: Bodies) { this.bodies = bodies; }
  private readonly t = new Float64Array(5);
  /** 0..1: how far she is in it. */
  get deep(): number { return this.t[K]!; }

  frame(g: Game, dt: number) {
    const t = this.t, p = g.player;
    if (p < 0) return;
    t[TIME] = g.time;
    const moved = Math.abs(Transform.x[p]! - Transform.px[p]!) + Math.abs(Transform.z[p]! - Transform.pz[p]!) > 0.2 * STEP;
    const free = !moved && Anim.clip[p] === Clip.idle && !g.ps.dead && !g.home.inside && g.home.passing <= 0 && g.level.bossPhase === 0 && farthing.lean <= 0 && g.time - Health.hurtAt[p]! > 2;
    t[STOOD] = free ? t[STOOD]! + dt : 0;
    this.what = MANNER_OF[g.dungeon.area ?? AreaId.Abbey] ?? Manner.LooksRound;
    // Every so often, for as long as it takes. Whoever walks off is out of it within a step or two.
    const lasts = MANNER_LASTS[this.what]!, since = t[STOOD]! - IDLE.first, at = since < 0 ? -1 : since % (lasts + IDLE.again);
    if (free) t[AT] = at;
    const want = free && at >= 0 && at < lasts ? soft(at / 0.7) * soft((lasts - at) / 0.8) : 0;
    t[K] = want > t[K]! ? want : Math.max(want, t[K]! - dt * 7);
    const hp = Health.hp[p]! / Math.max(1, Health.max[p]!), low = g.ps.dead || g.home.inside ? 0 : soft((STOOP.under - hp) / (STOOP.under * 0.5));
    t[LOW] = t[LOW]! + (low - t[LOW]!) * Math.min(1, dt * 4);
  }

  /** Over her pose, which stands in `d` from `o`. */
  write(her: Petting, d: Float32Array, o: number) {
    const t = this.t, k = t[K]!, low = t[LOW]!, at = t[AT]!, now = t[TIME]!;
    if (low > 0.01) {
      const breath = Math.sin(now * 5) * STOOP.breath * low;
      her.stoop(d, o, STOOP.back * low + breath); her.look(d, o, STOOP.head * low - breath * 0.5, 0);
    }
    const glad = this.bodies.glad();
    if (glad > 0) { her.stoop(d, o, -GLADLY.back * glad); her.look(d, o, -GLADLY.head * glad, 0); }
    if (k <= 0.001) return;
    switch (this.what) {
      case Manner.LooksRound: her.look(d, o, 0.05 * k, 0.75 * k * Math.sin(at * 2.1)); break;
      case Manner.LooksBehind: her.look(d, o, 0.1 * k, 1.15 * k); break;
      // Right back, and slowly along: there is a great deal of sky in the Field.
      case Manner.LooksUp: her.stoop(d, o, -0.1 * k); her.look(d, o, -0.55 * k, 0.4 * k * Math.sin(at * 0.9)); break;
      case Manner.ShakesSleeve: {
        // Held away from her, and shaken: three short flicks, a look at it, and three more.
        const beat = at % 1.5, flick = beat < 0.75 ? Math.sin(beat / 0.25 * Math.PI) * (1 - beat / 0.75) : 0;
        her.stoop(d, o, 0.06 * k); her.look(d, o, 0.28 * k, 0.45 * k);
        her.atShoulder(d, o); her.to[0] = her.to[0]! + 0.16; her.to[1] = her.to[1]! - 0.24 + flick * 0.09; her.to[2] = her.to[2]! + 0.36 + flick * 0.03;
        her.reach(d, o, k);
        break;
      }
      default: {
        her.stoop(d, o, 0.08 * k); her.look(d, o, 0.3 * k, 0);
        // Up to the mouth, blown on, and rubbed against her coat between breaths.
        her.atMouth(d, o); her.to[0] = her.to[0]! + 0.02; her.to[1] = her.to[1]! + 0.05 + Math.sin(at * 8) * 0.012; her.to[2] = her.to[2]! + 0.2 + Math.sin(at * 2.6) * 0.02;
        her.reach(d, o, k);
      }
    }
  }
}
