/**
 * The small jobs (docs/JOBS.md): the page they are chosen from, reached from the board and from the map of the parish; the line and the bars under the
 * small map while one is on; and the last page of it.
 */
import { jobOpen } from '../../game/areas.ts';
import { JOBS_SHOWN, JOB_ROUNDS, JOBS } from '../../game/data/jobs.ts';
import { JOB_GIFTS } from '../../game/data/jobgifts.ts';
import type { Game } from '../../game/game.ts';
import { UiSound } from '../../game/ids.ts';
import { wake } from '../../game/jobs/tally.ts';
import { endOf, furtherName, gotHome, roadName, idaAsks } from './walked.ts';
import { homeSoFar } from '../register/walked.ts';
import { JobId } from '../../game/data/jobs.ts';
import { JOB_COUNTS, roundAfter, roundMeant, roundNow, payFor, paysFull, roundOpen, sitPay, stubsOf } from '../../game/systems/jobs.ts';
import { clock, JOB_WORDS, JOBS_UI as W, WAKE_UI } from '../../game/words/jobs.ts';
import { ROUND_LINES } from '../../game/words/longway.ts';
import { PARISH_LONGWAY, PARISH_UNSEEN } from '../../game/words/parish.ts';
import { Flag, h, num, ready, replay, Scale, svg, Txt } from '../dom.ts';
import { button } from '../look/look.ts';
import { MORNING } from '../../game/words/notice.ts';
import { noticeOver } from './noticepage.ts';
import { CROSS } from '../pages/drawings.ts';
import { paper } from '../paper.ts';
import { jobDrawing } from '../register/parish.ts';
import { pointerOver, uiSound } from '../shell.ts';
import { STUB_MARK } from './marks.ts';
import type { Slip } from './pictures.ts';
import { wood } from './wood.ts';

const PART = 256;
const stubs = (n: number, of = 3) => Array.from({ length: of }, (_, i) => svg(STUB_MARK, i < n ? 'on' : ''));
const LINES = [...Object.values(PARISH_UNSEEN), PARISH_LONGWAY];

/** "Wave 2 of 6" and how far that is, under the small map in the place of what the lamps want; and `big`, for the top of the picture: what must not go down, or who has to. */
export class JobCorner {
  readonly el: HTMLElement; readonly big: HTMLElement; private readonly soft = h('i', 'soft'); private readonly lag: Scale; private late = 1; private who = -1;
  private readonly on: Flag; private readonly low: Flag; private readonly line: Txt; private readonly bar: Scale; private readonly second: Scale; private readonly name: Txt; private readonly two: Flag; private readonly beat: Animation;
  private n = -1; private of = -1; private goal = -1; private stage = -1; private picks = -1; private job = 0; private danger = 1; private text = '';
  constructor() {
    const line = h('p'), fill = h('i'), fill2 = h('i'), name = h('span', 'what');
    this.el = h('div', 'jobline', line, h('div', 'jobbar', fill));
    this.big = h('div', 'jobbig', name, h('div', 'track', this.soft, fill2)); this.big.setAttribute('aria-hidden', 'true');
    this.on = new Flag(this.el, 'on'); this.low = new Flag(this.big, 'low'); this.two = new Flag(this.big, 'on'); this.lag = new Scale(this.soft, 'x'); this.line = new Txt(line); this.name = new Txt(name); this.bar = new Scale(fill, 'x'); this.second = new Scale(fill2, 'x');
    this.beat = ready(line, [{ transform: 'scale(1.18)', color: '#ffd796' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
  }
  frame(g: Game, dt: number) {
    const j = g.level.job, on = j !== null && j.stage < 2;
    this.on.set(on); if (!on) { this.two.set(false); return; }
    const w = JOB_WORDS[g.run.job]!;
    if (this.job !== g.run.job) { this.job = g.run.job; this.name.set(w.danger); this.n = -1; }
    if (w.bigs && j.who !== this.who) { this.who = j.who; this.name.set(w.bigs[j.who]?.name ?? w.danger); }
    if (j.stage === 0) { if (this.stage !== 0 || j.picks !== this.picks) { this.picks = j.picks; this.line.set(j.picks > 1 ? W.choose.replace('#', num(j.picks)) : W.chooseLast); } } // alloc-ok: three times, before it begins
    else if (this.stage !== 1 || j.n !== this.n || j.of !== this.of || j.goal !== this.goal) { // alloc-ok: when a number on it changes, which is a few times a second at the most
      if (this.stage === 1 && j.n > this.n && (j.of < 60 || w.timed)) replay(this.beat);
      this.n = j.n; this.of = j.of; this.goal = j.goal; if (this.text !== w.goals[j.goal]) this.text = w.goals[j.goal]!;
      this.line.set(this.text.replace('#', num(j.n)).replace('%', w.timed ? clock(j.of) : num(j.of))); // alloc-ok: as above
    }
    this.stage = j.stage; this.bar.set(j.stage === 0 ? 1 - j.picks / JOBS.picks : j.bar); const reads = w.reads ?? 1; this.two.set(j.stage === 1 && j.danger >= 0);
    if (j.danger !== this.danger) { this.danger = j.danger; this.second.set(j.danger); this.low.set(reads > 0 ? j.danger >= 0 && j.danger < 0.35 : reads < 0 && j.danger > 0.7); }
    // What has just gone stays a moment, paler.
    this.late = this.late < this.danger ? this.danger : Math.max(this.danger, this.late - dt * (0.05 + (this.late - this.danger) * 1.6)); this.lag.set(this.late);
  }
}

/** Five papers on the board, and which round of it. */
export class JobPage {
  private readonly el: HTMLElement; private readonly on: Flag; private readonly row = h('div', `pinned five${JOBS_SHOWN > 5 ? ' six' : ''}`); private readonly rounds = h('div', 'rounds'); private readonly note = h('p', 'note'); private readonly go: HTMLButtonElement; private readonly back: HTMLButtonElement;
  private papers: HTMLButtonElement[] = []; private g: Game | null = null; private at = 1; private round = 1; private busy = false; open = false;
  constructor(root: HTMLElement) {
    this.go = button(W.go, () => this.take(), { main: true }); this.back = button(W.back, () => this.leave());
    const shut = h('button', 'shut', svg(CROSS)); shut.type = 'button'; shut.tabIndex = -1; shut.setAttribute('aria-label', W.back); shut.addEventListener('click', () => this.leave());
    const planks = h('div', 'planks', this.row, h('div', 'scrap', this.rounds)); wood(planks);
    this.el = h('div', 'board jobs', h('section', 'lk-page', shut, h('header', '', h('h2', 'lk-title', W.title), h('p', '', W.under)), planks, this.note, h('footer', '', this.back, this.go)));
    this.el.setAttribute('role', 'dialog'); this.el.setAttribute('aria-modal', 'true'); this.el.setAttribute('aria-label', W.title); this.el.inert = true;
    root.append(this.el); this.on = new Flag(this.el, 'on');
  }
  private paperFor(g: Game, id: number) {
    const { counts } = g.home.register, w = JOB_WORDS[id]!, open = jobOpen(g.home.candles, id), done = counts[JOB_COUNTS[id]!.done] ?? 0, all = counts[JOB_COUNTS[id]!.stubs] ?? 0;
    const b = h('button', `slipp n${(id - 1) % 3}${open ? '' : ' closed'}`, h('i', 'pin'), h('span', 'where', w.name), h('span', 'print', svg(jobDrawing(id))), h('b', '', open ? w.task : W.shut), h('span', 'terms', open ? w.what : LINES[id - 1]!.line), h('span', 'hand', !open ? '' : id === JobId.Home ? idaAsks(done, homeSoFar(g) === 12) : w.asks),
      h('span', 'won', ...(open ? stubs(all, 3 * JOB_ROUNDS[id]!) : [])), h('span', 'pays', ...(open ? [h('span', '', done ? `${done === 1 ? W.once : W.done.replace('#', String(done))}. ${w.best.replace('#', w.timed ? clock(counts[JOB_COUNTS[id]!.best] ?? 0) : String(counts[JOB_COUNTS[id]!.best] ?? 0))}.` : W.never)] : [])));
    b.type = 'button'; b.tabIndex = -1; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', `${w.name}. ${open ? `${w.task}. ${w.what}` : W.shut}`);
    const sheet = h('span', 'sheet'); paper(sheet); b.prepend(sheet);
    b.addEventListener('click', () => this.pick(id)); b.addEventListener('dblclick', () => this.take());
    return b;
  }
  /** With one of them on top, when it was that one that was pressed. */
  show(g: Game, id = 0) {
    this.g = g; this.busy = false; this.open = true; this.el.classList.remove('leaving');
    this.papers = Array.from({ length: JOBS_SHOWN }, (_, i) => this.paperFor(g, i + 1)); this.row.replaceChildren(...this.papers);
    this.on.set(true); this.el.inert = false; pointerOver(PART, true); uiSound(UiSound.Open);
    this.at = 0; this.pick(id || Math.max(1, Array.from({ length: JOBS_SHOWN }, (_, i) => i + 1).find((i) => jobOpen(g.home.candles, i)) ?? 1), true);
  }
  private can() { return this.g !== null && jobOpen(this.g.home.candles, this.at); }
  private pick(id: number, quiet = false) {
    if (this.busy || !this.g) return; if (id !== this.at && !quiet) uiSound(UiSound.Hover);
    this.at = id; this.papers.forEach((p, i) => { p.classList.toggle('at', i === id - 1); p.setAttribute('aria-checked', String(i === id - 1)); });
    let r = 1; const { counts } = this.g.home.register; while (r < JOB_ROUNDS[id]! && roundOpen(counts, id, r + 1)) r++; this.turn(r);
  }
  private turn(r: number) {
    const g = this.g!, { counts } = g.home.register, id = this.at, can = this.can(); this.round = r;
    this.rounds.replaceChildren(...(can && JOB_ROUNDS[id]! > 1 ? W.rounds.map((name, i) => {
      const open = roundOpen(counts, id, i + 1), b = h('button', `${i + 1 === r ? 'at' : ''}`, h('b', '', name), h('span', '', ...stubs(stubsOf(counts, id, i + 1)))); b.type = 'button'; b.tabIndex = -1; b.disabled = !open; b.setAttribute('aria-label', `${W.round} ${i + 1}. ${open ? (id === JobId.Home ? ROUND_LINES : W.roundLines)[i] : W.roundShut}`);
      b.addEventListener('click', () => { uiSound(UiSound.Hover); this.turn(i + 1); }); return b;
    }) : []), ...(can ? [h('p', '', h('b', '', JOB_ROUNDS[id] === 1 ? WAKE_UI.noEnd : (id === JobId.Home ? ROUND_LINES : W.roundLines)[r - 1]!), h('span', '', `${W.pays} ${W.pennies.replace('#', JOB_ROUNDS[id] === 1 ? `${sitPay(0, paysFull(g, id))} to ${sitPay(3, paysFull(g, id))}` : `${payFor(1, r, paysFull(g, id))} to ${payFor(3, r, paysFull(g, id))}`)}, ${JOB_ROUNDS[id] === 1 ? `${WAKE_UI.pays}, ` : ''}${paysFull(g, id) ? W.full : W.part}.`), h('em', '', !JOB_GIFTS[id] ? '' : counts[JOB_COUNTS[id]!.gift] ? W.had : W.first))] : []));
    this.note.textContent = can && g.level.state === 'playing' && g.level.lampsLit > 0 ? W.tonight : ''; this.go.disabled = !can; (can ? this.go : this.back).focus({ preventScroll: true });
  }
  private take() { const g = this.g; if (!this.open || this.busy || !g || !this.can()) return; this.busy = true; uiSound(UiSound.Title); this.el.classList.add('leaving'); g.commands.toJob(this.at, roundMeant(g.home.register.counts, this.at, this.round)); }
  leave() { if (!this.open || this.busy) return; uiSound(UiSound.Close); this.close(); this.onLeave(); }
  onLeave: () => void = () => {};
  close() { if (!this.open) return; this.open = false; this.on.set(false); this.el.inert = true; pointerOver(PART, false); (document.activeElement as HTMLElement | null)?.blur(); }
  key(e: KeyboardEvent): boolean {
    if (!this.open) return false;
    const c = e.code, by = c === 'ArrowRight' || c === 'KeyD' ? 1 : c === 'ArrowLeft' || c === 'KeyA' ? -1 : 0, up = c === 'ArrowUp' || c === 'KeyW' ? 1 : c === 'ArrowDown' || c === 'KeyS' ? -1 : 0;
    if (by) { this.pick((this.at - 1 + by + JOBS_SHOWN) % JOBS_SHOWN + 1); e.preventDefault(); }
    else if (up && this.can() && !this.busy) { const r = this.round + up; if (r >= 1 && r <= JOB_ROUNDS[this.at]! && roundOpen(this.g!.home.register.counts, this.at, r)) { uiSound(UiSound.Hover); this.turn(r); } e.preventDefault(); }
    else if (c === 'Enter' || c === 'NumpadEnter' || c === 'Space') { e.preventDefault(); if (!e.repeat) { if (document.activeElement === this.back) this.leave(); else this.take(); } }
    else if (c === 'Escape' || c === 'Backspace') { e.preventDefault(); if (!e.repeat) this.leave(); }
    else if (c === 'Tab') { e.preventDefault(); (document.activeElement === this.go || this.go.disabled ? this.back : this.go).focus(); }
    return true;
  }
}

/** Seconds before anything can be pressed, so that a press meant for the fight does nothing. */
const UP_AFTER = 1;
/** What was done, what it paid, and once more or home. */
export class JobOver {
  private readonly el: HTMLElement; private readonly on: Flag; private readonly early: Flag; private readonly book: HTMLElement; private readonly foot = h('div', 'ways2'); private readonly game: () => Game; private readonly slip: Slip; private again: HTMLButtonElement | null = null; private home: HTMLButtonElement | null = null; private age = 0; open = false;
  constructor(root: HTMLElement, game: () => Game, slip: Slip) {
    this.game = game; this.slip = slip; this.book = h('div', 'sheet2'); paper(this.book);
    this.el = h('div', 'morning jobover', h('div', 'glow'), h('div', 'mbox', this.book, this.foot)); this.el.inert = true; root.append(this.el); this.on = new Flag(this.el, 'on'); this.early = new Flag(this.el, 'early');
  }
  show(open: boolean) { if (open === this.open) return; this.open = open; this.on.set(open); this.el.inert = !open; this.age = 0; this.early.set(open); if (open) this.write(); }
  private write() {
    const g = this.game(), { run, level } = g, j = level.job!, w = JOB_WORDS[run.job]!, won = j.stage === 2, s = Math.floor(j.seconds);
    const sum = (a: string, b: string, cls = '') => h('p', `sum ${cls}`, h('span', '', a), h('i'), h('b', '', b));
    const best = g.home.register.counts[JOB_COUNTS[run.job]!.best] ?? 0;
    const morning = run.job === JobId.Notice; this.el.classList.toggle('noticeover', morning); this.el.classList.toggle('undone', !won && !morning); this.slip.hide();
    if (morning) this.book.replaceChildren(...noticeOver(g, j.gift ?? null)); else this.book.replaceChildren(h('p', 'place2', w.timed ? w.name : `${w.name}, ${run.job === JobId.Home ? furtherName(W.rounds[run.round - 1]!) : W.rounds[run.round - 1]}`), h('h2', '', w.timed ? `${WAKE_UI.over} ${clock(j.score)}` : won ? W.overDone[j.stubs]! : W.overLost), h('div', 'burned', ...stubs(j.stubs)), h('p', 'under', run.job === JobId.Home ? endOf(won) : w.after[j.stubs]!), ...(run.job === JobId.Home ? gotHome(won) : []),
      ...(w.timed ? [sum(j.best ? W.isBest2 : W.best, j.best ? '' : clock(best), j.best ? 'bare' : ''), sum(WAKE_UI.finished, num(j.finished)), sum(WAKE_UI.candle, wake.rings === 1 ? WAKE_UI.ring1 : WAKE_UI.rings.replace('#', num(wake.rings))), ...(j.pennies ? [sum(W.paid, W.pennies.replace('#', String(j.pennies)), 'owed')] : [])] : won ? [sum(w.best.replace('#', String(j.score)), j.best ? '' : `${W.best} ${best}`, j.best ? 'bare' : ''), sum(W.paid, W.pennies.replace('#', String(j.pennies)), 'owed')] : [h('p', 'said2', W.lostLine)]), ...(w.timed ? [] : [sum(W.time, clock(s))]),
      ...(j.best && won && !w.timed ? [h('p', 'said2', W.isBest)] : []), ...(j.opened ? [h('p', 'said2 opened', W.opened.replace('#', W.rounds[run.round]!))] : []),
      ...(j.gift ? [h('div', 'gift2', h('span', '', W.keep), h('b', '', j.gift.name), h('em', '', j.gift.effectText), h('p', '', j.gift.line))] : []));
    const leave = (f: () => void) => () => { if (this.age < UP_AFTER) return; uiSound(UiSound.Title); f(); };
    this.again = button(morning ? MORNING.again : W.again, leave(() => { if (morning) g.commands.readNotice(); else g.commands.toJob(run.job, roundNow(g)); }), { main: !won && !morning }); this.home = button(morning ? MORNING.home : W.home, leave(() => g.commands.toJob(0)), { main: won || morning });
    const on = j.stubs > 0 && !morning ? roundAfter(g) : 0, next = on > 0 ? [button(on > 3 ? roadName(on) : `${W.round} ${W.rounds[on - 1]}`, leave(() => g.commands.toJob(run.job, on)))] : [];
    this.foot.replaceChildren(this.again, ...next, this.home);
  }
  key(e: KeyboardEvent) {
    if (!this.open) return false; const c = e.code;
    if (c === 'Enter' || c === 'NumpadEnter' || c === 'Space') { e.preventDefault(); if (!e.repeat) ((this.foot.contains(document.activeElement) ? document.activeElement : this.home) as HTMLElement | null)?.click(); }
    else if (c === 'ArrowRight' || c === 'ArrowLeft' || c === 'Tab' || c === 'KeyA' || c === 'KeyD') { e.preventDefault(); const all = [...this.foot.children] as HTMLElement[], at = all.indexOf(document.activeElement as HTMLElement); all[(at + (c === 'ArrowLeft' || c === 'KeyA' ? all.length - 1 : 1)) % all.length]!.focus(); }
    return true;
  }
  frame(dt: number) { if (this.open && this.early.value && (this.age += dt) >= UP_AFTER) { this.early.set(false); (this.game().level.job!.stage === 2 || this.game().run.job === JobId.Notice ? this.home : this.again)?.focus({ preventScroll: true }); } } // alloc-ok: once, when it may be pressed
}
