import { quieten } from '../hush.ts';
import type { Query } from '../../core/ecs.ts';
import { Ev } from '../../core/events.ts';
import { angleDelta, clamp, lerp, turn } from '../../core/math.ts';
import { play } from '../anim.ts';
import { Anim, Brain, Corpse, Fighter, Health, Model, Motion, Status, Transform, Zone } from '../components.ts';
import { spawnFighter } from '../damage.ts';
import { CROWD, ENEMIES, FLINCH, hpAt, HOUND, PACE, PERCEPTION, powerAt, SCALING } from '../data/enemies.ts';
import { GLEANER } from '../data/fielddead.ts';
import { ROPE } from '../data/schooldead.ts';
import { UNDER } from '../data/weir.ts';
import { WEIGHT } from '../data/nights.ts';
import { deadHealth, deadHear, deadPower, isBig } from '../foes.ts';
import { EFFECT, EffectBit, hasEffect } from '../data/items.ts';
import type { Game, System } from '../game.ts';
import { Clip, ModelId, Side } from '../ids.ts';
import type { SpawnSpec } from '../../world/types.ts';
import { allies, mean, meanHer, pick } from './allies.ts';
import { interrupt, warm } from './attack.ts';
import { chandler } from './chandler.ts';
import { assignPlaces, resetCrowd } from './crowd.ts';
import { crowman } from './crowman.ts';
import { drowned } from './drowned.ts';
import { resetHabits } from './habits.ts';
import { errand, resetErrands, runsFor } from './errand.ts';
import { eelwife } from './eelwife.ts';
import { runErrand } from './chore.ts';
import { inCorn, resetField, rustle, stepField } from './field.ts';
import { gleaner } from './gleaner.ts';
import { hound } from './hound.ts';
import { lockman } from './lockman.ts';
import { clearMind, ctx, enter, isSmall, isTallowed, Mind, readWorld, resetCtx, S } from './mind.ts';
import { facePlayer, faceTravel, gait, halt, heading, lurch, move, steer, turnTo, wish } from './move.ts';
import { mower } from './mower.ts';
import { resetSchool, school, stepSchool } from './school.ts';
import { snow } from '../systems/snow.ts';
import { SNOW } from '../data/snowdead.ts';
import { resetSnow, snowDead, stepSnow } from './snow.ts';
import { cancelStrikes, resetStrikes, stepStrikes, type EnemyHooks } from './strikes.ts';
import { tallowed } from './tallowed.ts';
import { tollman } from './tollman.ts';
import { aim, along, releaseWay, resetWays } from './way.ts';
import { resetWeir, splash, stepWeir } from './weir.ts';

export type { AddZone, EnemyHooks, FireProjectile } from './strikes.ts';
export { inShape } from './strikes.ts';

/** What one is doing before it notices you. */
export type EnemyPose = SpawnSpec['pose'];

/**
 * Puts one of the dead on the floor. pack: those with the same number (0 or more) wake together; -1 is alone.
 * clip: a clip it repeats as its chore ('attack': pouring, scraping), pace: metres a wanderer goes before it turns round.
 * Returns the entity, or -1 when the world is full.
 */
export function spawnEnemy(g: Game, model: number, x: number, z: number, rot: number, pack: number, pose: EnemyPose, level: number, clip = '', stroll = PACE.length): number {
  const s = ENEMIES[model]!, e = spawnFighter(g, model, Side.Dead, x, z, rot, hpAt(model, level) * deadHealth(g, model), s.radius, s.mass);
  if (e < 0) return -1;
  g.world.add(e, Brain);
  Brain.clear(e); clearMind(e);
  const seed = Model.seed[e]!;
  Health.armor[e] = s.armor;
  Fighter.level[e] = level; Fighter.power[e] = powerAt(level) * deadPower(g);
  Fighter.poise[e] = Fighter.poiseLeft[e] = s.poise * (1 + SCALING.poise * (level - 1));
  Model.scale[e] = 0.94 + seed * 0.12;
  Brain.kind[e] = model; Brain.pack[e] = Mind.from[e] = pack; Brain.seed[e] = seed; Brain.homeX[e] = x; Brain.homeZ[e] = z;
  Brain.cd1[e] = g.time + g.rng.range(0.5, 3); Brain.cd2[e] = g.time + g.rng.range(1, 6);
  Mind.homeRot[e] = rot; Mind.stroll[e] = stroll; Mind.side[e] = g.rng.chance(0.5) ? 1 : -1; Mind.turnAt[e] = g.time + g.rng.range(PACE.pause0, PACE.pause1);
  Mind.t0[e] = g.time + g.rng.range(2, 9);
  if (model === ModelId.Wickhound) Model.flame[e] = HOUND.dim;
  const st = pose === 'lying' ? S.Lie : pose === 'wander' || clip === 'circle' ? S.Wander : clip === 'attack' ? S.Work : S.Idle;
  Mind.pose[e] = st;
  if (model === ModelId.Slate) { Mind.turnAt[e] = 0; Mind.ink[e] = clip === 'ink' ? 1 : 0; if (clip === 'ink') Model.scale[e] = Model.scale[e]! * 1.12; }
  settle(g, e, st);
  return e;
}

/** Wakes one, `delay` seconds from now. For scripts: a lamp that turns a whole room round, Osmer's helpers. */
export function wake(g: Game, e: number, delay = 0) {
  if (!g.world.has(e, Brain) || Brain.state[e]! >= S.Alert) return;
  const at = Math.max(1e-3, g.time + delay);
  if (Mind.wakeAt[e] === 0 || Mind.wakeAt[e]! > at) Mind.wakeAt[e] = at;
}
let brains: Query;
/** Everybody with a mind, for whoever looks for one who has not heard yet. */
export const sleepers = (): Query => brains;

/** Tells a pack: those nearest to (x, z) hear it first, and nobody farther off than `reach`. `under`: also whoever lies hidden, under the water or in the corn, who do not get up for a noise. */
export function wakePack(g: Game, pack: number, x: number, z: number, delay = 0, reach = Infinity, under = true) {
  if (pack < 0) return;
  const q = brains;
  for (let i = 0; i < q.count; i++) {
    const e = q.ids[i]!;
    if (Brain.pack[e] !== pack || (!under && Model.hidden[e] === 1 && Brain.state[e] === S.Lie)) continue;
    const dx = Transform.x[e]! - x, dz = Transform.z[e]! - z, d = Math.sqrt(dx * dx + dz * dz);
    if (d <= reach) wake(g, e, delay + Math.min(PERCEPTION.rippleMax, PERCEPTION.rippleBase + d * PERCEPTION.ripplePerMetre));
  }
}

export function createEnemySystem(hooks: EnemyHooks): System {
  let zones: Query;
  return {
    name: 'enemies',
    init(g) {
      brains = g.world.query(Brain); zones = g.world.query(Zone);
      resetCtx(); resetCrowd(); called.fill(0); resetStrikes(g); resetWays(); resetErrands(); resetHabits(); resetWeir(g); resetField(g); resetSchool(g); resetSnow(g);
    },
    step(g, dt) {
      if (g.time < ctx.time) { resetCtx(); resetCrowd(); resetWays(); resetErrands(); resetHabits(); }
      readWorld(g, dt, zones, brains);
      if (g.tick % 6 === 0 && g.player >= 0) g.nav.setGoal(ctx.px, ctx.pz);
      stepStrikes(g, hooks.addZone);
      stepWeir(g);
      stepField(g, brains);
      stepSchool(g);
      stepSnow(g);
      assignPlaces(g, brains);
      const calm = g.level.state === 'naming' || g.level.state === 'ended';
      for (let i = brains.count - 1; i >= 0; i--) {
        const e = brains.ids[i]!;
        if (g.world.has(e, Corpse)) { retire(g, e); continue; }
        if (calm) quiet(g, e);
        else if (allies.count === 0 && Mind.ally[e] === 0) think(g, e, hooks);
        else beside(g, e, hooks);
        warm(e);
      }
    },
  };
}

/** One step of one of the dead while she has company: first whom it is after, then the same as ever, with that one's place for hers. */
function beside(g: Game, e: number, hooks: EnemyHooks) {
  const was = Mind.ally[e]!, a = pick(g, e);
  if (a >= 0) mean(a);
  if (Mind.ally[e] !== was) {
    // Somebody else, somewhere else: what it knew about the way is worth nothing.
    Mind.ring[e] = -1; Mind.standing[e] = 0;
    const dx = ctx.px - Transform.x[e]!, dz = ctx.pz - Transform.z[e]!;
    Mind.dist[e] = Math.sqrt(dx * dx + dz * dz);
    if (Brain.state[e]! >= S.Alert) look(g, e);
  }
  think(g, e, hooks);
  if (a >= 0) meanHer();
}

/** A finished one gives back everything it held. */
function retire(g: Game, e: number) {
  cancelStrikes(g, e);
  releaseWay(e);
  Model.glow[e] = 0;
  if (Brain.kind[e] === ModelId.Drowned || Brain.kind[e] === ModelId.Gleaner) Model.hidden[e] = 0;
  g.world.remove(e, Brain);
}

/** Knocked about before it was up: from now on it is to be seen, whichever way it came out of the water. */
function surface(e: number) { if (Brain.kind[e] === ModelId.Drowned) Model.hidden[e] = 0; }

function think(g: Game, e: number, hooks: EnemyHooks) {
  const s = ENEMIES[Brain.kind[e]!]!, st = Brain.state[e]!;
  Fighter.poiseLeft[e] = Math.min(Fighter.poise[e]!, Fighter.poiseLeft[e]! + Fighter.poise[e]! * ctx.dt);

  if (Mind.sitTill[e]! > 0) {
    halt(e, 20);
    if (st === S.Seated && g.time < Mind.sitTill[e]!) { Fighter.poiseLeft[e] = Fighter.poise[e]!; Mind.hurt[e] = Health.hurtAt[e]!; Mind.sensed[e] = g.time; return; }
    Mind.sitTill[e] = 0;
    if (st === S.Seated) { play(e, Clip.alert, 1, 0.15, false, true); enter(e, S.Alert, ROPE.up); return; }
  }
  if (Status.stunUntil[e]! > g.time) {
    if (st !== S.Stun) { interrupt(g, e); ground(e); surface(e); if (st < S.Alert) rouse(g, e); enter(e, S.Stun); if (Anim.clip[e] !== Clip.hit || Anim.done[e]) play(e, Clip.hit, 0.6, 0.06, false, true); }
    halt(e, 10);
    return;
  }
  if (st === S.Stun) { enter(e, S.Hunt); return; }

  if (Fighter.poiseLeft[e]! <= 0) {
    Fighter.poiseLeft[e] = Fighter.poise[e]!;
    if (st < S.Alert) rouse(g, e);
    if (st !== S.Stuck) {
      interrupt(g, e); ground(e); surface(e);
      enter(e, S.Stagger, s.stagger);
      play(e, Clip.hit, 0.3 / s.stagger, 0.05, false, true);
      halt(e, 60);
      return;
    }
  }
  const wounded = Health.hurtAt[e]! > Mind.hurt[e]!;
  if (wounded) { Mind.hurt[e] = Health.hurtAt[e]!; Mind.sensed[e] = g.time; }

  const dx = ctx.px - Transform.x[e]!, dz = ctx.pz - Transform.z[e]!, d = Math.sqrt(dx * dx + dz * dz);
  Mind.dist[e] = d;

  if (st < S.Alert) { asleep(g, e, wounded); return; }
  if (st === S.Stagger) {
    halt(e, 10);
    Brain.timer[e] = Brain.timer[e]! - ctx.dt;
    if (Brain.timer[e]! <= 0) enter(e, S.Hunt);
    return;
  }
  if (st === S.Alert || st === S.Rise) {
    halt(e, 8);
    Brain.timer[e] = Brain.timer[e]! - ctx.dt;
    if (st === S.Alert || Brain.timer[e]! < 0.4) facePlayer(e);
    if (Brain.timer[e]! <= 0) { Mind.sensed[e] = g.time; look(g, e); enter(e, S.Hunt); Brain.cd0[e] = Math.max(Brain.cd0[e]!, g.time + g.rng.range(0, 0.7)); }
    return;
  }
  if (st === S.Call) {
    halt(e, 10); facePlayer(e);
    Brain.timer[e] = Brain.timer[e]! - ctx.dt;
    if (Brain.timer[e]! <= 0) enter(e, S.Hunt);
    return;
  }
  if (Mind.heeds[e]! > 0) {
    if (wounded || g.time > Mind.heeds[e]!) Mind.heeds[e] = 0;
    // A dog. It has been a long time.
    else if (st === S.Hunt || st === S.Circle) { halt(e, 12); Mind.sensed[e] = g.time; Transform.rot[e] = turn(Transform.rot[e]!, Math.atan2(Mind.heedX[e]! - Transform.x[e]!, Mind.heedZ[e]! - Transform.z[e]!), 7 * ctx.dt); play(e, Clip.idle, 1, 0.2, true); return; }
  }
  if ((g.tick + e) % 8 === 0) look(g, e);
  if (st === S.Chore) { runErrand(g, e, wounded); return; }
  if (st === S.Return) { goHome(g, e, wounded); return; }
  if (st === S.Errand) { errand(g, e); return; }

  // Lost you, or you are finished yourself: back to the chore.
  if (st !== S.Attack && st !== S.Stuck && st !== S.Hold && st !== S.MakeOff && st !== S.Sit) {
    if (ctx.playerDead ? g.time - Mind.sensed[e]! > 1.5 + Model.seed[e]! * 2 : Mind.follows[e] === 0 && (g.time - Mind.sensed[e]! > PERCEPTION.forget * (snow.on ? SNOW.tracks : 1) || d > ctx.far)) {
      ground(e);
      // Wherever a scarecrow stands is where it has always stood.
      if (Brain.kind[e] === ModelId.Crowman) { Brain.homeX[e] = Transform.x[e]!; Brain.homeZ[e] = Transform.z[e]!; settle(g, e, S.Idle); return; }
      enter(e, S.Return); Mind.wayCount[e] = 0; Mind.wayAt[e] = 0;
      return;
    }
  }
  const k = Brain.kind[e]!;
  // Struck, but not hard enough to stagger: it stops and jerks. `flash` is only near 1 just after a real blow, never from fire.
  if (Model.flash[e]! > 0.85 && !isBig(k) && st !== S.Attack && st !== S.Hold && g.time > Mind.flinch[e]! + 0.1) { Mind.flinch[e] = g.time + FLINCH; play(e, Clip.hit, 0.3 / FLINCH, 0.04, false, true); }
  if (g.time < Mind.flinch[e]! && st !== S.Attack && st !== S.Hold) { halt(e, 40); return; }
  if (ctx.errands && (g.tick + e) % 6 === 0 && runsFor(g, e)) return;
  quieten(e, g.time);
  if (k === ModelId.Drowned) drowned(g, e);
  else if (k === ModelId.Gleaner) gleaner(g, e, hooks.fireProjectile);
  else if (isTallowed(k)) tallowed(g, e);
  else if (k === ModelId.Wickhound) hound(g, e);
  else if (k === ModelId.Chandler) chandler(g, e, hooks.fireProjectile);
  else if (k === ModelId.Tollman) tollman(g, e);
  else if (k === ModelId.Eelwife) eelwife(g, e);
  else if (k === ModelId.Lockman) lockman(g, e);
  else if (k === ModelId.Crowman) crowman(g, e);
  else if (k === ModelId.Mower) mower(g, e);
  else if (!snowDead(g, e)) school(g, e, hooks.fireProjectile);
}

/** Down on the floor until `till`, whatever it was doing, and awake afterwards. The bell rope does this, and nothing the player has. */
export function sitDown(g: Game, e: number, till: number) {
  interrupt(g, e); ground(e); releaseWay(e);
  Model.hidden[e] = 0; Mind.wakeAt[e] = 0; Mind.standing[e] = 0;
  if (Brain.state[e]! < S.Alert) { Mind.count[e] = 0; g.events.emit(Ev.Alert, e, -1, Brain.kind[e], Transform.x[e], 1.4, Transform.z[e]); }
  if (Brain.kind[e] !== ModelId.Wickhound) Model.flame[e] = 1;
  Mind.sitTill[e] = till; Mind.sensed[e] = g.time; Mind.flinch[e] = 0;
  const dx = ctx.px - Transform.x[e]!, dz = ctx.pz - Transform.z[e]!; Mind.dist[e] = Math.sqrt(dx * dx + dz * dz);
  enter(e, S.Seated);
  play(e, Clip.sit, 1.6 + Model.seed[e]! * 0.5, 0.12, false, true);
}

/**
 * Somebody has opened a door of the Round, and the light of it falls on this one: it stops, takes its hat off, and hits nobody until `till`
 * (systems/knock.ts). The same as sitting down, but on its feet, and the Neighbours keep hold of each other.
 */
export function hatOff(g: Game, e: number, till: number) {
  if (Brain.state[e] !== S.Seated) {
    sitDown(g, e, till);
    if (Brain.kind[e] !== ModelId.Goose) play(e, Clip.sit, 1.4 + Model.seed[e]! * 0.4, 0.12, false, true);
  } else if (Mind.sitTill[e]! < till) Mind.sitTill[e] = till;
}

/** Undoes what a move may have left on the body. */
function ground(e: number) {
  Motion.ghost[e] = 0;
  if (Brain.state[e] === S.Stuck) Health.armor[e] = ENEMIES[Brain.kind[e]!]!.armor;
}

/** What it knows about you: sight, a clear straight way, how long the walk is. A few times a second. */
function look(g: Game, e: number) {
  const d = Mind.dist[e]!, x = Transform.x[e]!, z = Transform.z[e]!;
  Mind.sees[e] = d < ctx.far && g.nav.spies(x, z, ctx.px, ctx.pz) ? 1 : 0;
  Mind.direct[e] = Mind.sees[e] && d < 16 && g.nav.lineClear(x, z, ctx.px, ctx.pz, Math.min(0.5, Motion.radius[e]!) * 0.85) ? 1 : 0;
  Mind.walk[e] = Mind.direct[e] ? d : g.nav.flow(x, z, scratch);
  // Gone from sight, they go on looking for a while where she was.
  if (ctx.playerDead || (ctx.lost && ctx.target === g.player)) return;
  if (Mind.sees[e] || (Mind.walk[e]! >= 0 && Mind.walk[e]! < 9)) Mind.sensed[e] = g.time;
}
const scratch = new Float32Array(2);

// ---------------------------------------------------------------------------------------------
// Before they notice

function settle(g: Game, e: number, state: number) {
  // Two sticks and a coat, whatever it was asked to do meanwhile. Nothing burns on it until it is found out.
  if (Brain.kind[e] === ModelId.Crowman) { enter(e, S.Idle); play(e, Clip.idle, 1, 0, true, true); if (Health.hp[e]! >= Health.max[e]!) Model.flame[e] = 0; Mind.count[e] = 0; return; }
  enter(e, state);
  if (state === S.Lie) {
    // The first frame of `rise` is the body on the floor. Those without that clip lie as they would when finished.
    if (isSmall(Brain.kind[e]!)) play(e, Clip.rise, 0, 0, false, true);
    else { play(e, Clip.death, 0, 0, false, true); Anim.time[e] = 5; }
    Model.flame[e] = 0;
    // Under the water, under the boards or in the corn there is nothing to be seen of one yet.
    if (Brain.kind[e] === ModelId.Drowned || (Brain.kind[e] === ModelId.Gleaner && inCorn(g, e))) Model.hidden[e] = 1;
  } else if (state === S.Work) play(e, Clip.attack, 0.55, 0.2, true);
  else { play(e, Clip.idle, 0.85 + Model.seed[e]! * 0.3, 0.2, true); Anim.time[e] = g.rng.next() * 2; }
}

function asleep(g: Game, e: number, wounded: boolean) {
  if (wounded) rouse(g, e);
  else if (!ctx.playerDead && !ctx.lost && (g.tick + e) % 6 === 0 && Mind.wakeAt[e] === 0 && notices(g, e)) rouse(g, e);
  if (Mind.wakeAt[e]! > 0 && g.time >= Mind.wakeAt[e]!) { stir(g, e); return; }

  const st = Brain.state[e]!, s = ENEMIES[Brain.kind[e]!]!;
  if (st === S.Lie && (g.tick + e) % 6 === 0 && Model.hidden[e] === 1 && Brain.kind[e] === ModelId.Gleaner && !inCorn(g, e)) wake(g, e);
  if (st === S.Lie || st === S.Work || Brain.kind[e] === ModelId.Crowman) { halt(e); return; }
  if (st === S.Wander) { if (Brain.kind[e] === ModelId.Wickhound) prowl(g, e); else walkUpAndDown(g, e, s.walk); return; }
  // Standing at it. Somebody may have been pushed: step back to the place.
  const hx = Brain.homeX[e]! - Transform.x[e]!, hz = Brain.homeZ[e]! - Transform.z[e]!, h = Math.sqrt(hx * hx + hz * hz);
  if (h > (Mind.standing[e] ? 0.6 : 0.15)) { Mind.standing[e] = 0; move(g, e, hx / h, hz / h, Math.min(s.walk, h * 2 + 0.3), 5); faceTravel(e, 0.5); gait(e); return; }
  Mind.standing[e] = 1;
  move(g, e, 0, 0, 0, 8);
  turnTo(e, Mind.homeRot[e]!, 0.4);
  chore(g, e);
}

/** Now and then the hands remember: the Chandler pours, the Tollman breathes in as if to pull, the Eelwife swings a net she does not let go of. */
function chore(g: Game, e: number) {
  const k = Brain.kind[e]!;
  if ((k === ModelId.Chandler || k === ModelId.Eelwife || isBig(k)) && g.time > Mind.t0[e]!) {
    Mind.t0[e] = g.time + g.rng.range(6, 12);
    play(e, isBig(k) ? Clip.alert : Clip.attack, 0.45, 0.35, false, true);
    return;
  }
  if ((Anim.clip[e] === Clip.attack || Anim.clip[e] === Clip.alert) && !Anim.done[e]) return;
  gait(e);
}

/** There and back again: sweeping, carrying nothing to a crate. */
function walkUpAndDown(g: Game, e: number, speed: number) {
  if (g.time < Mind.turnAt[e]!) { halt(e, 6); turnTo(e, Mind.homeRot[e]! + (Mind.count[e] ? Math.PI : 0), 0.45); gait(e); return; }
  const back = Mind.count[e] === 1, reach = back ? 0 : Mind.stroll[e]!, tx = Brain.homeX[e]! + Math.sin(Mind.homeRot[e]!) * reach, tz = Brain.homeZ[e]! + Math.cos(Mind.homeRot[e]!) * reach;
  const dx = tx - Transform.x[e]!, dz = tz - Transform.z[e]!, h = Math.sqrt(dx * dx + dz * dz);
  if (h < 0.2 || Motion.blocked[e]) { Mind.count[e] = back ? 0 : 1; Mind.turnAt[e] = g.time + g.rng.range(PACE.pause0, PACE.pause1); return; }
  lurch(e); move(g, e, dx / h, dz / h, speed * Mind.gait[e]! * (0.85 + Model.seed[e]! * 0.3), 4);
  faceTravel(e, 0.5); gait(e);
}

/** Dogs go round and round the place where they used to sleep. */
function prowl(g: Game, e: number) {
  const dx = Transform.x[e]! - Brain.homeX[e]!, dz = Transform.z[e]! - Brain.homeZ[e]!, h = Math.max(0.01, Math.sqrt(dx * dx + dz * dz)), side = Mind.side[e]!;
  if (Motion.blocked[e] && g.time > Mind.turnAt[e]!) { Mind.side[e] = -side; Mind.turnAt[e] = g.time + 1; }
  const inOut = clamp((2 - h) * 0.8, -1, 1), mx = (dz / h) * side + (dx / h) * inOut, mz = (-dx / h) * side + (dz / h) * inOut, l = Math.max(0.01, Math.sqrt(mx * mx + mz * mz));
  move(g, e, mx / l, mz / l, 1.5, 6, 0.8);
  faceTravel(e, 0.5);
  play(e, Clip.circle, 1.5 / HOUND.clipSpeed, 0.25, true);
}

/** Sees your light before it sees you: a bright lantern is noticed from farther off, and from behind it takes longer. */
function notices(g: Game, e: number): boolean {
  const d = Mind.dist[e]!;
  if (d > 22) return false;
  const x = Transform.x[e]!, z = Transform.z[e]!;
  if (Brain.state[e] === S.Lie) return d < (Brain.kind[e] === ModelId.Drowned ? UNDER.near : Model.hidden[e] === 1 ? GLEANER.near : PERCEPTION.lying) * ctx.sight && g.nav.spies(x, z, ctx.px, ctx.pz);
  const s = ENEMIES[Brain.kind[e]!]!, off = Math.abs(angleDelta(Transform.rot[e]!, Math.atan2(ctx.px - x, ctx.pz - z)));
  const range = Math.max(2.5, ctx.lantern + s.notice) * lerp(1, s.behind, clamp((off - 1) / 1.4, 0, 1)) * (hasEffect(g.ps, EffectBit.softTread) ? EFFECT.softTread.notice : 1) * ctx.sight;
  return d < range && g.nav.spies(x, z, ctx.px, ctx.pz);
}

/** This one has noticed; the rest of the pack hears of it. */
function rouse(g: Game, e: number) {
  wake(g, e);
  if (ctx.company) callNext(g, e);
  wakePack(g, Brain.pack[e]!, Transform.x[e]!, Transform.z[e]!, 0, deadHear(g), false);
}

/** Packs that have passed it on already: each does so once, or a blow into the middle of one would wake the whole place. */
const called = new Uint8Array(256);
/** With a pennyweight on the scale (WEIGHT.company) it does not stay with one pack: the nearest one with nothing in between that has heard nothing yet hears it a moment later. */
function callNext(g: Game, e: number) {
  const C = WEIGHT.company, x = Transform.x[e]!, z = Transform.z[e]!, own = Brain.pack[e]!;
  if (own < 0 || called[own & 255]) return;
  called[own & 255] = 1;
  let best = Math.min(C.hears, deadHear(g)) ** 2, next = -1;
  for (let i = 0; i < brains.count; i++) {
    const o = brains.ids[i]!, k = Brain.pack[o]!;
    if (k < 0 || k === own || Brain.state[o]! >= S.Alert || Mind.wakeAt[o]! > 0 || Model.hidden[o] === 1) continue;
    const d = (Transform.x[o]! - x) ** 2 + (Transform.z[o]! - z) ** 2;
    if (d < best && g.nav.lineClear(x, z, Transform.x[o]!, Transform.z[o]!, 0.1)) { best = d; next = k; }
  }
  if (next >= 0) wakePack(g, next, x, z, C.later, Infinity, false);
}

function stir(g: Game, e: number) {
  const lying = Brain.state[e] === S.Lie, x = Transform.x[e]!, z = Transform.z[e]!;
  Mind.wakeAt[e] = 0; Mind.sensed[e] = g.time; Mind.standing[e] = 0; Mind.count[e] = 0;
  // It has noticed, and nobody is to notice that.
  if (Brain.kind[e] === ModelId.Crowman) { Mind.t0[e] = 0; enter(e, S.Hunt); look(g, e); Brain.cd0[e] = g.time + 0.3; return; }
  g.events.emit(Ev.Alert, e, -1, Brain.kind[e], x, 1.4, z);
  if (Brain.kind[e] !== ModelId.Wickhound) Model.flame[e] = 1;
  if (lying && Brain.kind[e] === ModelId.Drowned) { Model.hidden[e] = 0; splash(g, e, UNDER.rise); play(e, Clip.rise, PERCEPTION.rise / UNDER.rise, 0, false, true); enter(e, S.Rise, UNDER.rise); }
  else if (lying && Model.hidden[e] === 1) { Model.hidden[e] = 0; rustle(g, e, GLEANER.rise); play(e, Clip.rise, PERCEPTION.rise / GLEANER.rise, 0, false, true); enter(e, S.Rise, GLEANER.rise); }
  else if (lying && isSmall(Brain.kind[e]!)) { play(e, Clip.rise, 1, 0, false, true); enter(e, S.Rise, PERCEPTION.rise); }
  else { play(e, Clip.alert, 1, lying ? 0.35 : 0.12, false, true); enter(e, S.Alert, PERCEPTION.alert); }
}

// ---------------------------------------------------------------------------------------------
// The way back

function goHome(g: Game, e: number, wounded: boolean) {
  const d = Mind.dist[e]!;
  if (!ctx.playerDead && (wounded || ((g.tick + e) % 6 === 0 && d < ctx.lantern + 3 && Mind.sees[e]))) { releaseWay(e); Mind.sensed[e] = g.time; enter(e, S.Hunt); return; }
  const s = ENEMIES[Brain.kind[e]!]!, x = Transform.x[e]!, z = Transform.z[e]!, hx = Brain.homeX[e]!, hz = Brain.homeZ[e]!;
  Brain.timer[e] = Brain.timer[e]! + ctx.dt;
  const dx = hx - x, dz = hz - z, h = Math.sqrt(dx * dx + dz * dz);
  if (h < 0.5) { releaseWay(e); Fighter.poiseLeft[e] = Fighter.poise[e]!; Mind.turnAt[e] = 0; settle(g, e, Mind.pose[e] === S.Lie ? S.Idle : Mind.pose[e]!); return; }
  // Too long about it: this is home now.
  if (Brain.timer[e]! > 45) { releaseWay(e); Brain.homeX[e] = x; Brain.homeZ[e] = z; return; }
  aim[0] = hx; aim[1] = hz;
  const go = along(g, e);
  lurch(e); wish[0] = heading.x; wish[1] = heading.z; wish[2] = go ? Math.min(s.walk * 1.25 * Mind.gait[e]!, 0.3 + h * 2) : 0; wish[3] = 6; wish[4] = CROWD.air;
  steer(g, e);
  faceTravel(e, 0.6); gait(e);
}

// ---------------------------------------------------------------------------------------------
// The ending

/** While he is told the name they stop where they are and listen. When the candle goes out, they sit down. */
function quiet(g: Game, e: number) {
  interrupt(g, e); ground(e);
  halt(e, 6);
  if (g.level.state === 'naming') {
    if (Brain.state[e] === S.Lie) return;
    enter(e, S.Calm, Model.seed[e]! * 1.4);
    if (Anim.clip[e] !== Clip.idle) play(e, Clip.idle, 0.8, 0.5, true);
    return;
  }
  if (Brain.state[e] !== S.Calm) enter(e, S.Calm, Model.seed[e]! * 1.4);
  if (Brain.timer[e]! <= 0) { if (Brain.combo[e] !== 255) { Brain.combo[e] = 255; play(e, Clip.sit, 0.85 + Model.seed[e]! * 0.3, 0.4, false, true); } return; }
  Brain.timer[e] = Brain.timer[e]! - ctx.dt;
  if (Brain.timer[e]! <= 0) { Brain.combo[e] = 255; play(e, Clip.sit, 0.85 + Model.seed[e]! * 0.3, 0.4, false, true); }
}

export const maxTokens = CROWD.tokens;
