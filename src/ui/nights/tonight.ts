/** Under the round map: what was agreed for tonight, the stubs of a sitting, and what she has been given. Hovering says the rest. */
import { PAY_IDS } from '../../game/data/nights.ts';
import { under } from '../../game/foes.ts';
import { ALMANACK } from '../../game/words/almanack.ts';
import { conditionsOf, dayName } from './almanack.ts';
import type { Game, Notice } from '../../game/game.ts';
import { Slot } from '../../game/ids.ts';
import { slotName } from '../../game/text.ts';
import { CHERISHED_PAIR, conditionIn, NIGHTS_UI, PAYS } from '../../game/words/nights.ts';
import { Flag, h, ready, replay, svg, Txt } from '../dom.ts';
import { pointerOver } from '../shell.ts';
import { DOES, HEAVY_UI, weighsPay } from '../../game/words/heavy.ts';
import { CONDITION_MARK, STUB_MARK, WEIGHT_MARK } from './marks.ts';
import { points, stubPlaces, yearOf } from '../../game/trade.ts';
import { TRADE_UI } from '../../game/words/register.ts';
import { keyCap } from '../look/look.ts';
import { gifts, type Slip } from './pictures.ts';

const PART = 32;
/** The clock of "Back by Midnight": how long there is, in seconds. */
const MIDNIGHT = 480, CLOCK = Array.from({ length: MIDNIGHT + 1 }, (_, s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);

/** What a notice pays, in words. */
export function payOf(n: Notice, cls: number): string {
  const slot = n.slot >= 0 ? slotName(n.slot, cls).toLowerCase() : '';
  const id = PAY_IDS[n.pay] ?? 'pennies', pair = id === 'cherished' && (n.slot === Slot.Gloves || n.slot === Slot.Boots);
  return (pair ? CHERISHED_PAIR : PAYS[id]).replace('#', String(n.pennies)).replace('~', slot);
}
/** The mark of every stub of the sitting, those that still burn lit. */
export const stubMarks = (g: Game, burning: number) => Array.from({ length: stubPlaces(g) }, (_, i) => svg(STUB_MARK, i < burning ? 'stubmark burns' : 'stubmark')); // alloc-ok: when one burns down, or a page opens
/** What is said of those that are left. */
export const stubsLeft = (g: Game) => NIGHTS_UI.stub[Math.max(0, Math.min(NIGHTS_UI.stub.length - 1, g.run.stubs - 1))]!;
/** "Candle 3 of this sitting" */
export const nthCandle = (g: Game) => NIGHTS_UI.nth.replace('#', String(g.run.depth + 1)); // alloc-ok: once in a night

export class Tonight {
  readonly el = h('div', 'tonight');
  private readonly said = h('div', 'agreed'); private readonly heavy = h('div', 'agreed heavy'); private weight = -1; private readonly stubs = h('div', 'stubs'); private readonly row = h('div', 'given'); private readonly clock: Txt; private readonly three = h('span', 'three'); private lit: Flag[] = []; private burns: Animation[] = []; private readonly nth: Txt; private readonly late: Flag;
  private readonly slip: Slip; private readonly sitting: Flag; private g: Game | null = null; private version = -1; private notice: Notice | null | undefined = undefined; private stub = -1; private depth = -1; private second = -1;
  /** Points for the trade that nobody has spent: a tag that opens the page. */
  private readonly spend = h('button', 'tospend'); private points = -1; private seen = -1; private earned = -1; private given_ = -1; private lamp = false;
  constructor(slip: Slip, trade: () => void) {
    this.slip = slip; this.spend.type = 'button'; this.spend.tabIndex = -1; this.spend.hidden = true; this.spend.addEventListener('mousedown', (e) => { e.preventDefault(); trade(); }); const nth = h('span'), clock = h('b', 'clock');
    this.stubs.append(this.three, nth); this.nth = new Txt(nth); this.clock = new Txt(clock); this.late = new Flag(clock, 'late');
    this.el.append(this.stubs, h('div', 'cond', this.said, clock), this.heavy, this.spend, this.row); this.sitting = new Flag(this.stubs, 'on');
    for (const e of [this.stubs, this.said, this.heavy, this.row, this.spend]) { e.addEventListener('pointerenter', () => pointerOver(PART, true)); e.addEventListener('pointerleave', () => { pointerOver(PART, false); slip.hide(); }); }
    this.said.addEventListener('pointerenter', () => { const g = this.g, n = g?.run.notice; if (!g || !n) return; const [c, d] = conditionsOf(n), leaf = g.run.leaf; if (!c) return;
      if (leaf) slip.say(this.said, dayName(leaf.date), ...[c, ...(d ? [d] : [])].map((k) => `${conditionIn(k, g.run.area).name}: ${conditionIn(k, g.run.area).line}`), ALMANACK.lent); else slip.say(this.said, conditionIn(c, g.run.area).name, conditionIn(c, g.run.area).line, `${NIGHTS_UI.pays}: ${payOf(n, g.ps.cls)}`); });
    this.heavy.hidden = true; this.heavy.addEventListener('pointerenter', () => { if (this.weight > 0) slip.say(this.heavy, HEAVY_UI.names[this.weight]!, ...DOES.slice(1, this.weight + 1), weighsPay(this.weight)); });
    this.stubs.addEventListener('pointerenter', () => { const g = this.g; if (g) slip.say(this.stubs, nthCandle(g), stubsLeft(g), NIGHTS_UI.stubLine); });
  }
  /** Rare: another night, or something was given. */
  private agreed(g: Game) {
    const n = (this.notice = g.run.notice), all = n ? conditionsOf(n) : [];
    this.said.replaceChildren(...(all.length > 1 ? all.map((c) => h('span', 'one', svg(CONDITION_MARK[c]), conditionIn(c, g.run.area).name)) : all.flatMap((c) => [svg(CONDITION_MARK[c]), h('span', '', conditionIn(c, g.run.area).name)]))); this.said.classList.toggle('two', all.length > 1); this.said.hidden = all.length === 0; this.clock.set(''); this.second = -1; this.late.set(false);
  }
  /** Once in a night: what lies on the scale, while something does. */
  private weighed(n: number) { this.weight = n; this.heavy.hidden = n === 0; this.heavy.replaceChildren(...(n > 0 ? [svg(WEIGHT_MARK), h('span', '', HEAVY_UI.names[n]!)] : [])); } // alloc-ok: once in a night
  private given(g: Game) { this.version = g.run.version; this.slip.hide(); this.row.replaceChildren(...gifts(g.run, this.slip)); }
  /** On the very first evening there is enough to look at: it waits for the first lamp, or for the second night, or for somebody else to have been out before. */
  private told({ home, level }: Game) {
    if (home.night > 1 || level.lampsLit > 0 || home.tonight.lamps > 0) return true;
    for (let i = 0; i < home.others.length; i++) if (home.others[i] !== null) return true;
    return false;
  }
  private free(g: Game) {
    const n = this.told(g) ? points(g).free : 0; if (n === this.points) return; this.points = n; this.spend.hidden = n === 0;
    if (n > 0) this.spend.replaceChildren(keyCap('K'), h('span', '', n > 1 ? TRADE_UI.free[2].replace('#', String(n)) : TRADE_UI.free[1]));
  }
  private stand(g: Game) {
    const { stubs } = g.run, all = stubPlaces(g);
    if (all !== this.lit.length) {
      const marks = stubMarks(g, 0); this.three.replaceChildren(...marks); this.lit = marks.map((s) => new Flag(s, 'burns'));
      this.burns = marks.map((s) => ready(s, [{ transform: 'scale(1.9)', filter: 'brightness(2.4)' }, { transform: 'none', filter: 'none' }], { duration: 900, easing: 'ease-out' }));
    }
    for (let i = 0; i < all; i++) { this.lit[i]!.set(i < stubs); if (this.stub >= 0 && i >= stubs && i < this.stub) replay(this.burns[i]!); }
    this.stub = stubs;
  }
  frame(g: Game) {
    this.g = g; const { run } = g, year = yearOf(g.home.trade.earned), given = g.home.register.counts['points'] ?? 0;
    if (year !== this.earned || given !== this.given_ || g.ps.itemsVersion !== this.seen || (g.level.lampsLit > 0) !== this.lamp) { this.earned = year; this.given_ = given; this.seen = g.ps.itemsVersion; this.lamp = g.level.lampsLit > 0; this.free(g); } // alloc-ok: when a year begins, a point is given or something was learned
    if (run.notice !== this.notice) this.agreed(g); // alloc-ok: once in a night
    if (run.heavy !== this.weight) this.weighed(run.heavy); // alloc-ok: once in a night
    if (run.version !== this.version) this.given(g); // alloc-ok: when something was given
    this.sitting.set(run.depth > 0);
    if (run.depth !== this.depth) { this.depth = run.depth; if (run.depth > 0) this.nth.set(nthCandle(g)); }
    if (run.stubs !== this.stub) this.stand(g); // alloc-ok: when a stub burns down
    if (run.notice !== null && under(g, 'midnight')) { const left = Math.max(0, MIDNIGHT - Math.floor(g.level.seconds)); if (left !== this.second) { this.second = left; this.clock.set(left > 0 ? CLOCK[left]! : NIGHTS_UI.late); this.late.set(left <= 60); } }
  }
  clear() { this.version = -1; this.points = this.seen = -1; this.notice = undefined; this.weight = -1; this.stub = -1; this.depth = -1; this.slip.hide(); pointerOver(PART, false); }
}
