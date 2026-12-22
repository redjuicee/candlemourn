import type { Game } from '../game/game.ts';
import { Health, Transform } from '../game/components.ts';
import { Button } from '../game/game.ts';
import { HINT, type HintId } from './say.ts';
import { SkillId, type Place } from '../game/ids.ts';
import { FINISHED_SHOWN, LAMP_MEMORIES, OPENING, OSMER, OSMER_IN_ORDER, PLACES, SKILLS, UI, pickLine, type OsmerMoment } from '../game/text.ts';
import { Flag, Txt, h, ready, replay, svg } from './dom.ts';
import { ICON } from './icons.ts';
import { readStored, store } from './settings.ts';

/** Two lines in the upper middle: where you are, and what a lamp gave back. One at a time, never stacked. */
export class Notices {
  private readonly head: Txt; private readonly under: Txt; private readonly el: HTMLElement;
  private readonly anim: Animation; private left = 0; private cls = '';
  private readonly queue: { head: string; under: string; cls: string }[] = [];
  constructor(root: HTMLElement) {
    const head = h('h2'), under = h('p'), rule = h('i');
    this.el = h('div', 'notice', head, rule, under); root.append(this.el);
    this.head = new Txt(head); this.under = new Txt(under);
    this.anim = ready(this.el, [
      { opacity: 0, transform: 'translateY(.8rem)' }, { opacity: 1, transform: 'none', offset: 0.14, easing: 'linear' },
      { opacity: 1, transform: 'none', offset: 0.8 }, { opacity: 0, transform: 'translateY(-.4rem)' }], { duration: 4600 });
    this.anim.finish();
  }
  /** Allocates one small record; only called on rare events. */
  say(head: string, under: string, cls: string) {
    if (cls === 'place') for (let i = this.queue.length - 1; i >= 0; i--) if (this.queue[i]!.cls === 'place') this.queue.splice(i, 1);
    if (this.queue.length < 4) this.queue.push({ head, under, cls });
  }
  frame(dt: number) {
    if (this.left > 0) { this.left -= dt; return; }
    if (this.queue.length === 0) return;
    const q = this.queue.shift()!;
    if (this.cls) this.el.classList.remove(this.cls);
    this.cls = q.cls; this.el.classList.add(q.cls);
    this.head.set(q.head); this.under.set(q.under);
    this.anim.playbackRate = q.cls === 'memory' ? 0.62 : q.cls === 'opening' ? 0.85 : 1;
    this.left = 4.6 / this.anim.playbackRate + 0.15;
    replay(this.anim);
  }
  clear() { this.queue.length = 0; this.left = 0; this.anim.finish(); }
}

export function placeNotice(n: Notices, p: Place) { n.say(PLACES[p].title, PLACES[p].under, 'place'); }
/** nth: which lamp of the night this is, from 1. */
export function memoryNotice(n: Notices, nth: number) { const m = LAMP_MEMORIES[nth - 1]; if (m) n.say('', m, 'memory'); }

/** The names of the finished, down the right-hand edge, like entries going into a book. */
export class NameFeed {
  private readonly rows: Txt[] = []; private readonly anims: Animation[] = []; private readonly age = new Float32Array(4).fill(99);
  private readonly queue = new Int16Array(64); private head = 0; private tail = 0; private wait = 0; private seen = 0; private next = 0;
  private readonly els: HTMLElement[] = [];
  constructor(root: HTMLElement) {
    const box = h('div', 'names'); root.append(box);
    for (let i = 0; i < 4; i++) {
      const t = h('span'), el = h('p', '', t, svg(ICON.tick)); box.append(el);
      this.els.push(el); this.rows.push(new Txt(t));
      const a = ready(el, [{ opacity: 0, transform: 'translateX(1.6rem)' }, { opacity: 1, transform: 'none', offset: 0.07, easing: 'linear' }, { opacity: 1, transform: 'none', offset: 0.84 }, { opacity: 0, transform: 'none' }], { duration: 6500 });
      a.finish(); this.anims.push(a);
    }
  }
  frame(g: Game, dt: number) {
    const list = g.level.finished;
    if (list.length < this.seen) this.seen = 0;
    while (this.seen < list.length) { if (this.tail - this.head < 64) this.queue[this.tail++ % 64] = list[this.seen]!; this.seen++; }
    this.wait -= dt;
    for (let i = 0; i < 4; i++) this.age[i] = this.age[i]! + dt;
    if (this.head === this.tail || this.wait > 0) return;
    const slot = this.next; if (this.age[slot]! < 3) return;
    this.next = (this.next + 1) % 4; this.age[slot] = 0; this.wait = 0.9;
    this.rows[slot]!.set(FINISHED_SHOWN[this.queue[this.head++ % 64]!] ?? '');
    // Newest at the bottom: only the order changes, so nothing is measured here.
    for (let i = 0; i < 4; i++) this.els[(slot + 1 + i) % 4]!.style.order = ORDER[i]!;
    replay(this.anims[slot]!);
  }
  clear() { this.head = this.tail; this.seen = 0; for (const a of this.anims) a.finish(); this.age.fill(99); }
}
const ORDER = ['0', '1', '2', '3'];

const MOMENTS = Object.keys(OSMER) as OsmerMoment[];
/** What Osmer says while he fights: under his name, never waiting. */
export class Speech {
  private readonly text: Txt; private readonly anim: Animation; private readonly turn = new Uint8Array(MOMENTS.length);
  /** Set while the naming scene has the words. */
  quiet = false;
  constructor(root: HTMLElement) {
    const t = h('p'), el = h('div', 'speech', t); root.append(el);
    this.text = new Txt(t);
    this.anim = ready(el, [{ opacity: 0 }, { opacity: 1, offset: 0.06, easing: 'linear' }, { opacity: 1, offset: 0.82 }, { opacity: 0 }], { duration: 4200 });
    this.anim.finish();
  }
  /** moment: index in the key order of OSMER. line: which one, or below 0 to take the next. */
  say(moment: number, line: number) {
    const m = MOMENTS[moment]; if (!m || this.quiet) return;
    if (OSMER_IN_ORDER.includes(m)) return;
    this.text.set(pickLine(OSMER[m], line >= 0 ? line : this.turn[moment]!));
    this.turn[moment] = this.turn[moment]! + 1;
    replay(this.anim);
  }
  /** Any line, for the scenes. */
  line(s: string) { this.text.set(s); replay(this.anim); }
  clear() { this.quiet = false; this.anim.finish(); }
}

/** The first seconds: three lines, one after the other, while the player can already walk. */
export function opening(n: Notices) { for (const l of OPENING) n.say('', l, 'opening'); }

// ------------------------------------------------------------------------------------------- Hints

const HINT_IDS = Object.keys(HINT) as HintId[];
const HINT_KEY = 'candlemourn.hints.2';
/** These push a calmer one aside. */
const URGENT: ReadonlySet<HintId> = new Set<HintId>(['chrism', 'wickstep', 'lowFlame', 'arenaLamps']);
/** These only explain something: they are learned by being read. */
const READ: ReadonlySet<HintId> = new Set<HintId>(['flame', 'lowFlame', 'hounds', 'arenaLamps', 'name']);

/**
 * One small paper tag above the candle, shown when it is useful and gone for good once the thing has
 * been done. What has been learned is remembered between visits.
 */
export class Hints {
  private readonly on: Flag; private readonly text: Txt; private readonly key: Txt; private readonly keyOn: Flag;
  private readonly known: Record<HintId, boolean>;
  private readonly wanted: Record<HintId, boolean>;
  private now: HintId | '' = ''; private age = 0; private rest = 0; private dirty = false; private walked = 0; private lastX = NaN; private lastZ = NaN;
  constructor(root: HTMLElement) {
    const key = h('kbd'), text = h('span'), el = h('div', 'hint', key, text); root.append(el);
    this.on = new Flag(el, 'on'); this.text = new Txt(text); this.key = new Txt(key); this.keyOn = new Flag(key, 'on');
    const none = {} as Record<HintId, boolean>; for (const id of HINT_IDS) none[id] = false;
    this.known = readStored(HINT_KEY, none); this.wanted = { ...none };
  }
  want(id: HintId) { if (!this.known[id]) this.wanted[id] = true; }
  done(id: HintId) {
    this.wanted[id] = false;
    if (!this.known[id]) { this.known[id] = true; this.dirty = true; }
    if (this.now === id && this.age > 1) this.drop();
  }
  forget() { for (const id of HINT_IDS) { this.known[id] = false; this.wanted[id] = false; } this.dirty = true; this.now = ''; this.on.set(false); this.walked = 0; }
  private drop() { this.on.set(false); this.now = ''; this.rest = 1.2; }
  private hide = 0;
  frame(g: Game, dt: number) {
    const p = g.player, { ps } = g;
    if (p < 0) return;
    const x = Transform.x[p]!, z = Transform.z[p]!;
    if (this.lastX === this.lastX) this.walked += Math.min(1, Math.hypot(x - this.lastX, z - this.lastZ));
    this.lastX = x; this.lastZ = z;
    if (this.walked > 4) this.done('walk'); else if (g.time > 1) this.want('walk');
    if (Health.hp[p]! < Health.max[p]! * 0.45 && ps.chrism > 0 && !ps.dead) this.want('chrism'); else this.wanted.chrism = false;
    if (ps.flame < 12 && this.known.lance) this.want('lowFlame');
    if (g.level.finished.length > 0) this.want('name');
    if ((g.input.held & (Button.Stand | Button.Move)) === (Button.Stand | Button.Move)) this.done('stand');
    if (this.dirty && (this.hide -= dt) <= 0) { this.dirty = false; this.hide = 2; store(HINT_KEY, this.known); }
    const now = this.now;
    if (now) {
      this.age += dt;
      // The ones that only explain something teach themselves by being read.
      if (this.age > 7 && READ.has(now)) this.done(now);
      else if (this.age > 1.2 && !this.wanted[now]) this.drop();
      else if (this.age > 14) { this.wanted[now] = false; this.drop(); }
      else if (!URGENT.has(now)) for (let i = 0; i < HINT_IDS.length; i++) { const id = HINT_IDS[i]!; if (URGENT.has(id) && this.wanted[id] && !this.known[id]) { this.drop(); this.rest = 0.3; break; } }
      return;
    }
    if ((this.rest -= dt) > 0) return;
    for (let i = 0; i < HINT_IDS.length; i++) {
      const id = HINT_IDS[i]!;
      if (!this.wanted[id] || this.known[id]) continue;
      this.now = id; this.age = 0;
      const w = HINT[id];
      this.keyOn.set(w.key !== ''); this.key.set(w.key); this.text.set(w.text);
      this.on.set(true);
      return;
    }
  }
}
const LEARNED: Record<number, keyof typeof SKILLS> = { [SkillId.Censer]: 'censer', [SkillId.Snuff]: 'snuff', [SkillId.Vigil]: 'vigil', [SkillId.Dawnfall]: 'dawnfall' };
const ON_KEY: Partial<Record<keyof typeof SKILLS, string>> = { censer: 'Q', snuff: 'E', vigil: 'W', dawnfall: 'R' };
/** Says so when a skill opens. */
export class Learning {
  private readonly had = new Uint8Array(64); private started = false;
  frame(g: Game, n: Notices) {
    const u = g.ps.unlocked;
    if (!this.started) { this.started = true; this.had.set(u); return; }
    for (let i = 0; i < u.length; i++) if (u[i] !== this.had[i]) {
      this.had[i] = u[i]!;
      const id = LEARNED[i];
      if (u[i] && id) n.say(SKILLS[id].learned ?? SKILLS[id].name, `${SKILLS[id].name}, on ${ON_KEY[id]}. ${SKILLS[id].line}`, 'learned');
    }
  }
  reset() { this.started = false; }
}
export const CHRISM_FOUND = UI.chrismFound;
