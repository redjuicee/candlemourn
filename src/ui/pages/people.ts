/** What the people of the house say, and when it is said for the first time tonight. */
import type { Game } from '../../game/game.ts';
import { IDA_EVENINGS, npcGreeting, npcLine, type EveningLine, type NpcMoment } from '../../game/text.ts';

/** The night in which each of them was last greeted, by NpcId. A lower night is another game. */
const met = [0, 0, 0, 0, 0];
let n = 0;
export function greeting(g: Game, who: number): string {
  const { night } = g.home, first = met[who] !== night;
  met[who] = night;
  return npcGreeting(who, night, first, n++);
}
export const says = (who: number, m: NpcMoment): string => npcLine(who, m, n++);

/** The night she last told one: one evening a night, however far behind she is. */
let toldOn = 0;
export function heard(g: Game) { toldOn = g.home.night; g.commands.heard(); }
/** What Ida has to say tonight, or null when it has been said. */
export function evening(g: Game): readonly EveningLine[] | null {
  const { told, night } = g.home;
  if (told === 0 && night === 1) toldOn = 0;
  return told < night && toldOn !== night ? IDA_EVENINGS[told] ?? null : null;
}
