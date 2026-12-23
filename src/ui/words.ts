import { pad } from '../engine/pad.ts';
import { capWord, paintCap } from './caps.ts';
import { far } from '../core/math.ts';
import type { Game } from '../game/game.ts';
import { Elite, Health, Transform } from '../game/components.ts';
import { Button } from '../game/game.ts';
import { BREATH, ENOUGH, HINT, HINT_IDS, hintText, nextHint, PAD_HINTS, padHint, URGENT, type HintId } from './say.ts';
import { placeOnBar } from '../game/data/skills.ts';
import { SKILL_COUNT, type Place } from '../game/ids.ts';
import { AGAIN_SAYS } from '../game/words/again.ts';
import { MORE_SAYS } from '../game/words/more.ts';
import { FINISHED, FINISHED_SHOWN, NIGHT_OPENINGS, OSMER, OSMER_IN_ORDER, CLASSES, keeperOf, PLACES, UI, openingFor, pickLine, type OsmerMoment } from '../game/text.ts';
import { Flag, Txt, h, ready, replay, svg } from './dom.ts';
import { ICON } from './icons.ts';
import { FLAME_MARK } from './nights/marks.ts';
import { held, netted } from '../game/held.ts';
import { readStored, store } from './settings.ts';

/**
 * Who may speak, most important first: Osmer, a memory, a room's title (and what was just learned or
 * found), a hint, writing on a wall. Only the first of them that has something to say is on the screen.
 * The opening lines are the one exception: a hint about how to walk may stand under them.
 */
export const Rank = { None: 0, Opening: 1, Title: 2, Memory: 3 } as const;
const RANK: Record<string, number> = { memory: Rank.Memory, opening: Rank.Opening };
/** Seconds a line may wait for its turn. A room's title is old news soon after the door. */
const WAITS: Record<string, number> = { place: 6, aside: 8, found: 6, kindly: 12, inbook: 25 };
interface Line { head: string; under: string; cls: string; rank: number; wait: number }

/** Two lines in the upper middle: where you are, and what a lamp gave back. One at a time, never stacked. */
export class Notices {
  private readonly head: Txt; private readonly under: Txt; private readonly el: HTMLElement;
  private readonly anim: Animation; private left = 0; private cls = '';
  private readonly queue: Line[] = [];
  /** What is on the screen now. */
  rank: number = Rank.None;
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
    const rank = RANK[cls] ?? Rank.Title;
    if (cls === 'place') this.forget('place');
    if (rank > this.rank && this.rank !== Rank.None) this.cut();
    if (this.queue.length < 6) this.queue.push({ head, under, cls, rank, wait: WAITS[cls] ?? 40 });
  }
  /** Takes back lines of one kind that have not been said yet. */
  private forget(cls: string) { for (let i = this.queue.length - 1; i >= 0; i--) if (this.queue[i]!.cls === cls) this.queue.splice(i, 1); }
  /** The one on the screen goes at once, by its own fade. */
  private cut() {
    if (this.left <= 0.4) return;
    this.anim.playbackRate = 3; this.anim.currentTime = Math.max(Number(this.anim.currentTime ?? 0), 3680); this.anim.play(); this.left = 0.32;
  }
  /** Somebody has seen you: the story can wait. */
  endOpening() { this.forget('opening'); if (this.rank === Rank.Opening) this.cut(); }
  /** hush: Osmer is speaking. */
  frame(dt: number, hush: boolean) {
    if (hush && this.rank !== Rank.None) this.cut();
    if (this.left > 0) { if ((this.left -= dt) > 0) return; this.rank = Rank.None; }
    const q = this.queue; if (q.length === 0) return;
    let best = -1;
    for (let i = q.length - 1; i >= 0; i--) {
      const l = q[i]!; if ((l.wait -= dt) < 0) { q.splice(i, 1); if (best > i) best--; continue; }
      if (best < 0 || l.rank >= q[best]!.rank) best = i;
    }
    if (hush || best < 0) return;
    const l = q.splice(best, 1)[0]!;
    if (this.cls) this.el.classList.remove(this.cls);
    this.cls = l.cls; this.el.classList.add(l.cls); this.rank = l.rank;
    this.head.set(l.head); this.under.set(l.under);
    this.anim.playbackRate = l.cls === 'memory' ? 0.62 : l.cls === 'opening' ? 0.85 : 1;
    this.left = 4.6 / this.anim.playbackRate + 0.15;
    replay(this.anim);
  }
  /** Stands still with the rest of the night. */
  hold(on: boolean) { if (this.left > 0) { if (on) this.anim.pause(); else this.anim.play(); } }
  clear() { this.queue.length = 0; this.left = 0; this.rank = Rank.None; this.anim.finish(); }
}

/** `weather`: the word for it, said once, at the first stair. */
export function placeNotice(n: Notices, p: Place, weather = '') { n.say(PLACES[p].title, weather ? `${PLACES[p].under}. ${weather}` : PLACES[p].under, 'place'); } // alloc-ok: when she comes to a place for the first time in a night
/** nth: which lamp of the night this is, from 1. */
export function memoryNotice(n: Notices, nth: number, area: number) { const m = keeperOf(area).memories[nth - 1]; if (m) n.say('', m, 'memory'); }

/** The names of the finished, down the right-hand edge, like entries going into a book. */
export class NameFeed {
  private readonly rows: Txt[] = []; private readonly anims: Animation[] = []; private readonly age = new Float32Array(4).fill(99);
  private readonly queue = new Int16Array(64); private head = 0; private tail = 0; private wait = 0; private seen = 0; private next = 0;
  private readonly els: HTMLElement[] = []; private readonly richly: Flag[] = [];
  /** By index into FINISHED: those who had two memories, and are written down larger. */
  private readonly two = new Uint8Array(FINISHED.length);
  rich(g: Game, e: number) { if (e >= 0 && g.world.has(e, Elite)) this.two[Elite.name[e]!] = 1; }
  constructor(root: HTMLElement) {
    const box = h('div', 'names'); root.append(box);
    for (let i = 0; i < 4; i++) {
      const t = h('span'), el = h('p', '', svg(FLAME_MARK, 'burning'), t, svg(ICON.tick)); box.append(el);
      this.els.push(el); this.rows.push(new Txt(t)); this.richly.push(new Flag(el, 'rich'));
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
    const who = this.queue[this.head++ % 64]!; this.rows[slot]!.set(FINISHED_SHOWN[who] ?? ''); this.richly[slot]!.set(this.two[who] === 1);
    // Newest at the bottom: only the order changes, so nothing is measured here.
    for (let i = 0; i < 4; i++) this.els[(slot + 1 + i) % 4]!.style.order = ORDER[i]!;
    replay(this.anims[slot]!);
  }
  clear() { this.head = this.tail; this.seen = 0; for (const a of this.anims) a.finish(); this.age.fill(99); this.two.fill(0); }
}
const ORDER = ['0', '1', '2', '3'];

const MOMENTS = Object.keys(OSMER) as OsmerMoment[];
/** What is said in passing, and may wait for another time. */
const LIGHTLY: ReadonlySet<OsmerMoment> = new Set(['sweep', 'lampRelit', 'summon', 'playerLow']);
/** What whoever keeps the candle says in the fight: under his name, never waiting. */
export class Speech {
  private readonly text: Txt; private readonly anim: Animation; private readonly turn = new Uint8Array(MOMENTS.length);
  /** Set while the naming scene has the words. */
  quiet = false;
  /** ClassId of whoever he is talking to. */
  cls = 0;
  /** AreaId: who is talking. */
  area = 0;
  /** How often the candle here has burned down before tonight. */
  met = 0;
  private left = 0;
  /** A line of his is up. */
  get up() { return this.left > 0; }
  constructor(root: HTMLElement) {
    const t = h('p'), el = h('div', 'speech', t); root.append(el);
    this.text = new Txt(t);
    this.anim = ready(el, [{ opacity: 0 }, { opacity: 1, offset: 0.06, easing: 'linear' }, { opacity: 1, offset: 0.82 }, { opacity: 0 }], { duration: 4200 });
    this.anim.finish();
  }
  /** moment: index in the key order of OSMER. line: which one, or below 0 to take the next. */
  say(moment: number, line: number) {
    const m = MOMENTS[moment]; if (!m || this.quiet || (this.keeps > 0 && LIGHTLY.has(m))) return;
    if (OSMER_IN_ORDER.includes(m)) return;
    // The first thing he says without the wax is said to this one alone.
    const n = this.turn[moment]!, hers = m === 'phase3' ? 1 : 0;
    const who = keeperOf(this.area);
    // Somebody who has been here before is greeted a little as if.
    const again = m === 'enter' && line < 0 && this.met > 0 ? AGAIN_SAYS[this.area] : undefined;
    this.text.set(again ? pickLine(again, this.met - 1 + n) : hers && n === 0 && line < 0 ? who.first[this.cls]! : pickLine(who.says[m], line >= 0 ? line : n - hers));
    this.turn[moment] = n + 1;
    this.left = 4.2; replay(this.anim);
  }
  /** One of the things she has to come often for (data/more.ts): in turn, the first line the first time. */
  more(kind: number) { const l = MORE_SAYS[kind]; if (l === undefined || this.quiet) return; this.line(l[this.told[kind]! % l.length]!); this.told[kind] = this.told[kind]! + 1; this.keeps = 3.4; }
  /** So long nothing that is only said in passing talks over it. */
  private keeps = 0;
  private readonly told = new Uint8Array(MORE_SAYS.length);
  /** Any line, for the scenes. */
  line(s: string) { this.text.set(s); this.left = 4.2; replay(this.anim); }
  frame(dt: number) { if (this.left > 0) this.left -= dt; if (this.keeps > 0) this.keeps -= dt; }
  hold(on: boolean) { if (this.left > 0) { if (on) this.anim.pause(); else this.anim.play(); } }
  clear() { this.quiet = false; this.left = 0; this.turn.fill(0); this.anim.finish(); }
}

/** The first seconds: three lines, one after the other, while the player can already walk. */
export function opening(n: Notices, night: number, cls: number) { for (const l of night > 1 ? NIGHT_OPENINGS[Math.min(night, 8) - 2]! : openingFor(cls)) n.say('', l, 'opening'); }

// ------------------------------------------------------------------------------------------- Hints

const HINT_KEY = 'candlemourn.hints.2', TIMES_KEY = 'candlemourn.hints.times';
/** Nobody reads anything in the speed test or in a picture, so nothing is learned there. */
const PLAYED = !/[?&](bench|still)\b/.test(location.search);
/** These only explain something: they are learned by being read. */
const READ: ReadonlySet<HintId> = new Set<HintId>(['flame', 'sign', 'lowFlame', 'hounds', 'arenaLamps', 'name', 'door', 'doorUse', 'house', 'pennies', 'fullBag', 'strengthen', 'cupboard', 'bundle', 'bundleOnce', 'loose', 'coats', 'trade', 'board', 'remembered', 'register', 'secondNight', 'net', 'arms', 'slates', 'rung', 'ink', 'neighbours', 'geese', 'coalman', 'errand', 'dish', 'goal', 'jobs', 'scale', 'leaf', 'table']);
/** Seconds after the last time something called for it that a hint is still about now. Anything later would be wrong. */
const FRESH: Record<HintId, number> = { chrism: 0.3, wickstep: 3, lowFlame: 0.3, walk: 0.3, reap: 8, sign: 6, lance: 10, lamp: 0.8, arenaLamps: 0.3, hounds: 12, flame: 24, keepsake: 8, dish: 1.5, goal: 30, jobs: 1, table: 1, scale: 1, leaf: 1, panel: 40, censer: 40, name: 8, stand: 12, door: 20, doorUse: 1, house: 1, pennies: 12, fullBag: 6, strengthen: 1, cupboard: 1, bundle: 12, bundleOnce: 25, loose: 30, secondNight: 20, coats: 1, trade: 40, board: 1, remembered: 10, register: 1, net: 3, arms: 3, slates: 9, rung: 4, ink: 5, neighbours: 5, geese: 5, coalman: 6, knock: 0.6, errand: 4, rope: 0.6, farthing: 0.6 };
/** Seconds in which one of those is read, and how often anything is said in all. */
const READ_IN = 2.6, OFTEN = 4;
/** All that is worth saying while Osmer is up. */
const WITH_HIM: ReadonlySet<HintId> = new Set<HintId>(['chrism', 'wickstep', 'lowFlame', 'arenaLamps', 'net', 'arms']);

/**
 * One small paper tag above the candle, shown when it is useful and gone for good once the thing has
 * been done. What has been learned is remembered between visits.
 */
export class Hints {
  private readonly on: Flag; private readonly text: Txt; private readonly key: HTMLElement; private readonly keyOn: Flag;
  private readonly known: Record<HintId, boolean>;
  private readonly wanted: Record<HintId, boolean>;
  /** How often each has been shown, over all visits. */
  private readonly times: Record<HintId, number>;
  /** Seconds each wanted one stays true. */
  private readonly fresh: Record<HintId, number>;
  private now: HintId | '' = ''; private age = 0; private rest = 0; private dirty = false; private walked = 0; private lastX = NaN; private lastZ = NaN;
  constructor(root: HTMLElement) {
    const key = h('kbd', 'lk-key'), text = h('span'), el = h('div', 'hint', key, text); root.append(el);
    this.on = new Flag(el, 'on'); this.text = new Txt(text); this.key = key; this.keyOn = new Flag(key, 'on');
    const none = {} as Record<HintId, boolean>; for (const id of HINT_IDS) none[id] = false;
    const never = {} as Record<HintId, number>; for (const id of HINT_IDS) never[id] = 0;
    this.known = readStored(HINT_KEY, none); this.times = readStored(TIMES_KEY, never); this.wanted = { ...none }; this.fresh = { ...FRESH };
  }
  want(id: HintId) { if (!this.known[id]) { this.wanted[id] = true; this.fresh[id] = FRESH[id]; } }
  get up() { return this.now !== ''; }
  /** Wanted now, and not said often enough yet: what the first light on the floor means goes before the key that gets her away. */
  waits(id: HintId) { return this.wanted[id] && !this.known[id] && this.times[id] < ENOUGH; }
  /** Whether it has had its say for good. */
  learned(id: HintId) { return this.known[id]; }
  done(id: HintId) {
    this.wanted[id] = false;
    if (!this.known[id]) { this.known[id] = true; this.dirty = true; }
    if (this.now === id && this.age > 1) this.drop();
  }
  /** While another page covers everything: the one that is up goes unread, and nothing that waits grows old. */
  still() { if (this.now) { this.on.set(false); this.now = ''; this.rest = 1.2; } }
  forget() { for (const id of HINT_IDS) { this.known[id] = false; this.wanted[id] = false; this.times[id] = 0; } this.dirty = true; this.now = ''; this.on.set(false); this.walked = 0; }
  /** One that only explains is learned once it has stood there long enough to be read, whatever took it away; what is to be done has been said often enough after four times. */
  private drop() {
    const was = this.now;
    this.on.set(false); this.now = ''; this.rest = 1.2;
    if (was !== '' && !this.known[was] && ((READ.has(was) && this.age > READ_IN && was !== 'lowFlame' && was !== 'arenaLamps') || (!URGENT.has(was) && this.times[was] >= OFTEN))) this.done(was);
  }
  private hide = 0; private finished = 0; /** Seconds since the last one went. */ private quiet = 0;
  /** hush: something that matters more is being said. */
  frame(g: Game, dt: number, hush: boolean) {
    const p = g.player, { ps } = g;
    if (p < 0) return;
    const x = Transform.x[p]!, z = Transform.z[p]!;
    if (this.lastX === this.lastX) this.walked += Math.min(1, far(x - this.lastX, z - this.lastZ));
    this.lastX = x; this.lastZ = z;
    const lv = g.level, him = lv.bossPhase > 0;
    // Whoever has fought or lit a lamp has found out how to walk.
    if (this.walked > 4) this.done('walk'); else if (g.time > 1 && lv.kills === 0 && lv.lampsLit === 0 && lv.boss === 0) this.want('walk');
    if (Health.hp[p]! < Health.max[p]! * 0.45 && ps.chrism > 0 && !ps.dead) this.want('chrism');
    if (ps.flame < 12 && this.known.lance) this.want('lowFlame');
    // The Weir's two ways of taking hold of her.
    if (netted()) this.want('net'); else if (held.count > 0) this.want('arms');
    if (lv.finished.length !== this.finished) { this.finished = lv.finished.length; if (this.finished > 1) this.want('name'); }
    if (lv.bossPhase === 2) for (let i = 0; i < lv.arenaLamps.length; i++) if (!lv.arenaLamps[i]!.lit) { this.want('arenaLamps'); break; }
    for (let i = 0; i < HINT_IDS.length; i++) { const id = HINT_IDS[i]!; if (this.wanted[id] && ((this.fresh[id] -= dt) <= 0 || (him && !WITH_HIM.has(id)))) this.wanted[id] = false; }
    if ((g.input.held & (Button.Stand | Button.Move)) === (Button.Stand | Button.Move)) this.done('stand');
    if (this.dirty && (this.hide -= dt) <= 0) { this.dirty = false; this.hide = 2; if (PLAYED) { store(HINT_KEY, this.known); store(TIMES_KEY, this.times); } }
    const now = this.now;
    if (now && (hush || (him && !WITH_HIM.has(now)))) { this.drop(); this.rest = 0.5; return; }
    if (now) {
      this.age += dt; this.quiet = 0;
      // The ones that only explain something teach themselves by being read.
      if (this.age > 7 && READ.has(now)) this.done(now);
      // Gone as soon as it stops being true; the ones about something that just happened may be read to the end.
      else if (this.age > (FRESH[now] < 1 ? 1.2 : 5) && !this.wanted[now]) this.drop();
      else if (this.age > 14) { this.wanted[now] = false; this.drop(); }
      // One that has been read twice already makes room as soon as there is anything else to say.
      else if (this.age > 3 && this.times[now] > ENOUGH && !URGENT.has(now) && nextHint(this.wanted, this.known, this.times) !== now) { this.drop(); this.rest = 0.3; }
      // What hits her pushes nothing aside that is just telling her how not to be hit.
      else if (!URGENT.has(now)) for (let i = 0; i < HINT_IDS.length; i++) { const id = HINT_IDS[i]!; if (URGENT.has(id) && this.wanted[id] && !this.known[id] && !(now === 'sign' && id === 'wickstep')) { this.drop(); this.rest = 0.3; break; } }
      return;
    }
    this.quiet += dt; if ((this.rest -= dt) > 0 || hush) return;
    const id = nextHint(this.wanted, this.known, this.times, this.quiet < BREATH);
    if (id === '') return;
    this.now = id; this.age = 0; this.quiet = 0; this.times[id]++; this.dirty = true;
    const { key } = HINT[id];
    this.keyOn.set(key !== '' && !(pad.used && PAD_HINTS[id])); paintCap(this.key, key); this.text.set(pad.used ? padHint(id, ps.cls) : hintText(id, ps.cls)); // alloc-ok: when a hint comes up
    this.on.set(true);
  }
}
const ON_KEY = ['', '', 'Q', 'W', 'E', 'R', '', ''] as const;
/** Says so when a skill opens. */
export class Learning {
  private readonly had = new Uint8Array(SKILL_COUNT); private started = false;
  frame(g: Game, n: Notices) {
    const u = g.ps.unlocked;
    if (!this.started) { this.started = true; this.had.set(u); return; }
    for (let i = 0; i < u.length; i++) if (u[i] !== this.had[i]) {
      this.had[i] = u[i]!;
      const at = placeOnBar(i), t = ON_KEY[at] ? CLASSES[g.ps.cls]!.skills[at] : undefined;
      if (u[i] && t) n.say(t.learned ?? t.name, `${t.name}, on ${capWord(ON_KEY[at]!)}. ${t.line}`, 'learned');
    }
  }
  reset() { this.started = false; }
}
export const CHRISM_FOUND = UI.chrismFound;
