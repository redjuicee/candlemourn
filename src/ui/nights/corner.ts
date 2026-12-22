/** The corner with the round map and what stands under it: whatever is written over the hall keeps clear of it. */
import { onResize, screen } from '../dom.ts';

/** Its left edge and its foot, in pixels of the window. */
export const corner = { left: 1e9, foot: 0 };
/**
 * It is pinned to the window's corner, so only a new size of it or of the window moves its edges. The browser says when, right after it has laid the
 * page out and before it paints. Asking in the middle of a frame made it lay the whole page out for the answer: the longest frame of a night, when a lamp caught.
 */
export function watchCorner(map: Element) {
  const watch = new ResizeObserver(() => {
    const r = map.getBoundingClientRect(); corner.left = r.width > 0 ? r.left - 8 * screen.unit : 1e9; corner.foot = r.bottom + 8 * screen.unit;
  });
  watch.observe(map);
  // Asked anew it always answers once, even when only the window has changed.
  onResize(() => { watch.unobserve(map); watch.observe(map); });
}
