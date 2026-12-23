/**
 * Whoever looks in at the Late House tonight (game/visitors.ts): stands against the low wall a few steps in from the door, looks up when
 * she comes near, and says two or three lines one after another. Nobody to click on, nothing in anybody's way: no Folk, no Fighter and
 * no solid, and too far from the door, the board and Maud's pot to be drawn over any of them. The words are shown by ui/nights/visitor.ts.
 */
import { angleDelta, clamp, turn } from '../../core/math.ts';
import { DOOR } from '../../world/homespots.ts';
import { play } from '../anim.ts';
import { Anim, Model, Transform } from '../components.ts';
import type { Game, System } from '../game.ts';
import { Clip, ModelId } from '../ids.ts';
import { linesOf, visited, visitOf } from '../visitors.ts';
import { VISITORS } from '../words/visitors.ts';

export const VISIT = {
  /** Metres from the door, and which way they look: into the room. */
  x: 0.6, z: 4.6, rot: -1.05,
  /** From how near she is spoken to, and how long a line stands. */
  near: 3.7, line: 5, turn: 1.6, most: 1,
  /** By visitor: how tall, and the shade of the coat. */
  scale: [1.03, 0.94, 0.98], seed: [0.2, 0.55, 0.85],
} as const;
/** Tonight's: the entity (-1 before she has come in, or when there is nobody), which visit, the line that is being said, and whether she is near enough for it. */
export const visitor = { e: -1, n: -1, x: 0, z: 0, line: 0, speaks: false };
let t = 0, came = false;

/** She is with somebody or something else: that comes first. */
const elsewhere = (g: Game) => { const h = g.home; return h.passing > 0 || h.talking > 0 || h.coats || h.reading || h.booking || g.ps.dead; };

export const visitorSystem: System = {
  name: 'visitor',
  init() { visitor.e = visitor.n = -1; visitor.line = 0; visitor.speaks = false; t = 0; came = false; },
  step(g, dt) {
    const v = visitor, h = g.dungeon.home; v.speaks = false;
    if (!h || !g.home.inside || g.player < 0) return;
    if (!came) { came = true; comes(g, h.door.x - DOOR.x, h.door.z - DOOR.z); }
    if (v.e < 0) return;
    const dx = Transform.x[g.player]! - v.x, dz = Transform.z[g.player]! - v.z, near = dx * dx + dz * dz < VISIT.near * VISIT.near;
    const want = near ? VISIT.rot + clamp(angleDelta(VISIT.rot, Math.atan2(dx, dz)), -VISIT.most, VISIT.most) : VISIT.rot;
    Transform.rot[v.e] = turn(Transform.rot[v.e]!, want, VISIT.turn * dt);
    if (!near || elsewhere(g)) return;
    v.speaks = true; visited(g, v.n);
  },
};
/** The line has been on the screen for `dt` more: told by whoever shows it, so that nothing is said behind a title. The last of them stays. */
export function goOn(dt: number) { if (visitor.line < linesOf(visitor.n).length - 1 && (t += dt) >= VISIT.line) { t = 0; visitor.line++; } }
/** Once a night, the first time she comes in. */
function comes(g: Game, ox: number, oz: number) {
  const v = visitor, n = visitOf(g), { world } = g, e = n < 0 ? -1 : world.spawn();
  if (e < 0) return;
  const who = n % VISITORS.length;
  v.e = e; v.n = n; v.x = ox + DOOR.x + VISIT.x; v.z = oz + DOOR.z + VISIT.z;
  world.add(e, Transform); world.add(e, Model); world.add(e, Anim);
  Transform.x[e] = Transform.px[e] = v.x; Transform.z[e] = Transform.pz[e] = v.z; Transform.rot[e] = Transform.prot[e] = VISIT.rot;
  Model.id[e] = ModelId.Guest; Model.scale[e] = VISIT.scale[who]!; Model.seed[e] = VISIT.seed[who]!;
  Anim.rate[e] = 1; Anim.loop[e] = 1; Anim.blend[e] = 1; Anim.time[e] = 0.4;
  play(e, Clip.idle, 1, 0, true);
}
