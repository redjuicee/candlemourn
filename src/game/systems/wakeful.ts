/** Whether one of the dead has noticed anything. What goes by itself (the dog, small lights, the light from the window) lets sleepers lie. */
import { Brain, Corpse, Fighter, Health, Model } from '../components.ts';
import { S } from '../enemies/mind.ts';
import type { Game } from '../game.ts';
import { Side } from '../ids.ts';
import { isBoss } from '../data/skills.ts';

export function awake(g: Game, e: number): boolean {
  if (!g.world.isAlive(e) || !g.world.has(e, Fighter) || Fighter.side[e] !== Side.Dead || g.world.has(e, Corpse)) return false;
  if (isBoss(Model.id[e]!)) return g.level.bossPhase > 0 && !(Health.invuln[e]! > g.time);
  return !g.world.has(e, Brain) || (Brain.state[e]! >= S.Alert && Brain.state[e] !== S.Return && Brain.state[e] !== S.Calm);
}
