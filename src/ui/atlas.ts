/**
 * The painted pictures: keepsakes, skills, slot marks (docs/ICONS.md). One sheet, loaded and decoded
 * behind the loading bar; after that every picture is an element with a background position.
 */
import { CHERISHED, ITEMS } from '../game/text.ts';
import type { Item } from '../game/game.ts';
import { h } from './dom.ts';
import { forgeLook } from './look/smithy.ts';

type Cell = readonly [number, number];
interface Atlas { image: string; cols: number; rows: number; keepsakes: Record<string, Cell>; skills: Record<string, Cell>; slots: Record<string, Cell> }

const FOLDER = new URL(`${import.meta.env.BASE_URL}assets/icons/`, document.baseURI).href;
let atlas: Atlas | null = null;
let loading: Promise<void> | null = null;

let parcel: Promise<[Atlas, Blob]> | null = null;
/** Sends for the sheet and its list, once. The page does so on its first line, long before anything needs them. */
export const fetchPictures = () => (parcel ??= Promise.all([fetch(`${FOLDER}atlas.json`).then((r) => r.json() as Promise<Atlas>), fetch(`${FOLDER}atlas.webp`).then((r) => r.blob())]));
/** Never rejects: without its pictures the interface still works, only plainer. */
export function loadPictures(): Promise<void> {
  return (loading ??= (async () => {
    try {
      const [a, blob] = await fetchPictures(), sheet = new Image();
      // Used from memory under one address: the browser may otherwise load and unpack it a second time for the styles.
      sheet.src = URL.createObjectURL(blob);
      await Promise.all([sheet.decode(), forgeLook()]);
      const { style } = document.documentElement;
      style.setProperty('--atlas', `url("${sheet.src}")`); style.setProperty('--atlas-size', `${a.cols * 100}% ${a.rows * 100}%`);
      keep = sheet; atlas = a;
    } catch (e) { console.warn('The interface pictures did not load', e); }
  })());
}
/** Held so that the browser never throws the decoded sheet away. */
export let keep: HTMLImageElement | null = null;

function put(el: HTMLElement, cell: Cell | undefined) {
  if (atlas && cell) { el.style.backgroundPosition = el.style.maskPosition = `${(cell[0] / (atlas.cols - 1)) * 100}% ${(cell[1] / (atlas.rows - 1)) * 100}%`; }
  else el.hidden = true;
  return el;
}

/** An item carries its base's own line, and no two bases share one. */
const byLine = new Map<string, string>();
for (const i of [...ITEMS, ...CHERISHED]) byLine.set(i.flavour, i.id);

export const skillPicture = (id: string) => put(h('i', 'pic'), atlas?.skills[id]);
export const keepsakePicture = (it: Item) => put(h('i', 'pic'), atlas?.keepsakes[it.base || (byLine.get(it.line) ?? '')]);
const SLOTS = ['snuffer', 'shroud', 'lantern', 'ring', 'hood', 'gloves', 'boots', 'brooch'] as const;
/** One flat shape in the colour of the text, for empty places and small sizes. */
export const slotMark = () => h('i', 'mark');
export function setMark(el: HTMLElement, slot: number) { el.hidden = false; put(el, atlas?.slots[SLOTS[slot] ?? '']); }
