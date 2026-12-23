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
import { goes, MARKS } from '../../game/heap.ts';
import { HEAP_UI, RUMOUR_UI, SET_TEXT } from '../../game/words/finds.ts';

const MOST = 5;
interface Row { el: HTMLButtonElement; cell: Cell; name: HTMLElement; kind: HTMLElement; cost: HTMLElement }

export class TradePage extends Page {
  private readonly title = h('h2', 'lk-title'); private readonly over = h('h3', 'lk-head'); private readonly said = h('p', 'aside said'); private readonly cameo = h('div', 'face');
  private readonly rows: Row[] = []; private readonly bare = h('p', 'nothing', HOUSE_UI.shelfEmpty);
  private readonly bag = grid(Where.Bag, 20, 'bag'); private readonly back = grid(Where.SoldBack, 12, 'back'); private readonly noBack = h('p', 'nothing', HOUSE_UI.soldBackEmpty);
  private readonly count = h('span', 'count'); private readonly plain: HTMLButtonElement; private readonly marks: HTMLButtonElement[] = []; private readonly again: HTMLButtonElement; private mark = 0; /** The things of the last sale, newest first: they can all come back at one press. */ private last: number[] = []; private sale: number[] = []; private readonly plainText = h('span'); private readonly plainPrice = h('span');
  /** What Tobit has heard (game/rumours.ts). */
  private readonly heard = h('div', 'heard');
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
    const marks = h('div', 'marks'); marks.setAttribute('role', 'group'); marks.setAttribute('aria-label', HEAP_UI.what);
    for (let m = 0; m < MARKS; m++) { const b = button(HEAP_UI.marks[m]!, 'small below', () => { this.mark = m; this.surePlain = 0; uiSound(UiSound.Click); this.draw(); }); this.marks.push(b); marks.append(b); }
    this.again = button('', 'small again', () => this.haveBack());
    this.plain = button('', 'sellplain', () => this.sellPlain()); this.plain.append(this.plainText, this.plainPrice);
    this.el.append(this.head(this.title, this.said, this.cameo),
      h('div', 'body',
        h('div', 'theirs', this.heard, this.over, shelf, this.bare, h('h3', 'lk-head second', HOUSE_UI.soldBack, this.again), h('div', 'backs', this.back.el, this.noBack)),
        h('div', 'hers', h('h3', 'lk-head', HOUSE_UI.bag, this.count, button(HOUSE_UI.sort, 'small', () => this.sort())), this.bag.el, marks, this.plain)));
  }
  override open() { super.open(); this.last = []; this.sale = []; this.who = this.g.home.talking; this.asked = null; this.version = -1; this.title.textContent = npcName(this.who, this.g.home.told); this.over.textContent = NPCS[NPC_KEYS[this.who - 1] ?? 'bess'].page; this.sure = null; this.surePlain = 0; this.cameo.replaceChildren(svg(CAMEO[this.who] || '<svg/>')); this.said.textContent = greeting(this.g, this.who); }
  draw() {
    const { ps, home } = this.g, shelf = home.shelf[this.who] ?? [];
    if (this.asked && this.version !== ps.itemsVersion) this.say(this.said, says(this.who, this.asked));
    if (this.version !== ps.itemsVersion) { if (this.asked === 'sold' && this.sale.length) { this.last = []; for (const it of home.soldBack) if (this.sale.includes(it.uid)) this.last.push(it.uid); else break; } this.sale = []; }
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
    this.again.hidden = !this.lastIsThere(); if (!this.again.hidden) this.again.textContent = this.last.length === 1 ? HEAP_UI.again : withNumber(HEAP_UI.againMany, this.last.length);
    this.noBack.hidden = home.soldBack.length > 0; this.back.el.hidden = !this.noBack.hidden;
    this.count.textContent = `${ps.bag.length} / ${ps.bagMax}`;
    let sum = 0, n = 0; this.bag.cells.forEach((c, k) => { const it = ps.bag[k], out = !!it && goes(it, ps.equipped, ps.cls, this.mark); if (out) { sum += sellPrice(it); n++; } c.el.classList.toggle('maygo', out && this.mark > 0); });
    this.marks.forEach((b, m) => { b.classList.toggle('on', m === this.mark); b.setAttribute('aria-pressed', String(m === this.mark)); });
    this.plain.disabled = !n; this.plainText.textContent = !n ? HEAP_UI.none[this.mark]! : this.surePlain ? withNumber(HOUSE_UI.sellPlainMany, n) : `${HEAP_UI.sell[this.mark]!} (${n})`; this.plain.classList.toggle('sure', !!n && !!this.surePlain); this.plainPrice.replaceChildren(...(n ? [price(sum)] : []));
  }
  private hear() {
    const r = this.who === NpcId.Tobit ? heardOf(this.g) : null;
    this.heard.hidden = !r;
    if (!r) return;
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
    else if (it.tied) { this.no(); this.say(this.said, HEAP_UI.first); }
    else if (it.rarity >= 2 && this.sure !== it) { this.sure = it; this.askedAt = performance.now(); uiSound(UiSound.Click); this.say(this.said, HOUSE_UI.sureCherished); }
    else if (it.rarity >= 2 && this.early) return;
    else { this.selling(); this.g.commands.sell(c.index, it.uid); }
  }
  override alt(c: Cell) { this.act(c); }
  override sort() { this.g.commands.sort(Where.Bag); }
/** One press, since one press has it all back; only what is more than can come back asks for a second. */
  private sellPlain() {
    const { ps } = this.g, n = ps.bag.reduce((k, it) => k + (goes(it, ps.equipped, ps.cls, this.mark) ? 1 : 0), 0);
    if (!n) { this.no(); return; }
    if (n > this.back.cells.length) { if (!this.surePlain) { this.surePlain = 1; this.askedAt = performance.now(); uiSound(UiSound.Click); this.draw(); return; } if (this.early) return; }
    this.selling(); this.g.commands.sellPlain(this.mark);
  }
  private selling() { this.asked = 'sold'; this.sale = this.g.ps.bag.map((it) => it.uid); }
  /** Whether the last sale still lies on top of what was sold. */
  private lastIsThere() { const { soldBack } = this.g.home; return this.last.length > 0 && this.last.every((uid, i) => soldBack[i]?.uid === uid); }
  private haveBack() {
    const { ps, home } = this.g, n = this.last.length; if (!this.lastIsThere()) { this.no(); return; }
    let all = 0; for (let i = 0; i < n; i++) all += home.soldFor[i]!;
    if (ps.bag.length + n > ps.bagMax) { this.no(); this.say(this.said, says(this.who, 'bagFull')); return; }
    if (all > ps.pennies) { this.no(); this.say(this.said, says(this.who, 'tooPoor')); return; }
    this.last = []; this.g.commands.buyBackAll(n, all);
  }
  override drop(from: Cell, to: Cell | null) {
    const mine = from.where === Where.Bag, over = to?.where;
    if (mine ? over === Where.Shelf || over === Where.SoldBack : over === Where.Bag) this.act(from);
  }
  override look(c: Cell, it: Item) {
    const p = this.g.ps.pennies, against = this.g.ps.equipped[it.slot] ?? null;
    if (c.where === Where.Bag) return { compare: true, against, cost: { price: sellPrice(it), poor: false, word: PW.worth }, keys: [...(it.tied ? [] : [[PW.click, HOUSE_UI.sell] as const]), this.tieKey(it)] };
    const cost = c.where === Where.Shelf ? buyPrice(it) : this.g.home.soldFor[c.index] ?? 0;
    return { compare: true, against, cost: { price: cost, poor: cost > p, word: cost > p ? HOUSE_UI.tooPoor : HOUSE_UI.price }, keys: [[PW.click, c.where === Where.Shelf ? HOUSE_UI.buy : HOUSE_UI.buyBack]] as const };
  }
  override first() { return this.rows.find((r) => !r.el.hidden)?.el ?? this.bag.cells[0]!.el; }
}
export const TRADERS: readonly number[] = [NpcId.Bess, NpcId.Tobit];
