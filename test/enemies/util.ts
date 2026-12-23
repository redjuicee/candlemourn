import { Ev, type EventReader } from '../../src/core/events.ts';
import { MAX_ENTITIES } from '../../src/core/ecs.ts';
import * as components from '../../src/game/components.ts';
import { Corpse, Fighter, Motion, Projectile, Status, Transform, Zone } from '../../src/game/components.ts';
import { damage, spawnFighter } from '../../src/game/damage.ts';
import type { Game, System } from '../../src/game/game.ts';
import { Clip, ModelId, Side } from '../../src/game/ids.ts';
import { clipLength } from '../../src/game/anim.ts';
import { createEnemySystem, spawnEnemy, type AddZone, type FireProjectile } from '../../src/game/enemies/index.ts';
import { bossSystems } from '../../src/game/enemies/keepers.ts';
import { createCorpseSystem } from '../../src/game/systems/corpses.ts';
import { fighters } from '../../src/game/spatial.ts';
import type { Simulation } from '../../src/game/run.ts';
import { flatSim } from '../harness.ts';

// Clip lengths from docs/ART.md, so that animation times mean something here.
for (const m of [ModelId.TallowedA, ModelId.TallowedB]) { clipLength[m]![Clip.walk] = 1.4; clipLength[m]![Clip.attack] = 0.9; clipLength[m]![Clip.rise] = 1.2; clipLength[m]![Clip.alert] = 0.6; clipLength[m]![Clip.hit] = 0.3; clipLength[m]![Clip.idle] = 2.5; clipLength[m]![Clip.sit] = 1.6; }
clipLength[ModelId.Tollman]![Clip.attack] = 1.5; clipLength[ModelId.Tollman]![Clip.attack2] = 1.3;

/** Stands in for the combat agent's projectiles and zones: enough to see that they are called and that puddles hurt. */
export const fired = { shots: 0, zones: 0 };
export const fireProjectile: FireProjectile = (g, skill, side, owner, x, y, z, vx, vy, vz, radius, life, dmg, pierce) => {
  const e = g.world.spawn();
  if (e < 0) return -1;
  g.world.add(e, Transform); g.world.add(e, Projectile);
  Transform.x[e] = x; Transform.y[e] = y; Transform.z[e] = z;
  Projectile.skill[e] = skill; Projectile.side[e] = side; Projectile.owner[e] = g.world.ref(owner);
  Projectile.vx[e] = vx; Projectile.vy[e] = vy; Projectile.vz[e] = vz; Projectile.radius[e] = radius; Projectile.life[e] = life; Projectile.damage[e] = dmg; Projectile.pierce[e] = pierce;
  fired.shots++;
  return e;
};
export const addZone: AddZone = (g, skill, side, owner, x, z, radius, life, dps, dx, dz, len) => {
  const e = g.world.spawn();
  if (e < 0) return -1;
  g.world.add(e, Transform); g.world.add(e, Zone);
  Transform.x[e] = x; Transform.z[e] = z;
  Zone.skill[e] = skill; Zone.side[e] = side; Zone.owner[e] = g.world.ref(owner); Zone.radius[e] = radius; Zone.life[e] = Zone.max[e] = life; Zone.dps[e] = dps; Zone.dx[e] = dx; Zone.dz[e] = dz; Zone.len[e] = len;
  fired.zones++;
  return e;
};
export const hooks = { fireProjectile, addZone };

const zoneSystem: System = {
  name: 'test zones',
  step(g, dt) {
    const shots = g.world.query(Projectile), zones = g.world.query(Zone);
    for (let i = shots.count - 1; i >= 0; i--) {
      const e = shots.ids[i]!;
      Projectile.vy[e] = Projectile.vy[e]! - 14 * dt;
      Transform.x[e] = Transform.x[e]! + Projectile.vx[e]! * dt; Transform.y[e] = Transform.y[e]! + Projectile.vy[e]! * dt; Transform.z[e] = Transform.z[e]! + Projectile.vz[e]! * dt;
      if ((Projectile.life[e] = Projectile.life[e]! - dt) <= 0) g.world.kill(e);
    }
    for (let i = zones.count - 1; i >= 0; i--) {
      const e = zones.ids[i]!, p = g.player;
      if ((Zone.life[e] = Zone.life[e]! - dt) <= 0) { g.world.kill(e); continue; }
      if (Zone.side[e] === Side.Dead && p >= 0 && Zone.dps[e]! > 0 && (Zone.tick[e] = Zone.tick[e]! - dt) <= 0) {
        Zone.tick[e] = 0.5;
        if ((Transform.x[p]! - Transform.x[e]!) ** 2 + (Transform.z[p]! - Transform.z[e]!) ** 2 < Zone.radius[e]! ** 2) damage(g, p, -1, Zone.dps[e]! * 0.5, 2, 0, 0, 0);
      }
    }
  },
};

/** A stand-in for systems/movement.ts and systems/status.ts: speed, push, slow, stun, bodies, walls. */
export const bodies: System = {
  name: 'test movement',
  step(g, dt) {
    const q = g.world.query(Motion, Transform), k = Math.exp(-7 * dt);
    for (let i = 0; i < q.count; i++) {
      const e = q.ids[i]!;
      let s = 1;
      if (e !== g.player) { if (Status.stunUntil[e]! > g.time) s = 0; else if (Status.slowUntil[e]! > g.time) s = Status.slow[e]!; }
      const x = Transform.x[e]! + (Motion.vx[e]! * s + Motion.kx[e]!) * dt, z = Transform.z[e]! + (Motion.vz[e]! * s + Motion.kz[e]!) * dt;
      Motion.kx[e] = Motion.kx[e]! * k; Motion.kz[e] = Motion.kz[e]! * k;
      const r = Motion.radius[e]!, nx = Math.max(1 + r, Math.min(g.dungeon.w - 1 - r, x)), nz = Math.max(1 + r, Math.min(g.dungeon.h - 1 - r, z));
      Motion.blocked[e] = nx !== x || nz !== z ? 1 : 0;
      Transform.x[e] = nx; Transform.z[e] = nz;
    }
    for (let i = 0; i < q.count; i++) {
      const a = q.ids[i]!;
      if (Motion.ghost[a] || g.world.has(a, Corpse)) continue;
      const n = fighters.near(Transform.x[a]!, Transform.z[a]!, 2);
      for (let j = 0; j < n; j++) {
        const b = fighters.found[j]!;
        if (b <= a || Motion.ghost[b] || g.world.has(b, Corpse)) continue;
        const dx = Transform.x[b]! - Transform.x[a]!, dz = Transform.z[b]! - Transform.z[a]!, d = Math.sqrt(dx * dx + dz * dz), o = Motion.radius[a]! + Motion.radius[b]! - d;
        if (o <= 0 || d < 1e-4) continue;
        const wa = Motion.mass[b]! / (Motion.mass[a]! + Motion.mass[b]!), ux = dx / d, uz = dz / d;
        Transform.x[a] = Transform.x[a]! - ux * o * wa; Transform.z[a] = Transform.z[a]! - uz * o * wa;
        Transform.x[b] = Transform.x[b]! + ux * o * (1 - wa); Transform.z[b] = Transform.z[b]! + uz * o * (1 - wa);
      }
    }
  },
};

export interface Puppet { sim: Simulation; g: Game; p: number; events: EventReader }
/** The flat room with the dead, the test bodies and a Mourner who does what the test tells her. */
export function arena(seed = 7, before: System[] = [], after: System[] = [], mover = bodies): Puppet {
  // Component arrays are shared by every world in the process: start from clean ones, as a restart does.
  for (const c of Object.values(components)) if (typeof c === 'object' && 'clear' in c) for (let e = 0; e < MAX_ENTITIES; e++) c.clear(e);
  const sim = flatSim([...before, createEnemySystem(hooks), ...bossSystems(hooks), zoneSystem, mover, ...after, createCorpseSystem()], seed), g = sim.g;
  const p = g.player = spawnFighter(g, ModelId.Mourner, Side.Mourner, 20, 20, 0, 1e6, 0.4, 1.2);
  Fighter.poise[p] = 1e9;
  sim.init();
  return { sim, g, p, events: g.events.reader() };
}
export function run(a: Puppet, seconds: number, each?: (g: Game) => void) {
  const n = Math.round(seconds * 60);
  for (let i = 0; i < n; i++) { each?.(a.g); a.sim.step(1 / 60); }
}
export const dist = (a: number, b: number) => Math.hypot(Transform.x[a]! - Transform.x[b]!, Transform.z[a]! - Transform.z[b]!);

/** A ragged crowd on one side of the room, as a pack. */
export function horde(g: Game, n: number, x = 20, z = 8, wide = 12, model?: number): number[] {
  const out: number[] = [], across = Math.ceil(Math.sqrt(n * 2));
  for (let i = 0; i < n; i++) out.push(spawnEnemy(g, model ?? (i % 4 === 3 ? ModelId.TallowedB : ModelId.TallowedA), x - wide / 2 + ((i % across) / Math.max(1, across - 1)) * wide + g.rng.range(-0.3, 0.3), z - Math.floor(i / across) * 1.1 + g.rng.range(-0.3, 0.3), 0, 1, 'idle', 1));
  return out;
}
export const names = Object.fromEntries(Object.entries(Ev).map(([k, v]) => [v, k]));
