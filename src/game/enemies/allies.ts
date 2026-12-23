/**
 * Company. A Fighter on her side that is not the player is an ally: a guest, a headstone. One of the dead may go for an ally
 * instead of for her, and while it does, everything in here that asks where "the player" is gets the ally's place.
 * `pick` decides whom one is after; `mean` puts that one's place into ctx and `meanHer` puts hers back. With no allies about,
 * nothing in here does anything, not even throw dice.
 */
import type { Query } from '../../core/ecs.ts';
import { Ev, EventReader, HitFlag } from '../../core/events.ts';
import { Brain, Corpse, Fighter, Health, Model, Motion, Transform } from '../components.ts';
import { damage } from '../damage.ts';
import { ALLIES } from '../data/enemies.ts';
import { along, isAlong } from '../along.ts';
import { COMPANY } from '../data/company.ts';
import type { Game } from '../game.ts';
import { unseen } from '../player/unseen.ts';
import { ModelId, Side, TelegraphShape } from '../ids.ts';
import { ctx, her, Mind, S } from './mind.ts';

/** Every living ally of this step. */
export const allies = { count: 0, ids: new Int32Array(32) };
let all: Query, news: EventReader | null = null;

export function resetAllies(g: Game) { all = g.world.query(Fighter, Health, Transform); news = new EventReader(g.events); allies.count = 0; wanted.ref = 0; } // alloc-ok: once a night

export const isAlly = (g: Game, e: number) => e >= 0 && e !== g.player && g.world.isAlive(e) && g.world.has(e, Fighter) && Fighter.side[e] === Side.Mourner && !g.world.has(e, Corpse) && !(along.down && isAlong(g.world, e));

/** Once a step, before anybody thinks: who is there, and whom of the dead they have hit since the last one. */
export function findAllies(g: Game) {
  let n = 0;
  for (let i = 0; i < all.count && n < allies.ids.length; i++) { const e = all.ids[i]!; if (Fighter.side[e] === Side.Mourner && isAlly(g, e)) allies.ids[n++] = e; }
  allies.count = n;
  const r = news!, ev = g.events;
  while (r.next()) {
    if (n === 0 || ev.type[r.i] !== Ev.Hit) continue;
    const a = ev.a[r.i]!, b = ev.b[r.i]!;
    if (a >= 0 && isAlly(g, b) && Fighter.side[a] === Side.Dead) Mind.hitBy[a] = g.world.ref(b);
  }
}

/**
 * Something of hers that some of the dead have come for, however far off it stands: the gate of the Toll House (jobs/toll.ts). `ref`: its handle, 0 for nothing.
 * Those of pack `pack` go for it. The small ones among them turn on her for `cross` seconds after she has hurt them, as long as she is near.
 */
export const wanted = { ref: 0, pack: 900, cross: 2.4, near: 6 };
function wants(g: Game, e: number): number {
  const w = g.world.deref(wanted.ref);
  if (w < 0 || !isAlly(g, w)) return keep(g, e, -1);
  if (g.time - Health.hurtAt[e]! < wanted.cross && Motion.mass[e]! < 4 && (Transform.x[e]! - her.x) ** 2 + (Transform.z[e]! - her.z) ** 2 < wanted.near * wanted.near) return keep(g, e, -1);
  // It is never out of their minds, so they never give up and go home.
  Mind.sensed[e] = g.time;
  return keep(g, e, w);
}
/** Whom this one is after: an ally, or -1 for her. */
export function pick(g: Game, e: number): number {
  const st = Brain.state[e]!;
  let now = g.world.deref(Mind.ally[e]!);
  if (now >= 0 && !isAlly(g, now)) now = -1;
  if (allies.count === 0 || ctx.playerDead || st < S.Alert || st === S.Return || st === S.Calm) { Mind.ally[e] = Mind.hitBy[e] = 0; return -1; }
  // A blow that has begun is seen through, and so is a run in.
  if (st === S.Attack || st === S.Rush || st === S.Baulk || st === S.Stuck || st === S.Hold) return keep(g, e, now);
  if (wanted.ref !== 0 && Brain.pack[e] === wanted.pack) return wants(g, e);
  const by = g.world.deref(Mind.hitBy[e]!);
  Mind.hitBy[e] = 0;
  if (now < 0 && isAlly(g, by) && (!isAlong(g.world, by) || g.rng.next() < COMPANY.cross) && far(e, by) < ALLIES.look && clear(g, e, by)) return take(g, e, by);
  if ((g.tick + e) % ALLIES.every !== 0) return keep(g, e, now);
  if (now >= 0 && (far(e, now) > ALLIES.look + 3 || !clear(g, e, now))) now = -1;
  if (now >= 0 && g.time < Mind.allyUntil[e]!) return now;
  const x = Transform.x[e]! - her.x, z = Transform.z[e]! - her.z, mine = Math.sqrt(x * x + z * z) - her.r - ALLIES.nearer;
  let best = -1, least = Math.min(ALLIES.look, mine);
  for (let i = 0; i < allies.count; i++) {
    const a = allies.ids[i]!, d = far(e, a) - (Model.id[a] === ModelId.Headstone || Model.id[a] === ModelId.Table ? ALLIES.stone : 0) + (isAlong(g.world, a) ? COMPANY.quiet : 0);
    if (d < least) { least = d; best = a; }
  }
  return best >= 0 && clear(g, e, best) ? take(g, e, best) : keep(g, e, -1);
}
function take(g: Game, e: number, a: number) { Mind.ally[e] = g.world.ref(a); Mind.allyUntil[e] = g.time + g.rng.range(ALLIES.keep0, ALLIES.keep1); return a; }
function keep(g: Game, e: number, a: number) { Mind.ally[e] = a < 0 ? 0 : g.world.ref(a); return a; }
/** From the middle of one of the dead to the skin of an ally. */
function far(e: number, a: number) { const x = Transform.x[a]! - Transform.x[e]!, z = Transform.z[a]! - Transform.z[e]!; return Math.sqrt(x * x + z * z) - Motion.radius[a]!; }
const clear = (g: Game, e: number, a: number) => g.nav.lineClear(Transform.x[e]!, Transform.z[e]!, Transform.x[a]!, Transform.z[a]!, Math.min(0.5, Motion.radius[e]!) * 0.85);

/** Until `meanHer`, the player is this one. */
export function mean(a: number) {
  ctx.px = Transform.x[a]!; ctx.pz = Transform.z[a]!; ctx.pr = Motion.radius[a]!; ctx.pvx = Motion.vx[a]!; ctx.pvz = Motion.vz[a]!;
  ctx.fx = Math.sin(Transform.rot[a]!); ctx.fz = Math.cos(Transform.rot[a]!); ctx.target = a;
}
export function meanHer() { ctx.px = ctx.lost ? unseen.x : her.x; ctx.pz = ctx.lost ? unseen.z : her.z; ctx.pr = her.r; ctx.pvx = her.vx; ctx.pvz = her.vz; ctx.fx = her.fx; ctx.fz = her.fz; ctx.target = her.e; }

/** What `strikeAllies` is asked, in the order of `strike`: x, z, dx, dz, size, second, damage, push. In an array, so that nothing is boxed. */
export const blow = new Float64Array(8);
/** A blow of the dead lands: everybody of her side who stands in the shape. She is looked after by strikes.ts itself. */
export function strikeAllies(g: Game, by: number, shape: number, inShape: (kind: number, sx: number, sz: number, ux: number, uz: number, size: number, second: number, px: number, pz: number) => boolean) {
  const sx = blow[0]!, sz = blow[1]!, amount = blow[6]!, round = shape === TelegraphShape.Circle || shape === TelegraphShape.Ring || shape === TelegraphShape.Arc;
  for (let i = 0; i < allies.count; i++) {
    const a = allies.ids[i]!, x = Transform.x[a]!, z = Transform.z[a]!;
    if (!isAlly(g, a) || !inShape(shape, sx, sz, blow[2]!, blow[3]!, blow[4]!, blow[5]!, x, z)) continue;
    let ux = blow[2]!, uz = blow[3]!;
    if (round) { const ox = x - sx, oz = z - sz, d = Math.sqrt(ox * ox + oz * oz); if (d > 0.05) { ux = ox / d; uz = oz / d; } }
    damage(g, a, by, amount, amount > Health.max[a]! * 0.1 ? HitFlag.Heavy : 0, ux, uz, blow[7]!);
  }
}
