import type { Query } from '../core/ecs.ts';
import { Ev } from '../core/events.ts';
import { facing, turn } from '../core/math.ts';
import { play } from '../game/anim.ts';
import { Anim, Corpse, Fighter, Health, Model, Motion, Transform } from '../game/components.ts';
import { damage, spawnFighter } from '../game/damage.ts';
import { Button, type System } from '../game/game.ts';
import { Clip, ModelId, Side, SkillId } from '../game/ids.ts';

/** Bare-bones game so the engine can be seen and measured before the real systems are in. Replaced by game/systems.ts. */
const HP = 60;
let everyone: Query | null = null;
export const standinSystem: System = {
  name: 'stand-in',
  init(g) {
    const p = (g.player = spawnFighter(g, ModelId.Mourner, Side.Mourner, g.dungeon.start.x, g.dungeon.start.z, 0, 1e9, 0.4, 3));
    Model.flame[p] = 0;
    for (let i = 0; i < 60; i++) {
      const a = i * 2.399, r = 2.2 + Math.sqrt(i) * 1.05, kind = i % 15 === 7 ? ModelId.Tollman : i % 8 === 3 ? ModelId.Chandler : i % 5 === 1 ? ModelId.Wickhound : i % 2 ? ModelId.TallowedA : ModelId.TallowedB;
      spawnFighter(g, kind, Side.Dead, g.dungeon.start.x + Math.cos(a) * r, g.dungeon.start.z + Math.sin(a) * r, a, HP, kind === ModelId.Tollman ? 0.8 : 0.42, 1);
    }
  },
  step(g, dt) {
    const q = (everyone ??= g.world.query(Fighter, Motion)), p = g.player, i = g.input;
    let dx = i.aimX - Transform.x[p]!, dz = i.aimZ - Transform.z[p]!;
    const d = Math.hypot(dx, dz), go = (i.held & Button.Move) !== 0 && d > 0.3;
    Motion.vx[p] = go ? (dx / d) * 5.6 : 0; Motion.vz[p] = go ? (dz / d) * 5.6 : 0;
    if (g.tick % 28 === 0 && !go) { play(p, g.tick % 56 ? Clip.reap1 : Clip.reap3, 1, 0.08, false, true); for (let n = 0; n < q.count; n++) { const e = q.ids[n]!; const ex = Transform.x[e]! - Transform.x[p]!, ez = Transform.z[e]! - Transform.z[p]!, l = Math.hypot(ex, ez); if (e !== p && l < 3.2 && l > 0.1) damage(g, e, p, 14, 0, ex / l, ez / l, 5); } g.events.emit(Ev.Cast, p, -1, SkillId.Reap, Transform.x[p], 1, Transform.z[p], 3); }
    else if (go) play(p, Clip.run, 1, 0.12, true); else if (Anim.done[p]) play(p, Clip.idle, 1, 0.15, true);
    for (let n = q.count - 1; n >= 0; n--) {
      const e = q.ids[n]!;
      if (e !== p) {
        if (g.world.has(e, Corpse)) {
          Corpse.t[e] = Corpse.t[e]! + dt; Model.flame[e] = Math.max(0, 1 - Corpse.t[e]! * 2); Model.dissolve[e] = Math.max(0, (Corpse.t[e]! - 1.6) / 1.2);
          if (Model.dissolve[e]! >= 1) {
            // Walk in again from the edge, so the crowd stays at sixty.
            const a = g.rng.range(0, 6.28); g.world.remove(e, Corpse); Transform.x[e] = Transform.px[e] = g.dungeon.start.x + Math.cos(a) * 9.5; Transform.z[e] = Transform.pz[e] = g.dungeon.start.z + Math.sin(a) * 9.5; Model.dissolve[e] = 0; Model.flame[e] = 1; Motion.ghost[e] = 0;
            revive(e); play(e, Clip.walk, 1, 0, true, true);
          }
          continue;
        }
        dx = Transform.x[p]! - Transform.x[e]!; dz = Transform.z[p]! - Transform.z[e]!;
        const l = Math.hypot(dx, dz) || 1, near = l < 1.9, sp = Model.id[e] === ModelId.Wickhound ? 3.4 : 1.5;
        Motion.vx[e] = near ? 0 : (dx / l) * sp; Motion.vz[e] = near ? 0 : (dz / l) * sp;
        Transform.rot[e] = turn(Transform.rot[e]!, facing(dx, dz), dt * 6);
        if (near) { if (Anim.done[e] || Anim.clip[e] !== Clip.attack) play(e, Clip.attack, 1, 0.12, false, true); } else play(e, Model.id[e] === ModelId.Wickhound ? Clip.run : Clip.walk, 1, 0.15, true);
      } else if (go || d > 0.4) Transform.rot[e] = turn(Transform.rot[e]!, facing(dx, dz), dt * 14);
      Motion.kx[e] = Motion.kx[e]! * 0.86; Motion.kz[e] = Motion.kz[e]! * 0.86;
      let x = Transform.x[e]! + (Motion.vx[e]! + Motion.kx[e]!) * dt, z = Transform.z[e]! + (Motion.vz[e]! + Motion.kz[e]!) * dt;
      for (let k = 0; k < q.count; k++) { const o = q.ids[k]!; if (o === e || g.world.has(o, Corpse)) continue; const ox = x - Transform.x[o]!, oz = z - Transform.z[o]!, r = Motion.radius[e]! + Motion.radius[o]!, s = ox * ox + oz * oz; if (s < r * r && s > 1e-6 && e !== p) { const m = Math.sqrt(s), push = (r - m) * 0.4; x += (ox / m) * push; z += (oz / m) * push; } }
      if (g.nav.free(x, Transform.z[e]!, 0.35)) Transform.x[e] = x; if (g.nav.free(Transform.x[e]!, z, 0.35)) Transform.z[e] = z;
    }
  },
};
function revive(e: number) { Health.hp[e] = HP; }
