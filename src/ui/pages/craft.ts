/**
 * Years in the trade (docs/NIGHTS.md, 5): a tally stick with a notch for every year, and three columns of knacks with a wick for every step.
 * It is the second page of her keepsakes (K), and Maud's pot leads to it: only there can all of it be boiled out again.
 */
import { cap, handLine } from '../caps.ts';
import { TRADE_YEARS } from '../../game/data/trade.ts';
import { NpcId, UiSound } from '../../game/ids.ts';
import { canLearn, forgetPrice, knack, knacksOf, opens, points, years } from '../../game/trade.ts';
import { TRADE_UI as W } from '../../game/words/register.ts';
import { WAYS_UI } from '../../game/words/ways.ts';
import { CLASSES } from '../../game/text.ts';
import { h, svg } from '../dom.ts';
import { tabs } from '../look/look.ts';
import { uiSound } from '../shell.ts';
import { wood } from '../nights/wood.ts';
import { Page, type Host } from './page.ts';
import { button, price } from './parts.ts';

const FULL = TRADE_YEARS.full;
const RAIL = ['keepsakes', 'craft', 'ways'] as const;
/** The three pages that belong together: the rail over all of them. */
export function rail(host: Host, at: 0 | 1 | 2) {
  const t = tabs([W.worn, W.tab, WAYS_UI.tab], (i) => { t.set(at); if (i !== at) { uiSound(UiSound.Click); host.to(RAIL[i]!); } }); t.set(at);
  for (const b of t.el.children) { b.classList.add('nav'); (b as HTMLElement).tabIndex = -1; }
  t.el.append(cap(at ? 'tabI' : 'tabK')); return t.el;
}
/** One wick: a stump of candle, lit when the step is learned. */
const WICK = '<svg viewBox="0 0 16 30"><path class="lit" fill="#ff9a3c" d="M8 1c4 5.500 5.500 7.500 5.500 10.500a5.500 5 0 0 1-11 0C2.500 8.500 4 6.500 8 1z"/><path class="lit" fill="#fff0b8" d="M8 6.500c2 2.800 2.800 4 2.800 5.600a2.800 2.700 0 0 1-5.600 0C5.200 10.500 6 9.300 8 6.500z"/><path d="M8 13v5" stroke="#8d7f68" stroke-width="1.600"/><path class="wax" d="M2.500 19c0-2.600 11-2.600 11 0v10h-11z"/></svg>';

interface Row { el: HTMLButtonElement; wicks: Element[]; line: HTMLElement; then: HTMLElement }

export class CraftPage extends Page {
  private readonly title = h('h2', 'lk-title'); private readonly said = h('p', 'aside', W.under); private readonly stick = h('div', 'stick'); private readonly notches: HTMLElement[] = []; private readonly into = h('i'); private readonly left = h('span', 'toward');
  private readonly free = h('div', 'free'); private readonly cols: { el: HTMLElement; why: HTMLElement; list: HTMLElement }[] = []; private rows: Row[] = []; private cls = -1;
  private readonly forget: HTMLButtonElement; private readonly forgetWord: HTMLElement; private readonly forgetPrice = h('span'); private readonly note = h('p', 'note'); private sure = 0;

  constructor(host: Host) {
    super(host, 'pg-craft', W.tab);
    for (let i = 1; i <= FULL; i++) { const n = h('i', i % 10 === 0 ? 'ten' : i % 5 === 0 ? 'five' : ''); this.notches.push(n); this.stick.append(n); }
    for (let c = 0; c < 3; c++) { const why = h('p', 'why'), list = h('div', 'knacks'), el = h('section', `column k${c}`, h('h3', 'lk-head', W.columns[c]!), why, list); this.cols.push({ el, why, list }); }
    wood(this.stick);
    this.forget = button(W.forget, 'small', () => this.boil()); this.forgetWord = this.forget.querySelector('span')!; this.forget.append(this.forgetPrice);
    this.el.append(rail(host, 1), this.head(this.title, this.said),
      h('div', 'years', this.stick, h('div', 'going', h('span', 'track', this.into), this.left)), h('div', 'spend', this.free),
      h('div', 'columns', ...this.cols.map((c) => c.el)), h('div', 'go', this.note, this.forget), handLine(h('p', 'keys'), W.keys));
  }
  /** Whoever is out has knacks of their own. */
  private fill(cls: number) {
    this.cls = cls; for (const c of this.cols) c.list.replaceChildren();
    this.rows = knacksOf(cls).map((k, i) => {
      const wicks = Array.from({ length: k.most }, () => svg(WICK, 'wickstep')), line = h('span', 'now'), then = h('span', 'then');
      const el = h('button', `knack nav${i >= 8 ? ' own' : ''}`, h('b', '', k.name), h('span', 'wicks', ...wicks), line, then); el.type = 'button'; el.tabIndex = -1;
      el.addEventListener('click', () => { if (canLearn(this.g, i)) this.g.commands.learn(i); else this.no(); });
      this.cols[k.column]!.list.append(el); return { el, wicks, line, then };
    });
    this.el.classList.remove('c0', 'c1', 'c2', 'c3', 'c4'); this.el.classList.add(`c${cls}`);
  }
  override open() { super.open(); this.sure = 0; }
  draw() {
    const { g } = this, { cls } = g.ps, y = years(g), p = points(g), maud = g.home.talking === NpcId.Maud, all = knacksOf(cls);
    if (cls !== this.cls) this.fill(cls);
    this.money(); this.title.textContent = `${CLASSES[cls]!.name.replace(/^The /, '')}. ${W.year.replace('#', String(y.year))}`;
    this.notches.forEach((n, i) => { n.classList.toggle('cut', i + 1 < y.year); n.classList.toggle('now', i + 1 === y.year); });
    this.into.style.transform = `scaleX(${Math.min(1, y.into / y.need)})`; this.left.textContent = `${Math.floor((y.into / y.need) * 100)}% ${W.next}`;
    this.free.textContent = p.free > 1 ? W.free[2].replace('#', String(p.free)) : W.free[p.free as 0 | 1]!; this.free.classList.toggle('some', p.free > 0);
    this.cols.forEach((c, i) => { const n = opens(g, i); c.el.classList.toggle('closed', n > 0); c.why.textContent = n > 1 ? W.opens.replace('#', String(n)) : n === 1 ? W.opensOne : ''; });
    all.forEach((k, i) => {
      const r = this.rows[i]!, n = knack(g, i), can = canLearn(g, i);
      r.wicks.forEach((w, s) => { const was = w.classList.contains('on'); w.classList.toggle('on', s < n); if (s < n && !was && this.el.classList.contains('on')) w.animate([{ transform: 'scale(1.8)', filter: 'brightness(2.4)' }, { transform: 'none', filter: 'none' }], { duration: 700, easing: 'ease-out' }); });
      r.el.classList.toggle('some', n > 0); r.el.classList.toggle('can', can); r.el.classList.toggle('all', n >= k.most);
      r.line.textContent = k.line(Math.max(1, n)); const more = n > 0 && n < k.most ? k.line(n + 1) : ''; r.then.textContent = more ? `${W.then} ${more}` : '';
      r.el.setAttribute('aria-label', `${k.name}, ${n} / ${k.most}. ${r.line.textContent} ${r.then.textContent}`); r.el.setAttribute('aria-disabled', String(!can));
    });
    const cost = forgetPrice(g); this.forget.hidden = !maud || cost === 0; this.note.textContent = maud ? (cost ? W.forgetNote : W.nothing) : W.elsewhere;
    this.forgetPrice.replaceChildren(price(cost, g.ps.pennies >= cost)); if (cost === 0) this.sure = 0; this.forgetWord.textContent = this.sure ? W.forgetSure : W.forget; this.forget.classList.toggle('sure', this.sure > 0);
  }
  /** Twice, because it is everything. */
  private boil() {
    const { g } = this, now = performance.now(); if (g.ps.pennies < forgetPrice(g)) { this.no(); return; }
    if (this.sure === 0) { this.sure = now; this.forgetWord.textContent = W.forgetSure; this.forget.classList.add('sure'); uiSound(UiSound.Click); return; }
    if (now - this.sure < 350) return;
    this.sure = 0; g.commands.forgetAll();
  }
  override first() { return this.el.querySelector('.knack.can') ?? this.el.querySelector('.knack'); }
}
