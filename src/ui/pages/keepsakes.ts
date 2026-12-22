/** What she wears and carries. The fight stays visible on the left. */
import { Where, type Item } from '../../game/game.ts';
import { SLOT_COUNT, UiSound } from '../../game/ids.ts';
import { HOUSE_UI, UI, type AffixId } from '../../game/text.ts';
import { h, svg } from '../dom.ts';
import { uiSound } from '../shell.ts';
import { MOURNER } from './drawings.ts';
import { Page, type Host } from './page.ts';
import { button, Cell, change, grid, outOf, verdict } from './parts.ts';
import { said, shown, SHOWN, sums } from './sums.ts';
import { PW, SLOT_NAMES, SUMS } from './words.ts';

/** Slots down her left side and down her right, by the part of her they cover. */
const LEFT = [4, 1, 5, 0], RIGHT = [7, 3, 2, 6];

export class KeepsakesPage extends Page {
  private readonly worn: Cell[] = []; private readonly bag = grid(Where.Bag, 20, 'bag');
  private readonly count = h('span', 'count'); private readonly level = h('p', 'aside');
  private readonly rows = new Map<AffixId, { n: HTMLElement; by: HTMLElement; row: HTMLElement }>();
  private readonly parts: Element[] = []; private lit = -1;

  constructor(host: Host) {
    super(host, 'pg-keepsakes', UI.keepsakes);
    for (let s = 0; s < SLOT_COUNT; s++) this.worn.push(new Cell(Where.Worn, s));
    const side = (slots: number[], cls: string) => h('div', `side ${cls}`, ...slots.map((s) => h('div', 'place', this.worn[s]!.el, h('em', '', SLOT_NAMES[s]!))));
    const figure = svg(MOURNER);
    for (let s = 0; s < SLOT_COUNT; s++) this.parts.push(figure.querySelector(`[data-part="${s}"]`)!);
    const list = h('dl', 'sums');
    for (const id of SHOWN) { const n = h('dd'), by = h('span', 'move'), row = h('div', '', h('dt', '', SUMS[id]), by, n); this.rows.set(id, { n, by, row }); list.append(row); }
    this.el.append(this.head(h('h2', 'lk-title', UI.keepsakes), this.level),
      h('div', 'body',
        h('div', 'her', side(LEFT, 'l'), h('div', 'stand', figure), side(RIGHT, 'r')),
        h('div', 'ledger', h('h3', 'lk-head', PW.sums), list),
        h('div', 'carried', h('h3', 'lk-head', HOUSE_UI.bag, this.count, button(HOUSE_UI.sort, 'small', () => this.sort())), this.bag.el)),
      h('p', 'keys', PW.keepsakeKeys));
  }
  draw() {
    const { ps } = this.g;
    this.money();
    for (let s = 0; s < SLOT_COUNT; s++) { const it = ps.equipped[s] ?? null; this.worn[s]!.set(it); this.parts[s]!.classList.toggle('bare', !it); }
    this.bag.cells.forEach((c, i) => { const it = ps.bag[i] ?? null; c.set(it, it ? { verdict: Math.max(0, verdict(it, ps.equipped)) } : {}); });
    this.count.textContent = outOf(ps.bag.length, ps.bagMax);
    this.level.textContent = `${UI.level} ${ps.level}`;
    this.sums(-1, undefined);
  }
  private sums(slot: number, instead: Item | null | undefined) {
    const get = sums(this.g, slot, instead);
    for (const [id, r] of this.rows) {
      const { now, by } = get(id), some = Math.abs(by) > 0.05;
      r.n.textContent = said(this.g, id, now);
      r.row.classList.toggle('none', now === 0 && id !== 'health' && id !== 'flameMax');
      r.by.replaceChildren(...(some ? [change(by, shown(Math.abs(by)))] : []));
    }
  }
  override at(c: Cell | null) {
    const it = c?.item ?? null, slot = c ? (c.where === Where.Worn ? c.index : it ? it.slot : -1) : -1;
    if (slot !== this.lit) { if (this.lit >= 0) this.parts[this.lit]!.classList.remove('lit'); if (slot >= 0) this.parts[slot]!.classList.add('lit'); this.lit = slot; }
    this.worn.forEach((w) => w.el.classList.toggle('meant', c?.where === Where.Bag && w.index === slot));
    this.sums(slot, c?.where === Where.Bag && it ? it : undefined);
  }
  override act(c: Cell) {
    if (!c.item) { this.no(); return; }
    if (c.where === Where.Bag) { this.g.commands.equip(c.index); uiSound(UiSound.Equip); }
    else if (this.g.ps.bag.length < this.g.ps.bagMax) { this.g.commands.takeOff(c.index); uiSound(UiSound.Equip); } else this.no();
  }
  override alt(c: Cell) { if (c.item && c.where === Where.Bag) { this.g.commands.drop(c.index); uiSound(UiSound.Click); } else this.no(); }
  override sort() { this.g.commands.sort(Where.Bag); uiSound(UiSound.Stash); }
  override drop(from: Cell, to: Cell | null, outside: boolean) {
    if (from.where === Where.Bag) { if (outside) this.alt(from); else if (to?.where === Where.Worn && to.index === from.item?.slot) this.act(from); else this.no(); }
    else if (to?.where === Where.Bag) this.act(from); else this.no();
  }
  override look(c: Cell, it: Item) {
    if (c.where === Where.Worn) return { worth: true, keys: [[PW.click, HOUSE_UI.takeOff]] as const };
    return { compare: true, against: this.g.ps.equipped[it.slot] ?? null, worth: true, keys: [[PW.click, HOUSE_UI.wear], [PW.right, HOUSE_UI.leave]] as const };
  }
  override first() { return this.g.ps.bag.length ? this.bag.cells[0]!.el : this.worn[0]!.el; }
}
