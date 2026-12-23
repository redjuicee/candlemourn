/**
 * What a fight says back. Many finished at once: the page's clock draws one short breath, embers go up from them, a low bell, and a word.
 * The last of a hall, or one of the well-remembered: the light comes up for a second. Reads the simulation and changes nothing in it:
 * the breath belongs to the page (`clock`, asked by main.ts), so headless runs and tests know nothing of it.
 */
import type { Query } from '../core/ecs.ts';
import { Ev, type EventReader } from '../core/events.ts';
import { Corpse, Elite, Fighter, Health, Model, Projectile, Transform } from '../game/components.ts';
import { isBoss } from '../game/data/skills.ts';
import { blowNear } from '../game/enemies/strikes.ts';
import { Mind } from '../game/enemies/mind.ts';
import type { Game } from '../game/game.ts';
import { roleOf, Side } from '../game/ids.ts';

/** `from`: how many within `within` seconds are many. It is told once nobody has followed for `quiet` seconds, or after `longest`, and not again for `rest`. */
export const MANY = { from: 5, within: 0.5, quiet: 0.24, longest: 1.6, rest: 4 } as const;
/** The breath: what share of its pace the game keeps, for how long, how rarely, and how many seconds there must be before a blow lands on her. */
export const BREATH = { pace: 0.6, seconds: 0.18, every: 4, clear: 1, margin: 0.6 } as const;
/** The light after the last of a hall: seconds to come and in all, how many must have fallen there first, and how long until a hall can do it again. */
export const LIFT = { comes: 0.3, seconds: 1.3, least: 8, rest: 12 } as const;
/** She is near going out below this share of her health. One beat of her heart takes this long: `.edge.low` in ui/style.css has the same. */
export const NEARLY = 0.25, BEAT = 1.25;

const RING = 64, NOW = 0, OPENED = 1, LAST = 2, TOLD = 3, LEFT = 4, BREATHED = 5, LIFTED = 6, SHONE = 7, FAR = -1e3;

export class Moments {
  /** Goes up by one each time a crowd has been counted; `total` is how many they were. */
  told = 0; total = 0;
  /** Where embers go up in this frame. */
  fell = 0; readonly x = new Float32Array(RING); readonly y = new Float32Array(RING); readonly z = new Float32Array(RING);
  /** Times live in an array: a fraction in a field may be a new heap object at every change. */
  private readonly t = new Float64Array(8);
  private readonly at = new Float64Array(RING); private readonly rx = new Float32Array(RING); private readonly ry = new Float32Array(RING); private readonly rz = new Float32Array(RING);
  private n = 0; private count = 0; private room = -1; private readonly out = new Uint16Array(256);
  private world: Game['world'] | null = null; private news: EventReader | null = null; private foes!: Query; private shots!: Query;

  init(g: Game) {
    this.world = g.world; this.news = g.events.reader(); this.foes = g.world.query(Fighter, Health, Transform); this.shots = g.world.query(Projectile, Transform);
    this.t.fill(FAR); this.t[NOW] = 0; this.t[LEFT] = 0; this.at.fill(FAR); this.out.fill(0); this.n = this.count = this.fell = 0; this.room = -1;
  }

  /** How much of `dt` real seconds the game gets. */
  clock(dt: number): number {
    const t = this.t, slow = Math.min(dt, t[LEFT]!);
    if (slow <= 0) return dt;
    t[LEFT] = t[LEFT]! - slow;
    return dt - slow * (1 - BREATH.pace);
  }
  /** 0..1: how far the light has come up. */
  get lift(): number {
    const s = this.t[NOW]! - this.t[SHONE]!;
    if (s >= LIFT.seconds) return 0;
    const k = s < LIFT.comes ? s / LIFT.comes : 1 - (s - LIFT.comes) / (LIFT.seconds - LIFT.comes);
    return k * k * (3 - 2 * k);
  }

  /** Once a frame, after the simulation and before everybody who shows it. `still`: whoever asked for less movement gets no breath and no light. */
  frame(g: Game, dt: number, still: boolean) {
    if (g.world !== this.world) this.init(g);
    const t = this.t, ev = g.events, r = this.news!;
    t[NOW] = t[NOW]! + dt; this.fell = 0; this.room = -1;
    const playing = g.level.state === 'playing' && !g.ps.dead && !g.home.inside;
    while (r.next()) if (ev.type[r.i] === Ev.Death && playing) this.finished(g, ev.a[r.i]!, still);
    // The hall is only looked through when somebody has fallen in it.
    if (this.room >= 0 && !still && t[NOW]! - t[LIFTED]! > LIFT.rest && this.empty(g, this.room)) { this.out[this.room] = 0; t[LIFTED] = t[SHONE] = t[NOW]!; }
    if (t[LEFT]! > 0 && (!playing || this.danger(g))) t[LEFT] = 0;
    if (this.count > 0 && (t[NOW]! - t[LAST]! > MANY.quiet || t[NOW]! - t[OPENED]! > MANY.longest)) {
      if (playing && t[NOW]! - t[TOLD]! > MANY.rest) { this.total = this.count; this.told++; t[TOLD] = t[NOW]!; }
      // None of these counts towards the next.
      this.count = 0; this.at.fill(FAR);
    }
  }

  private finished(g: Game, e: number, still: boolean) {
    if (e < 0 || e === g.player || !g.world.isAlive(e) || Fighter.side[e] !== Side.Dead || isBoss(Model.id[e]!)) return;
    const t = this.t, now = t[NOW]!, i = this.n;
    this.at[i] = now; this.rx[i] = Transform.x[e]!; this.ry[i] = Transform.y[e]!; this.rz[i] = Transform.z[e]!; this.n = (i + 1) % RING;
    if (g.world.has(e, Elite) && !still) t[SHONE] = now;
    const room = this.roomOf(g, e); if (room >= 0) { this.room = room; this.out[room] = this.out[room]! + 1; }
    if (this.count > 0) { this.count++; t[LAST] = now; this.rise(i); return; }
    let n = 0; for (let k = 0; k < RING; k++) if (now - this.at[k]! <= MANY.within) n++;
    if (n < MANY.from) return;
    this.count = n; t[OPENED] = t[LAST] = now;
    for (let k = 0; k < RING; k++) if (now - this.at[k]! <= MANY.within) this.rise(k);
    if (!still && now - t[BREATHED]! >= BREATH.every && !this.danger(g)) { t[BREATHED] = now; t[LEFT] = BREATH.seconds; }
  }
  private rise(i: number) { if (this.fell >= RING) return; const k = this.fell++; this.x[k] = this.rx[i]!; this.y[k] = this.ry[i]!; this.z[k] = this.rz[i]!; }

  /** Which hall one of them belongs to, wherever it stands now, or -1. */
  private roomOf(g: Game, e: number): number {
    const from = Mind.from[e]!, k = from >= 0 ? g.dungeon.packs?.[from] : undefined;
    return k && k.room < 256 && roleOf(g.dungeon.rooms[k.room]!.place) === 'hall' ? k.room : -1;
  }
  private empty(g: Game, room: number): boolean {
    if (this.out[room]! < LIFT.least) return false;
    const q = this.foes;
    for (let i = 0; i < q.count; i++) { const e = q.ids[i]!; if (Fighter.side[e] === Side.Dead && Health.hp[e]! > 0 && !g.world.has(e, Corpse) && this.roomOf(g, e) === room) return false; }
    return true;
  }
  /** Whether a blow lands on her within the next second, or something thrown reaches her. */
  private danger(g: Game): boolean {
    const p = g.player; if (p < 0) return true;
    if (blowNear(g, BREATH.clear, BREATH.margin)) return true;
    const q = this.shots, px = Transform.x[p]!, pz = Transform.z[p]!;
    for (let i = 0; i < q.count; i++) {
      const e = q.ids[i]!; if (Projectile.side[e] !== Side.Dead) continue;
      const ox = px - Transform.x[e]!, oz = pz - Transform.z[e]!, vx = Projectile.vx[e]!, vz = Projectile.vz[e]!, v2 = vx * vx + vz * vz;
      const s = v2 > 0 ? Math.min(BREATH.clear, Math.max(0, (ox * vx + oz * vz) / v2)) : 0, dx = ox - vx * s, dz = oz - vz * s, reach = Projectile.radius[e]! + BREATH.margin;
      if (dx * dx + dz * dz < reach * reach) return true;
    }
    return false;
  }
}

/** The one the page keeps: main.ts moves it on, everybody who shows something reads it. */
export const moments = new Moments();
