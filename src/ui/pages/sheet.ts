/** What a keepsake is, written out: beside the pointer, and next to what is worn in its place. */
import type { Affix, Game, Item } from '../../game/game.ts';
import { AFFIXES, FOR_CLASS, HOUSE_UI, type AffixId } from '../../game/text.ts';
import { keepsakePicture } from '../atlas.ts';
import { h, screen } from '../dom.ts';
import { keyCap, RARITY_CLASS } from '../look/look.ts';
import { beads, change, kindOf, price } from './parts.ts';
import { Rarity } from '../../game/ids.ts';
import { sellPrice, setOf, wornOf } from '../../game/keepsakes.ts';
import { FINDS_UI } from '../../game/words/finds.ts';
import { shown } from './sums.ts';
import { PW, RARITY } from './words.ts';

export interface SheetLook { against?: Item | null; compare?: boolean; worn?: boolean; keys?: readonly (readonly [string, string])[]; cost?: { price: number; poor: boolean; word: string }; worth?: boolean; /** It belongs to another class: says to whom, and compares nothing. */ other?: boolean; /** The game, to say how many of somebody's things are worn. */ set?: Game }

const unit = (stat: string) => (AFFIXES[stat as AffixId]?.stat.includes('%') ? '%' : '');

/** With `compare`, each figure says how it differs from the thing it would replace. */
export function sheet(it: Item, o: SheetLook): HTMLElement {
  const r = RARITY[it.rarity]!, el = h('article', `sheet lk-tip ${r.cls}`);
  if (o.worn) el.append(h('p', 'ribbon', HOUSE_UI.worn));
  el.append(h('header', '', h('span', `lk-cell ${RARITY_CLASS[it.rarity]}`, keepsakePicture(it)), h('div', '', h('h4', `lk-r${it.rarity}`, it.name), h('p', 'kind', kindOf(it)), ...(o.other ? [h('p', 'whose', FOR_CLASS[it.cls]!)] : []), ...(it.steps ? [beads(it.steps)] : []))));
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
  if (it.rarity === Rarity.Beloved) el.append(h('p', 'fond', FINDS_UI.remembers.replace('#', String(it.count))));
  el.append(h('p', 'line', it.line));
  const set = setOf(it), g = o.set;
  if (set) {
    // Whose it was, and what their things do together: lit as far as they are worn.
    const n = g ? wornOf(g, set.id) : 0;
    el.append(h('div', 'set', h('p', 'whose', set.name), h('p', 'under', set.under), h('ul', 'lines', ...set.lines.map((l) => h('li', n >= l.n ? 'has' : '', h('i', '', String(l.n)), h('span', '', l.text)))), h('p', 'worn', FINDS_UI.worn.replace('#', String(n)))));
  }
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
    const t = this.el, gap = 1.2 * screen.unit * 10, edge = 8, r = at.getBoundingClientRect(), p = (at.closest('.pg') ?? at).getBoundingClientRect(), left = p.left > screen.w - p.right + 4;
    let w = t.offsetWidth; const beside = (left ? p.left : screen.w - p.right) - gap - edge;
    // What is worn there now comes along only where the window has room for both beside the page: the sheet itself already says what would change.
    if (sheets.length > 1 && beside < w) { sheets[1]!.remove(); w = t.offsetWidth; }
    const hh = t.offsetHeight;
    let x: number, low = screen.h - edge, toLeft = left;
    if (beside >= w) { x = left ? p.left - gap - w : p.right + gap; if (!at.closest('.house')) low -= screen.hud; } else {
      // No room at all: over the other half of the page, never over the half that is being looked through.
      const own = (at.closest('.grid, .shelf, .her') ?? at).getBoundingClientRect(); toLeft = own.left > screen.w - own.right;
      x = toLeft ? own.left - gap - w : own.right + gap; low = Math.min(low, p.bottom - gap);
    }
    t.classList.toggle('leftward', toLeft);
    t.style.transform = `translate(${Math.round(Math.max(edge, Math.min(screen.w - w - edge, x)))}px,${Math.round(Math.max(edge, Math.min(low - hh, r.top - gap)))}px)`;
    if (!this.on) { this.on = true; t.classList.add('on'); }
  }
  hide() { if (this.on) { this.on = false; this.el.classList.remove('on'); } }
}
