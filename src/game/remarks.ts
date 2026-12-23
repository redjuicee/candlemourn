/**
 * What the four of the house have to say about what has happened (words/house.ts), and when. Nothing here changes anything: a page asks
 * for a remark, shows it, and tells the game with `commands.said(key, mark)` that it has been said.
 *
 * What has been said is kept among the numbers of the register, `said.<topic>.<who>`: for something that happens once, how many of the
 * lines have been told; for something that happens again and again (`again`), up to which time of it. Those belong to all four together:
 * when one of them has remarked on it, the others let it be.
 */
import { nightMark, PAID, timesFound } from './askedafter.ts';
import { ASKED } from './data/asked.ts';
import { DOG } from './data/farthing.ts';
import { allThree, isNew } from './areas.ts';
import { BY_CLASS, C } from './data/deeds.ts';
import { SET_IDS } from './data/finds.ts';
import { MEND_AT, MEND_IDS } from './data/house.ts';
import { HEAVY, HEAVY_IDS } from './data/nights.ts';
import type { Game } from './game.ts';
import { AreaId, CLASS_KEYS, Rarity } from './ids.ts';
import { wornOf } from './keepsakes.ts';
import { CANDLE_IDS } from './register.ts';
import { stands } from './mending.ts';
import { NPC_KEYS, type NpcKey } from './text.ts';
import { REMARKS, THREAD_NIGHTS, THREADS, type RemarkId, type WrittenId } from './words/house.ts';
import { ASKED_TEXT } from './words/asked.ts';
import { MENDED_SAID } from './words/mended.ts';
import { LETTERS, STORY } from './words/letters.ts';

/** By place in MEND_IDS: who says it. */
const OWNERS = MEND_AT.map((m) => NPC_KEYS[m.who - 1]!);
export interface Remark { readonly line: string; /** For commands.said. */ readonly key: number; readonly mark: number }
interface Topic {
  readonly id: RemarkId;
  /** 0 when there is nothing to say about it. `again`: goes up each time it happens. */
  readonly mark: (g: Game) => number; readonly again?: true;
  /** It is said before the greeting of the night. */
  readonly news?: true;
  /** The second line waits until the mark is two, and so on. */
  readonly steps?: true;
  /** Only talk: talkOf gives it, when there is nothing else, and a page asks for that once a night. */
  readonly talk?: true;
}
const counted = (g: Game, id: string) => g.home.register.counts[id] ?? 0;
const met = (g: Game, area: number, ...dead: string[]) => (g.home.candles[area]! > 0 || (g.run.area === area && g.level.lampsLit > 0) || dead.some((d) => counted(g, `kill.${d}`) > 0) ? 1 : 0);
/** Whether she went out on this night of hers or the one before. */
const wasOut = (g: Game) => { const at = counted(g, C.wentOut); return at % 10 === g.ps.cls && at > 0 && Math.floor(at / 10) >= g.home.night - 1 && Math.floor(at / 10) <= g.home.night; };
/** Which line of three it is, by the three numbers it takes. */
const step = (n: number, a: number, b: number, c: number) => (n >= c ? 3 : n >= b ? 2 : n >= a ? 1 : 0);
/** The most that has been on the scale when a candle was put out, and the most coats on anything she wears. */
const heaviest = (g: Game) => { for (let n = HEAVY.most; n > 0; n--) if (counted(g, HEAVY_IDS[n]!) > 0) return n; return 0; };
const thickest = (g: Game) => { let n = 0; for (const it of g.ps.equipped) if (it && it.steps > n) n = it.steps; return n; };
/** Whoever keeps the candle there has met her before (enemies/again.ts), and she has come home and can be asked. */
const known = (area: number) => (g: Game) => (counted(g, CANDLE_IDS[area]!) >= 2 ? 1 : 0);
/** Talk begins on `night`, and there is more of that kind every third night after it. */
const from = (night: number) => (g: Game) => Math.max(0, Math.floor((g.home.night - night) / 3) + 1);
/** So many of the well-remembered between two words about one. */
const REMEMBERED = 5;

/** The first that has something to say is said. */
export const TOPICS: readonly Topic[] = [
  { id: 'three', news: true, mark: (g) => (allThree(g.home.candles) ? 1 : 0) },
  { id: 'perrin', news: true, mark: (g) => g.home.candles[AreaId.Snow] ?? 0 },
  { id: 'allbright', news: true, mark: (g) => g.home.candles[3] ?? 0 },
  { id: 'harvey', news: true, mark: (g) => g.home.candles[2]! },
  { id: 'hester', news: true, mark: (g) => g.home.candles[1]! },
  { id: 'snow', news: true, mark: (g) => met(g, AreaId.Snow, 'neighbour', 'lamplighter', 'coalman', 'goose') },
  { id: 'thaw', news: true, mark: (g) => (isNew(g.home.candles, AreaId.Snow) && !met(g, AreaId.Snow, 'neighbour', 'lamplighter', 'coalman', 'goose') ? 1 : 0) },
  { id: 'school', news: true, mark: (g) => met(g, 3, 'monitor', 'slate', 'ferry_dog') },
  { id: 'field', news: true, mark: (g) => met(g, 2, 'gleaner', 'crowman', 'mower') },
  { id: 'weir', news: true, mark: (g) => met(g, 1, 'drowned', 'eelwife', 'lockman') },
  // What has been made better, on the evenings after: two lines for each step that stands, from whoever has that corner.
  ...MEND_IDS.map((m, i): Topic => ({ id: `mended.${m}`, news: true, steps: true, mark: (g) => 2 * stands(g, i) })),
  // Whoever brought somebody up says how it was taken, the evening after they were found (words/asked.ts).
  ...ASKED.map((a, i): Topic => ({ id: `asked.${a.id}`, news: true, mark: (g) => (timesFound(g.home.register.counts, i) > 0 && counted(g, PAID) !== nightMark(g) ? 1 : 0) })),
  { id: 'dog', mark: (g) => (counted(g, DOG.met) > 0 ? 1 : 0) }, { id: 'scarf', mark: (g) => (counted(g, DOG.scarves) > 0 ? 1 : 0) },
  { id: 'beaten', again: true, mark: (g) => (wasOut(g) ? counted(g, 'deaths') : 0) },
  { id: 'thursday', mark: (g) => (counted(g, 'letters') >= LETTERS.length ? 1 : 0) },
  { id: 'letters', mark: (g) => (counted(g, 'letters') >= STORY ? 1 : 0) },
  { id: 'letter', again: true, mark: (g) => Math.min(LETTERS.length, counted(g, 'letters')) },
  { id: 'sitting', again: true, mark: (g) => (g.run.depth === 0 ? counted(g, 'sittings') : 0) },
  ...SET_IDS.map((s): Topic => ({ id: `set.${s}`, mark: (g) => (wornOf(g, s) >= 4 ? 1 : 0) })),
  { id: 'beloved', mark: (g) => (g.ps.equipped.some((it) => it?.rarity === Rarity.Beloved) ? 1 : 0) },
  ...CLASS_KEYS.map((c, i): Topic => ({ id: `first.${c}`, mark: (g) => (i === g.ps.cls ? counted(g, BY_CLASS[i]!.candles) : 0) })),
  { id: 'remembered', again: true, mark: (g) => (g.home.tonight.led !== 0 ? Math.ceil(counted(g, 'remembered') / REMEMBERED) : 0) },
  { id: 'known.abbey', mark: known(0) }, { id: 'known.weir', mark: known(1) }, { id: 'known.field', mark: known(2) }, { id: 'known.school', mark: known(3) }, { id: 'known.snow', mark: (g) => (counted(g, 'candles.snow') >= 2 ? 1 : 0) },
  { id: 'heavy', steps: true, mark: (g) => step(heaviest(g), 1, 3, 5) },
  { id: 'coat', steps: true, mark: (g) => step(thickest(g), 6, 10, 15) },
  // Eight nights have a greeting of their own. After those: each other on the ninth, the weather on the tenth, a place on the eleventh, and round again.
  { id: 'others', talk: true, steps: true, mark: from(9) }, { id: 'weather', talk: true, steps: true, mark: from(10) }, { id: 'places', talk: true, steps: true, mark: from(11) },
];
/** The numbers they are kept under, by Remark.key: the topics by NpcId - 1 (those that come again under the first of the four), then the threads by ClassId. */
export const SAID_IDS: readonly string[] = [...TOPICS.flatMap((t) => NPC_KEYS.map((who) => (t.again ? `said.${t.id}` : `said.${t.id}.${who}`))), ...CLASS_KEYS.map((c) => `said.thread.${c}`)];
const THREAD_AT = TOPICS.length * NPC_KEYS.length;

/** What `who` (NpcId) has to say, or null. `news`: only what will not wait until the greeting has been said. */
export const remarkOf = (g: Game, who: number, news = false): Remark | null => first(g, who, news, false);
/** What `who` says when nothing has happened, or null: each other, the weather, the places. */
export const talkOf = (g: Game, who: number): Remark | null => first(g, who, false, true);
/** The lines about the house are kept with the rest of what is said of it (words/mended.ts). */
const MENDED_FROM = TOPICS.findIndex((t) => t.id === `mended.${MEND_IDS[0]}`);
const ASKED_FROM = TOPICS.findIndex((t) => t.id === `asked.${ASKED[0]!.id}`), ASKED_SAID: readonly (readonly string[])[] = ASKED_TEXT.map((t) => [t.after]);
function linesFor(id: RemarkId, by: NpcKey, i: number): readonly string[] | undefined { const m = i - MENDED_FROM, a = i - ASKED_FROM; if (a >= 0 && a < ASKED.length) return ASKED_TEXT[a]!.by === by ? ASKED_SAID[a] : undefined; return m >= 0 && m < MEND_IDS.length ? (OWNERS[m] === by ? MENDED_SAID[MEND_IDS[m]!] : undefined) : REMARKS[id as WrittenId][by]; }
function first(g: Game, who: number, news: boolean, talk: boolean): Remark | null {
  const by = NPC_KEYS[who - 1];
  if (by === undefined) return null;
  for (let i = 0; i < TOPICS.length; i++) {
    const t = TOPICS[i]!, lines = linesFor(t.id, by, i);
    if (!lines || (news && !t.news) || talk !== (t.talk === true)) continue;
    const mark = t.mark(g), key = i * NPC_KEYS.length + who - 1, said = counted(g, SAID_IDS[key]!);
    if (t.again ? mark > said : said < (t.steps ? Math.min(mark, lines.length) : mark > 0 ? lines.length : 0)) return t.again ? { line: lines[(mark - 1) % lines.length]!, key, mark } : { line: lines[said]!, key, mark: said + 1 };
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
