/** Morning: the last stub is gone. How many candles that was, what is the most there ever were, what was given, and who can sit down now. */
import type { Game } from '../../game/game.ts';
import { UiSound } from '../../game/ids.ts';
import { FINISHED_READ_BACK } from '../../game/text.ts';
import { NIGHTS_UI } from '../../game/words/nights.ts';
import { Flag, h, svg } from '../dom.ts';
import { button } from '../look/look.ts';
import { paper } from '../paper.ts';
import { uiSound } from '../shell.ts';
import { STUB_MARK } from './marks.ts';
import { gifts, type Slip } from './pictures.ts';

/** The last stub is gone, or she went out on a notice that allows it once: from the moment she falls. */
export const itIsOver = (g: Game) => (g.run as { over?: boolean }).over === true;
/** And the page for it is due. */
export const sittingOver = (g: Game) => itIsOver(g) && g.level.state === 'ended';
/** Seconds before anything can be pressed, so that a press meant for the fight does nothing. */
const UP_AFTER = 1.4, NAMES = 40;

export class SittingOver {
  private readonly el: HTMLElement; private readonly on: Flag; private readonly early: Flag; private readonly book: HTMLElement; private readonly foot = h('div', 'foot2'); private readonly slip: Slip; private readonly game: () => Game; private go: HTMLButtonElement | null = null; private age = 0; private readonly next: () => void; open = false;
  constructor(root: HTMLElement, game: () => Game, slip: Slip, next: () => void) {
    this.game = game; this.slip = slip; this.next = next; this.book = h('div', 'sheet2'); paper(this.book);
    this.el = h('div', 'morning', h('div', 'glow'), h('div', 'mbox', this.book, this.foot)); this.el.inert = true; root.append(this.el); this.on = new Flag(this.el, 'on'); this.early = new Flag(this.el, 'early');
  }
  show(open: boolean) {
    if (open === this.open) return; this.open = open; this.on.set(open); this.el.inert = !open; this.age = 0; this.early.set(open); if (open) this.write();
  }
  private write() {
    const g = this.game(), { run, level: lv, home } = g, n = run.depth, best = Math.max(home.longest, n), names = [...new Set(lv.finished)].map((i) => FINISHED_READ_BACK[i]).filter((s) => s !== undefined).slice(-NAMES);
    const candles = h('div', 'burned', ...Array.from({ length: Math.min(n, 24) }, () => svg(STUB_MARK))); candles.setAttribute('aria-hidden', 'true');
    const sum = (a: string, b: string, cls = '') => h('p', `sum ${cls}`, h('span', '', a), h('i'), h('b', '', b));
    const sat = n > 0;
    this.book.replaceChildren(h('h2', '', NIGHTS_UI.sittingOver), h('p', 'under', sat ? NIGHTS_UI.sittingOverLine : NIGHTS_UI.onceOverLine),
      ...(sat ? [h('div', 'tally', h('b', '', String(n)), h('span', '', n === 1 ? NIGHTS_UI.sittingOne : NIGHTS_UI.sitting), candles), sum(NIGHTS_UI.longest, String(best), n >= home.longest ? 'owed' : '')] : []),
      ...(run.order.length ? [h('h3', '', NIGHTS_UI.given), h('div', 'given', ...gifts(run, this.slip))] : []),
      ...(names.length ? [h('h3', '', NIGHTS_UI.lastNames), h('div', 'whom', ...names.map((s) => { const c = s.indexOf(','); return h('p', '', h('b', '', s.slice(0, c)), s.slice(c)); }))] : []));
    this.go = button(NIGHTS_UI.another, () => { if (this.age >= UP_AFTER) { uiSound(UiSound.Click); this.next(); } }, { main: true });
    this.foot.replaceChildren(h('p', '', NIGHTS_UI.carries), this.go);
  }
  /** The board was put away again: the page is under it. */
  again() { this.go?.focus({ preventScroll: true }); }
  key(e: KeyboardEvent) { if (!this.open) return false; if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') { e.preventDefault(); if (!e.repeat) this.go?.click(); } else { const by = e.code === 'ArrowDown' || e.code === 'PageDown' ? 1 : e.code === 'ArrowUp' || e.code === 'PageUp' ? -1 : 0; if (by) { e.preventDefault(); this.book.scrollBy({ top: by * this.book.clientHeight * (e.code.startsWith('Page') ? 0.8 : 0.2) }); } } return true; }
  frame(dt: number) { if (this.open && this.early.value && (this.age += dt) >= UP_AFTER) { this.early.set(false); this.go?.focus({ preventScroll: true }); } } // alloc-ok: once, when it may be pressed
}
