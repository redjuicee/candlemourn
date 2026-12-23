/** Who comes to a small job, and what they are sent to do there. Used by the Top Orchard and the Sea Gate. Nothing here allocates but `gather`. */
import type { Query } from '../../core/ecs.ts';
import { MAX_ENTITIES } from '../../core/ecs.ts';
import { Brain, Corpse, Elite, Fighter, Health, Model, Transform } from '../components.ts';
import { JOBS } from '../data/jobs.ts';
import { errand, idle, noErrand } from '../enemies/errand.ts';
import { spawnEnemy, wake } from '../enemies/index.ts';
import { Mind, S } from '../enemies/mind.ts';
import type { Game } from '../game.ts';
import type { SpawnSpec } from '../../world/types.ts';

/** Seconds one takes to be there. */
const FORMS = 0.7;
let folk: Query;
const forming = new Uint8Array(MAX_ENTITIES), out = new Float32Array(2);
export const people = { up: 0 };

export function gather(g: Game) { folk = g.world.query(Brain, Transform); people.up = 0; forming.fill(0); } // alloc-ok: once, as the job begins

/** One of them, near (x, z), as heavy as the round, awake and after her `delay` seconds from now. Returns the entity or -1. */
export function arrive(g: Game, model: number, x: number, z: number, delay: number, power: number, pose: SpawnSpec['pose'] = 'idle'): number {
  if (!g.nav.nearestFree(x, z, 0.5, out)) return -1;
  const k = g.run.round - 1, px = Transform.x[g.player]!, pz = Transform.z[g.player]!, e = spawnEnemy(g, model, out[0]!, out[1]!, Math.atan2(px - out[0]!, pz - out[1]!), -1, pose, JOBS.level);
  if (e < 0) return -1;
  Health.hp[e] = Health.max[e] = Health.max[e]! * JOBS.hp[k]!; Fighter.power[e] = Fighter.power[e]! * JOBS.power[k]! * power;
  noErrand(e); forming[e] = pose === 'lying' ? 0 : 1;
  if (forming[e]) Model.dissolve[e] = 1;
  wake(g, e, delay);
  people.up++;
  return e;
}

/** Every step: counts who is up, lets them come into sight, and sees to it that nobody on so small a floor loses her. */
export function keep(g: Game, dt: number) {
  let n = 0;
  for (let i = 0; i < folk.count; i++) {
    const e = folk.ids[i]!;
    if (g.world.has(e, Corpse)) continue;
    n++;
    if (forming[e]) { const d = Model.dissolve[e]! - dt / FORMS; if (d > 0) Model.dissolve[e] = d; else { Model.dissolve[e] = 0; forming[e] = 0; } }
    if ((g.tick + e) % 16 === 0 && !g.ps.dead) { if (Brain.state[e]! >= S.Alert) Mind.sensed[e] = g.time; else if (Mind.wakeAt[e] === 0) wake(g, e, 0); }
  }
  people.up = n;
}

/** The nearest to (x, z) that could be sent somewhere and is at least `from` metres from her, or -1. The well-remembered have a name and do as they like. */
export function whom(g: Game, x: number, z: number, from: number, model: number): number {
  let best = -1, least = 1e9;
  for (let i = 0; i < folk.count; i++) {
    const e = folk.ids[i]!;
    if (Model.id[e] !== model || !idle(g, e) || Mind.dist[e]! < from || g.world.has(e, Corpse) || g.world.has(e, Elite)) continue;
    const dx = Transform.x[e]! - x, dz = Transform.z[e]! - z, d = dx * dx + dz * dz;
    if (d < least) { least = d; best = e; }
  }
  return best;
}
/** How many are about `what`, and of them how many mean `which` (-1: any). */
export function busy(what: number, which: number, there = false): number {
  let n = 0;
  for (let i = 0; i < folk.count; i++) { const e = folk.ids[i]!; if (Brain.state[e] === S.Errand && errand.what[e] === what && (which < 0 || errand.which[e] === which) && (!there || errand.there[e] === 1)) n++; }
  return n;
}
/** Everybody who is up, for whoever has to go through them all. */
export const everybody = () => folk;
