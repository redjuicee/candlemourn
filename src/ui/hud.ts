import { Button, type Game } from '../game/game.ts';
import { NEARLY } from '../engine/moments.ts';
import { mul } from '../game/player/boons.ts';
import { Fighter, Health, Status } from '../game/components.ts';
import { CHRISM, OPENS_AT } from '../game/data/skills.ts';
import { SINS } from '../game/data/eater.ts';
import { AreaId, Bar, ClassId, SkillId } from '../game/ids.ts';
import { sins } from '../game/player/sins.ts';
import { brick } from '../game/systems/brick.ts';
import { DOOR_UI } from '../game/words/doors.ts';
import { has } from '../game/notice/state.ts';
import { WAS_FOR } from '../game/words/notice.ts';
import { kitFor } from '../game/player/kits/index.ts';
import { CLASSES, keeperOf, SKILL_PICTURES, SKILLS, UI, type SkillText } from '../game/text.ts';
import { wordFor } from '../game/words/moments.ts';
import { Candle } from './candle.ts';
import { Flag, Scale, TURN, Txt, h, num, onResize, ready, replay, screen, svg } from './dom.ts';
import { BOSS_PINS } from './look/sizes.ts';
import { hang, setPiece } from './look/smithy.ts';
import { HUD_WORDS as WORDS } from './say.ts';
import { skillPicture, wayPicture } from './atlas.ts';
import { WAYS_TEXT } from '../game/words/ways.ts';
import { burden } from './kits/eater.ts';
import { FACTS, WAY_FACTS } from './kits/index.ts';
import { CompanyFace } from './nights/company.ts';
import { settings } from './settings.ts';
import { pointerOver } from './shell.ts';

/** One place on the bar: the skill that lies on it, its key, and its picture and words. */
interface TileSpec { id: number; at: number; key: string; picture: string; text: SkillText; /** Done the other way (game/ways.ts). */ other: boolean; cls: number }
/** The places left of the candle and right of it, in the order they stand there. */
const LEFT = [Bar.Drink, Bar.Step, Bar.Main, Bar.Second] as const, RIGHT = [Bar.Q, Bar.W, Bar.E, Bar.R] as const;
const KEY = ['mouse-left', 'mouse-right', 'Q', 'W', 'E', 'R', 'Space', '1'] as const;
const specOf = (cls: number, at: number, ways: number): TileSpec => { const text = (ways >> at) & 1 ? WAYS_TEXT[cls]![at] : null; return { id: kitFor(cls).bar[at]!, at, key: KEY[at]!, picture: SKILL_PICTURES[cls]![at]!, text: text ?? (at === Bar.Drink ? SKILLS.chrism : CLASSES[cls]!.skills[at]!), other: !!text, cls }; };
const FLAME = '<svg viewBox="0 0 16 22"><path fill="currentColor" d="M8 0c5 6 7 9 7 13.500a7 7 0 0 1-14 0C1 9 3 6 8 0z"/></svg>';
const mouse = (right: boolean) => `<svg viewBox="0 0 20 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2.5" y="1.5" width="15" height="21" rx="7.5"/><path d="M10 2v8M3 10h14"/><path fill="currentColor" stroke="none" d="${right ? 'M10 1.5a7.5 7.5 0 0 1 7.5 7.5v1H10z' : 'M10 1.5A7.5 7.5 0 0 0 2.5 9v1H10z'}"/></svg>`;

/** Whole tenths of a second as text, made once. */
const TENTHS = Array.from({ length: 31 }, (_, i) => (i / 10).toFixed(1));
const secondsLeft = (s: number) => (s >= 3 ? num(Math.ceil(s)) : TENTHS[Math.max(1, Math.ceil(s * 10))]!);

/** A hand that goes round once while a skill cools. Two half discs turn behind two halves of a window, so it is transforms only. */
class Sweep {
  readonly el: HTMLElement; private readonly r = h('i'); private readonly l = h('i'); private readonly on: Flag; private readonly past: Flag; private last = -1;
  constructor() { this.el = h('div', 'sweep', h('div', 'half r', this.r), h('div', 'half l', this.l)); this.on = new Flag(this.el, 'on'); this.past = new Flag(this.el, 'past'); }
  /** done: 0 just used, 1 ready. */
  set(done: number, on: boolean) {
    this.on.set(on); if (!on) return;
    const a = Math.max(0, Math.min(360, Math.round(done * 360))); if (a === this.last) return; this.last = a;
    this.r.style.transform = TURN[Math.min(180, a)]!; this.l.style.transform = TURN[Math.max(0, a - 180)]!; this.past.set(a > 180);
  }
}

/** One skill: a pointed niche in an iron frame, standing on the beam. Chrism is a flask instead, with its oil in it. */
class Tile {
  readonly el: HTMLElement;
  private readonly spec: TileSpec;
  private readonly sweep = new Sweep(); private readonly left: Txt; private readonly cost: Txt; private readonly oil: Scale | null = null;
  private readonly cooling: Flag; private readonly poor: Flag; private readonly locked: Flag; /** In the Night of the Notice: it is not hers any more. */ private readonly forgot: Flag;
  private readonly shake: Animation; private readonly glint: Animation; private readonly swell: Animation; private readonly open: Animation;
  private readonly pips: Flag[] = []; private readonly pipEls: HTMLElement[] = [];
  private wasCooling = false; private wasLocked = -1;

  constructor(spec: TileSpec, game: () => Game | null) {
    this.spec = spec;
    const flask = spec.id === SkillId.Chrism, left = h('b', 'left'), cost = h('span', 'cost'), glint = h('i', 'glint'), oil = h('i');
    const picture = flask ? h('div', 'oil', oil, this.sweep.el, glint) : h('div', 'picture', spec.other ? wayPicture(spec.cls, spec.at) : skillPicture(spec.picture), this.sweep.el, glint);
    const niche = h('div', 'niche', picture, h('i', 'frame'), left, cost);
    const key = h('span', 'lk-key');
    if (spec.key.startsWith('mouse')) { key.classList.add('mouse'); key.append(svg(mouse(spec.key === 'mouse-right'))); } else key.textContent = spec.key;
    const tip = h('div', 'lk-tip about');
    this.el = h('div', 'skill', niche, h('div', 'tag', key), tip);
    left.dataset['word'] = UI.locked;
    this.el.setAttribute('aria-label', `${spec.text.name}. ${spec.text.line}`);
    // Written afresh each time the pointer comes to rest, so its numbers are tonight's.
    this.el.addEventListener('pointerenter', () => { const g = game(); if (g) about(tip, spec, g); });
    if (spec.at === Bar.Step) {
      const row = h('div', 'pips');
      for (let i = 0; i < 3; i++) { const p = h('i'); row.append(p); this.pipEls.push(p); this.pips.push(new Flag(p, 'on')); }
      niche.append(row);
    }
    if (spec.other) { this.el.classList.add('other'); niche.append(h('i', 'way')); }
    if (flask) { this.el.classList.add('chrism'); this.oil = new Scale(oil, 'y'); }
    this.left = new Txt(left); this.cost = new Txt(cost);
    this.cooling = new Flag(this.el, 'cooling'); this.poor = new Flag(this.el, 'poor'); this.locked = new Flag(this.el, 'locked'); this.forgot = new Flag(this.el, 'forgot');
    this.shake = ready(niche, [{ transform: 'none' }, { transform: 'translateX(-.5rem)' }, { transform: 'translateX(.45rem)' }, { transform: 'translateX(-.3rem)' }, { transform: 'translateX(.15rem)' }, { transform: 'none' }], { duration: 260 });
    this.glint = ready(glint, [{ opacity: 0, transform: 'translateY(45%)' }, { opacity: 0.85, transform: 'none', offset: 0.3 }, { opacity: 0, transform: 'translateY(-45%)' }], { duration: 560, easing: 'ease-out' });
    // The great one swells a little as well.
    this.swell = ready(niche, [{ transform: 'none' }, { transform: 'scale(1.09)', offset: 0.3 }, { transform: 'none' }], { duration: 620, easing: 'ease-in-out' });
    this.open = ready(this.el, [{ opacity: 0.2, transform: 'translateY(-2.4rem) scale(1.3)' }, { opacity: 1, transform: 'none' }], { duration: 900, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }

  deny() { replay(this.shake); }

  frame(g: Game) {
    const { ps } = g, id = this.spec.id, locked = !ps.unlocked[id], cd = ps.cooldown[id]!, max = ps.cooldownMax[id]!;
    this.locked.set(locked); this.forgot.set(this.spec.at !== Bar.Drink && !has(this.spec.at));
    if (locked) { this.wasLocked = 1; this.left.set(num(OPENS_AT[this.spec.at] ?? 0)); this.cost.set(''); this.sweep.set(0, false); this.cooling.set(false); return; }
    if (this.wasLocked === 1) replay(this.open);
    this.wasLocked = 0;
    const steps = this.spec.at === Bar.Step, oil = id === SkillId.Chrism;
    if (steps) for (let i = 0; i < this.pips.length; i++) { this.pips[i]!.set(i < ps.stepCharges); this.pipEls[i]!.hidden = i >= ps.stepChargesMax; }
    // A skill with charges is only shut while there are none.
    const cooling = cd > 0.02 && (!steps || ps.stepCharges === 0);
    if (this.wasCooling && !cooling) { replay(this.glint); if (this.spec.at === Bar.R && !settings.reducedFlashes) replay(this.swell); }
    this.wasCooling = cooling;
    this.cooling.set(cooling);
    this.sweep.set(max > 0 ? 1 - cd / max : 0, cooling);
    const cost = ps.cost[id]!;
    if (oil) { this.left.set(num(ps.chrism)); this.oil!.set(ps.chrism / Math.max(1, ps.chrismMax)); } else this.left.set(cooling && cd > 0.4 ? secondsLeft(cd) : '');
    this.poor.set(oil ? ps.chrism <= 0 : ps.flame + 0.01 < cost);
    this.cost.set(!oil && cost > 0 && !cooling ? num(cost) : '');
  }
}

const KEY_NAME: Record<string, string> = { 'mouse-left': WORDS.leftClick, 'mouse-right': WORDS.rightClick };
/** What a skill does, with real numbers: her power, what she wears, what it costs her now. Runs when the pointer comes, never by the frame. */
function about(el: HTMLElement, spec: TileSpec, g: Game) {
  if (spec.at !== Bar.Drink && !has(spec.at)) { el.replaceChildren(h('p', '', WAS_FOR[spec.cls]![spec.at]!)); return; }
  const { ps } = g, t = spec.text, id = spec.id, p = g.player, power = p >= 0 ? Fighter.power[p] || 1 : 1, hit = (n: number, fire = false) => String(Math.round(n * power * (mul[spec.at] ?? 1) * (fire ? 1 + ps.stats[1]! / 100 : 1))), facts: string[] = [];
  const f = WORDS.facts;
  if (spec.at !== Bar.Drink) facts.push(...((spec.other ? WAY_FACTS : FACTS)[ps.cls]?.[spec.at]?.(g, hit) ?? []));
  if (id === SkillId.Chrism) facts.push(`+${Math.round(CHRISM.heal * (100 + ps.stats[10]!))}% ${f.health}`, `${ps.chrism} / ${ps.chrismMax} ${f.left}`);
  const small: string[] = [], cd = ps.cooldownMax[id]!, cost = ps.cost[id]!;
  if (!ps.unlocked[id]) small.push(`${WORDS.opens} ${OPENS_AT[spec.at] ?? 0}`);
  if (cost > 0) small.push(`${f.costs} ${Math.round(cost)} ${f.flame}`);
  if (cd > 0) small.push(`${Number(cd.toFixed(1))} s ${f.rest}`);
  el.replaceChildren(h('h4', '', t.name, h('span', 'lk-key', KEY_NAME[spec.key] ?? spec.key)), h('p', '', t.line), h('div', 'facts', ...facts.map((x) => h('span', '', x))), ...(small.length ? [h('div', 'facts cool', ...small.map((x) => h('span', '', x)))] : []));
}

/** What is wrong with her just now, and for how much longer; and the hot brick out of a door of the Round, which is the opposite of wrong. */
const AILS = [WORDS.burning, WORDS.slowed, WORDS.stunned, DOOR_UI.hot] as const, KIND = 3;
class Ails {
  private readonly on: Flag[] = []; private readonly bar: Scale[] = []; private readonly full = new Float32Array(AILS.length); private readonly word: Txt[] = [];
  constructor(root: HTMLElement) { const box = h('div', 'ails'); for (const t of AILS) { const i = h('i'), w = h('bdi'), el = h('span', t === DOOR_UI.hot ? 'kind' : '', w, i), word = new Txt(w); word.set(t); this.word.push(word); box.append(el); this.on.push(new Flag(el, 'on')); this.bar.push(new Scale(i, 'x')); } root.append(box); }
  frame(g: Game) {
    const p = g.player; if (p < 0) return; const has = g.world.has(p, Status);
    for (let i = 0; i < AILS.length; i++) {
      const left = i === KIND ? brick.till - g.time : has ? (i === 0 ? (Status.burn[p]! > 0 ? Status.burnUntil[p]! : 0) : i === 1 ? (Status.slow[p]! > 0 && Status.slow[p]! < 1 ? Status.slowUntil[p]! : 0) : Status.stunUntil[p]!) - g.time : 0, on = left > 0.05;
      if (i === 1 && on) this.word[1]!.set(g.run.area === AreaId.Abbey ? WORDS.slowed : WORDS.slowedAtSchool);
      this.on[i]!.set(on); if (!on) { this.full[i] = 0; continue; }
      if (left > this.full[i]!) this.full[i] = left; this.bar[i]!.set(left / this.full[i]!);
    }
  }
}

/** Seconds that what was just lost stays bright before it runs off. */
const HOLD = 0.45;
/** Her health in the left arm of the candle holder, or her Flame in the right: one long pour of wax that ends at the candle. */
class Vital {
  readonly el: HTMLElement; /** Its numbers, which lie over the iron. */ readonly over: HTMLElement;
  private readonly bar: Scale; private readonly soft: Scale; private readonly rim: HTMLElement; private readonly n: Txt; private readonly most: Txt; private readonly flash: Animation; private readonly shake: Animation;
  private readonly tips: readonly string[]; private readonly eager: boolean; private shown = -1; private lag = 1; private wait = 0; private tipAt = -1;
  constructor(cls: string, left: boolean, icon: string) {
    const n = h('b'), most = h('span', 'max'), bar = h('i', 'wax'), soft = h('i', 'soft'), flash = h('i', 'flash'); this.rim = h('i', 'rim');
    const figure = h('div', 'figure', ...(left ? [n, most, svg(icon)] : [svg(icon), n, most]));
    this.el = h('div', `vital ${cls}`, h('i', 'bed'), soft, bar, this.rim, h('i', 'grain'), flash); this.over = h('div', `vital ${cls}`, figure);
    this.bar = new Scale(bar, 'x'); this.soft = new Scale(soft, 'x'); this.n = new Txt(n); this.most = new Txt(most); this.tips = left ? TIP_BACK : TIP; this.eager = left;
    this.flash = ready(flash, [{ opacity: 0.9 }, { opacity: 0 }], { duration: 300, easing: 'ease-out' });
    this.shake = ready(this.el, [{ transform: 'none' }, { transform: 'translateX(-.6rem)' }, { transform: 'translateX(.5rem)' }, { transform: 'translateX(-.3rem)' }, { transform: 'none' }], { duration: 280 });
  }
  /** Something could not be paid for. */
  refuse() { replay(this.shake); replay(this.flash); }
  frame(now: number, max: number, dt: number) {
    const p = Math.max(0, Math.min(1, now / max));
    this.n.set(num(now)); this.most.set(num(max));
    if (this.shown < 0) this.shown = this.lag = p;
    if (p < this.shown - 0.004) { if (this.lag < this.shown) this.lag = this.shown; this.wait = HOLD; if (this.eager && this.shown - p > 0.02) replay(this.flash); }
    // Losing is at once, gaining flows in.
    this.shown = p < this.shown ? p : Math.min(p, this.shown + dt * (0.35 + (p - this.shown) * 5));
    if ((this.wait -= dt) <= 0) this.lag = this.lag > this.shown ? Math.max(this.shown, this.lag - dt * (0.12 + (this.lag - this.shown) * 3.2)) : this.shown;
    this.bar.set(this.shown); this.soft.set(Math.max(this.lag, this.shown));
    const at = Math.round(this.shown * 400); if (at !== this.tipAt) { this.tipAt = at; this.rim.style.transform = this.tips[at]!; }
  }
}
const HEART = '<svg viewBox="0 0 20 22"><path fill="currentColor" d="M5 7.500c0-1.800 10-1.800 10 0V20c0 2-10 2-10 0z"/><path fill="currentColor" d="M10 0c2.600 2.600 2.600 5 0 5.400C7.400 5 7.400 2.600 10 0z"/></svg>';
/** Below this share the bar itself is alarmed. The edges of the picture only close in below NEARLY, with her heart. */
const LOW = 0.35;
/** Seconds a held button must have had no Flame for its skill before that is shown. */
const DRY = 0.3;

export class Hud {
  readonly el: HTMLElement;
  private readonly tiles: Tile[] = [];
  private readonly byId: (Tile | undefined)[] = [];
  private readonly candle = new Candle({ width: 44, wax: 82, flame: 50, pan: true, pins: true });
  private readonly health = new Vital('health', true, HEART); private readonly fire = new Vital('fire', false, FLAME);
  private readonly level: Txt; private readonly xp: Scale; private readonly tip: HTMLElement;
  private readonly bowl = new Bowl(); private readonly along = new CompanyFace(); private readonly laden: Flag; private readonly low: Flag; private readonly crowd: Txt; private readonly said: Animation; private readonly lowHud: Flag; private readonly dim: Flag; private readonly edge: HTMLElement; private readonly hurtEdge: Animation;
  private readonly levelUp: Animation; private readonly pennies: Txt; private readonly pay: Animation; private readonly ails: Ails;
  private hurt = 0; private g: Game | null = null; private purse = -1; private owed = 0; private dry = 0; private tipAt = -1;
  /** Settles when the ironwork is there. */
  painted: Promise<unknown> = Promise.resolve();

  /** The two halves of the bar, and what lays a class's skills on them. */
  private readonly rows: HTMLElement[]; private readonly fill: (cls: number, ways: number) => void; private cls = -1; private ways = 0;

  constructor(root: HTMLElement, cls = 0) {
    const game = () => this.g;
    this.rows = [h('div', 'row a'), h('div', 'row b')];
    this.fill = (cls, ways) => {
      this.cls = cls; this.ways = ways; this.tiles.length = 0; this.byId.length = 0;
      [LEFT, RIGHT].forEach((places, n) => this.rows[n]!.replaceChildren(...places.map((at) => { const s = specOf(cls, at, ways), t = new Tile(s, game); this.tiles.push(t); this.byId[s.id] = t; return t.el; })));
    };
    this.fill(cls, 0);
    const level = h('b'), xp = h('i', 'fill'), pennies = h('b');
    this.tip = h('i', 'wick');
    const seal = h('div', 'seal', level), purse = h('div', 'purse', h('i'), pennies), beam = h('div', 'beam'), arms = h('div', 'arms');
    this.el = h('div', 'hud', h('div', 'soot'), beam, h('div', 'xp', xp, this.tip), ...this.rows, this.health.el, this.fire.el, arms, this.health.over, this.fire.over, h('div', 'middle', this.candle.el), seal, purse);
    seal.title = UI.level; purse.title = WORDS.pennies;
    this.el.addEventListener('pointerover', () => pointerOver(2, true)); this.el.addEventListener('pointerleave', () => pointerOver(2, false));
    this.edge = h('div', 'edge');
    const hurt = h('div', 'edge hurt');
    const crowd = h('p', 'crowd'); this.crowd = new Txt(crowd);
    const laden = h('div', 'edge laden'); this.laden = new Flag(laden, 'on'); this.el.append(this.bowl.el, this.along.el);
    root.append(this.edge, laden, hurt, this.el, crowd);
    this.said = ready(crowd, [{ opacity: 0 }, { opacity: 1, offset: 0.12, easing: 'linear' }, { opacity: 1, offset: 0.72 }, { opacity: 0 }], { duration: 3400 });
    this.ails = new Ails(this.el);
    this.level = new Txt(level); this.xp = new Scale(xp, 'x'); this.pennies = new Txt(pennies);
    this.low = new Flag(this.edge, 'low'); this.lowHud = new Flag(this.el, 'low'); this.dim = new Flag(this.el, 'dim');
    this.hurtEdge = ready(hurt, [{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' });
    this.levelUp = ready(seal, [{ opacity: 1, transform: 'scale(1.9)' }, { opacity: 1, transform: 'none' }], { duration: 1400, easing: 'cubic-bezier(.2,.8,.2,1)' });
    this.pay = ready(purse, [{ transform: 'translateY(-.5rem) scale(1.12)' }, { transform: 'none' }], { duration: 320, easing: 'ease-out' });
    let built = 0;
    const build = () => {
      const k = Math.min(2.4, (screen.hu / 10) * devicePixelRatio); this.candle.build((screen.hu / 10) * devicePixelRatio);
      if (Math.abs(k - built) < 0.03) return; built = k;
      this.painted = Promise.all([hang(beam, 'beam', k), hang(arms, 'arms', k), setPiece('--hud-niche', k), setPiece('--hud-flask', k), setPiece('--hud-oil', k)]);
    };
    build(); onResize(build);
  }

  denied(skill: number) { this.byId[skill]?.deny(); const g = this.g; if (g && skill !== SkillId.Chrism && g.ps.unlocked[skill] && g.ps.flame + 0.01 < g.ps.cost[skill]!) this.fire.refuse(); }
  hit(share: number, gentle: boolean) { this.hurt = Math.min(1, 0.4 + share * 3); if (!gentle) replay(this.hurtEdge, Math.max(0, 200 - share * 1000)); }
  /** Many went at once. Fewer than eight need no word. */
  many(n: number, turn: number) { const s = wordFor(n, turn); if (s === '') return; this.crowd.set(s); replay(this.said); }
  levelled() { replay(this.levelUp); }

  frame(g: Game, dt: number) {
    this.g = g;
    let ways = 0; for (let at = 0; at < g.ps.way.length; at++) ways |= g.ps.way[at]! << at;
    if (g.ps.cls !== this.cls || ways !== this.ways) this.fill(g.ps.cls, ways);
    const { ps } = g, p = g.player, hp = p >= 0 ? Math.max(0, Health.hp[p]!) : 1, max = p >= 0 ? Math.max(1, Health.max[p]!) : 1, burn = ps.flame / Math.max(1, ps.flameMax);
    this.candle.draw(dt, hp / max, ps.dead ? 0 : burn, this.hurt);
    this.hurt = 0;
    this.health.frame(Math.ceil(hp), max, dt); this.fire.frame(Math.floor(ps.flame), Math.max(1, ps.flameMax), dt);
    const low = hp / max < LOW && !ps.dead; this.low.set(hp / max < NEARLY && !ps.dead && p >= 0); this.lowHud.set(low); this.dim.set(burn < 0.16);
    this.level.set(num(ps.level));
    const x = ps.xpNext > 0 ? Math.min(1, ps.xp / ps.xpNext) : 1, at = Math.round(x * 400); this.xp.set(x);
    if (at !== this.tipAt) { this.tipAt = at; this.tip.style.transform = TIP[at]!; }
    // Pennies count up one after the other rather than jump.
    if (this.purse < 0 || ps.pennies < this.purse) { this.purse = ps.pennies; this.pennies.set(num(ps.pennies)); }
    else if (this.purse < ps.pennies && (this.owed += dt) > 0.05) { if (this.owed > 0.2) replay(this.pay); this.owed = 0; this.purse += Math.max(1, Math.ceil((ps.pennies - this.purse) / 6)); this.pennies.set(num(this.purse)); }
    const eats = ps.cls === ClassId.Eater; this.bowl.frame(eats); this.laden.set(eats && !ps.dead && sins.count >= SINS.heavy);
    this.ails.frame(g); this.along.frame(g);
    // A held right button that has run dry: the Flame trembles once, for the simulation only answers a press.
    const right = kitFor(ps.cls).bar[Bar.Second]!, short = (g.input.held & Button.Second) !== 0 && !ps.dead && !g.home.inside && ps.unlocked[right] === 1 && ps.flame < ps.cost[right]!;
    if (!short) this.dry = 0; else if (this.dry < DRY && (this.dry += dt) >= DRY) this.fire.refuse();
    for (let i = 0; i < this.tiles.length; i++) this.tiles[i]!.frame(g);
  }
}

/** The Sin-Eater's bowl, over the right end of the beam: twelve small stones, and it is dark to the brim when they are all in. */
class Bowl {
  readonly el: HTMLElement; private readonly shown: Flag; private readonly heavy: Flag; private readonly deep: Scale; private readonly n: Txt; private readonly does: Txt; private readonly kept: Flag; private last = 0; private readonly gulp: Animation;
  constructor() {
    const deep = h('i', 'deep'), n = h('b'), does = h('em'); this.deep = new Scale(deep, 'y'); this.n = new Txt(n); this.does = new Txt(does);
    const dish = h('div', 'maple', deep, h('i', 'lip')); this.el = h('div', 'bowl', dish, n, does); this.el.title = WORDS.sins;
    this.shown = new Flag(this.el, 'on'); this.heavy = new Flag(this.el, 'heavy'); this.kept = new Flag(this.el, 'kept');
    this.gulp = ready(dish, [{ transform: 'scale(1.16)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
  }
  frame(on: boolean) {
    this.shown.set(on); if (!on) return;
    const { count } = sins; if (count > this.last) replay(this.gulp); this.last = count;
    this.deep.set(count / SINS.most); this.n.set(num(count)); this.does.set(BURDENS[count]!); this.heavy.set(count >= SINS.heavy); this.kept.set(sins.headUntil > 0);
  }
}
const BURDENS = Array.from({ length: SINS.most + 1 }, (_, n) => (n ? burden(n) : ''));

const TIP = Array.from({ length: 401 }, (_, i) => `translateX(${i / 4}%)`), TIP_BACK = Array.from({ length: 401 }, (_, i) => `translateX(${-i / 4}%)`);

/** The health of whoever keeps the candle: one long taper lying on its side, burning down from the right, with a pin at each phase. */
export class BossBar {
  private readonly el: HTMLElement;
  private readonly shown: Flag; private readonly bar: Scale; private readonly soft: Scale; private readonly tip: HTMLElement;
  private readonly phase: Txt; private readonly name: Txt; private readonly pins: Flag[] = []; private readonly change: Animation;
  /** Settles when its iron is there. */
  painted: Promise<void> = Promise.resolve();
  private lag = 1; private lastTip = -1; private handle = 0; private lastPhase = 0;
  constructor(root: HTMLElement) {
    const bar = h('i', 'wax'), soft = h('i', 'soft'), phase = h('span', 'phase'), name = h('b'); this.name = new Txt(name);
    this.tip = h('i', 'wick');
    const trough = h('div', 'trough'), taper = h('div', 'taper', h('i', 'bed'), soft, bar);
    for (const at of BOSS_PINS) { const pin = h('i', 'pin'); pin.style.left = `${at * 100}%`; taper.append(pin); this.pins.push(new Flag(pin, 'out')); }
    this.el = h('div', 'boss', h('div', 'who', name, h('i', 'lk-rule'), phase), h('div', 'bench', taper, trough, h('div', 'taper over', h('div', 'run', this.tip))));
    root.append(this.el);
    let built = 0; const build = () => { const k = Math.min(2, screen.unit * devicePixelRatio); if (Math.abs(k - built) > 0.05) { built = k; this.painted = hang(trough, 'trough', k); } }; build(); onResize(build);
    this.phase = new Txt(phase); this.shown = new Flag(this.el, 'on'); this.bar = new Scale(bar, 'x'); this.soft = new Scale(soft, 'x');
    this.change = ready(phase, [{ opacity: 0, letterSpacing: '.5em' }, { opacity: 1, letterSpacing: '.06em' }], { duration: 1600, easing: 'ease-out' });
  }
  frame(g: Game, dt: number) {
    const lv = g.level, e = lv.boss ? g.world.deref(lv.boss) : -1, on = e >= 0 && lv.state === 'playing' && lv.bossPhase > 0;
    this.shown.set(on);
    if (!on) { this.lag = 1; return; }
    if (this.handle !== lv.boss) { this.handle = lv.boss; this.lag = 1; this.lastPhase = 0; this.name.set(keeperOf(g.run.area).name); }
    if (this.lastPhase !== lv.bossPhase) { this.lastPhase = lv.bossPhase; this.phase.set(keeperOf(g.run.area).phases[Math.min(2, lv.bossPhase - 1)]!); replay(this.change); }
    const p = Math.max(0, Health.hp[e]! / Math.max(1, Health.max[e]!));
    this.lag = this.lag > p ? Math.max(p, this.lag - dt * (0.05 + (this.lag - p) * 1.6)) : p;
    this.bar.set(p); this.soft.set(this.lag);
    for (let i = 0; i < this.pins.length; i++) this.pins[i]!.set(p < BOSS_PINS[i]!);
    const t = Math.round(p * 400);
    if (t !== this.lastTip) { this.lastTip = t; this.tip.style.transform = TIP[t]!; }
  }
}
