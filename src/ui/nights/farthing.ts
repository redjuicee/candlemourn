/** Over Farthing and over his bowl: what a click there would do. F close by does the first. He is always near her, so it is said only when she points at him, or the first few times. */
import { cap } from '../caps.ts';
import { Doorway, Transform } from '../../game/components.ts';
import { BOWL, DOG, DogNews, DogAsk } from '../../game/data/farthing.ts';
import type { Game } from '../../game/game.ts';
import { bodyOf, Do, farthing, isHers, mayPet, stays } from '../../game/systems/farthing.ts';
import { FARTHING_UI as W, LEARNED } from '../../game/words/farthing.ts';
import { Flag, h, Mover, Txt } from '../dom.ts';
import type { Projector } from '../world.ts';
import type { Notices } from '../words.ts';

/** So many times he says of himself that he would like it. */
const SHY = 4;
export class DogSign {
  private readonly on: Flag; private readonly lit: Flag; private readonly spot: Mover; private readonly name: Txt; private readonly line: Txt; private readonly key: Flag;
  /** Everything is right for it: for the hint. */
  offers = false;
  constructor(root: HTMLElement) {
    const n = h('b'), w = h('span'), el = h('div', 'sign his', h('div', '', n, cap('take'), w)); root.append(el);
    this.on = new Flag(el, 'on'); this.lit = new Flag(el, 'lit'); this.key = new Flag(el, 'key'); this.spot = new Mover(el); this.name = new Txt(n); this.line = new Txt(w);
  }
  frame(g: Game, p: Projector, covered: boolean) {
    this.offers = false;
    if (!isHers(g.home.candles) || covered || g.home.passing > 0 || g.ps.dead || g.home.talking > 0) { this.on.set(false); return; }
    const over = g.input.hover ? g.world.deref(g.input.hover) : -1;
    if (over >= 0 && g.world.has(over, Doorway) && Doorway.index[over] === BOWL) {
      this.on.set(true); this.lit.set(true); this.key.set(false); this.name.set(W.bowl); this.line.set(stays(g) ? W.stays : W.comes);
      p.at(Transform.x[over]!, 0.55, Transform.z[over]!); this.spot.to(p.x, p.y); return;
    }
    const e = bodyOf(g), down = farthing.doing === Do.Down, may = e >= 0 && farthing.lean === 0 && farthing.still > 0.35 && mayPet(g);
    this.offers = may && farthing.still > 1.5;
    if (e < 0 || (!may && !down)) { this.on.set(false); return; }
    const x = Transform.x[e]!, z = Transform.z[e]!, dx = g.input.aimX - x, dz = g.input.aimZ - z, points = over < 0 && dx * dx + dz * dz < 0.8, shy = (g.home.register.counts[DOG.petted] ?? 0) < SHY && farthing.still > 1.2;
    this.on.set(points || shy || down); this.lit.set(points && may); this.key.set(may);
    this.name.set(W.name); this.line.set(down ? W.down : farthing.doing === Do.Sleep ? W.asleep : W.sign);
    p.at(x, 1.15, z); this.spot.to(p.x, p.y);
  }
  /** F: pets him, when he is near and nobody is awake. True when he was. */
  pet(g: Game): boolean { if (!mayPet(g) || farthing.still < 0.1) return false; g.commands.dog(DogAsk.Pet); return true; }
  clear() { this.on.set(false); this.offers = false; }
}

let warned = -99;
/** One event of his, said over the picture. */
export function dogTold(g: Game, n: Notices, i: number) {
  const ev = g.events, v = ev.v[i]!;
  switch (ev.c[i]) {
    case DogNews.Home: n.say(W.name, W.home, 'kindly'); break;
    case DogNews.Learned: { const l = LEARNED[v - 1]; if (l) n.say(l.name, l.now, 'kindly'); break; }
    case DogNews.Digs: n.say('', v > 0 ? W.jar : W.letter, 'aside'); break;
    case DogNews.Bowl: n.say('', v > 0 ? W.nowStays : W.nowComes, 'aside'); break;
    case DogNews.Warns: if (Math.abs(g.time - warned) > 60) { warned = g.time; n.say('', W.warns, 'aside'); } break;
  }
}
