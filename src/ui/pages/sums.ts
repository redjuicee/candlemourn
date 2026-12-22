/** Her sums, and what they would be with something else on. Same arithmetic as refreshStats in game/player/state.ts. */
import type { Game, Item } from '../../game/game.ts';
import { Health } from '../../game/components.ts';
import { AFFIX_IDS, STAT_CAP } from '../../game/data/items.ts';
import type { AffixId } from '../../game/text.ts';

/** In the order they are read: what keeps her up, what she does, the rest. */
export const SHOWN: readonly AffixId[] = ['health', 'armour', 'damage', 'fire', 'critical', 'flameMax', 'flameGain', 'cooldown', 'speed', 'light', 'chrism'];

const now = new Float32Array(AFFIX_IDS.length), then = new Float32Array(AFFIX_IDS.length);
function add(into: Float32Array, worn: readonly (Item | null)[], slot: number, instead: Item | null | undefined) {
  into.fill(0);
  for (let s = 0; s < worn.length; s++) {
    const it = s === slot && instead !== undefined ? instead : worn[s];
    if (it) for (const a of it.affixes) { const k = AFFIX_IDS.indexOf(a.stat as AffixId); if (k >= 0) into[k] = into[k]! + a.value; }
  }
  AFFIX_IDS.forEach((id, k) => { const cap = STAT_CAP[id]; if (cap !== undefined && into[k]! > cap) into[k] = cap; });
}
/** The figure as it stands, and how far it would move with `instead` in `slot` (undefined: no change). */
export function sums(g: Game, slot = -1, instead?: Item | null) {
  add(now, g.ps.equipped, -1, undefined); add(then, g.ps.equipped, slot, instead);
  return (id: AffixId) => { const k = AFFIX_IDS.indexOf(id); return { now: now[k]!, by: then[k]! - now[k]! }; };
}
/** Written the way she would say it. */
export function said(g: Game, id: AffixId, v: number): string {
  const n = Math.round(v * 10) / 10;
  switch (id) {
    case 'health': return String(Math.round(Health.max[g.player] ?? 0));
    case 'flameMax': return String(Math.round(g.ps.flameMax));
    case 'armour': return n ? `\u2212${n}%` : '0%';
    case 'cooldown': return n ? `${n}% sooner` : 'on time';
    default: return n ? `+${n}%` : '0%';
  }
}
/** A line of a keepsake without its number, for the pot. */
export const shown = (n: number) => (Number.isInteger(n) || Math.abs(n) >= 10 ? String(Math.round(n)) : n.toFixed(1));
