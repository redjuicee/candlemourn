/**
 * What kindnesses (docs/NIGHTS.md, 1) do to every blow, hers and those meant for her. damage.ts asks here, the kits take `mul` for the
 * place on the bar a blow comes from. What happens by itself is in systems/kindness.ts.
 */
import { MAX_ENTITIES } from '../../core/ecs.ts';
import { Ev, HitFlag } from '../../core/events.ts';
import { Corpse, Elite, Fighter, Health, Model, Motion, Transform } from '../components.ts';
import { KINDNESS as K, Kind } from '../data/nights.ts';
import type { Game } from '../game.ts';
import { isBoss } from '../data/skills.ts';
import { BAR_COUNT, Side } from '../ids.ts';
import { fighters } from '../spatial.ts';

/** Times the usual damage, by place on the bar. Written by refreshStats. */
export const mul = new Float32Array(BAR_COUNT).fill(1);
/** Until when the next blow is not free. */
export const guard = { until: 0 };
/** Tollmen, Osmer and whoever else nobody can push about. */
const BIG = 5;

/** How many of the dead are near her now: looked at once a step, and only when somebody asks. */
const near = { tick: -1, game: null as Game | null, room: 0, two: 0 };
const around = new Int32Array(MAX_ENTITIES);
function look(g: Game) {
  if (near.tick === g.tick && near.game === g) return;
  near.tick = g.tick; near.game = g; near.room = near.two = 0;
  const x = Transform.x[g.player]!, z = Transform.z[g.player]!, R = K.roomful.reach, T = K.twoOfYou.reach, n = fighters.near(x, z, Math.max(R, T), around);
  for (let i = 0; i < n; i++) {
    const e = around[i]!;
    if (Fighter.side[e] !== Side.Dead || g.world.has(e, Corpse)) continue;
    const d = (Transform.x[e]! - x) ** 2 + (Transform.z[e]! - z) ** 2;
    if (d <= R * R) near.room++;
    if (d <= T * T) near.two++;
  }
}

/** Whether a blow comes from her or from somebody on her side. */
export const hers = (g: Game, source: number) => source >= 0 && (source === g.player || (Fighter.side[source] === Side.Mourner && g.world.has(source, Fighter)));
export const isBig = (g: Game, e: number) => Motion.mass[e]! >= BIG || isBoss(Model.id[e]!) || g.world.has(e, Elite);

/** What a blow of her side does to one of the dead, with everything she was given. */
export function dealt(g: Game, target: number, amount: number): number {
  const has = g.run.gifts, p = g.player, share = Health.hp[p]! / Health.max[p]!;
  if (has[Kind.nothingToLose] && share < K.nothingToLose.under) amount *= 1 + K.nothingToLose.more;
  if (has[Kind.fullStomach] && share >= K.fullStomach.over) amount *= 1 + K.fullStomach.more;
  if (has[Kind.roomful]) { look(g); amount *= 1 + Math.min(K.roomful.most, K.roomful.each * near.room); }
  if (has[Kind.twoOfYou]) { look(g); if (near.two === 1 && far(p, target) <= K.twoOfYou.reach) amount *= 1 + K.twoOfYou.more; }
  if (has[Kind.armsLength] && far(p, target) > K.armsLength.over) amount *= 1 + K.armsLength.more;
  if (has[Kind.bigOnes] && isBig(g, target)) amount *= 1 + K.bigOnes.more * has[Kind.bigOnes]!;
  return amount;
}
function far(a: number, b: number) { const x = Transform.x[a]! - Transform.x[b]!, z = Transform.z[a]! - Transform.z[b]!; return Math.sqrt(x * x + z * z); }

/** A Kind Word: whether this blow ends somebody who is nearly finished. */
export function ends(g: Game, target: number, flags: number): boolean {
  if (!g.run.gifts[Kind.kindWord] || flags & HitFlag.Burn || isBoss(Model.id[target]!) || Health.hp[target]! >= Health.max[target]! * K.kindWord.under) return false;
  g.events.emit(Ev.Kind, target, -1, Kind.kindWord, Transform.x[target], 1.1, Transform.z[target]);
  return true;
}

/** What is left of a blow meant for her; -1 when it does nothing at all. */
export function borne(g: Game, amount: number, flags: number): number {
  const has = g.run.gifts;
  if (has[Kind.firstFree] && !(flags & HitFlag.Burn) && g.time >= guard.until) {
    guard.until = g.time + K.firstFree.every / has[Kind.firstFree]!;
    g.events.emit(Ev.Kind, g.player, -1, Kind.firstFree, Transform.x[g.player], 1.1, Transform.z[g.player], 1);
    return -1;
  }
  return has[Kind.coat] ? amount * Math.pow(1 - K.coat.less, has[Kind.coat]!) : amount;
}
