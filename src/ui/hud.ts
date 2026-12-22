import type { Game } from '../game/game.ts';
import { Health } from '../game/components.ts';
import { SkillId } from '../game/ids.ts';
import { BOSS_PHASES, SKILLS, UI, type SkillId as SkillText } from '../game/text.ts';
import { Candle } from './candle.ts';
import { Flag, Scale, Txt, h, num, onResize, ready, replay, screen, svg } from './dom.ts';
import { ICON } from './icons.ts';
import { skillPicture } from './atlas.ts';
import { pointerOver } from './shell.ts';

/** Level at which each skill opens (docs/DESIGN.md); only used to say so on a shut one. */
const OPENS_AT: Record<number, number> = { [SkillId.Censer]: 2, [SkillId.Snuff]: 3, [SkillId.Vigil]: 4, [SkillId.Dawnfall]: 5 };

interface TileSpec { id: number; key: string; text: SkillText }
const LEFT: TileSpec[] = [
  { id: SkillId.Chrism, key: '1', text: 'chrism' },
  { id: SkillId.Wickstep, key: 'Space', text: 'wickstep' },
  { id: SkillId.Reap, key: 'mouse-left', text: 'reap' },
  { id: SkillId.Lance, key: 'mouse-right', text: 'lance' },
];
const RIGHT: TileSpec[] = [
  { id: SkillId.Censer, key: 'Q', text: 'censer' },
  { id: SkillId.Vigil, key: 'W', text: 'vigil' },
  { id: SkillId.Snuff, key: 'E', text: 'snuff' },
  { id: SkillId.Dawnfall, key: 'R', text: 'dawnfall' },
];
const mouse = (right: boolean) => `<svg viewBox="0 0 20 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2.5" y="1.5" width="15" height="21" rx="7.5"/><path d="M10 2v8M3 10h14"/><path fill="currentColor" stroke="none" d="${right ? 'M10 1.5a7.5 7.5 0 0 1 7.5 7.5v1H10z' : 'M10 1.5A7.5 7.5 0 0 0 2.5 9v1H10z'}"/></svg>`;

/** Whole tenths of a second as text, made once. */
const TENTHS = Array.from({ length: 31 }, (_, i) => (i / 10).toFixed(1));
const secondsLeft = (s: number) => (s >= 3 ? num(Math.ceil(s)) : TENTHS[Math.max(1, Math.ceil(s * 10))]!);

/** One skill: a pointed niche with a picture in it. While it cools, tallow is poured in from below. */
class Tile {
  readonly el: HTMLElement;
  private readonly spec: TileSpec;
  private readonly pour: Scale; private readonly left: Txt; private readonly cost: Txt;
  private readonly cooling: Flag; private readonly poor: Flag; private readonly locked: Flag;
  private readonly shake: Animation; private readonly glint: Animation; private readonly open: Animation;
  private readonly pips: Flag[] = [];
  private wasCooling = false; private wasLocked = -1;

  constructor(spec: TileSpec) {
    this.spec = spec;
    const pour = h('i', 'pour'), left = h('b', 'left'), cost = h('span', 'cost'), glint = h('i', 'glint');
    const picture = h('div', 'picture', skillPicture(spec.text), pour, glint);
    const niche = h('div', 'niche', picture, left);
    const key = h('span', 'key');
    if (spec.key.startsWith('mouse')) key.append(svg(mouse(spec.key === 'mouse-right'))); else key.textContent = spec.key;
    // What it does, on a slip of paper while the pointer rests on it. All of that is CSS.
    const about = h('div', 'about', h('b', '', SKILLS[spec.text].name), h('span', '', SKILLS[spec.text].line));
    this.el = h('div', 'skill', niche, h('div', 'tag', key, cost), about);
    left.dataset['word'] = UI.locked;
    this.el.setAttribute('aria-label', `${SKILLS[spec.text].name}. ${SKILLS[spec.text].line}`);
    if (spec.id === SkillId.Wickstep) {
      const row = h('div', 'pips');
      for (let i = 0; i < 2; i++) { const p = h('i'); row.append(p); this.pips.push(new Flag(p, 'on')); }
      niche.append(row);
    }
    if (spec.id === SkillId.Chrism) this.el.classList.add('chrism');
    this.pour = new Scale(pour, 'y'); this.left = new Txt(left); this.cost = new Txt(cost);
    this.cooling = new Flag(this.el, 'cooling'); this.poor = new Flag(this.el, 'poor'); this.locked = new Flag(this.el, 'locked');
    this.shake = ready(niche, [{ transform: 'none' }, { transform: 'translateX(-.5rem)' }, { transform: 'translateX(.45rem)' }, { transform: 'translateX(-.3rem)' }, { transform: 'translateX(.15rem)' }, { transform: 'none' }], { duration: 260 });
    this.glint = ready(glint, [{ opacity: 0.85, transform: 'translateY(60%)' }, { opacity: 0, transform: 'translateY(-60%)' }], { duration: 380, easing: 'ease-out' });
    this.open = ready(this.el, [{ filter: 'brightness(3.2)', transform: 'translateY(-1.4rem) scale(1.18)' }, { filter: 'brightness(1)', transform: 'none' }], { duration: 900, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }

  deny() { replay(this.shake); }

  frame(g: Game) {
    const { ps } = g, id = this.spec.id, locked = !ps.unlocked[id], cd = ps.cooldown[id]!, max = ps.cooldownMax[id]!;
    this.locked.set(locked);
    if (locked) { this.wasLocked = 1; this.left.set(num(OPENS_AT[id] ?? 0)); this.cost.set(''); this.pour.set(0); this.cooling.set(false); return; }
    if (this.wasLocked === 1) replay(this.open);
    this.wasLocked = 0;
    const steps = id === SkillId.Wickstep, oil = id === SkillId.Chrism;
    if (steps) for (let i = 0; i < this.pips.length; i++) this.pips[i]!.set(i < ps.stepCharges);
    // A skill with charges is only shut while there are none.
    const cooling = cd > 0.02 && (!steps || ps.stepCharges === 0);
    if (this.wasCooling && !cooling) replay(this.glint);
    this.wasCooling = cooling;
    this.cooling.set(cooling);
    this.pour.set(cooling && max > 0 ? 1 - cd / max : 0);
    this.left.set(cooling && cd > 0.4 ? secondsLeft(cd) : '');
    const cost = ps.cost[id]!;
    this.poor.set(oil ? ps.chrism <= 0 : ps.flame + 0.01 < cost);
    this.cost.set(oil ? num(ps.chrism) : cost > 0 ? num(cost) : '');
  }
}

export class Hud {
  readonly el: HTMLElement;
  private readonly tiles: Tile[] = [];
  private readonly byId: (Tile | undefined)[] = [];
  private readonly candle = new Candle({ width: 38, wax: 62, flame: 42, pan: true, pins: true });
  private readonly hp: Txt; private readonly flame: Txt; private readonly level: Txt; private readonly xp: Scale;
  private readonly low: Flag; private readonly edge: HTMLElement; private readonly hurtEdge: Animation;
  private readonly lamps: Flag[] = []; private readonly lampText: Txt; private readonly lampBox: Flag;
  private readonly levelUp: Animation;
  private hurt = 0;
  private lampsLit = -1;

  constructor(root: HTMLElement) {
    const row = (specs: TileSpec[], cls: string) => {
      const r = h('div', `row ${cls}`);
      for (const s of specs) { const t = new Tile(s); this.tiles.push(t); this.byId[s.id] = t; r.append(t.el); }
      return r;
    };
    const hp = h('span', 'hp'), flame = h('span', 'fl'), level = h('span', 'level'), xp = h('i');
    const middle = h('div', 'middle', this.candle.el, h('div', 'figures', hp, h('span', 'sep'), flame));
    this.el = h('div', 'hud', h('div', 'soot'), row(LEFT, 'a'), middle, row(RIGHT, 'b'), h('div', 'xp', xp), level);
    this.el.addEventListener('pointerover', () => pointerOver(2, true)); this.el.addEventListener('pointerleave', () => pointerOver(2, false));
    this.edge = h('div', 'edge');
    const hurt = h('div', 'edge hurt');
    root.append(this.edge, hurt, this.el);
    this.hp = new Txt(hp); this.flame = new Txt(flame); this.level = new Txt(level); this.xp = new Scale(xp, 'x');
    this.low = new Flag(this.edge, 'low');
    this.hurtEdge = ready(hurt, [{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' });
    this.levelUp = ready(level, [{ color: '#fff2cf', transform: 'scale(1.7)' }, { color: '#d9c79f', transform: 'none' }], { duration: 1400, easing: 'cubic-bezier(.2,.8,.2,1)' });

    const text = h('span'), box = h('div', 'lamps');
    for (let i = 0; i < 3; i++) { const s = svg(ICON.lamp); box.append(s); this.lamps.push(new Flag(s, 'lit')); }
    box.append(text); root.append(box);
    this.lampText = new Txt(text); this.lampBox = new Flag(box, 'away');
    const build = () => this.candle.build((screen.hu / 10) * devicePixelRatio);
    build(); onResize(build);
  }

  denied(skill: number) { this.byId[skill]?.deny(); }
  hit(share: number, gentle: boolean) { this.hurt = Math.min(1, 0.4 + share * 3); if (!gentle) replay(this.hurtEdge, Math.max(0, 200 - share * 1000)); }
  levelled() { replay(this.levelUp); }

  frame(g: Game, dt: number) {
    const { ps, level: lv } = g, p = g.player, hp = p >= 0 ? Math.max(0, Health.hp[p]!) : 1, max = p >= 0 ? Math.max(1, Health.max[p]!) : 1;
    this.candle.draw(dt, hp / max, ps.dead ? 0 : ps.flame / Math.max(1, ps.flameMax), this.hurt);
    this.hurt = 0;
    this.hp.set(num(Math.ceil(hp))); this.flame.set(num(Math.floor(ps.flame)));
    this.low.set(hp / max < 0.3 && !ps.dead);
    this.level.set(LEVEL[ps.level] ?? LEVEL[LEVEL.length - 1]!);
    this.xp.set(ps.xpNext > 0 ? ps.xp / ps.xpNext : 1);
    for (let i = 0; i < this.tiles.length; i++) this.tiles[i]!.frame(g);
    if (lv.lampsLit !== this.lampsLit) {
      this.lampsLit = lv.lampsLit;
      for (let i = 0; i < 3; i++) this.lamps[i]!.set(i < lv.lampsLit);
      this.lampText.set(lv.lampsLit <= 0 ? UI.lampsLeft3 : lv.lampsLit === 1 ? UI.lampsLeft2 : lv.lampsLit === 2 ? UI.lampsLeft1 : UI.lampsLeft0);
    }
    this.lampBox.set(lv.boss > 0 || lv.place === 'keeping');
  }
}
const LEVEL = Array.from({ length: 31 }, (_, i) => `${UI.level} ${i}`);

/** Shares of his health at which Osmer changes, for the pins. Change it here if game/enemies does. */
export const BOSS_PINS = [0.68, 0.36] as const;
const TIP = Array.from({ length: 401 }, (_, i) => `translateX(${i / 4}%)`);

/** Osmer's health: one long taper lying on its side, burning down from the right, with a pin at each phase. */
export class BossBar {
  private readonly el: HTMLElement;
  private readonly shown: Flag; private readonly bar: Scale; private readonly soft: Scale; private readonly tip: HTMLElement;
  private readonly phase: Txt; private readonly pins: Flag[] = []; private readonly change: Animation;
  private lag = 1; private lastTip = -1; private handle = 0; private lastPhase = 0;
  constructor(root: HTMLElement) {
    const bar = h('i', 'wax'), soft = h('i', 'soft'), phase = h('span', 'phase');
    this.tip = h('i', 'tip');
    const taper = h('div', 'taper', h('i', 'bed'), soft, bar);
    for (const at of BOSS_PINS) { const pin = h('i', 'pin'); pin.style.left = `${at * 100}%`; taper.append(pin); this.pins.push(new Flag(pin, 'out')); }
    taper.append(h('div', 'run', this.tip));
    this.el = h('div', 'boss', h('div', 'who', h('b', '', UI.bossName), phase), taper);
    root.append(this.el);
    this.phase = new Txt(phase); this.shown = new Flag(this.el, 'on'); this.bar = new Scale(bar, 'x'); this.soft = new Scale(soft, 'x');
    this.change = ready(phase, [{ opacity: 0, letterSpacing: '.5em' }, { opacity: 1, letterSpacing: '.06em' }], { duration: 1600, easing: 'ease-out' });
  }
  frame(g: Game, dt: number) {
    const lv = g.level, e = lv.boss ? g.world.deref(lv.boss) : -1, on = e >= 0 && lv.state === 'playing' && lv.bossPhase > 0;
    this.shown.set(on);
    if (!on) { this.lag = 1; return; }
    if (this.handle !== lv.boss) { this.handle = lv.boss; this.lag = 1; this.lastPhase = 0; }
    if (this.lastPhase !== lv.bossPhase) { this.lastPhase = lv.bossPhase; this.phase.set(BOSS_PHASES[Math.min(2, lv.bossPhase - 1)]!); replay(this.change); }
    const p = Math.max(0, Health.hp[e]! / Math.max(1, Health.max[e]!));
    this.lag = this.lag > p ? Math.max(p, this.lag - dt * (0.05 + (this.lag - p) * 1.6)) : p;
    this.bar.set(p); this.soft.set(this.lag);
    for (let i = 0; i < this.pins.length; i++) this.pins[i]!.set(p < BOSS_PINS[i]!);
    const t = Math.round(p * 400);
    if (t !== this.lastTip) { this.lastTip = t; this.tip.style.transform = TIP[t]!; }
  }
}
