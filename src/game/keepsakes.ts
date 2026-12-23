/**
 * What a keepsake is made of: rolling one, its words, its score, and what the merchants ask for it.
 * Nothing here knows about the floor, the bag or the shop. Building an item allocates a little; it happens a few dozen
 * times in a run and never as part of the steady loop.
 */
import type { Rng } from '../core/math.ts';
import { CHANGE, STRENGTHEN, TRADE } from './data/home.ts';
import { AFFIX_VALUE, EFFECT_SCORE, ROLL, SECOND_AFFIX, SLOT_AFFIXES, SLOT_IDS, SLOT_SHARE, SLOT_STAT } from './data/items.ts';
import { ASKED_GIFTS, COMPANY_GIFTS, NOTICE_GIFTS } from './data/askedgifts.ts';
import { JOB_GIFTS } from './data/jobgifts.ts';
import { BELOVED, FIND_IDS, fond, SET_IDS, SETS, type FindId, type SetId } from './data/finds.ts';
import type { Affix, Game, Item } from './game.ts';
import { CLASS_KEYS, Rarity } from './ids.ts';
import { SET_TEXT } from './words/finds.ts';
export { findItem };
import { AFFIXES, BELONGINGS, CHERISHED, ITEMS, findItem, keptName, type AffixId, type CherishedItem, type ItemBase } from './text.ts';

/** Whole numbers from 20 up, one place after the point below: so that a step of 8% can always be seen. */
const neat = (v: number) => (v < 20 ? Math.round(v * 10) / 10 : Math.round(v));
/** What is rolled is whole unless it is very small. */
const rolled = (v: number) => (v < 5 ? Math.max(0.5, neat(v)) : Math.round(v));
const share = (slot: number) => SLOT_SHARE[slot] ?? 1;

const middle = (id: AffixId, slot: number, level: number) => { const v = AFFIX_VALUE[id]; return (v.base + v.perLevel * (level - 1)) * share(slot); };
/** The least and the most that a line can start with. Saves are held to it. */
export const leastOf = (id: AffixId, slot: number, level: number) => rolled(middle(id, slot, level) * ROLL.low);
export const mostOf = (id: AffixId, slot: number, level: number) => rolled(middle(id, slot, level) * ROLL.high);

/** The first number of a line, before any strengthening. */
export const rollValue = (rng: Rng, id: AffixId, slot: number, level: number) => rolled(middle(id, slot, level) * rng.range(ROLL.low, ROLL.high));

/** A first number after `steps` steps. */
export const strengthened = (first: number, steps: number) => (steps > 0 ? neat(first * (1 + STRENGTHEN.share * Math.min(steps, STRENGTHEN.well) + STRENGTHEN.slow * Math.max(0, steps - STRENGTHEN.well))) : first);

const line = (stat: AffixId, first: number, steps: number, better = 1): Affix => { const value = better === 1 ? strengthened(first, steps) : neat(strengthened(first, steps) * better); return { stat, value, text: AFFIXES[stat].stat.replace('#', String(value)) }; };

/** How many coats of wax its lines have in them: a heavy one is always one ahead. */
const coatsOf = (steps: number, heavy: boolean) => (heavy ? steps + 1 : steps);

const scoreOf = (affixes: readonly Affix[], effect: string | null, worth = 1) =>
  Math.max(1, Math.round(affixes.reduce((s, a) => s + a.value * AFFIX_VALUE[a.stat as AffixId].weight, 0) + (effect ? EFFECT_SCORE * worth : 0)));

const isCherished = (b: ItemBase): b is CherishedItem => 'effect' in b;
export const slotOf = (b: ItemBase) => SLOT_IDS.indexOf(b.slot);

/** ClassId of the only one who can use it, or -1 for everybody. */
export const classOf = (b: ItemBase) => (b.for === undefined ? -1 : CLASS_KEYS.indexOf(b.for));
/** Whether somebody of this class can wear it. */
export const fits = (it: { readonly cls: number }, cls: number) => it.cls < 0 || it.cls === cls;
const suits = (b: ItemBase, cls: number) => b.for === undefined || b.for === CLASS_KEYS[cls];
/** Everything plain or kept, and everything cherished, that a class can find. The same list each time it is asked for. */
const FINDS: (readonly ItemBase[])[] = CLASS_KEYS.map((_, c) => ITEMS.filter((b) => suits(b, c)));
const TREASURES: (readonly CherishedItem[])[] = CLASS_KEYS.map((_, c) => CHERISHED.filter((b) => suits(b, c) && !JOB_GIFTS.includes(b.id) && !ASKED_GIFTS.includes(b.id) && !COMPANY_GIFTS.includes(b.id) && !NOTICE_GIFTS.includes(b.id)));
export const findsOf = (cls: number) => FINDS[cls] ?? FINDS[0]!;
export const treasuresOf = (cls: number) => TREASURES[cls] ?? TREASURES[0]!;

/** The first 24 finds can come as beloved things: their effects have a strength to grow. */
export const canBeLoved = (b: ItemBase) => isCherished(b) && FIND_IDS.includes(b.effect as FindId);
/** How strong its effect is: 1, or what a beloved thing has become. */
export const worthOf = (it: Item) => (it.rarity === Rarity.Beloved ? BELOVED.stronger * fond(it.count) : 1);

/** Somebody whose things may be found: what three of them do, in words, and what the four are called. */
export interface Belongings { readonly id: SetId; readonly name: string; readonly under: string; /** What two, three and four of them worn do. */ readonly lines: readonly { readonly n: 2 | 3 | 4; readonly text: string }[]; readonly things: readonly ItemBase[] }
const PEOPLE = Object.fromEntries(SET_IDS.map((id): [SetId, Belongings] => { const t = SET_TEXT[id]; return [id, { id, name: t.whose, under: t.under, lines: [{ n: 2, text: t.two }, { n: 3, text: t.three }, { n: 4, text: t.four }], things: BELONGINGS.filter((b) => b.of === id) }]; })) as Record<SetId, Belongings>;
/** Whose it was and what their things do together, for the sheet; null for everything else. */
export const setOf = (it: { readonly of: SetId | null }): Belongings | null => (it.of ? PEOPLE[it.of] : null);
/** How many of somebody's things are worn. */
export function wornOf(g: Game, set: SetId): number { let n = 0; const { equipped } = g.ps; for (let i = 0; i < equipped.length; i++) if (equipped[i]?.of === set) n++; return n; }
/** What two of them worn add to her stats. */
export const pairOf = (set: SetId) => SETS[set].two;
export { BELONGINGS };

/** The number of the last thing made. */
let made = 0;
/** Puts an item together from what makes it that one: also how a save is read. Name, texts and score follow from it. */
export function buildItem(base: ItemBase, level: number, stats: readonly AffixId[], first: number[], steps = 0, changed = 0, count = -1, dense = false): Item {
  const special = isCherished(base) ? base : null, heavy = dense && special !== null, beloved = count >= 0 && special !== null && canBeLoved(special), affixes = stats.map((s, i) => line(s, first[i]!, coatsOf(steps, heavy), beloved ? fond(count) : 1));
  const rarity = beloved ? Rarity.Beloved : special ? Rarity.Cherished : stats.length > 1 ? Rarity.Kept : Rarity.Plain;
  return {
    name: rarity === Rarity.Kept && !base.of ? keptName(base.name, stats[1]!, stats[2]) : base.name, slot: slotOf(base), rarity, level, line: base.flavour,
    affixes, effect: special ? special.effect : null, effectText: special ? special.effectText : '', score: scoreOf(affixes, special ? special.effect : null, beloved ? BELOVED.stronger * fond(count) : 1), base: base.id, cls: classOf(base), uid: ++made, steps, changed, first, count: beloved ? count : 0, of: base.of ?? null, heavy, lent: false,
  };
}

/** Rolls a plain, kept, cherished or beloved one of a base. */
export function rollItem(rng: Rng, base: ItemBase, rarity: number, level: number): Item {
  const slot = slotOf(base), stats: AffixId[] = [SLOT_STAT[slot]!];
  if (rarity > Rarity.Plain) {
    const pool = SLOT_AFFIXES[slot]!, a = rng.int(0, pool.length);
    stats.push(pool[a]!);
    if (rarity === Rarity.Beloved || (rarity === Rarity.Kept && rng.chance(SECOND_AFFIX))) stats.push(pool[(a + rng.int(1, pool.length)) % pool.length]!);
  }
  return buildItem(base, level, stats, stats.map((s) => rollValue(rng, s, slot, level)), 0, 0, rarity === Rarity.Beloved ? 0 : -1);
}

/** Makes a cherished thing a heavy one (HEAVY.coat); anything else stays what it is. */
export function makeHeavy(it: Item): Item { if (it.rarity >= Rarity.Cherished && !it.heavy) { it.heavy = true; rewrite(it); } return it; }

/** Whether there is anything to find for a slot. */
export const hasBases = (slot: number) => ITEMS.some((b) => b.slot === SLOT_IDS[slot]);
export const cherishedIndex = (id: string) => CHERISHED.findIndex((c) => c.id === id);

/** Works the words and the score of an item out again after its lines changed. */
function rewrite(it: Item) {
  const base = findItem(it.base), better = it.rarity === Rarity.Beloved ? fond(it.count) : 1;
  for (let i = 0; i < it.affixes.length; i++) it.affixes[i] = line(it.affixes[i]!.stat as AffixId, it.first[i]!, coatsOf(it.steps, it.heavy), better);
  if (base && it.rarity === Rarity.Kept && !it.of) it.name = keptName(base.name, it.affixes[1]!.stat as AffixId, it.affixes[2]?.stat as AffixId | undefined);
  it.score = scoreOf(it.affixes, it.effect, worthOf(it));
}
/** One more finished with a beloved thing on. True when that has made it better: its lines are written again, and refreshStats is due. */
export function remember(it: Item): boolean {
  if (it.rarity !== Rarity.Beloved || it.count >= BELOVED.each * BELOVED.most) return false;
  if (++it.count % BELOVED.each !== 0) return false;
  rewrite(it); // alloc-ok: once in a hundred of the dead
  return true;
}

// ------------------------------------------------------------------------------------------ prices

/** What a Straight Face takes off every price: a share, set by refreshStats (player/state.ts) for whoever is out. */
export const haggle = { off: 0, /** And off a coat of wax alone: Maud's bigger pot. */ wax: 0 };
/** Pennies she gets for it. */
export const sellPrice = (it: Item) => Math.max(1, Math.floor(it.score * TRADE.sell));
/** Pennies it costs on the shelf. */
export const buyPrice = (it: Item) => Math.max(1, Math.ceil(it.score * TRADE.buy * (1 - haggle.off)));
/** Pennies for the next step, or 0 when it can take no more. */
export const strengthenPrice = (it: Item) => (it.steps >= STRENGTHEN.steps ? 0 : Math.round(STRENGTHEN.first * share(it.slot) * STRENGTHEN.more ** Math.min(it.steps, STRENGTHEN.well) * STRENGTHEN.slowMore ** Math.max(0, it.steps - STRENGTHEN.well) * (1 - haggle.off) * (1 - haggle.wax)));
/** Pennies for another line in place of one, or 0 when it has none that can go. */
export const changePrice = (it: Item) => (it.affixes.length < 2 ? 0 : Math.round((CHANGE.cost + CHANGE.more * it.changed) * share(it.slot) * (1 - haggle.off)));
/** The first line is what the slot always gives, so it stays. */
export const canChange = (it: Item, line: number) => line >= 1 && line < it.affixes.length && lineChoices(it).length > 0;
/** What Maud may put there instead: whatever else the slot can have and this thing has not. */
export const lineChoices = (it: Item): AffixId[] => (SLOT_AFFIXES[it.slot] ?? []).filter((s) => !it.affixes.some((a) => a.stat === s));

/** Its lines as they would read after one more step, for the page that asks for the money. */
export const afterStrengthen = (it: Item): Affix[] => it.affixes.map((a, i) => line(a.stat as AffixId, it.first[i]!, coatsOf(it.steps + 1, it.heavy), it.rarity === Rarity.Beloved ? fond(it.count) : 1));

export function strengthenItem(it: Item) { it.steps++; rewrite(it); }
export function changeLine(rng: Rng, it: Item, at: number) {
  const pool = lineChoices(it), stat = pool[rng.int(0, pool.length)]!;
  it.first[at] = rollValue(rng, stat, it.slot, it.level);
  it.affixes[at] = { stat, value: 0, text: '' };
  it.changed++;
  rewrite(it);
}
