/** The small things every page is made of: places for keepsakes, prices, buttons, wax beads, emblems. */
import { EFFECT_SCORE } from '../../game/data/items.ts';
import { WEIGHT_MARK } from '../nights/marks.ts';
import type { Item } from '../../game/game.ts';
import { Where } from '../../game/game.ts';
import { fits } from '../../game/keepsakes.ts';
import { FOR_CLASS, HOUSE_UI, slotName, UI, withNumber } from '../../game/text.ts';
import { keepsakePicture, setMark, slotMark } from '../atlas.ts';
import { h, svg } from '../dom.ts';
import { button as plate, price, RARITY_CLASS } from '../look/look.ts';
import { fondness } from '../../game/data/finds.ts';
import { STRENGTHEN } from '../../game/data/home.ts';
import { DOWN, UP } from './drawings.ts';
import { RARITY } from './words.ts';

export { price } from '../look/look.ts';

/** Better, worse or the same, by shape as well as by colour. */
export function change(by: number, text: string) {
  return h('span', `by ${by > 0 ? 'plus' : 'minus'}`, svg(by > 0 ? UP : DOWN), `${by > 0 ? '+' : '\u2212'}${text}`);
}

export const dipped = (steps: number) => (steps === 1 ? HOUSE_UI.stepOne : withNumber(HOUSE_UI.steps, steps));
/** How the bead at place i looks: five in a row, plain wax first, red over it from the sixth coat, gold over that from the eleventh. */
const BEAD = ['', 'on', 'on red', 'on gold'] as const;
const bead = (steps: number, i: number) => h('i', BEAD[Math.ceil((steps - i) / STRENGTHEN.well)] ?? (steps > i ? 'on gold' : ''));
/** Five wax beads for the coats it has had. */
export function beads(steps: number, cls = '') {
  const b = h('span', `beads ${cls}`); b.setAttribute('aria-label', dipped(steps));
  for (let i = 0; i < STRENGTHEN.well; i++) b.append(bead(steps, i));
  return b;
}

/** "12 of 20", for the head of a grid. */
export const outOf = (n: number, most: number) => `${n} / ${most}`;

/** A button of the look that the arrows can reach. cls `main` is the tablet of wax, `small` the little one. */
export function button(text: string, cls: string, fn: () => void) {
  const b = plate(text, fn, { main: cls === 'main', small: cls === 'small', cls: `nav ${cls}` }); b.tabIndex = -1; return b;
}

/** Milliseconds in which a second press on the same spot is not meant for what has moved up into it. */
export const SETTLE = 260;
export interface Look { price?: number; poor?: boolean; verdict?: number; dim?: boolean; chosen?: boolean; /** Whoever is out can't use it. */ other?: boolean; /** Whose place it is, while it is empty. */ cls?: number }

/** One place a keepsake can lie in. Made once, filled again whenever something moves. */
export class Cell {
  readonly el = h('button', 'cell nav'); item: Item | null = null;
  readonly where: Where; readonly index: number;
  /** Until when a press here is taken for the end of the last one: another thing has just moved in. */
  private hot = 0;
  get settling() { return performance.now() < this.hot; }
  private readonly box = h('span', 'lk-cell'); private was = '';
  constructor(where: Where, index: number) {
    this.where = where; this.index = index; this.el.type = 'button'; this.el.tabIndex = -1; this.el.append(this.box); of.set(this.el, this);
  }
  set(it: Item | null, look: Look = {}) {
    const slot = this.where === Where.Worn ? this.index : -1;
    // A place that has not changed keeps its picture, so nothing flickers.
    const key = it ? `${it.base}|${it.steps}|${it.rarity}|${fondness(it.count)}|${look.price ?? ''}|${look.verdict ?? 0}|${!!look.poor}|${!!look.other}` : `-${slot}|${look.cls ?? 0}`;
    if (key !== this.was || it !== this.item) {
      if (it && it !== this.item && this.where !== Where.Worn && this.el.closest('.pg.on')) this.hot = performance.now() + SETTLE;
      this.was = key; this.item = it; this.box.replaceChildren();
      if (it) {
        this.box.append(keepsakePicture(it));
        if (it.steps) this.box.append(h('span', 'coats', ...Array.from({ length: Math.min(it.steps, STRENGTHEN.well) }, (_, i) => bead(it.steps, i))));
        if (it.heavy) this.box.append(svg(WEIGHT_MARK, 'dense'));
        if ((look.verdict ?? 0) > 0) this.box.append(svg(UP, 'mk up'));
        if (look.price !== undefined) this.box.append(h('span', 'ticket', price(look.price, !look.poor)));
      } else if (slot >= 0) { const m = slotMark(); setMark(m, slot, look.cls); this.box.append(m); }
      this.el.setAttribute('aria-label', it ? `${it.name}, ${kindOf(it)}${look.other ? `. ${FOR_CLASS[it.cls]}` : ''}` : slot >= 0 ? `${slotName(slot, look.cls ?? -1)}: ${UI.slotEmpty}` : UI.slotEmpty);
    }
    this.box.className = `lk-cell ${it ? RARITY_CLASS[it.rarity] : 'empty'}`;
    this.el.classList.toggle('poor', !!look.poor); this.el.classList.toggle('dim', !!look.dim); this.el.classList.toggle('other', !!look.other); this.el.classList.toggle('chosen', !!look.chosen);
  }
}
export const of = new WeakMap<Element, Cell>();

export function grid(where: Where, n: number, cls: string) {
  const cells = Array.from({ length: n }, (_, i) => new Cell(where, i));
  return { cells, el: h('div', `grid ${cls}`, ...cells.map((c) => c.el)) };
}

/** "kept bell": how good it is and what it is, by the name its own class has for it. */
export const kindOf = (it: Item) => `${RARITY[it.rarity]!.name} ${slotName(it.slot, it.cls).toLowerCase()}`;
/** What so many of somebody's things are worth together, in the points of a named effect. */
const TOGETHER = [0, 0, EFFECT_SCORE * 0.3, EFFECT_SCORE * 1.3, EFFECT_SCORE * 1.8] as const;
/** 1 when it scores better than what is worn there, -1 worse, 0 much the same, or not to be compared: somebody else's. */
export function verdict(it: Item, worn: readonly (Item | null)[], cls: number) {
  const w = worn[it.slot];
  if (!fits(it, cls)) return 0;
  // What somebody's things do together goes with the one that is taken off, and comes with the one that is missing.
  const theirs = (of: Item['of']) => { if (!of) return 0; const n = worn.reduce((k, o) => k + (o?.of === of ? 1 : 0), 0), was = of === w?.of; return TOGETHER[Math.min(4, was ? n : n + 1)]! - TOGETHER[Math.min(4, was ? n - 1 : n)]!; };
  const its = it.score + (w && w.of === it.of ? 0 : theirs(it.of)), hers = w ? w.score + (w.of === it.of ? 0 : theirs(w.of)) : 0;
  return !w || its > hers * 1.02 ? 1 : its < hers * 0.98 ? -1 : 0;
}
