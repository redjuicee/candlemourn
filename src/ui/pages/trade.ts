/** Bess and Tobit: their shelf, her bag, and what was sold a moment ago. */
import { Where, type Item } from '../../game/game.ts';
import { NpcId, UiSound } from '../../game/ids.ts';
import { h, svg } from '../dom.ts';
import { uiSound } from '../shell.ts';
import { CAMEO } from './drawings.ts';
import { buyPrice, fits, sellPrice } from '../../game/keepsakes.ts';
import { Page, type Host } from './page.ts';
import { button, Cell, grid, kindOf, price, SETTLE, verdict } from './parts.ts';
import { greeting, says } from './people.ts';
import { HOUSE_UI, npcName, NPCS, NPC_KEYS, withNumber, type NpcMoment } from '../../game/text.ts';
import { PW } from './words.ts';
import { keepsakePicture } from '../atlas.ts';
import { heardOf } from '../../game/rumours.ts';
import { RUMOUR_UI, SET_TEXT } from '../../game/words/finds.ts';

const MOST = 5;
interface Row { el: HTMLButtonElement; cell: Cell; name: HTMLElement; kind: HTMLElement; cost: HTMLElement }

export class TradePage extends Page {
  private readonly title = h('h2', 'lk-title'); private readonly over = h('h3', 'lk-head'); private readonly said = h('p', 'aside said'); private readonly cameo = h('div', 'face');
  private readonly rows: Row[] = []; private readonly bare = h('p', 'nothing', HOUSE_UI.shelfEmpty);
  private readonly bag = grid(Where.Bag, 20, 'bag'); private readonly back = grid(Where.SoldBack, 12, 'back'); private readonly noBack = h('p', 'nothing', HOUSE_UI.soldBackEmpty);
  private readonly count = h('span', 'count'); private readonly plain: HTMLButtonElement; private readonly plainText = h('span'); private readonly plainPrice = h('span');
  /** What Tobit has heard (game/rumours.ts). */
  private readonly heard = h('div', 'heard'); private told = '';
  private who = 0; private asked: NpcMoment | null = null; private version = -1;
  /** A cherished thing asks to be pressed twice, and so does the button that sells everything plain. */
  private sure: Item | null = null; private surePlain = 0; private askedAt = 0;
  /** The second press has to be one of its own, not the tail of a double click. */
  private get early() { return performance.now() - this.askedAt < SETTLE * 1.6; }

  constructor(host: Host) {
    super(host, 'pg-trade', HOUSE_UI.trade);
    const shelf = h('div', 'shelf');
    for (let i = 0; i < MOST; i++) {
      const cell = new Cell(Where.Shelf, i), name = h('b'), kind = h('em'), cost = h('span', 'ask');
      cell.el.classList.add('ware', 'lk-well'); cell.el.append(h('span', 'what', name, kind), cost);
      this.rows.push({ el: cell.el, cell, name, kind, cost }); shelf.append(cell.el);
    }
    this.plain = button('', 'sellplain', () => this.sellPlain()); this.plain.append(this.plainText, this.plainPrice);
    this.el.append(this.head(this.title, this.said, this.cameo),
      h('div', 'body',
        h('div', 'theirs', this.heard, this.over, shelf, this.bare, h('h3', 'lk-head second', HOUSE_UI.soldBack), h('div', 'backs', this.back.el, this.noBack)),
        h('div', 'hers', h('h3', 'lk-head', HOUSE_UI.bag, this.count, button(HOUSE_UI.sort, 'small', () => this.sort())), this.bag.el, this.plain)));
  }
  override open() { super.open(); this.who = this.g.home.talking; this.asked = null; this.version = -1; this.title.textContent = npcName(this.who, this.g.home.told); this.over.textContent = NPCS[NPC_KEYS[this.who - 1] ?? 'bess'].page; this.sure = null; this.surePlain = 0; this.cameo.replaceChildren(svg(CAMEO[this.who] || '<svg/>')); this.said.textContent = greeting(this.g, this.who); }
  draw() {
    const { ps, home } = this.g, shelf = home.shelf[this.who] ?? [];
    if (this.asked && this.version !== ps.itemsVersion) this.say(this.said, says(this.who, this.asked));
    this.asked = null; if (this.version !== ps.itemsVersion) { this.sure = null; this.surePlain = 0; } this.version = ps.itemsVersion;
    this.money(); this.hear();
    this.rows.forEach((r, i) => {
      const it = shelf[i] ?? null; r.el.hidden = !it;
      if (!it) { r.cell.set(null); return; }
      const cost = buyPrice(it), poor = cost > ps.pennies;
      r.cell.set(it, { verdict: verdict(it, ps.equipped, ps.cls), poor, other: !fits(it, ps.cls) });
      r.name.textContent = it.name; r.kind.textContent = kindOf(it); r.name.className = `lk-r${it.rarity}`;
      r.cost.replaceChildren(price(cost, !poor), ...(poor ? [h('em', '', withNumber(HOUSE_UI.shortBy, cost - ps.pennies))] : []));
    });
    this.bare.hidden = shelf.length > 0;
    this.bag.cells.forEach((c, i) => { const it = ps.bag[i] ?? null; c.set(it, it ? { price: sellPrice(it), other: !fits(it, ps.cls), verdict: Math.max(0, verdict(it, ps.equipped, ps.cls)) } : {}); });
    this.back.cells.forEach((c, i) => { const it = home.soldBack[i] ?? null, cost = home.soldFor[i] ?? 0; c.el.hidden = !it; c.set(it, it ? { price: cost, poor: cost > ps.pennies, other: !fits(it, ps.cls) } : {}); });
    this.noBack.hidden = home.soldBack.length > 0; this.back.el.hidden = !this.noBack.hidden;
    this.count.textContent = `${ps.bag.length} / ${ps.bagMax}`;
    let sum = 0, n = 0, others = false; for (const it of ps.bag) if (it.rarity === 0) { sum += sellPrice(it); n++; if (!fits(it, ps.cls)) others = true; }
    this.plain.disabled = !n; this.plainText.textContent = !n ? HOUSE_UI.sellPlainNone : this.surePlain ? withNumber(n > this.back.cells.length ? HOUSE_UI.sellPlainMany : others ? HOUSE_UI.sellPlainOthers : HOUSE_UI.sellPlainSure, n) : HOUSE_UI.sellPlain; this.plain.classList.toggle('sure', !!n && !!this.surePlain); this.plainPrice.replaceChildren(...(n ? [price(sum)] : []));
  }
  private hear() {
    const r = this.who === NpcId.Tobit ? heardOf(this.g) : null, now = r ? `${r.thing.id}${r.had}` : '';
    this.heard.hidden = !r;
    if (!r || now === this.told) { this.told = now; return; }
    this.told = now;
    const name = h('b', `lk-r${r.thing.of ? 1 : 2}`, r.thing.name.replace(/^The /, 'the ')), [before, after] = RUMOUR_UI.seen.replace('#', RUMOUR_UI.where[r.area]!).split('~');
    this.heard.replaceChildren(h('span', 'lk-cell', keepsakePicture({ base: r.thing.id, line: r.thing.flavour, rarity: 1, count: 0 })), h('div', '', h('p', '', before!, name, after!), h('p', 'does', 'effectText' in r.thing ? (r.thing as { effectText: string }).effectText : SET_TEXT[r.thing.of!].three), h('p', 'line', r.had ? RUMOUR_UI.had : RUMOUR_UI.mine)));
    this.heard.classList.toggle('had', r.had);
  }
  private buying(cost: number, go: () => void, m: NpcMoment) {
    const { ps } = this.g;
    if (cost > ps.pennies) { this.no(); this.say(this.said, says(this.who, 'tooPoor')); } else if (ps.bag.length >= ps.bagMax) { this.no(); this.say(this.said, says(this.who, 'bagFull')); } else { this.asked = m; go(); }
  }
  override act(c: Cell) {
    const it = c.item; if (!it) { this.no(); return; }
    if (c.where === Where.Shelf) this.buying(buyPrice(it), () => this.g.commands.buy(this.who, c.index, it.uid, buyPrice(it)), 'bought');
    else if (c.where === Where.SoldBack) this.buying(this.g.home.soldFor[c.index] ?? 0, () => this.g.commands.buyBack(c.index, it.uid, this.g.home.soldFor[c.index]), 'bought');
    else if (it.rarity >= 2 && this.sure !== it) { this.sure = it; this.askedAt = performance.now(); uiSound(UiSound.Click); this.say(this.said, HOUSE_UI.sureCherished); }
    else if (it.rarity >= 2 && this.early) return;
    else { this.asked = 'sold'; this.g.commands.sell(c.index, it.uid); }
  }
  override alt(c: Cell) { this.act(c); }
  override sort() { this.g.commands.sort(Where.Bag); }
  private sellPlain() { if (!this.g.ps.bag.some((i) => i.rarity === 0)) { this.no(); return; } if (!this.surePlain) { this.surePlain = 1; this.askedAt = performance.now(); uiSound(UiSound.Click); this.draw(); return; } if (this.early) return; this.asked = 'sold'; this.g.commands.sellPlain(); }
  override drop(from: Cell, to: Cell | null) {
    const mine = from.where === Where.Bag, over = to?.where;
    if (mine ? over === Where.Shelf || over === Where.SoldBack : over === Where.Bag) this.act(from);
  }
  override look(c: Cell, it: Item) {
    const p = this.g.ps.pennies, against = this.g.ps.equipped[it.slot] ?? null;
    if (c.where === Where.Bag) return { compare: true, against, cost: { price: sellPrice(it), poor: false, word: PW.worth }, keys: [[PW.click, HOUSE_UI.sell]] as const };
    const cost = c.where === Where.Shelf ? buyPrice(it) : this.g.home.soldFor[c.index] ?? 0;
    return { compare: true, against, cost: { price: cost, poor: cost > p, word: cost > p ? HOUSE_UI.tooPoor : HOUSE_UI.price }, keys: [[PW.click, c.where === Where.Shelf ? HOUSE_UI.buy : HOUSE_UI.buyBack]] as const };
  }
  override first() { return this.rows.find((r) => !r.el.hidden)?.el ?? this.bag.cells[0]!.el; }
}
export const TRADERS: readonly number[] = [NpcId.Bess, NpcId.Tobit];
