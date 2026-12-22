/** What the people of the house say, and when it is said for the first time tonight. */
import type { Game } from '../../game/game.ts';
import { nightsBegun } from '../../game/save.ts';
import { idaEvening, npcGreeting, npcLine, type EveningLine, type NpcMoment } from '../../game/text.ts';

/** The night in which each of them was last greeted, by NpcId, and by whom: everybody has nights of their own. */
const met = [0, 0, 0, 0, 0];
let n = 0;
export function greeting(g: Game, who: number): string {
  const { night } = g.home, { cls } = g.ps, now = night * 8 + cls, first = met[who] !== now;
  met[who] = now;
  return npcGreeting(who, night, first, n++, cls);
}
export const says = (who: number, m: NpcMoment): string => npcLine(who, m, n++);

/** How many nights had been begun, by all of them, when she last told one: one evening a night, however far behind she is. */
let toldOn = 0;
export function heard(g: Game) { toldOn = nightsBegun(g.home); g.commands.heard(); }
/** What Ida has to say tonight, or null when it has been said. */
export function evening(g: Game): readonly EveningLine[] | null {
  const { told } = g.home, night = nightsBegun(g.home);
  if (told === 0 && night === 1) toldOn = 0;
  return told < night && toldOn !== night ? idaEvening(told, g.ps.cls) : null;
}
