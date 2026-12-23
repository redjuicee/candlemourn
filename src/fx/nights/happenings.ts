/**
 * Happenings (docs/NIGHTS.md, 9) as they are seen: what stands there that is nobody's body, the soft light that says there is something, and the
 * moment one begins and is done. Reads `things` (systems/happenings.ts), `draught` and Ev.Happen.
 */
import { TAU } from '../../core/math.ts';
import { LightFlag } from '../../engine/lights.ts';
import type { Query } from '../../core/ecs.ts';
import { Anim, Brain, Model, Transform } from '../../game/components.ts';
import { ACROSS, DRAWN, Happen, HOPS, hopX, hopZ, Is, Now, RARE } from '../../game/data/happenings.ts';
import { draught } from '../../game/draught.ts';
import type { Game } from '../../game/game.ts';
import { things as T } from '../../game/systems/happenings.ts';
import { pinned } from '../../game/notice/state.ts';
import { TOLD } from '../../game/data/notice.ts';
import { Did, scene } from '../../game/systems/scenes.ts';
import { DOOR, LIKENESS_AT } from '../../world/homespots.ts';
import { D } from '../decals.ts';
import type { Fx } from '../index.ts';
import type { Rgb } from '../palette.ts';
import { P, rnd, spread, type Spec } from '../particles.ts';
import * as R from '../recipes.ts';
import { S } from '../solids.ts';
import { WICK, type Props } from './props.ts';
import { small } from './small.ts';

/** Paler than a dish and greener than the moon: nothing else in the night has it. */
const ASIDE: Rgb = [1.15, 1.45, 1.05];
const NOTICED: Rgb = [1.5, 1.05, 0.55];
const CHALK: Rgb = [0.8, 0.8, 0.74];
const PAPER: Rgb = [0.78, 0.72, 0.58], WOOD: Rgb = [0.2, 0.125, 0.07], PEWTER: Rgb = [0.34, 0.35, 0.37], SACK: Rgb = [0.3, 0.24, 0.15], BLACK: Rgb = [0, 0, 0], EEL_SKIN: Rgb = [0.045, 0.06, 0.05], EEL_WATER: Rgb = [0.1, 0.16, 0.16];
const ICING: Rgb = [0.82, 0.78, 0.7], CLOTH: Rgb = [0.5, 0.47, 0.42], STONE: Rgb = [0.2, 0.2, 0.19], DEEP: Rgb = [0.012, 0.018, 0.022], INK: Rgb = [0.03, 0.025, 0.02], ROSE: Rgb = [0.45, 0.1, 0.1];
const SNOW: Rgb = [0.74, 0.8, 0.88], COAL: Rgb = [0.02, 0.02, 0.022], CARROT: Rgb = [0.62, 0.2, 0.035], FELT: Rgb = [0.075, 0.068, 0.085], BAND: Rgb = [0.6, 0.055, 0.04];
/** What lies two rooms on, by AreaId: boot leather, a cup, a collar, a mitten, a hat. */
const LOST: readonly Rgb[] = [[0.16, 0.09, 0.05], [0.7, 0.68, 0.62], [0.32, 0.08, 0.06], [0.42, 0.045, 0.035], [0.13, 0.12, 0.2]];
const mote: Spec = { ...R.mote, color: [1.5, 1.8, 1.4], life: 2.1, size: 0.034, gravity: -0.3 };
const done: Spec = { ...R.goldMote };
const AT = new Float32Array(3);
/** Nothing is drawn further off than this. */
const FAR = 26;

export class Happenings {
  private readonly fx: Fx; private readonly dishes: Props;
  private dead: Query | null = null; private world: Game['world'] | null = null;
  constructor(fx: Fx, dishes: Props) { this.fx = fx; this.dishes = dishes; }

  event(g: Game, i: number) {
    const b = g.events, { fx } = this, p = fx.parts, what = b.b[i]!, of = b.c[i]!, x = b.x[i]!, z = b.z[i]!;
    if (what === Now.Done) {
      p.ring(done, 22, x, 0.2, z, 0.4, 1.6, 1.3); p.spawn(R.column, x, 0, z, 0, 2.6, 0, 0.6);
      fx.stamp(D.Shock, x, 0, z, 2.6, 0, 1, 0.3, R.flash.color, 0.35, 0, 0.8); fx.lights.flash(x, 1, z, R.flash.color, 1.6, 5, 0.6);
    } else if (what === Now.Over) { for (let s = 0; s < 8; s++) p.spawn(R.wisp, x + spread(0.2), 0.4, z + spread(0.2), spread(0.05), 0.45, spread(0.05), 1.4, s * 0.08); }
    else if (what === Now.Begins) {
      if (of === Happen.gong) for (let s = 0; s < 3; s++) fx.stamp(D.Shock, x, 0, z, 4 + s * 4, 0, 1, 0.2, ASIDE, 0.7 - s * 0.18, 0, 0.9, s * 0.22);
      else if (of === Happen.draught) { fx.stamp(D.Dark, fx.px, fx.py, fx.pz, 5, 0, 1, 0, BLACK, 0, 0.8, 1.4); for (let s = 0; s < 14; s++) { const a = (s / 14) * TAU; p.spawn(R.wisp, fx.px + Math.cos(a) * 1.6, fx.py + 0.8, fx.pz + Math.sin(a) * 1.6, -Math.sin(a) * 1.8, 0.2, Math.cos(a) * 1.8, 1.8, s * 0.02); } }
      else p.ring(mote, 12, x, 0.2, z, 0.4, 1.1, 1);
    } else if (RARE.includes(of)) this.goesOn(of, b.v[i]!, x, z);
    else if (of === Happen.breath && b.v[i] === 0) for (let s = 0; s < 6; s++) p.spawn(R.wisp, x, WICK * 1.4, z, spread(0.03), 0.42, spread(0.03), 1.2, s * 0.08);
  }

  /** One step on in one of the four bigger ones. */
  private goesOn(of: number, did: number, x: number, z: number) {
    const { fx } = this, p = fx.parts;
    if (of === Happen.cake && did === Did.Step) { fx.stamp(D.Shock, x, 0, z, 1.1, 0, 1, 0.3, ASIDE, 0.8, 0, 0.5); p.ring(mote, 6, x, 0.15, z, 0.2, 0.9, 1.2); }
    else if (of === Happen.cake && did === Did.Puff) for (let s = 0; s < 7; s++) p.spawn(R.wisp, x + spread(0.1), 1.75, z + spread(0.1), spread(0.3), 0.3, spread(0.3), 1.1, s * 0.05);
    else if (of === Happen.well && did === Did.Drop) { fx.stamp(D.Ripple, x, 0.38, z, 0.62, 0, 1, 0.3, CHALK, 0.9, 0, 1.1); for (let s = 0; s < 6; s++) p.spawn(mote, x + spread(0.25), 0.5, z + spread(0.25), spread(0.3), 1.3, spread(0.3), 0.8); }
    else if ((of === Happen.well && did === Did.Right) || (of === Happen.cards && did === Did.Won)) p.ring(done, 12, x, 0.6, z, 0.3, 1.1, 1.2);
  }

  frame(g: Game) {
    const { fx } = this;
    if (g.home.inside || g.level.place === 'house') this.hangs(g); if (pinned(g)) this.notice(g);
    for (let i = 0; i < T.count; i++) {
      const is = T.is[i]!;
      if (is === Is.Away) continue;
      const dx = T.x[i]! - fx.px, dz = T.z[i]! - fx.pz;
      if (dx * dx + dz * dz > FAR * FAR) continue;
      this.stands(g, i);
      if (is === Is.Waits) this.invites(i);
      if (is !== Is.Done && T.held[i]! > 0.01 && T.of[i] !== Happen.breath && T.of[i] !== Happen.change && !(T.of[i] === Happen.hopscotch && T.part[i] === 1) && !(T.of[i] === Happen.cake && T.part[i] === 1)) fx.over.push(D.Progress, T.x[i]!, T.y[i]!, T.z[i]!, T.of[i] === Happen.dinner ? 2.2 : T.of[i] === Happen.cake || T.of[i] === Happen.well ? 1.15 : 0.95, 0, 1, 0, ASIDE, 0.9, 0.4, T.held[i]!, i * 0.13);
    }
    if (draught.k > 0.02) this.showing(g);
    // While the draught has her light it goes round and round her.
    if (draught.k > 0.05 && rnd() < fx.dt * 9 * draught.k * fx.parts.share) { const a = rnd() * TAU, r = 1.2 + rnd() * 1.8; fx.parts.spawn(R.wisp, fx.px + Math.cos(a) * r, fx.py + 0.3 + rnd(), fx.pz + Math.sin(a) * r, -Math.sin(a) * 1.7, 0.1, Math.cos(a) * 1.7, 1.5); }
  }

  /** Everybody has a light of their own while hers is out: warm through the wax, and a pool of it round their feet. */
  private showing(g: Game) {
    if (this.world !== g.world) { this.world = g.world; this.dead = g.world.query(Brain, Transform); } // alloc-ok: once in a night
    const { fx } = this, all = this.dead!, q = fx.parts.q, d = fx.decals.q;
    for (let i = 0, n = 0; i < all.count && n < 40; i++) {
      const e = all.ids[i]!, x = Transform.x[e]!, z = Transform.z[e]!;
      if (Model.hidden[e] || (x - fx.px) ** 2 + (z - fx.pz) ** 2 > 260) continue;
      const y = Transform.y[e]!, k = draught.k * (0.85 + 0.15 * Math.sin(fx.time * 2.3 + Model.seed[e]! * 9)); n++;
      q[0] = x; q[1] = y + 0.95 * Model.scale[e]!; q[2] = z; q[3] = q[5] = 0; q[4] = 1; q[6] = 1.5; q[7] = 1.9; q[8] = 0.07 * k; q[9] = Model.seed[e]!; q[10] = 0.5; q[11] = 0; fx.parts.put(P.Glow, R.flash.color);
      d[0] = x; d[1] = y; d[2] = z; d[3] = 1.1; d[4] = 0; d[5] = 1; d[6] = 0; d[7] = 0.05 * k; d[8] = d[9] = 0; d[10] = Model.seed[e]!; d[11] = 1; fx.decals.lay(D.Glow, R.flash.color);
    }
  }

  /** There is something here. A pool of pale light, a mote now and then, and over what she was sent for a line of light to find it by. */
  private invites(i: number) {
    const { fx } = this, x = T.x[i]!, y = T.y[i]!, z = T.z[i]!, id = (i * 0.37 + 0.2) % 1, breath = 0.8 + 0.2 * Math.sin(fx.time * 1.7 + id * 9), of = T.of[i]!, sent = T.part[i] === 1 && (of === Happen.boot || of === Happen.dog || of === Happen.eel || of === Happen.hopscotch || (of === Happen.hat && T.is[i - 1] === Is.Busy));
    // Somebody trying not to laugh: that is all there is to find them by.
    if (of === Happen.hiding && T.part[i]! > 0) { if (rnd() < fx.dt * 2.2 * fx.parts.share) fx.parts.spawn(mote, x + spread(0.2), y + 0.9, z + spread(0.2), 0, 0.5, 0); return; }
    if (of === Happen.cake && T.part[i] === 1) { this.feet(i, x, y, z); return; }
    if ((of === Happen.cards || of === Happen.well) && T.part[i]! > 0) { fx.decals.push(D.Hearth, x, y, z, 0.8, 0, 1, 0, ASIDE, scene.open ? 0.75 * breath : 0.18, 0, 0, id); return; }
    fx.decals.push(D.Glow, x, y, z, of === Happen.dinner ? 2.4 : 1.3, 0, 1, 0, ASIDE, (sent ? 0.16 : 0.1) * breath, 0, 0, id);
    if (sent) fx.parts.show(P.Beam, ASIDE, 0.4 * breath, x, y + 0.1, z, 0, 1, 0, 0.22, 2.6, id, 0.4);
    if (rnd() < fx.dt * 1.5 * fx.parts.share) { const a = rnd() * TAU; fx.parts.spawn(mote, x + Math.cos(a) * 0.7, y + 0.1, z + Math.sin(a) * 0.7, 0, 0.35, 0); }
  }

  private stands(g: Game, i: number) {
    const { fx } = this, of = T.of[i]!, x = T.x[i]!, y = T.y[i]!, z = T.z[i]!, is = T.is[i]!;
    switch (of) {
      case Happen.boot: if (T.part[i] === 1 && is === Is.Waits) this.lost(g.run.area, x, y, z); break;
      case Happen.dinner: this.table(i, x, y, z); break;
      case Happen.breath: this.candle(x, y, z, 1.4, is === Is.Done ? 1 : T.held[i]!, i, is === Is.Done); break;
      case Happen.letter: if (is === Is.Waits) fx.solids.show(S.Plank, PAPER, 1.5, 0, x, y + 0.03, z, 0.17, 0.008, 0.115, 0, 1, 0, 0.7, 0.4); break;
      case Happen.change: this.sack(g, i, is); break;
      case Happen.eel: if (T.part[i] === 0 && is !== Is.Done) this.bucket(x, y + (is === Is.Busy ? 0.55 : 0), z, T.rot[i]!); break;
      case Happen.situp: this.alone(i, x, y, z, is); break;
      case Happen.hopscotch: if (T.part[i] === 0) this.squares(i, x, y, z, is); break;
      case Happen.cake: if (T.part[i] === 0) this.cake(i, x, y, z, is); break;
      case Happen.cards: if (T.part[i] === 0) this.cards(x, y, z, is); break;
      case Happen.well: if (T.part[i] === 0) this.well(x, y, z); break;
      case Happen.likeness: if (T.part[i] === 0) this.easel(x, y, z); else if (T.part[i] === 1 && is === Is.Waits) this.feet(i, x, y, z); break;
      case Happen.hat: if (T.part[i] === 0) this.snowman(x, y, z, T.rot[i]!, is === Is.Done); else if (T.part[i] === 1) this.goose(g, i, is); break;
      case Happen.draught:
        if (is !== Is.Waits) break;
        fx.decals.push(D.Dark, x, y, z, 1.7, 0, 1, 0, BLACK, 0, 0.75, 0, 0.3);
        if (rnd() < fx.dt * 7 * fx.parts.share) { const a = rnd() * TAU, r = 0.4 + rnd() * 0.9; fx.parts.spawn(R.wisp, x + Math.cos(a) * r, y + 0.1 + rnd() * 0.5, z + Math.sin(a) * r, -Math.sin(a) * 1.1, 0.25, Math.cos(a) * 1.1, 1.3); }
        break;
    }
  }
  private lost(area: number, x: number, y: number, z: number) {
    const { solids: s } = this.fx, c = LOST[area]!;
    if (area === 3) { s.show(S.Glob, c, 1, 0, x, y + 0.045, z, 0.075, 0.04, 0.105, 0, 1, 0, 0.6, 0.3); s.show(S.Glob, c, 1, 0, x + 0.075, y + 0.045, z + 0.01, 0.028, 0.03, 0.05, 0, 1, 0, 1.2, 0.5); s.show(S.Parcel, c, 0.7, 0, x - 0.06, y + 0.045, z - 0.1, 0.05, 0.034, 0.04, 0, 1, 0, 0.6, 0.6); return; }
    // A hat, lying as it fell: the brim, the crown, and a ribbon round it.
    if (area === 4) { s.show(S.Plate, c, 1, 0, x, y + 0.035, z, 0.2, 0.2, 0.022, 1, 0, 0, -Math.PI / 2, 0.2); s.show(S.Glob, c, 1, 0, x, y + 0.09, z, 0.105, 0.085, 0.115, 0, 1, 0, 0.6, 0.4); s.show(S.Glob, LOST[3]!, 1, 0, x, y + 0.062, z, 0.112, 0.028, 0.122, 0, 1, 0, 0.6, 0.4); return; }
    if (area === 1) { s.show(S.Plate, PEWTER, 1, 0, x, y + 0.03, z, 0.17, 0.17, 0.02, 1, 0, 0, -Math.PI / 2, 0.2); s.show(S.Candle, c, 1, 0, x, y + 0.11, z, 0.085, 0.075, 0.085, 0, 1, 0, 0, 0.5); }
    else if (area === 2) for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; s.show(S.Plank, k === 0 ? PEWTER : c, 1, 0, x + Math.sin(a) * 0.13, y + 0.05, z + Math.cos(a) * 0.13, 0.055, 0.03, 0.014, 0, 1, 0, a, 0.3); }
    else { s.show(S.Parcel, c, 1, 0, x, y + 0.08, z, 0.085, 0.07, 0.19, 0, 1, 0, 0.6, 0.2); s.show(S.Parcel, c, 1, 0, x - 0.06, y + 0.24, z - 0.09, 0.085, 0.17, 0.09, 0, 1, 0, 0.6, 0.6); }
  }
  /** An end of candle on its dish. `k`: how much of its breath is left. */
  private candle(x: number, y: number, z: number, size: number, k: number, i: number, whole: boolean) {
    const { fx, dishes } = this, q = dishes.q, on = whole ? 0.8 : k > 0 ? 0.45 + 0.55 * k : 0;
    q[0] = x; q[1] = y + 0.005; q[2] = z; q[3] = size; q[4] = i * 1.7; q[5] = on; dishes.put(R.flash.color);
    if (on <= 0) return;
    small(fx, x, y + WICK * size, z, 0.15 * on * size * 0.7, 0.46 * on * size * 0.7, 1.5, (i * 0.31 + 0.1) % 1, 0, 0, R.flash.color);
    fx.parts.show(P.Glow, R.flash.color, 0.24 * on, x, y + WICK * size + 0.1, z, 0, 1, 0, 0.6, 0.6, 0.4, 0.4);
    fx.lights.hold(7301 + i, x, y + 1, z, R.flash.color, 1.5 * on, 5, LightFlag.NoShadow);
  }
  /** A candle that is nearly down, and the stool somebody put there for whoever was coming. */
  private alone(i: number, x: number, y: number, z: number, is: number) {
    const { solids: s } = this.fx, r = T.rot[i]!, sx = x - Math.sin(r) * 0.75, sz = z - Math.cos(r) * 0.75;
    this.candle(x, y, z, 1.5 - 0.7 * (is === Is.Done ? 1 : T.held[i]!), is === Is.Done ? 0 : 1, i, false);
    s.show(S.Plank, WOOD, 1, 0, sx, y + 0.4, sz, 0.2, 0.025, 0.2, 0, 1, 0, r, 0.3);
    for (let k = -1; k <= 1; k += 2) s.show(S.Plank, WOOD, 0.8, 0, sx + Math.cos(r) * 0.14 * k, y + 0.19, sz - Math.sin(r) * 0.14 * k, 0.022, 0.19, 0.16, 0, 1, 0, r, 0.5);
  }
  /** Ten squares in chalk on whatever floor there is. Those she has been in are the whiter for it; the tenth was always drawn over again. */
  private squares(i: number, x: number, y: number, z: number, is: number) {
    const { decals } = this.fx, r = T.rot[i]!, sin = Math.sin(r), cos = Math.cos(r), at = is === Is.Busy && T.part[i + 1] === 1 ? Math.round(T.held[i + 1]! * HOPS.length) : is === Is.Done ? HOPS.length : 0;
    for (let k = 0; k < HOPS.length; k++) decals.push(D.Chalk, hopX(k, x, r), y, hopZ(k, z, r), 0.47, sin, cos, k + 1, CHALK, 1, 1, k < at || k === HOPS.length - 1 ? 1 : 0.25, k * 0.13);
  }
  /** Three balls of snow one on another, coal and a carrot, two arms off the hedge, and a scarf. Whether he has his hat on. */
  private snowman(x: number, y: number, z: number, r: number, hat: boolean) {
    const { solids: s, decals } = this.fx, sin = Math.sin(r), cos = Math.cos(r);
    decals.push(D.Dark, x, y, z, 0.95, 0, 1, 0, BLACK, 0, 0.45, 0, 0.3);
    s.show(S.Glob, SNOW, 1, 0, x, y + 0.36, z, 0.5, 0.44, 0.5, 0, 1, 0, r, 0.2); s.show(S.Glob, SNOW, 1.04, 0, x, y + 0.95, z, 0.36, 0.33, 0.36, 0, 1, 0, r + 1, 0.5); s.show(S.Glob, SNOW, 1.08, 0, x, y + 1.41, z, 0.25, 0.24, 0.25, 0, 1, 0, r + 2, 0.8);
    s.show(S.Glob, BAND, 1, 0, x, y + 1.2, z, 0.27, 0.07, 0.27, 0, 1, 0, r, 0.3); s.show(S.Plank, BAND, 1, 0, x + sin * 0.32 + cos * 0.13, y + 1.02, z + cos * 0.32 - sin * 0.13, 0.05, 0.17, 0.015, 0, 1, 0, r, 0.4);
    for (let k = -1; k <= 1; k += 2) { s.show(S.Glob, COAL, 1, 0, x + sin * 0.215 + cos * 0.09 * k, y + 1.48, z + cos * 0.215 - sin * 0.09 * k, 0.032, 0.035, 0.03, 0, 1, 0, r, 0.4); s.show(S.Plank, WOOD, 0.8, 0, x + cos * 0.56 * k, y + 1.06, z - sin * 0.56 * k, 0.28, 0.016, 0.016, 0, 1, 0, r, 0.2); }
    for (let k = 0; k < 2; k++) s.show(S.Glob, COAL, 1, 0, x + sin * 0.345, y + 0.88 + k * 0.16, z + cos * 0.345, 0.03, 0.03, 0.03, 0, 1, 0, r, 0.4);
    s.show(S.Plank, CARROT, 1, 0, x + sin * 0.31, y + 1.41, z + cos * 0.31, 0.024, 0.024, 0.12, 0, 1, 0, r, 0.3);
    if (hat) this.hat(x, y + 1.6, z, 1);
  }
  /** A good hat: brim, crown, and a red band. */
  private hat(x: number, y: number, z: number, size: number) {
    const s = this.fx.solids;
    s.show(S.Plate, FELT, 1.6, 0, x, y, z, 0.27 * size, 0.27 * size, 0.022 * size, 1, 0, 0, -Math.PI / 2, 0.2);
    s.show(S.Candle, FELT, 1.6, 0, x, y + 0.15 * size, z, 0.165 * size, 0.15 * size, 0.165 * size, 0, 1, 0, 0.5, 0.4);
    s.show(S.Candle, BAND, 1.2, 0, x, y + 0.07 * size, z, 0.18 * size, 0.055 * size, 0.18 * size, 0, 1, 0, 0.5, 0.4);
  }
  /** On her head, as far down as it goes; or under the arm of whoever has got it off her. */
  private goose(g: Game, i: number, is: number) {
    if (is === Is.Busy) { const p = g.player, r = Transform.rot[p]!; this.hat(this.fx.px - Math.cos(r) * 0.4, this.fx.py + 0.95, this.fx.pz + Math.sin(r) * 0.4, 0.9); return; }
    const e = is === Is.Done ? -1 : g.world.deref(T.ref[i]!);
    if (e >= 0 && this.fx.crowd.socket(e, 'head', AT)) this.hat(AT[0]!, AT[1]! + 0.07, AT[2]!, 0.66);
  }
  /** A bucket with a hoop round it, water to the brim, and as much of him as there is room for. */
  private bucket(x: number, y: number, z: number, r: number) {
    const { fx } = this, s = fx.solids;
    for (let k = 0; k < 8; k++) {
      const a = r + (k / 8) * TAU, sx = Math.sin(a), sz = Math.cos(a);
      s.show(S.Plank, WOOD, 1 + 0.25 * (k & 1), 0, x + sx * 0.165, y + 0.17, z + sz * 0.165, 0.069, 0.17, 0.013, 0, 1, 0, a, k * 0.11);
      s.show(S.Plank, PEWTER, 0.8, 0, x + sx * 0.176, y + 0.24, z + sz * 0.176, 0.075, 0.015, 0.008, 0, 1, 0, a, 0.6);
    }
    s.show(S.Plate, EEL_WATER, 1, 0, x, y + 0.29, z, 0.16, 0.16, 0.008, 1, 0, 0, -Math.PI / 2, 0.4);
    for (let k = 0; k < 6; k++) { const a = fx.time * 0.8 + k * 0.62, m = 0.1 - k * 0.006; s.show(S.Glob, EEL_SKIN, 1.4, 0, x + Math.sin(a) * m, y + 0.315 + 0.012 * Math.sin(a * 3), z + Math.cos(a) * m, 0.05 - k * 0.005, 0.035, 0.05 - k * 0.005, 0, 1, 0, a, 0.5); }
  }
  /** Boards on trestles, a bench down each side, eleven plates, and three ends of candle down the middle. */
  private table(i: number, x: number, y: number, z: number) {
    const { solids: s } = this.fx, r = T.rot[i]!, ax = Math.sin(r), az = Math.cos(r), sx = az, sz = -ax, turned = r;
    s.show(S.Plank, WOOD, 1, 0, x, y + 0.76, z, 0.46, 0.035, 1.75, 0, 1, 0, turned, 0.2);
    for (let k = -1; k <= 1; k += 2) {
      s.show(S.Plank, WOOD, 0.8, 0, x + ax * 1.3 * k, y + 0.37, z + az * 1.3 * k, 0.36, 0.37, 0.05, 0, 1, 0, turned, 0.4);
      s.show(S.Plank, WOOD, 0.9, 0, x + sx * 0.85 * k, y + 0.42, z + sz * 0.85 * k, 0.15, 0.03, 1.6, 0, 1, 0, turned, 0.6);
    }
    for (let k = 0; k < 11; k++) { const side = k === 10 ? 0 : k & 1 ? 1 : -1, along = k === 10 ? 1.55 : ((k >> 1) - 2) * 0.62; s.show(S.Plate, PEWTER, 1.2, 0, x + ax * along + sx * 0.29 * side, y + 0.815, z + az * along + sz * 0.29 * side, 0.13, 0.13, 0.014, 1, 0, 0, -Math.PI / 2, k * 0.09); }
    for (let k = -1; k <= 1; k++) this.candle(x + ax * k * 0.95, y + 0.8, z + az * k * 0.95, 0.7, 1, i + 2 + k, true);
  }
  /** Over her shoulder, and heavier than it looks. */
  private sack(g: Game, i: number, is: number) {
    const { fx } = this, e = is === Is.Done ? -1 : g.world.deref(T.ref[i]!);
    if (e < 0) return;
    const r = Transform.rot[e]!, bob = 0.04 * Math.sin(Anim.time[e]! * 12), x = Transform.x[e]! - Math.sin(r) * 0.3 + Math.cos(r) * 0.12, z = Transform.z[e]! - Math.cos(r) * 0.3 - Math.sin(r) * 0.12, y = Transform.y[e]! + 1.42 + bob;
    fx.solids.show(S.Parcel, SACK, 1, 0, x, y, z, 0.25, 0.3, 0.2, 0, 1, 0, r, 0.4);
    fx.decals.push(D.Mark, Transform.x[e]!, Transform.y[e]!, Transform.z[e]!, 0.95, 0, 1, 3, ASIDE, 0.55, 0, (fx.time * 0.1) % 1, 0, 0.5);
    if (is === Is.Busy && rnd() < fx.dt * 5) fx.parts.spawn(R.glint, x + spread(0.15), y - 0.2, z + spread(0.15), 0, -0.4, 0, 0.7);
  }
  /** Where a pair of feet is to go, side by side, and a ring that closes as the time for it runs out. */
  private feet(i: number, x: number, y: number, z: number) {
    const { fx } = this, r = T.rot[i]!, sin = Math.sin(r), cos = Math.cos(r), left = 1 - (T.of[i] === Happen.cake ? T.held[i]! : 0);
    fx.decals.push(D.Glow, x, y, z, 0.85, 0, 1, 0, ASIDE, 0.24, 0, 0, 0.3);
    fx.decals.push(D.Chalk, x, y, z, 0.42, sin, cos, 0, CHALK, 1, 1, 1, 0.2);
    for (let k = -1; k <= 1; k += 2) fx.decals.push(D.Print, x + cos * 0.13 * k + sin * 0.06 * k, y, z - sin * 0.13 * k + cos * 0.06 * k, 0.17, sin, cos, 0, CHALK, 1, 1, 0, 0.4);
    if (T.of[i] === Happen.cake) fx.over.push(D.Progress, x, y, z, 0.62, 0, 1, 0, ASIDE, 0.8, 0.2, left, 0.5);
  }
  /** A bare flame on something. */
  private flame(x: number, y: number, z: number, on: number, size: number, key: number, seed: number) {
    const { fx } = this;
    if (on <= 0.01) return;
    small(fx, x, y, z, 0.15 * size, 0.46 * size, 1.5, seed, 0, 0, R.flash.color);
    fx.parts.show(P.Glow, R.flash.color, 0.24 * on, x, y + 0.1, z, 0, 1, 0, 0.6 * size, 0.6 * size, 0.4, 0.4);
    fx.lights.hold(key, x, y + 0.6, z, R.flash.color, 1.9 * on, 6, LightFlag.NoShadow);
  }
  /** Three tiers on a round table with a cloth, and one candle on top of it all. */
  private cake(i: number, x: number, y: number, z: number, is: number) {
    const { solids: s, decals } = this.fx, on = is === Is.Waits ? 1 : scene.flame, tall = 0.2 - 0.14 * (is === Is.Done ? 1 : T.held[i]! * (is === Is.Busy ? 1 : 0));
    decals.push(D.Dark, x, y, z, 1.1, 0, 1, 0, BLACK, 0, 0.5, 0, 0.3);
    s.show(S.Candle, CLOTH, 1, 0, x, y + 0.33, z, 0.52, 0.36, 0.52, 0, 1, 0, 0.4, 0.3);
    s.show(S.Plate, PEWTER, 1.3, 0, x, y + 0.71, z, 0.46, 0.46, 0.03, 1, 0, 0, -Math.PI / 2, 0.2);
    for (let k = 0; k < 3; k++) {
      const r = 0.34 - k * 0.095, h = y + 0.84 + k * 0.2;
      s.show(S.Candle, ICING, 1 + 0.08 * k, 0.02, x, h, z, r, 0.1, r, 0, 1, 0, k * 1.3, 0.2 + k * 0.23);
      for (let q = 0; q < 5 - k; q++) { const a = (q / (5 - k)) * TAU + k; s.show(S.Glob, ROSE, 1, 0, x + Math.sin(a) * r, h + 0.1, z + Math.cos(a) * r, 0.035, 0.03, 0.035, 0, 1, 0, a, q * 0.17); }
    }
    s.show(S.Candle, ICING, 1.1, 0.12 * on, x, y + 1.33 + tall / 2, z, 0.032, tall / 2 + 0.02, 0.032, 0, 1, 0, 0, 0.7);
    if (is !== Is.Done) this.flame(x, y + 1.35 + tall, z, 0.35 + 0.65 * on, 0.55 + 0.5 * on, 7330, 0.3);
  }
  /** A crate with a lamp on it, and cards face up on the boards: hers nearest to her, the other's across from them. */
  private cards(x: number, y: number, z: number, is: number) {
    const { solids: s } = this.fx, q = Math.PI / 4;
    s.show(S.Plank, WOOD, 1.1, 0, x, y + 0.3, z, 0.62, 0.03, 0.5, 0, 1, 0, q, 0.2);
    for (let k = 0; k < 4; k++) { const a = k & 1 ? 0.5 : -0.5, b = k & 2 ? 0.38 : -0.38; s.show(S.Plank, WOOD, 0.7, 0, x + (a + b) * ACROSS, y + 0.14, z + (b - a) * ACROSS, 0.05, 0.14, 0.05, 0, 1, 0, q, k * 0.2); }
    this.candle(x - 0.42 * ACROSS, y + 0.33, z - 0.42 * ACROSS, 0.75, 1, 6, true);
    // How many are out, not which: what they come to stands over the lamp.
    const mine = is === Is.Busy ? 2 + Math.min(3, Math.max(0, Math.ceil((scene.mine - 6) / 3))) : 0;
    for (let k = 0; k < mine; k++) { const o = (k - (mine - 1) / 2) * 0.2, d = 0.3; s.show(S.Plank, PAPER, 1.5, 0, x + (o + d) * ACROSS, y + 0.345 + k * 0.004, z + (d - o) * ACROSS, 0.075, 0.004, 0.11, 0, 1, 0, q + (k - 1) * 0.1, 0.4); }
    for (let k = 0; k < 3; k++) { const o = (k - 1) * 0.34, d = -0.12; s.show(S.Plank, k === 1 || scene.shown ? PAPER : ROSE, k === 1 || scene.shown ? 1.4 : 1, 0, x + (o + d) * ACROSS, y + 0.345, z + (d - o) * ACROSS, 0.07, 0.006, 0.105, 0, 1, 0, q + 0.15 * (k - 1), 0.6); }
  }
  /** A ring of stones, two posts, a beam, and water a good way down. */
  private well(x: number, y: number, z: number) {
    const { solids: s, decals } = this.fx, n = 11;
    decals.push(D.Dark, x, y, z, 1.35, 0, 1, 0, BLACK, 0, 0.6, 0, 0.3);
    for (let k = 0; k < n; k++) { const a = (k / n) * TAU; s.show(S.Plank, STONE, 0.85 + 0.35 * ((k * 7) % 5) / 5, 0, x + Math.sin(a) * 0.68, y + 0.3 + 0.02 * (k % 3), z + Math.cos(a) * 0.68, 0.205, 0.32, 0.12, 0, 1, 0, a, k * 0.09); }
    s.show(S.Plate, DEEP, 1, 0, x, y + 0.34, z, 0.6, 0.6, 0.01, 1, 0, 0, -Math.PI / 2, 0.4);
    for (let k = -1; k <= 1; k += 2) s.show(S.Plank, WOOD, 0.9, 0, x + 0.8 * ACROSS * k, y + 0.95, z - 0.8 * ACROSS * k, 0.05, 0.95, 0.05, 0, 1, 0, Math.PI / 4, 0.3);
    s.show(S.Plank, WOOD, 1.1, 0, x, y + 1.88, z, 0.95, 0.055, 0.06, 0, 1, 0, Math.PI / 4, 0.6);
    s.show(S.Plank, SACK, 1.2, 0, x, y + 1.3, z, 0.012, 0.55, 0.012, 0, 1, 0, 0, 0.3);
  }
  /** Three legs, a board, and the sheet on it; as he gets on with it there is more on the sheet. */
  private easel(x: number, y: number, z: number) {
    const { solids: s } = this.fx, q = Math.PI / 4;
    for (let k = -1; k <= 1; k += 2) s.show(S.Plank, WOOD, 1, 0, x + 0.26 * ACROSS * k, y + 0.62, z - 0.26 * ACROSS * k, 0.025, 0.64, 0.025, 0, 1, 0, q, 0.3);
    s.show(S.Plank, WOOD, 0.8, 0, x - 0.2 * ACROSS, y + 0.55, z - 0.2 * ACROSS, 0.025, 0.56, 0.025, 0, 1, 0, q, 0.5);
    s.show(S.Plank, WOOD, 1.3, 0, x + 0.02, y + 0.98, z + 0.02, 0.36, 0.27, 0.014, 0, 1, 0, q, 0.2);
    s.show(S.Plank, PAPER, 1.5, 0.02, x + 0.045, y + 0.98, z + 0.045, 0.31, 0.225, 0.01, 0, 1, 0, q, 0.4);
    this.people(x + 0.056, y + 0.98, z + 0.056, q, 0.31, 0.225, 1 + scene.inRow, scene.drawn);
    this.candle(x + 0.7, y, z - 0.45, 1, 1, 7, true);
  }
  /** So many in a row on a sheet that is `w` by `h` from its middle and turned by `r`, `k` of them drawn. */
  private people(x: number, y: number, z: number, r: number, w: number, h: number, n: number, k: number) {
    const { solids: s } = this.fx, cos = Math.cos(r), sin = Math.sin(r);
    if (k <= 0) return;
    for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2) * w * 0.42, on = Math.min(1, k * n - i), t = h * (0.42 + 0.06 * ((i * 5) % 3)); if (on <= 0) break;
      s.show(S.Plank, INK, 1, 0, x + cos * o, y - h * 0.86 + t * on, z - sin * o, w * 0.11, t * on, 0.004, 0, 1, 0, r, 0.3);
      if (on > 0.7) s.show(S.Plate, INK, 1.2, 0, x + cos * o, y - h * 0.86 + t * 2 + w * 0.1, z - sin * o, w * 0.085, w * 0.1, 0.006, 0, 1, 0, r, 0.4);
    }
  }
  private waits = 0;
  /** The notice, on the inside of the door (docs/NOTICE.md). Until somebody has read it to the end it has a little light of its own, so that it is seen from the hearth. */
  private notice(g: Game) {
    const h = g.dungeon.home; if (!h) return;
    const { solids: s, lights, parts, dt } = this.fx, x = h.door.x - 0.04, y = 1.43, z = h.door.z + 0.015, fresh = !g.home.register.counts[TOLD], b = fresh ? 0.75 + 0.25 * Math.sin(g.time * 1.7) : 0;
    s.show(S.Plank, PAPER, 1.4, 0.22 * b, x, y, z, 0.17, 0.225, 0.006, 0, 0, 1, 0.05, 0.4); s.show(S.Plank, INK, 1, 0, x - 0.01, y + 0.145, z + 0.01, 0.11, 0.012, 0.004, 0, 0, 1, 0.05, 0.4);
    for (let i = 0; i < 4; i++) s.show(S.Plank, INK, 1, 0, x, y + 0.06 - i * 0.07, z + 0.01, 0.13 - (i & 1) * 0.03, 0.007, 0.004, 0, 0, 1, 0.05, 0.3);
    if (!fresh) return;
    lights.hold(7131, x, y, z + 0.7, NOTICED, 0.9 * b, 3.4, LightFlag.NoShadow);
    if ((this.waits -= dt) <= 0) { this.waits = 0.5; parts.spawn(R.goldMote, x + spread(0.25), y + spread(0.25), z + 0.1, 0, 0.12, 0.05, 0.7); }
  }
  /** On the wall by the door of the Late House, with two pins. */
  private hangs(g: Game) {
    const n = Math.min(4, g.home.register.counts[DRAWN] ?? 0), h = g.dungeon.home;
    if (!n || !h) return;
    const { solids: s } = this.fx, x = h.door.x + LIKENESS_AT.x - DOOR.x, z = h.door.z + LIKENESS_AT.z - DOOR.z, y = LIKENESS_AT.y;
    s.show(S.Plank, WOOD, 1.1, 0, x, y, z, 0.42, 0.31, 0.012, 0, 1, 0, 0, 0.3); s.show(S.Plank, PAPER, 1.3, 0.02, x, y, z + 0.016, 0.38, 0.27, 0.008, 0, 1, 0, 0, 0.5);
    this.people(x, y, z + 0.028, 0, 0.38, 0.27, n, 1);
  }
}
