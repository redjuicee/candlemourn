/** The Long Way Home, drawn: the twelve faces by walker, the marks on the arms of the post by kind of stretch, what lies on Tobit's cart, and the road. Ink and one wash each, like the rest of the paper. */
import { KIN_OF } from '../../game/data/longway.ts';

const INK = '#2c1d11', SKIN = ['#e3bd92', '#d9ab7d', '#c98f61', '#e8c7a0'] as const;
/** What each light burns like, by walker: also the colour of the lantern in the world (fx/longway.ts). */
export const LIGHT_OF: readonly string[] = ['#ffb35c', '#ff7a4a', '#7fd6e8', '#6fb0ff', '#ffd84a', '#f2ead0', '#ff9ea6', '#d9a066', '#c79bff', '#fff07a', '#8fe07a', '#d8dfe8'];
/** What they have on: the cloth and the hat, by walker. */
const CLOTH = ['#b9693f', '#8c3a2c', '#3f6f7c', '#38557c', '#a8872c', '#6c6250', '#8d4a5a', '#7a5836', '#5c4a80', '#8a7a2e', '#4e6a3a', '#76797c'] as const;
const p = (d: string, fill = 'none', more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
const eyes = (x = 32, y = 31, open = true) => (open ? `<circle cx="${x - 5.5}" cy="${y}" r="1.5" fill="${INK}" stroke="none"/><circle cx="${x + 5.5}" cy="${y}" r="1.5" fill="${INK}" stroke="none"/>` : p(`M${x - 8} ${y}q2.5 2 5 0M${x + 3} ${y}q2.5 2 5 0`));
const mouth = (kind = 0) => p(kind === 1 ? 'M27 39q5 4 10 0' : kind === 2 ? 'M29 40a3 2.600 0 1 0 6 0a3 2.600 0 1 0-6 0z' : 'M28 40q4 1.800 8 0', kind === 2 ? INK : 'none');
const nose = p('M32 32l-2 4h3');
const head = (skin: string, r = 13) => `<ellipse cx="32" cy="32" rx="${r}" ry="${r + 1.5}" fill="${skin}"/>`;
const body = (c: string) => p('M8 66c0-14 9-20 24-20s24 6 24 20z', c);
const shawl = (c: string) => p('M32 12c-13 0-18 9-18 20 0 9-4 16-8 24h52c-4-8-8-15-8-24 0-11-5-20-18-20z', c);
const collar = p('M22 47l10 8 10-8', '#e8dcc0');

const FACES: readonly ((c: string) => string)[] = [
  // The baker: a white cap, round cheeks, flour on one of them.
  (c) => body(c) + p('M20 48h24v18H20z', '#efe6cf') + head(SKIN[0], 14) + p('M17 25c-4-9 3-15 9-13 3-5 11-4 13 0 7-1 11 5 8 13-9-3-21-3-30 0z', '#f2ead6') + p('M17 25c9-3 21-3 30 0v3c-9-3-21-3-30 0z', '#e0d3b2') + eyes() + nose + mouth(1) + '<circle cx="23.500" cy="37" r="3" fill="#d6735a" stroke="none" opacity=".5"/><circle cx="41" cy="37" r="3" fill="#f6efe0" stroke="none"/>',
  // The drummer: a cap with a peak, too large, and two sticks over his shoulder.
  (c) => p('M47 60l12-26M51 62l11-22', 'none', 'stroke-width="3"') + body(c) + collar + head(SKIN[3], 12) + p('M18 25c0-10 6-15 14-15s14 5 14 15z', '#5f2a20') + p('M17 25h31c3 0 5 2 6 4-12-2-25-2-37 0z', INK) + eyes(32, 33) + p('M32 34l-1 3h2') + p('M28 41q4 3 8 0') + p('M20 34c-2 1-3 3-2 5M44 34c2 1 3 3 2 5'),
  // Two of them, one behind the other's shoulder, both talking.
  (c) => p('M30 66c0-13 6-18 15-18s15 5 15 18z', '#6e4a52') + `<ellipse cx="45" cy="30" rx="10" ry="11.500" fill="${SKIN[1]}"/>` + p('M34 29c0-9 4-14 11-14s11 5 11 14c-6-7-14-9-22 0z', '#6b5138') + `<circle cx="42" cy="30" r="1.300" fill="${INK}" stroke="none"/><circle cx="49" cy="30" r="1.300" fill="${INK}" stroke="none"/>` + p('M43 36q3 2 6 0')
    + p('M3 66c0-13 7-18 18-18s18 5 18 18z', c) + `<ellipse cx="21" cy="33" rx="11" ry="12.500" fill="${SKIN[3]}"/>` + p('M9 32c0-10 5-15 12-15s12 5 12 15c-7-7-15-9-24 0z', '#6b5138') + p('M17 17a5 4.500 0 1 1 9 0z', '#6b5138') + `<circle cx="17" cy="33" r="1.400" fill="${INK}" stroke="none"/><circle cx="25" cy="33" r="1.400" fill="${INK}" stroke="none"/>` + p('M18 40a3 2.400 0 1 0 6 0a3 2.400 0 1 0-6 0z', INK),
  // The ferryman: a wide wet hat, a beard.
  (c) => body(c) + head(SKIN[2]) + p('M18 34c1 14 7 20 14 20s13-6 14-20c-4 5-9 6-14 5-5 1-10 0-14-5z', '#d8d2c2') + p('M28 42q4 2 8 0') + eyes(32, 30) + nose + p('M20 23c0-9 5-14 12-14s12 5 12 14z', '#3d4a4e') + p('M6 27c8-6 44-6 52 0-6 3-12 0-26 0s-20 3-26 0z', '#46555a'),
  // The bee woman: a hat with a veil thrown back, and one of them.
  (c) => body(c) + head(SKIN[1]) + p('M12 26c-4 12-4 22-2 30 6-3 10-10 9-20zM52 26c4 12 4 22 2 30-6-3-10-10-9-20z', '#efe3b8', 'opacity=".8"') + eyes(32, 31) + nose + mouth(1) + p('M21 22c0-8 4-13 11-13s11 5 11 13z', '#cda654') + p('M7 25c8-6 42-6 50 0-8 4-42 4-50 0z', '#dcb866') + `<g transform="rotate(-20 52 12)"><ellipse cx="52" cy="12" rx="4.500" ry="3" fill="#ffce3a"/>${p('M51 9v6M54 10v4')}${p('M50 9c-3-5 2-6 2 0M53 9c2-6 6-3 2 0', '#fff', 'stroke-width="1.200"')}</g>`,
  // The knocker-up: a long face under a tall hat, a stick that goes out of the picture.
  (c) => p('M55 66L58 0', 'none', 'stroke-width="3.400"') + body(c) + collar + `<ellipse cx="32" cy="33" rx="10.500" ry="15.500" fill="${SKIN[0]}"/>` + eyes(32, 31, false) + p('M32 32l-2 7h4') + p('M28 44h8') + p('M21 22L23 3h18l2 19z', '#33302a') + p('M14 23c10-3 26-3 36 0-10 3-26 3-36 0z', '#3e3a32') + p('M22 17h20', 'none', 'stroke="#8a7a58" stroke-width="2.400"'),
  // The midwife: a clean kerchief, spectacles, looking at you over them.
  (c) => body(c) + p('M24 47h16l3 19H21z', '#f0e8d6') + head(SKIN[2]) + p('M17 33c-3-14 5-22 15-22s18 8 15 22c-3-9-8-13-15-13s-12 4-15 13z', '#efe8da') + p('M18 22c9-4 19-4 28 0', 'none', 'stroke="#c9b99a"') + eyes(32, 30) + `<circle cx="26.500" cy="35" r="4" fill="#fff" fill-opacity=".3"/><circle cx="37.500" cy="35" r="4" fill="#fff" fill-opacity=".3"/>` + p('M30.500 35h3') + mouth(1),
  // The man who carries everything: only a face among it.
  (c) => p('M4 40c-2-12 6-18 13-16l3 22-14 6zM60 40c2-12-6-18-13-16l-3 22 14 6z', '#a98a5c') + p('M11 26l-2 22M53 26l2 22') + body(c) + head(SKIN[1], 14) + p('M19 27c2-9 7-12 13-12s11 3 13 12c-8-4-18-4-26 0z', '#5a4632') + eyes(32, 32) + nose + p('M25 40c3-3 11-3 14 0-3 2-11 2-14 0z', '#5a4632') + p('M12 15h40v-9H12zM20 6v9M44 6v9', '#c79a5c') + p('M24 6V1h14v5z', '#7c4a3a'),
  // The choir of one: thin, a white ruff, his mouth open.
  (c) => body(c) + p('M16 48c3-4 6 0 8-2s5 1 8-1 5 3 8 1 5-2 8 2c-2 4-7 3-9 6-3-1-5 2-7 0-2 2-4-1-7 0-2-3-7-2-9-6z', '#f4eee0') + `<ellipse cx="32" cy="30" rx="11" ry="14" fill="${SKIN[3]}"/>` + p('M21 26c-2-11 5-15 11-15s13 4 11 15c-3-6-6-8-11-8s-8 2-11 8z', '#c9c2b2') + eyes(32, 29, false) + p('M32 30l-1.500 4h3') + mouth(2) + p('M53 10v13a3.500 2.800 0 1 1-2-2.500V8l7-2v4z', INK),
  // The lamp boy: a flat cap, a smut on his nose, a match.
  (c) => body(c) + p('M24 48c4 4 12 4 16 0l3 6c-6 5-16 5-22 0z', '#a5441a') + head(SKIN[0], 12.5) + p('M17 25c-1-8 6-13 15-13s17 4 16 12c-9-2-20-2-31 1z', '#6a5a3c') + p('M17 25c8-3 19-3 27-1 3 1 5 3 5 4-10-2-22-2-32-3z', '#564930') + eyes(32, 32) + nose + mouth(1) + '<circle cx="35" cy="37" r="1.800" fill="#2c1d11" stroke="none" opacity=".6"/>' + p('M54 54L50 34', 'none', 'stroke="#d9b77c" stroke-width="2.400"') + p('M50 33c-4-4-1-7 0-11 3 4 5 8 0 11z', '#ffb14a'),
  // The poacher: collar up, hat down, something with ears in his pocket.
  (c) => body(c) + head(SKIN[2]) + p('M14 48c0-6 3-10 6-12 4 6 20 6 24 0 3 2 6 6 6 12-8 6-28 6-36 0z', '#3d4f2f') + `<circle cx="27" cy="31" r="1.500" fill="${INK}" stroke="none"/><circle cx="38" cy="31" r="1.500" fill="${INK}" stroke="none"/>` + nose + p('M10 25c9 3 34 4 44-1-6-3-8-3-9-6-2-7-7-9-14-8-8 1-11 5-11 10-1 3-5 3-10 5z', '#55603a') + p('M42 11c4-7 8-9 11-8-1 5-4 8-9 10z', '#8a5a2c') + p('M44 58c-1-6 1-9 2-9s2 3 2 6c1-4 3-6 4-6s1 5-2 9z', '#b98f5e'),
  // Nobody knows: a hood, and the light on what one can see of a chin.
  (c) => shawl(c) + `<ellipse cx="32" cy="33" rx="12" ry="14.500" fill="#2a211b"/>` + p('M22 39c2 6 6 8.500 10 8.500s8-2.500 10-8.500c-6 3-14 3-20 0z', '#caa57e', 'stroke="none"') + p('M29 43q3 1.400 6 0'),
];
/** A face alone, in a square of 64. */
export const walkerFace = (who: number) => `<svg viewBox="0 0 64 66" fill="none" stroke="${INK}" stroke-width="1.900" stroke-linejoin="round" stroke-linecap="round">${FACES[who]!(CLOTH[who]!)}</svg>`;
/** Somebody nobody has met: a hat, held. */
export const NO_FACE = `<svg viewBox="0 0 64 66" fill="none" stroke="${INK}" stroke-width="1.900" stroke-linejoin="round" stroke-dasharray="3 3.400"><ellipse cx="32" cy="29" rx="13" ry="15"/><path d="M8 66c0-14 9-20 24-20s24 6 24 20"/></svg>`;

const wrap = (inner: string) => `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const ink = 'fill="currentColor" stroke="none"', cut = 'stroke="var(--cut)" stroke-width="2.4"', hot = 'fill="var(--hot)" stroke="none"';
/** By Room (data/longway.ts): fight, one with a name, wants walking, bench, cart, narrow, not on the map, the last gate. */
export const ARM_MARKS: readonly string[] = [
  wrap(`<circle ${ink} cx="16" cy="15" r="6"/><path ${ink} d="M5 43c0-15 4-20 11-20s11 5 11 20z"/><circle ${ink} cx="34" cy="19" r="5"/><path ${ink} d="M29 43c1-8 0-12-1-15 8-6 15 0 15 15z"/>`),
  wrap(`<circle ${ink} cx="24" cy="15" r="8"/><path ${ink} d="M7 45c0-17 6-22 17-22s17 5 17 22z"/><path ${cut} d="M15 34h18M18 40h12"/><path d="M5 12l5 2M43 12l-5 2M10 4l4 4M38 4l-4 4"/>`),
  wrap(`<path d="M10 45V6h20v5"/><path ${ink} d="M22 15h16l3 20H19z"/><path ${hot} d="M30 18c4 6 5 8 5 10.500a5 4.500 0 0 1-10 0C25 26 26 24 30 18z"/><path d="M4 45h18" stroke-width="3.400"/>`),
  wrap(`<path ${ink} d="M4 25h40v5H4zM8 30h5v14H8zM35 30h5v14h-5z"/><path d="M6 15h36M9 15v10M39 15v10" stroke-width="3.400"/>`),
  wrap(`<path ${ink} d="M6 18h30v13H6z"/><circle ${ink} cx="15" cy="36" r="8"/><circle cx="15" cy="36" r="4" fill="var(--cut)" stroke="none"/><path d="M36 24l9 2M10 18c0-10 22-10 22 0" stroke-width="3"/><path ${cut} d="M14 24h14"/>`),
  wrap(`<circle ${ink} cx="13" cy="14" r="5.500"/><circle ${ink} cx="35" cy="14" r="5.500"/><path ${ink} d="M5 41c0-13 2-19 8-19s8 6 8 19zM27 41c0-13 2-19 8-19s8 6 8 19z"/><path d="M19 30h10" stroke-width="4"/><path d="M4 45h40" stroke-dasharray="6 5"/>`),
  wrap(`<path d="M6 9l12-4 12 4 12-4v34l-12 4-12-4-12 4z" stroke-dasharray="4 4"/><path ${ink} d="M19 18c0-7 12-7 12 0 0 5-5 5-5 10h-4c0-6 4-7 4-10 0-2-3-2-3 0z"/><circle ${ink} cx="24" cy="33" r="2.600"/>`),
  wrap(`<path ${ink} d="M4 24L24 6l20 18-3 3v17H7V27z"/><path ${hot} d="M18 26h12v11H18z"/><path d="M24 26v11M18 31.500h12" stroke="var(--cut)" stroke-width="1.800"/>`),
];
/** By Ware: a swallow, a pie, a whetstone, a drop of oil. */
export const WARE_MARKS: readonly string[] = [
  wrap(`<path ${ink} d="M18 5h12v6l-2 2v5c7 2 9 7 9 13v10c0 2-2 3-4 3H15c-2 0-4-1-4-3V31c0-6 2-11 9-13v-5l-2-2z"/><path ${cut} d="M12 32h24"/>`),
  wrap(`<path ${ink} d="M4 27c1-10 9-15 20-15s19 5 20 15zM7 30h34l-5 12H12z"/><path ${cut} d="M18 20l3 3M27 18l3 4M12 26c3-2 5 2 8 0s5 2 8 0 5 2 8 0"/><path d="M20 7c-2-3 2-3 0-6M28 7c-2-3 2-3 0-6"/>`),
  wrap(`<path ${ink} d="M5 34l28-20 10 8-28 20H5z"/><path ${cut} d="M6 35h10l27-13"/><path d="M8 20l10-7M12 12l5-4"/>`),
  wrap(`<path ${ink} d="M10 22h20l3 21H7z"/><path d="M30 28l13-12M20 22v-8M14 14h12" stroke-width="3"/><path ${hot} d="M43 20c3 5 4 6 4 8a4 4 0 0 1-8 0c0-2 1-3 4-8z"/>`),
];
/** A small flame for whoever's light burns, and the thread of smoke when it does not. */
export const LIT = '<svg viewBox="0 0 20 26"><path d="M10 1c6 8 8 11 8 15.500a8 8 0 0 1-16 0C2 12 4 9 10 1z" fill="var(--own)"/><path d="M10 11c3 4 4 5.500 4 8a4 4 0 0 1-8 0c0-2.500 1-4 4-8z" fill="#fffbe8"/></svg>';
export const SMOKE = '<svg viewBox="0 0 20 26" fill="none" stroke="#b7aa94" stroke-width="2.200" stroke-linecap="round"><path d="M10 25c-6-5 6-9 0-14-4-4 3-6 1-10"/></svg>';
/** Where the nine stretches lie on the little road: it goes up, and never straight. */
export const BENDS: readonly (readonly [number, number])[] = [[8, 41], [33, 34], [58, 40], [84, 31], [109, 36], [134, 26], [160, 30], [186, 19], [212, 21]];
export const HOUSE_AT: readonly [number, number] = [233, 10];
const along = BENDS.map(([x, y], i) => { if (i === 0) return `M${x} ${y}`; const [a, b] = BENDS[i - 1]!; return `C${(a + x) / 2} ${b} ${(a + x) / 2} ${y} ${x} ${y}`; }).join('');
export const ROAD_LINE = `${along}C222 22 226 18 ${HOUSE_AT[0]} ${HOUSE_AT[1] + 8}`;
/** On the page of small jobs and on the map of the parish: one post with two arms, a road that goes up behind it, five lights. */
export const longwayDrawing = () => `<path d="M10 96c30-4 44-18 70-20s36-10 40-24 20-18 34-22" fill="none" stroke-width="1.700" stroke-dasharray="7 5"/><path d="M140 34l9-9 9 9v12h-18z" /><path d="M146 38h6v5h-6z" fill="#e39a3c"/><path d="M44 96V30h6v66z"/><path d="M50 34h34l8 6-8 6H50zM44 50H14l-7 6 7 6h30z"/><path d="M56 40h22M20 56h18" fill="none" stroke-width="1.300"/>${[[84, 74], [96, 71], [107, 64], [115, 55], [121, 45]].map(([x, y]) => `<path d="M${x! - 3} ${y}c0-8 1-10 3-10s3 2 3 10z"/><circle cx="${x! + 4.5}" cy="${y! - 3}" r="2.200" fill="#e39a3c" stroke="none"/>`).join('')}`; // alloc-ok: on a page
export const KIN_CLASS = ['hearth', 'field', 'water'] as const;
export const kinClass = (who: number) => KIN_CLASS[KIN_OF[who]!]!;
