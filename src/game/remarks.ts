/**
 * What the four of the house have to say about what has happened (words/house.ts), and when. Nothing here changes anything: a page asks
 * for a remark, shows it, and tells the game with `commands.said(key, mark)` that it has been said.
 *
 * What has been said is kept among the numbers of the register, `said.<topic>.<who>`: for something that happens once, how many of the
 * lines have been told; for something that happens again and again (`again`), up to which time of it. Those belong to all four together:
 * when one of them has remarked on it, the others let it be.
 */
import { BY_CLASS, C } from './data/deeds.ts';
import { SET_IDS } from './data/finds.ts';
import type { Game } from './game.ts';
import { CLASS_KEYS, Rarity } from './ids.ts';
import { wornOf } from './keepsakes.ts';
import { NPC_KEYS } from './text.ts';
import { REMARKS, THREAD_NIGHTS, THREADS, type RemarkId } from './words/house.ts';
import { LETTERS, STORY } from './words/letters.ts';

export interface Remark { readonly line: string; /** For commands.said. */ readonly key: number; readonly mark: number }
interface Topic {
  readonly id: RemarkId;
  /** 0 when there is nothing to say about it. `again`: goes up each time it happens. */
  readonly mark: (g: Game) => number; readonly again?: true;
  /** It is said before the greeting of the night. */
  readonly news?: true;
}
const counted = (g: Game, id: string) => g.home.register.counts[id] ?? 0;
const met = (g: Game, area: number, ...dead: string[]) => (g.home.candles[area]! > 0 || (g.run.area === area && g.level.lampsLit > 0) || dead.some((d) => counted(g, `kill.${d}`) > 0) ? 1 : 0);
/** Whether she went out on this night of hers or the one before. */
const wasOut = (g: Game) => { const at = counted(g, C.wentOut); return at % 10 === g.ps.cls && at > 0 && Math.floor(at / 10) >= g.home.night - 1; };
/** So many of the well-remembered between two words about one. */
const REMEMBERED = 5;

/** The first that has something to say is said. */
export const TOPICS: readonly Topic[] = [
  { id: 'three', news: true, mark: (g) => (g.home.candles.every((n) => n > 0) ? 1 : 0) },
  { id: 'harvey', news: true, mark: (g) => g.home.candles[2]! },
  { id: 'hester', news: true, mark: (g) => g.home.candles[1]! },
  { id: 'field', news: true, mark: (g) => met(g, 2, 'gleaner', 'crowman', 'mower') },
  { id: 'weir', news: true, mark: (g) => met(g, 1, 'drowned', 'eelwife', 'lockman') },
  { id: 'beaten', again: true, mark: (g) => (wasOut(g) ? counted(g, 'deaths') : 0) },
  { id: 'thursday', mark: (g) => (counted(g, 'letters') >= LETTERS.length ? 1 : 0) },
  { id: 'letters', mark: (g) => (counted(g, 'letters') >= STORY ? 1 : 0) },
  { id: 'letter', again: true, mark: (g) => Math.min(LETTERS.length, counted(g, 'letters')) },
  { id: 'sitting', again: true, mark: (g) => (g.run.depth === 0 ? counted(g, 'sittings') : 0) },
  ...SET_IDS.map((s): Topic => ({ id: `set.${s}`, mark: (g) => (wornOf(g, s) >= 4 ? 1 : 0) })),
  { id: 'beloved', mark: (g) => (g.ps.equipped.some((it) => it?.rarity === Rarity.Beloved) ? 1 : 0) },
  ...CLASS_KEYS.map((c, i): Topic => ({ id: `first.${c}`, mark: (g) => (i === g.ps.cls ? counted(g, BY_CLASS[i]!.candles) : 0) })),
  { id: 'remembered', again: true, mark: (g) => (g.home.tonight.led !== 0 ? Math.ceil(counted(g, 'remembered') / REMEMBERED) : 0) },
];
/** The numbers they are kept under, by Remark.key: the topics by NpcId - 1 (those that come again under the first of the four), then the threads by ClassId. */
export const SAID_IDS: readonly string[] = [...TOPICS.flatMap((t) => NPC_KEYS.map((who) => (t.again ? `said.${t.id}` : `said.${t.id}.${who}`))), ...CLASS_KEYS.map((c) => `said.thread.${c}`)];
const THREAD_AT = TOPICS.length * NPC_KEYS.length;

/** What `who` (NpcId) has to say, or null. `news`: only what will not wait until the greeting has been said. */
export function remarkOf(g: Game, who: number, news = false): Remark | null {
  const by = NPC_KEYS[who - 1];
  if (by === undefined) return null;
  for (let i = 0; i < TOPICS.length; i++) {
    const t = TOPICS[i]!, lines = REMARKS[t.id][by];
    if (!lines || (news && !t.news)) continue;
    const mark = t.mark(g), key = i * NPC_KEYS.length + who - 1, said = counted(g, SAID_IDS[key]!);
    if (t.again ? mark > said : mark > 0 && said < lines.length) return t.again ? { line: lines[(mark - 1) % lines.length]!, key, mark } : { line: lines[said]!, key, mark: said + 1 };
  }
  return null;
}
/** The next line of the thread of whoever is out, when it is due and `who` is the one who tells it. */
export function threadOf(g: Game, who: number): Remark | null {
  const { cls } = g.ps, t = THREADS[cls]!, key = THREAD_AT + cls, said = counted(g, SAID_IDS[key]!);
  return NPC_KEYS[who - 1] === t.who && said < t.lines.length && g.home.night >= THREAD_NIGHTS[said]! ? { line: t.lines[said]!, key, mark: said + 1 } : null;
}
/** It has been said. False when there is no such thing. */
export function said(g: Game, key: number, mark: number): boolean {
  const id = SAID_IDS[key], { counts } = g.home.register;
  if (id === undefined || !Number.isInteger(mark) || mark <= (counts[id] ?? 0)) return false;
  counts[id] = mark; g.home.saveVersion++;
  return true;
}
