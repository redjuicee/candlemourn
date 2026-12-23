/** What the Late House still wants doing (game/mending.ts): all sixteen, by whose corner they are in. One is looked at, below; it is paid for there, or saved for. */
import { MEND_AT, MEND_COUNT, MEND_IDS } from '../../game/data/house.ts';
import { NpcId, UiSound } from '../../game/ids.ts';
import { built, paid, pending, priceOf, savedFor } from '../../game/mending.ts';
import { MEND_UI as W, MENDED } from '../../game/words/mended.ts';
import { HOUSE_UI, withNumber } from '../../game/text.ts';
import { h, svg } from '../dom.ts';
import { uiSound } from '../shell.ts';
import { CAMEO } from './drawings.ts';
import { Page, type Host } from './page.ts';
import { button, price } from './parts.ts';

/** A nail, for what she saves for; and a hammer, over what is being made. */
const NAIL = '<svg viewBox="0 0 20 20"><path fill="currentColor" d="M5 3h10v2.600h-3.200L11 14l-1 4-1-4-.8-8.400H5z"/></svg>';
const HAMMER = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 5.500 12.500 3l5.500 2v3.500l-4-1-1.200 1.800 7.700 9.700-2.600 2-7.600-9.800-2.800.8L4 9z"/></svg>';
/** Two columns, each with two people in it. */
const COLUMNS: readonly (readonly NpcId[])[] = [[NpcId.Ida, NpcId.Maud], [NpcId.Bess, NpcId.Tobit]];

interface Row { el: HTMLButtonElement; name: HTMLElement; gives: HTMLElement; cost: HTMLElement; beads: HTMLElement }
/** What a row or the foot of the page speaks of: the step that can be had next, or the last there is. */
const stepOf = (c: Readonly<Record<string, number>>, i: number) => Math.min(MEND_AT[i]!.prices.length - 1, pending(c, i) ? paid(c, i) - 1 : paid(c, i));

export class HousePage extends Page {
  private readonly rows: Row[] = []; private readonly groups: { who: number; el: HTMLElement }[] = [];
  private readonly name = h('h4'); private readonly line = h('p', 'line'); private readonly gives = h('p', 'gives'); private readonly state = h('span', 'state');
  private readonly buy: HTMLButtonElement; private readonly cost = h('span'); private readonly pin: HTMLButtonElement; private readonly pinWord: HTMLElement; private readonly back: HTMLButtonElement; private readonly face = h('div', 'face');
  private chosen = 0; private from: 'cupboard' | 'pot' | 'trade' | null = null;
  constructor(host: Host) {
    super(host, 'pg-house', W.title);
    for (let i = 0; i < MEND_COUNT; i++) {
      const name = h('b'), gives = h('em'), cost = h('span', 'ask'), beads = h('span', 'nails'), el = h('button', 'mend nav lk-well', h('span', 'what', name, gives), beads, cost); el.type = 'button'; el.tabIndex = -1;
      el.addEventListener('click', () => { this.chosen = i; uiSound(UiSound.Hover); this.draw(); }); el.addEventListener('dblclick', () => this.pay());
      this.rows.push({ el, name, gives, cost, beads });
    }
    const body = h('div', 'body', ...COLUMNS.map((c) => h('div', 'side', ...c.map((who) => {
      const el = h('section', 'corner', h('h3', 'lk-head', W.whose[who]!), ...this.rows.filter((_, i) => MEND_AT[i]!.who === who).map((r) => r.el));
      this.groups.push({ who, el }); return el;
    }))));
    this.buy = button(W.buy, 'main', () => this.pay()); this.buy.append(this.cost);
    this.pin = button(W.pin, 'small', () => this.save()); this.pinWord = this.pin.querySelector('span')!; this.pin.prepend(svg(NAIL));
    this.back = button(W.back, 'small', () => { if (this.from) { uiSound(UiSound.Click); this.host.to(this.from); } else host.close(); });
    this.el.append(this.head(h('h2', 'lk-title', W.title), h('p', 'aside', W.under), this.face), body,
      h('div', 'foot', h('div', 'told', this.name, this.line, this.gives), h('div', 'do', this.state, this.pin, this.buy), this.back));
  }
  override open() {
    super.open();
    const who = this.g.home.talking, { counts } = this.g.home.register, mine = (i: number) => (who === 0 || MEND_AT[i]!.who === who) && priceOf(counts, i) > 0;
    this.from = who === NpcId.Maud ? 'pot' : who === NpcId.Ida ? 'cupboard' : who > 0 ? 'trade' : null;
    this.face.hidden = who === 0; if (who > 0) this.face.replaceChildren(svg(CAMEO[who]!));
    for (const g of this.groups) g.el.classList.toggle('hers', g.who === who);
    // What she saves for, or the first thing in this corner that can be had.
    const pin = savedFor(this.g), first = this.rows.findIndex((_, i) => mine(i));
    this.chosen = pin >= 0 && (who === 0 || MEND_AT[pin]!.who === who) ? pin : Math.max(0, first);
  }
  draw() {
    const { g } = this, { counts } = g.home.register, saving = savedFor(g);
    this.money();
    this.rows.forEach((r, i) => {
      const t = MENDED[MEND_IDS[i]!][stepOf(counts, i)]!, cost = priceOf(counts, i), made = pending(counts, i), all = MEND_AT[i]!.prices.length, stands = built(counts, i), poor = cost > g.ps.pennies;
      r.name.textContent = t.name; r.gives.textContent = t.gives;
      r.beads.replaceChildren(...(all > 1 ? Array.from({ length: all }, (_, k) => h('i', k < stands ? 'on' : k < paid(counts, i) ? 'soon' : '')) : []));
      r.cost.replaceChildren(...(made ? [svg(HAMMER, 'hammer')] : cost === 0 ? [h('em', 'done', W.done)] : [price(cost, !poor)]));
      r.el.classList.toggle('have', cost === 0 && !made); r.el.classList.toggle('made', made); r.el.classList.toggle('poor', cost > 0 && poor); r.el.classList.toggle('chosen', i === this.chosen); r.el.classList.toggle('saving', i === saving);
      r.el.setAttribute('aria-label', `${t.name}. ${t.gives} ${made ? W.coming : cost === 0 ? W.done : cost}`); r.el.setAttribute('aria-pressed', String(i === this.chosen));
    });
    const i = this.chosen, t = MENDED[MEND_IDS[i]!][stepOf(counts, i)]!, cost = priceOf(counts, i), made = pending(counts, i), poor = cost > g.ps.pennies;
    this.name.textContent = t.name; this.line.textContent = t.line; this.gives.textContent = t.gives;
    this.state.textContent = made ? W.coming : cost === 0 ? W.done : poor ? withNumber(HOUSE_UI.shortBy, cost - g.ps.pennies) : ''; this.state.classList.toggle('bad', cost > 0 && poor);
    this.buy.hidden = cost === 0; this.buy.classList.toggle('poor', poor); this.cost.replaceChildren(...(cost ? [price(cost, !poor)] : []));
    this.pin.hidden = cost === 0; this.pin.classList.toggle('on', i === saving); this.pinWord.textContent = i === saving ? W.pinned : W.pin;
  }
  private pay() { const { g } = this, cost = priceOf(g.home.register.counts, this.chosen); if (cost === 0 || cost > g.ps.pennies) { this.no(); return; } g.commands.mend(this.chosen, cost); }
  private save() { this.g.commands.saveFor(this.chosen); }
  override first() { return this.rows[this.chosen]!.el; }
}
