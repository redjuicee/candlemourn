/** Bess and Tobit: their shelf, her bag, and what was sold a moment ago. */
import { Where, type Item } from '../../game/game.ts';
import { NpcId, UiSound } from '../../game/ids.ts';
import { h, svg } from '../dom.ts';
import { uiSound } from '../shell.ts';
import { CAMEO } from './drawings.ts';
import { buyPrice, sellPrice } from './money.ts';
import { Page, type Host } from './page.ts';
import { button, Cell, grid, price, verdict } from './parts.ts';
import { NAMES, says, type Moment } from './people.ts';
import { PW, RARITY, SLOT_NAMES } from './words.ts';

const MOST = 5;
interface Row { el: HTMLButtonElement; cell: Cell; name: HTMLElement; kind: HTMLElement; cost: HTMLElement }

export class TradePage extends Page {
  private readonly title = h('h2'); private readonly said = h('p', 'under said'); private readonly cameo = h('div', 'face');
  private readonly rows: Row[] = []; private readonly bare = h('p', 'nothing', PW.shelfBare);
  private readonly bag = grid(Where.Bag, 20, 'bag'); private readonly back = grid(Where.SoldBack, 6, 'back'); private readonly noBack = h('p', 'nothing', PW.soldBackNone);
  private readonly count = h('span', 'count'); private readonly plain: HTMLButtonElement; private readonly plainText = h('span'); private readonly plainPrice = h('span');
  private who = 0; private asked: Moment | null = null; private version = -1;

  constructor(host: Host) {
    super(host, 'pg-trade', PW.shelf);
    const shelf = h('div', 'shelf');
    for (let i = 0; i < MOST; i++) {
      const cell = new Cell(Where.Shelf, i), name = h('b'), kind = h('em'), cost = h('span', 'ask');
      cell.el.classList.add('ware'); cell.el.append(h('span', 'what', name, kind), cost);
      this.rows.push({ el: cell.el, cell, name, kind, cost }); shelf.append(cell.el);
    }
    this.plain = button('', 'sellplain', () => this.sellPlain()); this.plain.append(this.plainText, this.plainPrice);
    this.el.append(this.head(this.title, this.said, this.cameo),
      h('div', 'body',
        h('div', 'theirs', h('h3', '', PW.shelf), shelf, this.bare, h('h3', 'second', PW.soldBack), h('div', 'backs', this.back.el, this.noBack)),
        h('div', 'hers', h('h3', '', PW.yourBag, this.count, button(PW.sort, 'small', () => this.sort())), this.bag.el, this.plain)));
  }
  override open() { super.open(); this.who = this.g.home.talking; this.asked = null; this.version = -1; this.title.textContent = NAMES[this.who] ?? ''; this.cameo.replaceChildren(svg(CAMEO[this.who] || '<svg/>')); this.said.textContent = says(this.g, this.who, 'greet'); }
  private say(m: Moment) { const s = says(this.g, this.who, m); if (s) { this.said.textContent = s; this.said.animate([{ opacity: 0, transform: 'translateY(.4rem)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' }); } }
  draw() {
    const { ps, home } = this.g, shelf = home.shelf[this.who] ?? [];
    if (this.asked && this.version !== ps.itemsVersion) this.say(this.asked);
    this.asked = null; this.version = ps.itemsVersion;
    this.money();
    this.rows.forEach((r, i) => {
      const it = shelf[i] ?? null; r.el.hidden = !it;
      if (!it) { r.cell.set(null); return; }
      const cost = buyPrice(it), poor = cost > ps.pennies;
      r.cell.set(it, { verdict: verdict(it, ps.equipped), poor });
      r.name.textContent = it.name; r.kind.textContent = `${RARITY[it.rarity]!.name} ${SLOT_NAMES[it.slot]!.toLowerCase()}`; r.name.className = RARITY[it.rarity]!.cls;
      r.cost.replaceChildren(price(cost), ...(poor ? [h('em', '', PW.poor)] : []));
    });
    this.bare.hidden = shelf.length > 0;
    this.bag.cells.forEach((c, i) => { const it = ps.bag[i] ?? null; c.set(it, it ? { price: sellPrice(it), verdict: Math.max(0, verdict(it, ps.equipped)) } : {}); });
    this.back.cells.forEach((c, i) => { const it = home.soldBack[i] ?? null, cost = home.soldFor[i] ?? 0; c.el.hidden = !it; c.set(it, it ? { price: cost, poor: cost > ps.pennies } : {}); });
    this.noBack.hidden = home.soldBack.length > 0;
    this.count.textContent = `${ps.bag.length} / ${ps.bagMax}`;
    let sum = 0, n = 0; for (const it of ps.bag) if (it.rarity === 0) { sum += sellPrice(it); n++; }
    this.plain.disabled = !n; this.plainText.textContent = n ? PW.sellPlain : PW.noPlain; this.plainPrice.replaceChildren(...(n ? [price(sum)] : []));
  }
  private buying(cost: number, go: () => void, m: Moment) {
    const { ps } = this.g;
    if (cost > ps.pennies) { this.no(); this.say('poor'); } else if (ps.bag.length >= ps.bagMax) { this.no(); this.say('full'); } else { this.asked = m; go(); uiSound(UiSound.Coins); }
  }
  override act(c: Cell) {
    const it = c.item; if (!it) { this.no(); return; }
    if (c.where === Where.Shelf) this.buying(buyPrice(it), () => this.g.commands.buy(this.who, c.index), 'bought');
    else if (c.where === Where.SoldBack) this.buying(this.g.home.soldFor[c.index] ?? 0, () => this.g.commands.buyBack(c.index), 'back');
    else { this.asked = it.rarity === 2 ? 'soldDear' : 'sold'; this.g.commands.sell(c.index); uiSound(UiSound.Coins); }
  }
  override alt(c: Cell) { this.act(c); }
  override sort() { this.g.commands.sort(Where.Bag); uiSound(UiSound.Stash); }
  private sellPlain() { if (!this.g.ps.bag.some((i) => i.rarity === 0)) { this.no(); return; } this.asked = 'sold'; this.g.commands.sellPlain(); uiSound(UiSound.Coins); }
  override drop(from: Cell, to: Cell | null) {
    const mine = from.where === Where.Bag, over = to?.where;
    if (mine ? over === Where.Shelf || over === Where.SoldBack : over === Where.Bag) this.act(from);
  }
  override look(c: Cell, it: Item) {
    const p = this.g.ps.pennies, against = this.g.ps.equipped[it.slot] ?? null;
    if (c.where === Where.Bag) return { compare: true, against, cost: { price: sellPrice(it), poor: false, word: PW.worth }, keys: [['Click', PW.sell]] as const };
    const cost = c.where === Where.Shelf ? buyPrice(it) : this.g.home.soldFor[c.index] ?? 0;
    return { compare: true, against, cost: { price: cost, poor: cost > p, word: cost > p ? PW.poor : '' }, keys: [['Click', c.where === Where.Shelf ? PW.buy : PW.buyBack]] as const };
  }
  override first() { return this.rows.find((r) => !r.el.hidden)?.el ?? this.bag.cells[0]!.el; }
}
export const TRADERS: readonly number[] = [NpcId.Bess, NpcId.Tobit];
