/** What a keepsake is, written out: beside the pointer, and next to what is worn in its place. */
import type { Affix, Item } from '../../game/game.ts';
import { AFFIXES, HOUSE_UI, type AffixId } from '../../game/text.ts';
import { keepsakePicture } from '../atlas.ts';
import { h, screen } from '../dom.ts';
import { keyCap, RARITY_CLASS } from '../look/look.ts';
import { beads, change, price } from './parts.ts';
import { sellPrice } from '../../game/keepsakes.ts';
import { shown } from './sums.ts';
import { PW, RARITY, SLOT_NAMES } from './words.ts';

export interface SheetLook { against?: Item | null; compare?: boolean; worn?: boolean; keys?: readonly (readonly [string, string])[]; cost?: { price: number; poor: boolean; word: string }; worth?: boolean }

const unit = (stat: string) => (AFFIXES[stat as AffixId]?.stat.includes('%') ? '%' : '');

/** With `compare`, each figure says how it differs from the thing it would replace. */
export function sheet(it: Item, o: SheetLook): HTMLElement {
  const r = RARITY[it.rarity]!, el = h('article', `sheet lk-tip ${r.cls}`);
  if (o.worn) el.append(h('p', 'ribbon', HOUSE_UI.worn));
  el.append(h('header', '', h('span', `lk-cell ${RARITY_CLASS[it.rarity]}`, keepsakePicture(it)), h('div', '', h('h4', `lk-r${it.rarity}`, it.name), h('p', 'kind', `${r.name} ${SLOT_NAMES[it.slot]!.toLowerCase()}`), ...(it.steps ? [beads(it.steps)] : []))));
  const list = h('ul', 'lines'), against = o.against ?? null;
  const row = (a: Affix, by: number, gone: boolean) => {
    const li = h('li', gone ? 'gone' : '', h('span', '', a.text));
    if (o.compare && Math.abs(by) > 0.05) li.append(change(by, shown(Math.abs(by)) + unit(a.stat)));
    list.append(li);
  };
  for (const a of it.affixes) row(a, a.value - (against?.affixes.find((w) => w.stat === a.stat)?.value ?? 0), false);
  if (o.compare && against) for (const w of against.affixes) if (!it.affixes.some((a) => a.stat === w.stat)) row(w, -w.value, true);
  if (list.childElementCount) el.append(list);
  if (it.effectText) el.append(h('p', 'effect', it.effectText));
  el.append(h('p', 'line', it.line));
  const foot = h('footer');
  if (o.cost) foot.append(h('span', `comes${o.cost.poor ? ' poor' : ''}`, o.cost.word, price(o.cost.price, !o.cost.poor)));
  else if (o.worth) foot.append(h('span', 'comes', PW.worth, price(sellPrice(it))));
  if (o.keys) for (const [k, what] of o.keys) foot.append(h('span', 'does', keyCap(k), what));
  if (foot.childElementCount) el.append(foot);
  return el;
}

/** The sheets that follow the choice about. */
export class Tip {
  readonly el = h('div', 'tip');
  private on = false;
  constructor() { this.el.setAttribute('role', 'tooltip'); }
  show(at: Element, ...sheets: HTMLElement[]) {
    this.el.replaceChildren(...sheets);
    const r = at.getBoundingClientRect(), t = this.el, gap = 1.2 * screen.unit * 10, edge = 8;
    t.classList.remove('stack'); let w = t.offsetWidth, hh = t.offsetHeight;
    // Beside the place, on the side with more room; never over it, never off the screen.
    const left = r.left > screen.w - r.right, side = left ? r.left : screen.w - r.right;
    // Clear of the whole page where the window has the room, else next to the place itself.
    const p = at.closest('.pg')?.getBoundingClientRect(), clear = p && (left ? p.left : screen.w - p.right) > w + gap + edge ? p : r;
    if (t.classList.toggle('stack', this.el.childElementCount > 1 && side < w + gap + edge)) { w = t.offsetWidth; hh = t.offsetHeight; }
    // The sheet of the thing itself always lies next to the pointer.
    t.classList.toggle('leftward', left);
    const x = left ? clear.left - gap - w : clear.right + gap, y = r.top - gap;
    t.style.transform = `translate(${Math.round(Math.max(edge, Math.min(screen.w - w - edge, x)))}px,${Math.round(Math.max(edge, Math.min(screen.h - hh - edge, y)))}px)`;
    if (!this.on) { this.on = true; t.classList.add('on'); }
  }
  hide() { if (this.on) { this.on = false; this.el.classList.remove('on'); } }
}
