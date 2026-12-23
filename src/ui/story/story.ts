/**
 * The book the story is told in: one picture to a page and a line under it (stage.ts, plates.ts). Five pages before the first night, and
 * from the pause as often as anybody likes; and Supper, the last evening, with the names after it (ui/story/supper.ts fills it).
 * It lies over everything and stands in the page itself, not in #ui, because the first time there is no game behind it yet.
 */
import { handLine } from '../caps.ts';
import { UiSound } from '../../game/ids.ts';
import { OPENING_NOTICE, OPENING_PAGES, OPENING_UI } from '../../game/words/opening.ts';
import { h } from '../dom.ts';
import { button, keyCap } from '../look/look.ts';
import { paper } from '../paper.ts';
import { readStored, settings, store } from '../settings.ts';
import { shell, uiSound } from '../shell.ts';
import type { PlateId } from './plates.ts';
import { drawAhead, Stage } from './stage.ts';

export interface StoryPage { readonly plate: PlateId; readonly line: string; readonly seen: string; readonly words?: readonly string[]; /** Who says it, and how it is set. */ readonly who?: string; readonly by?: string }
/** Seconds a page stays before it turns by itself, and before a press counts. */
const STAYS = 8, SOON = 0.35;
const TOLD_KEY = 'candlemourn.told.1';
/** Whether this browser has been told how it began. */
export const told = () => readStored(TOLD_KEY, { told: false }).told;

export class Story {
  readonly el: HTMLElement; readonly stage = new Stage(); private readonly leaf: HTMLElement; private readonly who = h('span', 'who0'); private readonly text = h('p'); private readonly wicks = h('div', 'wicks'); private readonly more = handLine(h('span', 'on0'), OPENING_UI.on);
  readonly roll = h('div', 'roll'); private readonly go: HTMLButtonElement; private readonly past: HTMLButtonElement;
  private pages: readonly StoryPage[] = []; private at = 0; private age = 0; private shown: PlateId | '' = ''; private turning = false; private raf = 0; private last = 0; private ends: (() => void) | null = null; private tune: '' | 'after' | 'song' = ''; private byItself = true; private then: (() => void) | null = null;
  open = false;
  /** Called with the seconds since the last frame, for whoever has more to show than pages. */
  also: ((dt: number) => void) | null = null;
  constructor() {
    this.go = button('', () => { const { then } = this; this.then = null; if (!then) { this.finish(); return; } if (!this.ready) { this.then = then; return; } uiSound(UiSound.Title); then(); }, { main: true }); this.go.hidden = true;
    this.past = h('button', 'past0', keyCap('Esc'), h('span', '', OPENING_UI.skip)); this.past.type = 'button'; this.past.addEventListener('click', (e) => { e.stopPropagation(); this.finish(); });
    this.leaf = h('div', 'leaf0', h('div', 'plate0', this.stage.el), h('div', 'under0', this.who, this.text, this.go), this.roll);
    this.el = h('div', 'tale', this.leaf, this.wicks, this.more, this.past); paper(this.el); this.el.style.clipPath = '';
    this.el.setAttribute('role', 'dialog'); this.el.setAttribute('aria-modal', 'true'); this.text.setAttribute('aria-live', 'polite'); this.el.inert = true;
    this.el.addEventListener('click', (e) => { if (!(e.target as Element).closest('button')) this.next(); });
    // Before anybody else: while the book is open no key means anything but this.
    window.addEventListener('keydown', (e) => { if (this.open) this.key(e); }, true);
    document.body.append(this.el);
  }
  /** Settles when the last page has been put away. `last`: what the button on the last page says; `itself`: the pages turn when they have been read. */
  tell(pages: readonly StoryPage[], o: { last: string; tune?: '' | 'after' | 'song'; label: string; itself?: boolean; /** What the last button does, in place of shutting the book. */ then?: () => void }): Promise<void> {
    this.pages = pages; this.at = -1; this.open = true; this.shown = ''; this.tune = o.tune ?? ''; this.byItself = o.itself !== false; this.then = o.then ?? null; this.go.firstElementChild!.textContent = o.last; this.go.hidden = true; this.el.setAttribute('aria-label', o.label); this.el.classList.toggle('calm', settings.reducedFlashes); this.el.classList.remove('names0', 'end0');
    this.wicks.hidden = false; this.wicks.replaceChildren(...pages.map(() => h('i'))); this.more.classList.remove('on'); this.past.hidden = false; this.text.textContent = this.who.textContent = '';
    this.el.classList.add('on'); this.el.inert = false; shell.tune?.(this.tune); this.last = performance.now(); cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(this.frame); void this.turn(0);
    return new Promise((ok) => { this.ends = ok; });
  }
  /** Gives the plate for page `i` to the worker before it is wanted. */
  private early(i: number) { const p = this.pages[i]; if (p && p.plate !== this.shown) drawAhead(p.plate, this.stage.el.offsetWidth || innerWidth * 0.8, p.words); }
  private async turn(i: number) {
    if (this.turning || !this.open) return; const p = this.pages[i]; if (!p) return;
    this.turning = true; this.at = i; const same = p.plate === this.shown;
    if (!same || i > 0) { this.leaf.classList.toggle('turning', !same); if (!same && i > 0) await new Promise<void>((r) => setTimeout(r, settings.reducedFlashes ? 60 : 340)); }
    if (!same) { this.shown = p.plate; await this.stage.show(p.plate, p.words, p.seen); }
    if (!this.open) { this.turning = false; return; }
    this.who.textContent = p.who ?? ''; this.who.hidden = p.who === undefined; this.text.textContent = p.line; this.text.className = p.by ?? '';
    if (same && !settings.reducedFlashes) this.text.animate([{ opacity: 0, transform: 'translateY(.6rem)' }, { opacity: 1, transform: 'none' }], { duration: 480, easing: 'ease-out' });
    [...this.wicks.children].forEach((w, n) => w.classList.toggle('on', n <= i)); this.leaf.classList.remove('turning'); this.age = 0; this.turning = false;
    const end = i === this.pages.length - 1; this.go.hidden = !end; this.el.classList.toggle('end0', end); this.more.classList.toggle('on', !end); if (end) this.go.focus({ preventScroll: true }); else this.early(i + 1);
  }
  next() {
    if (!this.open || this.turning || !this.pages.length || !this.ready) return;
    if (this.at >= this.pages.length - 1) return; uiSound(UiSound.Click); void this.turn(this.at + 1);
  }
  /** From here on it is the page with the names on it: no more pages, and nothing turns. */
  names() { this.pages = []; this.el.classList.add('names0'); this.go.hidden = this.wicks.hidden = true; this.more.classList.remove('on'); this.past.hidden = true; }
  /** A press that was meant for the page before does not turn this one. */
  private get ready() { return this.age + (performance.now() - this.last) / 1000 >= SOON; }
  private back() { if (this.open && !this.turning && this.at > 0) { uiSound(UiSound.Click); void this.turn(this.at - 1); } }
  private finish() { if (!this.open) return; uiSound(UiSound.Title); this.close(); }
  close() {
    if (!this.open) return; this.open = false; this.el.classList.remove('on'); this.el.inert = true; (document.activeElement as HTMLElement | null)?.blur(); shell.tune?.(''); const { ends } = this; this.ends = null; this.also = null;
    cancelAnimationFrame(this.raf); setTimeout(() => { if (!this.open) this.stage.clear(); }, 900); ends?.();
  }
  private key(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return; e.stopPropagation();
    if (e.code === 'Tab') return; if (e.code !== 'KeyN') e.preventDefault(); if (e.repeat && !/Arrow|Page/.test(e.code)) return;
    // Among the names the keys only turn the list, and whoever turns it has it in hand.
    const by = { ArrowDown: 0.2, ArrowUp: -0.2, PageDown: 0.8, PageUp: -0.8 }[e.code], list = by !== undefined && !this.pages.length ? this.roll.querySelector('.all') : null; if (list) { list.dispatchEvent(new Event('wheel')); list.scrollBy({ top: by! * list.clientHeight }); return; }
    if (e.repeat) return;
    if (e.code === 'Escape') this.finish(); else if (e.code === 'ArrowLeft' || e.code === 'Backspace') this.back();
    else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter') { const at = document.activeElement; if (at instanceof HTMLButtonElement && this.el.contains(at)) { if (this.ready) at.click(); } else this.next(); }
    else if (!/^(Shift|Control|Alt|Meta|F\d)/.test(e.code)) this.next();
  }
  private readonly frame = (now: number) => {
    if (!this.open) return; const past = Math.max(0, (now - this.last) / 1000), dt = Math.min(0.1, past); this.last = now; this.raf = requestAnimationFrame(this.frame);
    // However slow the computer is, a page has been up for as long as the clock says; but not while nobody was looking.
    if (!this.turning) this.age += Math.min(3, past); this.stage.frame(dt); shell.hum?.(); this.also?.(dt);
    // With less motion asked for nothing turns but by hand.
    if (this.byItself && !settings.reducedFlashes && !document.hidden && this.age > STAYS && this.at < this.pages.length - 1 && !this.turning) void this.turn(this.at + 1);
  };
}

let book: Story | null = null;
export const bookOpen = () => book !== null && book.open;
export const story = () => (book ??= new Story());
/** The five pages. `first`: before the first night, which writes down that it has been told. */
export function tellOpening(): Promise<void> {
  store(TOLD_KEY, { told: true });
  return story().tell(OPENING_PAGES.map((p) => ({ ...p, ...(p.plate === 'notice' ? { words: OPENING_NOTICE } : {}) })), { last: OPENING_UI.go, tune: 'after', label: OPENING_UI.title });
}
/** While the title is up: the first of them, so that it is there when the door opens. */
export const readyOpening = () => drawAhead('custom', story().stage.el.offsetWidth || innerWidth * 0.8);
