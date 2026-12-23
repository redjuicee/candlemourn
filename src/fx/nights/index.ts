/**
 * What docs/NIGHTS.md looks like in the world: the dishes by the lamps, the kindnesses that show, the well-remembered, and a stub of
 * candle burning down. Everything here reads: `g.run` (offers, gifts, stubs), the Elite component, and these events:
 *   Offered (b, c, x/z), Kindness (c, x/z), Kind (c, a, x/y/z, dx/dz, v), Remembered (a, c, b), TraitDone (a, c, x/z, dx/dz, v, w), Stub (c).
 */
import { LIKE_KIND } from '../../game/data/finds.ts';
import { Ev } from '../../core/events.ts';
import { smooth } from '../../core/math.ts';
import type { View } from '../../engine/view.ts';
import { Zone } from '../../game/components.ts';
import type { Game } from '../../game/game.ts';
import type { Fx } from '../index.ts';
import type { Rgb } from '../palette.ts';
import { makeNoise } from '../textures.ts';
import * as R from '../recipes.ts';
import { D } from '../decals.ts';
import { Dishes } from './dishes.ts';
import { Finds } from './finds.ts';
import { Happenings } from './happenings.ts';
import { Kindnesses } from './kind.ts';
import { P, spread } from '../particles.ts';
import { small } from './small.ts';
import { chairGeometry, dishGeometry, Props } from './props.ts';
import { Remembered } from './remembered.ts';
import { STUB } from './colors.ts';
import { S } from '../solids.ts';

/** Seconds the stubs are seen when one has burned down, and when she goes on down with them. */
const SHOWN = 3.2, GOES = 0.9;

export class Nights {
  readonly dishes: Props; readonly chairs: Props;
  private readonly fx: Fx;
  private readonly offers: Dishes; private readonly kinds: Kindnesses; private readonly finds: Finds; private readonly crowned: Remembered; private readonly aside: Happenings;
  /** Stubs over her: how long they have been there (-1 when they are not), how many, and whether one of them goes out (1) or is lit after all (-1); then how many she is known to have. */
  private readonly s = new Float32Array([-1, 0, 0, 0]);

  constructor(fx: Fx, v: View) {
    this.fx = fx;
    const noise = makeNoise();
    this.dishes = new Props('fx dishes', dishGeometry(), 16, noise, false); this.chairs = new Props('fx chairs', chairGeometry(), 4, noise, false);
    this.dishes.add(v.scene); this.chairs.add(v.scene);
    this.offers = new Dishes(fx, this.dishes); this.kinds = new Kindnesses(fx, this.chairs); this.finds = new Finds(fx); this.crowned = new Remembered(fx); this.aside = new Happenings(fx, this.dishes);
  }

  attach(g: Game) {
    this.offers.clear(); this.kinds.clear(); this.finds.clear(); this.crowned.attach(g); this.s[0] = -1; this.s[3] = g.run.stubs;
    // Further down in the same sitting: she stands there with what is left to her.
    if (g.run.depth > 0 && g.level.seconds < 1) { this.s[0] = -0.9; this.s[1] = g.run.stubs; this.s[2] = 0; }
  }

  /** True when the event was one of its own. */
  event(g: Game, i: number): boolean {
    const b = g.events;
    switch (b.type[i]) {
      case Ev.Offered: this.offers.offered(); return true;
      case Ev.Kindness: this.offers.taken(b.x[i]!, b.z[i]!); return true;
      case Ev.Kind: this.kinds.event(g, i, b.c[i]!); return true;
      case Ev.Find: { if (this.finds.event(g, i)) return true; const k = LIKE_KIND[b.c[i]!] ?? -1; if (k >= 0) this.kinds.event(g, i, k); return true; }
      case Ev.Impact: if (b.a[i] === g.player) this.finds.worked(g); return false;
      case Ev.Fond: this.finds.fond(); return true;
      case Ev.Year: this.finds.year(g); return true;
      case Ev.Way: if (g.events.c[i] === 0) this.finds.year(g); return true;
      case Ev.Deed: this.finds.deed(); return true;
      case Ev.Remembered: this.crowned.comes(g, b.a[i]!); return true;
      case Ev.TraitDone: this.crowned.does(g, i); return true;
      case Ev.Happen: this.aside.event(g, i); return true;
      case Ev.Stub: { const n = b.c[i]!, less = n < this.s[3]!; this.s[0] = 0; this.s[1] = less ? n + 1 : n; this.s[2] = less ? 1 : -1; this.s[3] = n; return true; }
      case Ev.TelegraphEnd: this.crowned.ends(g, b.a[i]!); return false;
      case Ev.Death: this.crowned.goes(g, i); return false;
      default: return false;
    }
  }

  frame(g: Game, alpha: number, warm: boolean) {
    this.dishes.begin(); this.chairs.begin();
    this.offers.frame(g); this.aside.frame(g); this.kinds.frame(g, alpha); this.finds.frame(g); this.crowned.frame(g, alpha); this.stubs();
    this.dishes.end(warm); this.chairs.end(warm);
  }
  /** A stretch of hot cobbles, for the presenter that draws what lies on the floor. */
  cobble(e: number, x: number, y: number, z: number, age: number, left: number) { const w = this.kinds.w; w[0] = x; w[1] = y; w[2] = z; w[3] = Zone.dx[e]!; w[4] = Zone.dz[e]!; w[5] = Zone.len[e]!; w[6] = Zone.radius[e]!; w[7] = age; w[8] = left; this.kinds.cobble(e); }
  /** A thread from a place to somebody: the cold hands drink through it. */
  pull(g: Game, x: number, y: number, z: number, to: number, ex: number, ez: number, c: Rgb) { this.kinds.thread(g, x, y, z, to, ex, ez, c); }

  /** Three small ends of candle over her, side by side. The one that has burned down goes out, and its smoke stays for a moment. */
  private stubs() {
    const s = this.s, fx = this.fx, p = fx.parts;
    if (s[0]! < -0.95) return;
    const was = s[0]!, now = (s[0] = was + fx.dt);
    if (now < 0) return;
    if (now > SHOWN) { s[0] = -1; return; }
    const n = s[1]!, on = smooth(0, 0.35, now) * smooth(SHOWN, SHOWN - 0.6, now), rise = 2.6 + 0.15 * smooth(0, 0.6, now);
    for (let i = 0; i < n; i++) {
      const out = s[2]! > 0 && i === n - 1, side = (i - (n - 1) / 2) * 0.62, x = fx.px + side * Math.SQRT1_2, z = fx.pz - side * Math.SQRT1_2, y = fx.py + rise;
      const k = on * (out ? smooth(GOES, GOES - 0.35, now) * (0.75 + 0.25 * Math.sin(now * 31)) : s[2]! < 0 && i === n - 1 ? smooth(0.4, 0.8, now) : 1);
      fx.solids.show(S.Candle, STUB, 1.1, 0.2 * k, x, y - 0.16, z, 0.1 * on, 0.16 * on, 0.1 * on, 0, 1, 0, i, 0.3 + i * 0.2);
      if (k > 0.02) { small(fx, x, y, z, 0.17 * k, 0.52 * k, 1.35, 0.2 + i * 0.27, 0, 0, R.flash.color); p.show(P.Glow, R.flash.color, 0.13 * k, x, y + 0.16, z, 0, 1, 0, 0.62, 0.62, 0.4, 0.3); }
      if (out && was < GOES && now >= GOES) { for (let q = 0; q < 8; q++) p.spawn(R.wisp, x, y + 0.03, z, spread(0.04), 0.4, spread(0.04), 1.4, q * 0.1); p.burst(R.emberFall, 5, x, y, z, 0.03, 0.4, 0.3); }
    }
    if (n > 0) fx.decals.push(D.Glow, fx.px, fx.py, fx.pz, 2.2, 0, 1, 0, R.flash.color, 0.05 * on, 0, 0);
  }
}
