/**
 * The doors of the Round (docs/PLACES-5.md): one in each hall. She walks up and knocks, and somebody opens: a bar of yellow light falls out over
 * the snow for DOOR.lasts seconds, and whoever of the dead stands in it stops and takes a hat off: hits nobody, takes DOOR.open times as much. Whoever
 * walks into it while it is open does the same. Coalmen only look up. And she has a hot brick in her hands for a while: deep snow does not
 * slow her, and the first blow does a third less. Once before the hall's lamp burns and once after. Whoever is behind the door never comes out.
 *
 * Asked for by a click on it (she goes there first) or by `g.commands.knock()`. Ev.Knock says that it was opened, and when it is shut again.
 */
import type { Query } from '../../core/ecs.ts';
import { Ev } from '../../core/events.ts';
import { Brain, Corpse, Fighter, Transform } from '../components.ts';
import { DOOR } from '../data/snowdead.ts';
import { hatOff } from '../enemies/index.ts';
import { Mind, S } from '../enemies/mind.ts';
import { isBig } from '../foes.ts';
import { Button, type Game, type System } from '../game.ts';
import { ModelId, Side } from '../ids.ts';
import { count } from '../register.ts';
import { brick } from './brick.ts';

export { brick } from './brick.ts';
const MOST = DOOR.most;
/**
 * For whoever shows them. x, z: the step, ux, uz: the way the light falls. lamp: the hall's lamp, or -1. knocked: 1 before that lamp, 2 after it.
 * at, till: when it was last opened, and when it is shut again (0: it is shut). long: how far the light gets before a wall. on: the one she is on her way to, or -1.
 */
export const doors = { count: 0, x: new Float32Array(MOST), z: new Float32Array(MOST), ux: new Float32Array(MOST), uz: new Float32Array(MOST), long: new Float32Array(MOST), lamp: new Int8Array(MOST), knocked: new Uint8Array(MOST), at: new Float64Array(MOST), till: new Float64Array(MOST), on: -1 };
let brains: Query, asked = false, held = false;

const burns = (g: Game, i: number) => doors.lamp[i]! >= 0 && g.level.lamps[doors.lamp[i]!]!.lit;
/** Whether anybody would open this one now. */
export const willOpen = (g: Game, i: number) => (doors.knocked[i]! & (burns(g, i) ? 2 : 1)) === 0;
/** The door she could reach from where she stands, or -1. */
export function doorAt(g: Game, reach: number = DOOR.reach): number {
  const x = Transform.x[g.player]!, z = Transform.z[g.player]!;
  for (let i = 0; i < doors.count; i++) if ((doors.x[i]! - x) ** 2 + (doors.z[i]! - z) ** 2 < reach * reach) return i;
  return -1;
}
/** Whether (x, z) is where the light of door `i` falls when it is open. */
export function inDoorlight(i: number, x: number, z: number): boolean {
  const dx = x - doors.x[i]!, dz = z - doors.z[i]!, along = dx * doors.ux[i]! + dz * doors.uz[i]!;
  return along > -0.5 && along < doors.long[i]! && Math.abs(dx * doors.uz[i]! - dz * doors.ux[i]!) < DOOR.half;
}
/** Whether this one would take its hat off to door `i`: one of the dead, not one of the big ones, and in the light. */
export const minds = (g: Game, i: number, e: number) => Fighter.side[e] === Side.Dead && !isBig(Brain.kind[e]!) && !g.world.has(e, Corpse) && inDoorlight(i, Transform.x[e]!, Transform.z[e]!);

function shine(g: Game, i: number): number {
  let n = 0;
  for (let k = 0; k < brains.count; k++) {
    const e = brains.ids[k]!;
    if (minds(g, i, e)) { if (Mind.sitTill[e]! < doors.till[i]!) { hatOff(g, e, doors.till[i]!); n++; } }
    else if (g.time - doors.at[i]! < 0.05 && Brain.kind[e] === ModelId.Coalman && !g.world.has(e, Corpse) && Brain.state[e] === S.Hunt && inDoorlight(i, Transform.x[e]!, Transform.z[e]!)) { Mind.heeds[e] = g.time + DOOR.looks; Mind.heedX[e] = doors.x[i]!; Mind.heedZ[e] = doors.z[i]!; }
  }
  return n;
}
function open(g: Game, i: number) {
  doors.knocked[i] = doors.knocked[i]! | (burns(g, i) ? 2 : 1); doors.at[i] = g.time; doors.till[i] = g.time + DOOR.lasts;
  brick.till = g.time + DOOR.brick; brick.first = true;
  const n = shine(g, i), k = g.events.emit(Ev.Knock, g.player, i, 0, doors.x[i], 0, doors.z[i], n);
  g.events.dx[k] = doors.ux[i]!; g.events.dz[k] = doors.uz[i]!; g.events.w[k] = DOOR.lasts;
  count(g, 'knock'); if (n > 0) count(g, 'knock.hats', n);
}
function shut(g: Game, i: number) {
  doors.till[i] = 0;
  const k = g.events.emit(Ev.Knock, -1, i, 1, doors.x[i], 0, doors.z[i], 0);
  g.events.dx[k] = doors.ux[i]!; g.events.dz[k] = doors.uz[i]!;
}

export const knockSystem: System = {
  name: 'knock',
  init(g) {
    const all = g.dungeon.doors5 ?? [];
    brains = g.world.query(Brain, Fighter); brick.till = 0; brick.first = false;
    doors.count = Math.min(MOST, all.length); doors.knocked.fill(0); doors.at.fill(-100); doors.till.fill(0); doors.on = -1; asked = held = false;
    for (let i = 0; i < doors.count; i++) {
      const p = all[i]!, ux = Math.sin(p.rot), uz = Math.cos(p.rot);
      doors.x[i] = p.x; doors.z[i] = p.z; doors.ux[i] = ux; doors.uz[i] = uz; doors.lamp[i] = g.level.lamps.findIndex((l) => l.place === p.place);
      let long = 1.5; while (long < DOOR.long && g.nav.sight(p.x + ux * 0.6, p.z + uz * 0.6, p.x + ux * (long + 0.5), p.z + uz * (long + 0.5))) long += 0.5;
      doors.long[i] = Math.min(DOOR.long, long);
    }
    g.commands.knock = () => { asked = true; };
  },
  step(g) {
    if (doors.count === 0) return;
    const { input } = g, want = asked;
    asked = false;
    for (let i = 0; i < doors.count; i++) if (doors.till[i]! > 0) { if (g.time >= doors.till[i]!) shut(g, i); else if (g.tick % 6 === 0) shine(g, i); }
    if (g.player < 0 || g.ps.dead || g.home.inside || g.home.passing > 0 || g.level.state !== 'playing') { doors.on = -1; return; }
    if (input.pressed & Button.Move) {
      // Somebody in front of it is somebody first.
      doors.on = -1; held = true;
      if (input.hover === 0 && !(input.held & Button.Stand)) for (let i = 0; i < doors.count; i++) if (pointed(g, i) && willOpen(g, i)) doors.on = i;
    } else if (!(input.held & Button.Move)) held = false;
    else if (held && doors.on >= 0 && !pointed(g, doors.on)) doors.on = -1;
    const near = doorAt(g);
    if (near < 0 || !willOpen(g, near) || (!want && near !== doors.on)) return;
    doors.on = -1;
    if (g.time - doors.at[near]! > 1) open(g, near);
  },
};
/** The pointer means it: on its step, or on the door over it, which the camera sees further up the picture. */
function pointed(g: Game, i: number): boolean {
  const { aimX, aimZ } = g.input, dx = aimX - doors.x[i]!, dz = aimZ - doors.z[i]!;
  // How far up the door: the floor behind it, seen past it, lies towards -x -z.
  const up = Math.max(0, Math.min(1.5, -(dx + dz) * 0.5)), x = dx + up, z = dz + up;
  return x * x + z * z < DOOR.meant * DOOR.meant;
}
