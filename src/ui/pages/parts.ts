/** The small things every page is made of: places for keepsakes, prices, buttons, wax beads, emblems. */
import type { Item } from '../../game/game.ts';
import { Where } from '../../game/game.ts';
import { HOUSE_UI, UI, withNumber } from '../../game/text.ts';
import { keepsakePicture, setMark, slotMark } from '../atlas.ts';
import { h, num, svg } from '../dom.ts';
import { STRENGTHEN } from './money.ts';
import { COIN, DOWN, UP } from './drawings.ts';
import { RARITY, SLOT_NAMES } from './words.ts';

export const price = (n: number, cls = '') => h('span', `price ${cls}`, svg(COIN), num(n));

/** Better, worse or the same, by shape as well as by colour. */
export function change(by: number, text: string) {
  return h('span', `by ${by > 0 ? 'plus' : 'minus'}`, svg(by > 0 ? UP : DOWN), `${by > 0 ? '+' : '\u2212'}${text}`);
}

export const dipped = (steps: number) => (steps === 1 ? HOUSE_UI.stepOne : withNumber(HOUSE_UI.steps, steps));
/** Five wax beads, one for each coat. */
export function beads(steps: number, cls = '') {
  const b = h('span', `beads ${cls}`); b.setAttribute('aria-label', dipped(steps));
  for (let i = 0; i < STRENGTHEN.steps; i++) b.append(h('i', i < steps ? 'on' : ''));
  return b;
}

/** "12 of 20", for the head of a grid. */
export const outOf = (n: number, most: number) => `${n} / ${most}`;

export function button(text: string, cls: string, fn: () => void) {
  const b = h('button', `act nav ${cls}`, text); b.type = 'button'; b.tabIndex = -1; b.addEventListener('click', fn); return b;
}

export interface Look { price?: number; poor?: boolean; verdict?: number; dim?: boolean; chosen?: boolean }

/** One place a keepsake can lie in. Made once, filled again whenever something moves. */
export class Cell {
  readonly el = h('button', 'cell nav'); item: Item | null = null;
  readonly where: Where; readonly index: number;
  private readonly box = h('span', 'slot'); private was = '';
  constructor(where: Where, index: number) {
    this.where = where; this.index = index; this.el.type = 'button'; this.el.tabIndex = -1; this.el.append(this.box); of.set(this.el, this);
  }
  set(it: Item | null, look: Look = {}) {
    const slot = this.where === Where.Worn ? this.index : -1;
    // A place that has not changed keeps its picture, so nothing flickers.
    const key = it ? `${it.base}|${it.steps}|${it.rarity}|${look.price ?? ''}|${look.verdict ?? 0}` : `-${slot}`;
    if (key !== this.was || it !== this.item) {
      this.was = key; this.item = it; this.box.replaceChildren();
      if (it) {
        this.box.append(keepsakePicture(it));
        if (it.steps) this.box.append(h('span', 'coats', ...Array.from({ length: it.steps }, () => h('i'))));
        if (look.verdict) this.box.append(svg(look.verdict > 0 ? UP : DOWN, look.verdict > 0 ? 'mk up' : 'mk down'));
        if (look.price !== undefined) this.box.append(price(look.price, 'tag'));
      } else if (slot >= 0) { const m = slotMark(); setMark(m, slot); this.box.append(m); }
      this.el.setAttribute('aria-label', it ? `${it.name}, ${RARITY[it.rarity]!.name} ${SLOT_NAMES[it.slot]!.toLowerCase()}` : slot >= 0 ? `${SLOT_NAMES[slot]!}: ${UI.slotEmpty}` : UI.slotEmpty);
    }
    this.box.className = `slot ${it ? RARITY[it.rarity]!.cls : 'empty'}${look.price !== undefined ? ' priced' : ''}`;
    this.el.classList.toggle('poor', !!look.poor); this.el.classList.toggle('dim', !!look.dim); this.el.classList.toggle('chosen', !!look.chosen);
  }
}
export const of = new WeakMap<Element, Cell>();

export function grid(where: Where, n: number, cls: string) {
  const cells = Array.from({ length: n }, (_, i) => new Cell(where, i));
  return { cells, el: h('div', `grid ${cls}`, ...cells.map((c) => c.el)) };
}

/** 1 when it scores better than what is worn there, -1 worse, 0 much the same. */
export function verdict(it: Item, worn: readonly (Item | null)[]) {
  const w = worn[it.slot];
  return !w || it.score > w.score * 1.02 ? 1 : it.score < w.score * 0.98 ? -1 : 0;
}
