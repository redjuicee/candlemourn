/**
 * With three pennyweights on the scale (WEIGHT.errand in data/nights.ts) the wounded do not wait to be finished: one of the small ones, badly hurt, turns
 * its back on her and runs for the nearest who have not heard yet, and comes back with them. Whoever sees it go can still catch it, and any blow that
 * staggers it ends the errand. Only a few are on the way at one time, nobody goes twice, and nobody well-remembered goes at all.
 */
import { Ev } from '../../core/events.ts';
import { Brain, Elite, Health, Transform } from '../components.ts';
import { CROWD, ENEMIES } from '../data/enemies.ts';
import { WEIGHT } from '../data/nights.ts';
import type { Game } from '../game.ts';
import { ModelId } from '../ids.ts';
import { dropToken, enter, Mind, S, ctx, isSmall } from './mind.ts';
import { faceTravel, gait, heading, lurch, steer, wish } from './move.ts';
import { sleepers, wakePack } from './index.ts';
import { aim, along, releaseWay } from './way.ts';

const E = WEIGHT.errand;
/** Who is on the way (handles), and when the next may go. */
const out = new Int32Array(E.atOnce);
let next = 0;
export function resetErrands() { out.fill(0); next = 0; }

/** Whether this one goes now. Asked a few times a second of whoever is up and about. */
export function runsFor(g: Game, e: number): boolean {
  if (Mind.ran[e] !== 0 || Health.hp[e]! >= Health.max[e]! * E.under || ctx.playerDead || g.time < next || Mind.ember[e]! > 0) return false;
  const st = Brain.state[e]!, kind = Brain.kind[e]!;
  if ((st !== S.Hunt && st !== S.Circle && st !== S.Recover && st !== S.Retreat && st !== S.Baulk) || !(isSmall(kind) || kind === ModelId.Wickhound) || g.world.has(e, Elite)) return false;
  let free = -1;
  for (let i = 0; i < out.length; i++) { const o = g.world.deref(out[i]!); if (o < 0 || Brain.state[o] !== S.Errand) free = i; }
  if (free < 0) return false;
  const x = Transform.x[e]!, z = Transform.z[e]!, q = sleepers();
  let best = E.far * E.far, who = -1;
  for (let i = 0; i < q.count; i++) {
    const o = q.ids[i]!;
    if (Brain.state[o]! >= S.Alert || Mind.wakeAt[o]! > 0 || Brain.pack[o]! < 0) continue;
    const dx = Transform.x[o]! - x, dz = Transform.z[o]! - z, d = dx * dx + dz * dz;
    // Not past her: that is no way to run.
    if (d < E.near * E.near || d >= best || dx * (ctx.px - x) + dz * (ctx.pz - z) > 0.8 * Math.sqrt(d) * Mind.dist[e]!) continue;
    best = d; who = o;
  }
  // Nobody left to fetch. It asks again after a while and not on every step.
  if (who < 0) { next = g.time + 0.4; return false; }
  Mind.ran[e] = 1; Mind.friend[e] = g.world.ref(who); Mind.ring[e] = -1; Mind.standing[e] = 0; Mind.wayCount[e] = Mind.wayAt[e] = 0; Mind.t1[e] = 0;
  dropToken(e); out[free] = g.world.ref(e); next = g.time + E.every;
  enter(e, S.Errand, E.patience);
  g.events.emit(Ev.Errand, e, who, 0, x, 1.4, z);
  return true;
}

/** One step of it. */
export function errand(g: Game, e: number) {
  const o = g.world.deref(Mind.friend[e]!), x = Transform.x[e]!, z = Transform.z[e]!;
  Brain.timer[e] = Brain.timer[e]! - ctx.dt; Mind.sensed[e] = g.time;
  const there = o >= 0 && Brain.state[o]! < S.Alert, dx = there ? Transform.x[o]! - x : 0, dz = there ? Transform.z[o]! - z : 0;
  if (!there || Brain.timer[e]! <= 0 || ctx.playerDead) { releaseWay(e); enter(e, S.Hunt); return; }
  if (dx * dx + dz * dz < E.reach * E.reach) {
    releaseWay(e); wakePack(g, Brain.pack[o]!, x, z); enter(e, S.Hunt);
    g.events.emit(Ev.Errand, e, o, 1, x, 1.4, z);
    return;
  }
  aim[0] = Transform.x[o]!; aim[1] = Transform.z[o]!;
  const go = along(g, e);
  lurch(e); wish[0] = heading.x; wish[1] = heading.z; wish[2] = go ? ENEMIES[Brain.kind[e]!]!.run * E.quick * Mind.gait[e]! : 0; wish[3] = 10; wish[4] = CROWD.air;
  steer(g, e);
  faceTravel(e); gait(e);
}
