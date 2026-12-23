import { angleDelta } from '../../core/math.ts';
import { play } from '../anim.ts';
import { Anim, Brain, Corpse, Fighter, Model, Motion, Transform } from '../components.ts';
import { CROWD, ENEMIES, LURE } from '../data/enemies.ts';
import type { Game } from '../game.ts';
import { Clip, Side, SkillId, TelegraphShape } from '../ids.ts';
import { fighters } from '../spatial.ts';
import { attackPhase, beginAttack, rested } from './attack.ts';
import { placeRadius } from './crowd.ts';
import { swing, swinging, swung, yoke } from './habits.ts';
import { ctx, enter, Mind, S, takeToken } from './mind.ts';
import { dash, face, facePlayer, faceTravel, gait, halt, heading, lurch, move, steer, towards, wish } from './move.ts';
import { strike } from './strikes.ts';

/** Tallowed. cd0: next swipe, cd1: next lunge, cd2: next threat. */
export function tallowed(g: Game, e: number) {
  const d = Mind.dist[e]!;
  const s = ENEMIES[Brain.kind[e]!]!;
  if (Brain.state[e] === S.Attack) return attacking(g, e);

  const x = Transform.x[e]!, z = Transform.z[e]!, seed = Model.seed[e]!;
  lurch(e);
  Mind.speed[e] = s.run * (0.84 + seed * 0.32) * Mind.gait[e]!;
  if (lured(g, e)) return;

  // How far the body reaches past the player's skin decides, not the exact place it was given.
  if (Mind.direct[e] && !ctx.playerDead) {
    const facingIt = Math.abs(angleDelta(Transform.rot[e]!, Math.atan2(ctx.px - x, ctx.pz - z)));
    if (d < s.attack.reach - 0.3 && (ctx.lull || ctx.time > Brain.cd0[e]!) && facingIt < 0.35 && takeToken(e)) return swipe(g, e);
    if (facingIt < 0.6 && yoke(g, e)) return;
    if (d > 2.3 && d < s.attack2.reach - 0.25 && ctx.time > Brain.cd1[e]! && facingIt < 0.25 && roomToFall(g, e, x, z) && takeToken(e)) return lunge(g, e);
  }
  press(g, e);
}

/** A planted candle draws the weak, unless she is right there. True while it does. Mind.speed says how fast. */
export function lured(g: Game, e: number): boolean {
  const x = Transform.x[e]!, z = Transform.z[e]!, seed = Model.seed[e]!, speed = Mind.speed[e]!;
  if (ctx.lure && Mind.dist[e]! > LURE.holdAttack) {
    const lx = ctx.lureX - x, lz = ctx.lureZ - z, ld = Math.sqrt(lx * lx + lz * lz);
    if (ld < LURE.radius) {
      if (ld > LURE.stand + seed * 1.6 && ld > 0.01) { move(g, e, lx / ld, lz / ld, speed, 9); faceTravel(e); }
      else { move(g, e, 0, 0, 0, 9); face(e, ctx.lureX, ctx.lureZ, 0.6); }
      gait(e);
      return true;
    }
  }
  return false;
}

/** One of a crowd: comes in, and keeps to the place round her that crowd.ts gave it. Mind.speed says how fast. */
export function press(g: Game, e: number) {
  const s = ENEMIES[Brain.kind[e]!]!, speed = Mind.speed[e]!;
  if (Mind.ring[e]! < 0) {
    // Still on the way in: straight at where you are heading, or round the corner.
    towards(g, e, 0.4);
    wish[0] = heading.x; wish[1] = heading.z; wish[2] = heading.left > (Mind.ally[e] !== 0 ? ctx.pr + 0.85 : 1) ? speed : 0; wish[3] = 8; wish[4] = CROWD.air;
    steer(g, e);
    // Beside one of her company there are no places: it stands where it can reach, and turns after that one.
    if (Mind.ally[e] !== 0 && heading.left < s.attack.reach + 0.5) facePlayer(e); else faceTravel(e);
    gait(e);
    return;
  }
  inRing(g, e);
}

/** With a place round the player: walks to it, stands in it, threatens from it. */
function inRing(g: Game, e: number) {
  const x = Transform.x[e]!, z = Transform.z[e]!, d = Mind.dist[e]!, seed = Model.seed[e]!, waiting = Mind.ring[e]! > 0;
  // Nobody stands like a post: the ones who wait drift along their ring and lean in and out.
  const sway = Math.sin(ctx.time * (0.55 + seed * 0.5) + seed * 40);
  const angle = Mind.angle[e]! + (waiting ? sway * 0.16 : sway * 0.05), radius = placeRadius(e) + (waiting ? Math.sin(ctx.time * (0.8 + seed) + seed * 91) * 0.22 : 0);
  const own = Math.atan2(x - ctx.px, z - ctx.pz), off = angleDelta(own, angle), tx = ctx.px + Math.sin(angle) * radius, tz = ctx.pz + Math.cos(angle) * radius;
  const dx = tx - x, dz = tz - z, togo = Math.sqrt(dx * dx + dz * dz);

  if (Mind.standing[e]) {
    // One of the well-remembered, in front, also steps up when she has been moved just out of its reach, or the two would look at each other for ever.
    if (togo > (waiting ? 0.7 : 0.5) || (!waiting && togo > 0.2 && Mind.ember[e]! > 0 && d > ENEMIES[Brain.kind[e]!]!.attack.reach - 0.32)) Mind.standing[e] = 0;
  } else if (togo < 0.16) Mind.standing[e] = 1;

  if (Mind.standing[e]) {
    move(g, e, 0, 0, 0, 10);
    facePlayer(e);
    if (Anim.clip[e] === Clip.alert && !Anim.done[e]) return;
    if (ctx.time > Brain.cd2[e]!) {
      // Threatens: rears up at you without the right to strike.
      Brain.cd2[e] = ctx.time + g.rng.range(2.5, 6.5);
      play(e, Clip.alert, 0.8 + seed * 0.4, 0.16, false, true);
      return;
    }
    gait(e);
    return;
  }

  let mx = dx, mz = dz, hurry = 1;
  if (Math.abs(off) > 0.55) {
    if (Math.abs(off) < 2.5) Mind.side[e] = off > 0 ? 1 : -1;
    const side = Mind.side[e]!;
    // The place is round the other side. They know the way is long, and shuffle faster.
    hurry = 1.3;
    if (d < radius + 3.2) {
      // Walks an arc about the player, a little outside the ring it is for.
      const want = Math.max(radius + 0.55, Math.min(d, radius + 1.8)), rx = (x - ctx.px) / Math.max(d, 0.01), rz = (z - ctx.pz) / Math.max(d, 0.01);
      const inOut = Math.max(-0.8, Math.min(0.8, (want - d) * 1.2));
      mx = rz * side + rx * inOut; mz = -rx * side + rz * inOut;
    } else {
      // Still far off: heads for the flank from the start, so that the crowd opens like a hand.
      const flank = own + side * Math.min(Math.abs(off), 1.3), r = radius + 1.6;
      mx = ctx.px + Math.sin(flank) * r - x; mz = ctx.pz + Math.cos(flank) * r - z;
    }
  }
  const l = Math.sqrt(mx * mx + mz * mz);
  wish[0] = l > 1e-4 ? mx / l : 0; wish[1] = l > 1e-4 ? mz / l : 0; wish[2] = Math.min(Mind.speed[e]! * hurry, 0.35 + togo * 2.6); wish[3] = 9; wish[4] = waiting ? CROWD.air : 0.12;
  steer(g, e);
  if (togo > 1.1) faceTravel(e); else facePlayer(e);
  gait(e);
}

/** Nobody of their own in the way: they do not throw themselves into each other's backs. */
function roomToFall(g: Game, e: number, x: number, z: number) {
  const n = fighters.near((x + ctx.px) * 0.5, (z + ctx.pz) * 0.5, 0.75);
  for (let i = 0; i < n; i++) { const o = fighters.found[i]!; if (o !== e && Fighter.side[o] === Side.Dead && !g.world.has(o, Corpse)) return false; }
  return true;
}

function swipe(g: Game, e: number) {
  const a = ENEMIES[Brain.kind[e]!]!.attack;
  beginAttack(e, Clip.attack, a, SkillId.TallowSwipe); swung(e);
  strike(g, e, SkillId.TallowSwipe, TelegraphShape.Cone, Transform.x[e]!, Transform.z[e]!, Brain.aimX[e]!, Brain.aimZ[e]!, a.reach, a.spread, a.windup, a.damage, a.push, true);
  Brain.cd0[e] = rested(g, e, a) + a.windup + a.recover;
}
function lunge(g: Game, e: number) {
  const a = ENEMIES[Brain.kind[e]!]!.attack2;
  beginAttack(e, Clip.attack2, a, SkillId.TallowLunge); swung(e);
  strike(g, e, SkillId.TallowLunge, TelegraphShape.Line, Transform.x[e]!, Transform.z[e]!, Brain.aimX[e]!, Brain.aimZ[e]!, a.reach, a.spread, a.windup, a.damage, a.push, true);
  Brain.cd1[e] = rested(g, e, a);
  Brain.cd0[e] = Math.max(Brain.cd0[e]!, ctx.time + a.windup + a.recover + 0.6);
}

function attacking(g: Game, e: number) {
  const phase = attackPhase(e);
  if (swinging(e) && phase !== 3) { halt(e, 12); if (phase === 0) swing(e); else if (phase === 1) play(e, Clip.hit, 0.3, 0.1, false, true); return; }
  if (phase === 0 && Mind.skill[e] === SkillId.TallowLunge) {
    // Gathers itself, then falls the whole way in the last third.
    const left = Mind.hitAt[e]! - ctx.time, a = ENEMIES[Brain.kind[e]!]!.attack2, run = a.windup * 0.42;
    const dx = ctx.px - Transform.x[e]!, dz = ctx.pz - Transform.z[e]!, ahead = dx * Brain.aimX[e]! + dz * Brain.aimZ[e]!;
    if (left < run && ahead > Motion.radius[e]! + ctx.pr) dash(e, Brain.aimX[e]!, Brain.aimZ[e]!, (a.reach - 1.1) / run);
    else halt(e, 10);
    return;
  }
  halt(e, phase === 0 ? 12 : 8);
  if (phase === 3) {
    swung(e);
    if (g.rng.chance(CROWD.yield)) Mind.yieldUntil[e] = ctx.time + CROWD.yieldFor;
    enter(e, S.Hunt);
    Mind.standing[e] = 0;
  }
}

