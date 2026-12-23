/**
 * Small marks for the well-remembered, for what is written on the notices and for what they pay. Block prints like those of ../icons.ts:
 * `currentColor` is the ink, `var(--cut)` what is cut out of it, `var(--hot)` anything burning. Each sits in a 48 by 48 square.
 */
import type { ConditionId, PayId, TraitId } from '../../game/data/nights.ts';

const wrap = (inner: string) => `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const ink = 'fill="currentColor" stroke="none"', cut = 'stroke="var(--cut)" stroke-width="2.4"', hot = 'fill="var(--hot)" stroke="none"';
/** A flame standing at x, y (its foot), h high. */
const fire = (x: number, y: number, h: number, how = hot) => `<path ${how} d="M${x} ${y - h}c${h * 0.3} ${h * 0.36} ${h * 0.38} ${h * 0.5} ${h * 0.38} ${h * 0.68}a${h * 0.38} ${h * 0.32} 0 0 1-${h * 0.76} 0c0-${h * 0.18} ${h * 0.1}-${h * 0.32} ${h * 0.38}-${h * 0.68}z"/>`;
/** Somebody from the shoulders up. */
const head = (x: number, y: number, k = 1, how = ink) => `<g transform="translate(${x} ${y}) scale(${k})"><circle ${how} cx="0" cy="-9" r="6"/><path ${how} d="M-11 11C-11 1-6-1.500 0-1.500S11 1 11 11z"/></g>`;

export const TRAIT_MARK: Readonly<Record<TraitId, string>> = {
  none: wrap(''),
  plates: wrap(`<circle ${ink} cx="24" cy="24" r="18"/><circle ${cut} cx="24" cy="24" r="10.500"/><path ${cut} d="M12 14l5 4M36 34l-5-4"/>`),
  twice: wrap(`<path ${ink} d="M5 10h26v17H17l-7 7v-7H5z"/><path ${ink} d="M35 17h8v18h-5v7l-7-7H20l5-5h10z"/>`),
  stove: wrap(`<path ${ink} d="M7 26h34v4H7zM10 32h28l-2 11h-5v-3H17v3h-5z"/>${fire(24, 25, 19)}${fire(13, 25, 11)}${fire(35, 25, 11)}`),
  cold: wrap(`<path d="M24 4v40M7 14l34 20M41 14L7 34" stroke-width="3"/><path d="M19 7l5 5 5-5M19 41l5-5 5 5M8 20l6-2-1-6M40 28l-6 2 1 6M40 20l-6-2 1-6M8 28l6 2-1 6"/>`),
  backDoor: wrap(`<path ${ink} d="M9 43V6h20v37z"/><path ${cut} d="M14 12h10v10H14zM14 27h10v10H14z"/><path d="M33 43h9M44 24H34M38 19l-5 5 5 5" stroke-width="3"/>`),
  lookedAfter: wrap(`<path ${ink} d="M4 27C5 12 14 5 24 5s19 7 20 22c-3-3-7-3-10 0-3-3-7-3-10 0-3-3-7-3-10 0-3-3-7-3-10 0z"/><path d="M24 25v14c0 5-7 5-7 0" stroke-width="3"/>`),
  twins: wrap(`${head(15, 32, 0.95)}${head(34, 32, 0.95)}<path d="M24.500 5v7M24.500 17v4M24.500 38v6" stroke-width="2.200"/>`),
  toldNot: wrap(`<path ${ink} d="M17 43V26h14v17zM13 26 24 8l11 18z"/><path d="M5 43h7M5 33h5M36 43h7M38 33h5" />`),
  late: wrap(`<circle ${ink} cx="29" cy="26" r="14"/><path ${ink} d="M26 6h6v7h-6z"/><path ${cut} d="M29 17v9l7 4"/><path d="M3 18h8M2 26h9M3 34h8"/>`),
  knewAll: wrap(`${head(24, 33, 1.05)}${head(9, 26, 0.6)}${head(39, 26, 0.6)}${head(17, 14, 0.45)}${head(31, 14, 0.45)}`),
  letGo: wrap(`<path ${ink} d="M13 43c-4-8-6-13-7-17 1-3 4-2 5 0l2 5V12c1-3 5-3 5 0v11V8c1-3 5-3 5 0v15V10c1-3 5-3 5 0v14-9c1-3 5-3 5 0v15c0 6-2 9-4 13z"/><path d="M43 12c-5 1-6 4-6 7M43 24c-3 0-5 1-6 3"/>`),
  temper: wrap(`<circle ${ink} cx="22" cy="30" r="14"/><path d="M31 19c2-6 6-6 8-4" stroke-width="3"/>${fire(41, 15, 12)}<path ${cut} d="M14 27c1-4 4-6 7-6"/>`),
};

export const CONDITION_MARK: Readonly<Record<ConditionId, string>> = {
  dogs: wrap(`<path ${ink} d="M4 22c4 0 6-3 7-7l3 5h13c5 0 7-2 9-7 3 1 5 3 4 7l-3 4v18h-5V31H18v11h-5V28c-5 1-8-1-9-6z"/><circle cx="12" cy="20.500" r="1.200" fill="var(--cut)" stroke="none"/>`),
  noMoon: wrap(`<circle cx="24" cy="21" r="15" stroke-dasharray="3 4.500"/><path d="M8 42h32" stroke-width="3"/><path ${ink} d="M12 42c0-6 3-8 6-8s4 3 6 3 3-5 7-5 6 5 6 10z"/>`),
  again: wrap(`<path ${ink} d="M5 27h38c0 9-6 15-12 15H17C11 42 5 36 5 27z"/><path d="M17 20c-3-4 3-6 0-11M25 20c-3-4 3-6 0-11M33 20c-3-4 3-6 0-11"/>`),
  warm: wrap(`<path d="M4 42c5-4 8 4 13 0s8 4 13 0 9 3 14 0" stroke-width="3"/>${fire(12, 38, 17)}${fire(25, 38, 32)}${fire(38, 38, 20)}`),
  lampsUnwell: wrap(`<path ${ink} d="M12 22h24c0 6-4 9-9 9.700V41l6 4H15l6-4v-9.300c-5-.7-9-3.700-9-9.700z"/><path d="M24 17c-4-4 5-6 1-13"/>`),
  shortOfOil: wrap(`<path ${ink} d="M12 43V24l7-6v-7h9v7l7 6v19z"/><path ${cut} d="M12 37h23"/><path d="M35 26c6-1 8-5 9-9M17 7h13"/>`),
  anybody: wrap(`${head(24, 34, 1.1)}${fire(16, 13, 10)}${fire(24, 11, 11)}${fire(32, 13, 10)}`),
  midnight: wrap(`<circle ${ink} cx="24" cy="25" r="19"/><path ${cut} d="M24 25V11M24 25l-1-9"/><path ${cut} d="M24 39v1M10 25h-1M39 25h-1"/>`),
  bigFamily: wrap(`${head(11, 34, 0.8)}${head(24, 32, 1)}${head(37, 34, 0.8)}${head(17, 44, 0.5)}${head(31, 44, 0.5)}`),
  outing: wrap(`<path ${ink} d="M24 5c10 0 12 9 13 18 1 6 3 9 6 12H5c3-3 5-6 6-12 1-9 3-18 13-18z"/><circle ${ink} cx="24" cy="40" r="4"/><path ${cut} d="M12 28h24"/>`),
  coffee: wrap(`<path ${ink} d="M7 20h27v12c0 6-4 9-9 9h-9c-5 0-9-3-9-9z"/><path d="M34 23c9-1 9 11 0 10M15 14c-3-4 3-5 0-9M25 14c-3-4 3-5 0-9" stroke-width="3"/>`),
  thinSkin: wrap(`<path ${ink} d="M24 43C10 33 5 26 5 18 5 6 20 5 24 15 28 5 43 6 43 18c0 8-5 15-19 25z"/><path ${cut} d="M26 14l-6 9 8 4-6 10"/>`),
  nobody: wrap(`<path ${ink} d="M5 13h38v26H5z"/><path ${cut} d="M5 14l19 14 19-14"/><path ${cut} d="M21 33c0-2 6-2 6 0"/>`),
  onceOnly: wrap(`<path ${ink} d="M17 45V25h14v20z"/>${fire(24, 23, 19)}<path d="M8 45h32" stroke-width="3"/><path ${cut} d="M22 31h2v9"/>`),
  fog: wrap(`<path d="M6 13h26M38 13h4M10 21h32M5 29h8M19 29h24M7 37h28" stroke-width="3.400"/>`),
  quiet: wrap(`<path ${ink} d="M11 45V28c0-3 5-3 5 0V9c0-4 6-4 6 0v15c3-2 14 0 14 7v14z"/><path d="M29 9c4-1 8 1 11 4M29 16c3 0 5 1 7 2"/>`),
};

export const PAY_MARK: Readonly<Record<PayId, string>> = {
  pennies: wrap(`<circle ${ink} cx="18" cy="30" r="13"/><path d="M29 12a13 13 0 0 1 6 24" stroke-width="3"/><path ${cut} d="M18 24v12M14 37h8"/>`),
  finds: wrap(`<path ${ink} d="M5 21c0-9 6-12 19-12s19 3 19 12v20H5z"/><path ${cut} d="M5 23h15M28 23h15M24 20v8"/>`),
  years: wrap(`<path ${ink} d="M7 8h15c1 0 2 1 2 2 0-1 1-2 2-2h15v31H26c-1 0-2 1-2 2 0-1-1-2-2-2H7z"/><path ${cut} d="M24 12v26M12 16h7M12 23h7M29 16h7M29 23h7"/>`),
  twoAtLamps: wrap(`<path ${ink} d="M3 34h19c0 5-4 8-9.500 8S3 39 3 34zM26 34h19c0 5-4 8-9.500 8S26 39 26 34z"/>${fire(12.5, 31, 20)}${fire(35.5, 31, 20)}`),
  cherished: wrap(`<path ${ink} d="M24 4l5.500 14.500L44 24l-14.500 5.500L24 44l-5.500-14.500L4 24l14.500-5.500z"/><circle cx="24" cy="24" r="4" fill="var(--hot)" stroke="none"/>`),
  strengthened: wrap(`<path ${ink} d="M6 24h36c0 12-6 18-18 18S6 36 6 24z"/><path d="M24 20V6M17 12l7-7 7 7" stroke-width="3.400"/>`),
};

/** By AreaId, where a notice sends one: the abbey on its rock, the wheel of the mill, a stook, the hand bell of the school. */
export const AREA_MARK: readonly string[] = [
  wrap(`<path ${ink} d="M5 43V27h9V17l5-9 5 9v10h19v16z"/><path ${cut} d="M19 21v5M29 43v-5c0-5 7-5 7 0v5M10 33v4M19 33v4"/><path d="M19 8V3M16.500 5h5"/>`),
  wrap(`<circle cx="24" cy="22" r="15" stroke-width="3.400"/><circle ${ink} cx="24" cy="22" r="4"/><path d="M24 4v36M6 22h36M11.300 9.300l25.400 25.400M36.700 9.300 11.300 34.700" stroke-width="2.200"/><path d="M3 43c5-4 8 3 13 0s8 3 13 0 9 3 16 0" stroke-width="3.200"/>`),
  wrap(`<path ${ink} d="M24 21C17 27 12 36 9 45h30c-3-9-8-18-15-24z"/><path d="M24 21C19 15 15 11 9 8M24 21c-2-7-4-12-7-17M24 21c2-7 4-12 7-17M24 21c5-6 9-10 15-13M24 21V4" stroke-width="3"/><path ${cut} d="M16 28c5 3 11 3 16 0M24 33v12M17 38l-3 7M31 38l3 7"/>`),
  wrap(`<g transform="rotate(-24 24 24)"><path ${ink} d="M20.500 3h7v3c0 1.500-1 2-1 4v5h-5v-5c0-2-1-2.500-1-4z"/><path ${ink} d="M17.500 15h13c1.500 8 2.500 13 7.500 19H10c5-6 6-11 7.500-19z"/><path ${cut} d="M13.500 29.500h21"/><circle ${ink} cx="24" cy="38.500" r="3.800"/></g><path d="M41 14c2.500 3 3.500 6 3.200 10M7 32c-1.500 3-1.500 6-.5 9" stroke-width="2.800"/>`),
  // A window with snow on its sill, and a light in it.
  wrap(`<path d="M10 5h28v31H10z" stroke-width="3.2"/><path d="M24 5v31M10 20h28" stroke-width="2.200"/><path ${hot} d="M17 21c3.500 5 5 7 5 9.500a5 4.500 0 0 1-10 0c0-2.500 1.500-4.500 5-9.500z"/><path ${ink} d="M5 43c0-6 5-7 9-6 4-4 9-1 12-1 5-3 9 0 11 1 4 0 7 2 7 6z"/>`),
];

/** How heavy a notice is, a candle for each. */
/** A chandler's weight, with the knob one lifts it by. */
export const WEIGHT_MARK = '<svg viewBox="0 0 28 32"><path fill="currentColor" d="M14 1a4.500 4.500 0 0 1 3 7.800V12h6l3 19H2l3-19h6V8.800A4.500 4.500 0 0 1 14 1z"/><path d="M8.500 17h11" stroke="#1a100a" stroke-opacity=".55" stroke-width="1.800"/></svg>';
export const CANDLE_MARK = `<svg viewBox="0 0 20 48"><path ${hot} d="M10 2c4 6 5.500 8 5.500 11.500a5.500 5 0 0 1-11 0C4.500 10 6 8 10 2z"/><path d="M10 14v7" stroke="currentColor" stroke-width="1.800"/><path fill="currentColor" d="M3 23c2-3 12-3 14 0v22H3z"/></svg>`;
/** What is left of a candle in a sitting. Lit while there is any of it. */
export const STUB_MARK = `<svg viewBox="0 0 28 40"><g class="lit"><path fill="#ff9a3c" d="M14 1c5 7 7 10 7 14.500a7 6.500 0 0 1-14 0C7 11 9 8 14 1z"/><path fill="#fff0b8" d="M14 9c2.500 3.500 3.500 5 3.500 7.500a3.500 3.500 0 0 1-7 0C10.500 14 11.500 12.500 14 9z"/></g><path d="M14 18v6" stroke="#1a120c" stroke-width="2"/><path class="wax" fill="#ecd9ae" d="M4 26c0-4 20-4 20 0l1 10H3z"/><path fill="#b59358" d="M1 35h26c0 6-26 6-26 0z"/></svg>`;
/** A flame at each end of a well-remembered one's bar. */
export const FLAME_MARK = '<svg viewBox="0 0 20 30"><path fill="#ff8a2a" d="M10 0c7 9 9 13 9 19a9 9 0 0 1-18 0C1 13 3 9 10 0z"/><path fill="#ffe9a8" d="M10 11c3.500 4.500 5 6.500 5 10a5 5 0 0 1-10 0c0-3.500 1.500-5.500 5-10z"/></svg>';

/** The three ways on, drawn over the last page: a stair, a board with papers on it, the same candle once more. Lines of light on dark. */
const scene = (inner: string) => `<svg viewBox="0 0 160 100" fill="none" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
export const WAY_DOWN = scene(`<defs><radialGradient id="wd" cx=".5" cy=".86" r=".72"><stop offset="0" stop-color="#ffb354" stop-opacity=".95"/><stop offset=".35" stop-color="#e0702a" stop-opacity=".45"/><stop offset="1" stop-color="#e0702a" stop-opacity="0"/></radialGradient></defs>
<path d="M24 100V48C24 18 52 4 80 4s56 14 56 44v52z" fill="#0b0807"/><path d="M24 100V48C24 18 52 4 80 4s56 14 56 44v52z" fill="url(#wd)"/>
<path d="M24 100V48C24 18 52 4 80 4s56 14 56 44v52" stroke="#a58a5c" stroke-width="5"/><path d="M24 48l-9-3M31 27l-8-6M46 13l-5-8M80 4v-4M114 13l5-8M129 27l8-6M136 48l9-3" stroke="#6d5a3b" stroke-width="2"/>
<g fill="#1a120d" stroke="#d99a52" stroke-width="1.300"><path d="M30 100h100v-9H30zM36 91h88v-8H36zM42 83h76v-7H42zM48 76h64v-6H48zM54 70h52v-5H54zM59 65h42v-4H59z"/></g>
<path d="M80 36c5 7 6.500 9 6.500 13a6.500 6 0 0 1-13 0c0-4 1.500-6 6.500-13z" fill="#fff1c0"/><path d="M75 56h10v5H75z" fill="#f0d9a4"/>`);
export const WAY_BOARD = scene(`<rect x="12" y="8" width="136" height="86" rx="3" fill="#24160d" stroke="#7b5a33" stroke-width="4"/><path d="M14 30h132M14 52h132M14 74h132" stroke="#140c07" stroke-width="2"/>
<g fill="#d2c096" stroke="none"><path d="M27 23l29 3-4 49-28-3z"/><path d="M66 19l30-1 2 52-31 1z"/><path d="M108 25l29-3 4 47-29 4z"/></g><g stroke="#5b452c" stroke-width="1.800"><path d="M31 47l17 2M30 53l17 2M30 59l11 1M71 46h20M71 52h20M72 58h13M114 47l18-2M115 53l17-2M115 59l11-1"/></g>
<g fill="#4b2c16" stroke="none"><circle cx="41" cy="37" r="5"/><path d="M81 30c4 5 5 7 5 9a5 4.500 0 0 1-10 0c0-2 1-4 5-9z"/><path d="M118 32l10-1 1 9-10 1z"/></g><g fill="#c23c1c" stroke="#ffb27a" stroke-width=".8"><circle cx="42" cy="26" r="2.600"/><circle cx="81" cy="21" r="2.600"/><circle cx="123" cy="26" r="2.600"/></g>`);
