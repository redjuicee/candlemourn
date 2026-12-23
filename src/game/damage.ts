import { Ev, HitFlag } from '../core/events.ts';
import { Anim, Corpse, Fighter, Health, Model, Motion, Status, Transform } from './components.ts';
import { EFFECT, EffectBit } from './data/items.ts';
import { FROM_CLASS } from './data/enemies.ts';
import { CROWMAN, MOWER } from './data/fielddead.ts';
import { LOCKMAN } from './data/weir.ts';
import { COMPANY } from './data/company.ts';
import { KINDNESS, Kind } from './data/nights.ts';
import { isBoss } from './data/skills.ts';
import { borne, dealt as boon, ends, hers } from './player/boons.ts';
import { sins } from './player/sins.ts';
import { heavyBlow } from './foes.ts';
import { ROPE } from './data/schooldead.ts';
import { DOOR } from './data/snowdead.ts';
import { brick } from './systems/brick.ts';
import { getsUp, gifted, road } from './jobs/road.ts';
import { borneIn, caught } from './notice/gifts.ts';
import { notice } from './notice/state.ts';
import { Mind } from './enemies/mind.ts';
import { along, whose } from './along.ts';
import type { Game } from './game.ts';
import { AreaId, ClassId, Clip, ModelId, Side } from './ids.ts';
import { play } from './anim.ts';
import { foundBorne, foundDealt, foundFree, foundMissed } from './systems/finds.ts';
import { stepIn } from './systems/movement.ts';

/** Knockback of the blow that finishes somebody: times the usual, and the least of it in m/s for a body of mass 1. */
const FINISHING = { push: 1.45, least: 4.5 } as const;

/**
 * The only way anything loses health. Returns the damage dealt.
 * dx, dz: unit push direction; push: knockback speed in m/s before mass.
 */
export function damage(g: Game, target: number, source: number, amount: number, flags: number, dx: number, dz: number, push: number): number {
  blow[0] = amount; blow[1] = dx; blow[2] = dz; blow[3] = push;
  return struck(g, target, source, flags);
}
/** How much, which way and how hard, on their way from `damage` to `struck`: a fraction handed to a function this long becomes a heap object. */
const blow = new Float64Array(4);
function struck(g: Game, target: number, source: number, flags: number): number {
  const { world, events } = g, dx = blow[1]!, dz = blow[2]!, push = blow[3]!;
  let amount = blow[0]!;
  if (!world.isAlive(target) || !world.has(target, Health) || world.has(target, Corpse)) return 0;
  const onPlayer = target === g.player;
  if (onPlayer && g.ps.found > 0 && Health.invuln[target]! > g.time && !g.ps.dead) foundMissed(g, flags);
  if (Health.invuln[target]! > g.time || (onPlayer && (g.ps.godMode || g.ps.dead))) return 0;
  if (onPlayer) { amount = borne(g, amount, flags); if (amount < 0) return 0; if (g.ps.found > 0) amount = foundBorne(g, amount); if (g.world.has(source, Fighter) && !(flags & HitFlag.Burn)) amount = heavyBlow(g, amount, Health.max[target]!, Health.armor[target]!, isBoss(Model.id[source]!)); }
  else if ((g.run.order.length > 0 || g.ps.found > 0) && Fighter.side[target] === Side.Dead && hers(g, source)) {
    if (g.ps.found > 0) amount = foundDealt(g, target, source, amount, flags);
    if (g.run.order.length > 0) amount = ends(g, target, flags) ? Health.hp[target]! / Math.max(0.05, 1 - Health.armor[target]!) + 1 : boon(g, target, amount);
  }
  if (road.on && !onPlayer && Fighter.side[target] === Side.Dead && hers(g, source)) amount = gifted(target, amount, flags);
  if (notice.on && onPlayer) amount = borneIn(g, amount);
  // Whatever the Sin-Eater carries counts both ways.
  if (g.ps.cls === ClassId.Eater) { if (onPlayer) amount *= sins.takes; else if (Fighter.side[target] === Side.Dead && hers(g, source)) amount *= sins.deals; }
  // Fire comes in small ticks, so only real blows have a floor of 1.
  if (isBoss(Model.id[target]!)) amount *= FROM_CLASS[g.ps.cls]!;
  const big = Model.id[target] === ModelId.Lockman ? LOCKMAN : Model.id[target] === ModelId.Mower ? MOWER : null;
  if (big !== null && dx * Math.sin(Transform.rot[target]!) + dz * Math.cos(Transform.rot[target]!) > big.behind) amount *= big.back;
  // Bent over, with both arms down.
  if (Model.id[target] === ModelId.Crowman && Anim.clip[target] === Clip.attack && Anim.time[target]! > CROWMAN.bent) amount *= CROWMAN.open;
  // Sat down because somebody rang, or a hat in its hands because somebody opened a door.
  if (!onPlayer && Mind.sitTill[target]! > g.time) amount *= g.dungeon.area === AreaId.Snow ? DOOR.open : ROPE.open;
  // Something hot in her hands takes the edge off the first one.
  if (onPlayer && brick.first && g.time < brick.till && !(flags & HitFlag.Burn)) { amount *= 1 - DOOR.spares; brick.first = false; }
  const cut = amount * (1 - Health.armor[target]!), dealt = flags & HitFlag.Burn ? cut : Math.max(1, cut);
  Health.hp[target] = Health.hp[target]! - dealt;
  Health.hurtAt[target] = g.time;
  if (!(flags & HitFlag.Burn)) {
    Model.flash[target] = 1;
    // The last blow throws a body further than the ones before it.
    const last = Health.hp[target]! <= 0 && push > 0 && !onPlayer;
    const k = (last ? Math.max(FINISHING.least, push * FINISHING.push) : push) / Math.max(0.2, Motion.mass[target]!);
    Motion.kx[target] = Motion.kx[target]! + dx * k;
    Motion.kz[target] = Motion.kz[target]! + dz * k;
    Fighter.poiseLeft[target] = Fighter.poiseLeft[target]! - dealt;
  }
  const i = events.emit(Ev.Hit, target, source, flags | (onPlayer ? HitFlag.OnPlayer : 0));
  // Written here and not handed over: each fraction that is handed over is a new object, and there are hundreds of blows a second.
  events.x[i] = Transform.x[target]!; events.y[i] = 1.1 * Model.scale[target]!; events.z[i] = Transform.z[target]!; events.v[i] = dealt;
  events.dx[i] = dx; events.dz[i] = dz;
  if (onPlayer && Health.hp[target]! <= 0 && g.ps.effects & EffectBit.lastBreath && g.ps.breathsUsed < g.level.lampsLit) {
    g.ps.breathsUsed++;
    Health.hp[target] = Health.max[target]! * EFFECT.lastBreath.health;
    Health.invuln[target] = g.time + EFFECT.lastBreath.invuln;
    events.emit(Ev.Heal, target, -1, 0, Transform.x[target], 1.1, Transform.z[target], Health.hp[target]);
  }
  if (onPlayer && road.on && Health.hp[target]! <= 0) getsUp(g, target);
  if (onPlayer && notice.on && Health.hp[target]! <= 0) caught(g, target);
  // One More Log: she would have gone out, and does not. It is burnt then.
  if (onPlayer && Health.hp[target]! <= 0 && g.run.gifts[Kind.oneMoreLog]) {
    const { run } = g;
    run.gifts[Kind.oneMoreLog] = 0; run.order.splice(run.order.indexOf(Kind.oneMoreLog), 1); run.version++; g.home.saveVersion++; g.home.saveAtOnce++; // alloc-ok: once in a night
    Health.hp[target] = Health.max[target]! * KINDNESS.oneMoreLog.health;
    Health.invuln[target] = g.time + KINDNESS.oneMoreLog.peace;
    events.emit(Ev.Kind, target, -1, Kind.oneMoreLog, Transform.x[target], 0, Transform.z[target], 4);
    events.emit(Ev.Heal, target, -1, 0, Transform.x[target], 1.1, Transform.z[target], Health.hp[target]);
  }
  // The Ringer rings her up again, once in a night (systems/company.ts).
  if (onPlayer && Health.hp[target]! <= 0 && along.rings && along.world === world) {
    along.rings = false; along.rang = true;
    Health.hp[target] = Health.max[target]! * COMPANY.rings.up; Health.invuln[target] = g.time + COMPANY.rings.safe;
    events.emit(Ev.Heal, target, -1, 0, Transform.x[target], 1.1, Transform.z[target], Health.hp[target]);
  }
  if (Health.hp[target]! <= 0) die(g, target, source, dx, dz);
  return dealt;
}

/** Turns a living fighter into a corpse and announces it. Player and boss deaths are handled by whoever listens. */
export function die(g: Game, e: number, by: number, dx: number, dz: number) {
  const { world, events } = g;
  Health.hp[e] = 0;
  // The dog that likes her only lies down (systems/dog.ts).
  if (Model.id[e] === ModelId.Wickhound && Fighter.side[e] === Side.Mourner) return;
  // Whoever comes along sits down (systems/company.ts).
  const mate = whose(world, e); if (mate !== null) { mate.down = true; return; }
  const i = events.emit(Ev.Death, e, by, Model.id[e], Transform.x[e], 0, Transform.z[e]);
  events.dx[i] = dx; events.dz[i] = dz;
  if (e === g.player) { if (!g.ps.dead) { g.ps.dead = true; events.emit(Ev.PlayerDead, e); play(e, Clip.death, 1, 0.08); } return; }
  // Whoever keeps a candle does not die: the last phase ends in the naming scene.
  if (isBoss(Model.id[e]!)) { Health.hp[e] = 1; Health.invuln[e] = Infinity; return; }
  world.add(e, Corpse);
  Corpse.hold[e] = 2.2;
  Motion.vx[e] = 0; Motion.vz[e] = 0; Motion.ghost[e] = 2;
  Status.burnUntil[e] = 0;
  play(e, Clip.death, 1 + (Model.seed[e]! - 0.5) * 0.3, 0.06);
}

export function burn(g: Game, target: number, by: number, dps: number, seconds: number) {
  if (!g.world.has(target, Status)) return;
  Status.burn[target] = Math.max(Status.burnUntil[target]! > g.time ? Status.burn[target]! : 0, dps);
  Status.burnUntil[target] = Math.max(Status.burnUntil[target]!, g.time + seconds);
  Status.burnBy[target] = g.world.ref(by);
}
export function slow(g: Game, target: number, multiplier: number, seconds: number) {
  if (!g.world.has(target, Status) || (target === g.player && multiplier < 1 && foundFree(g))) return;
  Status.slow[target] = Status.slowUntil[target]! > g.time ? Math.min(Status.slow[target]!, multiplier) : multiplier;
  Status.slowUntil[target] = Math.max(Status.slowUntil[target]!, g.time + seconds);
}
export function stun(g: Game, target: number, seconds: number) {
  if (g.world.has(target, Status)) Status.stunUntil[target] = Math.max(Status.stunUntil[target]!, g.time + seconds);
}

/** Creates a fighter with every component it needs. Returns -1 when the world is full. */
export function spawnFighter(g: Game, model: number, side: number, x: number, z: number, rot: number, hp: number, radius: number, mass: number): number {
  const e = g.world.spawn();
  if (e < 0) return -1;
  const { world } = g;
  world.add(e, Transform); world.add(e, Motion); world.add(e, Health); world.add(e, Fighter); world.add(e, Model); world.add(e, Anim); world.add(e, Status);
  Transform.x[e] = Transform.px[e] = x; Transform.z[e] = Transform.pz[e] = z; Transform.rot[e] = Transform.prot[e] = rot;
  Motion.radius[e] = radius; Motion.mass[e] = mass;
  Health.hp[e] = Health.max[e] = hp; Health.hurtAt[e] = -100;
  Fighter.side[e] = side; Fighter.power[e] = 1; Fighter.level[e] = 1; Fighter.poise[e] = Fighter.poiseLeft[e] = hp * 0.35;
  Model.id[e] = model; Model.scale[e] = 1; Model.seed[e] = g.rng.next(); Model.flame[e] = side === Side.Dead ? 1 : 0;
  Anim.rate[e] = 1; Anim.loop[e] = 1; Anim.blend[e] = 1;
  if (g.dungeon.water !== undefined) stepIn(g, e);
  return e;
}
