/** The well-remembered (docs/NIGHTS.md, 2): a crown of small flames turning over the head, a quiet ring under the feet, and for each trait a sign of its own. */
import type { Query } from '../../core/ecs.ts';
import { MAX_ENTITIES } from '../../core/ecs.ts';
import { lerp, saturate, smooth, TAU } from '../../core/math.ts';
import { LightFlag } from '../../engine/lights.ts';
import { Corpse, Elite, Fighter, Model, Motion, Transform } from '../../game/components.ts';
import { TRAITS_DO } from '../../game/data/enemies.ts';
import { Trait } from '../../game/data/nights.ts';
import type { Game } from '../../game/game.ts';
import { ModelId, Side } from '../../game/ids.ts';
import { anchor, anchorTo, at, Bone } from '../anchors.ts';
import { D } from '../decals.ts';
import type { Fx } from '../index.ts';
import { DAWN, FLAME, SOUL, type Rgb } from '../palette.ts';
import { P, rnd, spread, type Spec } from '../particles.ts';
import * as R from '../recipes.ts';
import { S } from '../solids.ts';
import { burn } from './small.ts';
import { ASKED_LIGHTS, CROWNS } from './colors.ts';
import { ASKED_NAME } from '../../game/systems/asked.ts';

const SERVICE: Rgb = [0.21, 0.23, 0.29], GLAZE: Rgb = [1.3, 1.45, 1.7], BLACK: Rgb = [0, 0, 0], WHITE: Rgb = [0.5, 0.52, 0.55];
/** The colour of somebody who was asked after, or nothing for everybody else. */
const own = (e: number): Rgb | undefined => (Elite.name[e]! <= ASKED_NAME ? ASKED_LIGHTS[ASKED_NAME - Elite.name[e]!] : undefined);
const POINTS = 6, PLATES = 8, SHELTER = TRAITS_DO.lookedAfter.radius;
/** Before anybody has noticed anybody the crown burns low. */
const LOW = 0.55;
/** Which traits show a second crown, and how many points a second trait takes of the first. */
const motes: readonly Spec[] = CROWNS.map((c): Spec => ({ ...R.mote, color: [c[0] * 1.2, c[1] * 1.2, c[2] * 1.2], life: 1, size: 0.045, gravity: -0.8 }));
/** The same going inwards along the floor. */
const inward: readonly Spec[] = CROWNS.map((c): Spec => ({ kind: P.Spark, color: [c[0] * 1.3, c[1] * 1.3, c[2] * 1.3], life: 0.55, size: 0.022, end: 0.012, drag: 0.1, stretch: 0.06, vary: 0.2 }));
const breath: Spec = { ...R.wisp, color: [0.24, 0.42, 0.62], life: 1.3, size: 0.1, end: 0.55, gravity: 0.15, cover: 0.34, wobble: 0.2 };
const gone: Spec = { ...R.soot, color: [0.012, 0.03, 0.012], life: 0.8, size: 0.32, end: 0.8, cover: 0.6 };
const streak: Spec = { kind: P.Spark, color: [1.6, 1.7, 0.5], life: 0.3, size: 0.018, end: 0.006, drag: 1, stretch: 0.1, vary: 0.4 };
const crumbs: Spec = { ...R.ironSpark, color: [1.6, 1.8, 2.2] };

export class Remembered {
  private readonly fx: Fx;
  private all!: Query; private bodies!: Query;
  /** When each of them came in, on the clock of the effects; whether the plates are whole; when something last lit up; the size it was last seen with. */
  private readonly came = new Float64Array(MAX_ENTITIES).fill(-99); private readonly broken = new Float64Array(MAX_ENTITIES).fill(-99); private readonly lit = new Float64Array(MAX_ENTITIES).fill(-99); private readonly size = new Float32Array(MAX_ENTITIES);
  /** Things about to happen in a place: a trait, where, how far, for how long, since when. */
  private readonly nOn = new Uint8Array(8); private readonly nx = new Float32Array(8); private readonly nz = new Float32Array(8); private readonly nr = new Float32Array(8); private readonly nFor = new Float32Array(8); private readonly nAge = new Float32Array(8); private readonly nBy = new Int32Array(8); private next = 0;

  constructor(fx: Fx) { this.fx = fx; }
  attach(g: Game) { this.all = g.world.query(Elite, Model, Transform); this.bodies = g.world.query(Fighter, Model, Transform); this.came.fill(-99); this.broken.fill(-99); this.lit.fill(-99); this.nOn.fill(0); this.size.fill(0); }

  comes(g: Game, e: number) {
    if (e < 0 || !g.world.isAlive(e)) return;
    this.came[e] = this.fx.time; this.broken[e] = -99; this.size[e] = Model.scale[e]!;
    const fx = this.fx, p = fx.parts, x = Transform.x[e]!, y = Transform.y[e]!, z = Transform.z[e]!, c = this.color(g, e, 0);
    fx.stamp(D.Dark, x, y, z, 2.6, 0, 1, 0, BLACK, 0, 0.6, 1.1); fx.stamp(D.Shock, x, y, z, 2.8, 0, 1, 0.25, c, 0.7, 0.1, 1); p.ring(motes[this.trait(g, e, 0)]!, 16, x, y + 0.1, z, 0.8, 0.3, 2, 1.2);
  }
  private trait(g: Game, e: number, which: number) { if (e < 0 || !g.world.has(e, Elite)) return 0; const b = Elite.trait2[e]!; return which && b > 0 ? b : Elite.trait[e]!; }
  private color(g: Game, e: number, which: number): Rgb { return CROWNS[this.trait(g, e, which)] ?? CROWNS[0]!; }

  /** What a trait does. */
  does(g: Game, i: number) {
    const b = g.events, fx = this.fx, p = fx.parts, e = b.a[i]!, k = b.c[i]!, live = e >= 0 && g.world.isAlive(e), some = b.x[i] !== 0 || b.z[i] !== 0, x = some || !live ? b.x[i]! : Transform.x[e]!, z = some || !live ? b.z[i]! : Transform.z[e]!, y = live ? Transform.y[e]! : 0, dx = b.dx[i]!, dz = b.dz[i]!, r = b.v[i]!, wait = b.w[i]!, c = CROWNS[k] ?? CROWNS[0]!, mote = motes[k] ?? motes[0]!;
    if (live && k !== Trait.cold && k !== Trait.lookedAfter) this.lit[e] = fx.time;
    switch (k) {
      case Trait.plates:
        // Without a radius they have just been put back: one after the other, with a glint each.
        if (r <= 0) { if (live) this.broken[e] = -fx.time; p.ring(crumbs, 10, x, y + 1.1, z, 0.5, 0.6, 0.8); fx.stamp(D.Shock, x, y, z, 1.4, 0, 1, 0.14, GLAZE, 0.5, 0, 0.4); break; }
        // The whole service at once.
        if (live) this.broken[e] = fx.time;
        fx.solids.chips(SERVICE, 0, 22, x, y + 1.1, z, y, dx * 2, dz * 2, 3.8, 3.6, 0.17, 3.2); fx.solids.chips(WHITE, 0, 8, x, y + 1.2, z, y, dx, dz, 3, 4, 0.09, 3);
        p.spawn(R.paleFlare, x, y + 1.2, z, 0, 0, 0, 2.6); p.burst(crumbs, 22, x, y + 1.1, z, 0.4, 5, 2); p.ring(R.dust, 10, x, y + 0.2, z, 0.5, 2.4, 0.5); fx.stamp(D.Shock, x, y, z, 2.4, 0, 1, 0.22, GLAZE, 0.9, 0.1, 0.45); fx.lights.flash(x, y + 1.6, z, GLAZE, 2.2, 5, 0.3);
        break;
      case Trait.twice: fx.stamp(D.Shock, x, y, z, r > 0 ? r : 1.6, 0, 1, 0.12, c, 0.9, 0, 0.4); fx.stamp(D.Shock, x, y, z, r > 0 ? r : 1.6, 0, 1, 0.12, c, 0.7, 0, 0.4, 0.16); p.burst(mote, 8, x, y + 1, z, 0.4, 0.9, 0.5); break;
      case Trait.stove: p.burst(R.fireSmall, 4, x, y + 0.2, z, 0.3, 0.6, 0.8); break;
      case Trait.cold: {
        // Drawn over from her lantern, a thread for each mouthful.
        const l = p.player.value, ox = l.x - x, oz = l.z - z;
        if (ox * ox + oz * oz > r * r) break;
        if (live) { anchor(e, Bone.Flame, x, y, z, Transform.rot[e]!); fx.nights.pull(g, l.x, l.y, l.z, e, x, z, c); }
        for (let s = 0; s < 3; s++) p.spawn(breath, x + spread(0.3), y + 1.2, z + spread(0.3), (l.x - x) * 0.25, 0, (l.z - z) * 0.25);
        break;
      }
      case Trait.backDoor: {
        // First where it will be: the dark gathers there, and a line of green stands in it like the gap of a door. Then it is gone here and there at once.
        if (wait > 0) { this.wait(g, k, live ? e : -1, x, z, r, wait); break; }
        const tx = live ? Transform.x[e]! : x, tz = live ? Transform.z[e]! : z;
        for (let s = 0; s < 2; s++) { const ax = s ? tx : x, az = s ? tz : z; fx.stamp(D.Dark, ax, y, az, 1.7, 0, 1, 0, BLACK, 0, 0.8, 0.7); p.burst(gone, 9, ax, y + 0.9, az, 0.35, 0.9, 0.2); p.burst(mote, 9, ax, y + 0.9, az, 0.35, 0.9, 0.5); fx.stamp(D.Shock, ax, y, az, 1.5, 0, 1, 0.15, c, 0.8, 0, 0.45); }
        break;
      }
      case Trait.lookedAfter: p.burst(mote, 6, x, y + 1.2, z, 0.3, 0.8, 0.5); break;
      case Trait.twins:
        p.spawn(R.paleFlare, x, y + 1, z, 0, 0, 0, 2.6); for (let s = 0; s < 2; s++) { fx.stamp(D.Shock, x, y, z, 2 + s * 0.8, 0, 1, 0.18, c, 1, 0.05, 0.55, s * 0.1); }
        p.ring(mote, 26, x, y + 0.9, z, 0.3, 2.4, 0.8, 1.3); p.burst(R.moltenDrop, 14, x, y + 1, z, 0.3, 2, 2.4); fx.lights.flash(x, y + 1.4, z, c, 2.4, 5, 0.4);
        break;
      case Trait.toldNot: p.ring(mote, 14, x, y + 0.15, z, 0.7, 0.2, 2.6, 1.2); fx.stamp(D.Shock, x, y, z, 1.5, 0, 1, 0.2, c, 0.8, 0, 0.5); break;
      case Trait.late: p.ring(R.dust, 8, x, y + 0.15, z, 0.3, 1.4, 0.2, 0.8); p.burst(streak, 12, x, y + 0.8, z, 0.3, 1, 0.2, -dx * 5, -dz * 5); break;
      case Trait.knewAll: for (let s = 0; s < 3; s++) fx.stamp(D.Shock, x, y, z, Math.min(8, r > 0 ? r : 7) * (0.55 + s * 0.22), 0, 1, 0.05, c, 0.5 - s * 0.12, 0, 0.9, s * 0.35); p.burst(mote, 18, x, y + 1.8, z, 0.3, 1.8, 1.4); fx.lights.flash(x, y + 2, z, c, 2.4, 7, 0.7); break;
      case Trait.letGo: case Trait.temper: {
        if (wait <= 0 && k === Trait.temper) { this.bang(x, y, z, r > 0 ? r : 3); break; }
        this.wait(g, k, live ? e : -1, x, z, r > 0 ? r : k === Trait.temper ? 3 : 6, wait > 0 ? wait : 0.7);
        break;
      }
      default: p.burst(mote, 8, x, y + 1, z, 0.3, 0.8, 0.6);
    }
  }
  private wait(g: Game, k: number, e: number, x: number, z: number, r: number, seconds: number) {
    const n = this.next; this.next = (n + 1) % 8;
    this.nOn[n] = k; this.nx[n] = x; this.nz[n] = z; this.nr[n] = r; this.nFor[n] = seconds; this.nAge[n] = 0; this.nBy[n] = e >= 0 ? g.world.ref(e) : 0;
  }
  /** It was knocked out of what it had begun. What is left on the floor by one that is finished goes off all the same. */
  ends(g: Game, e: number) { for (let i = 0; i < 8; i++) if (this.nOn[i]! !== 0 && this.nOn[i] !== Trait.temper && g.world.deref(this.nBy[i]!) === e) this.nOn[i] = 0; }
  private bang(x: number, y: number, z: number, r: number) {
    const fx = this.fx, p = fx.parts;
    fx.fireburst(x, y + 0.7, z, 1.9); p.ring(R.fire, 20, x, y + 0.3, z, 0.4, r * 2.2, 0.9, 1.2); p.ring(R.hotSpark, 26, x, y + 0.6, z, 0.3, r * 2.4, 3); fx.stamp(D.Shock, x, y, z, r * 1.05, 0, 1, 0.28, FLAME, 0.8, 0.1, 0.45); fx.stamp(D.Scorch, x, y, z, r * 0.7, 0, 1, 0, R.spark.color, 1, 0.7, 5); fx.lights.flash(x, y + 1.4, z, FLAME, 5, r * 2, 0.4);
  }

  /** One of them is finished: every small flame of the crown goes up by itself, and there is more light than usual. */
  goes(g: Game, i: number) {
    const e = g.events.a[i]!;
    if (e < 0 || !g.world.isAlive(e) || !g.world.has(e, Elite)) return;
    const fx = this.fx, p = fx.parts, x = g.events.x[i]!, z = g.events.z[i]!, y = Transform.y[e]!, c = this.color(g, e, 0), k = this.trait(g, e, 0), k2 = this.trait(g, e, 1);
    anchor(e, Bone.Flame, x, y, z, Transform.rot[e]!); const top = at[1]! + 0.3;
    for (let s = 0; s < POINTS; s++) { const a = (s / POINTS) * TAU; for (let q = 0; q < 5; q++) p.spawn(q === 0 ? motes[s % 2 ? k2 : k]! : R.soul, at[0]! + Math.sin(a) * 0.35, top, at[2]! + Math.cos(a) * 0.35, Math.sin(a) * 1.6, 1.9, Math.cos(a) * 1.6, 1.15 - q * 0.14, s * 0.09 + q * 0.022); }
    p.spawn(R.column, x, y, z, 0, 6.5, 0, 1.6, 0.1); p.spawn(R.paleFlare, x, y + 1.3, z, 0, 0, 0, 3.4); p.ring(motes[k]!, 34, x, y + 0.2, z, 0.5, 2.6, 2, 1.4); p.burst(R.paleMote, 26, x, y + 1.2, z, 0.5, 1.2, 1.5);
    fx.stamp(D.Shock, x, y, z, 5, 0, 1, 0.3, SOUL, 0.9, 0.05, 0.9); fx.stamp(D.Shock, x, y, z, 3.4, 0, 1, 0.2, c, 0.9, 0, 0.8, 0.14); fx.stamp(D.Glow, x, y, z, 4, 0, 1, 0, DAWN, 0.2, 0, 1.4);
    fx.lights.flash(x, y + 2.2, z, DAWN, 6, 10, 1.3, true);
  }

  /** The one being drawn: x, y, z, size, radius, flash, how much of it is there, seconds since it was noticed (below nothing: not yet), crown x, top, z, width, turn. In here so that no number becomes an object between one step and the next. */
  private readonly h = new Float32Array(13);
  frame(g: Game, alpha: number) {
    const q = this.all, fx = this.fx, t = fx.time, h = this.h;
    for (let i = 0; i < q.count; i++) {
      const e = q.ids[i]!;
      if (g.world.has(e, Corpse) || Model.hidden[e]) continue;
      h[0] = lerp(Transform.px[e]!, Transform.x[e]!, alpha); h[1] = lerp(Transform.py[e]!, Transform.y[e]!, alpha); h[2] = lerp(Transform.pz[e]!, Transform.z[e]!, alpha);
      if (Math.abs(h[0]! - fx.px) > 18 || Math.abs(h[2]! - fx.pz) > 18) continue;
      h[3] = Model.scale[e]!; h[4] = Motion.radius[e]!; h[5] = saturate(1 - (t - this.lit[e]!) * 2.5); h[6] = 1 - Model.dissolve[e]!; h[7] = this.came[e]! > 0 ? t - this.came[e]! : -1;
      this.crown(e, alpha); this.under(e);
      const a = Elite.trait[e]!, b = Elite.trait2[e]!;
      this.sign(g, e, a); if (b > 0) this.sign(g, e, b);
      this.size[e] = h[3]!;
    }
    this.coming(g, fx.dt);
  }
  /** Six small flames over the head on a thin band. One after the other comes alight when it is noticed. */
  private crown(e: number, alpha: number) {
    const fx = this.fx, h = this.h, t = fx.time, k = h[3]!, model = Model.id[e]!, seed = Model.seed[e]!, big = model === ModelId.Tollman || model === ModelId.Lockman ? 1.5 : model === ModelId.Wickhound ? 0.9 : 1, a = Elite.trait[e]!, b = Elite.trait2[e]!, q = fx.parts.q, w = fx.arcs.q;
    anchorTo(e, Bone.Flame, h, alpha);
    const cx = (h[8] = at[0]!), cz = (h[10] = at[2]!), top = (h[9] = at[1]! + 0.2 * k * big), wide = 0.3 * k * big, spin = t * 0.9 + seed * 6;
    for (let s = 0; s < POINTS; s++) {
      const on = (h[7]! >= 0 ? LOW + (1 - LOW) * saturate((h[7]! - s * 0.13) * 4) : LOW) * h[6]!, r = spin + (s / POINTS) * TAU;
      if (on <= 0.02) continue;
      q[0] = cx + Math.sin(r) * wide; q[1] = top + 0.03 * Math.sin(t * 2 + s); q[2] = cz + Math.cos(r) * wide; q[3] = q[5] = 0; q[6] = 0.11 * k * big * on; q[7] = (0.31 + 0.1 * h[5]!) * k * big * on; q[8] = 1.35 + h[5]! * 0.6; q[9] = (seed + s * 0.17) % 1;
      burn(fx, own(e) ?? CROWNS[b > 0 && s % 2 ? b : a] ?? CROWNS[0]!);
    }
    w[0] = cx; w[1] = top; w[2] = cz; w[3] = wide * 0.9; w[4] = wide * 1.08; w[5] = 0; w[6] = w[7] = 0; w[8] = spin; w[9] = 0.5 * h[6]!; w[10] = 0.25; fx.arcs.ring(own(e) ?? CROWNS[a] ?? CROWNS[0]!);
  }
  /** The ring at the feet, and the light the crown gives. */
  private under(e: number) {
    const fx = this.fx, h = this.h, mine = own(e), c = mine ?? CROWNS[Elite.trait[e]!] ?? CROWNS[0]!, q = fx.decals.q, l = fx.lights.q, seed = Model.seed[e]!, calm = fx.warned(h[0]!, h[2]!) ? 0.6 : 1, come = (h[7]! >= 0 ? saturate(h[7]! * 1.25) : 0.35) * h[6]!;
    q[0] = h[0]!; q[1] = h[1]!; q[2] = h[2]!; q[3] = (h[4]! + 0.5) * 1.28; q[4] = 0; q[5] = 1; q[6] = POINTS * 2; q[7] = (0.4 + h[5]! * 0.5) * calm * come; q[8] = 0.6 * come; q[9] = (fx.time * 0.03 + seed) % 1; q[10] = seed; q[11] = 1;
    fx.decals.lay(D.Mark, c);
    // Three small lights that go round whoever was asked after, as if somebody were looking for them.
    if (mine) for (let s = 0; s < 3; s++) { const a = -fx.time * 1.1 + s * TAU / 3, r = h[4]! + 0.45, y = h[1]! + (0.8 + 0.25 * Math.sin(fx.time * 1.7 + s * 2)) * h[3]!; fx.parts.show(P.Glow, mine, 1.1 * h[6]!, h[0]! + Math.sin(a) * r, y, h[2]! + Math.cos(a) * r, 0, 1, 0, 0.13, 0.13, 0.3 + s * 0.2, 0.1); }
    l[0] = h[8]!; l[1] = h[9]! + 0.3; l[2] = h[10]!; l[3] = (mine ? 1.1 : 0.55) * come + h[5]! * come; l[4] = mine ? 5 : 3.6; fx.lights.keep(7401 + (e % 900), c, LightFlag.NoShadow | LightFlag.Flicker);
  }

  /** What each trait shows all the time. */
  private sign(g: Game, e: number, trait: number) {
    const fx = this.fx, p = fx.parts, share = p.share, h = this.h, x = h[0]!, y = h[1]!, z = h[2]!, k = h[3]!, r = h[4]!, flash = h[5]!, t = fx.time, dt = fx.dt, c = CROWNS[trait]!, seed = Model.seed[e]!, tall = (Model.id[e] === ModelId.Tollman || Model.id[e] === ModelId.Lockman ? 2.3 : Model.id[e] === ModelId.Wickhound ? 0.8 : 1.55) * k;
    switch (trait) {
      case Trait.plates: {
        // Standing round it, edge to edge, dark and glazed, until something heavy lands. Since when they are in pieces, or, below nothing, whole again.
        const b = this.broken[e]!;
        if (b > 0) break;
        const n = b < -98 ? PLATES : Math.min(PLATES, Math.floor((t + b) * 14));
        for (let s = 0; s < n; s++) this.plate(e, s, tall);
        break;
      }
      case Trait.stove: if (rnd() < dt * 16 * share) p.spawn(rnd() < 0.6 ? R.fireSmall : R.ember, x + spread(r), y + 0.1, z + spread(r), 0, 0.5, 0, 0.8); fx.decals.push(D.Glow, x, y, z, r + 0.75, 0, 1, 0, c, 0.2, 0, 0, seed); break;
      case Trait.cold: {
        const s = Math.sin(Transform.rot[e]!), q = Math.cos(Transform.rot[e]!);
        if (rnd() < dt * 7 * share) p.spawn(breath, x + s * 0.35, y + tall * 0.95, z + q * 0.35, s * 0.8, -0.1, q * 0.8);
        if (rnd() < dt * 4 * share) p.spawn(motes[trait]!, x + spread(r), y + rnd() * tall, z + spread(r), 0, -0.2, 0, 0.7);
        fx.decals.push(D.Glow, x, y, z, 1.9 * k, 0, 1, 0, c, 0.09, 0.1, 0, seed);
        break;
      }
      case Trait.twice: { const w = fx.arcs.q, a = -t * 1.4; w[0] = at[0]! + 0.06 * Math.sin(a); w[1] = at[1]! + 0.42 * k; w[2] = at[2]! + 0.06 * Math.cos(a); w[3] = 0.28 * k; w[4] = 0.33 * k; w[5] = 0; w[6] = 0.12; w[7] = 0; w[8] = a; w[9] = 0.8; w[10] = 0.1; fx.arcs.ring(c); fx.decals.push(D.Mark, x, y, z, (r + 0.5) * 1.62, 0, 1, 12, c, 0.34, 0.4, (1 - (t * 0.03) % 1), seed, 0); break; }
      case Trait.backDoor: if (rnd() < dt * 9 * share) p.spawn(gone, x + spread(r), y + rnd() * tall * 0.7, z + spread(r), 0, 0.2, 0, 0.6); break;
      case Trait.lookedAfter: this.shelter(g, e, c); break;
      case Trait.twins: for (let s = 0; s < 2; s++) { const a = t * 1.9 + s * Math.PI; p.show(P.Glow, c, 0.9, x + Math.sin(a) * (r + 0.28), y + tall * 0.55, z + Math.cos(a) * (r + 0.28), 0, 1, 0, 0.09, 0.09, 0.3 + s * 0.3, 0.1); p.show(P.Thread, c, 0.5, x + Math.sin(a) * (r + 0.28), y + tall * 0.55, z + Math.cos(a) * (r + 0.28), -Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6, 0.1, 0.6, 0.3, 0.1, 0.1); } break;
      case Trait.toldNot: {
        // Whoever grows draws the floor up with it.
        const grows = k > this.size[e]! + 1e-5 && this.size[e]! > 0;
        if (rnd() < dt * (grows ? 16 : 4) * share) { const a = rnd() * TAU; p.spawn(motes[trait]!, x + Math.sin(a) * (r + 0.5), y + 0.06, z + Math.cos(a) * (r + 0.5), -Math.sin(a) * 0.7, 1.1, -Math.cos(a) * 0.7, 1.1); }
        break;
      }
      case Trait.late: {
        const vx = (Transform.x[e]! - Transform.px[e]!) * 60, vz = (Transform.z[e]! - Transform.pz[e]!) * 60, v = vx * vx + vz * vz;
        if (v > 9 && rnd() < dt * 45 * share) p.spawn(streak, x + spread(r), y + 0.3 + rnd() * tall * 0.8, z + spread(r), -vx * 0.35, 0, -vz * 0.35);
        if (v > 9 && rnd() < dt * 9 * share) p.spawn(R.dust, x, y + 0.1, z, 0, 0.2, 0, 0.6);
        break;
      }
      case Trait.knewAll: { const beat = (t * 0.45 + seed) % 1; fx.decals.push(D.Shock, x, y, z, 2.6, 0, 1, 0.1, c, 0.45 * (1 - beat), 0, beat, seed); break; }
      case Trait.letGo: if (rnd() < dt * 12 * share) { const a = rnd() * TAU, d = r + 1.5; p.spawn(inward[trait]!, x + Math.sin(a) * d, y + 0.1, z + Math.cos(a) * d, -Math.sin(a) * 2.6, 0, -Math.cos(a) * 2.6); } break;
      case Trait.temper: { const beat = 0.5 + 0.5 * Math.sin(t * 5.5 + seed * 9); p.show(P.Glow, c, 0.16 + 0.14 * beat + flash * 0.3, x + 0.2, y + tall * 0.6, z + 0.2, 0, 1, 0, 0.6 * k, 0.6 * k, 0.3, 0.5); if (rnd() < dt * 7 * share) p.spawn(R.ember, x + spread(r), y + tall * rnd(), z + spread(r), 0, 0.6, 0, 0.8); break; }
      default:
    }
  }

  private plate(e: number, s: number, tall: number) {
    const fx = this.fx, h = this.h, k = h[3]!, seed = Model.seed[e]!, a = fx.time * 0.35 + seed * 6 + (s / PLATES) * TAU, y = h[1]! + tall * (s % 2 ? 0.72 : 0.4), d = h[4]! + 0.16 * k, sn = Math.sin(a), cs = Math.cos(a), q = fx.solids.q, w = fx.parts.q;
    q[0] = h[0]! + sn * d; q[1] = y; q[2] = h[2]! + cs * d; q[3] = q[4] = 0.25 * k; q[5] = 0.045 * k; q[6] = 0; q[7] = 1; q[8] = 0; q[9] = 1; q[10] = 0; q[11] = a; q[12] = seed; fx.solids.put(S.Plate, SERVICE);
    if (s % 2 === 0) return;
    w[0] = h[0]! + sn * (d + 0.08); w[1] = y + 0.12 * k; w[2] = h[2]! + cs * (d + 0.08); w[3] = 0; w[4] = 1; w[5] = 0; w[6] = w[7] = 0.045; w[8] = 0.35 + 0.3 * Math.sin(a * 3); w[9] = 0.3; w[10] = 0.05; w[11] = 0; fx.parts.put(P.Glow, GLAZE);
  }

  /** A thread to everybody it looks after. */
  private shelter(g: Game, e: number, c: Rgb) {
    const q = this.bodies, fx = this.fx, x = this.h[0]!, y = this.h[1]!, z = this.h[2]!, w = fx.parts.q, d = fx.decals.q, ax = at[0]!, ay = at[1]! - 0.25, az = at[2]!;
    let n = 0; const far = SHELTER * SHELTER;
    for (let i = 0; i < q.count && n < 7; i++) {
      const o = q.ids[i]!;
      if (o === e || Fighter.side[o] !== Side.Dead || g.world.has(o, Corpse)) continue;
      const ox = Transform.x[o]!, oz = Transform.z[o]!, dx = ox - x, dz = oz - z;
      if (dx * dx + dz * dz > far) continue;
      n++;
      const oy = y + (Model.id[o] === ModelId.Wickhound ? 0.6 : 1.1) * Model.scale[o]!, tx = ox - ax, ty = oy - ay, tz = oz - az;
      w[0] = ax; w[1] = ay; w[2] = az; w[3] = tx; w[4] = ty; w[5] = tz; w[6] = 0.16; w[7] = Math.sqrt(tx * tx + ty * ty + tz * tz); w[8] = 0.62; w[9] = (o * 0.137) % 1; w[10] = 0.15; w[11] = 0.9; fx.parts.put(P.Thread, c);
      d[0] = ox; d[1] = y; d[2] = oz; d[3] = (Motion.radius[o]! + 0.26) * 1.28; d[4] = 0; d[5] = 1; d[6] = 0; d[7] = 0.4; d[8] = 0.2; d[9] = d[10] = d[11] = 0; fx.decals.lay(D.Mark, c);
    }
  }

  /** Lines that are being drawn in, and tempers that are about to go off. */
  private coming(g: Game, dt: number) {
    const fx = this.fx, p = fx.parts;
    for (let i = 0; i < 8; i++) {
      const k = this.nOn[i]!; if (k === 0) continue;
      const e = g.world.deref(this.nBy[i]!), age = (this.nAge[i] = this.nAge[i]! + dt), all = this.nFor[i]!, t = Math.min(1, age / all), r = this.nr[i]!;
      if (e >= 0 && k === Trait.letGo) { this.nx[i] = Transform.x[e]!; this.nz[i] = Transform.z[e]!; }
      const x = this.nx[i]!, z = this.nz[i]!, c = CROWNS[k]!;
      if (age >= all) { this.nOn[i] = 0; if (k === Trait.temper) this.bang(x, 0, z, r); else if (k === Trait.letGo) { fx.stamp(D.Shock, x, 0, z, 1.6, 0, 1, 0.2, c, 0.9, 0, 0.4); } continue; }
      if (k === Trait.letGo) {
        // Twelve lines from the rim, and the rim itself, closing.
        for (let s = 0; s < 12; s++) { const a = (s / 12) * TAU + 0.2, far = r * (1 - t * 0.75), q = Math.sin(a), o = Math.cos(a); p.show(P.Thread, c, 1.1 * smooth(0, 0.15, t), x + q * far, 0.12, z + o * far, -q, 0.05, -o, 0.14, far * 0.8, (s * 0.31) % 1, 0.1, 0.35); }
        fx.decals.push(D.Mark, x, 0, z, r * (1 - t * 0.8) * 1.28 + 0.3, 0, 1, 0, c, 1.1 * smooth(0, 0.1, t), 0.4, 0, 0, 1); fx.decals.push(D.Dark, x, 0, z, r, 0, 1, 0, BLACK, 0, 0.3, 0);
        if (rnd() < dt * 90 * p.share) { const a = rnd() * TAU; p.spawn(inward[k]!, x + Math.sin(a) * r, 0.15 + rnd() * 0.5, z + Math.cos(a) * r, -Math.sin(a) * r * 1.8, 0, -Math.cos(a) * r * 1.8); }
      } else if (k === Trait.backDoor) {
        fx.decals.push(D.Dark, x, 0, z, r * (0.5 + 0.5 * t), 0, 1, 0, BLACK, 0, 0.75 * smooth(0, 0.3, t), 0);
        const wide = 0.05 + 0.5 * t * t; for (let s = -1; s < 2; s += 2) p.show(P.Beam, c, 0.9 * smooth(0, 0.2, t), x + s * wide * Math.SQRT1_2, 0.02, z - s * wide * Math.SQRT1_2, 0, 1, 0, 0.09, 2.2, 0.3 + s * 0.2, 0.2);
        p.show(P.Glow, c, 0.3 * t, x, 1, z, 0, 1, 0, 0.3 + wide, 1.1, 0.3, 0.5); fx.lights.hold(7421 + i, x, 1.1, z, c, 1.1 * t, 3.4, LightFlag.NoShadow);
        if (rnd() < dt * 40 * p.share) p.spawn(gone, x + spread(0.4), 0.2 + rnd(), z + spread(0.4), 0, 0.3, 0, 0.7);
      } else {
        // What was left on the floor swells, brighter and quicker.
        const beat = 0.5 + 0.5 * Math.sin(age * age * 26 + age * 9), g0 = 0.25 + 0.75 * t;
        p.show(P.Glow, c, (0.4 + 0.5 * beat) * g0, x, 0.35, z, 0, 1, 0, 0.6 + 0.4 * t, 0.6 + 0.4 * t, 0.3, 0.4); fx.solids.show(S.Glob, R.drop.color, 1, 0.5 + g0 * 1.6, x, 0.2, z, 0.34 * (1 + 0.25 * t + 0.08 * beat), 0.22 * (1 + 0.5 * t), 0.34 * (1 + 0.25 * t + 0.08 * beat), 0, 1, 0, 0, 0.4);
        fx.lights.hold(7421 + i, x, 0.9, z, c, 1.6 * g0 * (0.6 + 0.4 * beat), 4, LightFlag.NoShadow); if (rnd() < dt * 40 * p.share * g0) { const a = rnd() * TAU; p.spawn(inward[k]!, x + Math.sin(a) * 1.5, 0.3 + rnd() * 0.6, z + Math.cos(a) * 1.5, -Math.sin(a) * 2.6, 0, -Math.cos(a) * 2.6); }
      }
    }
  }
}

