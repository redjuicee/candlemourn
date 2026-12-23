/** What she wears and carries. The fight stays visible on the left. */
import { handLine } from '../caps.ts';
import { Where, type Item } from '../../game/game.ts';
import { SLOT_COUNT, UiSound } from '../../game/ids.ts';
import { fits } from '../../game/keepsakes.ts';
import { HOUSE_UI, slotName, UI, type AffixId } from '../../game/text.ts';
import { h, svg } from '../dom.ts';
import { uiSound } from '../shell.ts';
import { rail } from './craft.ts';
import { figureFor } from './figures.ts';
import { Page, type Host } from './page.ts';
import { button, Cell, change, grid, outOf, verdict } from './parts.ts';
import { said, shown, SHOWN, sums } from './sums.ts';
import { PW, SLOT_NAMES, SUMS } from './words.ts';
import { gifts, type Slip } from '../nights/pictures.ts';
import { NIGHTS_UI } from '../../game/words/nights.ts';

/** Slots down her left side and down her right, by the part of her they cover. */
const LEFT = [4, 1, 5, 0], RIGHT = [7, 3, 2, 6];

export class KeepsakesPage extends Page {
  private readonly worn: Cell[] = []; private readonly bag = grid(Where.Bag, 20, 'bag');
  private readonly count = h('span', 'count'); private readonly level = h('p', 'aside');
  private readonly rows = new Map<AffixId, { n: HTMLElement; by: HTMLElement; row: HTMLElement }>();
  private readonly parts: Element[] = []; private lit = -1; private readonly stand = h('div', 'stand'); private readonly first_ = h('em'); private cls = -1;

  /** What was left for her tonight. */
  private readonly given = h('div', 'given'); private readonly tonight = h('div', 'fortonight', h('h3', 'lk-head', NIGHTS_UI.given), this.given); private readonly slip: Slip; private gifts = -1;
  constructor(host: Host, slip: Slip) {
    super(host, 'pg-keepsakes', UI.keepsakes); this.slip = slip;
    for (let s = 0; s < SLOT_COUNT; s++) this.worn.push(new Cell(Where.Worn, s));
    const side = (slots: number[], cls: string) => h('div', `side ${cls}`, ...slots.map((s) => h('div', 'place', this.worn[s]!.el, s === 0 ? this.first_ : h('em', '', SLOT_NAMES[s]!))));
    const list = h('dl', 'sums');
    for (const id of SHOWN) { const n = h('dd'), by = h('span', 'move'), row = h('div', '', h('dt', '', SUMS[id]), by, n); this.rows.set(id, { n, by, row }); list.append(row); }
    this.el.append(rail(host, 0), this.head(h('h2', 'lk-title', UI.keepsakes), this.level),
      h('div', 'body',
        h('div', 'her', side(LEFT, 'l'), this.stand, side(RIGHT, 'r')),
        h('div', 'ledger', h('h3', 'lk-head', PW.sums), list),
        h('div', 'carried', h('h3', 'lk-head', HOUSE_UI.bag, this.count, button(HOUSE_UI.sort, 'small', () => this.sort())), this.bag.el), this.tonight),
      handLine(h('p', 'keys'), PW.keepsakeKeys));
  }
  /** Whoever is out stands in the middle, and the first place is called after what they carry. */
  private figure(cls: number) {
    this.cls = cls; this.lit = -1; this.first_.textContent = slotName(0, cls);
    const f = svg(figureFor(cls, 'k')); this.stand.replaceChildren(f);
    for (let s = 0; s < SLOT_COUNT; s++) this.parts[s] = f.querySelector(`[data-part="${s}"]`)!;
  }
  draw() {
    const { ps } = this.g;
    if (ps.cls !== this.cls) this.figure(ps.cls);
    this.money();
    for (let s = 0; s < SLOT_COUNT; s++) { const it = ps.equipped[s] ?? null; this.worn[s]!.set(it, { cls: ps.cls }); this.parts[s]!.classList.toggle('bare', !it); }
    this.bag.cells.forEach((c, i) => { const it = ps.bag[i] ?? null; c.set(it, it ? { other: !fits(it, ps.cls), verdict: Math.max(0, verdict(it, ps.equipped, ps.cls)) } : {}); });
    this.count.textContent = outOf(ps.bag.length, ps.bagMax);
    this.level.textContent = `${UI.level} ${ps.level}`;
    this.sums(-1, undefined);
    const { run } = this.g; if (run.version !== this.gifts) { this.gifts = run.version; this.tonight.hidden = run.order.length === 0; const all = gifts(run, this.slip); this.given.replaceChildren(...all); this.given.style.setProperty('--many', String(Math.max(1, all.length))); }
  }
  override shut() { this.slip.hide(); }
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
    // What belongs to another class lights nothing and moves no sum.
    const mine = c && (!c.item || fits(c.item, this.g.ps.cls)); if (!mine) c = null;
    const it = c?.item ?? null, slot = c ? (c.where === Where.Worn ? c.index : it ? it.slot : -1) : -1;
    if (slot !== this.lit) { if (this.lit >= 0) this.parts[this.lit]!.classList.remove('lit'); if (slot >= 0) this.parts[slot]!.classList.add('lit'); this.lit = slot; }
    this.worn.forEach((w) => w.el.classList.toggle('meant', c?.where === Where.Bag && w.index === slot));
    this.sums(slot, c?.where === Where.Bag && it ? it : undefined);
  }
  override act(c: Cell) {
    if (!c.item) { this.no(); return; }
    if (!fits(c.item, this.g.ps.cls)) { this.no(); return; }
    if (c.where === Where.Bag) { this.g.commands.equip(c.index, c.item.uid); }
    else if (this.g.ps.bag.length < this.g.ps.bagMax) { this.g.commands.takeOff(c.index, c.item.uid); } else this.no();
  }
  override alt(c: Cell) { if (c.item && !c.item.tied && c.where === Where.Bag) { this.g.commands.drop(c.index, c.item.uid); uiSound(UiSound.Click); } else this.no(); }
  override sort() { this.g.commands.sort(Where.Bag); }
  override drop(from: Cell, to: Cell | null, outside: boolean) {
    if (from.where === Where.Bag) { if (outside) this.alt(from); else if (to?.where === Where.Worn && to.index === from.item?.slot) this.act(from); else this.no(); }
    else if (to?.where === Where.Bag) this.act(from); else this.no();
  }
  override look(c: Cell, it: Item) {
    if (c.where === Where.Worn) return { worth: true, keys: [[PW.click, HOUSE_UI.takeOff], this.tieKey(it)] as const };
    if (!fits(it, this.g.ps.cls)) return { worth: true, keys: [...(it.tied ? [] : [[PW.right, HOUSE_UI.leave] as const]), this.tieKey(it)] };
    return { compare: true, against: this.g.ps.equipped[it.slot] ?? null, worth: true, keys: [[PW.click, HOUSE_UI.wear] as const, ...(it.tied ? [] : [[PW.right, HOUSE_UI.leave] as const]), this.tieKey(it)] };
  }
  override first() { return this.g.ps.bag.length ? this.bag.cells[0]!.el : this.worn[0]!.el; }
}
