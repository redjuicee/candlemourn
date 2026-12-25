/**
 * "Who goes in tonight?": the six of them side by side, and below them what the chosen one does. It comes up before the first
 * night, from the title page, and at the six coats in the Late House. It only asks: `shell.becomes` does the changing.
 */
import type { Game } from '../game/game.ts';
import { candlesOut, everybody, otherCoat, SECOND_COAT, wearsSecond } from '../game/coats.ts';
import { OPENS_AT } from '../game/data/skills.ts';
import { ClassId, CLASS_COUNT, CLASS_KEYS, UiSound } from '../game/ids.ts';
import { CLASSES, SKILL_PICTURES, WHO, withNumber } from '../game/text.ts';
import { DRESSES, DRESS_WORDS } from '../game/words/dresses.ts';
import { keepsakePicture, skillPicture } from './atlas.ts';
import { Flag, h, screen, svg } from './dom.ts';
import { button, heading, keyCap, RARITY_CLASS } from './look/look.ts';
import { CROSS } from './pages/drawings.ts';
import { figureFor } from './pages/figures.ts';
import { NOT_KEPT, WHO_WORDS } from './say.ts';
import { Plays } from './plays.ts';
import { settings } from './settings.ts';
import { pointerOver, shell, uiSound } from './shell.ts';

/** Its bit among the parts of the interface that take the pointer. */
const PART = 4;
const ON_KEY = ['', '', 'Q', 'W', 'E', 'R', 'Space'] as const;

/** How they stand from left to right: the Mourner in the middle, and at the end, by the back door, the one nobody wrote down. */
const STANDS: readonly number[] = [ClassId.Ringer, ClassId.Sexton, ClassId.Mourner, ClassId.Teller, ClassId.Bidder, ClassId.Eater];
/** The shape of a niche, for any size of box. */
/** Under a name of its own for every page: while the page it stands on is hidden it cuts everything away. */
export const gothic = (id: string) => GOTHIC.replace('"gothic"', `"${id}"`); // alloc-ok: when a page is built
const GOTHIC = '<svg width="0" height="0" style="position:absolute"><clipPath id="gothic" clipPathUnits="objectBoundingBox"><path d="M0 1V.3C0 .15 .25 .1 .5 0C.75 .1 1 .15 1 .3V1z"/></clipPath></svg>';

interface One { el: HTMLButtonElement; night: HTMLElement; best: HTMLElement; look: (second: boolean) => void }

export class Who {
  private readonly el: HTMLElement; private readonly on: Flag; private readonly door: Flag;
  private readonly five: One[] = []; private readonly name = h('h3', 'name'); private readonly trade = h('em', 'trade'); private readonly plays = h('p'); private readonly sallow = h('p', 'sallow');
  private readonly skills = h('div', 'skills'); private readonly tip = h('div', 'lk-tip'); private readonly go: HTMLButtonElement; private readonly back: HTMLButtonElement; private readonly shut: HTMLButtonElement;
  private readonly coat: HTMLButtonElement; private readonly note = h('p', 'note'); private readonly tally = h('div', 'tally');
  private readonly how = new Plays(); private g: Game | null = null; private at = 0; private atDoor = false; private busy = false; private answer: (() => void) | null = null;
  open = false;

  constructor(root: HTMLElement) {
    const row = h('div', 'five'); row.setAttribute('role', 'radiogroup'); row.setAttribute('aria-label', WHO.title);
    for (let c = 0; c < CLASS_COUNT; c++) {
      const night = h('span', 'nth'), best = h('span', 'best'), picture = portrait(c), frame = h('span', 'niche5', h('i', 'arch'), picture.box, best);
      const el = h('button', `one ${CLASS_KEYS[c]}`, frame, h('b', '', CLASSES[c]!.name), h('em', '', CLASSES[c]!.under), night);
      el.type = 'button'; el.setAttribute('role', 'radio');
      el.addEventListener('click', () => this.pick(c));
      // Twice on the same one is an answer, as it is everywhere.
      el.addEventListener('dblclick', () => this.choose());
      this.five.push({ el, night, best, look: picture.look });
    }
    row.append(...STANDS.map((c) => this.five[c]!.el));
    this.go = button('', () => this.choose(), { main: true }); this.back = button(WHO.stay, () => this.leave());
    this.shut = h('button', 'shut', svg(CROSS)); this.shut.type = 'button'; this.shut.setAttribute('aria-label', WHO.stay); this.shut.addEventListener('click', () => this.leave());
    this.coat = h('button', 'coat2', h('i', 'cloth')); this.coat.type = 'button'; this.coat.append(h('span')); this.coat.addEventListener('click', () => this.turn());
    this.el = h('div', 'goes', h('section', 'lk-page wax', h('h2', 'lk-title', WHO.title), this.shut, row,
      h('div', 'chosen', this.how.el,
        h('div', 'words', h('div', 'whose', this.name, this.trade, this.tally, this.coat), this.plays, this.sallow),
        h('div', 'does', heading(WHO_WORDS.does), this.skills)),
      h('footer', '', this.note, h('div', 'ways', this.back, this.go))), this.tip);
    this.el.setAttribute('role', 'dialog'); this.el.setAttribute('aria-modal', 'true'); this.el.setAttribute('aria-label', WHO.title); this.el.inert = true;
    this.el.append(svg(GOTHIC));
    root.append(this.el); this.on = new Flag(this.el, 'on'); this.door = new Flag(this.el, 'atdoor');
  }

  /** Sends for the painted pictures, which nobody sees before the page is up. */
  paint(g: Game) { this.five.forEach(({ look }, c) => look(wearsSecond(g, c))); }

  /** Brings it up. `atDoor`: on the way in from the title page, before anything has moved. */
  show(g: Game, atDoor: boolean) {
    this.g = g; this.atDoor = atDoor; this.busy = false; this.open = true;
    const out = everybody(g);
    this.five.forEach(({ el, night, best, look }, c) => {
      look(wearsSecond(g, c));
      const o = out[c], now = c === g.ps.cls && !atDoor;
      night.textContent = o || now ? withNumber(WHO.night, o?.night ?? g.home.night) : WHO_WORDS.begin[c]!; night.title = !o && !now ? WHO.never : ''; night.classList.toggle('first', !o && !now && c === ClassId.Mourner); night.classList.toggle('never', !o && !now); el.classList.toggle('now', now);
      best.className = `best lk-cell ${o?.best ? RARITY_CLASS[o.best.rarity] : ''}`; best.hidden = !o?.best; best.replaceChildren(...(o?.best ? [keepsakePicture(o.best)] : [])); best.title = o?.best ? `${WHO.best}: ${o.best.name}` : '';
    });
    this.door.set(atDoor); this.on.set(true); this.el.inert = false; this.shut.hidden = this.back.hidden = atDoor;
    this.how.calm = settings.reducedFlashes || matchMedia('(prefers-reduced-motion: reduce)').matches; this.pick(g.ps.cls, true); this.how.run(true); pointerOver(PART, true); uiSound(UiSound.Open);
  }
  /** Comes up and settles when somebody has been picked and stands there. When the page has to be loaded again it never does. */
  ask(g: Game): Promise<void> { return new Promise((ok) => { this.answer = ok; this.show(g, true); }); }

  private pick(c: number, quiet = false) {
    if (c !== this.at && !quiet) uiSound(UiSound.Hover);
    if (c !== this.at || quiet) this.how.show(c); this.at = c; this.hideTip();
    const g = this.g!, w = CLASSES[c]!, same = c === g.ps.cls, o = everybody(g)[c];
    this.five.forEach(({ el }, i) => { el.setAttribute('aria-checked', String(i === c)); el.classList.toggle('at', i === c); el.tabIndex = i === c ? 0 : -1; });
    this.name.textContent = w.name; this.trade.textContent = w.under; [this.plays.textContent, this.sallow.textContent] = w.about;
    this.tally.replaceChildren(...(o ? [h('span', '', withNumber(WHO.night, o.night)), ...(o.best ? [h('span', `lk-r${o.best.rarity}`, o.best.name)] : [])] : []));
    if (this.atDoor) shell.eyes?.(c);
    this.cloth();
    this.skills.replaceChildren(...w.skills.map((s, at) => {
      const pic = skillPicture(SKILL_PICTURES[c]![at]!), b = h('span', 'deed', h('span', 'lk-cell r0', pic.hidden ? h('b', '', s.name[0]!) : pic), h('span', 'under', s.name));
      b.addEventListener('pointerenter', () => this.explain(b, c, at)); b.addEventListener('pointerleave', () => this.hideTip());
      b.setAttribute('aria-label', `${s.name}. ${s.line}`); return b;
    }));
    this.go.firstElementChild!.textContent = this.atDoor ? WHO.goIn : same ? WHO.stay : WHO.take; this.back.hidden = this.atDoor || same;
    this.say(this.atDoor ? WHO.first : same ? WHO.keeps : WHO.leaves);
    if (this.open) this.go.focus({ preventScroll: true });
  }
  /** The second coat of whoever is chosen: only another colour, and there once ten candles are out. */
  private cloth() {
    const g = this.g!, c = this.at, out = candlesOut(g), open = out >= SECOND_COAT, on = open && wearsSecond(g, c), b = this.coat;
    // Whoever has never put a candle out has enough to read here.
    b.hidden = out === 0; b.disabled = !open; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.dataset['who'] = CLASS_KEYS[c]!;
    b.lastElementChild!.textContent = open ? DRESSES[c]!.name : withNumber(DRESS_WORDS.so, out);
    b.title = open ? (on ? DRESS_WORDS.back : DRESS_WORDS.wear) : DRESS_WORDS.opens;
  }
  private turn() {
    const g = this.g!, c = this.at;
    if (!this.open || this.busy || !otherCoat(g, c)) return;
    const on = wearsSecond(g, c); this.five[c]!.look(on); uiSound(UiSound.Equip); this.cloth(); this.say(on ? DRESSES[c]!.line : this.atDoor ? WHO.first : c === g.ps.cls ? WHO.keeps : WHO.leaves);
  }
  private say(text: string, bad = false) { this.note.textContent = text; this.note.classList.toggle('bad', bad); }

  private explain(b: HTMLElement, c: number, at: number) {
    const s = CLASSES[c]!.skills[at]!, key = at < 2 ? WHO_WORDS.mouse[at]! : ON_KEY[at]!, level = OPENS_AT[at] ?? 1;
    this.tip.replaceChildren(h('h4', '', s.name, keyCap(key)), h('p', '', s.line), ...(level > 1 ? [h('div', 'facts cool', h('span', '', `${WHO_WORDS.opens} ${level}`))] : []));
    const r = b.getBoundingClientRect(), t = this.tip; t.classList.add('on');
    t.style.transform = `translate(${Math.round(Math.max(8, Math.min(screen.w - t.offsetWidth - 8, (r.left + r.right - t.offsetWidth) / 2)))}px,${Math.round(Math.max(8, r.top - t.offsetHeight - 10))}px)`;
  }
  private hideTip() { this.tip.classList.remove('on'); }

  private choose() {
    if (!this.open || this.busy) return;
    const g = this.g!;
    if (this.at === g.ps.cls && !this.atDoor) { this.leave(); return; }
    uiSound(UiSound.Title);
    if (shell.becomes && !shell.becomes(this.at)) { uiSound(UiSound.Error); this.say(NOT_KEPT[g.home.saveFailed] || WHO_WORDS.cannot, true); return; }
    // Changed on the spot, she is there now. Otherwise the page is on its way out, and stays up until it is gone.
    if (g.ps.cls === this.at) { this.close(); return; }
    this.busy = true; this.el.classList.add('leaving');
  }
  private leave() { if (!this.open || this.atDoor || this.busy) return; uiSound(UiSound.Close); this.close(); }
  close() {
    if (!this.open) return;
    const { g, answer } = this; this.open = false; this.answer = null; this.hideTip(); this.how.run(false); this.on.set(false); this.el.inert = true; pointerOver(PART, false); (document.activeElement as HTMLElement | null)?.blur();
    if (answer) answer(); else g?.commands.leave();
  }
  key(e: KeyboardEvent) {
    if (!this.open) return false;
    const by = e.code === 'ArrowRight' || e.code === 'KeyD' ? 1 : e.code === 'ArrowLeft' || e.code === 'KeyA' ? -1 : 0;
    if (by) { this.pick(STANDS[(STANDS.indexOf(this.at) + by + CLASS_COUNT) % CLASS_COUNT]!); e.preventDefault(); }
    else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') { e.preventDefault(); if (!e.repeat) { const at = document.activeElement; if (at === this.back) this.leave(); else if (at === this.coat) this.turn(); else this.choose(); } }
    else if (e.code === 'Escape') { e.preventDefault(); if (!e.repeat) this.leave(); }
    // Tab goes round inside the page, never behind it.
    else if (e.code === 'Tab') { e.preventDefault(); const all = [this.go, this.back, this.coat].filter((b) => !b.hidden && !b.disabled); all[(all.indexOf(document.activeElement as HTMLButtonElement) + 1) % all.length]!.focus(); }
    return true;
  }
}

/** The painted picture where there is one, over the drawn figure, which stays when there is none. `look` changes to the one in the second coat, and neither is fetched before. */
export function portrait(c: number): { box: HTMLElement; look: (second: boolean) => void } {
  const box = h('span', 'portrait', svg(figureFor(c, 'w'), 'drawn')), pictures: (HTMLImageElement | null)[] = [null, null];
  const look = (second: boolean) => {
    const k = second ? 1 : 0, img = pictures[k] ??= picture(k);
    pictures.forEach((p) => { if (p) p.hidden = p !== img; });
  };
  const picture = (k: number) => {
    const img = h('img');
    img.alt = ''; img.decoding = 'async'; img.addEventListener('load', () => { if (img.naturalWidth > 1) { box.append(img); box.classList.add('painted'); } }); img.addEventListener('error', () => img.remove());
    img.src = `${import.meta.env.BASE_URL}assets/icons/who_${CLASS_KEYS[c]}${k ? '_2' : ''}.webp`;
    return img;
  };
  return { box, look };
}
