import { MAX_ENTITIES, type Query } from '../../core/ecs.ts';
import { clamp, damp } from '../../core/math.ts';
import { Brain, Motion, Transform, Zone } from '../components.ts';
import type { Game } from '../game.ts';
import { PATCHES } from '../data/skills.ts';
import { ModelId, Side } from '../ids.ts';
import { CONDITIONS_DO, CROWD, HOUND, PERCEPTION, VIEW } from '../data/enemies.ts';
import { unseen } from '../player/unseen.ts';
import { deadFar, deadSight, deadSpeed, onScale, under } from '../foes.ts';
import { ON_SCALE, WEIGHT } from '../data/nights.ts';

/** Private states of a Brain. Sleeping ones come first: anything below `Alert` has not noticed the player. */
export const S = {
  Idle: 0, Wander: 1, Lie: 2, Work: 3,
  Alert: 8, Rise: 9, Hunt: 10, Attack: 11, Recover: 12, Stagger: 13, Stun: 14, Return: 15, Calm: 16,
  Circle: 20, Rush: 21, Baulk: 22, Retreat: 23, Flee: 24, Stuck: 25,
  /** One of the well-remembered at something of its own (systems/elites.ts): stands and looks at her until the time is up. */
  Call: 26,
  /** One of the Drowned, with both arms round her (enemies/weir.ts). */
  Hold: 27,
  /** A Gleaner who has seen something lie there, and one who runs with it (enemies/field.ts). */
  Fetch: 28, MakeOff: 29,
  /** The Ferryman's Dog, beside what he has fetched (enemies/school.ts). */
  Sit: 30,
  /** The bell rope has been pulled: on the floor until Mind.sitTill (systems/ropes.ts). */
  Seated: 31,
  /** One of the wounded, on the way to somebody who has not heard yet (enemies/errand.ts). */
  Errand: 32,
  /** Something to do that is not her, given by a small job (enemies/chore.ts). */
  Chore: 33,
} as const;

/** What only the enemies need to know about an enemy, beside Brain. Same layout as a component. */
const f = () => new Float32Array(MAX_ENTITIES);
export const Mind = {
  /** Smoothed wanted velocity. */
  vx: f(), vz: f(),
  /** Until when a blow that was too light to stagger it still stops it in its tracks. */
  flinch: f(),
  /** Pose it sleeps in, and which way it faced. */
  pose: new Uint8Array(MAX_ENTITIES), homeRot: f(), stroll: f(),
  /** When to wake (0 is never), when it last knew where the player was, last damage it reacted to. */
  wakeAt: f(), sensed: f(), hurt: f(),
  sees: new Uint8Array(MAX_ENTITIES), direct: new Uint8Array(MAX_ENTITIES),
  /** Distance to the player this step, set before anything else is asked. */
  dist: f(),
  /** How fast it would like to go this step. */
  speed: f(),
  /** Walking distance to the player from the flow field, or -1. */
  walk: f(),
  /** Its place round the player: ring and angle, or ring -1. */
  ring: new Int8Array(MAX_ENTITIES), angle: f(), side: new Int8Array(MAX_ENTITIES), standing: new Uint8Array(MAX_ENTITIES),
  yieldUntil: f(),
  /** Attack timing: when it lands and when it is over; what it is. */
  hitAt: f(), endAt: f(), skill: new Uint8Array(MAX_ENTITIES), landed: new Uint8Array(MAX_ENTITIES),
  /** When a blow of its own last touched her, herself and not somebody of her company. */
  touched: f(),
  /** General timers whose meaning belongs to one kind. */
  t0: f(), t1: f(), heading: f(), turnAt: f(), count: new Uint8Array(MAX_ENTITIES),
  /** Until when it sits because of the bell rope; 0 is not at all. */
  sitTill: f(),
  /** Somebody barks at it (systems/farthing.ts): until when it looks at him, unless something hits it, and where he stands. */
  heeds: f(), heedX: f(), heedZ: f(),
  /** Whom one of the wounded is running for (handle), and 1 when it has been already: nobody goes twice. */
  friend: new Int32Array(MAX_ENTITIES), ran: new Uint8Array(MAX_ENTITIES),
  /** 1: never loses sight of her, wherever she goes (systems/caller.ts). */
  follows: new Uint8Array(MAX_ENTITIES),
  /** One of the Slates with an inkwell. */
  ink: new Uint8Array(MAX_ENTITIES),
  /** Way home. */
  way: new Float32Array(MAX_ENTITIES * 24), wayCount: new Uint8Array(MAX_ENTITIES), wayAt: new Uint8Array(MAX_ENTITIES), pathSlot: new Int8Array(MAX_ENTITIES),
  gait: f(),
  /** How much faster than its kind this one is, how much sooner it is rested, and how it glows by itself: 1, 1 and 0 but for the well-remembered. */
  quick: f(), rest: f(), ember: f(),
  /** 1: it was finished once already tonight, or was only called over. Nobody is paid for it, and it stays down. */
  again: new Uint8Array(MAX_ENTITIES),
  /** The pack it came with, or -1. Still true of a body, which has no Brain any more. */
  from: new Int16Array(MAX_ENTITIES).fill(-1),
  /** The one of her company it is after (handle, 0: she herself), until when it keeps to that one, and who of them hit it last. See allies.ts. */
  ally: new Int32Array(MAX_ENTITIES), allyUntil: f(), hitBy: new Int32Array(MAX_ENTITIES),
};

export function clearMind(e: number) {
  const m = Mind;
  m.vx[e] = m.vz[e] = m.flinch[e] = m.wakeAt[e] = m.hurt[e] = m.t0[e] = m.t1[e] = m.heading[e] = m.turnAt[e] = m.gait[e] = m.yieldUntil[e] = m.hitAt[e] = m.endAt[e] = m.angle[e] = m.homeRot[e] = 0; m.touched[e] = -100;
  m.sees[e] = m.direct[e] = m.standing[e] = m.skill[e] = m.landed[e] = m.count[e] = m.wayCount[e] = m.wayAt[e] = m.pose[e] = 0;
  m.ally[e] = m.allyUntil[e] = m.hitBy[e] = m.ember[e] = m.again[e] = m.sitTill[e] = m.heeds[e] = m.ink[e] = m.friend[e] = m.ran[e] = m.follows[e] = 0; m.quick[e] = m.rest[e] = 1;
  m.sensed[e] = -100; m.hurt[e] = -50; m.walk[e] = -1; m.ring[e] = -1; m.side[e] = 1; m.pathSlot[e] = -1;
}

/** Everything about this step that every enemy asks for, worked out once. */
export const ctx = {
  time: 0, dt: 1 / 60,
  /** Where the player is and how she moves; while one of the dead that is after somebody of her company thinks, that one's. Her own are in `her`. */
  px: 0, pz: 0, pr: 0.4, pvx: 0, pvz: 0, fx: 0, fz: 1, target: -1,
  /** Reach of her light, and how far from her the hounds go round. */
  lantern: 9, orbit: 9, playerDead: false,
  tokens: 0, maxTokens: CROWD.tokens as number, nextStart: 0,
  /** Nobody has raised a hand for a while, though enough of them stand round her. */
  lull: false, nextLob: 0, rushers: 0,
  /** The planted candle that draws the weak, if one burns. */
  lure: false, lureX: 0, lureZ: 0,
  houndsAfraid: false, slowWax: false,
  /** She has gone from sight: `px`, `pz` are where she was, and nobody raises a hand (player/unseen.ts). */
  lost: false,
  /** What the notice makes of them (game/foes.ts): how fast, how well they see, how far they keep her in mind, how many dogs run in at once. */
  speed: 1, sight: 1, far: PERCEPTION.tooFar as number, dogs: HOUND.rushers as number,
  /** What is on the scale (WEIGHT in data/nights.ts): they come in company, and the wounded run for more of it. */
  company: false, errands: false,
  itemsSeen: -1,
  lastX: 0, lastZ: 0, started: false,
};

/** Hers, whoever is meant at the moment. */
export const her = { e: -1, x: 0, z: 0, r: 0.4, vx: 0, vz: 0, fx: 0, fz: 1 };

export function resetCtx() {
  ctx.nextStart = ctx.nextLob = ctx.pvx = ctx.pvz = ctx.tokens = ctx.rushers = 0;
  ctx.itemsSeen = -1; ctx.started = false; ctx.lure = false; ctx.time = 0;
}

export function readWorld(g: Game, dt: number, zones: Query, brains: Query) {
  const p = g.player, c = ctx;
  c.time = g.time; c.dt = dt;
  // In the Late House she is as gone as if she had died: they give up and go back to what they were doing.
  c.playerDead = g.ps.dead || p < 0 || g.home.inside;
  if (p >= 0) {
    const x = Transform.x[p]!, z = Transform.z[p]!;
    if (!c.started) { c.lastX = x; c.lastZ = z; c.started = true; }
    // A jump (respawn, dash) is not a walking speed to aim ahead of.
    const vx = (x - c.lastX) / dt, vz = (z - c.lastZ) / dt, sane = vx * vx + vz * vz < 64;
    c.pvx = damp(c.pvx, sane ? vx : 0, 9, dt); c.pvz = damp(c.pvz, sane ? vz : 0, 9, dt);
    c.lastX = c.px = x; c.lastZ = c.pz = z; c.pr = Motion.radius[p]!;
    c.fx = Math.sin(Transform.rot[p]!); c.fz = Math.cos(Transform.rot[p]!); c.target = p;
    c.lost = unseen.until > g.time;
    if (c.lost) { c.px = unseen.x; c.pz = unseen.z; c.pvx = c.pvz = 0; }
    her.e = p; her.x = x; her.z = z; her.r = c.pr; her.vx = c.pvx; her.vz = c.pvz; her.fx = c.fx; her.fz = c.fz;
  }
  c.lantern = g.ps.lanternRadius; c.orbit = clamp(c.lantern + HOUND.outside, HOUND.min, HOUND.max);
  c.speed = deadSpeed(g); c.sight = deadSight(g); c.far = deadFar(g, PERCEPTION.tooFar); c.dogs = under(g, 'dogs') ? CONDITIONS_DO.dogs.rushers : HOUND.rushers;
  c.company = onScale(g, ON_SCALE.company); c.errands = onScale(g, ON_SCALE.errand) && g.level.bossPhase === 0;
  c.maxTokens = g.level.bossPhase > 0 ? CROWD.tokensWithOsmer : CROWD.tokens + (c.company ? WEIGHT.company.tokens : 0);
  if (c.itemsSeen !== g.ps.itemsVersion) {
    c.itemsSeen = g.ps.itemsVersion; c.houndsAfraid = c.slowWax = false;
    for (let i = 0; i < g.ps.equipped.length; i++) {
      const it = g.ps.equipped[i];
      if (it && it.effect === 'houndsAfraid') c.houndsAfraid = true;
      if (it && it.effect === 'slowWax') c.slowWax = true;
    }
  }
  c.tokens = 0; c.rushers = 0;
  let close = 0;
  for (let i = 0; i < brains.count; i++) {
    const e = brains.ids[i]!;
    if (Brain.token[e]) c.tokens++;
    if (Brain.state[e] === S.Hunt && Mind.dist[e]! < CROWD.closeBy) close++;
    if (Brain.state[e] === S.Rush || Brain.state[e] === S.Baulk) c.rushers++;
  }
  // `nextStart` is `gap` after the last one began.
  c.lull = close >= CROWD.many && c.tokens === 0 && g.time > c.nextStart - CROWD.gap + CROWD.lull;
  c.lure = false;
  for (let i = 0; i < zones.count; i++) {
    const z = zones.ids[i]!;
    if (PATCHES[Zone.skill[z]!]!.lures && Zone.side[z] === Side.Mourner) { c.lure = true; c.lureX = Transform.x[z]!; c.lureZ = Transform.z[z]!; }
  }
}

/** The small ones that come in crowds: the Tallowed, at the Weir the Drowned, in the Long Field the Gleaners. They stand in rings round her, follow a planted candle and get up off the floor. */
export const isTallowed = (kind: number) => kind === ModelId.TallowedA || kind === ModelId.TallowedB || kind === ModelId.Drowned || kind === ModelId.Gleaner;

/** All the small ones, the Slates of the Ferry School and the Neighbours of the Round too: they come in numbers and get up off the floor, but a Slate keeps no place in a ring and follows no candle. */
export const isSmall = (kind: number) => isTallowed(kind) || kind === ModelId.Slate || kind === ModelId.Neighbour;

/**
 * Whether the player can see it: what a 16:9 screen shows of the floor round her at the usual distance (engine/camera.ts: 52 degrees
 * down, from +x +z), less a metre. Much less of it lies towards the camera than away from it. Nothing begins an attack from outside.
 */
export function inView(e: number): boolean {
  const dx = Transform.x[e]! - her.x, dz = Transform.z[e]! - her.z, across = (dx - dz) * Math.SQRT1_2, towards = (dx + dz) * Math.SQRT1_2;
  return towards < VIEW.near && towards > -VIEW.far && Math.abs(across) < VIEW.side;
}

/** Asks for the right to strike now. Everybody else has to jostle and wait. */
export function takeToken(e: number) {
  if (ctx.tokens >= ctx.maxTokens || ctx.time < ctx.nextStart || ctx.playerDead || (ctx.lost && ctx.target === her.e)) return false;
  ctx.tokens++; ctx.nextStart = ctx.time + CROWD.gap;
  Brain.token[e] = 1;
  return true;
}
export function dropToken(e: number) { if (Brain.token[e]) { Brain.token[e] = 0; ctx.tokens--; } }

export function enter(e: number, state: number, timer = 0) { Brain.state[e] = state; Brain.timer[e] = timer; }
