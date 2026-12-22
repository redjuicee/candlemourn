/** An empty room, a plain mover and simple enemies, to try the Mourner's side of a fight without the real ones. */
import type { Query } from '../../src/core/ecs.ts';
import { Ev } from '../../src/core/events.ts';
import { clipLength } from '../../src/game/anim.ts';
import { Corpse, Fighter, Health, Model, Motion, Status, Transform } from '../../src/game/components.ts';
import { damage, spawnFighter } from '../../src/game/damage.ts';
import { ENEMIES, hpAt } from '../../src/game/data/enemies.ts';
import { STEP, type Game, type System } from '../../src/game/game.ts';
import { Clip, ModelId, Side, SkillId, TelegraphShape } from '../../src/game/ids.ts';
import { playerSystem, spawnPlayer } from '../../src/game/player/player.ts';
import { fighters } from '../../src/game/spatial.ts';
import { combatSystem } from '../../src/game/systems/combat.ts';
import { kindnessSystem } from '../../src/game/systems/kindness.ts';
import { lootSystem } from '../../src/game/systems/loot.ts';
import { statusSystem } from '../../src/game/systems/status.ts';
import { flatSim } from '../harness.ts';

const M = clipLength[ModelId.Mourner]!;
M[Clip.reap1] = M[Clip.reap2] = M[Clip.lance] = 0.45; M[Clip.reap3] = 0.65; M[Clip.censer] = 0.6; M[Clip.snuff] = 0.8;
M[Clip.vigil] = M[Clip.drink] = 0.6; M[Clip.dawnfall] = 1.2; M[Clip.dash] = 0.25;

/** Speeds, knockback that fades, bodies that push, walls. Stands in for systems/movement.ts. */
export const mover: System & { q: Query | null } = {
  name: 'mover', q: null,
  init(g) { this.q = g.world.query(Transform, Motion); },
  step(g, dt) {
    const q = this.q!, fade = Math.exp(-9 * dt);
    for (let i = 0; i < q.count; i++) {
      const e = q.ids[i]!;
      const own = !g.world.has(e, Status) ? 1 : Status.stunUntil[e]! > g.time ? 0 : Status.slowUntil[e]! > g.time && Status.slow[e]! > 0 ? Status.slow[e]! : 1;
      const x = Transform.x[e]! + (Motion.vx[e]! * own + Motion.kx[e]!) * dt, z = Transform.z[e]! + (Motion.vz[e]! * own + Motion.kz[e]!) * dt, r = Motion.radius[e]!;
      Motion.kx[e] = Motion.kx[e]! * fade; Motion.kz[e] = Motion.kz[e]! * fade;
      if (g.nav.free(x, Transform.z[e]!, r)) Transform.x[e] = x;
      if (g.nav.free(Transform.x[e]!, z, r)) Transform.z[e] = z;
    }
    for (let i = 0; i < q.count; i++) {
      const a = q.ids[i]!;
      if (Motion.ghost[a]) continue;
      const n = fighters.near(Transform.x[a]!, Transform.z[a]!, 2.2);
      for (let k = 0; k < n; k++) {
        const b = fighters.found[k]!;
        if (b <= a || Motion.ghost[b]) continue;
        const dx = Transform.x[b]! - Transform.x[a]!, dz = Transform.z[b]! - Transform.z[a]!, d = Math.sqrt(dx * dx + dz * dz) || 1e-3, o = Motion.radius[a]! + Motion.radius[b]! - d;
        if (o <= 0) continue;
        const ma = Motion.mass[a]!, mb = Motion.mass[b]!, u = (o * 0.5) / d, ka = mb / (ma + mb), kb = ma / (ma + mb);
        Transform.x[a] = Transform.x[a]! - dx * u * ka; Transform.z[a] = Transform.z[a]! - dz * u * ka;
        Transform.x[b] = Transform.x[b]! + dx * u * kb; Transform.z[b] = Transform.z[b]! + dz * u * kb;
      }
    }
    // Nobody is pushed into a wall.
    for (let i = 0; i < q.count; i++) {
      const e = q.ids[i]!, r = Motion.radius[e]! + 1.001;
      Transform.x[e] = Math.min(g.dungeon.w - r, Math.max(r, Transform.x[e]!)); Transform.z[e] = Math.min(g.dungeon.h - r, Math.max(r, Transform.z[e]!));
    }
  },
};

/** Removes bodies after their moment. */
export const undertaker: System & { q: Query | null } = {
  name: 'undertaker', q: null,
  init(g) { this.q = g.world.query(Corpse); },
  step(g, dt) { const q = this.q!; for (let i = q.count - 1; i >= 0; i--) { const e = q.ids[i]!; Corpse.t[e] = Corpse.t[e]! + dt; if (Corpse.t[e]! > Corpse.hold[e]!) g.world.kill(e); } },
};

/** Numbers of the two Tallowed as in data/enemies.ts: walk up, wait for one of four places, swing or lunge with a warning. */
const KIND = [
  { hp: ENEMIES[ModelId.TallowedA]!.hp, radius: 0.38, mass: 1, poise: 14, run: 2.35, near: { damage: 7, windup: 0.5, recover: 0.45, reach: 1.9, half: 0.8, push: 2, rest: 1.3 }, far: { damage: 10, windup: 0.62, recover: 0.7, reach: 4, half: 0.55, push: 4, rest: 3.5 } },
  { hp: ENEMIES[ModelId.TallowedB]!.hp, radius: 0.46, mass: 1.7, poise: 26, run: 1.95, near: { damage: 10, windup: 0.6, recover: 0.6, reach: 2.05, half: 0.9, push: 4, rest: 1.6 }, far: { damage: 14, windup: 0.75, recover: 0.95, reach: 3.6, half: 0.65, push: 6, rest: 6 } },
] as const;
type Blow = (typeof KIND)[number]['near'] | (typeof KIND)[number]['far'];
const blow: (Blow | null)[] = new Array<null>(1024).fill(null);
const phase = new Float32Array(1024), nextNear = new Float32Array(1024), nextFar = new Float32Array(1024), dirX = new Float32Array(1024), dirZ = new Float32Array(1024);

export function spawnTallowed(g: Game, x: number, z: number, level = 1, kind = g.rng.chance(0.35) ? 1 : 0): number {
  const k = KIND[kind]!, e = spawnFighter(g, kind ? ModelId.TallowedB : ModelId.TallowedA, Side.Dead, x, z, 0, hpAt(kind ? ModelId.TallowedB : ModelId.TallowedA, level), k.radius, k.mass);
  Fighter.level[e] = level; Fighter.power[e] = 1 + 0.1 * (level - 1);
  Fighter.poise[e] = Fighter.poiseLeft[e] = k.poise * (1 + 0.12 * (level - 1));
  blow[e] = null; nextNear[e] = g.time + g.rng.range(0, 1); nextFar[e] = g.time + g.rng.range(0, 4);
  return e;
}

export const dummies: System & { q: Query | null; tokens: number } = {
  name: 'dummies', q: null, tokens: 4,
  init(g) { this.q = g.world.query(Fighter, Health, Motion, Model); },
  step(g, dt) {
    const q = this.q!, p = g.player, px = Transform.x[p]!, pz = Transform.z[p]!;
    let busy = 0;
    for (let i = 0; i < q.count; i++) if (blow[q.ids[i]!] && !g.world.has(q.ids[i]!, Corpse)) busy++;
    for (let i = 0; i < q.count; i++) {
      const e = q.ids[i]!;
      if (e === p || Fighter.side[e] !== Side.Dead) continue;
      if (g.world.has(e, Corpse)) { blow[e] = null; continue; }
      const k = KIND[Model.id[e] === ModelId.TallowedB ? 1 : 0]!, dx = px - Transform.x[e]!, dz = pz - Transform.z[e]!, d = Math.sqrt(dx * dx + dz * dz) || 1;
      Motion.vx[e] = 0; Motion.vz[e] = 0;
      if (Status.stunUntil[e]! > g.time) { blow[e] = null; continue; }
      const b = blow[e];
      if (b) {
        const before = phase[e]!;
        phase[e] = before + dt;
        if (before < b.windup && phase[e]! >= b.windup && !g.ps.dead) {
          if (d < b.reach && dirX[e]! * dx + dirZ[e]! * dz >= Math.cos(b.half) * d) damage(g, p, e, b.damage * Fighter.power[e]!, 0, dx / d, dz / d, b.push);
        }
        if (phase[e]! > b.windup + b.recover) blow[e] = null;
        continue;
      }
      if (busy < this.tokens && !g.ps.dead) {
        const near = d < k.near.reach - 0.2 && g.time > nextNear[e]!, far = !near && d < k.far.reach - 0.4 && d > 2 && g.time > nextFar[e]!;
        if (near || far) {
          const a: Blow = near ? k.near : k.far;
          blow[e] = a; phase[e] = 0; busy++;
          dirX[e] = dx / d; dirZ[e] = dz / d;
          if (near) nextNear[e] = g.time + a.windup + a.rest * g.rng.range(1, 2); else nextFar[e] = g.time + a.rest * g.rng.range(1, 2);
          const s = g.events.emit(Ev.Telegraph, e, SkillId.TallowSwipe, TelegraphShape.Cone, Transform.x[e], a.half, Transform.z[e], a.reach);
          g.events.dx[s] = dx / d; g.events.dz[s] = dz / d; g.events.w[s] = a.windup;
          continue;
        }
      }
      const stop = 1.2 + Model.seed[e]! * 0.9;
      if (d > stop) { Motion.vx[e] = (dx / d) * k.run; Motion.vz[e] = (dz / d) * k.run; }
      Transform.rot[e] = Math.atan2(dx, dz);
    }
  },
};

/** Component arrays belong to the module and not to a world, so the last fight has to be cleared away before the next. */
let last: Game | null = null;

/** The Mourner in the middle of the empty room, with everything of hers running. */
export function arena(level = 1, seed = 7, enemies: System[] = [dummies], cls = 0) {
  last?.world.reset();
  const s = flatSim([playerSystem, kindnessSystem, ...enemies, combatSystem, statusSystem, mover, lootSystem, undertaker], seed), { g } = s;
  g.ps.cls = cls;
  s.init();
  last = g;
  g.ps.level = level;
  const p = spawnPlayer(g);
  s.step(STEP);
  return { s, g, p, run: (seconds: number) => { for (let i = 0; i < Math.round(seconds / STEP); i++) s.step(STEP); } };
}

/** A body that only stands there. */
export function post(g: Game, x: number, z: number, hp = 1000, model: number = ModelId.TallowedA, radius = 0.4) {
  const e = spawnFighter(g, model, Side.Dead, x, z, 0, hp, radius, 1e6);
  Fighter.poise[e] = Fighter.poiseLeft[e] = 1e9;
  return e;
}
export function press(g: Game, button: number, x?: number, z?: number, hover = -1) {
  if (x !== undefined) { g.input.aimX = x; g.input.aimZ = z!; }
  g.input.hover = hover >= 0 ? g.world.ref(hover) : 0;
  g.input.pressed |= button; g.input.held |= button;
}
export const release = (g: Game, button: number) => { g.input.held &= ~button; };
export const tap = (g: Game, button: number, x?: number, z?: number, hover = -1) => { press(g, button, x, z, hover); release(g, button); };
