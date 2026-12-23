/** The Late House and what belongs to it: pennies, doors, the bundle, the hearth, the dipping pot. */
import { Ev } from '../core/events.ts';
import { damp, saturate } from '../core/math.ts';
import { LightFlag } from '../engine/lights.ts';
import type { View } from '../engine/view.ts';
import type { Game } from '../game/game.ts';
import { houseOpen } from '../game/almanack.ts';
import { NpcId, UiSound } from '../game/ids.ts';
import { Mend } from '../game/data/house.ts';
import { stands } from '../game/mending.ts';
import { DRIP, DRIPS, whereIs } from '../world/furnish.ts';
import { DOOR } from '../world/homespots.ts';
import type { HomeSpec } from '../world/types.ts';
import { D, type Decals } from './decals.ts';
import type { FxLights } from './lights.ts';
import { DAWN, FLAME, HEAL, HOME, SOUL, type Rgb } from './palette.ts';
import { P, rnd, spread, type Particles } from './particles.ts';
import * as R from './recipes.ts';

/** What the effects lend it. `stamp` leaves a mark on the floor that ages by itself. */
export interface Tools {
  parts: Particles; decals: Decals; lights: FxLights;
  stamp(kind: D, x: number, y: number, z: number, r: number, dx: number, dz: number, len: number, color: Rgb, gain: number, cover: number, life: number, delay?: number): void;
}

const DOORS = 9;
/** Seconds a drop takes from the roof into the bucket. */
const LANDS = 0.72;
/** Coins shown in one frame, whoever fell. The sum on the screen is right whatever is shown. */
const COINS = 28;
/** A door frame as it is made: half the opening, and its height. */
const HALF = 0.5, TALL = 2.05;
/** Seconds after its lamp has taken before a door opens. */
const LATE = 0.7;

export class House {
  private readonly t: Tools;
  private readonly open = new Float32Array(DOORS); private readonly opens = new Float32Array(DOORS); private readonly owed = new Float32Array(4);
  private potX = 0; private potZ = 0; private coins = 0; private bundleIn = 0; private time = 0;

  /** The bucket, when there is one, and the drop that fell last. */
  private drips = false; private drop = -1; private readonly at = new Float32Array(3);
  private spec: HomeSpec | undefined;

  constructor(t: Tools) { this.t = t; }

  /** Finds the pot among the pieces of the level. */
  attach(g: Game) {
    this.spec = g.dungeon.home;
    const d = g.dungeon, h = d.home, pot = d.pieceNames.indexOf('dipping_pot');
    this.open.fill(0); this.opens.fill(-1); this.bundleIn = 0;
    if (!h) return;
    this.drips = stands(g, Mend.roof) === 0; this.drop = -1;
    const a = h.people[NpcId.Maud], b = h.stand[NpcId.Maud];
    if (a && b) { this.potX = (a.x + b.x) / 2; this.potZ = (a.z + b.z) / 2; }
    if (pot >= 0) for (let i = 0; i < d.pieces.count; i++) if (d.pieces.piece[i] === pot) { this.potX = d.pieces.x[i]!; this.potZ = d.pieces.z[i]!; }
    // Doors that were open before this night's effects began just stand open.
    for (let i = 0; i < h.doors.length && i < DOORS; i++) if (houseOpen(g, i)) this.open[i] = 1;
  }

  /** True when the event was one of its own. */
  event(g: Game, i: number, fx: { readonly px: number; readonly py: number; readonly pz: number }): boolean {
    const b = g.events, x = b.x[i]!, z = b.z[i]!, c = b.c[i]!, { parts: p, lights } = this.t;
    switch (b.type[i]) {
      case Ev.Pennies: this.pennies(x, z, b.v[i]!, fx.px, fx.py, fx.pz); return true;
      case Ev.Door:
        if (c === 0) { const k = b.a[i]!; if (k >= 0 && k < DOORS) { this.open[k] = 0; this.opens[k] = LATE; } this.bloom(x, z, LATE); }
        else if (c === 1) this.pass(x, z, true); else if (c === 2) this.pass(x, z, false);
        // Not now: it draws its light in for a moment.
        else { p.ring(R.wisp, 6, x, 0.5, z, 0.5, 0.2, 0.3, 1.4); }
        return true;
      case Ev.Bundle:
        if (c === 0) {
          this.bundleIn = 0.0001;
          p.ring(R.dust, 9, x, 0.15, z, 0.2, 1.1, 0.3, 0.8); this.t.stamp(D.Shock, x, 0, z, 1.5, 0, 1, 0.3, HOME, 0.4, 0, 0.7, 0.3);
        } else if (c === 1) {
          for (let s = 0; s < 14 * p.share; s++) p.spawn(R.gather, x + spread(0.35), 0.2 + rnd() * 0.4, z + spread(0.35), spread(0.8), 1.4, spread(0.8), 1, rnd() * 0.15);
          p.spawn(R.flare, x, 0.45, z, 0, 0, 0, 0.8); lights.flash(x, 1, z, HEAL, 2.2, 4, 0.5);
        } else for (let s = 0; s < 7; s++) p.spawn(R.wisp, x + spread(0.2), 0.2, z + spread(0.2), spread(0.08), 0.35, spread(0.08), 1.6, s * 0.14);
        return true;
      // It stands there, and nobody has seen it yet: gold comes off it, and it is warm for a moment.
      case Ev.Mended: {
        const at = this.at; if (b.b[i] !== 1 || !whereIs(g.dungeon, c, at)) return true;
        const X = at[0]!, Y = at[1]!, Z = at[2]!;
        p.ring(R.goldMote, 26, X, Y, Z, 0.5, 0.35, 0.7, 1.2); p.burst(R.drift, 14, X, Y, Z, 0.45, 0.3, 0.5); p.spawn(R.flare, X, Y + 0.1, Z, 0, 0, 0, 1.7, 0.1);
        lights.flash(X, Y + 0.8, Z, HOME, 3.4, 5, 2.4);
        return true;
      }
      case Ev.Ui:
        if (g.home.talking !== NpcId.Maud) return false;
        if (c === UiSound.Strengthen || c === UiSound.Spend) this.dip(FLAME, false); else if (c === UiSound.Change || c === UiSound.Unspend) this.dip(SOUL, true);
        return false;
      default: return false;
    }
  }

  /** They jump off whoever left them, and come to her. */
  private pennies(x: number, z: number, n: number, px: number, py: number, pz: number) {
    const p = this.t.parts, near = Math.min(1, Math.hypot(px - x, pz - z) / 8);
    // One for one while there are few; a chest or Osmer is a handful more, not a hundred and fifty.
    const many = Math.min(COINS - this.coins, n <= 6 ? n : 6 + Math.ceil((n - 6) * 0.13), 18);
    if (many <= 0) return;
    this.coins += many;
    for (let s = 0; s < many; s++) p.spawn(R.coin, x + spread(0.15), 0.75, z + spread(0.15), spread(1.9), 1.7 + rnd() * 1.5, spread(1.9), 1, s * 0.018);
    // They arrive together, near enough: one glint for all of them.
    p.spawn(R.glint, px, py + 1.05, pz, 0, 0, 0, 0.7 + many * 0.03, 0.8 + near * 0.05);
  }

  /** A door comes open: a line of light down the middle, then warm air, and it stays. */
  private bloom(x: number, z: number, late: number) {
    const { parts: p, lights } = this.t;
    p.spawn(R.doorLine, x, 0.02, z, 0, 1, 0, 1, late - 0.25);
    p.spawn(R.flare, x, 1.15, z, 0, 0, 0, 2.6, late);
    p.ring(R.mote, 26, x, 0.2, z, 0.35, 1.5, 2.2, 1.2, late); p.burst(R.ember, 10, x, 1.1, z, 0.4, 1.1, 0.6, 0, 0, 1, late);
    this.t.stamp(D.Shock, x, 0, z, 3.4, 0, 1, 0.35, HOME, 0.7, 0, 1.0, late);
    lights.flash(x, 1.6, z, HOME, 5, 8, 1.6);
  }

  /** Half a second of white gold, on the side she leaves and on the side she comes to. */
  private pass(x: number, z: number, going: boolean) {
    const { parts: p, lights } = this.t;
    p.spawn(R.breath, x, 1.1, z, 0, 0, 0, going ? 1 : 1.25);
    p.spawn(R.doorLine, x, 0.02, z, 0, 1, 0, 1.5);
    p.ring(R.goldMote, 30, x, 0.9, z, going ? 1.7 : 0.35, going ? -2.6 : 1.9, 0.9, 1.1); p.burst(R.goldMote, 18, x, 1.1, z, 0.35, going ? 0.6 : 1.5, 0.6);
    if (!going) this.t.stamp(D.Shock, x, 0, z, 2.6, 0, 1, 0.4, HOME, 0.7, 0, 0.8);
    lights.flash(x, 1.6, z, DAWN, going ? 7 : 5, 8, going ? 0.55 : 0.9);
  }

  /** A thing goes into the pot and comes out again. */
  private dip(c: Rgb, changed: boolean) {
    const { parts: p, lights } = this.t, x = this.potX, z = this.potZ, y = 0.95;
    p.burst(R.moltenDrop, 14, x, y, z, 0.16, 1.1, 2.4); p.burst(R.drop, 6, x, y, z, 0.16, 0.9, 1.8);
    for (let s = 0; s < 6; s++) p.spawn(R.smoke, x + spread(0.2), y + 0.1, z + spread(0.2), spread(0.15), 0.8, spread(0.15), 0.8, 0.1 + s * 0.09);
    if (changed) { p.ring(R.paleMote, 22, x, y + 0.2, z, 0.75, -1.1, 1.6, 1.2, 0.15); p.spawn(R.paleFlare, x, y + 0.5, z, 0, 0, 0, 1.9, 0.35); }
    else { p.ring(R.ember, 20, x, y, z, 0.2, 0.9, 1.9, 1.1); p.spawn(R.column, x, y - 0.1, z, 0, 2.2, 0, 0.6, 0.12); p.spawn(R.flare, x, y + 0.5, z, 0, 0, 0, 1.8, 0.2); }
    lights.flash(x, y + 0.7, z, c, changed ? 2.6 : 2.2, 4.5, 0.8);
  }

  /** Whether it is time for one more of something that comes `rate` times a second. */
  private due(slot: number, rate: number, dt: number) {
    const o = this.owed[slot]! + rate * dt * this.t.parts.share;
    if (o < 1) { this.owed[slot] = o; return false; }
    this.owed[slot] = Math.min(1, o - 1);
    return true;
  }

  frame(v: View, g: Game, dt: number) {
    this.coins = 0; this.time += dt;
    const h = g.dungeon.home, { parts: p } = this.t;
    if (h !== this.spec) this.attach(g);
    this.bundle(v, g, dt);
    if (!h) return;
    for (let i = 0; i < h.doors.length && i < DOORS; i++) {
      const d = h.doors[i]!;
      if (this.opens[i]! >= 0) { this.opens[i] = this.opens[i]! - dt; continue; }
      const k = (this.open[i] = damp(this.open[i]!, houseOpen(g, i) ? 1 : 0, 3, dt));
      if (k > 0.02) this.standing(v, i, d.x, d.z, Math.sin(d.rot), Math.cos(d.rot), k, dt);
    }
    if (Math.abs(h.hearth.x - v.focusX) > 22 || Math.abs(h.hearth.z - v.focusZ) > 22) return;
    // The way back is quieter: a line of cold under a warm door.
    this.standing(v, DOORS - 1, h.door.x, h.door.z, Math.sin(h.door.rot), Math.cos(h.door.rot), 0.45, dt);
    if (this.drips) { const n = Math.floor(g.time / DRIPS); if (n !== this.drop) { this.drop = n; this.leak(h); } }
    if (this.due(1, 7, dt)) p.spawn(R.ember, h.hearth.x + spread(0.45), 0.35 + rnd() * 0.3, h.hearth.z + spread(0.12), spread(0.12), 0.9, spread(0.12), 0.8);
    if (rnd() < dt * 0.22) p.burst(R.hotSpark, 6, h.hearth.x + spread(0.3), 0.4, h.hearth.z, 0.05, 0.9, 1.6);
  }

  /** One drop from the roof: it falls for as long as a drop does, and there are rings in the bucket. */
  private leak(h: HomeSpec) {
    const p = this.t.parts, x = h.mat.x - DOOR.x + DRIP.x, z = h.mat.z - 1.35 + DRIP.z;
    p.spawn(R.rainDrop, x, 3.3, z, 0, -0.5, 0, 1); p.burst(R.rainSplash, 5, x, 0.24, z, 0.04, 0.35, 0.9, 0, 0, 1, LANDS);
  }
  /** The air in an open door, what drifts out of it, and what it lays on the floor. The pane that glows and its light are the level's (engine/dungeon.ts). (dx, dz) is where it faces. */
  private standing(v: View, i: number, x: number, z: number, dx: number, dz: number, k: number, dt: number) {
    if (Math.abs(x - v.focusX) > 17 || Math.abs(z - v.focusZ) > 17) return;
    const { parts: p, decals } = this.t, t = this.time, sway = 0.86 + 0.09 * Math.sin(t * 1.7 + i * 2) + 0.05 * Math.sin(t * 4.3 + i);
    // Three soft curtains of light across the opening, breathing against each other.
    for (let s = -1; s < 2; s++) {
      const a = s * HALF * 0.62 + 0.05 * Math.sin(t * 0.9 + s * 2.1);
      p.show(P.Beam, HOME, 0.3 * k * (0.85 + 0.2 * Math.sin(t * 1.3 + s * 1.9 + i)), x + dz * a, 0.03, z - dx * a, 0, 1, 0, 0.34, TALL * 1.12, (0.13 + s * 0.31 + i * 0.17 + 1) % 1, 0.25);
    }
    p.show(P.Glow, HOME, 0.09 * k * sway, x + dx * 0.1, 1.05, z + dz * 0.1, 0, 1, 0, 1.15, 1.15, 0.4, 0.6);
    decals.push(D.Glow, x + dx * 0.8, 0, z + dz * 0.8, 1.9, 0, 1, 0, HOME, 0.07 * k * sway, 0, 0, i * 0.11);
    if (this.due(0, 5 * k, dt)) { const a = spread(HALF * 0.8); p.spawn(R.drift, x + dz * a, 0.2 + rnd() * 1.6, z - dx * a, dx * (0.35 + rnd() * 0.4), 0.05, dz * (0.35 + rnd() * 0.4)); }
  }

  /** What was in her bag, waiting (the sack itself is a piece of the level). It calls softly, and no louder than something cherished. */
  private bundle(v: View, g: Game, dt: number) {
    const b = g.home.bundle;
    if (!b) { this.bundleIn = 0; return; }
    this.bundleIn = Math.min(1, this.bundleIn + dt * 1.6);
    if (Math.abs(b.x - v.focusX) > 17 || Math.abs(b.z - v.focusZ) > 17) return;
    const { parts: p, decals, lights } = this.t, k = this.bundleIn, t = this.time, breath = 0.75 + 0.25 * Math.sin(t * 1.9), on = saturate(k * 2 - 1);
    decals.push(D.Glow, b.x, 0, b.z, 1.15, 0, 1, 0, HOME, 0.11 * breath * on, 0, 0, 0.3);
    p.show(P.Beam, HOME, 0.34 * breath * on, b.x, 0.15, b.z, 0, 1, 0, 0.26, 2.7, 0.62, 0.4);
    p.show(P.Glow, HOME, 0.1 * breath * on, b.x, 0.4, b.z, 0, 1, 0, 0.7, 0.7, 0.3, 0.5);
    lights.hold(7101, b.x, 0.9, b.z, HOME, 0.7 * breath * on, 4, LightFlag.NoShadow);
    // One spark at a time goes up and leans her way.
    if (this.due(3, 2.2, dt)) p.spawn(R.beckon, b.x + spread(0.2), 0.45, b.z + spread(0.2), spread(0.15), 0.8, spread(0.15));
  }
}
