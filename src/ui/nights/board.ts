/**
 * The board by the door of the Late House, and the same three papers on the last page: where to go next, on what terms, and for what.
 * One of them is taken, or none. In the house it is for saying which one it will be; the last page then has that one on top.
 */
import { onSlip, placeOf } from '../../game/askedafter.ts';
import { ASKED_TEXT, ASKED_UI } from '../../game/words/asked.ts';
import { CONDITION_IDS, CONDITION_WEIGHT, PAY_IDS } from '../../game/data/nights.ts';
import { leafOn } from '../../game/almanack.ts';
import { LEAF } from '../../game/data/almanack.ts';
import { today } from '../../engine/today.ts';
import { leafHangs } from '../../game/systems/almanack.ts';
import { ALMANACK } from '../../game/words/almanack.ts';
import { leafPaper } from './almanack.ts';
import type { Game, Notice } from '../../game/game.ts';
import { UiSound } from '../../game/ids.ts';
import { jobOpen } from '../../game/areas.ts';
import { JOBS_UI } from '../../game/words/jobs.ts';
import { MEND_UI } from '../../game/words/mended.ts';
import { conditionIn, NIGHTS_UI } from '../../game/words/nights.ts';
import { Flag, h, svg } from '../dom.ts';
import { button } from '../look/look.ts';
import { CROSS } from '../pages/drawings.ts';
import { paper } from '../paper.ts';
import { pointerOver, uiSound } from '../shell.ts';
import { AREA_MARK, CANDLE_MARK, CONDITION_MARK, PAY_MARK } from './marks.ts';
import { Scales } from './scale.ts';
import { payOf } from './tonight.ts';
import { wood } from './wood.ts';

const PART = 64;
/** What she said yes to at the board: a notice, LEAF, or -1. */
const said = (g: Game) => (g.home as { picked?: number }).picked ?? -1;

export class Board {
  private readonly el: HTMLElement; private readonly on: Flag; private readonly after: Flag; private readonly row = h('div', 'pinned'); private readonly plain: HTMLButtonElement; private readonly go: HTMLButtonElement; private readonly back: HTMLButtonElement; private readonly jobs: HTMLButtonElement; private readonly wants: HTMLButtonElement; private readonly note = h('p', 'note'); /** Who is being looked for. It is for reading, not for taking: she may take any night there. */ private readonly asked = h('div', 'askedslip');
  private readonly scales = new Scales(() => this.go.focus({ preventScroll: true })); private papers: HTMLButtonElement[] = []; /** Whether the last of the papers is the almanack's. */ private leaf = false; private g: Game | null = null; private at = 0; private home = false; private busy = false; open = false;
  constructor(root: HTMLElement) {
    this.go = button('', () => this.take(), { main: true }); this.back = button(NIGHTS_UI.back, () => this.leave()); this.jobs = button(JOBS_UI.open, () => { if (!this.busy) this.onJobs(); }); this.wants = button(MEND_UI.title, () => { if (!this.busy && this.home) { this.close(); this.onHouse(); } });
    this.plain = h('button', 'slipp plainone', h('b', '', NIGHTS_UI.plain), h('em', '', NIGHTS_UI.plainLine)); this.plain.type = 'button'; paper(this.plain); this.wire(this.plain, () => this.papers.length);
    const shut = h('button', 'shut', svg(CROSS)); shut.type = 'button'; shut.tabIndex = -1; shut.setAttribute('aria-label', NIGHTS_UI.back); shut.addEventListener('click', () => this.leave());
    const planks = h('div', 'planks', this.row, h('div', 'scrap', this.plain, this.asked, this.note));
    this.el = h('div', 'board', h('section', 'lk-page', shut, h('header', '', h('h2', 'lk-title', NIGHTS_UI.board), h('p', '', NIGHTS_UI.boardUnder)), planks, this.scales.el, h('footer', '', this.back, this.jobs, this.wants, this.go)));
    this.el.setAttribute('role', 'dialog'); this.el.setAttribute('aria-modal', 'true'); this.el.setAttribute('aria-label', NIGHTS_UI.board); this.el.inert = true; wood(planks);
    root.append(this.el); this.on = new Flag(this.el, 'on'); this.after = new Flag(this.el, 'after');
  }
  private wire(b: HTMLButtonElement, which: () => number) {
    b.setAttribute('role', 'radio');
    b.addEventListener('click', () => this.pick(which())); b.addEventListener('dblclick', () => this.take());
  }
  private paperFor(n: Notice, i: number, cls: number) {
    const c = CONDITION_IDS[n.condition] ?? 'dogs', t = conditionIn(c, n.area), weight = CONDITION_WEIGHT[n.condition] ?? 1, pay = PAY_IDS[n.pay] ?? 'pennies';
    const b = h('button', `slipp n${i}`, h('i', 'pin'), h('span', 'where', svg(AREA_MARK[n.area] ?? AREA_MARK[0]!), NIGHTS_UI.areas[n.area] ?? ''), h('span', 'print', svg(CONDITION_MARK[c])), h('b', '', t.name), h('span', 'terms', t.line), h('span', 'hand', t.hand),
      h('span', 'weight', ...Array.from({ length: weight }, () => svg(CANDLE_MARK)), h('em', '', NIGHTS_UI.candles[weight] ?? '')), h('span', 'pays', svg(PAY_MARK[pay]), h('span', '', payOf(n, cls))), h('span', 'stamp', NIGHTS_UI.taken));
    b.type = 'button'; b.setAttribute('aria-label', `${NIGHTS_UI.areas[n.area] ?? ''}. ${t.name}. ${t.line} ${NIGHTS_UI.candles[weight]}. ${NIGHTS_UI.pays}: ${payOf(n, cls)}`);
    // The cut edge is the paper's; the pin and the shadow lie outside it.
    const sheet = h('span', 'sheet'); paper(sheet); b.prepend(sheet); this.wire(b, () => i); return b;
  }
  /** `after`: on the last page, where taking one is the next night. Otherwise in the house, where it is a promise. */
  show(g: Game, after: boolean) {
    this.g = g; this.home = !after; this.busy = false; this.open = true;
    this.papers = g.home.board.map((n, i) => this.paperFor(n, i, g.ps.cls)); this.leaf = leafHangs(g); if (this.leaf) { const l = leafPaper(g, leafOn(today(), g.home.candles)), at = this.papers.length; this.wire(l, () => at); this.papers.push(l); }
    this.row.replaceChildren(...this.papers); this.row.classList.toggle('four', this.leaf); this.after.set(after); this.scales.show(g);
    const who = onSlip(g), t = ASKED_TEXT[who]; this.asked.hidden = !t; if (t) this.asked.replaceChildren(h('i', 'pin'), h('span', '', ASKED_UI.slip, h('u', '', ASKED_UI.near.replace('~', (NIGHTS_UI.areas[placeOf(who)] ?? '').replace(/^The /, 'the ')))), h('b', '', t.name), h('em', '', t.line), h('p', '', t.slip));
    this.jobs.hidden = !jobOpen(g.home.candles, 1); this.wants.hidden = after;
    this.on.set(true); this.el.inert = false; pointerOver(PART, true); uiSound(UiSound.Open);
    const yes = said(g) === LEAF ? this.papers.length - 1 : said(g); this.mark(yes); this.pick(yes >= 0 && yes < this.papers.length ? yes : 0, true);
  }
  private mark(i: number) { this.papers.forEach((p, j) => p.classList.toggle('promised', i === j)); }
  private pick(i: number, quiet = false) {
    if (this.busy) return; if (i !== this.at && !quiet) uiSound(UiSound.Hover);
    this.at = i; const all = [...this.papers, this.plain]; all.forEach((p, j) => { p.classList.toggle('at', i === j); p.setAttribute('aria-checked', String(i === j)); p.tabIndex = -1; });
    const none = i >= this.papers.length, leaf = this.leaf && i === this.papers.length - 1; this.go.firstElementChild!.textContent = none ? NIGHTS_UI.takePlain : leaf ? ALMANACK.take : NIGHTS_UI.take;
    this.note.textContent = leaf ? (this.papers[i]!.classList.contains('had') ? ALMANACK.forNothing : this.home ? ALMANACK.promise : ALMANACK.carries) : this.home ? NIGHTS_UI.tomorrow : NIGHTS_UI.carries; this.go.focus({ preventScroll: true });
  }
  private take() {
    const g = this.g; if (!this.open || this.busy || !g) return;
    const i = this.at < this.papers.length ? this.at : -1, what = this.leaf && i === this.papers.length - 1 ? LEAF : i;
    if (this.home) {
      uiSound(UiSound.Title); (g.commands as { pickNotice?(i: number): void }).pickNotice?.(what);
      this.mark(i); if (i < 0) this.leave(); return;
    }
    this.scales.read(); this.busy = true; uiSound(UiSound.Title); this.el.classList.add('leaving'); g.commands.nextNight(what);
  }
  leave() { if (!this.open || this.busy) return; uiSound(UiSound.Close); this.close(); }
  /** What to do when it has been put away without an answer. */
  onLeave: () => void = () => {};
  /** The small jobs hang beside the notices (nights/jobs.ts), and are put away over it. */
  onJobs: () => void = () => {};
  /** What the house still wants doing (pages/house.ts): only from the board itself, not from the last page. */
  onHouse: () => void = () => {};
  again() { this.go.focus({ preventScroll: true }); }
  close() {
    if (!this.open) return;
    this.scales.read(); this.open = false; this.busy = false; this.on.set(false); this.el.classList.remove('leaving'); this.el.inert = true; pointerOver(PART, false); (document.activeElement as HTMLElement | null)?.blur();
    if (this.home) this.g?.commands.leave(); else this.onLeave();
  }
  key(e: KeyboardEvent): boolean {
    if (!this.open) return false;
    if (!this.busy && this.scales.key(e)) return true;
    const n = this.papers.length + 1, by = e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'ArrowDown' ? 1 : e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'ArrowUp' ? -1 : 0;
    if (by) { this.pick((this.at + by + n) % n); e.preventDefault(); }
    else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') { e.preventDefault(); if (!e.repeat) { if (document.activeElement === this.back) this.leave(); else if (document.activeElement === this.jobs) this.onJobs(); else if (document.activeElement === this.wants) this.wants.click(); else this.take(); } }
    else if (e.code === 'Escape' || e.code === 'Backspace') { e.preventDefault(); if (!e.repeat) this.leave(); }
    else if (e.code === 'Tab') { e.preventDefault(); const row = [this.go, this.back, this.jobs, this.wants].filter((b) => !b.hidden); row[(row.indexOf(document.activeElement as HTMLButtonElement) + 1) % row.length]!.focus(); }
    return true;
  }
}
export const boardReading = (g: Game) => (g.home as { reading?: boolean }).reading === true;
