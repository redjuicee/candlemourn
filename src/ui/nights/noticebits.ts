/** What the pages of the Night of the Notice share: the name of a thing that may go, what it was for, and a picture of it. By Held (game/data/notice.ts). */
import { Held, isGift, isSkill } from '../../game/data/notice.ts';
import { CLASS_KEYS } from '../../game/ids.ts';
import { CLASSES, SKILL_PICTURES } from '../../game/text.ts';
import { GIFTS, PARTS, WAS_FOR } from '../../game/words/notice.ts';
import { skillPicture } from '../atlas.ts';
import { h, svg } from '../dom.ts';

export const heldName = (cls: number, k: number): string => (isSkill(k) ? CLASSES[cls]!.skills[k]!.name : isGift(k) ? GIFTS[k - Held.Gift]!.name : PARTS[k - Held.Numbers]!.name);
export const heldWas = (cls: number, k: number): string => (isSkill(k) ? WAS_FOR[cls]![k]! : isGift(k) ? GIFTS[k - Held.Gift]!.gone : PARTS[k - Held.Numbers]!.was);
/** A cup with a line in it, a folded plan, a luggage label, a shelf. */
const GLYPHS = [
  '<path d="M9 6h14v17a3 3 0 0 1-3 3h-8a3 3 0 0 1-3-3z"/><path d="M9 14h14M12 18h3M12 22h5"/>',
  '<path d="M4 8l8-3 8 3 8-3v19l-8 3-8-3-8 3zM12 5v19M20 8v19"/><path d="M7 14l3-2 5 6 4-5 5 3"/>',
  '<path d="M12 7h15v18H12l-8-9z"/><circle cx="11" cy="16" r="1.600"/><path d="M16 13h8M16 19h6"/>',
  '<path d="M3 20h26M5 20v4M27 20v4M7 20v-8h5v8M14 20V9h5v11M21 20v-6h4v6"/>',
] as const;
export function heldPicture(cls: number, k: number): HTMLElement {
  if (isSkill(k)) return h('span', 'npic', skillPicture(SKILL_PICTURES[cls]![k]!));
  if (isGift(k)) { const f = h('span', 'npic who'); f.style.backgroundImage = faceOf(k - Held.Gift); return f; } // alloc-ok: when two are held out
  return h('span', 'npic part', svg(`<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round">${GLYPHS[k - Held.Numbers]!}</svg>`)); // alloc-ok: when two are held out
}
export const faceOf = (cls: number) => `url(${import.meta.env.BASE_URL}assets/icons/who_${CLASS_KEYS[cls]}.webp)`; // alloc-ok: when somebody else stands there
