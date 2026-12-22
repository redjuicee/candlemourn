import type { Game } from '../game/game.ts';
import { Fighter, Health, Status } from '../game/components.ts';
import { CENSER, CHRISM, DAWNFALL, LANCE, REAP, SNUFF, VIGIL, WICKSTEP } from '../game/data/skills.ts';
import { saturate, smooth } from '../core/math.ts';
import { SkillId } from '../game/ids.ts';
import { BOSS_PHASES, SKILLS, UI, type SkillId as SkillText } from '../game/text.ts';
import { Candle } from './candle.ts';
import { Flag, Scale, Txt, h, num, onResize, ready, replay, screen, svg } from './dom.ts';
import { Metal, bar, blob, box, cutBox, disc, drips, lancet, relief, setPicture } from './look/forge.ts';
import { HUD_WORDS as WORDS } from './say.ts';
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
const FLAME = '<svg viewBox="0 0 16 22"><path fill="currentColor" d="M8 0c5 6 7 9 7 13.500a7 7 0 0 1-14 0C1 9 3 6 8 0z"/></svg>';
const mouse = (right: boolean) => `<svg viewBox="0 0 20 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2.5" y="1.5" width="15" height="21" rx="7.5"/><path d="M10 2v8M3 10h14"/><path fill="currentColor" stroke="none" d="${right ? 'M10 1.5a7.5 7.5 0 0 1 7.5 7.5v1H10z' : 'M10 1.5A7.5 7.5 0 0 0 2.5 9v1H10z'}"/></svg>`;

/** Whole tenths of a second as text, made once. */
const TENTHS = Array.from({ length: 31 }, (_, i) => (i / 10).toFixed(1));
const secondsLeft = (s: number) => (s >= 3 ? num(Math.ceil(s)) : TENTHS[Math.max(1, Math.ceil(s * 10))]!);

const turn = Array.from({ length: 181 }, (_, i) => `rotate(${i}deg)`);
/** A hand that goes round once while a skill cools. Two half discs turn behind two halves of a window, so it is transforms only. */
class Sweep {
  readonly el: HTMLElement; private readonly r = h('i'); private readonly l = h('i'); private readonly on: Flag; private readonly past: Flag; private last = -1;
  constructor() { this.el = h('div', 'sweep', h('div', 'half r', this.r), h('div', 'half l', this.l)); this.on = new Flag(this.el, 'on'); this.past = new Flag(this.el, 'past'); }
  /** done: 0 just used, 1 ready. */
  set(done: number, on: boolean) {
    this.on.set(on); if (!on) return;
    const a = Math.max(0, Math.min(360, Math.round(done * 360))); if (a === this.last) return; this.last = a;
    this.r.style.transform = turn[Math.min(180, a)]!; this.l.style.transform = turn[Math.max(0, a - 180)]!; this.past.set(a > 180);
  }
}

/** One skill: a pointed niche in an iron frame, standing on the beam. Chrism is a flask instead, with its oil in it. */
class Tile {
  readonly el: HTMLElement;
  private readonly spec: TileSpec;
  private readonly sweep = new Sweep(); private readonly left: Txt; private readonly cost: Txt; private readonly oil: Scale | null = null;
  private readonly cooling: Flag; private readonly poor: Flag; private readonly locked: Flag;
  private readonly shake: Animation; private readonly glint: Animation; private readonly open: Animation;
  private readonly pips: Flag[] = [];
  private wasCooling = false; private wasLocked = -1;

  constructor(spec: TileSpec, game: () => Game | null) {
    this.spec = spec;
    const flask = spec.id === SkillId.Chrism, left = h('b', 'left'), cost = h('span', 'cost'), glint = h('i', 'glint'), oil = h('i');
    const picture = flask ? h('div', 'oil', oil, this.sweep.el, glint) : h('div', 'picture', skillPicture(spec.text), this.sweep.el, glint);
    const niche = h('div', 'niche', picture, h('i', 'frame'), left);
    const key = h('span', 'lk-key');
    if (spec.key.startsWith('mouse')) { key.classList.add('mouse'); key.append(svg(mouse(spec.key === 'mouse-right'))); } else key.textContent = spec.key;
    const tip = h('div', 'lk-tip about');
    this.el = h('div', 'skill', niche, h('div', 'tag', key, cost), tip);
    left.dataset['word'] = UI.locked;
    this.el.setAttribute('aria-label', `${SKILLS[spec.text].name}. ${SKILLS[spec.text].line}`);
    // Written afresh each time the pointer comes to rest, so its numbers are tonight's.
    this.el.addEventListener('pointerenter', () => { const g = game(); if (g) about(tip, spec, g); });
    if (spec.id === SkillId.Wickstep) {
      const row = h('div', 'pips');
      for (let i = 0; i < 2; i++) { const p = h('i'); row.append(p); this.pips.push(new Flag(p, 'on')); }
      niche.append(row);
    }
    if (flask) { this.el.classList.add('chrism'); this.oil = new Scale(oil, 'y'); }
    this.left = new Txt(left); this.cost = new Txt(cost);
    this.cooling = new Flag(this.el, 'cooling'); this.poor = new Flag(this.el, 'poor'); this.locked = new Flag(this.el, 'locked');
    this.shake = ready(niche, [{ transform: 'none' }, { transform: 'translateX(-.5rem)' }, { transform: 'translateX(.45rem)' }, { transform: 'translateX(-.3rem)' }, { transform: 'translateX(.15rem)' }, { transform: 'none' }], { duration: 260 });
    this.glint = ready(glint, [{ opacity: 0.95, transform: 'translateY(70%)' }, { opacity: 0, transform: 'translateY(-70%)' }], { duration: 460, easing: 'ease-out' });
    this.open = ready(this.el, [{ opacity: 0.2, transform: 'translateY(-2.4rem) scale(1.3)' }, { opacity: 1, transform: 'none' }], { duration: 900, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }

  deny() { replay(this.shake); }

  frame(g: Game) {
    const { ps } = g, id = this.spec.id, locked = !ps.unlocked[id], cd = ps.cooldown[id]!, max = ps.cooldownMax[id]!;
    this.locked.set(locked);
    if (locked) { this.wasLocked = 1; this.left.set(num(OPENS_AT[id] ?? 0)); this.cost.set(''); this.sweep.set(0, false); this.cooling.set(false); return; }
    if (this.wasLocked === 1) replay(this.open);
    this.wasLocked = 0;
    const steps = id === SkillId.Wickstep, oil = id === SkillId.Chrism;
    if (steps) for (let i = 0; i < this.pips.length; i++) this.pips[i]!.set(i < ps.stepCharges);
    // A skill with charges is only shut while there are none.
    const cooling = cd > 0.02 && (!steps || ps.stepCharges === 0);
    if (this.wasCooling && !cooling) replay(this.glint);
    this.wasCooling = cooling;
    this.cooling.set(cooling);
    this.sweep.set(max > 0 ? 1 - cd / max : 0, cooling);
    const cost = ps.cost[id]!;
    if (oil) { this.left.set(num(ps.chrism)); this.oil!.set(ps.chrism / Math.max(1, ps.chrismMax)); } else this.left.set(cooling && cd > 0.4 ? secondsLeft(cd) : '');
    this.poor.set(oil ? ps.chrism <= 0 : ps.flame + 0.01 < cost);
    this.cost.set(!oil && cost > 0 ? num(cost) : '');
  }
}

const KEY_NAME: Record<string, string> = { 'mouse-left': WORDS.leftClick, 'mouse-right': WORDS.rightClick };
/** What a skill does, with real numbers: her power, what she wears, what it costs her now. Runs when the pointer comes, never by the frame. */
function about(el: HTMLElement, spec: TileSpec, g: Game) {
  const { ps } = g, t = SKILLS[spec.text], id = spec.id, p = g.player, power = p >= 0 ? Fighter.power[p] || 1 : 1, hit = (n: number, fire = false) => String(Math.round(n * power * (fire ? 1 + ps.stats[1]! / 100 : 1))), facts: string[] = [];
  const f = WORDS.facts;
  if (id === SkillId.Reap) facts.push(`${hit(REAP.damage[0]!)}, ${hit(REAP.damage[1]!)}, ${hit(REAP.damage[2]!)} ${f.damage}`, `+${REAP.flame} ${f.flame}`);
  if (id === SkillId.Lance) facts.push(`${hit(LANCE.damage)} ${f.damage}`, `${hit(LANCE.burnDps * LANCE.burnFor, true)} ${f.burn} ${LANCE.burnFor} s`);
  if (id === SkillId.Censer) facts.push(`${hit(CENSER.damage, true)} ${f.turn}`, `${CENSER.perSecond} ${f.held}`);
  if (id === SkillId.Vigil) facts.push(`${hit(VIGIL.dps, true)} ${f.second}`, `${f.stands} ${VIGIL.life} s`);
  if (id === SkillId.Snuff) facts.push(`${hit(SNUFF.damage)} ${f.damage}`, `${f.finishes} ${Math.round(SNUFF.finish * 100)}%`);
  if (id === SkillId.Dawnfall) facts.push(`${hit(DAWNFALL.damagePerFlame * Math.max(DAWNFALL.least, ps.flame), true)} ${f.damage}`, `${f.least} ${DAWNFALL.least} ${f.flame}`);
  if (id === SkillId.Wickstep) facts.push(`${WICKSTEP.length} m`, `${ps.stepChargesMax} ${f.steps}`);
  if (id === SkillId.Chrism) facts.push(`+${Math.round(CHRISM.heal * (100 + ps.stats[10]!))}% ${f.health}`, `${ps.chrism} / ${ps.chrismMax} ${f.left}`);
  const small: string[] = [], cd = ps.cooldownMax[id]!, cost = ps.cost[id]!;
  if (!ps.unlocked[id]) small.push(`${WORDS.opens} ${OPENS_AT[id] ?? 0}`);
  if (cost > 0) small.push(`${f.costs} ${Math.round(cost)} ${f.flame}`);
  if (cd > 0) small.push(`${Number(cd.toFixed(1))} s ${f.rest}`);
  el.replaceChildren(h('h4', '', t.name, h('span', 'lk-key', KEY_NAME[spec.key] ?? spec.key)), h('p', '', t.line), h('div', 'facts', ...facts.map((x) => h('span', '', x))), ...(small.length ? [h('div', 'facts cool', ...small.map((x) => h('span', '', x)))] : []));
}

/** What is wrong with her just now, and for how much longer. */
const AILS = [WORDS.burning, WORDS.slowed, WORDS.stunned] as const;
class Ails {
  private readonly on: Flag[] = []; private readonly bar: Scale[] = []; private readonly full = new Float32Array(3);
  constructor(root: HTMLElement) { const box = h('div', 'ails'); for (const t of AILS) { const i = h('i'), el = h('span', '', t, i); box.append(el); this.on.push(new Flag(el, 'on')); this.bar.push(new Scale(i, 'x')); } root.append(box); }
  frame(g: Game) {
    const p = g.player; if (p < 0) return; const has = g.world.has(p, Status);
    for (let i = 0; i < 3; i++) {
      const left = has ? (i === 0 ? (Status.burn[p]! > 0 ? Status.burnUntil[p]! : 0) : i === 1 ? (Status.slow[p]! > 0 && Status.slow[p]! < 1 ? Status.slowUntil[p]! : 0) : Status.stunUntil[p]!) - g.time : 0, on = left > 0.05;
      this.on[i]!.set(on); if (!on) { this.full[i] = 0; continue; }
      if (left > this.full[i]!) this.full[i] = left; this.bar[i]!.set(left / this.full[i]!);
    }
  }
}

export class Hud {
  readonly el: HTMLElement;
  private readonly tiles: Tile[] = [];
  private readonly byId: (Tile | undefined)[] = [];
  private readonly candle = new Candle({ width: 44, wax: 82, flame: 50, pan: true, pins: true });
  private readonly hp: Txt; private readonly hpMax: Txt; private readonly flame: Txt; private readonly level: Txt; private readonly xp: Scale; private readonly tip: HTMLElement;
  private readonly low: Flag; private readonly lowHud: Flag; private readonly dim: Flag; private readonly edge: HTMLElement; private readonly hurtEdge: Animation;
  private readonly levelUp: Animation; private readonly pennies: Txt; private readonly pay: Animation; private readonly ails: Ails;
  private hurt = 0; private g: Game | null = null; private purse = -1; private owed = 0; private tipAt = -1;

  constructor(root: HTMLElement) {
    const game = () => this.g;
    const row = (specs: TileSpec[], cls: string) => {
      const r = h('div', `row ${cls}`);
      for (const s of specs) { const t = new Tile(s, game); this.tiles.push(t); this.byId[s.id] = t; r.append(t.el); }
      return r;
    };
    const hp = h('b', 'hp'), hpMax = h('span', 'max'), flame = h('b', 'fl'), level = h('b'), xp = h('i', 'fill'), pennies = h('b');
    this.tip = h('i', 'tip');
    const seal = h('div', 'seal', level), purse = h('div', 'purse', pennies), beam = h('div', 'beam');
    const middle = h('div', 'middle', this.candle.el, h('div', 'figures', h('span', 'a', hp, hpMax), h('span', 'b', flame, svg(FLAME))));
    this.el = h('div', 'hud', h('div', 'soot'), beam, h('div', 'xp', xp, this.tip), row(LEFT, 'a'), middle, row(RIGHT, 'b'), seal, purse);
    seal.title = UI.level; purse.title = WORDS.pennies;
    this.el.addEventListener('pointerover', () => pointerOver(2, true)); this.el.addEventListener('pointerleave', () => pointerOver(2, false));
    this.edge = h('div', 'edge');
    const hurt = h('div', 'edge hurt');
    root.append(this.edge, hurt, this.el);
    this.ails = new Ails(this.el);
    this.hp = new Txt(hp); this.hpMax = new Txt(hpMax); this.flame = new Txt(flame); this.level = new Txt(level); this.xp = new Scale(xp, 'x'); this.pennies = new Txt(pennies);
    this.low = new Flag(this.edge, 'low'); this.lowHud = new Flag(this.el, 'low'); this.dim = new Flag(this.el, 'dim');
    this.hurtEdge = ready(hurt, [{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' });
    this.levelUp = ready(seal, [{ opacity: 1, transform: 'scale(1.9)' }, { opacity: 1, transform: 'none' }], { duration: 1400, easing: 'cubic-bezier(.2,.8,.2,1)' });
    this.pay = ready(purse, [{ transform: 'translateY(-.5rem) scale(1.12)' }, { transform: 'none' }], { duration: 320, easing: 'ease-out' });
    let built = 0;
    const build = () => {
      const k = Math.min(2.4, (screen.hu / 10) * devicePixelRatio); this.candle.build((screen.hu / 10) * devicePixelRatio);
      if (Math.abs(k - built) < 0.03) return; built = k;
      beam.replaceChildren(paintBeam(k)); void setPicture('--hud-niche', paintNiche(k)); paintFlask(k);
    };
    build(); onResize(build);
  }

  denied(skill: number) { this.byId[skill]?.deny(); }
  hit(share: number, gentle: boolean) { this.hurt = Math.min(1, 0.4 + share * 3); if (!gentle) replay(this.hurtEdge, Math.max(0, 200 - share * 1000)); }
  levelled() { replay(this.levelUp); }

  frame(g: Game, dt: number) {
    this.g = g;
    const { ps } = g, p = g.player, hp = p >= 0 ? Math.max(0, Health.hp[p]!) : 1, max = p >= 0 ? Math.max(1, Health.max[p]!) : 1, burn = ps.flame / Math.max(1, ps.flameMax);
    this.candle.draw(dt, hp / max, ps.dead ? 0 : burn, this.hurt);
    this.hurt = 0;
    this.hp.set(num(Math.ceil(hp))); this.hpMax.set(num(max)); this.flame.set(num(Math.floor(ps.flame)));
    const low = hp / max < 0.3 && !ps.dead; this.low.set(low); this.lowHud.set(low); this.dim.set(burn < 0.16);
    this.level.set(num(ps.level));
    const x = ps.xpNext > 0 ? Math.min(1, ps.xp / ps.xpNext) : 1, at = Math.round(x * 400); this.xp.set(x);
    if (at !== this.tipAt) { this.tipAt = at; this.tip.style.transform = TIP[at]!; }
    // Pennies count up one after the other rather than jump.
    if (this.purse < 0 || ps.pennies < this.purse) { this.purse = ps.pennies; this.pennies.set(num(ps.pennies)); }
    else if (this.purse < ps.pennies && (this.owed += dt) > 0.05) { if (this.owed > 0.2) replay(this.pay); this.owed = 0; this.purse += Math.max(1, Math.ceil((ps.pennies - this.purse) / 6)); this.pennies.set(num(this.purse)); }
    this.ails.frame(g);
    for (let i = 0; i < this.tiles.length; i++) this.tiles[i]!.frame(g);
  }
}

// ------------------------------------------------------------------ the ironwork, painted once for each size
const BEAM_W = 1000, BEAM_H = 100;
/** The beam everything stands on: a forged rail with a moulded lip, a groove for the thread of wax, a plate in the middle, and a curl at each end. */
function paintBeam(k: number) {
  return relief(BEAM_W, BEAM_H, k, (x, y, o) => {
    const cx = x - BEAM_W / 2, ax = Math.abs(cx); let t = 0, m: number = Metal.Iron, a = 0;
    if (ax < 452 && y > 30 && y < 92) { a = 1; t = 2 + bar(y, 34, 4.5, 4) + bar(y, 87, 5, 4) + 0.8 * smooth(38, 42, y); }
    // The curl: a bar wound round itself, getting thinner.
    const sx = ax - 455, sy = y - 61, r = Math.hypot(sx, sy);
    if (r < 32 && ax > 430) { const w = Math.atan2(sy, sx) / 6.2832 + 0.25, turnAt = Math.ceil((30 - r) / 11 + w - 1) , R = 27 - (turnAt - w) * 11, q = bar(r, R, 4.4, 4.6); if (q > 0 && R > 3) { t = Math.max(t, 1.5 + q); a = 1; } if (r < 5) { t = 4 + blob(sx, sy, 5, 3); a = 1; m = Metal.Brass; } if (a === 1 && ax > 452 && q === 0 && r >= 5) a = 0; }
    // Straps with nails where each niche stands.
    for (let i = 0; i < 4; i++) { const s = 126 + i * 87; const q = Math.abs(ax - s); if (q < 7 && y > 28 && y < 93) { t = Math.max(t, 6.2 + bar(q, 0, 7, 1.4)); const n = Math.max(blob(ax - s, y - 46, 3.6, 2.4), blob(ax - s, y - 60, 0.1)); if (n > 0) t = 8 + n; } }
    // The plate under the candle.
    const d = cutBox(cx, y - 58.5, 90, 39, 14);
    if (d > -0.5) { const e = Math.min(1, d + 0.5); if (d > 0) { t = 5 + bar(d, 3.6, 3.6, 3.6) + bar(d, 9.5, 1.3, 1.2) - 1.6 * smooth(10, 15, d); m = d < 7.4 ? Metal.Brass : Metal.Iron; a = Math.max(a, e); } }
    // The groove, straight through everything.
    if (ax < 446 && y > 72 && y < 82) t -= 3.4 * Math.sqrt(1 - ((y - 77) / 5) ** 2);
    // Tonight's wax, and older nights'.
    if (ax < 450) { const w = drips(x, y - (ax < 88 ? 20 : 29), BEAM_W, ax < 88 ? 14 : 34, 3); if (w > 0.4) { t = Math.max(t, 5.5) + w; m = Metal.Wax; a = 1; } }
    o[0] = t; o[1] = m; o[2] = a;
  }, { warm: 0.6, beaten: 0.75 });
}
const NW = 78, NH = 96;
function paintNiche(k: number) {
  return relief(NW, NH, k, (x, y, o) => {
    const cx = x - NW / 2, d = lancet(cx, y - 1, NW / 2 - 1, NH - 2, 44); if (d < -0.5) return;
    let t = Math.max(bar(d, 4, 4, 4.4), bar(d, 9.6, 1.5, 1.4)), m: number = d > 8 ? Metal.Brass : Metal.Iron;
    // A nail at the head and one at each shoulder; a foot on both sides.
    const n = Math.max(blob(cx, y - 8, 4.4, 3), blob(Math.abs(cx) - 33.4, y - 46, 3.2, 2.4)); if (n > 0) { t = 4 + n; m = Metal.Brass; }
    if (y > NH - 9) { t = Math.max(t, 3 + bar(NH - y, 4.5, 4.5, 3)); m = Metal.Iron; }
    o[0] = t; o[1] = m; o[2] = t > 0.05 ? Math.min(1, d + 0.5) : 0;
  }, { warm: 0.75, beaten: 0.6 });
}
/** The flask: a window of glass, an iron cradle, a cork; and the shape its oil may fill. */
function paintFlask(k: number) {
  const neck = (x: number, y: number) => Math.min(8.5 + 3 * smooth(34, 24, y) * 0 - Math.abs(x), y - 13, 40 - y), belly = (x: number, y: number) => disc(x, y - 60, 28), inside = (x: number, y: number) => Math.max(neck(x, y), belly(x, y));
  const front = relief(NW, NH, k, (x, y, o) => {
    const cx = x - NW / 2, d = inside(cx, y); let t = 0, m: number = Metal.Iron;
    const cork = box(cx, y - 11, 6.5, 8, 2.5); if (cork > 0) { t = 3 * smooth(0, 4, cork) + 2; m = Metal.Wax; }
    const lip = box(cx, y - 19, 12, 3.4, 3); if (lip > 0) { t = 4 + 2 * smooth(0, 3, lip); m = Metal.Brass; }
    // The cradle: a hoop round the belly's middle, two ribs, a foot.
    const r = Math.hypot(cx, y - 60), hoop = bar(r, 32, 4.2, 4.6); if (hoop > 0) { t = hoop + 1; m = Metal.Iron; }
    if (r < 33) { const rib = bar(Math.abs(cx) - (18 + 0 * y), Math.sqrt(Math.max(0, 1 - ((y - 60) / 33) ** 2)) * 8, 1.6, 2); if (rib > 0 && y > 60) { t = Math.max(t, rib + 1); } }
    const foot = cutBox(cx, y - 91, 24, 4.6, 3); if (foot > 0) { t = 3 + 3 * smooth(0, 3, foot); m = Metal.Iron; }
    const n = blob(Math.abs(cx) - 32, y - 60, 4, 3); if (n > 0) { t = 5 + n; m = Metal.Brass; }
    o[0] = t; o[1] = m; o[2] = t > 0.05 ? 1 : 0; void d;
  }, { warm: 0.7 }), g = front.getContext('2d')!;
  // Glass: only where light catches it.
  g.globalCompositeOperation = 'destination-over'; g.scale(k, k); g.lineCap = 'round';
  g.strokeStyle = 'rgba(255,250,232,.75)'; g.lineWidth = 2.6; g.beginPath(); g.arc(39, 60, 21.5, 3.45, 4.35); g.stroke(); g.strokeStyle = 'rgba(190,212,236,.4)'; g.lineWidth = 2; g.beginPath(); g.arc(39, 60, 23.5, 0.2, 1.0); g.stroke();
  g.strokeStyle = 'rgba(255,250,232,.5)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(34.5, 25); g.lineTo(34.5, 34); g.stroke();
  void setPicture('--hud-flask', front);
  void setPicture('--hud-oil', relief(NW, NH, Math.min(1, k), (x, y, o) => { o[2] = saturate(inside(x - NW / 2, y) + 0.5); }));
}

/** Shares of his health at which Osmer changes, for the pins. Change it here if game/enemies does. */
export const BOSS_PINS = [0.68, 0.36] as const;
const TIP = Array.from({ length: 401 }, (_, i) => `translateX(${i / 4}%)`);

const TW = 900, TH = 74;
/** An iron trough for one long candle: a thorn at each end, a bracket at each phase, wax over the lip. */
function paintTrough(k: number) {
  return relief(TW, TH, k, (x, y, o) => {
    const cx = x - TW / 2, cy = y - 34, ax = Math.abs(cx), hole = box(cx, cy, 412, 10.5, 3); let t = 0, m: number = Metal.Iron, a = 0;
    if (hole < 0 && hole > -10.5) { t = bar(-hole, 5.2, 5.2, 5); a = Math.min(1, 10.5 + hole); }
    if (hole <= 0.5 && hole > -2) { t = 2 + bar(-hole, 0.4, 1.8, 1.6); m = Metal.Brass; a = 1; }
    // Ends: a boss with a nail, then a long thorn.
    const e = cutBox(ax - 424, cy, 13, 18, 6); if (e > 0) { t = 4 + bar(e, 3, 3, 3) + 2 * smooth(5, 9, e); m = Metal.Iron; a = 1; const n = blob(ax - 424, cy, 5, 4); if (n > 0) { t = 8 + n; m = Metal.Brass; } }
    const thorn = ax > 434 ? 6.5 * (1 - (ax - 434) / 15) - Math.abs(cy) : -1; if (thorn > 0) { t = Math.max(t, 2 + thorn); a = 1; }
    for (const s of BOSS_PINS) { const q = cutBox(cx - (s * 824 - 412), Math.abs(cy) - 15.5, 8, 6.5, 3); if (q > 0) { t = 6 + 3 * smooth(0, 3, q); m = Metal.Brass; a = 1; } }
    const w = drips(x, y - 41, TW, 34, 12); if (w > 0.5 && ax < 415 && y > 44) { t = Math.max(t, 5) + w; m = Metal.Wax; a = 1; }
    o[0] = t; o[1] = m; o[2] = a;
  }, { warm: 0.5 });
}
/** Osmer's health: one long taper lying on its side, burning down from the right, with a pin at each phase. */
export class BossBar {
  private readonly el: HTMLElement;
  private readonly shown: Flag; private readonly bar: Scale; private readonly soft: Scale; private readonly tip: HTMLElement;
  private readonly phase: Txt; private readonly pins: Flag[] = []; private readonly change: Animation;
  private lag = 1; private lastTip = -1; private handle = 0; private lastPhase = 0;
  constructor(root: HTMLElement) {
    const bar = h('i', 'wax'), soft = h('i', 'soft'), phase = h('span', 'phase');
    this.tip = h('i', 'tip');
    const trough = h('div', 'trough'), taper = h('div', 'taper', h('i', 'bed'), soft, bar);
    for (const at of BOSS_PINS) { const pin = h('i', 'pin'); pin.style.left = `${at * 100}%`; taper.append(pin); this.pins.push(new Flag(pin, 'out')); }
    this.el = h('div', 'boss', h('div', 'who', h('b', '', UI.bossName), h('i', 'lk-rule'), phase), h('div', 'bench', taper, trough, h('div', 'taper over', h('div', 'run', this.tip))));
    root.append(this.el);
    let built = 0; const build = () => { const k = Math.min(2, screen.unit * devicePixelRatio); if (Math.abs(k - built) > 0.05) { built = k; trough.replaceChildren(paintTrough(k)); } }; build(); onResize(build);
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
