/**
 * The painted pictures: keepsakes, skills, slot marks (docs/ICONS.md). Two sheets, decoded once; after that every
 * picture is an element with a background position. The small one is made out of the large (tools/art/icons/build_marks.py).
 */
import { BELONGINGS, CHERISHED, findItem, ITEMS } from '../game/text.ts';
import type { Item } from '../game/game.ts';
import { BELOVED, fondness } from '../game/data/finds.ts';
import { CLASS_COUNT, Rarity } from '../game/ids.ts';
import { h } from './dom.ts';
import { forgeLook } from './look/smithy.ts';

type Cell = readonly [number, number];
interface Sheet { cols: number; rows: number }
interface Marks extends Sheet { skills: Record<string, Cell>; slots: Record<string, Cell> }
interface Atlas extends Marks { keepsakes: Record<string, Cell> }

const FOLDER = new URL(`${import.meta.env.BASE_URL}assets/icons/`, document.baseURI).href;
/** The small sheet, with what the bar and the slots show, is here before the door opens; of the large one with the keepsakes only its list. */
let marks: Marks | null = null, atlas: Atlas | null = null;
let loading: Promise<void> | null = null, rest: Promise<void> | null = null;

const json = <T>(f: string) => fetch(FOLDER + f).then((r) => r.json() as Promise<T>);
let parcel: Promise<[Marks, Atlas, Blob]> | null = null;
/** Sends for the small sheet and the two lists, once. The page does so on its first line, long before anything needs them. */
export const fetchPictures = () => (parcel ??= Promise.all([json<Marks>('marks.json'), json<Atlas>('atlas.json'), fetch(`${FOLDER}marks.webp`).then((r) => r.blob())]));
/** Unpacks a sheet and gives it to the styles. Used from memory under one address: the browser may otherwise load and unpack it a second time for the styles. */
function hang(name: string, sheet: HTMLImageElement, a: Sheet) {
  const { style } = document.documentElement;
  style.setProperty(`--${name}`, `url("${sheet.src}")`); style.setProperty(`--${name}-size`, `${a.cols * 100}% ${a.rows * 100}%`);
  keep.push(sheet);
}
/** The other ways (tools/art/icons/build_ways.py): a sheet of their own, five for each class in the order of the bar. It comes with the keepsakes, once the door is open. */
let ways: Promise<void> | null = null;
export let keepWays: HTMLImageElement | null = null;
const loadWays = () => (ways ??= (async () => {
  try {
    const img = new Image(); img.src = URL.createObjectURL(await fetch(`${FOLDER}ways.webp`).then((r) => r.blob())); await img.decode();
    document.documentElement.style.setProperty('--ways', `url("${img.src}")`); keepWays = img;
  } catch (e) { console.warn('The pictures of the other ways did not load', e); }
})());
export function wayPicture(cls: number, at: number) { const el = h('i', 'wpic'); el.style.backgroundPosition = `${(at - 1) * 25}% ${(cls / (CLASS_COUNT - 1)) * 100}%`; return el; }
/** Never rejects: without its pictures the interface still works, only plainer. */
export function loadPictures(): Promise<void> {
  return (loading ??= (async () => {
    try {
      const [m, a, blob] = await fetchPictures();
      const small = new Image(); small.src = URL.createObjectURL(blob);
      await Promise.all([small.decode(), forgeLook()]); hang('marks', small, m);
      marks = m; atlas = a;
    } catch (e) { console.warn('The interface pictures did not load', e); }
  })());
}
/** A sheet that comes behind the open door: the small one of the two (tools/art/icons/smaller.py), or for a browser that can't read that, the other. */
export async function sheetOf(name: string): Promise<HTMLImageElement> {
  for (const kind of ['avif', 'webp']) {
    const r = await fetch(`${FOLDER}${name}.${kind}`); if (!r.ok) continue;
    const img = new Image(), url = (img.src = URL.createObjectURL(await r.blob()));
    try { await img.decode(); return img; } catch { URL.revokeObjectURL(url); }
  }
  throw new Error(`no ${name}`);
}
/** The keepsakes, once the door is open. Whatever shows one before that has its frame, and the picture comes into it by itself. */
export function loadKeepsakes(): Promise<void> {
  return (rest ??= (async () => {
    void loadWays();
    try { const [, a] = await fetchPictures(); hang('atlas', await sheetOf('atlas'), a); } catch (e) { rest = null; console.warn('The pictures of the keepsakes did not load', e); }
  })());
}
/** Held so that the browser never throws a decoded sheet away. */
export const keep: HTMLImageElement[] = [];

function put(el: HTMLElement, cell: Cell | undefined, sheet: Sheet | null = marks) {
  if (sheet && cell) el.style.backgroundPosition = el.style.maskPosition = `${(cell[0] / (sheet.cols - 1)) * 100}% ${(cell[1] / (sheet.rows - 1)) * 100}%`;
  else el.hidden = true;
  return el;
}

/** An item carries its base's own line, and no two bases share one. */
const byLine = new Map<string, string>();
for (const i of [...ITEMS, ...CHERISHED, ...BELONGINGS]) byLine.set(i.flavour, i.id);
/** Its own picture, or that of the thing it shares one with. */
const pictured = (id: string) => atlas?.keepsakes[id] ?? atlas?.keepsakes[findItem(id)?.pic ?? ''];

export const skillPicture = (id: string) => put(h('i', 'pic deedpic'), marks?.skills[id]);
/** A beloved thing has a string of small lights round it, one lit for each hundred it remembers, and glows more the more there are. */
function lights(times: number) {
  const el = h('span', 'dear'), way = `<rect x="7" y="7" width="86" height="86" rx="9" pathLength="${BELOVED.most}"`; // alloc-ok: when a page or a sheet is made
  el.style.setProperty('--much', (times / BELOVED.most).toFixed(2)); // alloc-ok: as above
  el.innerHTML = `<svg viewBox="0 0 100 100">${way} class="all"/>${times > 0 ? `${way} class="lit" stroke-dasharray="${'0 1 '.repeat(times)}0 ${BELOVED.most * 2}"/>` : ''}</svg>`; // alloc-ok: as above
  return el;
}
export function keepsakePicture(it: Pick<Item, 'base' | 'line' | 'rarity' | 'count'>) {
  const el = put(h('i', 'pic'), pictured(it.base || (byLine.get(it.line) ?? '')), atlas);
  if (it.rarity === Rarity.Beloved) el.append(lights(fondness(it.count)));
  return el;
}
const SLOTS = ['snuffer', 'shroud', 'lantern', 'ring', 'hood', 'gloves', 'boots', 'brooch'] as const;
/** One flat shape in the colour of the text, for empty places and small sizes. */
export const slotMark = () => h('i', 'mark');
/** cls: whose, because each of the six holds something else. */
export function setMark(el: HTMLElement, slot: number, cls = 0) {
  const own = slot === 0 ? HELD[cls] : undefined; el.hidden = false;
  el.style.maskImage = own ?? ''; el.style.maskSize = own ? '100% 100%' : '';
  if (own) el.style.maskPosition = '0 0'; else put(el, marks?.slots[SLOTS[slot] ?? '']);
}
/** By ClassId: the bell, the spade, the key, the ribboned staff and the blackthorn, cut as plainly as the painted marks. The Mourner's snuffer is on the sheet. */
const held = (inner: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g transform="rotate(24 50 50)" fill="none" stroke="#000" stroke-width="8" stroke-linecap="round" stroke-linejoin="round">${inner}</g></svg>`)}")`, solid = 'fill="#000" stroke="none"';
const HELD: readonly (string | undefined)[] = [undefined,
  held(`<path d="M50 5v14" stroke-width="7"/><path ${solid} d="M50 14c17 0 24 12 26 28 1 15 5 23 13 30H11c8-7 12-15 13-30 2-16 9-28 26-28z"/><path d="M12 80h76" stroke-width="7"/><circle ${solid} cx="50" cy="91" r="7"/>`),
  held(`<path d="M36 7h28M50 8v44"/><path ${solid} d="M27 47h46v23c0 13-11 20-23 27-12-7-23-14-23-27z"/>`),
  held(`<circle cx="50" cy="21" r="14"/><path d="M50 36v57M53 74h17M53 89h20"/><path d="M42 44h16" stroke-width="6"/>`),
  held(`<path d="M46 15v81"/><circle ${solid} cx="46" cy="10" r="8"/><path d="M50 25c17-3 13 13 28 11M50 27c13 4 6 19 22 27M50 29c7 9-1 20 8 34" stroke-width="6"/>`),
  held(`<path d="M52 30v66"/><path ${solid} d="M36 14c4-11 26-12 31-1 4 10-3 20-15 20-11 0-19-9-16-19z"/><path d="M52 48l13-7M52 64l-12-7M52 80l11-6" stroke-width="6"/>`),
];
