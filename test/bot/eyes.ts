/** What a person at the screen can see. The test player acts on this and never on hidden state. */
import type { Query } from '../../src/core/ecs.ts';
import { Ev, type EventReader } from '../../src/core/events.ts';
import { Corpse, Fighter, Health, Loot, Model, Projectile, Transform, Zone } from '../../src/game/components.ts';
import type { Game } from '../../src/game/game.ts';
import { inShape } from '../../src/game/enemies/strikes.ts';
import { Side } from '../../src/game/ids.ts';

/** The camera of src/engine/camera.ts: 52 degrees down, 20 m away (22% more once Osmer fights), 32 degrees tall, 16:9. */
const DOWN = (52 * Math.PI) / 180, TALL = Math.tan((16 * Math.PI) / 180), AWAY = 20;
/** Whether a place this far from the Mourner is in the picture: about 9 m up the screen, 6 m down it and 10 m to either side. */
export function onScreen(dx: number, dz: number, wide = 1) {
  const right = (dx - dz) * Math.SQRT1_2, up = -(dx + dz) * Math.SQRT1_2, depth = AWAY * wide + up * Math.cos(DOWN);
  return depth > 7 && Math.abs(up * Math.sin(DOWN)) < depth * TALL && Math.abs(right) < (depth * TALL * 16) / 9;
}
/** The same for a body on the floor, with the camera looking 0.9 m above it: a little more of the near floor shows. */
export function onView(dx: number, dz: number) {
  const PITCH = (52 * Math.PI) / 180, FAR = 20, HALF = (16 * Math.PI) / 180, UP = 0.9;
  const across = (dx - dz) * Math.SQRT1_2, near = (dx + dz) * Math.SQRT1_2;
  // From the camera: forward and up parts of the way to the spot on the floor.
  const back = Math.cos(PITCH) * FAR - near, down = Math.sin(PITCH) * FAR + UP;
  const depth = back * Math.cos(PITCH) + down * Math.sin(PITCH), rise = back * Math.sin(PITCH) - down * Math.cos(PITCH);
  return Math.abs(rise) < depth * Math.tan(HALF) && Math.abs(across) < depth * Math.tan(HALF) * (16 / 9);
}
export const viewOf = (g: Game) => (g.level.bossPhase > 0 && g.level.state !== 'dead' ? 1.22 : 1);

/** One shape on the floor. `second` is the cone's half angle, the line's half width or the ring's safe inside. */
export interface Threat { on: boolean; shape: number; x: number; z: number; dx: number; dz: number; r: number; second: number; due: number; by: number }
/** Whether a body of this width touches the shape, by the game's own rule: the centre, and a point `margin` away on each side. */
export const inThreat = (t: Threat, x: number, z: number, margin: number) => {
  for (let k = 0; k < 5; k++) if (inShape(t.shape, t.x, t.z, t.dx, t.dz, t.r, t.second, x + SX[k]! * margin, z + SZ[k]! * margin)) return true;
  return false;
};
const SX = [0, 1, -1, 0, 0], SZ = [0, 0, 0, 1, -1];

export class Eyes {
  readonly g: Game;
  readonly fighters: Query;
  readonly loot: Query;
  readonly shots: Query;
  readonly zones: Query;
  /** Enemies in view: ids, nearest first is not guaranteed. */
  readonly seen = new Int32Array(1024);
  count = 0;
  readonly threats: Threat[] = Array.from({ length: 48 }, () => ({ on: false, shape: 0, x: 0, z: 0, dx: 0, dz: 0, r: 0, second: 0, due: 0, by: 0 }));
  private readonly events: EventReader;
  constructor(g: Game) {
    this.g = g;
    this.fighters = g.world.query(Fighter, Health, Transform);
    this.loot = g.world.query(Loot, Transform);
    this.shots = g.world.query(Projectile, Transform);
    this.zones = g.world.query(Zone, Transform);
    this.events = g.events.reader();
  }
  /** Reads new shapes on the floor. Call every step; `noticed` decides whether this person takes it in. */
  read(noticed: () => boolean, saw: (t: Threat) => void) {
    const { g, events } = this, ev = g.events;
    for (const t of this.threats) if (t.on && g.time > t.due + 0.1) t.on = false;
    while (events.next()) {
      const i = events.i;
      if (ev.type[i] === Ev.TelegraphEnd) { const h = g.world.ref(ev.a[i]!); for (const t of this.threats) if (t.by === h) t.on = false; continue; }
      if (ev.type[i] !== Ev.Telegraph || !noticed()) continue;
      const t = this.threats.find((q) => !q.on);
      if (!t) continue;
      t.on = true; t.shape = ev.c[i]!; t.x = ev.x[i]!; t.z = ev.z[i]!; t.dx = ev.dx[i]!; t.dz = ev.dz[i]!; t.r = ev.v[i]!; t.second = ev.y[i]!; t.due = g.time + ev.w[i]!; t.by = g.world.ref(ev.a[i]!);
      saw(t);
    }
  }
  look(x: number, z: number) {
    const { g, fighters: q } = this;
    this.count = 0;
    for (let i = 0; i < q.count; i++) {
      const e = q.ids[i]!;
      if (e === g.player || Fighter.side[e] !== Side.Dead || g.world.has(e, Corpse)) continue;
      if (this.visible(e, x, z)) this.seen[this.count++] = e;
    }
    return this.count;
  }
  /** On the screen, in a straight line, and lit: by the lantern, by its own flame or by a light in the room. */
  visible(e: number, x: number, z: number) {
    const { g } = this, ex = Transform.x[e]!, ez = Transform.z[e]!, dx = ex - x, dz = ez - z;
    if (!onScreen(dx, dz, viewOf(g)) || Model.hidden[e] || !g.nav.sight(x, z, ex, ez)) return false;
    const d = Math.hypot(dx, dz);
    if (d < Math.max(3, g.ps.lanternRadius) || Model.flame[e]! > 0.25) return true;
    for (const l of g.dungeon.lights) if (Math.hypot(l.x - ex, l.z - ez) < l.radius * 0.6) return true;
    return false;
  }
  /** How bad it is to be here: 1 for every shape about to land, less for one that leaves time to walk on. */
  threatened(x: number, z: number, margin: number) {
    let n = 0; const now = this.g.time;
    for (const t of this.threats) if (t.on && t.due > now && inThreat(t, x, z, margin)) n += t.due - now < 0.75 ? 1 : 0.3;
    return n;
  }
  /** Standing in something that hurts. */
  burning(x: number, z: number) {
    const q = this.zones;
    for (let i = 0; i < q.count; i++) {
      const e = q.ids[i]!;
      if (Zone.side[e] === Side.Dead && Math.hypot(Transform.x[e]! - x, Transform.z[e]! - z) < Zone.radius[e]! + 0.3) return true;
    }
    return false;
  }
}
