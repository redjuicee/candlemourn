/** Prices and coats. Stands in, word for word, for src/game/keepsakes.ts until that arrives. */
import type { Affix, Item } from '../../game/game.ts';
import { SLOT_AFFIXES } from '../../game/data/items.ts';
import { AFFIXES, type AffixId } from '../../game/text.ts';
export const STRENGTHEN = { share: 0.08, steps: 5, first: 90, more: 1.6 };
const neat = (v: number) => (v < 20 ? Math.round(v * 10) / 10 : Math.round(v));
const share = (slot: number) => (slot > 3 ? 0.5 : 1);
export const sellPrice = (it: Item) => Math.max(1, Math.floor(it.score * 0.5));
export const buyPrice = (it: Item) => Math.max(1, Math.ceil(it.score * 5));
export const strengthenPrice = (it: Item) => (it.steps >= STRENGTHEN.steps ? 0 : Math.round(STRENGTHEN.first * share(it.slot) * STRENGTHEN.more ** it.steps));
export const changePrice = (it: Item) => (it.affixes.length < 2 ? 0 : Math.round((120 + 60 * it.changed) * share(it.slot)));
const POOLS: AffixId[][] = [[], [], [], [], ['armour', 'light', 'cooldown', 'critical'], ['damage', 'fire', 'flameGain', 'armour'], ['armour', 'health', 'cooldown', 'flameMax'], ['fire', 'chrism', 'light', 'flameMax']];
export const lineChoices = (it: Item): AffixId[] => (SLOT_AFFIXES[it.slot] ?? POOLS[it.slot] ?? []).filter((s) => !it.affixes.some((a) => a.stat === s));
export const canChange = (it: Item, line: number) => line >= 1 && line < it.affixes.length && lineChoices(it).length > 0;
export const afterStrengthen = (it: Item): Affix[] => it.affixes.map((a, i) => { const value = neat((it.first[i] ?? a.value) * (1 + 0.08 * (it.steps + 1))); return { stat: a.stat, value, text: AFFIXES[a.stat as AffixId].stat.replace('#', String(value)) }; });
