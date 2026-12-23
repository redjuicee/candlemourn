/**
 * The map of the parish, drawn with a pen (words/parish.ts): a string of SVG, made when the leaf is turned to. What is open is inked and
 * washed with a little colour and has its candle beside it, burning or burnt out; what is not open is a dotted outline; four places are ink only.
 * The Round is not even an outline before anybody may go there: there are hills where it will be.
 */
import { JOB_KEYS, JobId, JOBS_SHOWN } from '../../game/data/jobs.ts';
import { areaOpen, jobOpen } from '../../game/areas.ts';
import { AreaId } from '../../game/ids.ts';
import { NIGHTS_UI } from '../../game/words/nights.ts';
import { PARISH as W, PARISH_AFTER, PARISH_LONGWAY, PARISH_PLACES, PARISH_UNSEEN as U } from '../../game/words/parish.ts';

/** How a place stands: nobody may go yet, its candle burns, or it has been put out so many times. */
export const placeNow = (candles: readonly number[], a: number): 'shut' | 'burning' | 'out' => ((candles[a] ?? 0) > 0 ? 'out' : areaOpen(candles, a) ? 'burning' : 'shut');

const WIDE = 1290, HIGH = 670, INK = '#2c1d11', FLESH = '#dccb9f';
type P = readonly [x: number, y: number];
const p = (d: string, more = '') => `<path d="${d}"${more ? ` ${more}` : ''}/>`;
const each = <T>(list: readonly T[], f: (v: T, i: number) => string) => list.map(f).join('');
/** A wash of colour under the ink. */
const wash = (d: string, colour: string, k = 0.36) => `<path class="wash" d="${d}" fill="${colour}" stroke="none" opacity="${k}"/>`;
/** Short strokes side by side, for shade. */
const hatch = (x: number, y: number, n: number, dx: number, dy: number, lx: number, ly: number) => p(Array.from({ length: n }, (_, i) => `M${x + i * dx} ${y + i * dy}l${lx + (i % 3) - 1} ${ly + ((i * 5) % 4)}`).join(''), 'stroke-width="1.2" opacity=".75"');
/** Gable to the front, `d` of roof going off to the right. */
const house = (x: number, y: number, w: number, h: number, d: number, more = '', roof = FLESH) => { const r = w * 0.62, top = y - h - r;
  return p(`M${x + w} ${y}h${d}v${-h}h${-d}z`) + p(`M${x + w / 2} ${top}h${d}l${w / 2 + 3} ${r + 3}h${-d}z`, `fill="${roof}"`) + hatch(x + w / 2 + 9, top + 3, Math.floor((d - 6) / 6), 6, 0, w * 0.36, r * 0.78) + p(`M${x} ${y}v${-h}l${w / 2} ${-r}l${w / 2} ${r}v${h}z`) + p(`M${x - 3} ${y - h + 3}L${x + w / 2} ${top}l${w / 2 + 3} ${r + 3}`, 'fill="none" stroke-width="3"') + more; };
const pane = (x: number, y: number, w = 7, h = 9) => p(`M${x} ${y}h${w}v${h}h${-w}z`, `fill="${INK}"`);
const door = (x: number, y: number, w = 9, h = 17) => p(`M${x} ${y}v${-h + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0v${h - w / 2}z`, `fill="${INK}"`);
const tree = ([x, y]: P, i: number) => { const s = 0.82 + (i % 4) * 0.1; return `<g transform="translate(${x} ${y}) scale(${s})">${p('M-1 0v-12M2 0v-12', 'fill="none"')}${p('M0-10c-9 2-14-4-11-10-5-6 1-13 6-12 3-7 13-6 14 1 7 1 8 10 3 13 1 6-6 10-12 8z')}${p('M4-13c5-1 7-4 7-8M3-18c4-1 5-3 5-6', 'fill="none" stroke-width="1.2"')}</g>`; };
const hump = (x: number, y: number, w: number, h: number) => p(`M${x} ${y}c${w * 0.2} ${-h * 0.5} ${w * 0.32} ${-h} ${w * 0.5} ${-h}s${w * 0.32} ${h * 0.6} ${w * 0.52} ${h * 0.96}`, 'fill="none"') + hatch(x + w * 0.56, y - h * 0.9, 7, w * 0.055, h * 0.1, w * 0.05, h * 0.34);
const reeds = ([x, y]: P) => p(`M${x} ${y}c-1-6-3-10-5-13M${x + 3} ${y}v-18M${x + 6} ${y}c1-7 3-10 6-13`, 'fill="none" stroke-width="1.5"');
/** Words wrapped by hand: a map has no other way. */
function wrap(text: string, most: number) { const out = ['']; for (const w of text.split(' ')) { const at = out.length - 1; if (out[at] && out[at]!.length + w.length + 1 > most) out.push(w); else out[at] = out[at] ? `${out[at]} ${w}` : w; } return out; }
const says = (x: number, y: number, name: string, line: string, most = 28, cls = '') => `<g class="says ${cls}"><text class="name" x="${x}" y="${y}">${name}</text>${each(wrap(line, most), (t, i) => `<text x="${x}" y="${y + 23 + i * 21}">${t}</text>`)}</g>`;

/** Its candle: a flame while it burns; a stump, a thread of smoke and how many times once it has been put out. */
function wick(x: number, y: number, n: number) {
  const top = n ? -13 : -34;
  return `<g class="wick ${n ? 'out' : 'lit'}" transform="translate(${x} ${y})">${p('M-19 0c0 8 38 8 38 0z', `fill="${INK}"`)}${p(`M-10 ${top}c2-3 18-3 20 0${n ? 'c0 3 3 4 2 13' : `v${-top}`}h${n ? -23 : -20}z`, 'fill="#efe2bd"')}${p(`M-6 ${top + 1}c0 5 0 8 2 8s1-5 2-8`, 'fill="none" stroke-width="1.4"')}${p(`M0 ${top - 1}v-6`, 'fill="none"')}${n
    ? p(`M0 ${top - 10}c-6-7 7-11 1-20-4-6 3-9 1-14`, 'fill="none" stroke-width="1.7" opacity=".55"')
    : `<circle cx="0" cy="${top - 13}" r="21" fill="#e88a2c" stroke="none" opacity=".22"/>${p(`M0 ${top - 25}c6 8 8 11 8 16a8 7 0 0 1-16 0c0-5 2-8 8-16z`, 'fill="#c8541c" stroke="none"')}${p(`M0 ${top - 15}c3 4 4 5 4 7a4 4 0 0 1-8 0c0-2 1-3 4-7z`, 'fill="#ffe29a" stroke="none"')}`}</g>`;
}
/** The one that is not a candle: it hangs on a post at the landing, and is turned down. */
function lantern(x: number, y: number, n: number) {
  return `<g class="wick ${n ? 'out' : 'lit'}" transform="translate(${x} ${y})">${n ? '' : '<circle cx="13" cy="-37" r="27" fill="#e88a2c" stroke="none" opacity=".22"/>'}${p('M-13 0v-66h26v7M-13-52l11-14', 'fill="none" stroke-width="3.4"')}${p('M-24 2h22', 'fill="none"')}${p('M4-24h18l-2-22H6z', n ? 'fill="#cdbb90"' : 'fill="#ffe29a"')}${p('M3-46c2-9 18-9 20 0zM3-24h20v4H3z', `fill="${INK}"`)}${n ? p('M13-27v-5', 'fill="none"') : p('M13-42c5 6 5 8 5 10a5 5 0 0 1-10 0c0-2 1-4 5-10z', 'fill="#c8541c" stroke="none"')}</g>`;
}
/** And the one in a window: two panes and a sill with snow on it. Yellow until he is in. */
function sill(x: number, y: number, n: number) {
  return `<g class="wick ${n ? 'out' : 'lit'}" transform="translate(${x} ${y})">${n ? '' : '<circle cx="0" cy="-20" r="30" fill="#e8a62c" stroke="none" opacity=".26"/>'}${p('M-15 0v-38h30v38z', n ? `fill="${INK}"` : 'fill="#ffdf8e"')}${p('M0-38v38M-15-20h30', n ? 'fill="none" stroke="#cdbb90" stroke-width="1.6"' : 'fill="none"')}${n ? '' : p('M-7-1v-8h5v8zM-4.500-9c3-4 2-6 0-9-3 4-3 6 0 9z', 'fill="#c8541c" stroke="none"')}${p('M-20 0h40v5h-40z')}${p('M-21 0c3-6 8-4 12-5 6-3 12 1 17 0 6-1 11 0 13 5z', 'fill="#f3f1e6" stroke-width="1.4"')}</g>`;
}
const often = (x: number, y: number, n: number, a: number) => { const [one, many] = a >= AreaId.School ? [W.lampOnce, W.lampTimes] : [W.once, W.times]; return `<text class="count" x="${x}" y="${y + 28}">${n === 0 ? W.burning : n === 1 ? one : many.replace('#', n.toLocaleString('en'))}</text>`; };
/** The same drawing somewhere else. */
const put = (x: number, y: number, art: string) => `<g transform="translate(${x} ${y})">${art}</g>`;

// ------------------------------------------------------------------------------------------------ the places
const abbey = () => p('M352 262c36-14 52-72 96-84 40-10 84 0 104 24 20 26 34 48 66 60', `fill="${FLESH}"`) + hatch(560, 204, 9, 6, 6, 8, 17) + hatch(372, 254, 6, 9, -10, -7, 12)
  + house(470, 184, 34, 34, 62, pane(514, 157, 6, 13) + pane(529, 157, 6, 13) + pane(544, 157, 6, 13) + p('M487 137a6 6 0 1 0 .1 0z', `fill="${INK}"`), '#b98a68')
  + p('M436 186v-78l17-24 17 24v78z') + p('M446 122v-9a7 7 0 0 1 14 0v9z', `fill="${INK}"`) + p('M436 128h34M453 84v-15M447 74h12', 'fill="none"') + hatch(462, 134, 6, 0, 8, 7, 0)
  + p('M466 262v-22a21 21 0 0 1 42 0v22z') + p('M473 262v-20a14 14 0 0 1 28 0v20z', `fill="${INK}"`) + p('M455 190c6 12 14 16 20 28M470 190c4 8 8 12 10 24', 'fill="none" stroke-width="1.4"');
const weir = () => p('M566 372l84-18 4 10-84 19z') + p('M584 369v14M602 365v14M620 361v14M638 357v14', 'fill="none"') + house(596, 350, 34, 32, 40, pane(642, 326) + door(607, 350), '#93a08c')
  + `<g transform="translate(588 344)">${p('M0-23a23 23 0 1 0 .1 0z')}${p('M0-15a15 15 0 1 0 .1 0zM0-23v46M-23 0h46M-16-16l32 32M16-16l-32 32', 'fill="none" stroke-width="1.6"')}${p('M0-4a4 4 0 1 0 .1 0z', `fill="${INK}"`)}</g>`;
const FIELD = 'M764 172l52-74c60-16 120-16 184-2l40 70c-86 22-180 24-276 6z';
const field = (inked: boolean) => p(FIELD, inked ? 'fill="none"' : '') + (inked ? each([0, 1, 2, 3, 4, 5, 6], (i) => p(`M${786 + i * 36} ${174 + (i < 4 ? i * 2 : 12 - i * 2)}c${6 - i * 2}-26 ${14 - i * 5}-52 ${24 - i * 8}-${78 + (i > 1 && i < 5 ? 4 : 0)}`, 'fill="none" stroke-width="1.3" opacity=".6"'))
  + each([[800, 160], [822, 138], [840, 165], [858, 120], [872, 150], [896, 168], [946, 118], [956, 160], [982, 142], [1004, 160], [986, 114], [836, 112]] as const, ([x, y]) => p(`M${x} ${y}v-15M${x} ${y - 14}l-4-5M${x} ${y - 14}l4-5M${x} ${y - 9}l-4-5M${x} ${y - 9}l4-5`, 'fill="none" stroke-width="1.5"')) : '')
  + p('M916 158v-54M896 119h40M898 119l-4 13 11-5 3 24h16l3-24 11 5-4-13z') + p('M916 91a9 9 0 1 0 .1 0z') + p('M901 94h30M907 93l3-12h13l3 12z', `fill="${INK}"`);

const LANE = 'M228 126c36 4 66-2 98-10 44-11 70-8 98-46', DEEP = 'M214 132c10-40 44-78 92-88 50-12 104-34 160-22 22 6 24 34 8 52-22 34-66 52-116 58-54 8-106 10-144 0z';
/** The last lane, and everybody's roof with snow on it. The houses get further apart as it goes up. */
const lane = (out: boolean) => { const white = '#f3f1e6'; // alloc-ok: when the map of the parish is opened
  return p(LANE, 'fill="none" stroke-width="2" stroke-dasharray="2 5"') + p('M330 128c10-4 34-5 44 0-8 6-36 6-44 0z', 'fill="#c3d0d0"')
    + each([[242, 110, 15, 11, 19], [276, 100, 15, 11, 20], [312, 92, 16, 11, 21], [284, 132, 14, 10, 18], [352, 84, 15, 11, 19], [384, 114, 14, 10, 18]] as const, ([x, y, w, h, d]) => house(x, y, w, h, d, p(`M${x + w + 5} ${y - 8}h4v5h-4z`, out ? `fill="${INK}"` : 'fill="#e39a3c" stroke-width="1.3"'), white)) // alloc-ok: when the map of the parish is opened
    + house(424, 66, 19, 14, 26, p('M450 58h7v7h-7z', out ? `fill="${INK}"` : 'fill="#ffdf8e" stroke-width="1.6"') + p('M462 38c-5-7 6-10 1-17', 'fill="none" stroke-width="1.5" opacity=".6"') + door(429, 66, 7, 11), white) // alloc-ok: when the map of the parish is opened
    + p('M404 74v-9M411 72v-9M418 70v-9M402 68l18-4', 'fill="none" stroke-width="1.5"') // alloc-ok: when the map of the parish is opened
    // Until he is in, it goes on.
    + (out ? '' : p([[252, 76], [300, 62], [340, 54], [270, 60], [376, 66], [398, 44], [332, 74], [470, 88], [236, 88], [366, 40], [448, 100], [420, 92]].map(([x, y]) => `M${x} ${y}h.1`).join(''), `fill="none" stroke="${white}" stroke-width="4.6" stroke-linecap="round"`)); }; // alloc-ok: when the map of the parish is opened

// ----------------------------------------------------------------------------------------- those that are only ink
const lateHouse = () => house(78, 142, 42, 36, 66, p('M160 76v-17h12v23z') + p('M166 52c-6-8 7-11 1-20-3-5 3-9 1-13', 'fill="none" stroke-width="1.6" opacity=".6"') + door(93, 142, 12, 22) + p('M94 101h10v10h-10z', 'fill="#e39a3c"') + p('M132 114h11v12h-11zM156 114h11v12h-11z', 'fill="#e39a3c"'), '#b98a68') + p('M58 142v-40M58 104h-17M52 104v15H40v-15', 'fill="none"');
const school = () => house(800, 440, 38, 27, 58, door(814, 440, 10, 18) + pane(850, 421, 8, 11) + pane(866, 421, 8, 11) + p('M882 421h8v11h-8z')) + p('M826 382v-13h14v13zM824 369l9-9 9 9z') + p('M833 372v5M886 414v-3M878 418l-4-3M894 418l4-3', 'fill="none"') + p('M838 440l-9 34M850 440l-9 35M836 449h11M833 459h11M830 469h12M824 474l22 3v12M824 474v11', 'fill="none"') + p('M770 478c12 7 30 6 42-3l-4 14c-10 4-24 4-32 0z');
/** The five small jobs, by JobId - 1: also on their own page (ui/nights/jobs.ts), each cut out of the map by its box. */
const toll = () => house(262, 246, 24, 24, 26, door(270, 246, 8, 15)) + p('M252 246v-26M252 226l-52-13M252 230l-52-13M206 214v32', 'fill="none"');
const quarry = () => p('M92 462c12-34 48-50 92-48 48 0 78 18 84 46-20 24-60 34-96 32-40 0-68-10-80-30z') + p('M112 460c12-22 40-32 72-31 34 0 58 10 66 28M134 460c10-13 28-18 50-18s36 6 44 15M112 460l10 14M250 457l-12 17M134 460l8 16M228 457l-7 18', 'fill="none"') + hatch(108, 444, 8, 8, -5, 2, 10) + hatch(200, 430, 6, 9, 4, -2, 10) + p('M160 474l16-6 14 5-1 11-15 5-14-5zM160 474l14 5 16-6M174 479v10', '') + p('M222 416v-42l34 14M222 380l-16 34M250 386v24M245 410h10v8h-10z', 'fill="none"');
const orchard = () => each([[392, 520], [424, 514], [456, 519], [488, 514], [374, 545], [408, 543], [442, 546], [476, 543], [510, 540]] as const, tree) + p('M388 503h.1M396 497h.1M420 495h.1M429 499h.1M453 503h.1M371 527h.1M405 524h.1M412 528h.1M439 529h.1M473 525h.1M507 523h.1M486 497h.1', 'fill="none" stroke-width="4.5" stroke-linecap="round"') + p('M528 552v-32M544 552v-34M528 526h16M528 534h16M528 542h16', 'fill="none"');
const gate = () => p('M920 578v-52h11v52zM972 594v-54h11v54z') + p('M931 536h41v44l-41-8zM931 550l41 4M945 537v38M958 538v40', '') + p('M936 526h32M952 526v-14M944 512h16', 'fill="none"') + p('M918 526h15M970 540h15', 'fill="none" stroke-width="4"');

/** The lych gate, a candle under it, and who has come already. */
const wake = () => p('M452 250v-34M508 250v-34M462 250v-30M498 250v-30', 'fill="none" stroke-width="3.4"') + p('M438 218l16-26h52l16 26z', 'fill="#a9785a"') + p('M448 209h64M455 200h50', 'fill="none" stroke-width="1.1"') + p('M466 246h28v-7h-28z') + p('M477 239v-13h6v13z', 'fill="#f3e2b4"') + p('M480 225c4-5 3-7 0-11-3 4-4 6 0 11z', 'fill="#c8551d" stroke="none"') // alloc-ok: when the map of the parish is opened
  + each([[430, 252], [444, 258], [518, 258], [533, 251], [545, 256]] as const, ([x, y]) => p(`M${x - 5} ${y}c0-12 2-15 5-15s5 3 5 15z`) + p(`M${x} ${y - 23}a4 4 0 1 0 .1 0z`)); // alloc-ok: when the map of the parish is opened

/** A road that goes up and is long, a post with two arms, and three with a lantern each. */
const road = () => p('M20 118c60-4 78-24 60-42s-6-34 44-38 50-22 34-32', 'fill="none" stroke-width="9" opacity=".35"') + p('M96 112v-52M96 66h34l7 6-7 6h-34M96 82h-30l-7 6 7 6h30', '') + each([[36, 108], [50, 106], [64, 101]] as const, ([x, y]) => p(`M${x - 4} ${y}c0-10 1-13 4-13s4 3 4 13z`) + p(`M${x} ${y - 20}a3.4 3.4 0 1 0 .1 0z`) + p(`M${x + 6} ${y - 5}h.1`, 'fill="none" stroke="#c8551d" stroke-width="4.5" stroke-linecap="round"')); // alloc-ok: when the map of the parish is opened
/** One of them alone. */
export const jobDrawing = (job: number) => { const [art, box] = ([[toll, '184 180 150 86'], [quarry, '84 366 200 136'], [orchard, '356 474 200 90'], [gate, '898 498 104 112'], [wake, '418 184 138 82'], [road, '10 0 170 126']] as const)[job - 1]!; return `<svg viewBox="${box}"><g fill="${FLESH}" stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${art()}</g></svg>`; };

const UPPER = 'M618 262c10 28 20 44 52 58 30 14 46 24 60 44', POND = 'M728 362c8 14 18 20 36 26', LOWER = 'M764 388c44 22 80 60 146 82 66 20 130 8 186 52 14 12 24 22 34 32', MOUTH = 'M1130 554c22 16 40 24 80 46';
const ROAD = 'M200 134c36 20 40 70 50 114M362 254c50 14 70 14 128 8M236 258c-60 24-72 70-62 120M330 420c60 50 120 70 190 76M700 520c80 22 190 22 290-14M838 318c40-30 30-100 112-130M1050 446c40 10 56 30 60 46';
const SEA = 'M1275 520c-42 4-66 36-60 60-34 2-68 22-80 75h140z', WAVES: readonly P[] = [[1252, 552], [1240, 582], [1258, 608], [1180, 610]];
/** Where the three candles and the lamp stand, by AreaId. */
const WICKS: readonly P[] = [[446, 200], [884, 352], [866, 148], [1108, 432], [495, 78]];

/** The whole of it. `candles` are how many times each place's candle has been put out, by AreaId. */
export function parishMap(candles: readonly number[], counts: Readonly<Record<string, number>> = {}): string {
  const now = [AreaId.Abbey, AreaId.Weir, AreaId.Field, AreaId.School, AreaId.Snow].map((a) => placeNow(candles, a)), n = (a: number) => candles[a] ?? 0;
  const drawn = (a: number, art: string) => `<g class="spot ${now[a]}">${art}</g>`, named = (a: number, x: number, y: number, most: number) => says(x, y, NIGHTS_UI.areas[a]!, now[a] === 'shut' ? W.shut : (now[a] === 'out' ? PARISH_AFTER : PARISH_PLACES)[a]!, most, now[a]);
  /** A small job: only ink until somebody asks her, then a place to press, with what she has got there under it (nine stubs are all of them). */
  const job = (id: number, dx: number, dy: number, art: string, x: number, y: number, u: { readonly name: string; readonly line: string }, most: number, box: P, size: P) => {
    const open = jobOpen(candles, id), n = counts[`job.${JOB_KEYS[id]}.stubs`] ?? 0, lines = wrap(u.line, most).length;
    return { art: `<g class="unseen${open ? ' work' : ''}">${put(dx, dy, art)}</g>`, says: says(x, y, u.name, u.line, most, open ? '' : 'ink')
      + (n ? `<g class="won" transform="translate(${x} ${y + 26 + lines * 21})">${Array.from({ length: n }, (_, i) => `<path d="M${(i - (n - 1) / 2) * 15 - 4} 0h8v-9h-8zM${(i - (n - 1) / 2) * 15} -11c4-5 3-7 0-11-3 4-4 6 0 11z" fill="#9a3414" stroke="none"/>`).join('')}</g>` : '')
      + (open ? `<rect class="press" data-job="${id}" role="button" tabindex="-1" aria-label="${u.name}" x="${box[0]}" y="${box[1]}" width="${size[0]}" height="${size[1]}" rx="14"/>` : '') };
  };
  /** Over the two hills behind the abbey, once it may be walked at all. */ const long = JOBS_SHOWN >= JobId.Home;
  const jobs = [job(1, 40, 10, toll(), 296, 288, U.toll, 24, [190, 188], [220, 150]), job(2, 70, -30, quarry(), 244, 492, U.quarry, 28, [130, 334], [232, 214]), job(3, 150, -24, orchard(), 604, 554, U.orchard, 24, [500, 444], [212, 170]), job(4, 165, -18, gate(), 966, 566, U.gate, 27, [860, 486], [300, 136]), job(5, -383, 33, wake(), 106, 324, U.wake, 18, [34, 214], [166, 140]), ...(long ? [job(6, 716, 66, `<g transform="scale(.7)">${road()}</g>`, 772, 44, PARISH_LONGWAY, 30, [676, 20], [184, 134])] : [])];
  /** Whether there is a lane at all yet. */ const snowed = now[AreaId.Snow] !== 'shut';
  // Until Hester lets it go there is no water below the mill, only where it was.
  const runs = now[AreaId.Weir] === 'out', wet = '#8fa49a', bed = '#cbb98d';
  const river = [[UPPER, 13, wet], [LOWER, 19, runs ? wet : bed], [MOUTH, 27, runs ? wet : bed], [POND, 34, wet]] as const;
  return `<svg class="parish" viewBox="0 0 ${WIDE} ${HIGH}" role="img" aria-label="${W.label}"><defs><filter id="nib" x="-2%" y="-2%" width="104%" height="104%"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="9"/><feDisplacementMap in="SourceGraphic" scale="3.4" xChannelSelector="R" yChannelSelector="G"/></filter></defs>`
    + `<g filter="url(#nib)" fill="${FLESH}" stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">`
    + p(`M8 10H${WIDE - 8}V${HIGH - 8}H8z`, 'fill="none" stroke-width="2.6"') + p(`M15 17H${WIDE - 15}V${HIGH - 15}H15z`, 'fill="none" stroke-width="1"')
    + wash('M470 266c50-20 60-96 120-100 60-2 90 20 110 50 20 24 40 44 74 52-90 20-220 20-304-2z', '#8a7a4a', 0.3) + (now[AreaId.Field] === 'shut' ? '' : put(170, 0, wash(FIELD, '#d08a1c', 0.55))) + (now[AreaId.School] === 'shut' ? '' : wash('M918 452c-6-50 30-84 78-84 50 0 84 24 82 66-34 26-120 34-160 18z', '#eef0e6', 0.45))
    + (snowed ? wash(DEEP, '#f3f4ee', 0.8) + p('M206 128c6 4 12 4 20-2', 'fill="none" stroke-width="2.2" stroke-dasharray="9 7" opacity=".8"') : hump(236, 112, 92, 58) + hump(290, 146, 84, 48) + hump(262, 72, 76, 34)) + (long ? '' : hump(730, 122, 94, 62) + hump(782, 92, 80, 50)) + hump(400, 530, 80, 38) + hump(1130, 268, 72, 30)
    + p(ROAD, 'fill="none" stroke-width="2.2" stroke-dasharray="9 7" opacity=".8"')
    + each(river, ([d, w]) => p(d, `fill="none" stroke-width="${w + 4.5}"`)) + each(river, ([d, w, c]) => p(d, `fill="none" stroke="${c}" stroke-width="${w}"`))
    + p(SEA, `fill="${wet}" stroke="none"`) + p('M1275 520c-42 4-66 36-60 60-34 2-68 22-80 75', 'fill="none" stroke-width="2.6"') + p('M1275 532c-34 5-52 32-48 58M1204 592c-24 5-46 22-56 63', 'fill="none" stroke-width="1.1" opacity=".7"') + p(WAVES.map(([x, y]) => `M${x - 12} ${y}q6-6 12 0t12 0`).join(''), 'fill="none" stroke-width="1.5"')
    + p('M648 308l13 8M684 328l11 7M740 370l8 9M754 380l11 6', 'fill="none" stroke-width="1.4"') + (runs ? p('M808 416l14 13M858 450l16 9M934 478l17 1M1010 486l16 3M1064 504l14 9M1150 566l13 9M1180 584l13 6', 'fill="none" stroke-width="1.5"') : p('M818 424l4-3M828 434l5 1M880 460l5-3M900 468l2-4M1010 486l5-2M1050 500l5 1M1160 572l5-3', 'fill="none" stroke-width="1.6"'))
    + each([[790, 424], [838, 464], [688, 348], [900, 494], [1040, 524]] as const, reeds) + each([...(snowed ? [] : [[404, 104], [428, 96]] as const), [410, 420], [436, 432], [386, 436], [56, 446], [84, 456], [60, 474], [800, 470], [826, 484], [1176, 436], [1202, 448], [1242, 236]] as readonly P[], tree)
    + drawn(AreaId.Abbey, put(130, 0, abbey())) + drawn(AreaId.Weir, put(164, 4, weir())) + drawn(AreaId.Field, put(170, 0, field(now[AreaId.Field] !== 'shut'))) + drawn(AreaId.School, put(150, 0, school()))
    + (snowed ? drawn(AreaId.Snow, lane(now[AreaId.Snow] === 'out')) : '') + lateHouse() + each(jobs, (j) => j.art)
    // The rose, and how far it is.
    + put(1222, 356, p('M0-40l7 33 25 7-25 7-7 33-7-33-25-7 25-7z') + p('M0-40v80l-7-33zM0-40l7 33L0 0zM-32 0h32l-7-7zM32 0H0l7 7z', `fill="${INK}" stroke-width="1"`))
    + p('M700 616h140M700 609v14M746 612v8M793 612v8M840 609v14', 'fill="none"') + p('M700 616h46v4h-46zM793 616h47v4h-47z', `fill="${INK}" stroke-width="1"`)
    + each(WICKS, ([x, y], a) => (now[a] === 'shut' ? '' : (a === AreaId.School ? lantern : a === AreaId.Snow ? sill : wick)(x, y, n(a)))) + '</g>'
    + `<g fill="${INK}">`
    + says(116, 172, W.house, W.houseLine) + named(0, 510, 300, 25) + named(1, 640, 402, 22) + named(2, 1080, 208, 40)
    + named(3, 1062, 300, 31) + (snowed ? named(4, 328, 157, 25) : '') + each(jobs, (j) => j.says)
    + each(WICKS, ([x, y], a) => (now[a] === 'shut' ? '' : often(x, y, n(a), a)))
    + `<text class="title" x="150" y="614">${W.title}</text><text x="150" y="639">${W.titleUnder}</text><text x="770" y="643">${W.scale}</text><text class="north" x="1222" y="308">${W.north}</text><text class="water" x="1212" y="642">${W.sea}</text></g></svg>`;
}
