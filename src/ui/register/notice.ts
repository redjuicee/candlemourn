/** The leaf of the register about the Night of the Notice: how long it was held, by whoever was out, and who was last beside them. Made when the leaf is turned to. */
import '../nights/notice.css';
import { BEST_BY, HELD_BY, HELD_COUNT, LAST_BY, TOLD, TOLD_BY } from '../../game/data/notice.ts';
import type { Game } from '../../game/game.ts';
import { CLASSES } from '../../game/text.ts';
import { clock } from '../../game/words/jobs.ts';
import { LEAF as W, MORNING } from '../../game/words/notice.ts';
import { h } from '../dom.ts';
import { faceOf, heldName } from '../nights/noticebits.ts';

export const toldAny = (g: Game) => (g.home.register.counts[TOLD] ?? 0) > 0;
export const toldBy = (g: Game) => TOLD_BY.reduce((n, k) => n + ((g.home.register.counts[k] ?? 0) > 0 ? 1 : 0), 0);
export function noticeLeaf(g: Game): HTMLElement[] {
  const c = g.home.register.counts, told = c[TOLD] ?? 0, most = Math.max(1, ...BEST_BY.map((k) => c[k] ?? 0));
  const one = (cls: number) => {
    const n = c[TOLD_BY[cls]!] ?? 0, best = c[BEST_BY[cls]!] ?? 0, bits = c[LAST_BY[cls]!] ?? 0, held = (c[HELD_BY[cls]!] ?? 0) - 1, face = h('i', 'face'); face.style.backgroundImage = faceOf(cls);
    const beside = CLASSES.filter((_k, i) => i !== cls && (bits & (1 << i)) !== 0).map((k) => k.name).join(', '), wax = h('i'); wax.style.transform = `scaleX(${best / most})`;
    return h('div', `nl${n ? '' : ' later'}`, h('span', 'round', face), h('div', '', h('b', '', CLASSES[cls]!.name, ...(n > 0 ? [h('small', '', n === 1 ? W.times[1] : W.times[2].replace('#', String(n)))] : [])), n ? h('span', 'wax', wax) : h('em', '', W.never), ...(n && beside ? [h('em', '', `${W.beside}: ${beside}.`)] : []), ...(n && held >= 0 && held < HELD_COUNT ? [h('em', '', `${MORNING.last}: ${heldName(cls, held)}.`)] : [])), h('strong', '', n ? clock(best) : ''));
  };
  return [h('p', 'sum2', `${told === 0 ? W.told[0] : told === 1 ? W.told[1] : W.told[2].replace('#', String(told))}. ${W.longest}:`), h('div', 'nosix', ...CLASSES.map((_k, i) => one(i))), h('p', 'nounder', W.under)];
}
