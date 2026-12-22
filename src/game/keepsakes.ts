/**
 * What a keepsake is made of: rolling one, its words, its score, and what the merchants ask for it.
 * Nothing here knows about the floor, the bag or the shop. Building an item allocates a little; it happens a few dozen
 * times in a run and never as part of the steady loop.
 */
import type { Rng } from '../core/math.ts';
import { CHANGE, STRENGTHEN, TRADE } from './data/home.ts';
import { AFFIX_VALUE, EFFECT_SCORE, ROLL, SECOND_AFFIX, SLOT_AFFIXES, SLOT_IDS, SLOT_SHARE, SLOT_STAT } from './data/items.ts';
import type { Affix, Item } from './game.ts';
import { CLASS_KEYS, Rarity } from './ids.ts';
import { AFFIXES, CHERISHED, ITEMS, findItem, keptName, type AffixId, type CherishedItem, type ItemBase } from './text.ts';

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
export const strengthened = (first: number, steps: number) => (steps > 0 ? neat(first * (1 + STRENGTHEN.share * steps)) : first);

const line = (stat: AffixId, first: number, steps: number): Affix => { const value = strengthened(first, steps); return { stat, value, text: AFFIXES[stat].stat.replace('#', String(value)) }; };

const scoreOf = (affixes: readonly Affix[], effect: string | null) =>
  Math.max(1, Math.round(affixes.reduce((s, a) => s + a.value * AFFIX_VALUE[a.stat as AffixId].weight, 0) + (effect ? EFFECT_SCORE : 0)));

const isCherished = (b: ItemBase): b is CherishedItem => 'effect' in b;
export const slotOf = (b: ItemBase) => SLOT_IDS.indexOf(b.slot);

/** ClassId of the only one who can use it, or -1 for everybody. */
export const classOf = (b: ItemBase) => (b.for === undefined ? -1 : CLASS_KEYS.indexOf(b.for));
/** Whether somebody of this class can wear it. */
export const fits = (it: { readonly cls: number }, cls: number) => it.cls < 0 || it.cls === cls;
const suits = (b: ItemBase, cls: number) => b.for === undefined || b.for === CLASS_KEYS[cls];
/** Everything plain or kept, and everything cherished, that a class can find. The same list each time it is asked for. */
const FINDS: (readonly ItemBase[])[] = CLASS_KEYS.map((_, c) => ITEMS.filter((b) => suits(b, c)));
const TREASURES: (readonly CherishedItem[])[] = CLASS_KEYS.map((_, c) => CHERISHED.filter((b) => suits(b, c)));
export const findsOf = (cls: number) => FINDS[cls] ?? FINDS[0]!;
export const treasuresOf = (cls: number) => TREASURES[cls] ?? TREASURES[0]!;

/** The number of the last thing made. */
let made = 0;
/** Puts an item together from what makes it that one: also how a save is read. Name, texts and score follow from it. */
export function buildItem(base: ItemBase, level: number, stats: readonly AffixId[], first: number[], steps = 0, changed = 0): Item {
  const affixes = stats.map((s, i) => line(s, first[i]!, steps)), special = isCherished(base) ? base : null;
  const rarity = special ? Rarity.Cherished : stats.length > 1 ? Rarity.Kept : Rarity.Plain;
  return {
    name: rarity === Rarity.Kept ? keptName(base.name, stats[1]!, stats[2]) : base.name, slot: slotOf(base), rarity, level, line: base.flavour,
    affixes, effect: special ? special.effect : null, effectText: special ? special.effectText : '', score: scoreOf(affixes, special ? special.effect : null), base: base.id, cls: classOf(base), uid: ++made, steps, changed, first,
  };
}

/** Rolls a plain, kept or cherished one of a base. */
export function rollItem(rng: Rng, base: ItemBase, rarity: number, level: number): Item {
  const slot = slotOf(base), stats: AffixId[] = [SLOT_STAT[slot]!];
  if (rarity > Rarity.Plain) {
    const pool = SLOT_AFFIXES[slot]!, a = rng.int(0, pool.length);
    stats.push(pool[a]!);
    if (rarity === Rarity.Kept && rng.chance(SECOND_AFFIX)) stats.push(pool[(a + rng.int(1, pool.length)) % pool.length]!);
  }
  return buildItem(base, level, stats, stats.map((s) => rollValue(rng, s, slot, level)));
}

/** Whether there is anything to find for a slot. */
export const hasBases = (slot: number) => ITEMS.some((b) => b.slot === SLOT_IDS[slot]);
export const cherishedIndex = (id: string) => CHERISHED.findIndex((c) => c.id === id);

/** Works the words and the score of an item out again after its lines changed. */
function rewrite(it: Item) {
  const base = findItem(it.base);
  for (let i = 0; i < it.affixes.length; i++) it.affixes[i] = line(it.affixes[i]!.stat as AffixId, it.first[i]!, it.steps);
  if (base && it.rarity === Rarity.Kept) it.name = keptName(base.name, it.affixes[1]!.stat as AffixId, it.affixes[2]?.stat as AffixId | undefined);
  it.score = scoreOf(it.affixes, it.effect);
}

// ------------------------------------------------------------------------------------------ prices

/** What a Straight Face takes off every price: a share, set by refreshStats (player/state.ts) for whoever is out. */
export const haggle = { off: 0 };
/** Pennies she gets for it. */
export const sellPrice = (it: Item) => Math.max(1, Math.floor(it.score * TRADE.sell));
/** Pennies it costs on the shelf. */
export const buyPrice = (it: Item) => Math.max(1, Math.ceil(it.score * TRADE.buy * (1 - haggle.off)));
/** Pennies for the next step, or 0 when it can take no more. */
export const strengthenPrice = (it: Item) => (it.steps >= STRENGTHEN.steps ? 0 : Math.round(STRENGTHEN.first * share(it.slot) * STRENGTHEN.more ** it.steps * (1 - haggle.off)));
/** Pennies for another line in place of one, or 0 when it has none that can go. */
export const changePrice = (it: Item) => (it.affixes.length < 2 ? 0 : Math.round((CHANGE.cost + CHANGE.more * it.changed) * share(it.slot) * (1 - haggle.off)));
/** The first line is what the slot always gives, so it stays. */
export const canChange = (it: Item, line: number) => line >= 1 && line < it.affixes.length && lineChoices(it).length > 0;
/** What Maud may put there instead: whatever else the slot can have and this thing has not. */
export const lineChoices = (it: Item): AffixId[] => (SLOT_AFFIXES[it.slot] ?? []).filter((s) => !it.affixes.some((a) => a.stat === s));

/** Its lines as they would read after one more step, for the page that asks for the money. */
export const afterStrengthen = (it: Item): Affix[] => it.affixes.map((a, i) => line(a.stat as AffixId, it.first[i]!, it.steps + 1));

export function strengthenItem(it: Item) { it.steps++; rewrite(it); }
export function changeLine(rng: Rng, it: Item, at: number) {
  const pool = lineChoices(it), stat = pool[rng.int(0, pool.length)]!;
  it.first[at] = rollValue(rng, stat, it.slot, it.level);
  it.affixes[at] = { stat, value: 0, text: '' };
  it.changed++;
  rewrite(it);
}
