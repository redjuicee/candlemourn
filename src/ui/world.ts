import { far } from '../core/math.ts';
import type { Query } from '../core/ecs.ts';
import type { Game, Item } from '../game/game.ts';
import type { View } from '../engine/view.ts';
import { HitFlag } from '../core/events.ts';
import { houseOpen } from '../game/almanack.ts';
import { fits } from '../game/keepsakes.ts';
import { Corpse, Doorway, Elite, Folk, Health, Loot, Model, Transform } from '../game/components.ts';
import { ModelId } from '../game/ids.ts';
import { DEAD_NAMES, HOUSE_UI, INSCRIPTIONS, UI, npcName, type Inscription, WHO } from '../game/text.ts';
import { Flag, Mover, Scale, TURN, Txt, h, num, ready, replay, screen, svg } from './dom.ts';
import { ICON } from './icons.ts';
import { TRADES } from './say.ts';
import { settings } from './settings.ts';
import { setMark, slotMark } from './atlas.ts';
import { shell } from './shell.ts';
import { Dishes } from './nights/dishes.ts';
import { Aside } from './nights/happenings.ts';
import { Visitor } from './nights/visitor.ts';
import { NIGHTS_UI } from '../game/words/nights.ts';
import { REGISTER_UI } from '../game/words/register.ts';
import { DOOR, LECTERN } from '../world/homespots.ts';
import { boardReading } from './nights/board.ts';
import { isNews, isOut, LANTERN, NEWS_OF, wentTo } from './nights/news.ts';
import { Remembered } from './nights/remembered.ts';
import { DoorSign } from './nights/doors.ts';
import { ExtraSign } from './nights/extras.ts';
import { RopeSign } from './nights/ropes.ts';
import { isHers } from '../game/systems/farthing.ts';
import { FARTHING_UI } from '../game/words/farthing.ts';
import { DogSign } from './nights/farthing.ts';
import { CompanySign } from './nights/company.ts';
import { TABLE } from '../game/systems/home.ts';

/** Items on the floor live in `ps.floorItems` once the combat side is in; before that, whoever set `shell.lootItem`. */
export function itemOnFloor(g: Game, index: number): Item | null {
  const list = (g.ps as { floorItems?: (Item | null)[] }).floorItems;
  return shell.lootItem?.(index) ?? list?.[index] ?? null;
}

/** World to screen, without making vectors. `read` once a frame, then `at` as often as needed. */
export class Projector {
  visible = false;
  /** Where it was put: in an array, because a fraction in a field is a new object at every change. */
  private readonly o = new Float64Array(2); private readonly m = new Float32Array(16);
  get x() { return this.o[0]!; } get y() { return this.o[1]!; }
  read(v: View) {
    const p = v.camera.projectionMatrix.elements, w = v.camera.matrixWorldInverse.elements, m = this.m;
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) m[c * 4 + r] = p[r]! * w[c * 4]! + p[4 + r]! * w[c * 4 + 1]! + p[8 + r]! * w[c * 4 + 2]! + p[12 + r]! * w[c * 4 + 3]!;
  }
  at(x: number, y: number, z: number) {
    const m = this.m, w = m[3]! * x + m[7]! * y + m[11]! * z + m[15]!, k = w > 1e-3 ? 1 / w : 0;
    const X = (this.o[0] = ((m[0]! * x + m[4]! * y + m[8]! * z + m[12]!) * k * 0.5 + 0.5) * screen.w), Y = (this.o[1] = (0.5 - (m[1]! * x + m[5]! * y + m[9]! * z + m[13]!) * k * 0.5) * screen.h);
    this.visible = k > 0 && X > -60 && Y > -60 && X < screen.w + 60 && Y < screen.h + 60;
  }
}

// ------------------------------------------------------------------------------------- Damage numbers

const KIND = ['n', 'n crit', 'n burn', 'n mine', 'n heal'] as const;
const POOL = 40, CROWD = 8, LIFE = 0.6;
const LIFE_MS = Math.round(LIFE * 1000);

/**
 * Numbers are placed once, inside a layer that follows the floor as the camera moves, and rise by a
 * ready-made animation. So sixty of them cost one style write a frame.
 */
class Numbers {
  private readonly layer: Mover;
  private readonly text: Txt[] = []; private readonly spot: Mover[] = []; private readonly rise: Animation[] = []; private readonly pop: Animation[] = [];
  private readonly els: HTMLElement[] = [];
  /** When each was written, in whole milliseconds, and where, in whole pixels: small whole numbers are never heap objects. */
  private readonly born = new Int32Array(POOL).fill(-9000); private now = 0; private readonly clock = new Float64Array(1); private readonly value = new Float32Array(POOL); private readonly target = new Int32Array(POOL).fill(-1);
  private readonly kind = new Uint8Array(POOL).fill(255); private readonly px = new Int32Array(POOL); private readonly py = new Int32Array(POOL);
  private active = 0; private lane = 0;
  private refX = 0; private refZ = 0; private refSX = 0; private refSY = 0; private ox = 0; private oy = 0;

  constructor(root: HTMLElement) {
    const box = h('div', 'numbers'); root.append(box);
    this.layer = new Mover(box);
    for (let i = 0; i < POOL; i++) {
      const inner = h('b'), el = h('span', 'n', inner); box.append(el);
      this.els.push(el); this.text.push(new Txt(inner)); this.spot.push(new Mover(el));
      this.rise.push(ready(inner, [
        { transform: 'translate(-50%,0) scale(1.2)', opacity: 1, visibility: 'visible', easing: 'cubic-bezier(.1,.9,.3,1)' },
        { transform: 'translate(-50%,-1.3rem) scale(1)', opacity: 1, visibility: 'visible', offset: 0.35, easing: 'linear' },
        { transform: 'translate(-50%,-1.8rem) scale(1)', opacity: .9, visibility: 'visible', offset: 0.6, easing: 'ease-in' },
        { transform: 'translate(-50%,-2.3rem) scale(.96)', opacity: 0, visibility: 'visible', offset: 0.99 },
        { transform: 'translate(-50%,-2.3rem) scale(.96)', opacity: 0, visibility: 'hidden' }], { duration: LIFE * 1000 }));
      this.rise[i]!.finish();
      this.pop.push(ready(el, [{ scale: 1.15 }, { scale: 1 }], { duration: 110, easing: 'ease-out' }));
    }
  }

  frame(p: Projector, v: View, dt: number) {
    if (this.active > 0) {
      const now = (this.now = Math.floor(this.clock[0] = this.clock[0]! + dt * 1000));
      let n = 0;
      for (let i = 0; i < POOL; i++) if (now - this.born[i]! < LIFE_MS) n++; else this.target[i] = -1;
      this.active = n;
    }
    if (this.active === 0) { this.refX = v.focusX; this.refZ = v.focusZ; p.at(this.refX, 1, this.refZ); this.refSX = p.x; this.refSY = p.y; this.ox = this.oy = 0; }
    else { p.at(this.refX, 1, this.refZ); this.ox = p.x - this.refSX; this.oy = p.y - this.refSY; }
    this.layer.to(this.ox, this.oy);
  }

  add(p: Projector, target: number, x: number, y: number, z: number, amount: number, kind: number) { const q = this.q; q[0] = x; q[1] = y; q[2] = z; q[3] = amount; this.adding(p, target, kind); }
  /** The numbers of `add`, so that none becomes a heap object on the way. */
  private readonly q = new Float64Array(4);
  private adding(p: Projector, target: number, kind: number) {
    const q = this.q, amount = q[3]!, now = this.now;
    // The same body hit again at once: one number that grows.
    const window = kind === 2 ? 500 : 220;
    for (let i = 0; i < POOL; i++) if (this.target[i] === target && this.kind[i] === kind && now - this.born[i]! < window) return this.grow(i, kind === 2);
    p.at(q[0]!, q[1]!, q[2]!);
    if (!p.visible) return;
    const sx = p.x - this.ox, sy = p.y - this.oy;
    if (this.active > CROWD) {
      const near = Math.round(46 * screen.unit), low = Math.round(near * 0.6), X = Math.round(sx), Y = Math.round(sy);
      for (let i = 0; i < POOL; i++) if (this.kind[i] === kind && now - this.born[i]! < 300 && Math.abs(this.px[i]! - X) < near && Math.abs(this.py[i]! - Y) < low) return this.grow(i, kind === 2);
    }
    let slot = -1, old = 0;
    for (let i = 0; i < POOL; i++) if (now - this.born[i]! > old) { old = now - this.born[i]!; slot = i; if (old >= LIFE_MS) break; }
    if (slot < 0 || (old < LIFE_MS && (kind === 0 || kind === 2))) return;
    if (old >= LIFE_MS) this.active++;
    if (this.kind[slot] !== kind) { this.kind[slot] = kind; this.els[slot]!.className = KIND[kind]!; }
    // Neighbours step sideways, so three hits in a row do not print over each other.
    this.lane = (this.lane + 1) % 5;
    const side = LANES[this.lane]! * screen.unit;
    this.born[slot] = now; this.value[slot] = amount; this.target[slot] = target; this.px[slot] = Math.round(sx); this.py[slot] = Math.round(sy);
    this.text[slot]!.set(num(amount));
    this.spot[slot]!.to(sx + side, sy);
    replay(this.rise[slot]!);
  }
  private grow(i: number, quiet: boolean) {
    this.value[i] = this.value[i]! + this.q[3]!;
    this.text[i]!.set(num(this.value[i]!));
    if (quiet) return;
    this.born[i] = this.now - 50; replay(this.rise[i]!, 50); replay(this.pop[i]!);
  }
  clear() { for (let i = 0; i < POOL; i++) { this.born[i] = this.now - 9000; this.target[i] = -1; this.rise[i]!.finish(); } this.active = 0; }
}
const LANES = [0, 17, -14, 8, -20];

// ------------------------------------------------------------------------------------- What is on the floor

const LABELS = 12;
const RARITY = ['plain', 'kept', 'cherished', 'beloved'] as const;
class Label {
  readonly el: HTMLElement; readonly spot: Mover; private readonly name: Txt; private readonly better: Flag; private readonly theirs: Flag; private readonly on: Flag; readonly lit: Flag; /** Something is hitting somebody right behind it. */ readonly thin: Flag;
  entity = -1; item: Item | null = null; width = 0; lift = 0; shown = 0; private rarity = -1; private slot = -1; private whose = 0; private readonly mark = slotMark();
  constructor(root: HTMLElement) {
    const name = h('span');
    this.el = h('div', 'label', h('div', 'tab', this.mark, name, svg(ICON.up))); root.append(this.el);
    this.spot = new Mover(this.el); this.name = new Txt(name); this.better = new Flag(this.el, 'better'); this.theirs = new Flag(this.el, 'theirs'); this.on = new Flag(this.el, 'on'); this.lit = new Flag(this.el, 'lit'); this.thin = new Flag(this.el, 'thin');
  }
  show(entity: number, item: Item | null, text: string, rarity: number, better: boolean, width: number) {
    this.entity = entity; this.item = item; this.width = width;
    this.name.set(text); if (item && (item.slot !== this.slot || item.cls !== this.whose)) { this.slot = item.slot; this.whose = item.cls; setMark(this.mark, item.slot, item.cls); }
    this.better.set(better); this.theirs.set(item?.of != null); this.on.set(true);
    if (this.rarity !== rarity) { if (this.rarity >= 0) this.el.classList.remove(RARITY[this.rarity]!); this.rarity = rarity; this.el.classList.add(RARITY[rarity]!); }
  }
  hide() { if (this.entity >= 0) { this.entity = -1; this.on.set(false); } }
}

/** Width of a label's text, measured once per name on a canvas (no layout read). */
const widths = new Map<string, number>();
let ruler: CanvasRenderingContext2D | null = null, serif = '';
function widthOf(s: string, bold: boolean) {
  let w = widths.get(s);
  if (w === undefined) {
    ruler ??= document.createElement('canvas').getContext('2d')!;
    // Asked once: the browser brings the style of the whole page up to date to answer.
    serif ||= getComputedStyle(document.documentElement).getPropertyValue('--serif');
    ruler.font = `${bold ? '700 ' : ''}17px ${serif}`;
    widths.set(s, (w = ruler.measureText(s).width + 82));
  }
  return w;
}

class LootLabels {
  private readonly labels: Label[] = [];
  private readonly more: HTMLElement; private readonly moreText: Txt; private readonly moreSpot: Mover; private readonly moreOn: Flag;
  private query: Query; private world: Game['world']; private readonly ids = new Int32Array(LABELS); private readonly dist = new Float32Array(LABELS);
  private count = 0; private extra = 0; private timer = 0;
  constructor(root: HTMLElement, g: Game) {
    for (let i = 0; i < LABELS; i++) this.labels.push(new Label(root));
    this.more = h('div', 'label more'); root.append(this.more);
    this.moreText = new Txt(this.more); this.moreSpot = new Mover(this.more); this.moreOn = new Flag(this.more, 'on');
    this.world = g.world; this.query = g.world.query(Loot, Transform);
  }

  private choose(g: Game) {
    if (this.world !== g.world) { this.world = g.world; this.query = g.world.query(Loot, Transform); }
    const q = this.query, px = Transform.x[g.player] ?? 0, pz = Transform.z[g.player] ?? 0, hover = g.input.hover ? g.world.deref(g.input.hover) : -1;
    this.count = 0; this.extra = 0;
    for (let i = 0; i < q.count; i++) {
      const e = q.ids[i]!, dx = Transform.x[e]! - px, dz = Transform.z[e]! - pz, d = Math.sqrt(dx * dx + dz * dz), r = Loot.rarity[e]!;
      if (!(settings.lootNames ? d < 16 : r >= 2 ? d < 13 : e === hover)) continue;
      // Keep the best twelve: rarer first, then nearer.
      const score = d - r * 6;
      if (this.count === LABELS && score >= this.dist[LABELS - 1]!) { this.extra++; continue; }
      if (this.count === LABELS) { this.count--; this.extra++; }
      let j = this.count++;
      while (j > 0 && this.dist[j - 1]! > score) { this.dist[j] = this.dist[j - 1]!; this.ids[j] = this.ids[j - 1]!; j--; }
      this.dist[j] = score; this.ids[j] = e;
    }
    for (let i = 0; i < LABELS; i++) {
      const l = this.labels[i]!;
      if (i >= this.count) { l.hide(); continue; }
      const e = this.ids[i]!;
      if (l.entity === e && l.item) continue;
      const item = itemOnFloor(g, Loot.item[e]!), worn = item ? g.ps.equipped[item.slot] : null, text = item ? item.name : UI.keepsakes;
      l.show(e, item, text, Loot.rarity[e]!, item !== null && fits(item, g.ps.cls) && (!worn || item.score > worn.score * 1.02), widthOf(text, Loot.rarity[e]! >= 2));
    }
    this.moreOn.set(this.extra > 0);
    if (this.extra > 0) this.moreText.set(moreText(this.extra));
  }

  /** One label of each kind stands there while the loading screen is up: letters, slot mark and frame are ready before the first thing falls. */
  rehearse(on: boolean) {
    for (let r = 0; r < 4; r++) { const l = this.labels[r]!; if (!on) { l.hide(); continue; } l.show(0, { slot: r } as Item, UI.keepsakes, r, r === 1, widthOf(UI.keepsakes, r >= 2)); l.spot.to(200 + r * 240, 200); }
    if (!on) for (const l of this.labels) l.item = null;
  }

  /** Keeps clear of her while somebody is being hit, of the skills, the hint (when there is one), the name of whoever is under the pointer, and the other labels. */
  frame(g: Game, p: Projector, dt: number, who: Hover, hint: boolean, busy: boolean) {
    if ((this.timer -= dt) <= 0) { this.timer = 0.12; this.choose(g); }
    const hover = g.input.hover ? g.world.deref(g.input.hover) : -1, step = 29 * screen.unit;
    let lowX = 0, lowY = -1;
    // The box she stands in, warnings at her feet and all: nothing is written across that in a fight.
    p.at(Transform.x[g.player] ?? 0, 0.8, Transform.z[g.player] ?? 0);
    const hx = p.x, top = p.y - screen.h * 0.115, foot = p.y + screen.h * 0.1, half = screen.h * 0.085, p0 = p.y;
    for (let i = 0; i < this.count; i++) {
      const l = this.labels[i]!, e = l.entity;
      if (e < 0 || !g.world.isAlive(e)) { l.hide(); continue; }
      p.at(Transform.x[e]!, 0.35, Transform.z[e]!);
      let y = p.y - 26 * screen.unit;
      const x = p.x, w = l.width * screen.unit * 0.5, off = Math.abs(x - screen.w / 2) - w, floor = screen.h - screen.hud - (hint ? 58 : 8) * screen.unit - step;
      if (y > floor && off < screen.hu * 46) y = floor;
      if (who.shown && Math.abs(who.x - x) < w + who.half && y + step > who.top && y < who.bottom) y = who.top - step;
      if (busy && Math.abs(hx - x) < w + half && y + step > top && y < foot) y = top - step;
      // Stack upwards out of the way of every label already placed, and look at them all again after each move.
      for (let guard = 0, j = 0; j < i && guard < 300; j++, guard++) {
        const o = this.labels[j]!;
        if (o.entity >= 0 && Math.abs(o.spot.x - x) < w + o.width * screen.unit * 0.5 && Math.abs(o.spot.y - y) < step - 1) {
          y = o.spot.y - step; j = -1;
          if (who.shown && Math.abs(who.x - x) < w + who.half && y + step > who.top && y < who.bottom) y = who.top - step;
        }
      }
      l.spot.to(x, y); l.lit.set(e === hover); l.thin.set(busy && e !== hover && Math.abs(hx - x) < screen.h * 0.42 && Math.abs(y - p0) < screen.h * 0.3);
      if (y > lowY) { lowY = y; lowX = x; }
    }
    if (this.extra > 0) this.moreSpot.to(lowX, lowY + step);
  }
}
const MORE = Array.from({ length: 100 }, (_, i) => `${i} ${UI.more}`);
const moreText = (n: number) => MORE[Math.min(99, n)]!;

// ------------------------------------------------------------------------------------- Who is under the pointer

const NAMES: string[] = [];
NAMES[ModelId.TallowedA] = NAMES[ModelId.TallowedB] = DEAD_NAMES.tallowed;
NAMES[ModelId.Wickhound] = DEAD_NAMES.hound; NAMES[ModelId.Chandler] = DEAD_NAMES.chandler; NAMES[ModelId.Tollman] = DEAD_NAMES.tollman;
NAMES[ModelId.Drowned] = DEAD_NAMES.drowned; NAMES[ModelId.Eelwife] = DEAD_NAMES.eelwife; NAMES[ModelId.Lockman] = DEAD_NAMES.lockman;
NAMES[ModelId.Gleaner] = DEAD_NAMES.gleaner; NAMES[ModelId.Crowman] = DEAD_NAMES.crowman; NAMES[ModelId.Mower] = DEAD_NAMES.mower;
const HEIGHT = [2, 2.05, 2.05, 1.35, 2.3, 3.3, 3.6]; HEIGHT[ModelId.Drowned] = 1.85; HEIGHT[ModelId.Eelwife] = 2.15; HEIGHT[ModelId.Lockman] = 3.1; HEIGHT[ModelId.Gleaner] = 1.6; HEIGHT[ModelId.Crowman] = 2.6; HEIGHT[ModelId.Mower] = 2.9;
NAMES[ModelId.Monitor] = DEAD_NAMES.monitor; NAMES[ModelId.Slate] = DEAD_NAMES.slate; NAMES[ModelId.FerryDog] = DEAD_NAMES.ferry_dog; HEIGHT[ModelId.Monitor] = 2.75; HEIGHT[ModelId.Slate] = 1.75; HEIGHT[ModelId.FerryDog] = 1.1;
NAMES[ModelId.Neighbour] = DEAD_NAMES.neighbour; NAMES[ModelId.Lamplighter] = DEAD_NAMES.lamplighter; NAMES[ModelId.Coalman] = DEAD_NAMES.coalman; NAMES[ModelId.Goose] = DEAD_NAMES.goose; HEIGHT[ModelId.Neighbour] = 1.9; HEIGHT[ModelId.Lamplighter] = 2.7; HEIGHT[ModelId.Coalman] = 2.6; HEIGHT[ModelId.Goose] = 1.15;

class Hover {
  private readonly on: Flag; private readonly spot: Mover; private readonly name: Txt; private readonly bar: Scale; private readonly soft: Scale; private lag = 1;
  private hold = 0; private e = -1; private handle = 0;
  /** The box the name and its bar take up, for whoever has to keep out of it. */
  shown = false; x = 0; top = 0; bottom = 0; half = 0;
  constructor(root: HTMLElement) {
    const name = h('span'), bar = h('i'), soft = h('i', 'soft'), el = h('div', 'hover', name, h('div', 'stub', soft, bar));
    root.append(el);
    this.on = new Flag(el, 'on'); this.spot = new Mover(el); this.name = new Txt(name); this.bar = new Scale(bar, 'x'); this.soft = new Scale(soft, 'x');
  }
  frame(g: Game, p: Projector, dt: number) {
    const was = this.handle, e = g.input.hover ? g.world.deref(g.input.hover) : -1;
    if (e >= 0 && g.world.has(e, Health) && NAMES[Model.id[e]!] !== undefined && !g.world.has(e, Corpse) && !g.world.has(e, Elite)) { this.e = e; this.handle = g.input.hover; this.hold = 0.5; }
    else this.hold -= dt;
    if (this.hold <= 0 || this.e < 0 || g.world.deref(this.handle) !== this.e) { this.on.set(false); this.shown = false; this.e = -1; return; }
    const i = this.e;
    const name = Model.id[i] === ModelId.FerryDog && isHers(g.home.candles) ? FARTHING_UI.other : NAMES[Model.id[i]!]!;
    const share = Math.max(0, Health.hp[i]! / Math.max(1, Health.max[i]!)); if (was !== this.handle || this.lag < share) this.lag = share; else this.lag = Math.max(share, this.lag - dt * (0.1 + (this.lag - share) * 2.4));
    this.name.set(name); this.bar.set(share); this.soft.set(this.lag);
    p.at(Transform.x[i]!, HEIGHT[Model.id[i]!]! * Math.max(0.5, Model.scale[i]!), Transform.z[i]!);
    this.half = Math.max(50, (widthOf(name, false) - 82) * 0.56 + 6) * screen.unit;
    const x = p.x; let y = p.y;
    // Never across whoever is played: with somebody that close in front, the name goes over the hero's head.
    p.at(Transform.x[g.player]!, 0, Transform.z[g.player]!); const foot = p.y; p.at(Transform.x[g.player]!, 2, Transform.z[g.player]!);
    if (Math.abs(p.x - x) < this.half + 26 * screen.unit && y - 46 * screen.unit < foot && y > p.y) y = p.y;
    this.spot.to(x, y - 8 * screen.unit);
    this.shown = true; this.x = x; this.bottom = y - 4 * screen.unit; this.top = y - 46 * screen.unit;
    this.on.set(true);
  }
}

// ------------------------------------------------------------------------------------- Writing on the walls

const NEAR = 3.4, LEAVE = 4.8;
class Wall {
  private readonly el: HTMLElement; private readonly a: Txt; private readonly b: Txt; private readonly on: Flag; private readonly spot: Mover;
  private at = -1; private timer = 0; private hand = '';
  constructor(root: HTMLElement) {
    const a = h('p'), b = h('p');
    this.el = h('div', 'wall', h('div', '', a, b)); root.append(this.el);
    this.a = new Txt(a); this.b = new Txt(b); this.on = new Flag(this.el, 'on'); this.spot = new Mover(this.el);
  }
  /** hush: something that matters more is being said, or somebody is being hit. */
  frame(g: Game, p: Projector, dt: number, hush: boolean) {
    const list = g.dungeon.inscriptions, px = Transform.x[g.player] ?? 0, pz = Transform.z[g.player] ?? 0;
    if ((this.timer -= dt) <= 0) {
      this.timer = 0.15;
      let best = -1, d = NEAR;
      if (!hush) for (let i = 0; i < list.length; i++) { const s = list[i]!, r = far(s.x - px, s.z - pz) - (i === this.at ? LEAVE - NEAR : 0); if (r < d) { d = r; best = i; } }
      if (best !== this.at && this.on.value) { this.on.set(false); this.timer = 0.35; if (best < 0) this.at = -1; return; }
      if (best >= 0 && !this.on.value) {
        const s = list[best]!, words: Inscription | undefined = INSCRIPTIONS[s.place][s.index];
        this.at = best;
        if (words) {
          if (this.hand !== words.hand) { if (this.hand) this.el.classList.remove(this.hand); this.hand = words.hand; this.el.classList.add(this.hand); }
          this.a.set(words.lines[0]); this.b.set(words.lines[1] ?? ''); this.on.set(true);
        }
      }
    }
    if (this.at >= 0) {
      const s = list[this.at]!;
      p.at(s.x, 2.7, s.z);
      const half = 270 * screen.unit, tall = 96 * screen.unit, x = Math.min(screen.w - half, Math.max(half, p.x));
      let y = Math.min(screen.h * 0.62, Math.max(130 * screen.unit, p.y));
      // Never over the one who is reading it: `y` is the foot of the words, and they stand above the head or below the feet.
      p.at(px, 2.1, pz); const hx = p.x, head = p.y - 10 * screen.unit; p.at(px, 0, pz);
      if (Math.abs(hx - x) < half + 40 * screen.unit && y > head && y - tall < p.y) y = head > tall + 10 * screen.unit ? head : p.y + tall;
      this.spot.to(x, y);
    }
  }
}

/** At the edge of the screen, when what she dropped is further off than she can see: which way it lies. */
class Lost {
  private readonly on: Flag; private readonly spot: Mover; private readonly arrow: HTMLElement; private last = -1;
  constructor(root: HTMLElement) { this.arrow = h('i', 'way'); const el = h('div', 'lost', h('div', '', this.arrow, svg(ICON.sack))); root.append(el); this.on = new Flag(el, 'on'); this.spot = new Mover(el); }
  frame(g: Game, p: Projector) {
    const b = g.home.bundle; if (!b || g.home.inside || g.ps.dead) { this.on.set(false); return; }
    p.at(b.x, 0.5, b.z); const m = 70 * screen.unit, low = screen.h - screen.hud - 20 * screen.unit;
    if (p.visible && p.x > m && p.x < screen.w - m && p.y > m && p.y < low) { this.on.set(false); return; }
    // By the floor, not by the lens: what lies behind the camera has no place in the picture.
    const dx = b.x - Transform.x[g.player]!, dz = b.z - Transform.z[g.player]!, X = dx - dz, Y = (dx + dz) * 0.79, n = Math.max(1e-3, Math.sqrt(X * X + Y * Y)), ux = X / n, uy = Y / n;
    const cx = screen.w / 2, cy = (m + low) / 2, t = Math.min((cx - m) / Math.max(1e-3, Math.abs(ux)), (low - m) / 2 / Math.max(1e-3, Math.abs(uy)));
    this.spot.to(cx + ux * t, cy + uy * t); this.on.set(true);
    const deg = (Math.round((Math.atan2(ux, -uy) * 180) / Math.PI / 3) * 3 + 360) % 360; if (deg !== this.last) { this.last = deg; this.arrow.style.transform = TURN[deg]!; }
  }
}

/** Four people, six coats, the board and a door: who they are and what they are for, over their heads as she comes near. */
const TALL = [0, 1.75, 2.15, 2.1, 2.15, 2.35, 2.5, 1.75], NEAR_THEM = 4.6;
/** Doorway.index of the coats and of the board (systems/home.ts), and where the board hangs, seen from the door. */
const AT_COATS = 4, AT_BOARD = 5, AT_BOOK = 6, BOARD_X = -1.15, BOARD_Z = 0.12, BOOK_X = LECTERN.x - DOOR.x, BOOK_Z = LECTERN.z - DOOR.z;
class Signs {
  /** A small lantern hangs there for as long as nobody has been to look. */
  private readonly fresh: Flag[] = []; private readonly news = new Uint8Array(8); private look = -9;
  private readonly on: Flag[] = []; private readonly lit: Flag[] = []; private readonly spot: Mover[] = []; private readonly name: Txt[] = []; private readonly what: Txt[] = [];
  constructor(root: HTMLElement) {
    // 0 is the door, 5 the coats, 6 the board, 7 the register.
    for (let i = 0; i <= 7; i++) { const n = h('b'), w = h('span'), el = h('div', 'sign', ...(NEWS_OF[i] ? [h('i', 'fresh', svg(LANTERN))] : []), h('div', '', n, w)); root.append(el); this.fresh.push(new Flag(el, 'news')); this.on.push(new Flag(el, 'on')); this.lit.push(new Flag(el, 'lit')); this.spot.push(new Mover(el)); this.name.push(new Txt(n)); this.what.push(new Txt(w)); }
  }
  frame(g: Game, p: Projector, title: boolean, large: boolean) {
    const home = g.dungeon.home; if (!home) return;
    const { inside, talking, told, passing } = g.home, x = Transform.x[g.player] ?? 0, z = Transform.z[g.player] ?? 0, over = g.input.hover ? g.world.deref(g.input.hover) : -1, quiet = title || talking > 0 || passing > 0 || g.home.coats || g.home.booking || boardReading(g), hung = g.home.board.length > 0;
    const spot = over >= 0 && g.world.has(over, Doorway), who = over >= 0 && g.world.has(over, Folk) ? Folk.npc[over]! : spot && Doorway.index[over] === AT_COATS ? 5 : spot && Doorway.index[over] === AT_BOARD ? 6 : spot && Doorway.index[over] === AT_BOOK ? 7 : 0;
    // What is not spoken of yet says nothing by itself, only under the pointer (nights/news.ts). Asked twice a second.
    if (Math.abs(g.time - this.look) > 0.5) { this.look = g.time; for (let i = 4; i <= 7; i++) { const id = NEWS_OF[i]!; this.news[i] = !inside ? 0 : isNews(g, id) ? 2 : isOut(g, id) ? 1 : 0; } }
    if (inside && (talking === 4 || g.home.coats || g.home.booking || g.home.reading)) { wentTo(g, talking === 4 ? 'strengthen' : g.home.coats ? 'coats' : g.home.booking ? 'register' : 'board'); this.look = -9; }
    const { news } = this;
    // Never two on top of each other: the nearest one speaks for itself first.
    let near = 0, best = NEAR_THEM;
    if (inside && !quiet) for (let i = 1; i <= 5; i++) { if (i > 3 && news[i] === 0) continue; const at = i === 5 ? home.pegs : home.people[i]!, d = far(at.x - x, at.z - z); if (d < best) { best = d; near = i; } }
    if (inside && !quiet && hung && news[6]! > 0 && far(home.door.x + BOARD_X - x, home.door.z + BOARD_Z - z) < Math.min(best, 2.6)) near = 6;
    if (inside && !quiet && news[7]! > 0 && far(home.door.x + BOOK_X - x, home.door.z + BOOK_Z - z) < Math.min(best, 2.2)) near = 7;
    for (let i = 1; i <= 7; i++) {
      const show = inside && !quiet && (i === who || (i === near && !(who >= 6 && near >= 6))); const hangs = i > 3 && news[i] === 2 && inside && !large; this.on[i]!.set(show); this.fresh[i]!.set(hangs); if (!show && !hangs) continue;
      if (i === 6) { this.name[6]!.set(NIGHTS_UI.board); this.what[6]!.set(NIGHTS_UI.boardUnder); this.lit[6]!.set(who === 6); p.at(home.door.x + BOARD_X, TALL[6]!, home.door.z + BOARD_Z); this.spot[6]!.to(p.x, p.y); continue; }
      if (i === 7) { this.name[7]!.set(REGISTER_UI.title); this.what[7]!.set(REGISTER_UI.under); this.lit[7]!.set(who === 7); p.at(home.door.x + BOOK_X, TALL[7]!, home.door.z + BOOK_Z); this.spot[7]!.to(p.x, p.y); continue; }
      const at = i === 5 ? home.pegs : home.people[i]!; this.name[i]!.set(i === 5 ? WHO.coats : npcName(i, told)); this.what[i]!.set(i === 5 ? WHO.coatsWhat : TRADES[i]!); this.lit[i]!.set(i === who);
      p.at(at.x, TALL[i]!, at.z); this.spot[i]!.to(p.x, p.y);
    }
    let at = null as { x: number; z: number } | null;
    if (!quiet) { if (inside) { if (far(home.door.x - x, home.door.z - z) < 3.4) at = home.door; } else for (let i = 0; i < home.doors.length; i++) { const d = home.doors[i]!; if (houseOpen(g, i) && far(d.x - x, d.z - z) < 6) at = d; } }
    // The board hangs beside the door: one of the two speaks at a time.
    if (inside && !quiet && (who === 6 || (near === 6 && !spot))) at = null;
    this.on[0]!.set(at !== null && !g.ps.dead); if (!at) return;
    this.name[0]!.set(inside ? HOUSE_UI.doorBack : HOUSE_UI.doorHome); this.lit[0]!.set(spot && who < 5);
    p.at(at.x, 2.75, at.z); this.spot[0]!.to(p.x, p.y);
  }
}

export class WorldLayer {
  readonly projector = new Projector();
  /** Set each frame by the interface: a hint is up; the walls are to keep quiet. */
  hint = false; hush = false; /** Something is being said over the middle of the picture. */ title = false; /** And it is said large. */ large = false;
  /** Somebody is being hit just now; a page or the large map lies over everything. */ busy = false; covered = false;
  private readonly numbers: Numbers; private readonly loot: LootLabels; private readonly hover: Hover; private readonly wall: Wall; private readonly lost: Lost; private readonly signs: Signs; private readonly dishes: Dishes; private readonly remembered: Remembered; private readonly aside: Aside;
  private readonly visitor: Visitor; private readonly rope: RopeSign; private readonly extra: ExtraSign; private readonly door: DoorSign; private readonly dog: DogSign; private readonly along: CompanySign;
  constructor(root: HTMLElement, g: Game) {
    this.wall = new Wall(root); this.numbers = new Numbers(root); this.loot = new LootLabels(root, g); this.hover = new Hover(root); this.lost = new Lost(root); this.signs = new Signs(root); this.aside = new Aside(root); this.visitor = new Visitor(root); this.rope = new RopeSign(root); this.extra = new ExtraSign(root); this.door = new DoorSign(root); this.dog = new DogSign(root); this.along = new CompanySign(root); this.remembered = new Remembered(root); this.dishes = new Dishes(root);
  }
  /** A kindness was taken: index into KINDNESS_IDS. */
  took(kind: number) { this.dishes.took(kind); }
  /** F: takes the dish that is meant, or the nearest, or pulls the bell rope she stands by. False when there is neither. */
  takeDish(g: Game) { return this.along.help(g) || this.dishes.take(g) || this.extra.act(g) || this.rope.pull(g) || this.door.knock(g) || this.dog.pet(g); }
  /** He is there, and would like it. */
  get byDog() { return this.dog.offers; }
  /** She stands near a bell rope that would do something. */
  get byRope() { return this.rope.offers; }
  /** She stands near a door that somebody would open. */
  get byDoor() { return this.door.offers; }
  /** Somebody was hit, or healed: event `i` says where and how much. */
  hit(e: Game['events'], i: number) {
    if (!settings.damageNumbers) return;
    const target = e.a[i]!, flags = e.c[i]!, x = e.x[i]!, y = e.y[i]!, z = e.z[i]!, amount = e.v[i]!;
    const mine = (flags & HitFlag.OnPlayer) !== 0;
    this.numbers.add(this.projector, target, x, mine ? y + 0.8 : y + 0.5, z, amount, mine ? 3 : flags & HitFlag.Burn ? 2 : flags & HitFlag.Crit ? 1 : 0);
  }
  heal(e: Game['events'], i: number) { if (settings.damageNumbers) this.numbers.add(this.projector, -2, e.x[i]!, e.y[i]! + 1.6, e.z[i]!, e.v[i]!, 4); }
  frame(v: View, g: Game, dt: number) {
    const p = this.projector;
    p.read(v);
    this.numbers.frame(p, v, dt); this.hover.frame(g, p, dt); this.loot.frame(g, p, dt, this.hover, this.hint, this.busy); this.wall.frame(g, p, dt, this.hush); this.lost.frame(g, p); this.signs.frame(g, p, this.title, this.large); this.aside.frame(g, p, this.covered, this.title); this.visitor.frame(g, p, dt, this.title || this.covered); this.rope.frame(g, p, this.covered); this.extra.frame(g, p, this.covered); this.door.frame(g, p, this.covered); this.dog.frame(g, p, this.covered || this.title); this.remembered.frame(g, p, dt); this.dishes.frame(g, p, dt, this.busy, this.covered, this.title);
    const over = g.input.hover ? g.world.deref(g.input.hover) : -1; this.along.frame(g, p, this.covered, this.title || g.home.talking > 0 || g.home.coats || g.home.booking || g.home.reading, over >= 0 && g.world.has(over, Doorway) && Doorway.index[over] === TABLE, this.dishes.head, this.dishes.foot);
  }
  clear() { this.numbers.clear(); this.remembered.clear(); this.dishes.clear(); this.aside.clear(); this.visitor.clear(); this.rope.clear(); this.extra.clear(); this.door.clear(); this.dog.clear(); this.along.clear(); }
  rehearse(on: boolean) { this.loot.rehearse(on); }
}
