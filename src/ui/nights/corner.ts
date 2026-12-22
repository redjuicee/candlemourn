/** The corner with the round map and what stands under it: whatever is written over the hall keeps clear of it. Measured only when something in it has changed. */
import type { Game } from '../../game/game.ts';
import { onResize, screen } from '../dom.ts';

/** Its left edge and its foot, in pixels of the window. */
export const corner = { left: 1e9, foot: 0 };
let el: Element | null = null, version = -1, depth = -1, place = '', inside = false, soon = 2;
export function watchCorner(map: Element) { el = map; soon = 2; onResize(() => { soon = 2; }); }
/** Every frame. What has changed is there to be measured a frame later. */
export function seeCorner(g: Game) {
  const { run, level, home } = g;
  if (run.version !== version || run.depth !== depth || level.place !== place || home.inside !== inside) { version = run.version; depth = run.depth; place = level.place; inside = home.inside; soon = 2; }
  if (soon > 0 && --soon === 0) measureCorner();
}
function measureCorner() { const r = el?.getBoundingClientRect(); corner.left = r && r.width > 0 ? r.left - 8 * screen.unit : 1e9; corner.foot = r ? r.bottom + 8 * screen.unit : 0; }
