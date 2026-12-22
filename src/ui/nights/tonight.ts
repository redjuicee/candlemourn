/** Under the round map: what was agreed for tonight, the stubs of a sitting, and what she has been given. Hovering says the rest. */
import { CONDITION_IDS, PAY_IDS } from '../../game/data/nights.ts';
import type { Game, Notice } from '../../game/game.ts';
import { slotName } from '../../game/text.ts';
import { CONDITIONS, NIGHTS_UI, PAYS } from '../../game/words/nights.ts';
import { Flag, h, ready, replay, svg, Txt } from '../dom.ts';
import { pointerOver } from '../shell.ts';
import { CONDITION_MARK, STUB_MARK } from './marks.ts';
import { points, yearOf } from '../../game/trade.ts';
import { TRADE_UI } from '../../game/words/register.ts';
import { keyCap } from '../look/look.ts';
import { gifts, type Slip } from './pictures.ts';

const PART = 32;
/** The clock of "Back by Midnight": how long there is, in seconds. */
const MIDNIGHT = 480, CLOCK = Array.from({ length: MIDNIGHT + 1 }, (_, s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);

/** What a notice pays, in words. */
export function payOf(n: Notice, cls: number): string {
  const slot = n.slot >= 0 ? slotName(n.slot, cls).toLowerCase() : '';
  return PAYS[PAY_IDS[n.pay] ?? 'pennies'].replace('#', String(n.pennies)).replace('~', slot);
}
/** "Candle 3 of this sitting" */
export const nthCandle = (g: Game) => NIGHTS_UI.nth.replace('#', String(g.run.depth + 1)); // alloc-ok: once in a night

export class Tonight {
  readonly el = h('div', 'tonight');
  private readonly said = h('div', 'agreed'); private readonly stubs = h('div', 'stubs'); private readonly row = h('div', 'given'); private readonly clock: Txt; private readonly lit: Flag[] = []; private readonly burns: Animation[] = []; private readonly nth: Txt; private readonly late: Flag;
  private readonly slip: Slip; private readonly sitting: Flag; private g: Game | null = null; private version = -1; private notice: Notice | null | undefined = undefined; private stub = -1; private depth = -1; private second = -1;
  /** Points for the trade that nobody has spent: a tag that opens the page. */
  private readonly spend = h('button', 'tospend'); private points = -1; private seen = -1; private earned = -1; private given_ = -1;
  constructor(slip: Slip, trade: () => void) {
    this.slip = slip; this.spend.type = 'button'; this.spend.tabIndex = -1; this.spend.hidden = true; this.spend.addEventListener('mousedown', (e) => { e.preventDefault(); trade(); }); const nth = h('span'), clock = h('b', 'clock'), three = h('span', 'three');
    for (let i = 0; i < 3; i++) { const s = svg(STUB_MARK, 'stubmark'); three.append(s); this.lit.push(new Flag(s, 'burns')); this.burns.push(ready(s, [{ transform: 'scale(1.9)', filter: 'brightness(2.4)' }, { transform: 'none', filter: 'none' }], { duration: 900, easing: 'ease-out' })); }
    this.stubs.append(three, nth); this.nth = new Txt(nth); this.clock = new Txt(clock); this.late = new Flag(clock, 'late');
    this.el.append(this.stubs, h('div', 'cond', this.said, clock), this.spend, this.row); this.sitting = new Flag(this.stubs, 'on');
    for (const e of [this.stubs, this.said, this.row, this.spend]) { e.addEventListener('pointerenter', () => pointerOver(PART, true)); e.addEventListener('pointerleave', () => { pointerOver(PART, false); slip.hide(); }); }
    this.said.addEventListener('pointerenter', () => { const n = this.g?.run.notice, c = n ? CONDITION_IDS[n.condition] : undefined; if (n && c) slip.say(this.said, CONDITIONS[c].name, CONDITIONS[c].line, `${NIGHTS_UI.pays}: ${payOf(n, this.g!.ps.cls)}`); });
    this.stubs.addEventListener('pointerenter', () => { const g = this.g; if (g) slip.say(this.stubs, nthCandle(g), NIGHTS_UI.stub[Math.max(0, Math.min(2, g.run.stubs - 1))]!, NIGHTS_UI.stubLine); });
  }
  /** Rare: another night, or something was given. */
  private agreed(g: Game) {
    const n = (this.notice = g.run.notice), c = n ? CONDITION_IDS[n.condition] : undefined;
    this.said.replaceChildren(...(c ? [svg(CONDITION_MARK[c]), h('span', '', CONDITIONS[c].name)] : [])); this.said.hidden = !c; this.clock.set(''); this.second = -1; this.late.set(false);
  }
  private given(g: Game) { this.version = g.run.version; this.slip.hide(); this.row.replaceChildren(...gifts(g.run, this.slip)); }
  private free(g: Game) {
    const n = points(g).free; if (n === this.points) return; this.points = n; this.spend.hidden = n === 0;
    if (n > 0) this.spend.replaceChildren(keyCap('K'), h('span', '', n > 1 ? TRADE_UI.free[2].replace('#', String(n)) : TRADE_UI.free[1]));
  }
  frame(g: Game) {
    this.g = g; const { run } = g, year = yearOf(g.home.trade.earned), given = g.home.register.counts['points'] ?? 0;
    if (year !== this.earned || given !== this.given_ || g.ps.itemsVersion !== this.seen) { this.earned = year; this.given_ = given; this.seen = g.ps.itemsVersion; this.free(g); } // alloc-ok: when a year begins, a point is given or something was learned
    if (run.notice !== this.notice) this.agreed(g); // alloc-ok: once in a night
    if (run.version !== this.version) this.given(g); // alloc-ok: when something was given
    this.sitting.set(run.depth > 0);
    if (run.depth !== this.depth) { this.depth = run.depth; if (run.depth > 0) this.nth.set(nthCandle(g)); }
    if (run.stubs !== this.stub) { for (let i = 0; i < 3; i++) { this.lit[i]!.set(i < run.stubs); if (this.stub >= 0 && i >= run.stubs && i < this.stub) replay(this.burns[i]!); } this.stub = run.stubs; }
    if (run.notice !== null && CONDITION_IDS[run.notice.condition] === 'midnight') { const left = Math.max(0, MIDNIGHT - Math.floor(g.level.seconds)); if (left !== this.second) { this.second = left; this.clock.set(left > 0 ? CLOCK[left]! : NIGHTS_UI.late); this.late.set(left <= 60); } }
  }
  clear() { this.version = -1; this.points = this.seen = -1; this.notice = undefined; this.stub = -1; this.depth = -1; this.slip.hide(); pointerOver(PART, false); }
}
