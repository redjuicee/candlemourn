/** A whole night with the real systems, begun from a save, and somebody who walks through walls. */
import { MAX_ENTITIES } from '../../src/core/ecs.ts';
import * as C from '../../src/game/components.ts';
import { damage } from '../../src/game/damage.ts';
import { CONDITION_IDS, PAY_IDS, type ConditionId, type PayId } from '../../src/game/data/nights.ts';
import { STEP, type Notice } from '../../src/game/game.ts';
import { Side } from '../../src/game/ids.ts';
import { Simulation } from '../../src/game/run.ts';
import { newSave, readSave, toSave, type Save } from '../../src/game/save.ts';
import { newGame } from '../../src/game/state.ts';
import { onLevelFloor } from '../../src/game/systems/movement.ts';
import { systems } from '../../src/game/systems.ts';
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import type { DungeonData } from '../../src/world/types.ts';

const { Transform: T, Health: H, Fighter, Corpse } = C;
const laid = new Map<number, DungeonData>();
export const notice = (condition: ConditionId, pay: PayId = 'pennies', slot = -1, pennies = 260): Notice => ({ area: 0, condition: CONDITION_IDS.indexOf(condition), pay: PAY_IDS.indexOf(pay), slot, pennies: pay === 'pennies' ? pennies : 0 });
/** A save that is on night `n` with a notice, or without one. */
export function savedNight(n: number, taken: Notice | null = null, cls = 0): Save { const s = newSave(cls); s.night = n; s.nightsDone = n - 1; s.candles = [n - 1, 0, 0]; s.run.notice = taken; return s; }

export function night(save: Save | null, seed = 5, area = 0) {
  for (const c of Object.values(C)) if (typeof c === 'object' && 'clear' in c) for (let e = 0; e < MAX_ENTITIES; e++) c.clear(e);
  let d = laid.get(seed * 8 + area);
  if (!d) { d = generate(seed, area); laid.set(seed * 8 + area, d); }
  // Gates open and shut in it.
  const own: DungeonData = { ...d, tile: d.tile.slice(), blocked: d.blocked.slice(), opaque: d.opaque.slice(), ...(d.veil ? { veil: d.veil.slice() } : {}) };
  const g = newGame(own, createLocalNav(own), seed, save), sim = new Simulation(g, systems);
  sim.init();
  const all = g.world.query(Fighter, H), news = g.events.reader();
  const run = (s: number, each?: () => void) => { for (let i = 0; i < Math.round(s * 60); i++) { each?.(); sim.step(STEP); } };
  const go = (x: number, z: number) => { const p = g.player; T.x[p] = T.px[p] = x; T.z[p] = T.pz[p] = z; onLevelFloor(p); };
  /** Everybody of the dead who stands. */
  const foes = () => { const out: number[] = []; for (let i = 0; i < all.count; i++) { const e = all.ids[i]!; if (Fighter.side[e] === Side.Dead && !g.world.has(e, Corpse) && e !== g.world.deref(g.level.boss)) out.push(e); } return out; };
  const finish = (e: number) => damage(g, e, g.player, 1e7, 0, 0, 0, 0);
  const calm = () => { for (const e of foes()) finish(e); };
  /** The same, but for one: whoever a test is about. */
  const calmButHer = (her: number) => () => { for (const e of foes()) if (e !== her) finish(e); };
  const leave = () => { if (g.home.inside) { g.home.inside = false; go(d.start.x, d.start.z); g.level.place = 'stair'; } };
  const light = (i: number, each: () => void = calm) => { leave(); const l = d.lamps[i]!; go(l.x + Math.sin(l.rot) * 1.7, l.z + Math.cos(l.rot) * 1.7); run(1.5, each); };
  const fall = () => { g.ps.godMode = false; H.invuln[g.player] = 0; damage(g, g.player, -1, 1e7, 0, 0, 0, 0); run(1 / 60); };
  /** Osmer comes to his end, and the candle goes out. */
  const candle = () => { leave(); go(d.boss.x, d.boss.z + 3); run(0.5); const b = g.world.deref(g.level.boss); g.ps.godMode = true; for (let i = 0; i < 60 * 40 && g.level.state !== 'naming'; i++) { if (g.tick % 30 === 0) { H.invuln[b] = Math.min(H.invuln[b]!, H.invuln[b] === Infinity ? Infinity : 0); damage(g, b, g.player, 5e4, 0, 0, 0, 0); } sim.step(STEP); } g.commands.finishCandle(); run(0.1); };
  const saw = (type: number) => { const out: number[] = []; while (news.next()) if (g.events.type[news.i] === type) out.push(news.i); return out; };
  /** What the browser would have written down now, read again. */
  const kept = () => readSave(JSON.stringify(toSave(g)))!;
  return { g, d, sim, p: g.player, run, go, foes, finish, calm, calmButHer, light, fall, candle, leave, saw, kept, news };
}
