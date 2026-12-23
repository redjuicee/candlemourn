/**
 * Going over a page without a mouse, once for all of them. Whatever can be pressed on the page that lies on top is found by looking (is it
 * there, and would a click get to it?), so no page has to say anything about itself. The controller always goes this way; the arrows of the
 * keyboard do where the page has no way of its own with them.
 *
 * What the choice rests on hears what it would hear from a mouse: the pointer coming and going, a press, a click. B is Esc.
 */
import { pad, PadB, readPad } from '../engine/pad.ts';
import { UiSound } from '../game/ids.ts';
import { shell, uiSound } from './shell.ts';

export interface Box { left: number; right: number; top: number; bottom: number }
/**
 * How far it is from `a` to `b` in the direction dx, dy (one of them 0): along the way from edge to edge, and across it only as far as the
 * two do not stand side by side. Infinity for what does not lie that way.
 */
export function reachOf(a: Box, b: Box, dx: number, dy: number): number {
  const along = dx ? (dx > 0 ? b.left - a.right : a.left - b.right) : dy > 0 ? b.top - a.bottom : a.top - b.bottom;
  const mid = dx ? (b.left + b.right - a.left - a.right) * dx : (b.top + b.bottom - a.top - a.bottom) * dy;
  const least = Math.min(8, 0.5 * (dx ? Math.min(a.right - a.left, b.right - b.left) : Math.min(a.bottom - a.top, b.bottom - b.top)));
  if (along < -least || mid <= 0) return Infinity;
  const over = dx ? Math.max(0, b.top - a.bottom, a.top - b.bottom) : Math.max(0, b.left - a.right, a.left - b.right);
  const off = dx ? Math.abs((b.top + b.bottom - a.top - a.bottom) / 2) : Math.abs((b.left + b.right - a.left - a.right) / 2);
  return Math.max(0, along) + over * 4 + off * 0.35;
}
/** The nearest of `all` in that direction, or -1. */
export function nearestOf(a: Box, all: readonly Box[], dx: number, dy: number): number {
  let best = -1, least = Infinity; for (let i = 0; i < all.length; i++) { const d = reachOf(a, all[i]!, dx, dy); if (d < least) { least = d; best = i; } } return best;
}

const WHAT = 'button, input, select, a[href], .nav, .cell', CHOICE = '.roadarm.on, .roadstop.on button, .nooffer.on .nocard:not([hidden])';
/** Seconds until a held direction goes on by itself, and between two steps of it; and between two looks at whether the choice still stands. */
const FIRST = 0.38, NEXT = 0.12, LOOK = 0.2;

const scroller = (el: Element | null): HTMLElement | null => { for (let p = el?.parentElement ?? null; p; p = p.parentElement) if (p.scrollHeight > p.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(p).overflowY)) return p; return null; };
/** Whether a click on it would get to it; what has been scrolled out of a list that is there counts. */
function reachable(el: HTMLElement): boolean {
  if (!el.isConnected || (el as HTMLButtonElement).disabled || el.closest('[inert]')) return false;
  const r = el.getBoundingClientRect(); if (r.width < 3 || r.height < 3) return false;
  let x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2; const s = scroller(el), v = s?.getBoundingClientRect();
  if (s && v && (y < v.top || y > v.bottom)) { x = (v.left + v.right) / 2; y = (v.top + v.bottom) / 2; const hit = document.elementFromPoint(x, y); return !!hit && s.contains(hit); }
  if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false;
  const hit = document.elementFromPoint(x, y); return !!hit && (el.contains(hit) || (hit.contains(el) && hit.matches('label, button')));
}
/** The page a thing belongs to: whatever lies directly in the interface or on the body. */
function pageOf(el: Element): Element { let p = el; while (p.parentElement && p.parentElement !== document.body && p.parentElement.id !== 'ui') p = p.parentElement; return p; }

class Walker {
  /** The night is running: until then every page is the title's or the story's. */
  running = false;
  private cur: HTMLElement | null = null; private held = 0; private wait = 0; private look = 0; private last = 0; private busy = false;
  /** Where the choice last lay, and on which page. */
  private box: Box | null = null; private place: Element | null = null;

  constructor() {
    if (typeof window !== 'undefined') window.addEventListener('gamepadconnected', () => { if (!this.busy) { this.busy = true; this.last = performance.now(); requestAnimationFrame(this.frame); } });
  }
  /** After every page has had its say about a key. */
  listen() {
    window.addEventListener('keydown', (e) => {
      if (e.defaultPrevented || !e.isTrusted || !this.page || e.ctrlKey || e.metaKey || e.altKey) return;
      const dx = e.code === 'ArrowRight' ? 1 : e.code === 'ArrowLeft' ? -1 : 0, dy = e.code === 'ArrowDown' ? 1 : e.code === 'ArrowUp' ? -1 : 0, at = document.activeElement;
      if (dx || dy) { if (at instanceof HTMLInputElement && (at.type !== 'range' || dx)) return; if (at instanceof HTMLElement && at !== document.body) this.cur = at; if (this.go(dx, dy)) e.preventDefault(); }
      // What has the focus is pressed by the browser; what can only be pointed at, by us.
      else if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !e.repeat && this.cur && this.cur !== at && reachable(this.cur)) { e.preventDefault(); this.press(); }
    });
    window.addEventListener('mousemove', (e) => { if (e.isTrusted && this.cur && !pad.used) this.point(null); }, { passive: true });
  }
  private get page() { return shell.page || !this.running; }

  private readonly frame = (now: number) => {
    if (!pad.here) { this.busy = false; this.point(null); return; }
    requestAnimationFrame(this.frame); readPad(now);
    const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now;
    if (!pad.used) return;
    if (this.page) this.onPage(dt); else if (!shell.asks && (this.cur || this.place)) { this.point(null); this.place = null; }
  };

  private onPage(dt: number) {
    const p = pad.pressed, on = (b: number) => (p & (1 << b)) !== 0; pad.pressed = 0;
    // It may have gone, or another page may have come up over it.
    if ((this.look -= dt) <= 0) {
      this.look = LOOK; // The keys were here before, or the page has painted it anew: the ring goes on again.
      if (this.cur && !this.cur.classList.contains('padat')) this.cur = null;
      if (!this.cur || !reachable(this.cur) || this.under()) this.begin();
    }
    const x = Math.abs(pad.lx) > Math.abs(pad.ly) ? pad.lx : 0, y = x ? 0 : pad.ly, bits = pad.down;
    const dx = bits & (1 << PadB.Right) || x > 0.55 ? 1 : bits & (1 << PadB.Left) || x < -0.55 ? -1 : 0, dy = dx ? 0 : bits & (1 << PadB.Down) || y > 0.55 ? 1 : bits & (1 << PadB.Up) || y < -0.55 ? -1 : 0, dir = dx * 2 + dy * 3;
    if (dir === 0) this.held = 0; else if (dir !== this.held) { this.held = dir; this.wait = FIRST; this.step(dx, dy); } else if ((this.wait -= dt) <= 0) { this.wait = NEXT; this.step(dx, dy); }
    if (on(PadB.A)) { if (this.cur && reachable(this.cur)) this.press(); else this.key('Enter'); this.look = 0.05; }
    else if (on(PadB.B) || on(PadB.Start)) { this.key('Escape'); this.look = 0.05; }
    else if (on(PadB.X)) this.cur?.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    // A thread round it, on the pages of her things.
    else if (on(PadB.Y)) this.cur?.dispatchEvent(new MouseEvent('auxclick', { button: 1, bubbles: true, cancelable: true }));
    else if (on(PadB.Select)) shell.act?.('map');
    else if (on(PadB.LB)) this.leaf(-1); else if (on(PadB.RB)) this.leaf(1);
    if (Math.abs(pad.ry) > 0.3) { const s = this.cur ? scroller(this.cur) : scroller(document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.firstElementChild ?? null); if (s) { s.dispatchEvent(new Event('wheel')); s.scrollTop += pad.ry * dt * 1100; } }
  }
  /** Something asks while she can still walk: the cross chooses, A takes. Called before her own buttons are read. */
  asked(now: number) {
    if (!pad.used || !shell.asks || this.page) return; readPad(now);
    // Looked for only when something is pressed that would choose or take.
    const LEFT = 1 << PadB.Left, RIGHT = 1 << PadB.Right, UP = 1 << PadB.Up, DOWN = 1 << PadB.Down; if (!(pad.pressed & (LEFT | RIGHT | UP | DOWN | (1 << PadB.A)))) return;
    const all = [...document.querySelectorAll<HTMLButtonElement>(CHOICE)].filter((b) => !b.disabled && !b.hidden);
    if (this.cur && !all.includes(this.cur as HTMLButtonElement)) this.point(null); if (!all.length) return;
    // In the middle of a fight up on the cross is still a swallow: there only left and right choose.
    const p = pad.pressed, takes = all[0]!.matches('.nocard') ? LEFT | RIGHT : LEFT | RIGHT | UP | DOWN, by = p & takes & (RIGHT | DOWN) ? 1 : p & takes & (LEFT | UP) ? -1 : 0;
    all.sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
    // Two that are held out in the middle of a fight: left is the left one and right the right one, and that is all of it.
    if (by && all[0]!.matches('.nocard')) { pad.pressed &= ~((1 << PadB.Up) | (1 << PadB.Down) | (1 << PadB.Left) | (1 << PadB.Right)); const el = all[by > 0 ? all.length - 1 : 0]!; el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 })); return; }
    if (all[0]!.matches('.nocard')) return;
    // The first press goes to the end it points at.
    if (by) { pad.pressed &= ~takes; const at = this.cur ? all.indexOf(this.cur as HTMLButtonElement) : -1; this.point(all[at < 0 ? (by > 0 ? all.length - 1 : 0) : (at + by + all.length) % all.length]!); uiSound(UiSound.Hover); }
    if (this.cur && p & (1 << PadB.A)) { pad.pressed &= ~(1 << PadB.A); this.press(); this.point(null); }
  }

  private key(code: string) { const e = new KeyboardEvent('keydown', { code, key: code, bubbles: true, cancelable: true }); document.body.dispatchEvent(e); return e.defaultPrevented; }
  private step(dx: number, dy: number) {
    const el = this.cur;
    if (dx && el instanceof HTMLInputElement && el.type === 'range') { const was = el.value; if (dx > 0) el.stepUp(); else el.stepDown(); if (el.value !== was) { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); } return; }
    // A page of the story: on, or back one.
    if (dx && !el && this.key(dx > 0 ? 'ArrowRight' : 'ArrowLeft')) return;
    // A page with nothing to choose from may still turn or roll.
    if (!this.go(dx, dy) && !el) this.key(dx > 0 ? 'ArrowRight' : dx < 0 ? 'ArrowLeft' : dy > 0 ? 'ArrowDown' : 'ArrowUp');
  }
  /** Everything that can be pressed on the page on top. */
  private all(): HTMLElement[] {
    const by = new Map<Element, HTMLElement[]>(); for (const el of document.querySelectorAll<HTMLElement>(WHAT)) { if (!reachable(el)) continue; const p = pageOf(el); if (p.matches('.hud, .mini')) continue; const list = by.get(p); if (list) list.push(el); else by.set(p, [el]); }
    let best: HTMLElement[] = [], most = -1;
    // A page before what only stands about in the corners; of two pages the one that came later in the document lies over the other.
    let n = 0; for (const [p, list] of by) { n++; const rank = (p.matches('[role=dialog], .pages, #loading') || list.some((e) => e.closest('[role=dialog]')) ? 1000 : 500) + n; if (rank > most) { most = rank; best = list; } }
    // A cell inside a button, or a button inside a cell, is one thing.
    return best.filter((e) => !best.some((o) => o !== e && o.contains(e)));
  }
  private under() { const top = this.all(); return top.length > 0 && !top.includes(this.cur!); }
  /** Where a page begins: at what it gave the focus to, or its great button, or the first thing on it. Never at what skips it. */
  private begin() {
    const all = this.all().filter((e) => !e.classList.contains('past0')); if (!all.length) { this.point(null); return; }
    // The same page, drawn anew under the hand (something was bought, or put on): it stays where it was.
    const b = this.box; if (b && this.place && pageOf(all[0]!) === this.place) {
      let best = all[0]!, least = Infinity; for (const e of all) { const r = e.getBoundingClientRect(), d = Math.hypot((r.left + r.right - b.left - b.right) / 2, (r.top + r.bottom - b.top - b.bottom) / 2) + (e.matches('.empty') ? 30 : 0); if (d < least) { least = d; best = e; } }
      if (least < 200) { this.point(best); return; }
    }
    const at = document.activeElement as HTMLElement | null; this.point((at && all.includes(at) ? at : null) ?? all.find((e) => e.matches('.main')) ?? all.find((e) => e.matches('.cell:not(.empty)')) ?? all.find((e) => !e.matches('[role=tab]')) ?? all[0]!);
  }
  private go(dx: number, dy: number): boolean {
    const all = this.all(); if (!all.length) return false;
    if (!this.cur || !this.cur.isConnected) { this.begin(); if (this.cur) return true; this.point(all[0]!); return true; }
    const others = all.filter((e) => e !== this.cur), i = nearestOf(this.cur.getBoundingClientRect(), others.map((e) => e.getBoundingClientRect()), dx, dy); if (i < 0) return false;
    this.point(others[i]!); uiSound(UiSound.Hover); return true;
  }
  /** Turns a leaf: the next tag of a rail, or whatever the page does with those keys. */
  private leaf(by: number) {
    if (!this.cur && this.key(by > 0 ? 'ArrowRight' : 'ArrowLeft')) return;
    const all = this.all(), tabs = all.filter((e) => e.matches('[role=tab], .lk-tab')); this.look = 0.05;
    if (tabs.length > 1) { const at = tabs.findIndex((t) => t.matches('[aria-selected=true], [aria-pressed=true], .on')), to = tabs[(at + by + tabs.length) % tabs.length]!; this.point(to); this.press(); return; }
    const turns = document.querySelector('[data-turns]:not([inert])'); this.key(turns ? (by > 0 ? 'ArrowDown' : 'ArrowUp') : by > 0 ? 'PageDown' : 'PageUp');
  }
  private press() {
    const el = this.cur; if (!el) return; el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 })); if (el.isConnected) el.click();
  }
  /** The choice comes to rest on `el`. */
  private point(el: HTMLElement | null) {
    const was = this.cur; if (el === was) return; this.cur = el;
    const send = (to: Element, type: string, bubbles: boolean) => to.dispatchEvent(new PointerEvent(type, { bubbles, pointerType: 'mouse' }));
    if (was) { was.classList.remove('padat'); if (was.isConnected) { send(was, 'pointerout', true); for (let p: Element | null = was; p && !(el && p.contains(el)); p = p.parentElement) send(p, 'pointerleave', false); } }
    if (!el) { if (was && document.activeElement === was) was.blur(); return; }
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); el.focus({ preventScroll: true }); el.classList.add('padat'); this.box = el.getBoundingClientRect(); this.place = pageOf(el);
    for (let p: Element | null = el; p && !(was && p.contains(was)); p = p.parentElement) send(p, 'pointerenter', false); send(el, 'pointerover', true);
  }
}
export const walker = new Walker();
