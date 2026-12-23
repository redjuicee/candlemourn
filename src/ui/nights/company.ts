/**
 * Whoever comes along (docs/COMPANY.md): the page at the long table, where one of the other five says yes; the small face over the left end
 * of the beam; and what they say, over their heads. Reads game/along.ts and `run.with`. The page only asks: `g.commands.askAlong` does it.
 */
import './company.css';
import { along, alongAt, offersCompany } from '../../game/along.ts';
import { Health, Transform } from '../../game/components.ts';
import { COMPANY, CompanyNews, Say } from '../../game/data/company.ts';
import type { Game } from '../../game/game.ts';
import { ClassId, CLASS_COUNT, CLASS_KEYS, UiSound } from '../../game/ids.ts';
import { nightsWith } from '../../game/systems/company.ts';
import { wearsSecond } from '../../game/coats.ts';
import { CLASSES } from '../../game/text.ts';
import { COMPANY_TEXT, COMPANY_UI as W } from '../../game/words/company.ts';
import { Flag, h, Mover, Scale, screen, svg, Txt } from '../dom.ts';
import { button, price } from '../look/look.ts';
import { CROSS } from '../pages/drawings.ts';
import { pointerOver, shell, uiSound } from '../shell.ts';
import { gothic, portrait } from '../who.ts';
import type { Notices } from '../words.ts';
import type { Projector } from '../world.ts';

const PART = 1 << 14;
/** As at the coats, without whoever is out. */
const STANDS: readonly number[] = [ClassId.Ringer, ClassId.Sexton, ClassId.Mourner, ClassId.Teller, ClassId.Bidder, ClassId.Eater];
const nights = (n: number) => (W.nights[Math.min(2, n)]!).replace('#', String(n)); // alloc-ok: a page that has just been opened, and everything waits for it

export class TablePage {
  private readonly el: HTMLElement; private readonly on: Flag; private readonly under = h('p', 'note');
  private readonly ones: { el: HTMLButtonElement; look: (second: boolean) => void; nth: HTMLElement }[] = [];
  private readonly name = h('h3', 'name'); private readonly trade = h('em', 'trade'); private readonly says = h('p', 'asks'); private readonly does = h('p', 'sallow'); private readonly fee = h('p', 'fee');
  private readonly go: HTMLButtonElement; private readonly back: HTMLButtonElement;
  private g: Game | null = null; private at = -1; private busy = false;
  open = false;
  constructor(root: HTMLElement) {
    const row = h('div', 'five'); row.setAttribute('role', 'radiogroup'); row.setAttribute('aria-label', W.under);
    for (let c = 0; c < CLASS_COUNT; c++) {
      const pic = portrait(c), nth = h('span', 'nth'), el = h('button', `one ${CLASS_KEYS[c]}`, h('span', 'niche5', h('i', 'arch'), pic.box), h('b', '', CLASSES[c]!.name), nth);
      el.type = 'button'; el.setAttribute('role', 'radio'); el.addEventListener('click', () => this.pick(c)); el.addEventListener('dblclick', () => void this.choose());
      this.ones.push({ el, look: pic.look, nth });
    }
    row.append(...STANDS.map((c) => this.ones[c]!.el));
    this.go = button('', () => void this.choose(), { main: true }); this.back = button(W.leave, () => this.leave());
    const shut = h('button', 'shut', svg(CROSS)); shut.type = 'button'; shut.setAttribute('aria-label', W.shut); shut.addEventListener('click', () => this.leave());
    this.el = h('div', 'goes attable', svg(gothic('gothic5')), h('section', 'lk-page wax', h('h2', 'lk-title', W.title), shut, row,
      h('div', 'said', h('div', 'words', h('div', 'called', this.name, this.trade), this.says, this.does), h('div', 'answer', this.fee, h('div', 'press', this.go, this.back), this.under))));
    this.el.setAttribute('role', 'dialog'); this.el.setAttribute('aria-label', W.title); this.el.inert = true;
    root.append(this.el); this.on = new Flag(this.el, 'on');
  }
  show(g: Game) {
    this.g = g; this.busy = false; this.open = true; this.el.classList.remove('leaving');
    this.ones.forEach(({ el, look, nth }, c) => { el.hidden = c === g.ps.cls; if (c !== g.ps.cls) look(wearsSecond(g, c)); nth.textContent = c === g.run.with ? W.already : nights(nightsWith(g, c)); el.classList.toggle('now', c === g.run.with); }); // alloc-ok: a page that has just been opened, and everything waits for it
    this.on.set(true); this.el.inert = false; this.pick(g.run.with >= 0 ? g.run.with : this.at >= 0 && this.at !== g.ps.cls ? this.at : STANDS.find((c) => c !== g.ps.cls)!, true); // alloc-ok: a page that has just been opened, and everything waits for it
    pointerOver(PART, true); uiSound(UiSound.Open);
  }
  private pick(c: number, quiet = false) {
    if (this.busy) return;
    if (c !== this.at && !quiet) uiSound(UiSound.Hover);
    this.at = c;
    const g = this.g!, t = COMPANY_TEXT[c]!, w = CLASSES[c]!, n = COMPANY.fee[c]!, asked = g.run.with >= 0, enough = g.ps.pennies >= n;
    this.ones.forEach(({ el }, i) => { el.setAttribute('aria-checked', String(i === c)); el.classList.toggle('at', i === c); el.tabIndex = i === c ? 0 : -1; }); // alloc-ok: a page that has just been opened, and everything waits for it
    this.name.textContent = w.name; this.trade.textContent = w.under; this.says.textContent = t.ask; this.does.textContent = t.does;
    this.fee.replaceChildren(price(n, enough), h('span', '', t.fee)); this.fee.hidden = asked;
    this.go.hidden = asked; this.go.disabled = !enough; this.go.firstElementChild!.textContent = enough ? W.ask : W.poor;
    this.back.firstElementChild!.textContent = asked ? W.shut : W.leave;
    this.say(asked ? W.along.replace('~', CLASSES[g.run.with]!.name) + '.' : g.run.depth > 0 ? W.sitting : W.first); // alloc-ok: a page that has just been opened, and everything waits for it
    if (this.open) (asked || !enough ? this.back : this.go).focus({ preventScroll: true }); // alloc-ok: a page that has just been opened, and everything waits for it
  }
  private say(text: string, bad = false) { this.under.textContent = text; this.under.classList.toggle('bad', bad); }
  /** Their body is sent for first, and drawn once behind the page. Only then is anything paid. */
  private async choose() {
    const g = this.g!, c = this.at;
    if (!this.open || this.busy || g.run.with >= 0 || g.ps.pennies < COMPANY.fee[c]!) return;
    this.busy = true; uiSound(UiSound.Coins); this.el.classList.add('leaving'); this.say(W.going);
    try { await shell.fetches?.(c); } catch { this.busy = false; this.el.classList.remove('leaving'); uiSound(UiSound.Error); this.say(W.cannot, true); return; }
    this.busy = false; g.commands.askAlong(c); this.close();
  }
  private leave() { if (!this.open || this.busy) return; uiSound(UiSound.Close); this.close(); }
  close() {
    if (!this.open) return;
    this.open = false; this.on.set(false); this.el.inert = true; pointerOver(PART, false); (document.activeElement as HTMLElement | null)?.blur(); this.g?.commands.leave();
  }
  key(e: KeyboardEvent): boolean {
    if (!this.open) return false;
    const by = e.code === 'ArrowRight' || e.code === 'KeyD' ? 1 : e.code === 'ArrowLeft' || e.code === 'KeyA' ? -1 : 0;
    if (by) { e.preventDefault(); let i = STANDS.indexOf(this.at); do i = (i + by + CLASS_COUNT) % CLASS_COUNT; while (STANDS[i] === this.g!.ps.cls); this.pick(STANDS[i]!); }
    else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') { e.preventDefault(); if (!e.repeat) { if (document.activeElement === this.back) this.leave(); else void this.choose(); } }
    else if (e.code === 'Escape') { e.preventDefault(); if (!e.repeat) this.leave(); }
    else if (e.code === 'Tab') { e.preventDefault(); (document.activeElement === this.go || this.go.hidden || this.go.disabled ? this.back : this.go).focus(); }
    return true;
  }
}

/** A small face with a bar under it, over the left end of the beam. */
export class CompanyFace {
  readonly el: HTMLElement; private readonly on: Flag; private readonly down: Flag; private readonly low: Flag; private readonly bar: Scale; private readonly up: Scale; private readonly face = h('i', 'face'); private cls = -1; private second = false;
  constructor() {
    const bar = h('i', 'wax'), up = h('i', 'up'); this.el = h('div', 'along', h('span', 'round', this.face), h('span', 'bar', bar, up));
    this.on = new Flag(this.el, 'on'); this.down = new Flag(this.el, 'down'); this.low = new Flag(this.el, 'low'); this.bar = new Scale(bar, 'x'); this.up = new Scale(up, 'x');
  }
  frame(g: Game) {
    const c = g.run.with, e = c < 0 ? -1 : alongAt(g.world), show = e >= 0 && along.cls === c; this.on.set(show); if (!show) return;
    const second = wearsSecond(g, c);
    if (c !== this.cls || second !== this.second) { this.cls = c; this.second = second; this.face.style.backgroundImage = `url(${import.meta.env.BASE_URL}assets/icons/who_${CLASS_KEYS[c]}${second ? '_2' : ''}.webp)`; this.el.title = CLASSES[c]!.name; this.el.dataset['who'] = CLASS_KEYS[c]!; } // alloc-ok: when somebody else comes along
    const p = Math.max(0, Health.hp[e]! / Math.max(1, Health.max[e]!)); this.bar.set(along.down ? 0 : p); this.up.set(along.down ? along.up : 0); this.down.set(along.down); this.low.set(!along.down && p < 0.35);
  }
}

/** Over the long table, and over their heads: a sentence, or that they would like a hand up. */
export class CompanySign {
  private readonly on: Flag; private readonly key: Flag; private readonly spot: Mover; private readonly name: Txt; private readonly line: Txt;
  private readonly tOn: Flag; private readonly tLit: Flag; private readonly tSpot: Mover;
  constructor(root: HTMLElement) {
    const n = h('b'), w = h('span'), el = h('div', 'sign his theirs', h('div', '', n, h('kbd', 'lk-key', 'F'), w)), t = h('div', 'sign', h('div', '', h('b', '', W.sign), h('span', '', W.signUnder))); root.append(el, t);
    this.on = new Flag(el, 'on'); this.key = new Flag(el, 'key'); this.spot = new Mover(el); this.name = new Txt(n); this.line = new Txt(w); this.tOn = new Flag(t, 'on'); this.tLit = new Flag(t, 'lit'); this.tSpot = new Mover(t);
  }
  frame(g: Game, p: Projector, covered: boolean, quiet: boolean, over: boolean, head: number, foot: number) {
    this.table(g, p, covered || quiet, over);
    const e = g.run.with < 0 || covered || g.home.passing > 0 ? -1 : alongAt(g.world);
    if (e < 0) { this.on.set(false); return; }
    const speaks = g.time < along.till, near = along.down && this.near(g, e);
    this.on.set(speaks || along.down); if (!speaks && !along.down) return;
    this.key.set(near); this.name.set(CLASSES[along.cls]!.name);
    this.line.set(speaks ? COMPANY_TEXT[along.cls]!.says[along.says]![along.line]! : near ? W.help : W.down);
    p.at(Transform.x[e]!, along.down ? 1.55 : 2.1, Transform.z[e]!); const u = screen.unit;
    // Not across the labels over the dishes: above them, where there is room.
    this.spot.to(p.x, head > 110 * u && p.y > head && p.y - 84 * u < foot ? head : p.y);
  }
  private near(g: Game, e: number) { return (Transform.x[e]! - Transform.x[g.player]!) ** 2 + (Transform.z[e]! - Transform.z[g.player]!) ** 2 < COMPANY.reach * COMPANY.reach; }
  private table(g: Game, p: Projector, quiet: boolean, over: boolean) {
    const h = g.dungeon.home, inside = g.home.inside && !!h && !quiet && !g.home.asking && offersCompany(g), T = COMPANY.table;
    if (!inside) { this.tOn.set(false); return; }
    const x = h.door.x - 11 + T.x, z = h.door.z + T.z, dx = x - Transform.x[g.player]!, dz = z - Transform.z[g.player]!;
    const show = over || dx * dx + dz * dz < 6.5; this.tOn.set(show); if (!show) return;
    this.tLit.set(over); p.at(x, 1.35, z); this.tSpot.to(p.x, p.y);
  }
  /** F: up with them, when she stands there. */
  help(g: Game): boolean { const e = alongAt(g.world); if (e < 0 || !along.down || !this.near(g, e)) return false; g.commands.helpUp(); return true; }
  clear() { this.on.set(false); this.tOn.set(false); }
}
/** What is said in the middle of the picture: only that somebody has got up from the table. */
export function companyTold(g: Game, n: Notices, i: number) { const ev = g.events; if (ev.c[i] === CompanyNews.Agreed) n.say(W.along.replace('~', CLASSES[ev.b[i]!]!.name), '', 'aside'); } // alloc-ok: once in a night
/** Over the dark, once the candle is out: the last thing that is said tonight by whoever came along. Twice in a sitting, and not again. */
export function saidAfter(g: Game): string[] { const c = g.run.with; return c < 0 || c === g.ps.cls || g.run.depth > 1 ? [] : [W.wayHome.replace('~', CLASSES[c]!.name).replace('#', COMPANY_TEXT[c]!.says[Say.Home]![nightsWith(g, c) % 2]!)]; } // alloc-ok: once, over the dark
