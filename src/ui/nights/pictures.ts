/**
 * What somebody left: its picture out of the second sheet (tools/art/icons/build_kind.py), and the slip that says what it is.
 * Every row of them, in the corner, among her keepsakes and in the ledger, is made here.
 */
import { KINDNESS_COUNT, KINDNESS_IDS, KINDNESS_MOST, kindFor } from '../../game/data/nights.ts';
import type { RunState } from '../../game/game.ts';
import { CLASSES } from '../../game/text.ts';
import { KINDNESSES, NIGHTS_UI } from '../../game/words/nights.ts';
import { h, screen } from '../dom.ts';
import { handText } from '../caps.ts';

interface Sheet { cols: number; rows: number; kindnesses: Record<string, readonly [number, number]> }
const FOLDER = new URL(`${import.meta.env.BASE_URL}assets/icons/`, document.baseURI).href;
let sheet: Sheet | null = null, loading: Promise<void> | null = null, painting: Promise<void> | null = null;
/** Held, or the browser may throw the decoded sheet away. */
export let keepKind: HTMLImageElement | null = null;
/** Where each one is on it: before the door opens. Never rejects: without its pictures a dish still has its words. */
export function loadKind(): Promise<void> {
  return (loading ??= (async () => {
    try { sheet = await fetch(`${FOLDER}kind.json`).then((r) => r.json() as Promise<Sheet>); } catch (e) { console.warn('The list of the kindnesses did not load', e); }
  })());
}
/** The pictures themselves, once it is open: the first dish stands behind the first lamp. */
export function paintKind(): Promise<void> {
  return (painting ??= (async () => {
    try {
      const blob = await fetch(`${FOLDER}kind.webp`).then((r) => r.blob()), img = new Image(); await loadKind();
      img.src = URL.createObjectURL(blob); await img.decode();
      const { style } = document.documentElement; style.setProperty('--kind', `url("${img.src}")`); if (sheet) style.setProperty('--kind-size', `${sheet.cols * 100}% ${sheet.rows * 100}%`);
      keepKind = img;
    } catch (e) { painting = null; console.warn('The pictures of the kindnesses did not load', e); }
  })());
}

/** Where on the sheet each one is, by index into KINDNESS_IDS, made once. */
const AT: string[] = [];
export function placeKind(el: HTMLElement, k: number) {
  if (AT.length === 0 && sheet) for (let i = 0; i < KINDNESS_COUNT; i++) { const c = sheet.kindnesses[KINDNESS_IDS[i]!]; AT.push(c ? `${(c[0] / (sheet.cols - 1)) * 100}% ${(c[1] / (sheet.rows - 1)) * 100}%` : ''); } // alloc-ok: once
  const at = AT[k] ?? ''; el.hidden = at === ''; el.style.backgroundPosition = at;
}
export const kindPicture = (k: number) => { const el = h('i', 'kpic'); placeKind(el, k); return el; };

/** Those she has, in the order they came, each once. Fills `list`, answers how many. */
export function held(run: RunState, list: Uint8Array): number {
  let n = 0;
  for (let i = 0; i < run.order.length; i++) { const k = run.order[i]!; let seen = false; for (let j = 0; j < n; j++) if (list[j] === k) seen = true; if (!seen) list[n++] = k; }
  return n;
}
const LIST = new Uint8Array(KINDNESS_COUNT);

/** One of them in a row: its picture, how many of it, and its slip when the pointer rests on it. */
export function gift(k: number, n: number, slip: Slip): HTMLElement {
  const own = kindFor(k), el = h('span', `gift${own >= 0 ? ` own c${own}` : ''}`, kindPicture(k), ...(n > 1 ? [h('b', '', String(n))] : []));
  el.setAttribute('aria-label', `${KINDNESSES[KINDNESS_IDS[k]!].name}. ${handText(KINDNESSES[KINDNESS_IDS[k]!].line)}`);
  el.addEventListener('pointerenter', () => slip.show(el, k, n)); el.addEventListener('pointerleave', () => slip.hide());
  return el;
}
/** All she has, as a row. Runs when something was given or a page opens, never by the frame. */
export const gifts = (run: RunState, slip: Slip): HTMLElement[] => { const n = held(run, LIST); return Array.from({ length: n }, (_, i) => gift(LIST[i]!, run.gifts[LIST[i]!]!, slip)); };

/** The slip beside whatever the pointer rests on. There is one, over everything. */
export class Slip {
  readonly el = h('div', 'lk-tip nslip');
  constructor(root: HTMLElement) { this.el.setAttribute('role', 'tooltip'); root.append(this.el); }
  show(at: Element, k: number, n: number) {
    const t = KINDNESSES[KINDNESS_IDS[k]!], own = kindFor(k), most = KINDNESS_MOST[k]!;
    this.put(at, h('div', 'head', kindPicture(k), h('div', '', h('h4', '', t.name), ...(own >= 0 ? [h('em', `c${own}`, CLASSES[own]!.name)] : []), ...(most > 1 ? [h('em', '', NIGHTS_UI.times[n] ?? '')] : []))), h('p', '', handText(t.line)), h('p', 'from', t.from));
  }
  /** Anything else that wants to be explained: a heading and lines. */
  say(at: Element, head: string, ...lines: string[]) { this.put(at, h('h4', '', head), ...lines.map((l) => h('p', '', l))); }
  private put(at: Element, ...what: HTMLElement[]) {
    const el = this.el; el.replaceChildren(...what); el.classList.add('on');
    const r = at.getBoundingClientRect(), w = el.offsetWidth, hh = el.offsetHeight, gap = 1.2 * 10 * screen.unit, left = r.left > screen.w / 2;
    let x = left ? r.right - w : r.left, y = r.bottom + gap; if (y + hh > screen.h - 8) y = r.top - gap - hh;
    x = Math.max(8, Math.min(screen.w - w - 8, x)); el.style.transform = `translate(${Math.round(x)}px,${Math.round(Math.max(8, y))}px)`;
  }
  hide() { this.el.classList.remove('on'); }
}
