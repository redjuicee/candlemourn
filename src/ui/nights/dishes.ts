/**
 * The dishes round a lamp: over them, side by side, one label for each, with a thread down to the dish it speaks of. They never cover
 * each other, whatever way the dishes lie. While somebody is being fought the words step back and only the pictures stay.
 */
import { cap, handText } from '../caps.ts';
import { Transform } from '../../game/components.ts';
import { KINDNESS, KINDNESS_IDS, KINDNESS_MOST, kindFor } from '../../game/data/nights.ts';
import type { Game } from '../../game/game.ts';
import { UiSound } from '../../game/ids.ts';
import { CLASSES } from '../../game/text.ts';
import { KINDNESSES, NIGHTS_UI } from '../../game/words/nights.ts';
import { Flag, h, Mover, Scale, screen, svg, TURN, Txt } from '../dom.ts';
import { pointerOver, uiSound } from '../shell.ts';
import type { Projector } from '../world.ts';
import { corner } from './corner.ts';
import { placeKind } from './pictures.ts';

/** Its bit among the parts of the interface that take the pointer. */
const PART = 16;
const MOST = 6;
/** A label's width and the room it takes above its foot, in design pixels (nights.css says the same). */
const WIDE = 288, GAP = 8, TALL = 128, THREAD = 400;
/** The ring round the picture, filling: made once. */
const FILL = Array.from({ length: 61 }, (_, i) => String(100 - (i / 60) * 100));
const RING = '<svg class="fill" viewBox="0 0 36 36"><circle class="bed" cx="18" cy="18" r="15.9155"/><circle class="go" cx="18" cy="18" r="15.9155" stroke-dasharray="100" stroke-dashoffset="100" transform="rotate(-90 18 18)"/></svg>';

class Card {
  readonly el: HTMLElement; readonly spot: Mover; readonly on: Flag; readonly lit: Flag; readonly cap: Flag; private readonly under: Flag;
  private readonly picture = h('i', 'kpic'); private readonly name: Txt; private readonly line: Txt; private readonly whose: Txt; private readonly pips: HTMLElement[] = [];
  private readonly go: SVGCircleElement; private readonly threadAt: Mover; private readonly turn: HTMLElement; private readonly long: Scale;
  kind = -1; offer = -1; private cls = ''; private filled = -1; private deg = -1;
  constructor(root: HTMLElement, hover: (c: Card | null) => void, take: (c: Card) => void) {
    const name = h('b'), line = h('p'), whose = h('em'), ring = svg(RING), long = h('i'), pips = h('span', 'howmany');
    for (let i = 0; i < 3; i++) { const p = h('i'); pips.append(p); this.pips.push(p); }
    this.go = ring.querySelector('.go')!;
    const face = h('button', 'face', h('span', 'medal', ring, this.picture), h('span', 'said', h('span', 'top', whose, pips), name, line), cap('take')); face.type = 'button'; face.tabIndex = -1;
    this.turn = h('i', 'turn', long); const thread = h('i', 'thread', this.turn);
    this.el = h('div', 'dish', face); root.append(thread, this.el);
    this.spot = new Mover(this.el); this.threadAt = new Mover(thread); this.long = new Scale(long, 'y');
    this.on = new Flag(this.el, 'on'); this.under = new Flag(this.el, 'below'); this.lit = new Flag(this.el, 'lit'); this.cap = new Flag(this.el, 'cap'); this.name = new Txt(name); this.line = new Txt(line); this.whose = new Txt(whose);
    face.addEventListener('pointerenter', () => { pointerOver(PART, true); hover(this); }); face.addEventListener('pointerleave', () => { pointerOver(PART, false); hover(null); });
    face.addEventListener('mousedown', (e) => { e.preventDefault(); if (e.button === 0) take(this); });
  }
  /** Rare: when dishes are set out. */
  fill(kind: number, offer: number, had: number) {
    this.kind = kind; this.offer = offer;
    const t = KINDNESSES[KINDNESS_IDS[kind]!], own = kindFor(kind), most = KINDNESS_MOST[kind]!, cls = own >= 0 ? OWN[own]! : '';
    this.name.set(t.name); this.line.set(handText(t.line)); this.whose.set(own >= 0 ? CLASSES[own]!.name : ''); placeKind(this.picture, kind);
    // What she has of it already, and what this one makes it.
    for (let i = 0; i < 3; i++) { const p = this.pips[i]!; p.hidden = most < 2 || i >= most; p.className = i < had ? 'on' : i === had ? 'next' : ''; }
    if (cls !== this.cls) { if (this.cls) this.el.classList.remove(this.cls); if (cls) this.el.classList.add(cls); this.cls = cls; }
    this.el.classList.remove('took', 'snuffed'); this.ring(0);
  }
  ring(p: number) { const i = Math.max(0, Math.min(60, Math.round(p * 60))); if (i !== this.filled) { this.filled = i; this.go.style.strokeDashoffset = FILL[i]!; } }
  /** Puts the label with the middle of its foot at x, y, and the thread from there to the dish at dx, dy. */
  place(x: number, y: number, dx: number, dy: number, below: boolean) {
    this.spot.to(x, y); this.under.set(below);
    const half = (WIDE / 2 - 18) * screen.unit, fx = Math.max(x - half, Math.min(x + half, dx)), X = dx - fx, Y = dy - y;
    this.threadAt.to(fx, y); this.long.set(Math.sqrt(X * X + Y * Y) / (THREAD * screen.unit));
    const deg = (Math.round((Math.atan2(-X, Y) * 180) / Math.PI) + 360) % 360; if (deg !== this.deg) { this.deg = deg; this.turn.style.transform = TURN[deg]!; }
  }
}
const OWN = ['own c0', 'own c1', 'own c2', 'own c3', 'own c4', 'own c5'].map((c) => c.split(' ')[1]!);

export class Dishes {
  private readonly box = h('div', 'dishes'); private readonly cards: Card[] = []; private readonly shown: Flag; /** What is said meanwhile is said higher up. */ private readonly table: Flag; private readonly fight: Flag; private readonly ask: Txt; private readonly askOn: Flag; private readonly askAt: Mover;
  /** From where to where the labels stand, in pixels from the top, their heading with them; -1 while there are none. What is said nearby is said above them (nights/company.ts). */ head = -1; foot = -1;
  private version = -1; private n = 0; private over: Card | null = null; private going = 0; private asked = 0; private g: Game | null = null;
  /** Middle of the dishes that stand there now, or stood there a moment ago. */
  private readonly mid = new Float32Array(2); private readonly spots = new Float32Array(MOST * 2);
  constructor(root: HTMLElement) {
    const ask = h('p', 'ask'); this.box.append(ask); this.ask = new Txt(ask); this.askOn = new Flag(ask, 'on'); this.askAt = new Mover(ask);
    const take = (c: Card) => { const g = this.g; if (!g || c.offer < 0 || this.going > 0 || c.offer >= g.run.offers.length) return; uiSound(UiSound.Click); g.commands.takeKindness(c.offer); };
    for (let i = 0; i < MOST; i++) this.cards.push(new Card(this.box, (c) => { this.over = c; }, take));
    root.append(this.box); this.shown = new Flag(this.box, 'on'); this.table = new Flag(root, 'tabled'); this.fight = new Flag(this.box, 'fight');
  }
  /** She took this one: its label goes up, the others go out. */
  took(kind: number) { for (let i = 0; i < this.n; i++) if (this.cards[i]!.kind === kind) this.cards[i]!.el.classList.add('took'); }

  /** Dishes were set out, or one was taken. */
  private lay(g: Game) {
    const { offers, gifts } = g.run; this.version = g.run.version;
    if (offers.length === 0) { if (this.n > 0 && this.going <= 0) { this.going = 0.75; for (let i = 0; i < this.n; i++) { const c = this.cards[i]!; c.offer = -1; c.ring(0); if (!c.el.classList.contains('took')) c.el.classList.add('snuffed'); } this.letGo(); } return; }
    this.going = 0; this.n = Math.min(MOST, offers.length);
    let x = 0, z = 0; for (let i = 0; i < this.n; i++) { x += offers[i]!.x; z += offers[i]!.z; } this.mid[0] = x / this.n; this.mid[1] = z / this.n;
    // From left to right as they stand in the picture: x minus z grows to the right, because the camera never turns.
    for (let i = 0, last = -1e9, lastAt = -1; i < this.n; i++) {
      let best = -1, least = 1e9;
      for (let j = 0; j < this.n; j++) { const at = offers[j]!.x - offers[j]!.z; if ((at > last || (at === last && j > lastAt)) && at < least) { least = at; best = j; } }
      last = least; lastAt = best; const o = offers[best]!, c = this.cards[i]!; this.spots[i * 2] = o.x; this.spots[i * 2 + 1] = o.z; c.fill(o.kind, best, gifts[o.kind]!); c.on.set(true);
    }
    for (let i = this.n; i < MOST; i++) { this.cards[i]!.on.set(false); this.cards[i]!.offer = -1; }
    if (this.asked === 0 || g.run.takes > 1) this.asked = 1;
    this.ask.set(g.run.takes >= g.run.offers.length && g.run.takes > 1 ? NIGHTS_UI.offeredAll : g.run.takes > 1 ? NIGHTS_UI.offeredTwo : NIGHTS_UI.offered);
  }
  /** F: the one that is meant, or else the nearest she could reach in a few steps. True when there was one. */
  take(g: Game): boolean {
    if (!this.shown.value || this.going > 0 || this.fight.value) return false;
    const x = Transform.x[g.player]!, z = Transform.z[g.player]!; let best = this.meant, near = 4.5;
    if (!best) for (let i = 0; i < this.n; i++) { const d = Math.hypot(x - this.spots[i * 2]!, z - this.spots[i * 2 + 1]!); if (d < near) { near = d; best = this.cards[i]!; } }
    if (!best || best.offer < 0 || best.offer >= g.run.offers.length) return false;
    uiSound(UiSound.Click); g.commands.takeKindness(best.offer); return true;
  }
  private meant: Card | null = null;
  private letGo() { if (this.over) { this.over = null; pointerOver(PART, false); } }

  /** busy: somebody is being hit just now. */
  frame(g: Game, p: Projector, dt: number, busy: boolean, hidden: boolean, title: boolean) {
    this.g = g; this.head = -1;
    if (g.run.version !== this.version) this.lay(g);
    if (this.going > 0 && (this.going -= dt) <= 0) { this.n = 0; for (let i = 0; i < MOST; i++) this.cards[i]!.on.set(false); }
    // Most of a night there are none about.
    if (this.n === 0) { this.shown.set(false); this.table.set(false); this.letGo(); return; }
    const x = Transform.x[g.player] ?? 0, z = Transform.z[g.player] ?? 0, mx = x - this.mid[0]!, mz = z - this.mid[1]!, seen = KINDNESS.dishes.seen + (this.shown.value ? 0.6 : 0);
    const show = this.n > 0 && !hidden && !g.home.inside && !g.ps.dead && mx * mx + mz * mz < seen * seen;
    this.shown.set(show); this.table.set(show); if (!show) { this.letGo(); return; }
    const u = screen.unit, n = this.n, offers = g.run.offers;
    // Which one is meant: what the pointer is on, then what she stands by.
    let lit = this.over, near = 1.05;
    if (!lit) for (let i = 0; i < n; i++) { const dx = g.input.aimX - this.spots[i * 2]!, dz = g.input.aimZ - this.spots[i * 2 + 1]!, d = Math.sqrt(dx * dx + dz * dz); if (d < near) { near = d; lit = this.cards[i]!; } }
    if (!lit) { near = KINDNESS.dishes.take + 0.35; for (let i = 0; i < n; i++) { const dx = x - this.spots[i * 2]!, dz = z - this.spots[i * 2 + 1]!, d = Math.sqrt(dx * dx + dz * dz); if (d < near) { near = d; lit = this.cards[i]!; } } }
    this.fight.set(busy); this.meant = lit;
    // F takes the lit one, or else the nearest: the cap stands on that one.
    let capped = lit; if (!capped) { near = 4.5; for (let i = 0; i < n; i++) { const dx = x - this.spots[i * 2]!, dz = z - this.spots[i * 2 + 1]!, d = Math.sqrt(dx * dx + dz * dz); if (d < near) { near = d; capped = this.cards[i]!; } } }
    // The row stands over the highest dish, or under the lowest where there is no room above.
    let top = 1e9, low = -1e9, mid = 0;
    for (let i = 0; i < n; i++) { p.at(this.spots[i * 2]!, 0.45, this.spots[i * 2 + 1]!); mid += p.x / n; if (p.y < top) top = p.y; if (p.y > low) low = p.y; }
    const each = (WIDE + GAP) * u, half = (each * n) / 2, tall = TALL * u, below = top - 34 * u < tall + 44 * u, floor = screen.h - screen.hud - 26 * u;
    // Above, the labels stand on their feet; below, they hang from their heads.
    let foot = below ? Math.min(floor - tall, low + 30 * u) : Math.min(floor, top - 34 * u), right = screen.w - 6 * u;
    // Clear of the map and what stands under it: beside that, or where there is no room for all of them, below it.
    const edge = corner.left, under = corner.foot;
    if ((below ? foot : foot - tall) < under && mid + half > edge) { if (half * 2 <= edge) right = edge; else foot = below ? Math.max(foot, Math.min(floor - tall, under)) : Math.max(foot, Math.min(floor, under + tall)); }
    // And of what is being said just now, at the top.
    if (title) foot = Math.max(foot, Math.min(floor - (below ? tall : 0), screen.h * 0.24 + (below ? 0 : tall)));
    const cx = half * 2 > right ? right / 2 : Math.max(half + 2 * u, Math.min(right - half, mid));
    for (let i = 0; i < n; i++) {
      const c = this.cards[i]!, X = cx - half + each * (i + 0.5); p.at(this.spots[i * 2]!, 0.3, this.spots[i * 2 + 1]!);
      if (below) c.place(X, foot, p.x, p.y, true); else c.place(X, foot, p.x, p.y - 6 * u, false);
      c.lit.set(c === lit); c.cap.set(c === capped && c.offer >= 0 && !busy); c.ring(c.offer >= 0 && c.offer < offers.length ? offers[c.offer]!.held : 0);
    }
    if (this.asked > 0 && this.asked < 9 && !busy) this.asked += dt;
    this.askOn.set(this.asked > 0 && this.asked < 9 && !busy && this.going <= 0); this.askAt.to(cx, below ? foot + tall + 6 * u : foot - tall - 34 * u);
    this.head = below ? foot - 4 * u : foot - tall - (this.askOn.value ? 40 : 4) * u; this.foot = below ? foot + tall + 40 * u : foot;
  }
  clear() { this.version = -1; this.n = 0; this.going = 0; this.letGo(); for (let i = 0; i < MOST; i++) this.cards[i]!.on.set(false); this.shown.set(false); this.table.set(false); }
}
