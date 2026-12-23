/** What the people of the house say, and when it is said for the first time tonight. */
import type { Game } from '../../game/game.ts';
import { remarkOf, talkOf, threadOf, type Remark } from '../../game/remarks.ts';
import { nightsBegun } from '../../game/save.ts';
import { idaEvening, NPC_KEYS, NPC_LINES, npcGreeting, npcLine, type EveningLine, type NpcMoment } from '../../game/text.ts';

/** By NpcId: the night in which each of them was last spoken to, was last heard to say the night's own greeting, and went on with the thread of whoever is out, and had something to say about nothing much; and what was said last. By whom as well: everybody has nights of their own. */
const met = [0, 0, 0, 0, 0], greeted = [0, 0, 0, 0, 0], talked = [0, 0, 0, 0, 0], last = ['', '', '', '', ''];
let threaded = 0, n = 0;

/**
 * What one of them says as she comes up. First what will not wait, then the night's own greeting, then whatever else has happened, one
 * thing at a time, and when there is nothing: one new thing a night, and then the weather.
 */
export function greeting(g: Game, who: number): string {
  const { night } = g.home, { cls } = g.ps, now = night * 8 + cls, first = met[who] !== now, own = night <= NPC_LINES[NPC_KEYS[who - 1]!].greet.length && greeted[who] !== now;
  met[who] = now;
  const news = (own && night > 1 && first) || !own ? remarkOf(g, who, own) : null;
  if (news) return tell(g, who, news);
  if (own) { greeted[who] = now; return (last[who] = npcGreeting(who, night, true, 0, cls)); }
  const thread = threaded === now ? null : threadOf(g, who);
  if (thread) { threaded = now; return tell(g, who, thread); }
  const talk = talked[who] === now ? null : talkOf(g, who);
  if (talk) { talked[who] = now; return tell(g, who, talk); }
  return (last[who] = pastime(who));
}
function tell(g: Game, who: number, r: Remark) { g.commands.said(r.key, r.mark); return (last[who] = r.line); }
/** Anything that can be said on any night, and not what was said a moment ago. */
function pastime(who: number): string {
  const { again, idle } = NPC_LINES[NPC_KEYS[who - 1]!], many = again.length + idle.length, at = (k: number) => (k % many < again.length ? again[k % many]! : idle[(k % many) - again.length]!);
  n += 3; // Three and the ten or eleven there are have nothing in common, so all of them come round.
  return at(n) === last[who] ? at(++n) : at(n);
}
export function says(who: number, m: NpcMoment): string {
  let line = npcLine(who, m, n++);
  if (line === last[who]) line = npcLine(who, m, n++);
  return (last[who] = line);
}

/** How many nights had been begun, by all of them, when she last told one: one evening a night, however far behind she is. */
let toldOn = 0;
export function heard(g: Game) { toldOn = nightsBegun(g.home); g.commands.heard(); }
/** What Ida has to say tonight, or null when it has been said. */
export function evening(g: Game): readonly EveningLine[] | null {
  const { told } = g.home, night = nightsBegun(g.home);
  if (told === 0 && night === 1) toldOn = 0;
  return told < night && toldOn !== night ? idaEvening(told, g.ps.cls) : null;
}
