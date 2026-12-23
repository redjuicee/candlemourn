/** Ida's cupboard: what is in here stays, whatever happens to her. */
import { Where, type Item } from '../../game/game.ts';
import { NpcId, SLOT_COUNT, UiSound } from '../../game/ids.ts';
import { h, svg } from '../dom.ts';
import { setMark, slotMark } from '../atlas.ts';
import { uiSound } from '../shell.ts';
import { CAMEO } from './drawings.ts';
import { Page, type Host } from './page.ts';
import { button, grid, outOf, verdict, type Cell } from './parts.ts';
import { greeting, says } from './people.ts';
import { PW, SLOT_NAMES } from './words.ts';
import { fits } from '../../game/keepsakes.ts';
import { HOUSE_UI, npcName, slotName, type NpcMoment } from '../../game/text.ts';

export class CupboardPage extends Page {
  private readonly said = h('p', 'aside said'); private readonly stash = grid(Where.Stash, 32, 'stash'); private readonly bag = grid(Where.Bag, 20, 'bag');
  private readonly inIt = h('span', 'count'); private readonly count = h('span', 'count'); private readonly tabs: HTMLButtonElement[] = [];
  private only = -1; private readonly name = h('h2', 'lk-title'); private readonly empty = h('p', 'nothing', HOUSE_UI.cupboardEmpty);
  private asked: NpcMoment | null = null; private version = -1; private held: HTMLElement | null = null; private cls = 0;
  constructor(host: Host) {
    super(host, 'pg-cupboard', HOUSE_UI.cupboard);
    const filter = h('div', 'filter');
    for (let s = 0; s < SLOT_COUNT; s++) {
      const b = button('', 'sieve', () => { this.only = this.only === s ? -1 : s; uiSound(UiSound.Hover); this.draw(); });
      { const m = slotMark(); setMark(m, s); if (m.hidden) b.append(SLOT_NAMES[s]!); else { b.append(m); if (s === 0) this.held = m; } b.setAttribute('aria-label', SLOT_NAMES[s]!); b.title = SLOT_NAMES[s]!; }
      this.tabs.push(b); filter.append(b);
    }
    this.el.append(this.head(this.name, this.said, h('div', 'face', svg(CAMEO[NpcId.Ida]!))),
      h('div', 'body',
        h('div', 'theirs', h('h3', 'lk-head', HOUSE_UI.cupboard, this.inIt, button(HOUSE_UI.sort, 'small', () => { this.g.commands.sort(Where.Stash); })), h('div', 'doors', this.stash.el, this.empty), filter, h('p', 'note', HOUSE_UI.cupboardWhat)),
        h('div', 'hers', h('h3', 'lk-head', HOUSE_UI.bag, this.count, button(HOUSE_UI.sort, 'small', () => this.sort())), this.bag.el, h('p', 'note', PW.bagFalls))));
  }
  override open() { super.open(); this.only = -1; this.name.textContent = npcName(NpcId.Ida, this.g.home.told); this.said.textContent = greeting(this.g, NpcId.Ida); this.asked = null; }
  draw() {
    const { ps } = this.g, look = (it: Item | null) => (it ? { dim: this.only >= 0 && it.slot !== this.only, other: !fits(it, ps.cls), verdict: Math.max(0, verdict(it, ps.equipped, ps.cls)) } : {});
    if (this.asked && this.version !== ps.itemsVersion) this.say(this.said, says(NpcId.Ida, this.asked));
    this.asked = null; this.version = ps.itemsVersion; this.empty.hidden = ps.stash.length > 0;
    this.money(); if (this.held && ps.cls !== this.cls) { this.cls = ps.cls; setMark(this.held, 0, ps.cls); } this.tabs[0]!.title = slotName(0, ps.cls); this.tabs[0]!.setAttribute('aria-label', slotName(0, ps.cls));
    this.stash.cells.forEach((c, i) => { const it = ps.stash[i] ?? null; c.set(it, look(it)); });
    this.bag.cells.forEach((c, i) => { const it = ps.bag[i] ?? null; c.set(it, look(it)); });
    this.inIt.textContent = outOf(ps.stash.length, ps.stashMax); this.count.textContent = outOf(ps.bag.length, ps.bagMax);
    this.tabs.forEach((b, i) => { b.classList.toggle('on', i === this.only); });
  }
  override act(c: Cell) {
    const { ps } = this.g; if (!c.item) { this.no(); return; }
    if (c.where === Where.Bag) { if (ps.stash.length >= ps.stashMax) { this.no(); this.say(this.said, says(NpcId.Ida, 'full')); return; } this.asked = 'stashed'; this.g.commands.stashPut(c.index, c.item.uid); }
    else { if (ps.bag.length >= ps.bagMax) { this.no(); this.say(this.said, says(NpcId.Ida, 'bagFull')); return; } this.asked = 'taken'; this.g.commands.stashTake(c.index, c.item.uid); }
  }
  override alt(c: Cell) { this.act(c); }
  override sort() { this.g.commands.sort(Where.Bag); }
  override drop(from: Cell, to: Cell | null) { if (to && to.where !== from.where) this.act(from); }
  override look(c: Cell, it: Item) { return { compare: true, against: this.g.ps.equipped[it.slot] ?? null, worth: true, keys: [[PW.click, c.where === Where.Bag ? HOUSE_UI.put : HOUSE_UI.take], this.tieKey(it)] as const }; }
  override first() { return (this.g.ps.bag.length ? this.bag : this.stash).cells[0]!.el; }
}
