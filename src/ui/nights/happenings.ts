/** Happenings (docs/NIGHTS.md, 9) in words: what stands there over it as she comes near, and one line when it begins and when it is done. Nothing to press. */
import { Transform } from '../../game/components.ts';
import { DRAWN, HAPPEN_IDS, Happen, Is, Now, RARE } from '../../game/data/happenings.ts';
import type { Game } from '../../game/game.ts';
import { goose, things as T } from '../../game/systems/happenings.ts';
import { scene } from '../../game/systems/scenes.ts';
import { COUNTED, EEL, FOUND, HAPPENINGS, HAT, HOP, LIKENESS, REMEMBER, RIDDLES, THERE, type Said } from '../../game/words/happenings.ts';
import { DOOR, LIKENESS_AT } from '../../world/homespots.ts';
import { Flag, h, Mover, screen, Txt } from '../dom.ts';
import type { Projector } from '../world.ts';
import type { Notices } from '../words.ts';

/** Seen from 6 m on. A sign is so high (pixels at 1080), and what is said in the middle of the picture ends so far down it. */
const NEAR = 6, TOP = 74, SAID = 0.335, NOWHERE = null as unknown as Projector;
const here = (s: Said, area: number) => (typeof s === 'string' ? s : s[area]!);
/** How high over it the words stand, by Happen. */
const TALL: readonly number[] = [1.75, 1.7, 2.5, 2.7, 1.1, 1.35, 1.7, 1.5, 0.7, 1.15, 0.95, 1.75, 0.85, 2, 1.75, 1.95, 1.9, 2];
/** The three places to stand on, when there is something to choose, each with its own words over it. */
class Choice {
  private readonly on: Flag; private readonly lit: Flag; private readonly spot: Mover; private readonly name: Txt; private readonly line: Txt;
  constructor(root: HTMLElement) { const n = h('b'), w = h('span'), el = h('div', 'sign aside oneof', h('div', '', n, w)); root.append(el); this.on = new Flag(el, 'on'); this.lit = new Flag(el, 'lit'); this.spot = new Mover(el); this.name = new Txt(n); this.line = new Txt(w); }
  frame(i: number, k: number, p: Projector) {
    this.on.set(i >= 0); if (i < 0) return;
    this.name.set(scene.choices[k]!); this.line.set(scene.under[k]!); this.lit.set(T.held[i]! > 0);
    p.at(T.x[i]!, T.y[i]! + 0.25, T.z[i]!); this.spot.to(p.x, p.y);
  }
}

export class Aside {
  private readonly on: Flag; private readonly lit: Flag; private readonly spot: Mover; private readonly name: Txt; private readonly line: Txt; private readonly choices: Choice[];
  constructor(root: HTMLElement) {
    this.choices = [0, 1, 2].map(() => new Choice(root));
    const n = h('b'), w = h('span'), el = h('div', 'sign aside', h('div', '', n, w)); root.append(el);
    this.on = new Flag(el, 'on'); this.lit = new Flag(el, 'lit'); this.spot = new Mover(el); this.name = new Txt(n); this.line = new Txt(w);
  }
  /** `said`: something is being said over the picture. What there is to choose goes on having its names meanwhile, and only a sign that would stand in those words waits. */
  frame(g: Game, p: Projector, covered: boolean, said: boolean) {
    const e = g.player; let best = -1, least = NEAR * NEAR;
    if (e >= 0 && !covered && !g.home.inside && g.home.passing === 0 && !g.ps.dead) {
      const x = Transform.x[e]!, z = Transform.z[e]!;
      for (let i = 0; i < T.count; i++) {
        const is = T.is[i]!, of = T.of[i]!;
        // What she carries, and what is over, has nothing to say. Of the two candles the one that is out speaks.
        if ((is !== Is.Waits && is !== Is.Busy) || (is === Is.Busy && ((of === Happen.boot && T.part[i] === 1) || of === Happen.breath || of === Happen.draught || ((of === Happen.eel || of === Happen.hopscotch) && T.part[i] === 0)))) continue;
        // Off her head and under an arm, a hat has nothing to say, and nor has she while she runs.
        if (of === Happen.hat && T.part[i] === 1 && is === Is.Busy) continue;
        // Whoever hides does not say so.
        if (of === Happen.hiding && T.part[i]! > 0) continue;
        // Of the bigger ones only the thing itself speaks, and who has still to be fetched; what there is to choose has its own words.
        if (RARE.includes(of) && T.part[i]! > 0 && (of !== Happen.likeness || is === Is.Busy)) continue;
        const dx = T.x[i]! - x, dz = T.z[i]! - z, d = dx * dx + dz * dz; if (d < least) { least = d; best = i; }
      }
    }
    this.choose(p, best >= 0 && e >= 0);
    if (best < 0) { this.on.set(this.hangs(g, p, covered || said)); return; }
    const of = T.of[best]!, area = g.run.area, t = HAPPENINGS[HAPPEN_IDS[of]!];
    if (of === Happen.stones && T.asked) { this.name.set(T.asked.names[T.part[best]!]!); this.line.set(RIDDLES[T.asked.riddle]!.asks); }
    else if (T.part[best] === 1 && of === Happen.boot) { const l = THERE.boot[area]!; this.name.set(l[0]); this.line.set(l[1]); }
    else if (T.part[best] === 1 && of === Happen.dog) { this.name.set(THERE.dog[0]); this.line.set(THERE.dog[1]); }
    else if (T.part[best] === 1 && of === Happen.eel) { this.name.set(EEL.there[0]); this.line.set(EEL.there[1]); }
    else if (of === Happen.hat && T.part[best] === 1) { const t = HAT.goose[goose.runs]!; this.name.set(t[0]); this.line.set(t[1]); }
    else if (of === Happen.hat && T.is[best] === Is.Busy && T.is[best + 1] === Is.Busy) { this.name.set(t.name as string); this.line.set(HAT.give); }
    else if (T.part[best] === 1 && of === Happen.hopscotch) { const k = Math.round(T.held[best]! * HOP.squares.length); this.name.set(HOP.squares[k] ?? ''); this.line.set(k === HOP.squares.length - 1 ? HOP.tenth : ''); }
    else if (of === Happen.likeness && T.part[best]! > 0) { const w = T.part[best] === 1 ? LIKENESS.mark : LIKENESS.away; this.name.set(w[0]); this.line.set(w[1]); }
    else if ((of === Happen.cards || of === Happen.well) && T.is[best] === Is.Busy && scene.name) { this.name.set(scene.name); this.line.set(scene.line); }
    else { this.name.set(here(t.name, area)); this.line.set(here(T.is[best] === Is.Busy ? t.busy : t.line, area)); }
    this.lit.set(T.held[best]! > 0 && T.is[best] === Is.Waits);
    p.at(T.x[best]!, T.y[best]! + (of === Happen.hat && T.part[best] === 1 ? 1.5 : TALL[of]!), T.z[best]!); this.spot.to(p.x, p.y); this.on.set(!said || p.y - TOP * screen.unit > screen.h * SAID);
  }
  /** What may be chosen now, each over its own place on the floor. */
  private choose(p: Projector, on: boolean) {
    let a = -1, b = -1, c = -1;
    if (on && scene.open) for (let i = 0; i < T.count; i++) if ((T.of[i] === Happen.cards || T.of[i] === Happen.well) && T.is[i] === Is.Waits) { if (T.part[i] === 1) a = i; else if (T.part[i] === 2) b = i; else if (T.part[i] === 3) c = i; }
    this.choices[0]!.frame(a, 0, p); this.choices[1]!.frame(b, 1, p); this.choices[2]!.frame(c, 2, p);
  }
  /** In the Late House: what somebody has drawn of her. */
  private hangs(g: Game, p: Projector, covered: boolean): boolean {
    const n = g.home.register.counts[DRAWN] ?? 0, h = g.dungeon.home, e = g.player;
    if (!n || !h || e < 0 || covered || !g.home.inside || g.home.talking || g.home.reading || g.home.booking) return false;
    const x = h.door.x + LIKENESS_AT.x - DOOR.x, z = h.door.z + LIKENESS_AT.z - DOOR.z; if ((Transform.x[e]! - x) ** 2 + (Transform.z[e]! - z) ** 2 > 1.7 * 1.7) return false;
    const t = LIKENESS.hangs[Math.min(4, n) - 1]!; this.name.set(t[0]); this.line.set(t[1]); this.lit.set(false); p.at(x, LIKENESS_AT.y + 0.5, z); this.spot.to(p.x, p.y);
    return true;
  }
  clear() { this.on.set(false); this.choose(NOWHERE, false); }
}

/** One event of theirs, said over the picture. */
export function tell(g: Game, n: Notices, i: number) {
  const ev = g.events, of = ev.c[i]!, what = ev.b[i]!, area = g.run.area, t = HAPPENINGS[HAPPEN_IDS[of]!]; if (!t) return;
  let s = '';
  if (what === Now.Begins) s = here(t.begins, area); else if (what === Now.Done) s = (RARE.includes(of) && scene.done) || here(t.done, area); else if (what === Now.Over) s = here(t.over, area);
  else if (RARE.includes(of)) s = scene.said;
  else if (of === Happen.change && ev.v[i]! < 3) s = COUNTED[ev.v[i]! - 1]!;
  else if (of === Happen.hopscotch) s = ev.v[i] === 0 ? HOP.slip : '';
  else if (of === Happen.hat) s = HAT.said[ev.v[i]! - 1]!;
  else if (of === Happen.hiding) s = FOUND[ev.v[i]! - 1]!;
  else if (of === Happen.eel) s = EEL.knocked[ev.v[i]! - 1]!;
  else if (of === Happen.situp) s = REMEMBER[g.home.night % REMEMBER.length]![ev.v[i]! - 1]!;
  else if (of === Happen.boot) s = THERE.boot[area]![0];
  if (s) n.say(of === Happen.letter ? here(t.name, area) : '', s, 'aside');
}
