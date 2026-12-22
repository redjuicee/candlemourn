/**
 * What lasts after a blow: fire, slowness, stun, poise.
 * Runs after everyone has said where they want to go and before movement, so this is the one place where
 * slow and stun act on speed. Other systems need not apply them, but must not start or continue an attack
 * while `Status.stunUntil > g.time`.
 */
import { MAX_ENTITIES, type Query } from '../../core/ecs.ts';
import { HitFlag } from '../../core/events.ts';
import { playFor } from '../anim.ts';
import { Brain, Corpse, Fighter, Health, Model, Motion, Status } from '../components.ts';
import { damage, stun } from '../damage.ts';
import { BURN_EVERY, POISE, isBoss } from '../data/skills.ts';
import type { System } from '../game.ts';
import { Clip } from '../ids.ts';

let all: Query;
const nextBurn = new Float32Array(MAX_ENTITIES);
const firmUntil = new Float32Array(MAX_ENTITIES);

export const statusSystem: System = {
  name: 'status',
  init(g) { all = g.world.query(Status, Health, Fighter, Motion); nextBurn.fill(0); firmUntil.fill(0); },
  step(g, dt) {
    const now = g.time;
    for (let i = all.count - 1; i >= 0; i--) {
      const e = all.ids[i]!;
      if (g.world.has(e, Corpse) || !g.world.isAlive(e)) continue;

      if (Status.burnUntil[e]! > now) {
        // An id can be reused, so a tick time from far ahead belongs to someone else.
        if (nextBurn[e]! > now + BURN_EVERY) nextBurn[e] = now + BURN_EVERY;
        if (now >= nextBurn[e]!) {
          nextBurn[e] = now + BURN_EVERY;
          damage(g, e, g.world.deref(Status.burnBy[e]!), Status.burn[e]! * BURN_EVERY, HitFlag.Burn, 0, 0, 0);
          if (g.world.has(e, Corpse)) continue;
        }
      } else nextBurn[e] = now + BURN_EVERY * 0.5;

      // Those with a Brain stagger in their own way, in game/enemies.
      if (e !== g.player && !g.world.has(e, Brain)) {
        const full = Fighter.poise[e]!;
        if (Fighter.poiseLeft[e]! <= 0) {
          Fighter.poiseLeft[e] = full;
          if (firmUntil[e]! <= now || firmUntil[e]! > now + 5) {
            firmUntil[e] = now + POISE.stagger + POISE.again;
            stun(g, e, POISE.stagger);
            if (!isBoss(Model.id[e]!)) playFor(e, Model.id[e]!, Clip.hit, POISE.stagger, 0.04);
          }
        } else if (Fighter.poiseLeft[e]! < full) Fighter.poiseLeft[e] = Math.min(full, Fighter.poiseLeft[e]! + full * POISE.recover * dt);
      }

      if (Status.stunUntil[e]! > now) { Motion.vx[e] = 0; Motion.vz[e] = 0; }
      else if (Status.slowUntil[e]! > now && Status.slow[e]! > 0) { Motion.vx[e] = Motion.vx[e]! * Status.slow[e]!; Motion.vz[e] = Motion.vz[e]! * Status.slow[e]!; }
    }
  },
};
