import { Ev, HitFlag } from '../../core/events.ts';
import { Corpse, Elite, Fighter, Health, Transform } from '../components.ts';
import { damage } from '../damage.ts';
import { Mind } from './mind.ts';
import { strikeWalkers } from '../jobs/longway.ts';
import { road } from '../jobs/road.ts';
import { allies, blow, findAllies, resetAllies, strikeAllies } from './allies.ts';
import { TRAITS_DO } from '../data/enemies.ts';
import { Trait } from '../data/nights.ts';
import { lateness } from '../foes.ts';
import type { Game } from '../game.ts';
import { ARC_DEPTH, Side, SkillId, TelegraphShape } from '../ids.ts';

/**
 * Every blow the dead land goes through here. `strike` paints the shape on the floor (Ev.Telegraph) and
 * remembers it; when its time comes the player, and whoever fights on her side, is hurt only if they are standing in it. So nothing can
 * hit without a warning, and the warning is never a lie.
 */
const MAX = 96;
const live = new Uint8Array(MAX), echo = new Uint8Array(MAX), bound = new Uint8Array(MAX), shape = new Uint8Array(MAX), skill = new Uint8Array(MAX);
const at = new Float64Array(MAX), owner = new Int32Array(MAX);
const x = new Float32Array(MAX), z = new Float32Array(MAX), dx = new Float32Array(MAX), dz = new Float32Array(MAX);
const r = new Float32Array(MAX), extra = new Float32Array(MAX), dmg = new Float32Array(MAX), push = new Float32Array(MAX);
const life = new Float32Array(MAX), dps = new Float32Array(MAX), puddle = new Float32Array(MAX);
let game: Game | null = null, lastTick = -1;

/** (g, skill, side, owner, x, z, radius, life, dps, dx, dz, len) => zone entity. Lives in systems/combat.ts. */
export type AddZone = (g: Game, skill: number, side: number, owner: number, x: number, z: number, radius: number, life: number, dps: number, dx: number, dz: number, len: number) => number;
/** (g, skill, side, owner, x, y, z, vx, vy, vz, radius, life, damage, pierce) => projectile entity. Lives in systems/combat.ts. */
export type FireProjectile = (g: Game, skill: number, side: number, owner: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, radius: number, life: number, damage: number, pierce: number) => number;
export interface EnemyHooks { fireProjectile: FireProjectile; addZone: AddZone }

/** Result of the last landing for the boss: the owner (entity) whose strike last touched the player, by skill. */
export const landed = { skill: 0, owner: -1, time: -1 };

export function resetStrikes(g: Game) { live.fill(0); resetAllies(g); game = g; lastTick = -1; landed.skill = 0; landed.owner = -1; landed.time = -1; }

/** Whether a point is in a telegraphed shape. Exported so that tests, bots and effects agree with the game. */
export function inShape(kind: number, sx: number, sz: number, ux: number, uz: number, size: number, second: number, px: number, pz: number): boolean {
  const ox = px - sx, oz = pz - sz, d = Math.sqrt(ox * ox + oz * oz);
  if (kind === TelegraphShape.Circle) return d <= size;
  if (kind === TelegraphShape.Ring) return d <= size && d >= second;
  const along = ox * ux + oz * uz;
  if (kind === TelegraphShape.Arc) return d <= size && d >= size - ARC_DEPTH && along >= Math.cos(second) * d;
  if (kind === TelegraphShape.Cone) return d <= size && along >= Math.cos(second) * d;
  return along >= 0 && along <= size && Math.abs(ox * uz - oz * ux) <= second;
}

/**
 * Announces a blow that lands `delay` seconds from now. `second` is the cone's half angle, the line's half
 * width or the ring's inner radius. A bound strike dies with its owner or when its owner is staggered.
 * Returns the slot, for `setPuddle`, or -1.
 */
export function strike(g: Game, by: number, skillId: number, kind: number, sx: number, sz: number, ux: number, uz: number, size: number, second: number, delay: number, amount: number, shove: number, isBound: boolean): number {
  if (game !== g) resetStrikes(g);
  let i = 0;
  while (i < MAX && live[i]) i++;
  if (i === MAX) return -1;
  live[i] = 1; echo[i] = 0; bound[i] = isBound ? 1 : 0; shape[i] = kind; skill[i] = skillId; owner[i] = g.world.ref(by); at[i] = g.time + delay - 1e-6;
  x[i] = sx; z[i] = sz; dx[i] = ux; dz[i] = uz; r[i] = size; extra[i] = second; dmg[i] = amount * (by >= 0 ? Fighter.power[by]! * lateness(g) : 1); push[i] = shove; life[i] = 0;
  const k = g.events.emit(Ev.Telegraph, by, skillId, kind, sx, second, sz, size);
  g.events.dx[k] = ux; g.events.dz[k] = uz; g.events.w[k] = delay;
  return i;
}

/** The strike leaves a burning patch where it lands. */
export function setPuddle(i: number, seconds: number, perSecond: number, radius: number) {
  if (i < 0) return;
  life[i] = seconds; dps[i] = perSecond * lateness(game!); puddle[i] = radius;
}

/** Lets a strike go its own way: thrown wax lands even if the hand that threw it is finished. */
export function unbind(g: Game, by: number) {
  const h = g.world.ref(by);
  for (let i = 0; i < MAX; i++) if (live[i] && owner[i] === h) bound[i] = 0;
}

/** Takes back every bound strike of one owner. */
export function cancelStrikes(g: Game, by: number) {
  const h = g.world.ref(by);
  let any = false;
  for (let i = 0; i < MAX; i++) if (live[i] && bound[i] && owner[i] === h) { live[i] = 0; any = true; }
  if (any) g.events.emit(Ev.TelegraphEnd, by, -1, 0, Transform.x[by], 0, Transform.z[by]);
}

/** Whether a blow that is on its way lands within `seconds` where the player stands, or within `margin` of there. Only looks. */
export function blowNear(g: Game, seconds: number, margin: number): boolean {
  const p = g.player;
  if (game !== g || p < 0) return false;
  const px = Transform.x[p]!, pz = Transform.z[p]!;
  for (let i = 0; i < MAX; i++) {
    if (!live[i] || at[i]! - g.time > seconds) continue;
    if (bound[i]) { const by = g.world.deref(owner[i]!); if (by < 0 || g.world.has(by, Corpse)) continue; }
    for (let k = 0; k < 5; k++) if (inShape(shape[i]!, x[i]!, z[i]!, dx[i]!, dz[i]!, r[i]!, extra[i]!, px + (k === 1 ? margin : k === 2 ? -margin : 0), pz + (k === 3 ? margin : k === 4 ? -margin : 0))) return true;
  }
  return false;
}

/** A sign on the floor that is about to be a blow where somebody stands: its number, and which way is out, or -1. `berth`: how much wider than it is; out: x, z, and the moment it lands. Only looks. */
export function signOver(g: Game, px: number, pz: number, seconds: number, berth: number, way: Float64Array): number {
  if (game !== g) return -1;
  let best = -1, soon = g.time + seconds;
  for (let i = 0; i < MAX; i++) {
    if (!live[i] || at[i]! > soon) continue;
    if (bound[i]) { const by = g.world.deref(owner[i]!); if (by < 0 || g.world.has(by, Corpse)) continue; }
    let ux = px - x[i]!, uz = pz - z[i]!;
    const kind = shape[i]!, d = Math.sqrt(ux * ux + uz * uz) || 1, R = r[i]!, in0 = extra[i]!;
    if (kind === TelegraphShape.Circle || kind === TelegraphShape.Ring || kind === TelegraphShape.Arc) {
      const from = kind === TelegraphShape.Ring ? in0 : kind === TelegraphShape.Arc ? R - ARC_DEPTH : 0;
      if (d > R + berth || d < from - berth) continue;
      if (kind === TelegraphShape.Arc && ux * dx[i]! + uz * dz[i]! < Math.cos(in0) * d - berth) continue;
      const sign = from > 0.5 && d - from < R - d ? -1 : 1; ux *= sign / d; uz *= sign / d;
    } else {
      const along = ux * dx[i]! + uz * dz[i]!, across = ux * dz[i]! - uz * dx[i]!, half = kind === TelegraphShape.Line ? in0 : Math.tan(Math.min(1.4, in0)) * Math.max(0, along);
      if (along < -berth || along > R + berth || Math.abs(across) > half + berth) continue;
      const side = across >= 0 ? 1 : -1, out = kind === TelegraphShape.Cone && R - along < half - Math.abs(across);
      if (out) { ux = dx[i]!; uz = dz[i]!; } else { ux = dz[i]! * side; uz = -dx[i]! * side; }
    }
    best = i; soon = at[i]!; way[0] = ux; way[1] = uz; way[2] = soon;
  }
  return best;
}

/** Lands what is due. Called by both the enemy and the boss system; runs once a step. */
export function stepStrikes(g: Game, addZone: AddZone) {
  if (game !== g || g.tick < lastTick) resetStrikes(g);
  if (g.tick === lastTick) return;
  lastTick = g.tick;
  findAllies(g);
  const p = g.player;
  for (let i = 0; i < MAX; i++) {
    if (!live[i]) continue;
    const by = g.world.deref(owner[i]!);
    if (bound[i] && (by < 0 || g.world.has(by, Corpse))) {
      live[i] = 0;
      g.events.emit(Ev.TelegraphEnd, by, -1, 0, x[i], 0, z[i]);
      continue;
    }
    if (g.time < at[i]!) continue;
    live[i] = 0;
    const k = g.events.emit(Ev.Impact, by, shape[i], skill[i], x[i], 0, z[i], r[i]);
    g.events.dx[k] = dx[i]!; g.events.dz[k] = dz[i]!;
    if (echo[i] === 0) again(g, i, by);
    if (life[i]! > 0) addZone(g, skill[i] === SkillId.InkThrow ? SkillId.InkBlot : SkillId.WaxPuddle, Side.Dead, by, x[i]!, z[i]!, puddle[i]!, life[i]!, dps[i]!, 0, 0, 0);
    if (allies.count > 0) {
      blow[0] = x[i]!; blow[1] = z[i]!; blow[2] = dx[i]!; blow[3] = dz[i]!; blow[4] = r[i]!; blow[5] = extra[i]!; blow[6] = dmg[i]!; blow[7] = push[i]!;
      strikeAllies(g, by, shape[i]!, inShape);
    }
    if (road.on) strikeWalkers(g, shape[i]!, x[i]!, z[i]!, dx[i]!, dz[i]!, r[i]!, extra[i]!, inShape);
    if (p < 0 || g.ps.dead) continue;
    const px = Transform.x[p]!, pz = Transform.z[p]!;
    if (!inShape(shape[i]!, x[i]!, z[i]!, dx[i]!, dz[i]!, r[i]!, extra[i]!, px, pz)) continue;
    let ux = dx[i]!, uz = dz[i]!;
    if (shape[i] === TelegraphShape.Circle || shape[i] === TelegraphShape.Ring || shape[i] === TelegraphShape.Arc) {
      const ox = px - x[i]!, oz = pz - z[i]!, d = Math.sqrt(ox * ox + oz * oz);
      if (d > 0.05) { ux = ox / d; uz = oz / d; }
    }
    if (damage(g, p, by, dmg[i]!, dmg[i]! > Health.max[p]! * 0.1 ? HitFlag.Heavy : 0, ux, uz, push[i]!) > 0) { landed.skill = skill[i]!; landed.owner = by; landed.time = g.time; if (by >= 0) Mind.touched[by] = g.time; }
  }
}

/** Who said everything twice: the same blow once more in the same place, shown again from the moment the first one lands. */
function again(g: Game, i: number, by: number) {
  if (by < 0 || shape[i] === TelegraphShape.Ring || skill[i] === SkillId.Remembered || skill[i] === SkillId.WaxPuddle || g.world.has(by, Corpse) || !hasTrait(g, by, Trait.twice)) return;
  const T = TRAITS_DO.twice, k = strike(g, by, skill[i]!, shape[i]!, x[i]!, z[i]!, dx[i]!, dz[i]!, r[i]!, extra[i]!, T.after, 0, push[i]!, true);
  if (k < 0) return;
  echo[k] = 1; dmg[k] = dmg[i]! * T.share;
  const n = g.events.emit(Ev.TraitDone, by, -1, Trait.twice, x[i], 0, z[i], r[i]);
  g.events.dx[n] = dx[i]!; g.events.dz[n] = dz[i]!; g.events.w[n] = T.after;
}
export const hasTrait = (g: Game, e: number, trait: number) => g.world.has(e, Elite) && (Elite.trait[e] === trait || Elite.trait2[e] === trait);
