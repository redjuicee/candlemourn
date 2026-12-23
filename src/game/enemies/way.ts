/** The way to somewhere that is not her: home again, or to somebody. Few of them need it at one time, so they share three of the worker's path slots. */
import { Motion, Transform } from '../components.ts';
import type { Game } from '../game.ts';
import { Mind } from './mind.ts';
import { heading } from './move.ts';

/** Worker path slots that only the enemies use; the player has the low ones. */
const WAY_SLOTS = 3, FIRST_WAY = 5, WAY_POINTS = 12;
const wayOwner = new Int32Array(WAY_SLOTS).fill(-1), wayVersion = new Int32Array(WAY_SLOTS), waySince = new Float32Array(WAY_SLOTS);
export function resetWays() { wayOwner.fill(-1); }
/** Gives a slot back that it may still hold. */
export function releaseWay(e: number) { const s = Mind.pathSlot[e]!; if (s >= 0) { if (wayOwner[s] === e) wayOwner[s] = -1; Mind.pathSlot[e] = -1; } }

/** Where to, for `along`: written here first, for a fraction handed over is a fraction made, sixty times a second for each of them. */
export const aim = new Float64Array(2);
/** Which way to go for `aim`: straight when that is clear, or along a path. Leaves the unit direction in `heading`; false while the answer is not there yet. Begin with Mind.wayCount and Mind.wayAt at 0. */
export function along(g: Game, e: number): boolean {
  const x = Transform.x[e]!, z = Transform.z[e]!, hx = aim[0]!, hz = aim[1]!;
  let tx = hx, tz = hz, go = true;
  if (Mind.wayAt[e]! < Mind.wayCount[e]!) {
    const o = e * WAY_POINTS * 2 + Mind.wayAt[e]! * 2;
    tx = Mind.way[o]!; tz = Mind.way[o + 1]!;
    if ((tx - x) * (tx - x) + (tz - z) * (tz - z) < 0.5) Mind.wayAt[e] = Mind.wayAt[e]! + 1;
  } else if ((g.tick + e) % 10 === 0 || Mind.pathSlot[e]! >= 0) {
    if (g.nav.lineClear(x, z, hx, hz, Motion.radius[e]!)) { releaseWay(e); Mind.t1[e] = 1; } else { Mind.t1[e] = 0; go = askWay(g, e); }
  } else go = Mind.t1[e] === 1;
  const wx = tx - x, wz = tz - z, w = Math.max(0.01, Math.sqrt(wx * wx + wz * wz));
  heading.x = wx / w; heading.z = wz / w;
  return go;
}

/** Queues for one of the worker's path slots and copies the answer. Returns whether there is something to walk along. */
function askWay(g: Game, e: number): boolean {
  let s = Mind.pathSlot[e]!;
  if (s < 0) {
    for (let i = 0; i < WAY_SLOTS; i++) if (wayOwner[i]! < 0 || g.time - waySince[i]! > 2) {
      if (wayOwner[i]! >= 0) Mind.pathSlot[wayOwner[i]!] = -1;
      s = i; wayOwner[i] = e; waySince[i] = g.time; Mind.pathSlot[e] = i; wayVersion[i] = g.nav.path(FIRST_WAY + i).version;
      g.nav.requestPath(FIRST_WAY + i, Transform.x[e]!, Transform.z[e]!, aim[0]!, aim[1]!, Motion.radius[e]!);
      break;
    }
    if (s < 0) return false;
  }
  const p = g.nav.path(FIRST_WAY + s);
  if (p.version === wayVersion[s]) return false;
  const n = Math.min(WAY_POINTS, p.count);
  for (let i = 0; i < n * 2; i++) Mind.way[e * WAY_POINTS * 2 + i] = p.points[i]!;
  Mind.wayCount[e] = n; Mind.wayAt[e] = 0;
  releaseWay(e);
  return n > 0;
}
