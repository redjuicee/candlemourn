/**
 * The Lamplighter puts out the small lights of the lane as he comes by them (docs/PLACES-5.md): it is what he did every morning. In the dark
 * round one of them the others are a little quicker. The lamp of a hall lights them all again. Only in the Round; nothing here is on elsewhere.
 */
import { MAX_ENTITIES, type Query } from '../../core/ecs.ts';
import { Brain, Corpse, Transform } from '../components.ts';
import { LAMPLIGHTER } from '../data/snowdead.ts';
import type { Game } from '../game.ts';
import { AreaId, ModelId } from '../ids.ts';
import { S } from './mind.ts';

const MOST = 48;
/** The small lights, for whoever draws them. of: which of DungeonData.lights, hall: the vigil lamp that lights it again, or -1. out: 1 while it is. `on`: whether there are any. */
export const wicks = { on: false, count: 0, of: new Int16Array(MOST), x: new Float32Array(MOST), z: new Float32Array(MOST), hall: new Int8Array(MOST), out: new Uint8Array(MOST), at: new Float64Array(MOST), dark: 0 };
/** What the dark round one of them does to the pace of whoever is in it: 1 nearly always. */
export const inDark = new Float32Array(MAX_ENTITIES).fill(1);

export function resetDark(g: Game) {
  const d = g.dungeon;
  if (wicks.on) inDark.fill(1);
  wicks.on = false; wicks.count = 0; wicks.dark = 0; wicks.out.fill(0);
  if (d.area !== AreaId.Snow || g.run.job !== 0) return;
  for (let i = 0; i < d.lights.length && wicks.count < MOST; i++) {
    const l = d.lights[i]!;
    // What stands in a window is somebody's, and no business of his.
    if (l.kind !== 'torch') continue;
    const room = d.rooms[(d.roomOf[Math.floor(l.z) * d.w + Math.floor(l.x)] ?? 0) - 1], k = wicks.count++;
    wicks.of[k] = i; wicks.x[k] = l.x; wicks.z[k] = l.z; wicks.hall[k] = room ? d.lamps.findIndex((q) => q.place === room.place) : -1;
  }
  wicks.on = wicks.count > 0;
}

/** Ten times a second. */
export function stepDark(g: Game, dead: Query) {
  if (!wicks.on || g.tick % 6 !== 0) return;
  for (let k = 0; k < wicks.count; k++) if (wicks.out[k] && wicks.hall[k]! >= 0 && g.level.lamps[wicks.hall[k]!]!.lit) { wicks.out[k] = 0; wicks.at[k] = g.time; wicks.dark--; }
  const reach = LAMPLIGHTER.pole * LAMPLIGHTER.pole, round = LAMPLIGHTER.dark * LAMPLIGHTER.dark;
  for (let i = 0; i < dead.count; i++) {
    const e = dead.ids[i]!, st = Brain.state[e]!;
    if (g.world.has(e, Corpse)) continue;
    const x = Transform.x[e]!, z = Transform.z[e]!, his = Brain.kind[e] === ModelId.Lamplighter && st >= S.Hunt;
    let quick = 1;
    if (his || wicks.dark > 0) for (let k = 0; k < wicks.count; k++) {
      const d = (wicks.x[k]! - x) ** 2 + (wicks.z[k]! - z) ** 2;
      if (d > round) continue;
      if (wicks.out[k]) { if (!his) quick = LAMPLIGHTER.quick; }
      else if (his && d < reach && !(wicks.hall[k]! >= 0 && g.level.lamps[wicks.hall[k]!]!.lit)) { wicks.out[k] = 1; wicks.at[k] = g.time; wicks.dark++; }
    }
    inDark[e] = quick;
  }
}
