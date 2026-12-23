/**
 * The Wake asks (jobs/wake.ts): a ring is full, everything stands still, and three kindnesses lie side by side in the middle of the picture. 1, 2, 3 or the
 * mouse. Nothing counts in the first half second, so that a blow meant for somebody is not a choice; until then the three are pale.
 */
import { cap, handText } from '../caps.ts';
import { WAKE } from '../../game/data/jobs3.ts';
import { KINDNESS_IDS, KINDNESS_MOST, kindFor } from '../../game/data/nights.ts';
import type { Game } from '../../game/game.ts';
import { UiSound } from '../../game/ids.ts';
import { chooseAtWake, wake } from '../../game/jobs/wake.ts';
import { CLASSES } from '../../game/text.ts';
import { WAKE_UI } from '../../game/words/jobs.ts';
import { KINDNESSES } from '../../game/words/nights.ts';
import { Flag, h, num } from '../dom.ts';
import { pointerOver, uiSound } from '../shell.ts';
import { placeKind } from './pictures.ts';

const PART = 512, MOST = 3;

export class WakePick {
  private readonly el: HTMLElement; private readonly on: Flag; private readonly deaf: Flag; private readonly row = h('div', 'row'); private readonly title = h('p', 'ring'); private at = -1; private g: Game | null = null; open = false;
  private readonly cards: { el: HTMLButtonElement; lit: Flag; pic: HTMLElement; whose: HTMLElement; name: HTMLElement; line: HTMLElement; pips: HTMLElement }[] = [];
  constructor(root: HTMLElement) {
    for (let i = 0; i < MOST; i++) {
      const pic = h('i', 'kpic'), whose = h('em'), name = h('b'), line = h('span', 'line'), pips = h('span', 'pips'), el = h('button', 'pick', cap(`pick${i + 1}`), pic, whose, name, line, pips); el.type = 'button'; el.tabIndex = -1;
      el.addEventListener('pointerenter', () => { if (this.open) this.mark(i); }); el.addEventListener('mousedown', (e) => { e.preventDefault(); if (e.button === 0) this.take(i); });
      this.cards.push({ el, lit: new Flag(el, 'lit'), pic, whose, name, line, pips }); this.row.append(el);
    }
    this.el = h('div', 'wakepick', this.title, h('p', 'say', WAKE_UI.choose), this.row); this.el.setAttribute('role', 'dialog'); this.el.setAttribute('aria-label', WAKE_UI.ring); this.el.inert = true;
    root.append(this.el); this.on = new Flag(this.el, 'on'); this.deaf = new Flag(this.el, 'deaf');
  }
  private mark(i: number) { if (i === this.at) return; this.at = i; for (let k = 0; k < MOST; k++) this.cards[k]!.lit.set(k === i); if (i >= 0) uiSound(UiSound.Hover); }
  private take(i: number) { const j = this.g?.level.job; if (!this.open || !j || j.asks < WAKE.choose.deaf || i < 0 || i >= wake.offered) return; uiSound(UiSound.Click); chooseAtWake(i); }
  private show(g: Game) {
    this.title.textContent = WAKE_UI.nth.replace('#', num(wake.rings)); // alloc-ok: once a ring, while everything stands still
    for (let i = 0; i < MOST; i++) {
      const c = this.cards[i]!, k = wake.kinds[i]!; c.el.hidden = i >= wake.offered; if (c.el.hidden) continue;
      const t = KINDNESSES[KINDNESS_IDS[k]!], own = kindFor(k), most = KINDNESS_MOST[k]!, had = g.run.gifts[k]!;
      c.name.textContent = t.name; c.line.textContent = handText(t.line); c.whose.textContent = own >= 0 ? CLASSES[own]!.name : ''; placeKind(c.pic, k); c.el.className = `pick${own >= 0 ? ` c${own}` : ''}`; // alloc-ok: once a ring, while everything stands still
      c.pips.replaceChildren(...(most > 1 ? Array.from({ length: Math.min(5, most) }, (_, n) => h('i', n < had ? 'on' : n === had ? 'next' : '')) : [])); // alloc-ok: once a ring, while everything stands still
    }
  }
  frame(g: Game) {
    this.g = g; const j = g.level.job, asks = j !== null && j.asks > 0;
    if (asks !== this.open) { this.open = asks; if (asks) { this.show(g); this.at = -1; this.mark(-1); for (const c of this.cards) c.lit.set(false); } this.on.set(asks); this.el.inert = !asks; pointerOver(PART, asks); } // alloc-ok: once a ring, while everything stands still
    if (asks) this.deaf.set(j.asks < WAKE.choose.deaf);
  }
  key(e: KeyboardEvent): boolean {
    if (!this.open || e.code === 'Escape') return false;
    const c = e.code, n = /^(?:Digit|Numpad)([123])$/.exec(c);
    if (n) { e.preventDefault(); if (!e.repeat) this.take(+n[1]! - 1); return true; }
    if (c === 'ArrowRight' || c === 'ArrowLeft' || c === 'Tab') { e.preventDefault(); const by = c === 'ArrowLeft' ? -1 : 1; this.mark(this.at < 0 ? (by > 0 ? 0 : wake.offered - 1) : (this.at + by + wake.offered) % wake.offered); return true; }
    if ((c === 'Enter' || c === 'NumpadEnter') && !e.repeat) { e.preventDefault(); this.take(this.at); return true; }
    return true;
  }
}
