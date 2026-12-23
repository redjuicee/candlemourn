/**
 * The bell ropes of the Ferry School (docs/PLACES-4.md): one in each hall by the way in. She walks up and pulls it, and everybody near sits
 * down: ROPE.lasts seconds in which they hit nobody and take ROPE.open times as much. Once before the hall's lamp burns and once after.
 * Monitors do not sit, and a ring of theirs gets the others up (enemies/school.ts); whoever keeps the lamp is not impressed.
 *
 * Asked for by a click on it (she goes there first, as to a door) or by `g.commands.pullRope()`. Ev.Rope says that it was rung.
 * With nobody there to hear it, it only rings, and has not been used.
 */
import type { Query } from '../../core/ecs.ts';
import { Ev } from '../../core/events.ts';
import { Brain, Corpse, Fighter, Transform } from '../components.ts';
import { ROPE } from '../data/schooldead.ts';
import { sitDown } from '../enemies/index.ts';
import { isBig } from '../foes.ts';
import { Button, type Game, type System } from '../game.ts';
import { Side } from '../ids.ts';
import { shake } from './combat.ts';
import { count } from '../register.ts';

const MOST = 3;
/** For whoever shows them. rung: 1 before the lamp, 2 after it. on: the one she is on her way to, or -1. at: when each was last pulled. */
export const ropes = { count: 0, x: new Float32Array(MOST), z: new Float32Array(MOST), rung: new Uint8Array(MOST), at: new Float64Array(MOST), on: -1 };
let brains: Query, asked = false, held = false;

/** Whether this one would do anything now. */
export const ready = (g: Game, i: number) => (ropes.rung[i]! & (g.level.lamps[i]?.lit ? 2 : 1)) === 0;
/** The rope she could reach from where she stands, or -1. */
export function ropeAt(g: Game, reach: number = ROPE.reach): number {
  const x = Transform.x[g.player]!, z = Transform.z[g.player]!;
  for (let i = 0; i < ropes.count; i++) if ((ropes.x[i]! - x) ** 2 + (ropes.z[i]! - z) ** 2 < reach * reach) return i;
  return -1;
}
/** Whether this one would sit down if rope `i` were pulled: in that hall, near enough, and not somebody who rings bells himself. */
export function sits(g: Game, i: number, e: number): boolean {
  if (Fighter.side[e] !== Side.Dead || isBig(Brain.kind[e]!) || g.world.has(e, Corpse)) return false;
  const dx = Transform.x[e]! - ropes.x[i]!, dz = Transform.z[e]! - ropes.z[i]!;
  return dx * dx + dz * dz < ROPE.hears * ROPE.hears && placeAt(g, Transform.x[e]!, Transform.z[e]!) === g.dungeon.ropes![i]!.place;
}
function placeAt(g: Game, x: number, z: number) { const d = g.dungeon, r = d.roomOf[Math.floor(z) * d.w + Math.floor(x)] ?? 0; return r > 0 ? d.rooms[r - 1]!.place : null; }

function pull(g: Game, i: number) {
  const till = g.time + ROPE.lasts;
  let n = 0;
  for (let k = 0; k < brains.count; k++) { const e = brains.ids[k]!; if (sits(g, i, e)) { sitDown(g, e, till); n++; } }
  const second = g.level.lamps[i]?.lit ? 1 : 0;
  ropes.at[i] = g.time;
  if (n > 0) { ropes.rung[i] = ropes.rung[i]! | (1 << second); shake(g, 0.12, 0.25); count(g, 'rope'); count(g, 'rope.sat', n); }
  const k = g.events.emit(Ev.Rope, g.player, i, second, ropes.x[i], 2.2, ropes.z[i], n);
  g.events.w[k] = ROPE.lasts;
}

export const ropeSystem: System = {
  name: 'ropes',
  init(g) {
    const all = g.dungeon.ropes ?? [];
    brains = g.world.query(Brain, Fighter);
    ropes.count = Math.min(MOST, all.length); ropes.rung.fill(0); ropes.at.fill(-100); ropes.on = -1; asked = held = false;
    for (let i = 0; i < ropes.count; i++) { ropes.x[i] = all[i]!.x; ropes.z[i] = all[i]!.z; }
    g.commands.pullRope = () => { asked = true; };
  },
  step(g) {
    if (ropes.count === 0) return;
    const { input } = g, want = asked;
    asked = false;
    if (g.player < 0 || g.ps.dead || g.home.inside || g.home.passing > 0 || g.level.state !== 'playing') { ropes.on = -1; return; }
    if (input.pressed & Button.Move) {
      // Somebody in front of it is somebody first.
      ropes.on = -1; held = true;
      if (input.hover === 0 && !(input.held & Button.Stand)) for (let i = 0; i < ropes.count; i++) if (pointed(g, i) && ready(g, i)) ropes.on = i;
    } else if (!(input.held & Button.Move)) held = false;
    // Dragged off somewhere else with the button down: that is where she is going.
    else if (held && ropes.on >= 0 && !pointed(g, ropes.on)) ropes.on = -1;
    const near = ropeAt(g);
    if (near < 0 || !ready(g, near) || (!want && near !== ropes.on)) return;
    ropes.on = -1;
    if (g.time - ropes.at[near]! > 1) pull(g, near);
  },
};
/** The pointer means it: on its foot, or on the bell over it, which the camera sees a little further up the picture. */
function pointed(g: Game, i: number): boolean {
  const { aimX, aimZ } = g.input, dx = aimX - ropes.x[i]!, dz = aimZ - ropes.z[i]!;
  // How far up the post: the floor behind it, seen past it, lies towards -x -z.
  const up = Math.max(0, Math.min(1.5, -(dx + dz) * 0.5)), x = dx + up, z = dz + up;
  return x * x + z * z < ROPE.meant * ROPE.meant;
}
