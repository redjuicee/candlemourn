/** The notice itself: where it hangs, the page of it, and the last page of that night (docs/NOTICE.md). */
import { cap } from '../caps.ts';
import './notice.css';
import type { View } from '../../engine/view.ts';
import { Transform } from '../../game/components.ts';
import { FIVE, Held, BEST_BY, HELD_COUNT, TOLD } from '../../game/data/notice.ts';
import type { Game, Item } from '../../game/game.ts';
import { UiSound } from '../../game/ids.ts';
import { notice, pinned } from '../../game/notice/state.ts';
import { CLASSES } from '../../game/text.ts';
import { clock } from '../../game/words/jobs.ts';
import { AFTER_FROM, IDA_AGAIN, MORNING, NOTICE_UI as W, PAPER } from '../../game/words/notice.ts';
import { Flag, h, Mover } from '../dom.ts';
import { button } from '../look/look.ts';
import { paper } from '../paper.ts';
import { pointerOver, uiSound } from '../shell.ts';
import { Projector } from '../world.ts';
import { heldName, heldPicture, heldWas } from './noticebits.ts';

const PART = 8192, NEAR = 5.5, REACH = 2.6;

/** Over the door from inside. */
export class NoticeSign {
  private readonly el: HTMLElement; private readonly on: Flag; private readonly lit: Flag; private readonly spot: Mover; private readonly p = new Projector(); private readonly say: (line: string) => boolean; private up = 0; private said = false;
  constructor(root: HTMLElement, read: () => void, say: (line: string) => boolean) {
    this.say = say; this.el = h('div', 'sign rope nosign', h('div', '', h('b', '', W.sign), cap('take'), h('span', '', W.signUnder))); root.append(this.el); this.on = new Flag(this.el, 'on'); this.lit = new Flag(this.el, 'cap'); this.spot = new Mover(this.el);
    this.el.firstElementChild!.addEventListener('mousedown', (e) => { e.preventDefault(); if (this.on.value) read(); });
  }
  frame(v: View, g: Game, covered: boolean, dt: number) {
    // Somebody who has never read it is told that it is there: a little while after it has been hung up, or after she has come in.
    if (!this.said && !covered && pinned(g) && g.home.passing <= 0 && (this.up += dt) > 3.5) this.said = (g.home.register.counts[TOLD] ?? 0) > 0 || this.say(W.hangs);
    const m = g.dungeon.home?.mat; if (!m || covered || !g.home.inside || g.home.passing > 0 || g.player < 0 || !pinned(g)) { this.on.set(false); return; }
    const d = Math.hypot(Transform.x[g.player]! - m.x, Transform.z[g.player]! - m.z); this.on.set(d < NEAR); if (d >= NEAR) return;
    this.lit.set(d < REACH); this.p.read(v); this.p.at(m.x, 2.7, m.z); this.spot.to(this.p.x, this.p.y);
  }
  /** F by the door. */
  get reach() { return this.on.value && this.lit.value; }
  clear() { this.on.set(false); this.lit.set(false); }
}

export class NoticePage {
  private readonly el: HTMLElement; private readonly on: Flag; private readonly note = h('div', 'nonote'); private readonly go: HTMLButtonElement; private readonly back: HTMLButtonElement; private g: Game | null = null; private busy = false; open = false;
  constructor(root: HTMLElement) {
    const sheet = h('div', 'nopaper'); paper(sheet); sheet.append(h('i', 'pin'), h('h2', '', PAPER.head), ...PAPER.lines.map((l) => h('p', l.out ? 'out' : '', h('span', '', l.text))), h('p', 'foot', PAPER.foot));
    this.go = button(W.read, () => this.read(), { main: true }); this.back = button(W.leave, () => this.leave());
    this.el = h('div', 'board nopage', h('div', 'nobox', sheet, this.note, h('footer', '', this.back, this.go))); this.el.setAttribute('role', 'dialog'); this.el.setAttribute('aria-modal', 'true'); this.el.setAttribute('aria-label', W.title); this.el.inert = true; root.append(this.el); this.on = new Flag(this.el, 'on');
    this.el.addEventListener('mousedown', (e) => { if (e.target === this.el) this.leave(); });
  }
  show(g: Game) {
    const c = g.home.register.counts, told = c[TOLD] ?? 0, best = c[BEST_BY[g.ps.cls]!] ?? 0;
    this.g = g; this.busy = false; this.open = true; this.el.classList.remove('leaving');
    this.note.replaceChildren(...(told === 0 ? W.ida.map((l) => h('q', '', l)) : [h('q', '', W.again[(told - 1) % W.again.length]!), h('q', '', IDA_AGAIN[(told - 1) % IDA_AGAIN.length]!)]), h('p', '', W.what), h('p', '', W.loses), ...(best > 0 ? [h('p', 'best', W.longest.replace('#', clock(best)))] : []));
    this.on.set(true); this.el.inert = false; pointerOver(PART, true); uiSound(UiSound.Leaf); this.go.focus({ preventScroll: true });
  }
  private read() { const g = this.g; if (!this.open || this.busy || !g) return; this.busy = true; uiSound(UiSound.Title); this.el.classList.add('leaving'); g.commands.readNotice(); }
  leave() { if (!this.open || this.busy) return; uiSound(UiSound.Close); this.close(); }
  close() { if (!this.open) return; this.open = false; this.on.set(false); this.el.inert = true; pointerOver(PART, false); (document.activeElement as HTMLElement | null)?.blur(); }
  key(e: KeyboardEvent): boolean {
    if (!this.open) return false; const c = e.code;
    if (c === 'Enter' || c === 'NumpadEnter' || c === 'Space') { e.preventDefault(); if (!e.repeat) { if (document.activeElement === this.back) this.leave(); else this.read(); } }
    else if (c === 'Escape' || c === 'Backspace' || c === 'KeyF') { e.preventDefault(); if (!e.repeat) this.leave(); }
    else if (/^(Tab|Arrow|KeyA|KeyD)/.test(c)) { e.preventDefault(); (document.activeElement === this.go ? this.back : this.go).focus(); }
    return true;
  }
}


/** The last page: morning, how long, what went in which order, who was beside her, and what was in her hand. */
export function noticeOver(g: Game, gift: Item | null): HTMLElement[] {
  const { cls, kept, five } = notice, c = g.home.register.counts, best = Math.max(c[BEST_BY[cls]!] ?? 0, notice.was), after = MORNING.after[AFTER_FROM.reduce<number>((n, from, i) => (kept >= from ? i : n), 0)]!;
  const sum = (a: string, b: string, k = '') => h('p', `sum ${k}`, h('span', '', a), h('i'), h('b', '', b));
  const last = notice.gone >= FIVE ? notice.turn[FIVE - 1]! : -1, who = last >= 0 ? five.cls[last]! : -1, went: HTMLElement[] = [];
  for (let i = 0; i < Math.min(notice.lost, HELD_COUNT); i++) { const k = notice.went[i]!; if (k < 0) continue; const e = h('span', `wentone${i === notice.lost - 1 ? ' final' : ''}`, heldPicture(cls, k)); e.title = `${heldName(cls, k)}. ${heldWas(cls, k)}`; went.push(e); }
  // Whatever she still had when she went out is there as well, in its colours.
  for (let k = 0; k < Held.Gift + CLASSES.length; k++) if (notice.held[k] === 1 && k !== Held.Numbers && k !== Held.Map && k !== Held.Names && k !== Held.Bar) { const e = h('span', 'wentone has', heldPicture(cls, k)); e.title = heldName(cls, k); went.push(e); }
  const final = notice.longest >= 0 ? notice.longest : notice.lost > 0 ? notice.went[notice.lost - 1]! : -1;
  return [
    h('p', 'place2', W.title), h('h2', '', MORNING.title), h('p', 'under noroad', MORNING.road), h('p', 'notext', MORNING.text),
    h('div', 'nolong', h('span', '', MORNING.held), h('b', '', clock(kept)), h('em', '', notice.best ? MORNING.best : best > 0 ? `${MORNING.bestWas} ${clock(best)}` : '')), h('p', 'under', after),
    ...(went.length ? [h('div', 'wentrow', ...went)] : []),
    ...(final >= 0 ? [sum(MORNING.last, heldName(cls, final)), h('p', 'said2', heldWas(cls, final))] : []),
    sum(MORNING.beside, who >= 0 ? CLASSES[who]!.name : MORNING.none),
    ...(gift ? [h('div', 'gift2', h('span', '', notice.was > 0 ? MORNING.stronger : MORNING.keep), h('b', '', gift.name), h('em', '', gift.effectText), h('p', '', gift.line))] : []),
  ];
}

