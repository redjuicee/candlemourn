/** Kindnesses that show (docs/NIGHTS.md, 1): what they do by themselves comes as Ev.Kind, what is always there is read from `g.run.gifts`. */
import type { Query } from '../../core/ecs.ts';
import { lerp, saturate, smooth, TAU } from '../../core/math.ts';
import { LightFlag } from '../../engine/lights.ts';
import { Corpse, Fighter, Health, Model, Motion, Status, Transform } from '../../game/components.ts';
import { Kind, KINDNESS, kindFor } from '../../game/data/nights.ts';
import type { Game } from '../../game/game.ts';
import { ModelId, Side } from '../../game/ids.ts';
import { anchorTo, at, Bone } from '../anchors.ts';
import { A, type Swing } from '../arcs.ts';
import { D } from '../decals.ts';
import type { Fx } from '../index.ts';
import { EMBER, HOME, SOUL, type Rgb } from '../palette.ts';
import { P, rnd, spread, type Spec } from '../particles.ts';
import * as R from '../recipes.ts';
import { COATS, DOG, HERS, MILK, NETTLE, OWN_LIGHT, PALE_GOLD, WINDOW } from './colors.ts';
import type { Props } from './props.ts';
import { burn } from './small.ts';

const SHELL_BROWN: Rgb = [0.2, 0.085, 0.035], BLACK: Rgb = [0, 0, 0], EARTH: Rgb = [0.13, 0.09, 0.055];
const gold: Spec = { ...R.mote, color: [2.4, 1.6, 0.75], life: 0.9, size: 0.05 };
const goldSpark: Spec = { ...R.spark, color: [3, 1.9, 0.8], life: 0.4, stretch: 0.04 };
const milkDrop: Spec = { ...R.drop, color: [1.15, 1.25, 1.35], life: 0.6, size: 0.05, end: 0.03 };
const milkMist: Spec = { ...R.wisp, color: [0.34, 0.4, 0.48], life: 0.9, size: 0.09, end: 0.34, gravity: 0.25, cover: 0.32 };
const nettleSpark: Spec = { ...R.spark, color: [1.5, 2.6, 0.5], life: 0.42, size: 0.024, stretch: 0.05 };
const leaf: Spec = { ...R.drop, color: [0.4, 0.7, 0.16], life: 0.7, size: 0.03, end: 0.02, gravity: 5, drag: 2, wobble: 0.3 };
const steam: Spec = { ...R.wisp, color: [0.42, 0.38, 0.32], life: 1.3, size: 0.09, end: 0.36, gravity: -0.8, cover: 0.3 };
const frostMote: Spec = { ...R.paleMote, color: [0.7, 1.2, 1.9], life: 0.9, size: 0.035, gravity: -0.3 };
const dustOfLight: Spec = { ...R.mote, color: [2.2, 1.5, 0.75], life: 1.1, size: 0.03, gravity: 0.5 };
const goldFlare: Spec = { ...R.flare, color: [2.9, 2, 0.95], life: 0.18 };
const trayRing: Swing = { ...R.reap1, color: HERS, gain: 0.9, cover: 0.05, from: 1.3, to: -1.3, r0: 0.4, h0: 0.95, r1: 1, h1: 0.85, linger: 0.16 };
const hearthWall: Swing = { ...R.dawnWall, color: [2.3, 1.0, 0.3], gain: 0.8, cover: 0.12, h1: 1.5, r0: 0.18, r1: 0.22, linger: 1.1, grow: 3.4 };
/** How her dog bites: the claws of the others, but cold. */
const bite: Swing = { ...R.claw, color: DOG, gain: 1.4 };
/** One mote for each class's own light. */
const ownMotes: readonly Spec[] = OWN_LIGHT.map((c): Spec => ({ ...R.mote, color: [c[0] * 1.2, c[1] * 1.2, c[2] * 1.2], life: 0.8 }));

const THREADS = 14, SHAFTS = 6, CHAIRS = 4, T_LIFE = 0.34, S_LIFE = 0.95;

export class Kindnesses {
  private readonly fx: Fx; private readonly props: Props;
  // Threads: from a place to somebody, or to a place.
  private readonly tOn = new Float32Array(THREADS); private readonly tx = new Float32Array(THREADS); private readonly ty = new Float32Array(THREADS); private readonly tz = new Float32Array(THREADS); private readonly tTo = new Int32Array(THREADS); private readonly ex = new Float32Array(THREADS); private readonly ey = new Float32Array(THREADS); private readonly ez = new Float32Array(THREADS);
  private readonly tColor: Rgb[] = new Array<Rgb>(THREADS).fill(HERS); private tNext = 0;
  private readonly sOn = new Float32Array(SHAFTS); private readonly sx = new Float32Array(SHAFTS); private readonly sz = new Float32Array(SHAFTS); private readonly sTo = new Int32Array(SHAFTS); private sNext = 0;
  private readonly hOn = new Float32Array(CHAIRS); private readonly hFor = new Float32Array(CHAIRS); private readonly hx = new Float32Array(CHAIRS); private readonly hz = new Float32Array(CHAIRS); private readonly hRot = new Float32Array(CHAIRS); private readonly hBy = new Int32Array(CHAIRS); private hNext = 0;
  /** The first one is free: how long since it held (or -1). One more log: the same. Then: how much of the small lights there is, and how much has gone off just now: a crowd going down together is not to be a white wall. */
  private readonly m = new Float32Array([-1, -1, 0, 0]);
  private bodies: Query | null = null; private world: Game['world'] | null = null;

  constructor(fx: Fx, chairs: Props) { this.fx = fx; this.props = chairs; }
  clear() { this.tOn.fill(0); this.sOn.fill(0); this.hOn.fill(0); this.m[0] = this.m[1] = -1; this.m[2] = this.m[3] = 0; }

  /** From (x, y, z) to somebody, or to where dx/dz point. */
  thread(g: Game, x: number, y: number, z: number, to: number, ex: number, ez: number, c: Rgb) {
    const i = this.tNext; this.tNext = (i + 1) % THREADS;
    this.tOn[i] = 1; this.tx[i] = x; this.ty[i] = y; this.tz[i] = z; this.tTo[i] = to >= 0 ? g.world.ref(to) : 0; this.ex[i] = ex; this.ey[i] = 1; this.ez[i] = ez; this.tColor[i] = c;
  }

  /** Chestnuts, by far the most often seen: where, how wide and how small it is stand in `fx.spot`. */
  private pops() {
    const fx = this.fx, p = fx.parts, s = fx.spot, x = s[0]!, y = s[1]!, z = s[2]!, r = s[3]!, few = s[4]!;
    // It pops: a crack of light, brown shells flying, a small ring as wide as it reaches.
    const R0 = r > 0 ? r : KINDNESS.chestnuts.radius;
    p.spawn(goldFlare, x, y + 0.7, z, 0, 0, 0, 0.35 + 0.6 * few); p.burst(R.fireSmall, 4 * few, x, y + 0.6, z, 0.12, 2, 0.6); p.ring(goldSpark, 4 + 9 * few, x, y + 0.6, z, 0.2, R0 * 3, 1.6, 0.9); p.burst(R.ember, 4, x, y + 0.6, z, 0.2, 1.5, 1);
    fx.solids.chips(SHELL_BROWN, 0.5, 3 + 4 * few, x, y + 0.7, z, y, 0, 0, 4, 3.4, 0.1, 1.8);
    fx.stamp(D.Shock, x, y, z, R0 * 1.05, 0, 1, 0.12, HERS, 0.34 * few, 0.04, 0.24);
    if (few > 0.4) fx.lights.flash(x, y + 1, z, HERS, 1.1 * few, R0 * 1.5, 0.2);
  }

  /** `k`: which kindness; a find borrows the look of one. */
  event(g: Game, i: number, k: number) {
    const b = g.events, fx = this.fx, p = fx.parts, a = b.a[i]!, dx = b.dx[i]!, dz = b.dz[i]!, r = b.v[i]!, who = a >= 0 && g.world.isAlive(a) ? a : -1, y = who >= 0 ? Transform.y[who]! : 0;
    // Some are done to somebody and some in a place: whichever it is, the place is known.
    const some = b.x[i] !== 0 || b.z[i] !== 0, x = some ? b.x[i]! : who >= 0 ? Transform.x[who]! : fx.px, z = some ? b.z[i]! : who >= 0 ? Transform.z[who]! : fx.pz;
    // What comes often is smaller the more of it there is.
    let few = 1;
    if (k === Kind.chestnuts || k === Kind.thread || k === Kind.window || k === Kind.smallLights || k === Kind.nettles || k === Kind.elbows) { few = 1 / (1 + this.m[3]! * 0.45); this.m[3] = Math.min(12, this.m[3]! + 1); }
    switch (k) {
      case Kind.chestnuts: { const s = fx.spot; s[0] = x; s[1] = y; s[2] = z; s[3] = r; s[4] = few; this.pops(); break; }
      case Kind.thread: {
        // From whoever was struck to the next, and a knot of light where it holds.
        const from = b.y[i]! > 0 ? b.y[i]! : 1, far = r > 0 ? r : 3, tx = who >= 0 ? Transform.x[who]! : x + dx * far, tz = who >= 0 ? Transform.z[who]! : z + dz * far;
        const near = Math.abs(tx - x) + Math.abs(tz - z) < 0.2; // the event stands where it arrives: then it comes from the way it points
        this.thread(g, near ? x - dx * far : x, from, near ? z - dz * far : z, who, tx, tz, PALE_GOLD);
        p.spawn(goldFlare, tx, 1.05, tz, 0, 0, 0, 0.3 + 0.5 * few); p.burst(goldSpark, 2 + 4 * few, tx, 1.05, tz, 0.05, 2.4, 1);
        break;
      }
      case Kind.milk: p.burst(milkDrop, 7, x, y + 1.1, z, 0.1, 1.7, 1.6, dx * 1.2, dz * 1.2); p.burst(milkMist, 2, x, y + 0.9, z, 0.2, 0.4, 0); break;
      case Kind.elbows:
        fx.arcs.play(trayRing, x, y, z, dx === 0 && dz === 0 ? 0 : Math.atan2(dx, dz), 1.1);
        p.burst(R.dust, 5, x, y + 0.5, z, 0.2, 1.3, 0.5, dx * 3, dz * 3, 0.9); p.spawn(goldFlare, x, y + 1.05, z, 0, 0, 0, 1.3); p.burst(goldSpark, 8, x, y + 1.05, z, 0.1, 2.5, 1, dx * 3.5, dz * 3.5); fx.stamp(D.Shock, x, y, z, 1.2, 0, 1, 0.2, HERS, 0.6, 0.05, 0.3);
        break;
      case Kind.saidTwice:
        // The skill draws itself again; this only says whose voice it is: two rings, one after the other.
        for (let s = 0; s < 2; s++) fx.stamp(D.Shock, fx.px, fx.py, fx.pz, 1.3 + s * 0.35, 0, 1, 0.14, PALE_GOLD, 0.9 - s * 0.25, 0, 0.42, s * 0.16);
        p.ring(gold, 12, fx.px, fx.py + 1, fx.pz, 0.45, 1.1, 0.4); p.spawn(goldFlare, fx.px, fx.py + 1.3, fx.pz, 0, 0, 0, 1);
        break;
      case Kind.chair: {
        const n = this.hNext, turn = who >= 0 ? Transform.rot[who]! : dx === 0 && dz === 0 ? Transform.rot[g.player]! : Math.atan2(dx, dz); this.hNext = (n + 1) % CHAIRS;
        this.hOn[n] = 0.001; this.hFor[n] = b.w[i]! > 0 ? b.w[i]! : KINDNESS.chair.seconds; this.hx[n] = x; this.hz[n] = z; this.hRot[n] = turn; this.hBy[n] = who >= 0 ? g.world.ref(who) : 0;
        p.ring(R.dust, 9, x, 0.12, z, 0.25, 1.1, 0.3, 0.8); p.burst(gold, 8, x, 0.9, z, 0.3, 0.7, 0.5); fx.stamp(D.Shock, x, 0, z, 1.5, 0, 1, 0.25, HERS, 0.5, 0.05, 0.5);
        break;
      }
      case Kind.smallLights: p.spawn(goldFlare, x, y + 0.9, z, 0, 0, 0, 0.25 + 0.5 * few); p.burst(R.fireSmall, 3, x, y + 0.9, z, 0.08, 0.9, 0.6); p.burst(goldSpark, 4, x, y + 0.9, z, 0.05, 2, 1); break;
      case Kind.window: { const n = this.sNext; this.sNext = (n + 1) % SHAFTS; this.sOn[n] = 0.001; this.sx[n] = x; this.sz[n] = z; this.sTo[n] = who >= 0 ? g.world.ref(who) : 0; p.burst(dustOfLight, 12, x, y + 1.5, z, 0.45, 0.35, 0.2); p.spawn(goldFlare, x, y + 1.1, z, 0, 0, 0, 0.4 + 0.6 * few); fx.lights.flash(x, y + 1.8, z, WINDOW, 1.4 * few, 4.2, 0.8); break; }
      case Kind.dog: {
        // b: 0 it comes, 1 it bites, 2 it lies down, 3 it gets up. A breath of cold light each time, larger when it comes.
        const what = b.b[i]!, much = what === 1 ? 0.5 : what === 2 ? 0.7 : 1.4;
        if (what === 1) { const s = Math.sin(Transform.rot[a]!), c = Math.cos(Transform.rot[a]!); fx.smear(bite, x + s * 0.3, y, z + c * 0.3, Transform.rot[a]!, 1.15, 0); p.burst(frostMote, 5, x + s * 0.9, y + 0.7, z + c * 0.9, 0.12, 1.2, 0.6); break; }
        p.burst(frostMote, 12 * much, x, y + 0.6, z, 0.3, 0.8, 0.8); p.burst(milkMist, 3 * much, x, y + 0.4, z, 0.3, 0.5, 0.2); fx.stamp(D.Shock, x, y, z, 1.4 * much, 0, 1, 0.18, DOG, 0.7, 0, 0.5);
        if (what === 0) fx.stamp(D.Dark, x, y, z, 1.4, 0, 1, 0, BLACK, 0, 0.6, 0.8);
        break;
      }
      case Kind.nettles: p.ring(nettleSpark, 12, fx.px, fx.py + 0.7, fx.pz, 0.35, 4.2, 0.9); p.burst(leaf, 5, fx.px, fx.py + 0.6, fx.pz, 0.4, 2, 1.4); fx.stamp(D.Shock, fx.px, fx.py, fx.pz, 1.4, 0, 1, 0.16, NETTLE, 0.6, 0, 0.3); if (who >= 0) { p.burst(nettleSpark, 8, x, y + 1, z, 0.08, 2.6, 1.2); this.thread(g, fx.px, fx.py + 0.8, fx.pz, who, x, z, NETTLE); } break;
      case Kind.firstFree: this.m[0] = 0; p.ring(goldSpark, 16, fx.px, fx.py + 1, fx.pz, 0.85, 2.6, 0.8); p.spawn(goldFlare, fx.px + dx * -0.6, fx.py + 1.1, fx.pz + dz * -0.6, 0, 0, 0, 0.7); fx.lights.flash(fx.px, fx.py + 1.6, fx.pz, PALE_GOLD, 1.8, 4, 0.3); break;
      case Kind.soup: for (let s = 0; s < 4; s++) p.spawn(steam, fx.px + spread(0.25), fx.py + 1 + spread(0.2), fx.pz + spread(0.25), spread(0.15), 0.4, spread(0.15), 1, s * 0.08); p.ring(gold, 14, fx.px, fx.py + 0.2, fx.pz, 0.5, 0.2, 2.1, 1.2); fx.stamp(D.Glow, fx.px, fx.py, fx.pz, 1.5, 0, 1, 0, HOME, 0.3, 0, 0.8); break;
      case Kind.kindWord: p.spawn(R.paleFlare, x, y + 1.2, z, 0, 0, 0, 1.4); p.burst(R.paleMote, 12, x, y + 1.1, z, 0.25, 0.6, 1.1); fx.stamp(D.Shock, x, y, z, 1.1, 0, 1, 0.2, SOUL, 0.6, 0, 0.45); break;
      case Kind.oneMoreLog: this.log(); break;
      // Peal comes back in: the ring that ran out closes on her again.
      case Kind.fullCircles: this.closing(x, z, r > 0 ? r : 5, b.w[i]! > 0 ? b.w[i]! : 0.4, OWN_LIGHT[1]!); break;
      case Kind.oneForLuck: for (let s = 0; s < 3; s++) fx.stamp(D.Shock, x, y, z, (r > 0 ? r : 8) * (1 - s * 0.22), 0, 1, 0.14, OWN_LIGHT[1]!, 1.1 - s * 0.25, 0.04, 0.7, s * 0.1); p.ring(ownMotes[1]!, 30, x, 0.6, z, 0.6, (r > 0 ? r : 8) * 0.9, 1.4, 1.3); fx.lights.flash(x, 2, z, OWN_LIGHT[1]!, 3, 9, 0.6); break;
      case Kind.familyStone: this.thread(g, x, 1, z, who, x, z, OWN_LIGHT[2]!); if (who >= 0) p.burst(ownMotes[2]!, 7, Transform.x[who]!, 1, Transform.z[who]!, 0.1, 1.6, 0.6); break;
      // Thrown earth takes root: a small wreath of green round whoever stands in it.
      case Kind.goodSoil: fx.stamp(D.Shock, x, y, z, (r > 0 ? r : 0.5) + 0.7, 0, 1, 0.4, OWN_LIGHT[2]!, 0.6, 0.12, 0.8); p.ring(ownMotes[2]!, 8, x, y + 0.1, z, (r > 0 ? r : 0.5) + 0.2, -0.3, 1.1, 1.1); fx.solids.chips(EARTH, 0, 4, x, y + 0.2, z, y, 0, 0, 1.2, 1.8, 0.07, 1.4); break;
      case Kind.stairs: p.spawn(R.column, x, 0, z, 0, 3.2, 0, 0.7); p.burst(gold, 14, x, 0.4, z, 0.25, 0.9, 1.6); break;
      default: {
        const own = kindFor(k), c = own >= 0 ? OWN_LIGHT[own]! : HERS, reach = r > 0 ? r : 1.4;
        fx.stamp(D.Shock, x, y, z, reach, 0, 1, 0.2, c, 0.7, 0, 0.45); p.burst(own >= 0 ? ownMotes[own]! : gold, 9, x, y + 0.8, z, 0.3, 1, 0.9);
      }
    }
  }

  /** A ring that runs inwards: `D.Shock` only knows the way out, so it is drawn by hand. */
  private closing(x: number, z: number, r: number, seconds: number, c: Rgb) { const q = this.back; q[0] = x; q[1] = z; q[2] = r; q[3] = seconds; q[4] = 0; this.backColor = c; this.fx.parts.ring(ownMotes[1]!, 22, x, 0.3, z, r, -r / seconds, 0.6, 1.2); }
  private readonly back = new Float32Array([0, 0, 0, 0, 9]); private backColor: Rgb = HERS;

  /** She does not go out. Everything else gives way for a moment to the light of a hearth she cannot have here. */
  private log() {
    const { fx } = this, p = fx.parts, x = fx.px, y = fx.py, z = fx.pz;
    this.m[1] = 0;
    fx.arcs.play(hearthWall, x, y, z, rnd() * TAU, 4.6); fx.stamp(D.Shock, x, y, z, 6.5, 0, 1, 0.35, HOME, 1.2, 0.1, 1); fx.stamp(D.Shock, x, y, z, 3.4, 0, 1, 0.3, PALE_GOLD, 1, 0, 0.8, 0.22); fx.stamp(D.Scorch, x, y, z, 1.8, 0, 1, 0, EMBER, 1.2, 0.7, 7);
    p.spawn(R.column, x, y, z, 0, 7, 0, 2); p.spawn(R.flare, x, y + 1.2, z, 0, 0, 0, 3.2); p.ring(R.fire, 26, x, y + 0.25, z, 0.7, 3.2, 1.8, 1.4); p.ring(R.hotSpark, 40, x, y + 0.7, z, 0.4, 4.4, 5.5, 1.1); p.burst(R.ember, 46, x, y + 0.5, z, 0.8, 1.7, 2.6, 0, 0, 1.2, 0.1); p.ring(gold, 40, x, y + 0.2, z, 0.8, 0.5, 3.4, 1.6, 0.25);
    fx.solids.chips(SHELL_BROWN, 1, 9, x, y + 0.3, z, y, 0, 0, 2.6, 4.2, 0.13, 3);
    fx.lights.flash(x, y + 2.4, z, HOME, 8, 13, 1.8, true);
  }

  frame(g: Game, alpha: number) {
    const { fx } = this, p = fx.parts, dt = fx.dt, t = fx.time, gifts = g.run.gifts, me = g.player;
    if (g.world !== this.world) { this.world = g.world; this.bodies = g.world.query(Status, Health, Model, Transform); } // alloc-ok: once a level
    this.threads(g, alpha); this.shafts(g, alpha);
    this.m[3] = Math.max(0, this.m[3]! - dt * 7);
    const back = this.back;
    if (back[4]! < back[3]!) { const k = (back[4] = back[4]! + dt) / back[3]!, r = back[2]! * Math.max(0.04, 1 - k); fx.decals.push(D.Mark, back[0]!, 0, back[1]!, r * 1.28, 0, 1, 0, this.backColor, 1.5 * smooth(0, 0.12, k), 0.15, 0, 0, 0); }

    // Small lights: three to begin with, going round at arm's length, with a tail each.
    const lights = me >= 0 && !g.ps.dead && !g.home.inside ? gifts[Kind.smallLights]! : 0, L = KINDNESS.smallLights;
    this.m[2] = Math.max(0, Math.min(1, this.m[2]! + dt * (lights > 0 ? 2 : -3)));
    if (lights > 0) for (let s = 0, n = L.lights * lights; s < n; s++) this.light(g, s, n);

    // The first one is free: five rings close over her like the lines of a glass bell, and are gone.
    const f = this.m[0]!;
    if (f >= 0) {
      this.m[0] = f + dt; if (f > 0.5) this.m[0] = -1;
      const k = (1 - f / 0.5) ** 2, q = fx.arcs.q, wide = 1 + f * 0.35;
      for (let s = 0; s < 6; s++) { const up = s / 5, h = 1.95 * Math.sin(up * 1.45), r = 0.95 * Math.cos(up * 1.45) * wide; q[0] = fx.px; q[1] = fx.py; q[2] = fx.pz; q[3] = r * 0.86; q[4] = r; q[5] = 0.06 + h; q[6] = q[7] = 0; q[8] = t * 3 + s; q[9] = 1.3 * k * (0.6 + 0.4 * up); q[10] = 0.03; fx.arcs.ring(PALE_GOLD); }
      p.show(P.Glow, PALE_GOLD, 0.24 * k, fx.px, fx.py + 1, fx.pz, 0, 1, 0, 1.25, 1.25, 0.3, 0.6);
    }
    // One more log: for two seconds she stands in the light of the hearth.
    const o = this.m[1]!;
    if (o >= 0) {
      const all = 2.4; this.m[1] = o + dt; if (o > all) this.m[1] = -1;
      const k = smooth(all, 0.4, o);
      fx.lights.hold(7311, fx.px, fx.py + 2, fx.pz, HOME, 3.4 * k * (0.9 + 0.1 * Math.sin(t * 9)), 8, LightFlag.Dynamic); fx.decals.push(D.Vigil, fx.px, fx.py, fx.pz, 2.6, 0, 1, 0, HERS, 1.1, 0.1, k, 0.4); p.show(P.Beam, HOME, 0.55 * k, fx.px, fx.py + 0.05, fx.pz, 0, 1, 0, 1, 4.4, 0.4, 0.6);
      if (rnd() < dt * 34 * p.share * k) p.spawn(rnd() < 0.6 ? R.ember : gold, fx.px + spread(1.1), fx.py + 0.1, fx.pz + spread(1.1), spread(0.3), 1.6, spread(0.3), 1.1);
    }

    this.sitThere(g);
    if (gifts[Kind.milk]! > 0) this.about(g, alpha);
  }

  /**
   * One stretch of hot cobbles: the stones themselves glow, seams first, with a low flame here and there. Paler than anything of the dead, lower than
   * her own fires. (x, z) is where it begins, (dx, dz) the way it runs for `len` metres.
   */
  cobble(e: number) {
    const { fx } = this, p = fx.parts, h = this.w, len = h[5]!, r = h[6]!, dx = h[3]!, dz = h[4]!, id = (e * 0.137) % 1, k = Math.min(1, h[8]! / 0.9) * Math.min(1, h[7]! * 6.7), n = Math.max(1, Math.min(8, Math.round(len / 0.75))), low = fx.warned(h[0]! + dx * len * 0.5, h[2]! + dz * len * 0.5) ? 0.45 : 1;
    for (let s = 0; s < n; s++) this.stone(((s + 0.5) / n) * len, (id + s * 0.381) % 1, ((s * 0.618 + id * 3) % 1) - 0.5, k, low);
    if (rnd() < fx.dt * 1.6 * p.share) { const d = rnd() * len; p.spawn(rnd() < 0.7 ? R.ember : R.wisp, h[0]! + dx * d + spread(r * 0.6), h[1]! + 0.06, h[2]! + dz * d + spread(r * 0.6), 0, 0.4, 0, 0.8); }
    if ((e & 3) === 0) { const l = fx.lights.q; l[0] = h[0]! + dx * len * 0.5; l[1] = h[1]! + 0.6; l[2] = h[2]! + dz * len * 0.5; l[3] = 0.7 * k; l[4] = 3.6; fx.lights.keep(e + 3001, HOME, LightFlag.NoShadow | LightFlag.Flicker); }
  }
  /** What `cobble` draws: where it begins, the way it runs, length, half width, age, seconds left. */
  readonly w = new Float32Array(9);
  private stone(d: number, own: number, on: number, k: number, low: number) {
    const { fx } = this, h = this.w, dx = h[3]!, dz = h[4]!, r = h[6]!, cx = h[0]! + dx * d, cz = h[2]! + dz * d, side = (own - 0.5) * r * 1.2, q = fx.decals.q, f = fx.parts.q;
    q[0] = cx; q[1] = h[1]!; q[2] = cz; q[3] = r * 1.12; q[4] = 0; q[5] = 1; q[6] = 0; q[7] = 0.8 * k * (0.5 + 0.5 * low); q[8] = 0.3 * k; q[9] = saturate(h[7]! * 0.1); q[10] = own; q[11] = 1; fx.decals.lay(D.Scorch, HERS);
    q[3] = r * 1.25; q[7] = 0.12 * k * low; q[8] = q[9] = 0; fx.decals.lay(D.Glow, HOME);
    f[0] = cx + dz * side + dx * on * 0.5; f[1] = h[1]!; f[2] = cz - dx * side + dz * on * 0.5; f[3] = f[5] = 0; f[6] = 0.12 * k; f[7] = (0.26 + 0.2 * own) * k * (0.5 + 0.5 * low); f[8] = 0.8 * low; f[9] = own; burn(fx, HERS);
  }

  private light(g: Game, s: number, n: number) {
    const { fx } = this, p = fx.parts, L = KINDNESS.smallLights, a = g.time * L.turn + (s / n) * TAU, k = this.m[2]!, r = L.radius * k, cs = Math.cos(a), sn = Math.sin(a), x = fx.px + sn * r, z = fx.pz + cs * r, y = fx.py + 0.85 + 0.12 * Math.sin(fx.time * 2.3 + s * 2), id = (s * 0.29) % 1, q = p.q, d = fx.decals.q, l = fx.lights.q;
    q[0] = x; q[1] = y; q[2] = z; q[3] = -cs * 0.5; q[5] = sn * 0.5; q[6] = 0.17 * k; q[7] = 0.55 * k; q[8] = 1.35; q[9] = id; burn(fx, HERS);
    q[1] = y + 0.08; q[3] = q[5] = 0; q[4] = 1; q[6] = q[7] = 0.45; q[8] = 0.3 * k; q[10] = 0.3; q[11] = 0; p.put(P.Glow, HERS);
    const w = fx.arcs.w; w[0] = fx.px; w[1] = y - 0.02; w[2] = fx.pz; w[3] = a - 1.05; w[4] = r * 0.94; w[5] = 0.02; w[6] = r * 1.06; w[7] = 0.12; w[8] = 0; w[9] = 1.05; w[10] = w[11] = 0; w[12] = 0.62 * k; w[13] = 0.06; w[14] = 1; w[15] = 0.95; w[16] = 1; w[17] = id; fx.arcs.lay(A.Fire, HERS);
    d[0] = x; d[1] = 0; d[2] = z; d[3] = 0.55; d[4] = 0; d[5] = 1; d[6] = 0; d[7] = 0.1 * k; d[8] = d[9] = 0; d[10] = id; d[11] = 1; fx.decals.lay(D.Glow, HERS);
    l[0] = x; l[1] = y + 0.2; l[2] = z; l[3] = 1.8 * k / n; l[4] = 2.6; fx.lights.keep(7301 + s, HERS, LightFlag.NoShadow);
    if (rnd() < fx.dt * 5 * p.share) p.spawn(R.ember, x, y, z, -cs * 0.6, 0.2, sn * 0.6, 0.6);
  }

  private threads(g: Game, alpha: number) {
    const { fx } = this, p = fx.parts;
    for (let i = 0; i < THREADS; i++) {
      if (this.tOn[i]! <= 0) continue;
      const left = (this.tOn[i] = this.tOn[i]! - fx.dt / T_LIFE), e = g.world.deref(this.tTo[i]!);
      if (left <= 0) continue;
      if (e >= 0) { this.ex[i] = lerp(Transform.px[e]!, Transform.x[e]!, alpha); this.ez[i] = lerp(Transform.pz[e]!, Transform.z[e]!, alpha); this.ey[i] = Transform.y[e]! + (Model.id[e] === ModelId.Wickhound ? 0.6 : 1.05) * Model.scale[e]!; }
      const x = this.tx[i]!, y = this.ty[i]!, z = this.tz[i]!, dx = this.ex[i]! - x, dy = this.ey[i]! - y, dz = this.ez[i]! - z, len = Math.sqrt(dx * dx + dy * dy + dz * dz), c = this.tColor[i]!;
      if (len < 0.1) continue;
      // It is thrown in a tenth of a second and hangs there for the rest of its time.
      const out = Math.min(1, (1 - left) * 3.4 + 0.25), k = left * left;
      const q = p.q; q[0] = x; q[1] = y; q[2] = z; q[3] = dx; q[4] = dy; q[5] = dz; q[6] = 0.22; q[7] = len * out; q[8] = 1.6 * k; q[9] = (i * 0.37) % 1; q[10] = 0.15; q[11] = 1; p.put(P.Thread, c);
      q[6] = 0.16; q[8] = 0.7 * k; q[9] = (i * 0.37 + 0.5) % 1; q[11] = 1.6; p.put(P.Thread, c);
    }
  }

  /** Somebody has opened a curtain: a slanting shaft, and the shape of the window on the floor under whoever stands in it. */
  private shafts(g: Game, alpha: number) {
    const { fx } = this, p = fx.parts;
    for (let i = 0; i < SHAFTS; i++) {
      if (this.sOn[i]! <= 0) continue;
      const t = (this.sOn[i] = this.sOn[i]! + fx.dt / S_LIFE), e = g.world.deref(this.sTo[i]!);
      if (t >= 1) { this.sOn[i] = 0; continue; }
      if (e >= 0) { this.sx[i] = lerp(Transform.px[e]!, Transform.x[e]!, alpha); this.sz[i] = lerp(Transform.pz[e]!, Transform.z[e]!, alpha); }
      const x = this.sx[i]!, z = this.sz[i]!, k = smooth(0, 0.08, t) * smooth(1, 0.35, t);
      fx.decals.push(D.Window, x - 0.12, 0, z - 0.07, 0.62, 0.866, 0.5, 0.95, WINDOW, 0.27 * k, 0.05, smooth(0, 0.15, t));
      for (let s = -1; s < 2; s += 2) p.show(P.Beam, WINDOW, 0.4 * k, x + s * 0.2, 0.05, z - s * 0.2, -0.5, 1, -0.29, 0.42, 6.5, (0.3 + s * 0.2 + i * 0.1) % 1, 0.5);
      p.show(P.Glow, WINDOW, 0.12 * k, x, 1.1, z, 0, 1, 0, 0.9, 0.9, 0.3, 0.5);
    }
  }

  /** The coat on the chair. */
  private sitThere(g: Game) {
    const { fx, props } = this, q = props.q, p = fx.parts;
    for (let i = 0; i < CHAIRS; i++) {
      if (this.hOn[i]! <= 0) continue;
      // It may be taken away before its time: she has gone out, or left four of them about.
      if (this.hBy[i] !== 0 && g.world.deref(this.hBy[i]!) < 0) { this.hBy[i] = 0; this.hOn[i] = Math.max(this.hOn[i]!, this.hFor[i]!); }
      const age = (this.hOn[i] = this.hOn[i]! + fx.dt), all = this.hFor[i]!, x = this.hx[i]!, z = this.hz[i]!, k = smooth(0, 0.12, age) * smooth(all + 0.25, all, age);
      if (age > all + 0.25) { this.hOn[i] = 0; p.burst(R.dust, 7, x, 0.5, z, 0.3, 0.8, 0.4, 0, 0, 0.9); p.burst(gold, 5, x, 0.8, z, 0.3, 0.4, 0.7); continue; }
      q[0] = x; q[1] = 0; q[2] = z; q[3] = 1.18 * k; q[4] = this.hRot[i]!; q[5] = 0; props.put(COATS[g.ps.cls]!);
      fx.decals.push(D.Dark, x, 0, z, 0.8 * k, 0, 1, 0, BLACK, 0, 0.6, 0); fx.decals.push(D.Hearth, x, 0, z, 1.05 * k, 0, 1, 0, HERS, 0.5 * k, 0.1, 0, 0.4);
      fx.lights.hold(7321 + i, x + 0.4, 1.5, z + 0.4, HERS, 0.8 * k, 3.2, LightFlag.NoShadow);
    }
  }

  /** Milk on whoever is slowed. */
  private about(g: Game, alpha: number) {
    const q = this.bodies!, { fx } = this, p = fx.parts;
    for (let i = 0; i < q.count; i++) {
      const e = q.ids[i]!;
      if (e === g.player || Fighter.side[e] !== Side.Dead || Status.slowUntil[e]! <= g.time || g.world.has(e, Corpse)) continue;
      const x = lerp(Transform.px[e]!, Transform.x[e]!, alpha), z = lerp(Transform.pz[e]!, Transform.z[e]!, alpha);
      if (Math.abs(x - fx.px) > 15 || Math.abs(z - fx.pz) > 15) continue;
      const k = saturate((Status.slowUntil[e]! - g.time) * 3), y = Transform.y[e]!, r = Motion.radius[e]!;
      const d = fx.decals.q; d[0] = x; d[1] = y; d[2] = z; d[3] = (r + 0.3) * 1.25; d[4] = 0; d[5] = 1; d[6] = 0; d[7] = 0.42 * k; d[8] = 0.12; d[9] = d[10] = 0; d[11] = 1; fx.decals.lay(D.Mark, MILK);
      if (rnd() < fx.dt * 7 * p.share) p.spawn(rnd() < 0.7 ? milkDrop : milkMist, x + spread(r * 0.7), y + 0.5 + rnd() * 0.7, z + spread(r * 0.7), 0, 0, 0, 0.8);
    }
  }
}

/**
 * A hound that is not one of the dead (systems/dog.ts): its head is dark, so that no warm wick is ever hers. Three cold blue ones burn low along its
 * back, it has a collar with a small light on it, and under it a thin ring runs out with its health. While it lies down there is only the collar.
 */
export function herDog(fx: Fx, e: number, place: Float32Array, alpha: number) {
  const x = place[0]!, y = place[1]!, z = place[2]!, k = Model.scale[e]!, rot = Transform.rot[e]!, s = Math.sin(rot), c = Math.cos(rot), q = fx.arcs.q, up = Fighter.side[e] === Side.Mourner ? 1 : 0.25, there = 1 - Model.dissolve[e]!, share = saturate(Health.hp[e]! / Math.max(1, Health.max[e]!)), p = fx.parts, f = p.q, d = fx.decals.q, l = fx.lights.q;
  if (there < 0.05) return;
  anchorTo(e, Bone.Flame, place, alpha);
  const ax = at[0]!, ay = at[1]!, az = at[2]!, lx = (Transform.px[e]! - Transform.x[e]!) * 6, lz = (Transform.pz[e]! - Transform.z[e]!) * 6;
  for (let w = 0; w < 3; w++) { const o = 0.05 - w * 0.27; f[0] = ax + s * o; f[1] = ay + 0.04 - w * 0.03; f[2] = az + c * o; f[3] = lx; f[5] = lz; f[6] = 0.16 * k * (0.5 + 0.5 * up); f[7] = (0.5 - w * 0.08) * k * there * up; f[8] = 1.9; f[9] = (w * 0.31 + 0.1) % 1; burn(fx, DOG); }
  f[0] = ax - s * 0.2; f[1] = ay; f[2] = az - c * 0.2; f[3] = f[5] = 0; f[4] = 1; f[6] = f[7] = 0.6; f[8] = 0.24 * there * up; f[9] = 0.3; f[10] = 0.3; f[11] = 0; p.put(P.Glow, DOG);
  const nx = ax + s * 0.02, nz = az + c * 0.02, ny = ay - 0.2 * k;
  q[0] = nx; q[1] = ny; q[2] = nz; q[3] = 0.16 * k; q[4] = 0.24 * k; q[5] = 0; q[6] = -0.55; q[7] = 0; q[8] = rot; q[9] = 1.6 * there; q[10] = 0.5; fx.arcs.ring(PALE_GOLD);
  f[0] = nx + s * 0.2 * k; f[1] = ny - 0.12 * k; f[2] = nz + c * 0.2 * k; f[6] = f[7] = 0.055; f[8] = 1.1 * there; f[9] = 0.4; f[10] = 0.1; p.put(P.Glow, PALE_GOLD);
  d[0] = x; d[1] = y; d[2] = z; d[3] = 0.72 * k; d[4] = d[5] = Math.SQRT1_2; d[6] = 0; d[7] = 1.5 * there * up; d[8] = 0.5 * there * up; d[9] = share; d[10] = 0; d[11] = share; fx.decals.lay(D.Life, DOG);
  if (up === 1) { l[0] = x; l[1] = y + 1; l[2] = z; l[3] = 0.6 * there; l[4] = 2.8; fx.lights.keep(7331 + (e & 1), DOG, LightFlag.NoShadow); }
}
