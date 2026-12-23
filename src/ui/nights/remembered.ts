/** The well-remembered: over whoever is awake and near, or under the pointer, a name, what they were like, and a long bar with a flame at each end. */
import { ASKED_NAME } from '../../game/systems/asked.ts';
import { ASKED_TEXT } from '../../game/words/asked.ts';
import type { Query, World } from '../../core/ecs.ts';
import { Brain, Corpse, Elite, Health, Model, Transform } from '../../game/components.ts';
import { TRAIT_IDS } from '../../game/data/nights.ts';
import { S } from '../../game/enemies/mind.ts';
import type { Game } from '../../game/game.ts';
import { ModelId } from '../../game/ids.ts';
import { FINISHED } from '../../game/text.ts';
import { JobId } from '../../game/data/jobs.ts';
import { JOB_WORDS } from '../../game/words/jobs.ts';
import { TRAITS } from '../../game/words/nights.ts';
import { Flag, h, Mover, Scale, screen, svg, Txt } from '../dom.ts';
import type { Projector } from '../world.ts';
import { corner } from './corner.ts';
import { FLAME_MARK, TRAIT_MARK } from './marks.ts';

const PLATES = 3, FAR = 14;
/** Head heights by ModelId, for those that are taller or lower than a man. */
const HEAD = [2, 2.05, 2.05, 1.35, 2.3, 3.3, 3.6]; HEAD[ModelId.Drowned] = 1.85; HEAD[ModelId.Eelwife] = 2.15; HEAD[ModelId.Lockman] = 3.1; HEAD[ModelId.Gleaner] = 1.6; HEAD[ModelId.Crowman] = 2.6; HEAD[ModelId.Mower] = 2.9; HEAD[ModelId.Monitor] = 2.75; HEAD[ModelId.Slate] = 1.75; HEAD[ModelId.FerryDog] = 1.1; HEAD[ModelId.Neighbour] = 1.9; HEAD[ModelId.Lamplighter] = 2.7; HEAD[ModelId.Coalman] = 2.6; HEAD[ModelId.Goose] = 1.15;

class Plate {
  private readonly on: Flag; private readonly over: Flag; private readonly bare: Flag; private readonly spot: Mover; private readonly name: Txt; private readonly under: Txt; private readonly what: Txt; private readonly bar: Scale; private readonly soft: Scale; private readonly marks = h('span', 'marks');
  handle = 0; e = -1; x = 0; y = 0; private lag = 1;
  constructor(root: HTMLElement) {
    const name = h('b'), under = h('em'), what = h('p'), bar = h('i'), soft = h('i', 'soft');
    const el = h('div', 'plate', h('div', 'inner', h('div', 'title', this.marks, h('div', '', name, under)), h('div', 'long', soft, bar, svg(FLAME_MARK, 'l'), svg(FLAME_MARK, 'r')), what)); root.append(el);
    this.on = new Flag(el, 'on'); this.over = new Flag(el, 'over'); this.bare = new Flag(el, 'bare'); this.spot = new Mover(el); this.name = new Txt(name); this.under = new Txt(under); this.what = new Txt(what); this.bar = new Scale(bar, 'x'); this.soft = new Scale(soft, 'x');
  }
  /** Rare: somebody else has come near. */
  meet(e: number, handle: number) {
    this.e = e; this.handle = handle; this.lag = 1;
    const a = TRAIT_IDS[Elite.trait[e]!] ?? 'none', b = TRAIT_IDS[Elite.trait2[e]!] ?? 'none', two = b !== 'none';
    const n = Elite.name[e]!, own = n < -1 && n > ASKED_NAME ? JOB_WORDS[JobId.Quarry]!.bigs![-2 - n]! : null; this.name.set(own ? own.name : FINISHED[n]?.name ?? ''); this.bare.set(own !== null); const asked = n <= ASKED_NAME ? ASKED_TEXT[ASKED_NAME - n] : undefined; // whoever the Quarry sends has a bar at the top already
    this.under.set(own ? own.line : two ? `${TRAITS[a].under}, and ${TRAITS[b].under}` : TRAITS[a].under); // alloc-ok: once for each of them
    this.what.set(two ? `${TRAITS[a].line} ${TRAITS[b].line}` : TRAITS[a].line); // alloc-ok: once for each of them
    if (asked) { this.name.set(asked.name); this.under.set(asked.line); this.what.set(asked.does); }
    this.marks.replaceChildren(svg(TRAIT_MARK[a])); if (two) this.marks.append(svg(TRAIT_MARK[b])); // alloc-ok: once for each of them
  }
  leave() { this.e = -1; this.handle = 0; this.on.set(false); }
  frame(p: Projector, dt: number, pointed: boolean, above: number) {
    const e = this.e, share = Math.max(0, Health.hp[e]! / Math.max(1, Health.max[e]!)); this.lag = this.lag < share ? share : Math.max(share, this.lag - dt * (0.08 + (this.lag - share) * 2));
    this.bar.set(share); this.soft.set(this.lag); this.over.set(pointed);
    p.at(Transform.x[e]!, (HEAD[Model.id[e]!] ?? 2.2) * Math.max(0.5, Model.scale[e]!) + 0.35, Transform.z[e]!);
    // Whole on the screen, clear of the map and of the top edge.
    const u = screen.unit, half = 170 * u; this.y = Math.max(above, Math.min(screen.h - screen.hud - 60 * u, p.y));
    this.x = Math.max(half, Math.min((this.y - 80 * u < corner.foot ? Math.min(screen.w, corner.left) : screen.w) - half, p.x));
    this.spot.to(this.x, this.y); this.on.set(p.visible || pointed);
  }
}

export class Remembered {
  private readonly plates: Plate[] = []; private query: Query | null = null; private world: World | null = null; private timer = 0;
  constructor(root: HTMLElement) { for (let i = 0; i < PLATES; i++) this.plates.push(new Plate(root)); }

  private good(g: Game, e: number, hover: number) {
    if (e < 0 || !g.world.has(e, Elite) || g.world.has(e, Corpse) || Model.hidden[e] || Health.hp[e]! <= 0) return false;
    if (e === hover) return true;
    const dx = Transform.x[e]! - Transform.x[g.player]!, dz = Transform.z[e]! - Transform.z[g.player]!; if (dx * dx + dz * dz > FAR * FAR) return false;
    return !g.world.has(e, Brain) || (Brain.state[e]! >= S.Alert && Brain.state[e] !== S.Return);
  }
  private choose(g: Game, hover: number) {
    for (let i = 0; i < PLATES; i++) { const p = this.plates[i]!; if (p.handle && !this.good(g, g.world.deref(p.handle), hover)) p.leave(); }
    const q = this.query!;
    for (let k = -1; k < q.count; k++) {
      const e = k < 0 ? hover : q.ids[k]!; if (!this.good(g, e, hover)) continue;
      let free = -1, there = false; for (let i = 0; i < PLATES; i++) { const p = this.plates[i]!; if (p.e === e) there = true; else if (p.handle === 0 && free < 0) free = i; }
      if (there) continue; if (free < 0) { if (e !== hover) return; free = PLATES - 1; } this.plates[free]!.meet(e, g.world.ref(e));
    }
  }
  frame(g: Game, p: Projector, dt: number) {
    if (this.world !== g.world) { this.world = g.world; this.query = g.world.query(Elite, Transform); for (let i = 0; i < PLATES; i++) this.plates[i]!.leave(); } // alloc-ok: once in a night
    const hover = g.input.hover ? g.world.deref(g.input.hover) : -1, him = hover >= 0 && g.world.has(hover, Elite) ? hover : -1;
    if ((this.timer -= dt) <= 0 || him >= 0) { this.timer = 0.12; this.choose(g, him); }
    const last = (g.level.job && g.level.job.danger >= 0 ? 156 : 78) * screen.unit;
    for (let i = 0; i < PLATES; i++) {
      const a = this.plates[i]!; if (a.handle === 0) continue; if (g.world.deref(a.handle) !== a.e) { a.leave(); continue; }
      let top = last;
      // One never lies on another: whoever comes second goes under the first where they would meet.
      for (let j = 0; j < i; j++) { const b = this.plates[j]!; if (b.handle && Math.abs(b.x - a.x) < 330 * screen.unit && Math.abs(b.y - a.y) < 74 * screen.unit) top = Math.max(top, b.y + 78 * screen.unit); }
      a.frame(p, dt, a.e === him, top);
    }
  }
  clear() { for (let i = 0; i < PLATES; i++) this.plates[i]!.leave(); }
}
