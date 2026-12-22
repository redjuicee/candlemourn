/**
 * Our own small pictures, drawn like block prints: solid shapes, a few cuts. `currentColor` is the
 * ink, `var(--hot)` is anything burning. Every one sits in a 48 by 48 square.
 */
const wrap = (inner: string) => `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const ink = 'fill="currentColor" stroke="none"';
const hot = 'fill="var(--hot)" stroke="none"';

export const ICON = {
  lamp: wrap(`<path ${hot} class="lamp-flame" d="M24 3c4 5 5.5 7.5 5.5 10.5S27 19 24 19s-5.5-2.5-5.5-5.5S20 8 24 3z"/><path ${ink} d="M12 21h24c0 6-4 9-9 9.7V40l6 4H15l6-4v-9.3c-5-.7-9-3.7-9-9.7z"/>`),
  tick: wrap(`<path d="M9 27c4 3 6 6 8 11C22 24 30 14 41 8" stroke-width="4"/>`),
  up: wrap(`<path ${ink} d="M24 8l16 18H30v14H18V26H8z"/>`),
  down: wrap(`<path ${ink} d="M24 40 8 22h10V8h12v14h10z"/>`),
  sack: wrap(`<path ${ink} d="M18 15 12 5l12 4 12-4-6 10c12 8 14 28-6 28S6 23 18 15z"/><path d="M17 17h14" stroke="var(--cut)" stroke-width="3"/>`),
} as const;
export type IconName = keyof typeof ICON;
