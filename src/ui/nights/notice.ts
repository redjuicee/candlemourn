/**
 * The Night of the Notice as one sees it (docs/NOTICE.md; how it stands: game/notice/state.ts): the paper on the door and its page; what is said, over whoever
 * says it, one at a time; the five down the left edge, who go grey; the two of which one goes, with 1 and 2 on them; what it was that went. What the bar itself
 * forgets is asked in hud.ts and by four classes on the root, straight from `has`, so that all of it is back as soon as that night is not on any more.
 */
import './longway.css';
import './notice.css';
import { Ev } from '../../core/events.ts';
import type { View } from '../../engine/view.ts';
import { Transform } from '../../game/components.ts';
import { FIVE, Held, Room } from '../../game/data/notice.ts';
import type { Game } from '../../game/game.ts';
import { UiSound } from '../../game/ids.ts';
import { has, Is, letGo, notice, NoticeNews as News, OsmerDoes, Stage } from '../../game/notice/state.ts';
import { CLASSES } from '../../game/text.ts';
import { AROUND, GIFTS, MONKS, NOTICE_UI as W, NUN, OSMER_THEN, ROOMS, SIX } from '../../game/words/notice.ts';
import { Flag, h, Mover, ready, replay, Scale, screen, Txt } from '../dom.ts';
import { pointerOver, uiSound } from '../shell.ts';
import type { Notices, Speech } from '../words.ts';
import { cap } from '../caps.ts';
import { Projector } from '../world.ts';
import { faceOf, heldName, heldPicture, heldWas } from './noticebits.ts';

const PART = 4096;
/** Metres over a hat; seconds a line stands at most (a short one less), the breath before the next, and how long nobody has spoken before somebody makes conversation. */
const OVER_HEAD = 2.25, STANDS = 4, BREATH = 0.35, QUIET = 1.1, WAS_STANDS = 4.6;
/** Beats after which he says something, once each. */
const BUSY_AT = 4;

/** One of the two. */
class Card {
  readonly el: HTMLButtonElement; readonly goes: Flag; private readonly pic = h('span', 'npicbox'); private readonly name = h('b'); private readonly tag = h('em');
  constructor(i: number, press: () => void) {
    this.el = h('button', 'nocard', cap(`arm${i + 1}`), this.pic, h('span', 'say', this.name, this.tag)); this.el.type = 'button'; this.el.tabIndex = -1; this.goes = new Flag(this.el, 'letgo');
    this.el.addEventListener('mousedown', (e) => { e.preventDefault(); e.stopPropagation(); if (e.button === 0) press(); });
  }
  says(cls: number, k: number) { this.pic.replaceChildren(heldPicture(cls, k)); this.name.textContent = heldName(cls, k); this.tag.textContent = heldWas(cls, k); this.el.setAttribute('aria-label', `${W.offer}: ${heldName(cls, k)}`); } // alloc-ok: when two are held out
}

export class NoticeNight {
  private readonly p = new Projector(); private readonly speech: Speech; private hidden = false; private was = false;
  private readonly bubble: HTMLElement; private readonly saysOn: Flag; private readonly saysSpot: Mover; private readonly saysText: Txt;
  private readonly column: HTMLElement; private readonly shown: Flag; private readonly faces: { el: HTMLElement; face: HTMLElement; on: Flag; asks: Flag; sat: Flag; gone: Flag; cls: number; pop: Animation }[] = [];
  private readonly offer: HTMLElement; private readonly offerOn: Flag; private readonly said: Flag; private readonly cards: Card[] = []; private readonly burns: Scale; private left = -1; private right = -1; private lasts = 1; private over = false;
  private readonly wasBox: HTMLElement; private readonly wasOn: Flag; private readonly wasPic = h('span', 'npicbox'); private readonly wasName: Txt; private readonly wasLine: Txt; private wasLeft = 0;
  private readonly parts: Flag[]; private readonly dark: Flag; private readonly night: Flag; private readonly offering: Flag;
  /** Lines that wait: whose (a place among the five, -1 at x, z), what, after how long. */
  private readonly queue: { place: number; x: number; z: number; text: string; wait: number }[] = []; private place = -1; private x = 0; private z = 0; private stands = 0; private breath = 0; private quiet = 0;
  /** What has been said of the thirty things they think of each other's trades; feast lines; whether a thing was said once. */
  private readonly told = new Uint8Array(36); private feast = 0; private feastIn = 0; private once = 0;

  constructor(root: HTMLElement, speech: Speech) {
    this.speech = speech;
    const q = h('q'); this.bubble = h('div', 'roadsays', q); root.append(this.bubble); this.saysOn = new Flag(this.bubble, 'on'); this.saysSpot = new Mover(this.bubble); this.saysText = new Txt(q);
    this.column = h('div', 'nofive'); this.shown = new Flag(this.column, 'on'); root.append(this.column);
    for (let i = 0; i < FIVE; i++) { const face = h('i', 'face'), el = h('div', 'one', h('span', 'round', face), h('i', 'spark')); this.column.append(el); this.faces.push({ el, face, on: new Flag(el, 'on'), asks: new Flag(el, 'asks'), sat: new Flag(el, 'sat'), gone: new Flag(el, 'gone'), cls: -1, pop: ready(el, [{ transform: 'scale(1.3)' }, { transform: 'none' }], { duration: 620, easing: 'cubic-bezier(.2,1.2,.4,1)' }) }); }
    const wax = h('i'), bar = h('div', 'burns', wax); this.burns = new Scale(wax, 'x');
    for (let i = 0; i < 2; i++) this.cards.push(new Card(i, () => this.choose(i as 0 | 1)));
    this.offer = h('div', 'nooffer', h('p', '', h('b', '', W.offer), h('span', '', W.other)), h('div', 'two', this.cards[0]!.el, this.cards[1]!.el), bar); this.offer.setAttribute('role', 'dialog'); this.offer.setAttribute('aria-label', W.offer); this.offer.inert = true; root.append(this.offer); this.offerOn = new Flag(this.offer, 'on'); this.said = new Flag(this.offer, 'said');
    this.offer.addEventListener('pointerover', () => { this.over = true; pointerOver(PART, true); }); this.offer.addEventListener('pointerleave', () => { this.over = false; pointerOver(PART, false); });
    const n = h('b'), l = h('em'); this.wasBox = h('div', 'nowas', this.wasPic, h('span', '', n, l)); root.append(this.wasBox); this.wasOn = new Flag(this.wasBox, 'on'); this.wasName = new Txt(n); this.wasLine = new Txt(l);
    this.parts = ['no-numbers', 'no-map', 'no-names', 'no-bar'].map((c) => new Flag(root, c)); this.dark = new Flag(root, 'no-more'); this.night = new Flag(root, 'no-night'); this.offering = new Flag(root, 'offering');
    window.addEventListener('keydown', (e) => this.key(e), true);
  }
  /** Nothing of it is left on the page: called when that night ends, and whenever another begins. */
  reset() {
    this.queue.length = 0; this.stands = this.breath = this.quiet = this.wasLeft = 0; this.told.fill(0); this.feast = this.once = 0; this.feastIn = 0; this.left = this.right = -1; this.was = false;
    this.saysOn.set(false); this.shown.set(false); this.offerOn.set(false); this.offering.set(false); this.offer.inert = true; this.wasOn.set(false); this.dark.set(false); this.night.set(false); for (const f of this.parts) f.set(false); if (this.over) { this.over = false; } pointerOver(PART, false);
  }

  /** Two are held out to her: a controller chooses with the cross and A (ui/walk.ts). */
  get asks() { return this.left >= 0 && !this.hidden && this.offerOn.value; }
  private choose(i: 0 | 1) { if (this.left < 0) return; uiSound(UiSound.Click); letGo(i); }
  /** Before anybody else hears of it: while two are held out, 1 and 2 are those two. */
  private key(e: KeyboardEvent) {
    if (!notice.on || this.left < 0 || this.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
    const i = e.code === 'Digit1' || e.code === 'Numpad1' ? 0 : e.code === 'Digit2' || e.code === 'Numpad2' ? 1 : -1; if (i < 0) return;
    // 1 is the draught as well: once the first of them has been let go, it is that again.
    if (i === 0 && notice.goes === 0) return;
    e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) this.choose(i as 0 | 1);
  }

  // ------------------------------------------------------------------------------------------------ what is said
  private speaks(place: number, x: number, z: number, text: string, wait: number) { if (text && this.queue.length < 5) this.queue.push({ place, x, z, text, wait }); } // alloc-ok: a line now and then
  private hush() { this.queue.length = 0; if (this.stands > 0.4) this.stands = 0.4; }
  private placeOf(cls: number) { for (let i = 0; i < FIVE; i++) if (notice.five.cls[i] === cls) return i; return -1; }
  private first(bit: number) { if (this.once & (1 << bit)) return false; this.once |= 1 << bit; return true; }
  /** One of those beside her has an opinion about somebody's trade: hers first, then each other's. */
  private remarks() {
    const { five, cls } = notice;
    for (let pass = 0; pass < 2; pass++) for (let k = 0; k < FIVE; k++) {
      const i = (k + notice.before) % FIVE, who = five.cls[i]!; if (who < 0 || five.is[i] !== Is.Beside) continue;
      for (let n = 0; n < (pass ? FIVE : 1); n++) {
        const at = (i + n + 1) % FIVE, of = pass ? five.cls[at]! : cls; if (of < 0 || of === who || (pass && five.is[at] !== Is.Beside)) continue;
        const m = who * 6 + of; if (this.told[m]) continue; this.told[m] = 1; this.speaks(i, 0, 0, SIX[who]!.of[of] ?? '', 0); return;
      }
    }
  }
  private talk(g: Game, dt: number) {
    const { stage, room } = notice; this.quiet += dt;
    if (this.stands > 0) { this.stands -= dt; this.quiet = 0; if (this.stands <= 0) { this.saysOn.set(false); this.breath = BREATH; } }
    else if (this.breath > 0) this.breath -= dt;
    else if (this.queue.length > 0) { const q = this.queue[0]!; if ((q.wait -= dt) <= 0) { this.queue.shift(); this.place = q.place; this.x = q.x; this.z = q.z; this.saysText.set(q.text); this.stands = Math.max(2.2, Math.min(STANDS, 1.3 + q.text.length * 0.04)); this.saysOn.set(true); } }
    else if (this.quiet > QUIET && notice.gone === 0 && (stage === Stage.Walk || stage === Stage.Breath || (stage === Stage.Gather && this.quiet > 1.6)) && room <= Room.Names) this.remarks();
    // In a fight nobody makes conversation, but they do say what they think of it.
    if (stage === Stage.Fight && notice.gone === 0 && this.queue.length === 0 && (this.feastIn -= dt) <= 0) {
      this.feastIn = 7.5; for (let k = 0; k < FIVE; k++) { const i = (this.feast + k) % FIVE, who = notice.five.cls[i]!; if (who < 0 || notice.five.is[i] !== Is.Beside) continue; const line = SIX[who]!.feast[Math.floor(this.feast / FIVE) % 3]!; this.feast++; this.speaks(i, 0, 0, line, 0); break; }
    }
    if (this.stands <= 0) return;
    const e = this.place >= 0 ? g.world.deref(notice.five.ref[this.place]!) : -1; if (e >= 0) { this.x = Transform.x[e]!; this.z = Transform.z[e]!; }
    const u = screen.unit, sits = this.place >= 0 && notice.five.is[this.place] === Is.Forgotten; this.p.at(this.x, sits ? OVER_HEAD - 0.7 : OVER_HEAD, this.z);
    this.saysSpot.to(Math.max(230 * u + screen.hu * 7, Math.min(screen.w - 230 * u, this.p.x)), Math.max(90 * u, Math.min(screen.h - screen.hud - 30 * u, this.p.y)));
  }
  /** Ev.Notice. `notices` says what belongs in the middle of the picture. */
  event(g: Game, i: number, notices: Notices) {
    const e = g.events; if (e.type[i] !== Ev.Notice) return; const c = e.c[i]!, b = e.b[i]!, v = e.v[i]!, x = e.x[i]!, z = e.z[i]!, turn = notice.before;
    switch (c) {
      case News.Begins: this.reset(); this.was = true; notices.say(ROOMS[0]!.name, ROOMS[0]!.under, 'place'); notices.say('', AROUND.bells, 'aside'); break;
      case News.Comes: this.speaks(v, x, z, SIX[b]!.comes[(turn + v) % 2]!, 0.5); if (this.faces[v]) replay(this.faces[v]!.pop); break;
      case News.Enters: if (b > 0) { notices.say(ROOMS[b]!.name, ROOMS[b]!.under, 'place'); if (b === Room.Hall) this.workers(g); if (b === Room.Keeping) { this.hush(); notices.say(W.begins, W.begins2, 'agreed'); } } break;
      case News.Osmer:
        if (b === OsmerDoes.Along) this.speech.line(OSMER_THEN.hall); else if (b === OsmerDoes.Takes) this.speech.line(OSMER_THEN.takes); else if (b === OsmerDoes.Busy && this.first(0)) this.speech.line(OSMER_THEN.keeping); else if (b === OsmerDoes.Looks) this.speech.line(OSMER_THEN.last); break;
      case News.Fight: this.feastIn = 3; if (b === Room.Hall) this.queue.length = 0; if (b === Room.Names) this.speech.line(OSMER_THEN.names); if (b === Room.Stair) this.speech.line(OSMER_THEN.stair); break;
      case News.Bells: notices.say('', AROUND.stopped, 'aside'); if (this.first(1)) this.bells = 4.4; break;
      case News.Name: if (this.first(2)) notices.say('', AROUND.names, 'aside'); break;
      case News.Asks: {
        const at = this.placeOf(b), s = SIX[b]!; this.hush(); this.speaks(at, x, z, s.asks, 0.5); if (v >= FIVE - 1) this.speaks(at, x, z, s.would, 0.2); break;
      }
      case News.Forgets: { const at = this.placeOf(b), s = SIX[b]!; this.speaks(at, x, z, v >= FIVE - 1 ? s.lost : s.then, 0.6); if (v >= FIVE - 1) notices.say('', AROUND.alone, 'aside'); break; }
      case News.Gift: { const t = GIFTS[b]!, at = this.placeOf(b); notices.say(t.name, t.does, 'kindly'); if (at >= 0) replay(this.faces[at]!.pop); break; }
      case News.Offer: this.holds(b, v, e.w[i]!); break;
      case News.Says: uiSound(UiSound.Hover); break;
      case News.Beat: this.goes(b); if (notice.beats === BUSY_AT && this.first(3)) this.speech.line(OSMER_THEN.busy); break;
      case News.Dark: this.hush(); this.letBe(); this.dark.set(true); break;
      case News.Step: if (b === 0 || b === 3 || b === 6) { const l = AROUND.down[b / 3]!; notices.say('', l, 'aside'); } break;
      default: break;
    }
  }
  private bells = 0;
  /** Whoever works in the hall has a word for whoever comes in: the nun with the ladle, and one of the monks. */
  private workers(g: Game) {
    const n = (g.dungeon as { notice?: { spots: { nun?: { x: number; z: number }; monks?: readonly { x: number; z: number }[] } } }).notice?.spots, k = notice.before % NUN.length; if (!n) return;
    if (n.monks?.length) { const m = n.monks[k % n.monks.length]!; this.speaks(-1, m.x, m.z, MONKS[k]!, 0.4); } if (n.nun) this.speaks(-1, n.nun.x, n.nun.z, NUN[k]!, 0);
  }

  // ------------------------------------------------------------------------------------------------ what goes
  private holds(left: number, right: number, seconds: number) {
    this.left = left; this.right = right; this.lasts = Math.max(1, seconds || 6); this.cards[0]!.says(notice.cls, left); if (right >= 0) this.cards[1]!.says(notice.cls, right); this.cards[1]!.el.hidden = right < 0; this.offerOn.set(true); this.offering.set(true); this.offer.inert = false; this.wasOn.set(false); this.wasLeft = 0; uiSound(UiSound.Open);
  }
  private letBe() { this.left = this.right = -1; this.offerOn.set(false); this.offering.set(false); this.offer.inert = true; if (this.over) { this.over = false; pointerOver(PART, false); } }
  private goes(k: number) { this.letBe(); if (k < 0) return; this.wasPic.replaceChildren(heldPicture(notice.cls, k)); this.wasName.set(heldName(notice.cls, k)); this.wasLine.set(heldWas(notice.cls, k)); this.wasOn.set(true); this.wasLeft = WAS_STANDS; } // alloc-ok: every eight seconds or so

  frame(v: View, g: Game, dt: number, covered: boolean) {
    if (!notice.on) { if (this.was) this.reset(); return; }
    this.hidden = covered; this.was = true; this.shown.set(true); this.night.set(true); this.p.read(v); this.talk(g, dt); this.five();
    for (let i = 0; i < 4; i++) this.parts[i]!.set(!has(Held.Numbers + i) && notice.stage < Stage.Out);
    // Whatever the events said: the two on the page are the two in the rules.
    const l = notice.offer[0]!, r = notice.offer[1]!; if (l < 0 && this.left >= 0) this.letBe(); else if (l >= 0 && (l !== this.left || r !== this.right)) this.holds(l, r, notice.until - g.time);
    if (this.left >= 0) { const go = notice.goes < 0 ? 0 : notice.goes; this.cards[0]!.goes.set(go === 0); this.cards[1]!.goes.set(go === 1); this.said.set(notice.goes >= 0); this.burns.set(Math.max(0, Math.min(1, (notice.until - g.time) / this.lasts))); }
    if (this.wasLeft > 0 && (this.wasLeft -= dt) <= 0) this.wasOn.set(false);
    if (this.bells > 0 && (this.bells -= dt) <= 0) this.speech.line(OSMER_THEN.bells);
  }
  /** Down the left edge: with her, asking, sitting by the wall with what they could do gone over to her, and at last not even that. */
  private five() {
    const { five } = notice;
    for (let i = 0; i < FIVE; i++) {
      const f = this.faces[i]!, c = five.cls[i]!, is = five.is[i]!; f.on.set(c >= 0 && is !== Is.Away); if (c < 0) continue;
      if (c !== f.cls) { f.cls = c; f.face.style.backgroundImage = faceOf(c); f.el.setAttribute('aria-label', CLASSES[c]!.name); f.el.title = CLASSES[c]!.name; }
      const sat = is >= Is.Goes; f.asks.set(is === Is.Asks); f.sat.set(sat); f.gone.set(sat && notice.stage >= Stage.Keeping && !has(Held.Gift + c));
    }
  }
}
