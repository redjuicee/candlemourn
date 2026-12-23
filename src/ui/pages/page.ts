/** What all the pages have in common. A page draws when something moved, and answers when a place is chosen. */
import { Where, type Game, type Item } from '../../game/game.ts';
import { HEAP_UI } from '../../game/words/finds.ts';
import { UiSound } from '../../game/ids.ts';
import { h, svg } from '../dom.ts';
import { uiSound } from '../shell.ts';
import { MEND_IDS } from '../../game/data/house.ts';
import { paid, priceOf, savedFor } from '../../game/mending.ts';
import { MEND_UI, MENDED } from '../../game/words/mended.ts';
import { button as plate } from '../look/look.ts';
import { CROSS } from './drawings.ts';
import { price, type Cell } from './parts.ts';
import type { SheetLook } from './sheet.ts';
import { HOUSE_UI } from '../../game/text.ts';
import { PW } from './words.ts';

export interface Host { g: Game; close(): void; redraw(): void; to(page: PageName): void }
export type PageName = 'keepsakes' | 'trade' | 'pot' | 'cupboard' | 'talk' | 'craft' | 'ways' | 'house';

export abstract class Page {
  readonly el = h('section', 'pg lk-page wax');
  protected readonly host: Host;
  private purse: HTMLElement | null = null; private had = -1; private goal: HTMLElement | null = null; private aim = ''; private tab: HTMLElement | null = null;
  constructor(host: Host, cls: string, label: string) {
    this.host = host; this.el.classList.add(cls); this.el.setAttribute('role', 'dialog'); this.el.setAttribute('aria-label', label); this.el.inert = true;
  }
  protected get g() { return this.host.g; }
  /** The top of a page: who or what, one line from them, the purse and the way out. */
  protected head(title: HTMLElement, under: HTMLElement | null, cameo?: HTMLElement) {
    this.purse = h('div', 'coins'); this.goal = h('span', 'goal');
    const x = h('button', 'shut nav', svg(CROSS)); x.type = 'button'; x.tabIndex = -1; x.setAttribute('aria-label', PW.shut); x.addEventListener('click', () => this.host.close());
    // Whoever has a corner of the house has a page about the house as well.
    if (cameo && !this.el.classList.contains('pg-house')) this.tab = plate(MEND_UI.tab, () => { uiSound(UiSound.Click); this.host.to('house'); }, { small: true, cls: 'nav tohouse' });
    return h('header', 'top', ...(cameo ? [cameo] : []), h('div', 'whose', title, ...(under ? [under] : [])), ...(this.tab ? [this.tab] : []), h('div', 'purseof', this.purse, this.goal), x);
  }
  protected money() {
    const n = this.g.ps.pennies, pin = savedFor(this.g), missing = pin < 0 ? 0 : priceOf(this.g.home.register.counts, pin) - n;
    // What she saves for, and how far off it is.
    const aim = pin < 0 ? '' : `${MENDED[MEND_IDS[pin]!][paid(this.g.home.register.counts, pin)]!.name}: ${missing > 0 ? MEND_UI.more.replace('#', missing.toLocaleString('en')) : MEND_UI.enough}`;
    if (this.goal && aim !== this.aim) { this.aim = aim; this.goal.textContent = aim; }
    if (this.tab) this.tab.hidden = n < 300 && this.g.home.nightsDone === 0;
    if (!this.purse || n === this.had) return;
    this.purse.replaceChildren(price(n), h('em', '', n === 1 ? HOUSE_UI.penny : HOUSE_UI.pennies));
    if (this.had >= 0) this.purse.animate([{ filter: 'brightness(2)' }, { filter: 'none' }], { duration: 500, easing: 'ease-out' });
    this.had = n;
  }
  /** Called when the page opens, before the first draw. */
  open() { this.had = -1; }
  shut() { /* nothing to put away */ }
  abstract draw(): void;
  /** The place chosen by click or Enter, and the other thing one can do with it (right click or X). */
  act(_c: Cell) { /* nothing */ }
  alt(_c: Cell) { /* nothing */ }
  /** F, or the wheel pressed: a thread round something of hers, or off again. */
  tie(c: Cell) { if (!c.item || c.item.lent || c.where === Where.Shelf || c.where === Where.SoldBack) { this.no(); return; } this.g.commands.tie(c.where, c.index, c.item.uid); }
  /** For the foot of a sheet. */
  protected tieKey(it: Item) { return ['tie', it.tied ? HEAP_UI.untie : HEAP_UI.tie] as const; }
  sort() { /* nothing */ }
  /** Dropped on another place, or on nothing (null). */
  drop(_from: Cell, _to: Cell | null, _outside: boolean) { /* nothing */ }
  /** What the sheet beside a place says. Null for no sheet. */
  look(_c: Cell, _it: Item): SheetLook | null { return {}; }
  /** The choice moved to this place, or to none. */
  at(_c: Cell | null) { /* nothing */ }
  /** Where the choice starts when the keyboard is used first. */
  first(): Element | null { return this.el.querySelector('.cell.nav'); }
  /** Something is said: the line under the name changes, and shows that it did. */
  protected say(el: HTMLElement, words: string) {
    if (!words) return;
    el.textContent = words; el.animate([{ opacity: 0, transform: 'translateY(.4rem)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: 'ease-out' });
  }
  protected no() { uiSound(UiSound.Error); }
}
