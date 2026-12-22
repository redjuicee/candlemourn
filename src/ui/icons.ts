/**
 * Our own small pictures, drawn like block prints: solid shapes, a few cuts. `currentColor` is the
 * ink, `var(--hot)` is anything burning. Every one sits in a 48 by 48 square.
 */
const wrap = (inner: string) => `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const ink = 'fill="currentColor" stroke="none"';
const hot = 'fill="var(--hot)" stroke="none"';
const cut = 'stroke="var(--cut)" stroke-width="1.6"';

export const ICON = {
  /** The bladed snuffer at the end of a wide swing. */
  reap: wrap(`<path ${ink} d="M7 30C6 15 17 5 32 6c6 .5 10 3 12 6-9-3-18-1-24 5-5 5-7 10-7 15-2 1-5 0-6-2z"/><path ${cut} d="M12 24c2-7 7-12 14-14M16 26c2-4 5-8 9-10"/><path d="M20 42 34 19" stroke-width="3"/><path ${ink} d="M30.5 21.5l3-6 5.5 3.4-3.7 5.5z"/>`),
  /** A bolt with its fire behind it. */
  lance: wrap(`<path ${ink} d="M44 4 30 28l-4.5-5.5L20 18z"/><path ${cut} d="M38 10 27 20.5"/><path ${hot} d="M23 27c-1 6-8 7-9 12-3-1-4-3-4-5-2 2-3 5-2 9C3 38 3 30 9 26c4-3 8-2 10-6 1 3 3 5 4 7z"/><path d="M27 33l-6 8M33 32l-3 5" stroke-width="2"/>`),
  /** The sole of a boot, already leaving, with the floor alight. */
  wickstep: wrap(`<path ${ink} d="M28 5c6-3 12 0 13 6 1 5-2 8-3 12-1 3-4 4-7 3s-4-4-4-7c0-5-4-11 1-14z"/><path ${ink} d="M27.5 29c3 1 6 1 8-1 1 4 0 8-3 9s-6-1-6-4c0-1 .3-3 1-4z"/><path ${cut} d="M31 11l7 1.5M30.5 16l7 1.5M30.5 21l5 1"/><path ${hot} d="M4 43c0-5 3-6 3-10 3 2 4 4 4 6 1-1 2-3 1.5-5 4 2 5 6 4.5 9z"/><path d="M6 14h13M4 22h16M9 29h9" stroke-width="2.2"/>`),
  /** A stoppered cruet of oil. */
  chrism: wrap(`<path ${ink} d="M19 7h10v4l-2 1.5V18c7 2 11 7 11 13 0 7-6 12-14 12S10 38 10 31c0-6 4-11 11-13v-5.5L19 11z"/><path ${hot} d="M14 30c4-2 7 1.5 11 .5 3-.8 5-2 9-1 .3 6-4 10-10 10s-10-4-10-9.5z"/><path ${cut} d="M17.5 24.5c1.5-1.8 3-2.7 5-3.2"/><path d="M38 9c3 0 5 2 5 5s-3 6-7 7" stroke-width="2"/>`),
  /** The lantern swinging round on its chain. */
  censer: wrap(`<path d="M37.5 11A18.5 18.5 0 1 0 14 38.5" stroke-width="2.6"/><path ${ink} d="M33 4.5l9.5 6-9 4.5z"/><circle cx="20" cy="19" r="2.8" ${ink}/><path d="M22.5 21.5l7 5.5" stroke-width="2.6" stroke-dasharray="1.2 4"/><path d="M27.5 31c0-6 11-6 11 0" stroke-width="2"/><path ${ink} d="M25.5 30.5h15l1.5 4H24z"/><path ${ink} d="M26 43h14v3H26z"/><path d="M27 34v9M39 34v9" stroke-width="2.2"/><path ${hot} d="M33 34.5c2.2 2.6 3 4 3 5.4 0 1.7-1.3 2.6-3 2.6s-3-.9-3-2.6c0-1.4.8-2.8 3-5.4z"/>`),
  /** One candle planted on the floor, and its ring of light. */
  vigil: wrap(`<path ${hot} d="M24 4c4 5 6 8 6 11.5 0 3.5-2.5 6-6 6s-6-2.5-6-6C18 12 20 9 24 4z"/><path ${ink} d="M19 25c2 1.5 8 1.5 10 0v13c0 1.5-2 2.5-5 2.5s-5-1-5-2.5z"/><path ${cut} d="M22 28v8"/><path d="M14.5 34C9 35.2 5.5 37 5.5 39.2 5.5 42.5 13.5 44.5 24 44.5s18.5-2 18.5-5.3c0-2.2-3.5-4-9-5.2" stroke-width="2.4"/><path d="M10 13l3 1.5M38 13l-3 1.5M8 22h3.5M40 22h-3.5" stroke-width="2.2"/>`),
  /** The cone coming down. */
  snuff: wrap(`<path ${ink} d="M24 6c2 0 3 1.5 3 3.5 0 7 3.5 13 9 17.5-3 2.5-7.5 3.5-12 3.5S15 29.5 12 27c5.5-4.5 9-10.5 9-17.5C21 7.5 22 6 24 6z"/><path ${cut} d="M22.5 13c-.5 5-2.5 8.5-5 11.5"/><path d="M27 8c5-3 10-4 16-3.5" stroke-width="3"/><path ${hot} d="M24 34c2 2.5 3 4 3 5.7 0 1.8-1.3 3-3 3s-3-1.2-3-3c0-1.7 1-3.2 3-5.7z"/><path d="M13 35l-5 3M35 35l5 3M15.5 41l-3 3M32.5 41l3 3" stroke-width="2.2"/>`),
  /** All of it at once. */
  dawnfall: wrap(`<path ${hot} d="M10 34a14 14 0 0 1 28 0z"/><path ${ink} d="M4 36h40v3.5H4z"/><path d="M12 43.5h24" stroke-width="2.2"/><path d="M24 5v9M10.5 9.5l4.5 7.5M37.5 9.5 33 17M3 21.5l7.5 4M45 21.5l-7.5 4" stroke-width="3"/>`),

  slotSnuffer: wrap(`<path d="M10 44 29 14" stroke-width="3"/><path ${ink} d="M27 16l4.5-9.5L38 5l-1.2 6.8-5.6 6.7z"/><path ${ink} d="M35 14c6 1 8 6 6.5 12-3-4-6-6-10.5-6.5z"/>`),
  slotShroud: wrap(`<path ${ink} d="M24 4c7 0 10 6 10 12 0 3 2 5 4 9 2.5 5 4 11 4 18-3-1.5-5-1.5-8 0-3-2-5-2-8 0-3-2-5-2-8 0-3-1.5-6-1.5-12 0 0-7 1.5-13 4-18 2-4 4-6 4-9 0-6 3-12 10-12z"/><path fill="var(--cut)" stroke="none" d="M24 9c4 0 6 3.5 6 7.5 0 4-2.5 7-6 7s-6-3-6-7C18 12.5 20 9 24 9z"/><path ${cut} d="M18 29c-1.5 4-2.5 8-2.5 11M30 29c1.5 4 2 7 2.3 10"/>`),
  slotLantern: wrap(`<path d="M17 12c0-9 14-9 14 0" /><path ${ink} d="M14 12h20l2 5H12z"/><path d="M14.5 17v20M33.5 17v20M24 17v3" stroke-width="2.6"/><path ${hot} d="M24 20c4 5 5 7 5 10s-2 5-5 5-5-2-5-5 1-5 5-10z"/><path ${ink} d="M11 37h26v5H11z"/>`),
  slotRing: wrap(`<ellipse cx="24" cy="29" rx="13" ry="14" stroke-width="4"/><path ${ink} d="M17 13l3.5-7h7L31 13l-7 5z"/><path ${cut} d="M21.5 10l2.5 5 2.5-5"/>`),

  lamp: wrap(`<path ${hot} class="lamp-flame" d="M24 3c4 5 5.5 7.5 5.5 10.5S27 19 24 19s-5.5-2.5-5.5-5.5S20 8 24 3z"/><path ${ink} d="M12 21h24c0 6-4 9-9 9.7V40l6 4H15l6-4v-9.3c-5-.7-9-3.7-9-9.7z"/>`),
  tick: wrap(`<path d="M9 27c4 3 6 6 8 11C22 24 30 14 41 8" stroke-width="4"/>`),
  up: wrap(`<path ${ink} d="M24 8l16 18H30v14H18V26H8z"/>`),
  down: wrap(`<path ${ink} d="M24 40 8 22h10V8h12v14h10z"/>`),
} as const;
export type IconName = keyof typeof ICON;
