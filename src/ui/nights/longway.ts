/**
 * The Long Way Home as one sees it (docs/LONGWAY.md; how it stands: game/jobs/road.ts): what the arms of a post say, over the gates they point to; whoever
 * walks behind her, down the left edge, each with their light; the road so far, under the small map; what they say; the bench and Tobit's cart; and who got
 * home, for the last page. Nothing of it is there on any other night.
 */
import { cap } from '../caps.ts';
import './longway.css';
import { Ev } from '../../core/events.ts';
import type { View } from '../../engine/view.ts';
import { Transform } from '../../game/components.ts';
import { BEHIND, KIN_OF, Room, Scene } from '../../game/data/longway.ts';
import type { Game } from '../../game/game.ts';
import { UiSound } from '../../game/ids.ts';
import { atBench, buy, canBuy, chooseArm, priceOf, RoadNews as News } from '../../game/jobs/longway.ts';
import { road, Stage } from '../../game/jobs/road.ts';
import { ARMS, LASTS, LONGWAY_UI as W, NARROWS, SCENES, WALKERS, WARES_TEXT, WORKS, type ArmId } from '../../game/words/longway.ts';
import { Flag, h, Mover, num, ready, replay, screen, svg, Txt } from '../dom.ts';
import { price } from '../look/look.ts';
import { paper } from '../paper.ts';
import { pointerOver, uiSound } from '../shell.ts';
import type { Notices } from '../words.ts';
import { Projector } from '../world.ts';
import { ARM_MARKS, BENDS, HOUSE_AT, kinClass, LIGHT_OF, LIT, ROAD_LINE, SMOKE, walkerFace, WARE_MARKS } from './longmarks.ts';
import { LongSay, Occasion } from './longsay.ts';
import type { Slip } from './pictures.ts';

const PART = 1024, ARM_IDS = Object.keys(ARMS) as ArmId[];
/** Metres over a gate and over somebody's hat; seconds a line stands, and the breath before the next. */
const OVER_GATE = 3.1, OVER_HEAD = 2.25, STANDS = 4.4, BREATH = 0.7, WAITING = 6;

/** One arm of the post. */
class Arm {
  readonly el: HTMLButtonElement; readonly spot: Mover; readonly on: Flag; readonly lit: Flag; x = 0; y = 0;
  private readonly mark = h('i', 'rmark'); private readonly word = h('b'); private readonly line = h('span', 'line'); private kind = -1;
  constructor(root: HTMLElement, i: number, take: (i: number) => void, over: (on: boolean) => void) {
    const sheet = h('span', 'plank', this.mark, h('span', 'say', this.word, this.line), cap(`arm${i + 1}`));
    this.el = h('button', 'roadarm', sheet); this.el.type = 'button'; this.el.tabIndex = -1; root.append(this.el);
    this.spot = new Mover(this.el); this.on = new Flag(this.el, 'on'); this.lit = new Flag(this.el, 'lit');
    this.el.addEventListener('pointerenter', () => over(true)); this.el.addEventListener('pointerleave', () => over(false));
    this.el.addEventListener('mousedown', (e) => { e.preventDefault(); if (e.button === 0) take(i); });
  }
  says(kind: number) {
    if (kind === this.kind) return; this.kind = kind; const t = ARMS[ARM_IDS[kind]!]; this.word.textContent = t.word; this.line.textContent = t.line; this.mark.replaceChildren(svg(ARM_MARKS[kind]!)); this.el.setAttribute('aria-label', `${t.word}. ${t.line}`); this.el.dataset['kind'] = ARM_IDS[kind]!; // alloc-ok: when a post is reached
  }
}

/** The bench and the cart: up to six things to press, low in the picture. */
class Stop {
  readonly el: HTMLElement; private readonly on: Flag; private readonly title = h('b'); private readonly under = h('p'); private readonly row = h('div', 'things'); private readonly purse = h('p', 'purse2'); private takes: (() => void)[] = []; open = false;
  constructor(root: HTMLElement) {
    const sheet = h('span', 'sheet'); paper(sheet); this.el = h('div', 'roadstop', sheet, h('header', '', this.title, this.under), this.row, this.purse); this.el.setAttribute('role', 'dialog'); this.el.inert = true; root.append(this.el); this.on = new Flag(this.el, 'on');
    this.el.addEventListener('mousedown', (e) => e.preventDefault());
  }
  show(open: boolean) { if (open === this.open) return; this.open = open; this.on.set(open); this.el.inert = !open; pointerOver(PART * 2, open); if (open) uiSound(UiSound.Open); }
  /** One thing: a drawing, a name, a line, whether it can be had. */
  private thing(i: number, art: SVGSVGElement, name: string, line: string, can: boolean, take: () => void, more: HTMLElement[] = [], cls = '') {
    const b = h('button', `thing ${cls}`, cap(`pick${i + 1}`), h('i', 'pic', art), h('b', '', name), h('span', 'line', line), ...more); b.type = 'button'; b.tabIndex = -1; b.disabled = !can;
    b.addEventListener('mousedown', (e) => { if (e.button === 0 && can) take(); }); this.takes[i] = can ? take : () => uiSound(UiSound.Error); return b;
  }
  bench(leave: () => void) {
    this.takes = []; this.title.textContent = W.bench; this.under.textContent = W.benchLine; this.purse.textContent = ''; const w = road.walkers, all = [this.thing(0, svg(ARM_MARKS[Room.Bench]!), W.rest, W.restLine, true, () => { uiSound(UiSound.Click); atBench(-1); })];
    for (let i = 0; i < BEHIND; i++) { const who = w.who[i]!; if (who >= 0 && !w.lit[i]) all.push(this.thing(all.length, svg(walkerFace(who)), W.mend, WALKERS[who]!.name, true, () => { uiSound(UiSound.Click); atBench(i); }, [], 'face')); }
    all.push(this.thing(all.length, svg(ARM_MARKS[Room.Last]!), W.on, all.length === 1 ? W.noneOut : '', true, leave, [], 'on2')); this.row.replaceChildren(...all); this.el.setAttribute('aria-label', W.bench);
  }
  cart(g: Game, leave: () => void) {
    this.takes = []; let poor = false; const all: HTMLElement[] = [];
    for (let i = 0; i < 3; i++) { const k = road.wares[i]!; if (k < 0) continue; const t = WARES_TEXT[k]!, cost = priceOf(k), sold = road.sold[i] === 1, enough = road.purse >= cost; if (!sold && !enough) poor = true;
      all.push(this.thing(all.length, svg(WARE_MARKS[k]!), t.name, sold ? W.cartSold : t.line, canBuy(g, i), () => buy(i), sold ? [] : [h('span', 'pays', price(cost, enough))], sold ? 'sold' : '')); }
    all.push(this.thing(all.length, svg(ARM_MARKS[Room.Last]!), W.on, '', true, leave, [], 'on2')); this.row.replaceChildren(...all);
    this.title.textContent = W.cart; this.under.textContent = poor ? W.cartPoor : W.cartLine; this.purse.textContent = W.purse.replace('#', num(road.purse)); this.el.setAttribute('aria-label', W.cart);
  }
  key(n: number) { const f = this.takes[n]; if (!this.open || !f) return false; f(); return true; }
}

export class LongRoad {
  /** Under the small map: the road so far, and what has been found on it. */ readonly drawn: HTMLElement; private readonly found = h('p', 'found2 lk-price'); private readonly purse: Txt; private readonly jingle: Animation;
  private readonly root: HTMLElement; private readonly slip: Slip; private readonly p = new Projector(); private readonly say = new LongSay(); private g: Game | null = null;
  private readonly arms: Arm[] = []; private readonly stop: Stop; private left = false; private readonly deaf: Flag; private over = -1;
  private readonly column: HTMLElement; private readonly shown: Flag; private readonly faces: { el: HTMLElement; face: HTMLElement; on: Flag; out: Flag; home: Flag; wanted: Flag; who: number; pop: Animation }[] = [];
  private readonly waits: HTMLElement; private readonly waitOn: Flag; private readonly waitSpot: Mover; private readonly waitName: Txt; private readonly waitLine: Txt;
  private readonly bubble: HTMLElement; private readonly saysOn: Flag; private readonly saysSpot: Mover; private readonly saysText: Txt;
  private readonly beads: SVGElement[] = []; private readonly here: SVGElement; private readonly window2: SVGElement; private stretch = -2;
  /** Lines that wait: who says them, over whom (a place behind her, -1 at x, z), what, after how long. */
  private readonly queue: { place: number; x: number; z: number; text: string; wait: number }[] = []; private place = -1; private x = 0; private z = 0; private left2 = 0; private breath = 0; private was = false; /** Seconds since the last word. */ private quiet = 0; private calls = -1;

  constructor(root: HTMLElement, slip: Slip) {
    this.root = root; this.slip = slip;
    this.bubble = h('div', 'roadsays'); const t = h('q'); this.bubble.append(t); root.append(this.bubble); this.saysOn = new Flag(this.bubble, 'on'); this.saysSpot = new Mover(this.bubble); this.saysText = new Txt(t);
    const n = h('b'), l = h('span'); this.waits = h('div', 'sign roadwaits', h('div', '', n, l)); root.append(this.waits); this.waitOn = new Flag(this.waits, 'on'); this.waitSpot = new Mover(this.waits); this.waitName = new Txt(n); this.waitLine = new Txt(l);
    for (let i = 0; i < 3; i++) this.arms.push(new Arm(root, i, (k) => this.choose(k), (on) => { this.over = on ? i : -1; pointerOver(PART, on); }));
    this.deaf = new Flag(root, 'atstop');
    this.column = h('div', 'behind'); this.shown = new Flag(this.column, 'on'); root.append(this.column);
    for (let i = 0; i < BEHIND; i++) {
      const face = h('i', 'face'), el = h('div', 'one', h('span', 'round', face), h('i', 'rflame', svg(LIT)), h('i', 'rsmoke', svg(SMOKE))); this.column.append(el);
      const f = { el, face, on: new Flag(el, 'on'), out: new Flag(el, 'out'), home: new Flag(el, 'home'), wanted: new Flag(el, 'wanted'), who: -2, pop: ready(el, [{ transform: 'scale(1.35)' }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,1.4,.4,1)' }) }; this.faces.push(f);
      el.addEventListener('pointerenter', () => this.tells(i)); el.addEventListener('pointerleave', () => slip.hide());
    }
    this.stop = new Stop(root);
    const map = svg(`<svg viewBox="0 0 248 52" fill="none" stroke-linecap="round" stroke-linejoin="round"><path class="ground" d="${ROAD_LINE}"/>${BENDS.map(([x, y]) => `<circle class="bead" cx="${x}" cy="${y}" r="5.200"/>`).join('')}<g class="house"><path d="M${HOUSE_AT[0] - 10} ${HOUSE_AT[1] + 10}V${HOUSE_AT[1]}l10-9 10 9v10z"/><path class="pane" d="M${HOUSE_AT[0] - 3} ${HOUSE_AT[1] + 2}h6v5h-6z"/></g><circle class="here" cx="0" cy="0" r="8.500"/></svg>`);
    this.beads = [...map.querySelectorAll<SVGElement>('.bead')]; this.here = map.querySelector<SVGElement>('.here')!; this.window2 = map.querySelector<SVGElement>('.house')!; this.drawn = h('div', 'roaddrawn', map, this.found); const f = h('span'); this.found.append(h('i', 'lk-penny'), f); this.purse = new Txt(f); this.jingle = ready(this.found, [{ transform: 'scale(1.25)' }, { transform: 'none' }], { duration: 380, easing: 'ease-out' });
    window.addEventListener('keydown', (e) => this.key(e), true);
  }
  reset() { this.queue.length = 0; this.left2 = 0; this.quiet = 0; this.saysOn.set(false); this.waitOn.set(false); this.left = false; this.stop.show(false); this.deaf.set(false); this.over = -1; pointerOver(PART, false); for (const a of this.arms) { a.on.set(false); a.lit.set(false); } if (this.was) this.slip.hide(); }

  /** There is something to press while she can still walk. */
  get asks() { return this.stop.open || (this.g !== null && !this.hidden && this.atPost()); }
  private atPost() { return road.on && (road.stage === Stage.Rest || road.stage === Stage.Choose) && road.choices.n > 0; }
  private choose(i: number) { if (!this.atPost() || i >= road.choices.n) return; uiSound(UiSound.Click); chooseArm(i); this.left = true; }
  /** Before anybody else hears of it: 1, 2, 3 at a post are the arms, and at a stop whatever lies there. */
  private key(e: KeyboardEvent) {
    const g = this.g; if (!g || !this.was || e.ctrlKey || e.metaKey || e.altKey || this.root.classList.contains('scene') || this.hidden) return;
    const n = /^(?:Digit|Numpad)([1-6])$/.exec(e.code); if (!n) return; const i = +n[1]! - 1; // alloc-ok: a key was pressed
    if (this.stop.open ? i < 6 : this.atPost() && i < road.choices.n) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) { if (this.stop.open) this.stop.key(i); else this.choose(i); } }
  }
  /** On whoever the pointer rests on. */
  private tells(i: number) {
    const w = road.walkers, who = w.who[i]!, f = this.faces[i]!; if (who < 0) return; const t = WALKERS[who]!, k = KIN_OF[who]!, many = road.kin[k]!, kin = many >= 3 ? WORKS[k]!.three : many === 2 ? WORKS[k]!.two : `${WORKS[k]!.name}.`; // alloc-ok: the pointer rests on somebody
    const gift = who === 11 && road.today >= 0 && w.lit[i] ? `${W.change} ${WALKERS[road.today]!.gift}` : t.gift; this.slip.say(f.el, t.name, `${t.line}.`, gift, w.lit[i] ? kin : W.out); // alloc-ok: the same
  }

  // ------------------------------------------------------------------------------------------------ what they say
  private speaks(place: number, x: number, z: number, text: string, wait: number) { if (text && this.queue.length < 4) this.queue.push({ place, x, z, text, wait }); } // alloc-ok: a few times in a stretch
  /** Whoever of them still has a word for that, beginning with the one behind `after`. */
  private another(when: Occasion, after: number, wait: number) {
    const w = road.walkers; for (let k = 1; k <= BEHIND; k++) { const i = (after + k + BEHIND) % BEHIND, who = w.who[i]!; if (who < 0 || !w.lit[i] || i === after || w.home[i] || !this.say.has(who, when)) continue; this.speaks(i, 0, 0, this.say.line(who, when), wait); return; }
  }
  /** Ev.Job of its own. `notices` says the few things that belong in the middle of the picture. */
  event(g: Game, i: number, notices: Notices) {
    const e = g.events, c = e.c[i]!, b = e.b[i]!, place = e.v[i]!, x = e.x[i]!, z = e.z[i]!; this.g = g; if (e.type[i] !== Ev.Job || !road.on) return;
    switch (c) {
      case News.NextStretch:
        if (b === 0) this.say.begin(g.dungeon.seed); this.left = false;
        if (e.v[i] === Room.Last) { const t = LASTS[Math.max(0, road.ending)]!; notices.say(t.name, t.line, 'place'); }
        else if (e.v[i] === Room.Narrow) { const t = NARROWS[road.across.kind]!; notices.say(t.name, t.line, 'place'); }
        else if (road.scene > Scene.None) { const t = SCENES[road.scene]!; notices.say(t.name, t.line, 'place'); }
        else if (e.v[i] === Room.Bench) this.another(Occasion.Bench, b % BEHIND, 1.6);
        break;
      case News.Joined: this.speaks(place, 0, 0, this.say.line(b, Occasion.Joins), 0.5); this.faces[place] && replay(this.faces[place]!.pop); break;
      case News.WentOut: this.queue.length = 0; this.left2 = 0; this.saysOn.set(false); this.speaks(-1, x, z, this.say.line(b, Occasion.Own), 0.2); this.another(Occasion.Other, place, 1.4); if (this.faces[place]) replay(this.faces[place]!.pop); break;
      // Before anything else that waits to be said: there is not much time.
      case News.Wants: this.queue.length = 0; if (this.left2 <= 0 || this.calls !== place) { this.left2 = this.breath = 0; this.speaks(place, 0, 0, this.say.call(), 0); this.calls = place; } if (this.faces[place]) replay(this.faces[place]!.pop); break;
      case News.Ducked: if (this.faces[place]) replay(this.faces[place]!.pop); break;
      case News.LitAgain: if (this.faces[place]) replay(this.faces[place]!.pop); break;
      case News.Door: this.speaks(-1, x, z, this.say.line(b, Occasion.Door), 0); break;
      case News.Chosen: if (this.queue.length === 0 && this.quiet > 12) { const w = road.walkers; for (let k = 0; k < BEHIND; k++) { const at = (k + b + road.stretch) % BEHIND; if (w.who[at]! >= 0 && w.lit[at]) { this.speaks(at, 0, 0, this.say.going(), 0.4); break; } } } break;
      case News.Gate: if (road.kind === Room.Narrow) notices.say('', NARROWS[road.across.kind]!.over, 'aside'); break;
      case News.Pennies: case News.Bought: replay(this.jingle); break;
      case News.Touched: { const t = SCENES[b]; if (t) notices.say('', place > 0 ? t.well : t.ill, 'aside'); break; }
      case News.GotUp: notices.say('', W.gotUp.replace('#', WALKERS[6]!.name), 'aside'); break; // alloc-ok: once in a road
      case News.Home: notices.say('', LASTS[Math.max(0, road.ending)]!.done, 'aside'); break;
      default: break;
    }
  }
  private talk(dt: number) {
    this.quiet += dt;
    if (this.left2 > 0) { this.left2 -= dt; this.quiet = 0; if (this.left2 <= 0) { this.saysOn.set(false); this.breath = BREATH; } }
    else if (this.breath > 0) this.breath -= dt;
    else if (this.queue.length > 0) {
      const q = this.queue[0]!; if ((q.wait -= dt) <= 0) { this.queue.shift(); this.place = q.place; this.x = q.x; this.z = q.z; this.saysText.set(q.text); this.left2 = STANDS; this.saysOn.set(true); }
    }
    if (this.left2 <= 0) return;
    const w = road.walkers; if (this.place >= 0) { this.x = w.x[this.place]!; this.z = w.z[this.place]!; }
    const u = screen.unit; this.p.at(this.x, road.stage === Stage.Hill ? OVER_HEAD + 0.7 : OVER_HEAD, this.z);
    // Always in the picture, clear of the faces at the left and of the candle below.
    this.saysSpot.to(Math.max(230 * u + screen.hu * 7, Math.min(screen.w - 230 * u, this.p.x)), Math.max(90 * u, Math.min(screen.h - screen.hud - 30 * u, this.p.y)));
  }

  // ------------------------------------------------------------------------------------------------ the frame
  frame(v: View, g: Game, dt: number, covered: boolean) {
    this.g = g; this.hidden = covered; if (road.on !== this.was) { this.was = road.on; this.shown.set(road.on); this.drawn.classList.toggle('on', road.on); if (!road.on) this.reset(); }
    if (!road.on) return;
    this.p.read(v); this.signs(g, covered); this.stops(g, covered); this.line(); this.path(); this.talk(dt);
    const who = road.waits, on = who >= 0 && !covered; this.waitOn.set(on);
    if (on) { this.waitName.set(WALKERS[who]!.name); this.waitLine.set(ARMS.walker.word); this.p.at(road.waitsX, 2.2, road.waitsZ); this.waitSpot.to(this.p.x, this.p.y); }
    else if (road.scene > Scene.None && !road.touched && !covered && road.stage >= Stage.Fight && road.stage < Stage.Hill) { const t = SCENES[road.scene]!; this.waitOn.set(true); this.waitName.set(t.name); this.waitLine.set(t.does); this.p.at(road.sceneX, 2.2, road.sceneZ); this.waitSpot.to(this.p.x, this.p.y); }
  }
  /** The arms, each over its gate, none over another and none over the small map; one whose gate is out of the picture stands at the edge it is behind. */
  private signs(g: Game, covered: boolean) {
    const c = road.choices, on = this.atPost() && !covered && !g.ps.dead, n = on ? c.n : 0, u = screen.unit, half = 174 * u, top = 100 * u, low = screen.h - screen.hud - 26 * u, from = half + screen.hu * 8.5, edge = screen.w - half - 12 * u, clear = edge - Math.min(280 * u, screen.h * 0.26, screen.w * 0.19) - 20 * u, px = Transform.x[g.player]!, pz = Transform.z[g.player]!;
    let near = -1, much = WAITING, to = edge;
    for (let i = 0; i < 3; i++) {
      const a = this.arms[i]!; a.on.set(i < n); if (i >= n) { a.lit.set(false); continue; }
      a.says(c.kind[i]!); this.p.at(c.x[i]!, OVER_GATE, c.z[i]!); a.y = Math.max(top, Math.min(low, this.p.y)); if (a.y < 500 * u) to = clear; a.x = Math.max(from, Math.min(a.y < 500 * u ? clear : edge, this.p.x));
      const d = Math.hypot(c.x[i]! - px, c.z[i]! - pz); if (d < much) { much = d; near = i; }
    }
    // Two that would lie over each other move apart, and stay between the edges.
    const wide = 2 * half + 10 * u, high = 92 * u;
    for (let k = 0; k < 5; k++) for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = this.arms[i]!, b = this.arms[j]!, dx = b.x - a.x, dy = b.y - a.y; if (Math.abs(dx) >= wide || Math.abs(dy) >= high) continue;
      if (to - from > wide * 0.9 * (n - 1)) { const by = (wide - Math.abs(dx)) / 2, s = dx < 0 ? -1 : 1; a.x -= s * by; b.x += s * by; if (a.x < from) { b.x += from - a.x; a.x = from; } if (b.x < from) { a.x += from - b.x; b.x = from; } if (a.x > to) { b.x -= a.x - to; a.x = to; } if (b.x > to) { a.x -= b.x - to; b.x = to; } }
      else { const by = (high - Math.abs(dy)) / 2, s = dy < 0 ? -1 : 1; a.y -= s * by; b.y += s * by; const up = Math.min(a.y, b.y), down = Math.max(a.y, b.y), off = up < top ? top - up : down > low ? low - down : 0; a.y += off; b.y += off; }
    }
    for (let i = 0; i < n; i++) { const a = this.arms[i]!; a.lit.set(this.over >= 0 ? this.over === i : near === i); a.spot.to(a.x, a.y); }
    if (!on && this.over >= 0) { this.over = -1; pointerOver(PART, false); }
  }
  /** The bench and the cart lie open until she has done something there, or goes on. */
  private stops(g: Game, covered: boolean) {
    const bench = road.kind === Room.Bench && road.bench === 0, cart = road.kind === Room.Cart, open = road.stage === Stage.Rest && (bench || cart) && !this.left && !covered && !g.ps.dead;
    if (open) { let k = bench ? 1 : 2; for (let i = 0; i < BEHIND; i++) k = k * 3 + road.walkers.lit[i]! + (road.walkers.who[i]! >= 0 ? 1 : 0); if (cart) for (let i = 0; i < 3; i++) k = k * 4 + (road.sold[i] ? 2 : canBuy(g, i) ? 1 : 0); k = k * 1000 + road.purse;
      if (k !== this.open2) { this.open2 = k; if (bench) this.stop.bench(this.leaves); else this.stop.cart(g, this.leaves); } } // alloc-ok: when something there has changed
    else this.open2 = -1;
    this.stop.show(open); this.deaf.set(open);
  }
  private open2 = -1; private hidden = false; private readonly leaves = () => { uiSound(UiSound.Close); this.left = true; };
  /** Five faces, or as many as there are. */
  private line() {
    const w = road.walkers;
    for (let i = 0; i < BEHIND; i++) {
      const f = this.faces[i]!, who = w.who[i]!; if (who !== f.who) { f.who = who; if (who >= 0) { f.face.replaceChildren(svg(walkerFace(who))); f.el.style.setProperty('--own', LIGHT_OF[who]!); f.el.className = `one ${kinClass(who)}${f.on.value ? ' on' : ''}${f.out.value ? ' out' : ''}${f.home.value ? ' home' : ''}${f.wanted.value ? ' wanted' : ''}`; f.el.setAttribute('aria-label', WALKERS[who]!.name); } } // alloc-ok: when somebody else walks there
      f.on.set(who >= 0); f.out.set(who >= 0 && !w.lit[i]); f.home.set(w.home[i] === 1); f.wanted.set(road.wanted[i] === 1);
    }
  }
  /** The beads of the little road: where she has been, and where she is. */
  private path() {
    this.purse.set(num(road.purse));
    const at = road.stage === Stage.Hill ? 9 : road.stretch; if (at === this.stretch) return; this.stretch = at;
    this.beads.forEach((b, i) => b.setAttribute('class', `bead${i < at ? ' been' : ''}`)); const [x, y] = at >= 9 ? [HOUSE_AT[0], HOUSE_AT[1] + 3] : BENDS[at]!; this.here.style.transform = `translate(${x}px,${y}px)`; this.window2.setAttribute('class', `house${at >= 9 ? ' lit' : ''}`); // alloc-ok: nine times in a road
  }
}
