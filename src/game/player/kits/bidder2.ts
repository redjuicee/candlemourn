/**
 * The Bidder's other ways (game/ways.ts): one great guest who is asked for something, the company carries him, they walk in a row, he rides,
 * and the village comes one by one. bidder.ts asks for them; what the guests themselves do is in guests.ts.
 *
 * Ev.Impact by `c`: AskWay (a: the great one; v 0 he comes, 1 his blow lands at x/z, more: he comes down with both fists, v wide),
 * LiftWay (b 0 up he goes, 1 their feet, 2 he is set down), CloseRanksWay (b 0 they stand in a row, v half its length, 1 it shoves, 2 it breaks up),
 * BlackHorseWay (b 0 he is up, 1 somebody under the hooves: a is who, 2 he gets down), WholeVillageWay (b 0 he has knocked, 1 one has come to x/z, 2 that was everybody).
 */
import { MAX_ENTITIES } from '../../../core/ecs.ts';
import { Ev, HitFlag } from '../../../core/events.ts';
import { clamp, turn } from '../../../core/math.ts';
import { play } from '../../anim.ts';
import { Anim, Fighter, Health, Model, Motion, Transform } from '../../components.ts';
import { stun } from '../../damage.ts';
import { ASK, CARRIED, GREAT, HORSE, ONEBYONE, ROW, SADDLE, VILLAGE } from '../../data/bidder.ts';
import { AFFIX_IDS } from '../../data/items.ts';
import { LANTERN, isBoss } from '../../data/skills.ts';
import { KNACK, Knack, knack, lasts } from '../../data/trade.ts';
import type { Game } from '../../game.ts';
import { Bar, Clip, ModelId, Side, SkillId } from '../../ids.ts';
import { collectCircle, collectLine, hitStop, hits, shake, strike } from '../../systems/combat.ts';
import { mul } from '../boons.ts';
import { burnAll, cool, spend } from '../skills.ts';
import { P, fireMul } from '../state.ts';
import { besideHer, company, greats, hands, invite, inviteGreat, lift, mayKeep, namedOne, row, slam } from './guests.ts';

const ARMOUR = AFFIX_IDS.indexOf('armour');
/** Carried on their shoulders; in the saddle; the village on its way. Until when, 0 when not. Read by the effects. */
export const litter = { until: 0, from: 0, next: 0 };
export const saddle = { on: false, from: 0, until: 0, ref: 0, yaw: 0 };
export const village = { until: 0, much: 0, came: 0 };
/** How high off the floor he is now. */
export const height = { now: 0 };
let shoveAt = 0;
const trodden = new Float64Array(MAX_ENTITIES);

function say(g: Game, skill: number, what: number, a: number, x: number, z: number, v: number, dx = P.dirX, dz = P.dirZ) { const i = g.events.emit(Ev.Impact, a, what, skill, x, 0, z, v); g.events.dx[i] = dx; g.events.dz[i] = dz; }
const px = (g: Game) => Transform.x[g.player]!, pz = (g: Game) => Transform.z[g.player]!;
const floorAt = (g: Game, x: number, z: number) => (g.dungeon.ground ? g.dungeon.ground[Math.floor(z) * g.dungeon.w + Math.floor(x)] ?? 0 : 0);

/** What a blow at him is worth: his own coat, the ranks (`shut`), and how high up he is. */
export function dress(g: Game, shut: number) {
  Health.armor[g.player] = 1 - (1 - g.ps.stats[ARMOUR]! / 100) * (1 - shut) * (litter.until > g.time ? 1 - CARRIED.less : 1) * (saddle.on ? 1 - SADDLE.less : 1);
}
export const lifted = (g: Game) => litter.until > g.time || saddle.on;
/** Only the difference, so the floor may do as it likes. */
function raise(g: Game, want: number, dt: number) {
  if (height.now === want) return;
  const step = 7 * dt, next = Math.abs(want - height.now) <= step ? want : height.now + (want > height.now ? step : -step);
  Transform.y[g.player] = Transform.y[g.player]! + next - height.now; height.now = next;
}
/** On his own feet again, and nobody is on the way. */
export function end2(g: Game | null) {
  if (g && g.player >= 0) {
    if (litter.until > 0 || saddle.on) Motion.ghost[g.player] = 0;
    if (litter.until > 0) g.ps.cost[SkillId.Lift] = CARRIED.cost;
    if (height.now !== 0) { Transform.y[g.player] = Transform.y[g.player]! - height.now; Transform.py[g.player] = Transform.y[g.player]!; }
    const h = g.world.deref(saddle.ref); if (h >= 0 && Model.id[h] === ModelId.Horse) g.world.kill(h);
  }
  height.now = 0; litter.until = 0; saddle.on = false; saddle.ref = 0; village.until = 0; row.until = 0; company.carried = false; shoveAt = 0; trodden.fill(-9);
}

// ------------------------------------------------------------------------------------------ Ask

export function askGreat(g: Game) {
  const x = px(g), z = pz(g);
  if (greats(g) < mayKeep(g) && P.free === 0) {
    if (g.time - company.greatFell < GREAT.away) { g.events.emit(Ev.Denied, g.player, -1, SkillId.Ask); return; }
    const s = besideHer(g, 1.4, ASK.beside + 0.4);
    if (inviteGreat(g, s[0]!, s[1]!) < 0) return;
  } else {
    let d = Math.min(GREAT.reach, Math.sqrt((g.input.aimX - x) ** 2 + (g.input.aimZ - z) ** 2));
    while (d > 0.4 && !g.nav.sight(x, z, x + P.dirX * d, z + P.dirZ * d)) d -= 0.4;
    if (!slam(g, x + P.dirX * d, z + P.dirZ * d, P.free || 1)) return;
  }
  spend(g, g.ps.cost[SkillId.Ask]!);
}

// ------------------------------------------------------------------------------------------ Lift

/** Up, or down again when he is up already. False when there is nobody to do it. */
export function upYouGet(g: Game): boolean {
  if (litter.until > g.time && P.free <= 0 && g.time - litter.from < CARRIED.sure) return true;
  if (litter.until > g.time) { if (P.free > 0) litter.until += CARRIED.life * P.free; else setDown(g); return true; }
  if (company.all === 0) return false;
  spend(g, g.ps.cost[SkillId.Lift]!);
  litter.from = g.time; litter.until = g.time + CARRIED.life; litter.next = g.time + 0.3; company.carried = true;
  // He may be let down whenever he likes, for nothing: it rests from then on.
  g.ps.cost[SkillId.Lift] = 0;
  say(g, SkillId.LiftWay, 0, g.player, px(g), pz(g), CARRIED.radius);
  return true;
}
function setDown(g: Game) {
  litter.until = 0; company.carried = false; Motion.ghost[g.player] = 0;
  g.ps.cost[SkillId.Lift] = CARRIED.cost; g.ps.cooldown[SkillId.Lift] = g.ps.godMode ? 0 : g.ps.cooldownMax[SkillId.Lift]!;
  say(g, SkillId.LiftWay, 2, g.player, px(g), pz(g), 1);
  lift(g, px(g), pz(g), CARRIED.down);
}
function stepLitter(g: Game) {
  const e = g.player;
  if (g.time >= litter.until || company.all === 0) { setDown(g); return; }
  Motion.ghost[e] = Math.max(1, Motion.ghost[e]!);
  if (g.time < litter.next) return;
  litter.next += CARRIED.every;
  const x = px(g), z = pz(g), n = collectCircle(g, Side.Mourner, x, z, CARRIED.radius), amount = (CARRIED.damage + CARRIED.each * Math.min(6, hands(g))) * mul[Bar.Q]! * Fighter.power[e]!;
  for (let i = 0; i < n; i++) { const t = hits[i]!, dx = Transform.x[t]! - x, dz = Transform.z[t]! - z, d = Math.sqrt(dx * dx + dz * dz) || 1; strike(g, e, t, amount, 0, dx / d, dz / d, CARRIED.push); }
  if (n > 0) say(g, SkillId.LiftWay, 1, e, x, z, CARRIED.radius);
}

// ------------------------------------------------------------------------------------------ Close Ranks

export function inLine(g: Game) {
  spend(g, g.ps.cost[SkillId.CloseRanks]!); cool(g, SkillId.CloseRanks);
  if (P.free > 0 && row.until > g.time) { row.until += ROW.life * P.free; return; }
  const x = px(g), z = pz(g), dx = P.dirX, dz = P.dirZ, life = ROW.life + lasts(g);
  row.dx = dx; row.dz = dz; row.until = g.time + life; row.moves = true;
  const ahead = g.nav.sight(x, z, x + dx * ROW.ahead, z + dz * ROW.ahead) ? ROW.ahead : 0;
  row.x = x + dx * ahead; row.z = z + dz * ahead;
  for (let n = company.all, k = 0; n + k < ROW.least; k++) { const s = besideHer(g, (k & 1 ? 1 : -1) * 1.5, 1.4 + k * 0.4); if (invite(g, s[0]!, s[1]!, life + 0.1, ROW.poor) < 0) break; company.all++; }
  shoveAt = g.time + 0.35;
  say(g, SkillId.CloseRanksWay, 0, g.player, row.x, row.z, wide() / 2);
}
const wide = () => Math.max(2, company.all) * ROW.apart;
function stepRow(g: Game, dt: number) {
  if (g.time >= row.until || company.all === 0) { row.until = 0; say(g, SkillId.CloseRanksWay, 2, g.player, row.x, row.z, 1, row.dx, row.dz); return; }
  const { dx, dz } = row, len = wide(), step = ROW.speed * dt;
  row.moves = g.nav.sight(row.x, row.z, row.x + dx * 0.9, row.z + dz * 0.9);
  if (row.moves) { row.x += dx * step; row.z += dz * step; }
  const n = collectLine(g, Side.Mourner, row.x - dz * len * 0.5 + dx * 0.4, row.z + dx * len * 0.5 + dz * 0.4, dz, -dx, len, ROW.deep), hurts = g.time >= shoveAt, amount = (ROW.damage + ROW.each * hands(g)) * mul[Bar.W]! * Fighter.power[g.player]!;
  if (hurts) shoveAt += ROW.every;
  let any = 0;
  for (let i = 0; i < n; i++) {
    const t = hits[i]!, on = (Transform.x[t]! - row.x) * dx + (Transform.z[t]! - row.z) * dz;
    if (!g.nav.sight(row.x, row.z, Transform.x[t]!, Transform.z[t]!)) continue;
    if (hurts && strike(g, g.player, t, amount * (isBoss(Model.id[t]!) || Motion.mass[t]! >= 5 ? ROW.stands : 1), 0, dx, dz, ROW.push) > 0) any++;
    if (isBoss(Model.id[t]!) || Motion.mass[t]! >= 5 || !row.moves) continue;
    // Nobody gets through: whoever is in front goes along, and whoever is in the middle of it gets out in front.
    const want = ROW.speed + clamp(ROW.deep - on, 0, 1.4) * 5, has = Motion.kx[t]! * dx + Motion.kz[t]! * dz;
    if (has < want) { Motion.kx[t] = Motion.kx[t]! + dx * (want - has); Motion.kz[t] = Motion.kz[t]! + dz * (want - has); }
  }
  if (any > 0) { say(g, SkillId.CloseRanksWay, 1, g.player, row.x + dx * 0.7, row.z + dz * 0.7, any, dx, dz); shake(g, 0.1, 0.1); }
}

// ------------------------------------------------------------------------------------------ Black Horse

export const riding = () => saddle.on;
export function mount(g: Game) {
  const { world } = g, p = g.player, x = px(g), z = pz(g), e = world.spawn();
  spend(g, g.ps.cost[SkillId.BlackHorse]!); cool(g, SkillId.BlackHorse);
  if (e < 0) return;
  world.add(e, Transform); world.add(e, Model); world.add(e, Anim);
  saddle.yaw = Math.atan2(P.dirX, P.dirZ);
  Transform.x[e] = Transform.px[e] = x; Transform.z[e] = Transform.pz[e] = z; Transform.y[e] = Transform.py[e] = floorAt(g, x, z); Transform.rot[e] = Transform.prot[e] = saddle.yaw;
  Model.id[e] = ModelId.Horse; Model.scale[e] = 1; Model.seed[e] = 0.5; Model.dissolve[e] = 0.8; Anim.rate[e] = 1; Anim.blend[e] = 1;
  play(e, Clip.run, SADDLE.speed / HORSE.clip, 0, true, true);
  saddle.on = true; saddle.ref = world.ref(e); saddle.from = g.time; saddle.until = g.time + SADDLE.life;
  Motion.ghost[p] = 1; Health.invuln[p] = Math.max(Health.invuln[p]!, g.time + 0.35);
  trodden.fill(-9);
  // Room on the Cart: one gets down beside him, to stay if there is room.
  if (knack(g, Knack.other)) { const s = besideHer(g, 1.5, ASK.beside); invite(g, s[0]!, s[1]!, KNACK.comeAlong.seconds, 1); }
  shake(g, 0.2, 0.3);
  say(g, SkillId.BlackHorseWay, 0, p, x, z, SADDLE.width);
}
/** One step in the saddle. False when it is over. */
export function ride(g: Game, dt: number): boolean {
  const p = g.player, e = g.world.deref(saddle.ref), x = px(g), z = pz(g);
  P.t += dt; P.fired = true;
  if (e < 0 || g.time >= saddle.until) return false;
  const dx = g.input.aimX - x, dz = g.input.aimZ - z;
  if (dx * dx + dz * dz > 1) saddle.yaw = turn(saddle.yaw, Math.atan2(dx, dz), SADDLE.turn * dt);
  let s = Math.sin(saddle.yaw), c = Math.cos(saddle.yaw);
  // It does not run into a wall: it goes the way that is open.
  if (!g.nav.free(x + s * 0.9, z + c * 0.9, 0.45)) for (let k = 1; k < 7; k++) {
    const a = saddle.yaw + k * 0.45, b = saddle.yaw - k * 0.45;
    if (g.nav.free(x + Math.sin(a) * 0.9, z + Math.cos(a) * 0.9, 0.45)) { saddle.yaw = a; break; }
    if (g.nav.free(x + Math.sin(b) * 0.9, z + Math.cos(b) * 0.9, 0.45)) { saddle.yaw = b; break; }
  }
  s = Math.sin(saddle.yaw); c = Math.cos(saddle.yaw);
  Motion.ghost[p] = 1; Motion.vx[p] = s * SADDLE.speed; Motion.vz[p] = c * SADDLE.speed; Transform.rot[p] = turn(Transform.rot[p]!, saddle.yaw, 16 * dt); P.dirX = s; P.dirZ = c;
  if (Anim.clip[p] !== Clip.vigil) play(p, Clip.vigil, 1, 0.1, false, true);
  if (Anim.time[p]! > 0.3) Anim.rate[p] = 0;
  const n = collectCircle(g, Side.Mourner, x + s * 0.5, z + c * 0.5, SADDLE.width), amount = SADDLE.damage * Fighter.power[p]! * fireMul(g);
  let any = false;
  for (let i = 0; i < n; i++) {
    const t = hits[i]!;
    if (g.time - trodden[t]! < SADDLE.again) continue;
    trodden[t] = g.time;
    const side = (Transform.x[t]! - x) * c - (Transform.z[t]! - z) * s >= 0 ? 1 : -1, ox = c * side * 0.85 + s * 0.5, oz = -s * side * 0.85 + c * 0.5;
    if (strike(g, p, t, amount, HitFlag.Heavy, ox, oz, SADDLE.push) <= 0) continue;
    any = true;
    if (!isBoss(Model.id[t]!)) stun(g, t, SADDLE.stun);
    say(g, SkillId.BlackHorseWay, 1, t, Transform.x[t]!, Transform.z[t]!, SADDLE.width, s, c);
  }
  if (any) { hitStop(g, 0.04); shake(g, 0.22, 0.14); }
  return true;
}
/** The horse is where he is. After everybody has moved is too late to see it, so it is set from where he will be. */
function stepHorse2(g: Game, dt: number) {
  const e = g.world.deref(saddle.ref);
  if (e < 0) { saddle.ref = 0; return; }
  if (saddle.on) {
    Transform.x[e] = px(g) + Motion.vx[g.player]! * dt; Transform.z[e] = pz(g) + Motion.vz[g.player]! * dt; Transform.rot[e] = saddle.yaw; Transform.y[e] = Transform.y[g.player]! - height.now;
    Model.dissolve[e] = Math.max(0, Model.dissolve[e]! - dt / 0.2);
    return;
  }
  // He has got down, and it goes on into the dark.
  const s = Math.sin(saddle.yaw), c = Math.cos(saddle.yaw), x = Transform.x[e]! + s * SADDLE.speed * dt, z = Transform.z[e]! + c * SADDLE.speed * dt;
  Model.dissolve[e] = Model.dissolve[e]! + dt / HORSE.fade;
  if (Model.dissolve[e]! >= 1) { g.events.emit(Ev.ProjectileEnd, e, g.player, SkillId.BlackHorse, Transform.x[e], 0, Transform.z[e]); g.world.kill(e); saddle.ref = 0; return; }
  if (g.nav.free(x, z, 0.5)) { Transform.x[e] = x; Transform.z[e] = z; Transform.y[e] = floorAt(g, x, z); }
}
/** Down again, however it came about. */
export function dismount(g: Game) {
  if (!saddle.on) return;
  saddle.on = false; Motion.ghost[g.player] = 0; Motion.vx[g.player] = Motion.vx[g.player]! * 0.4; Motion.vz[g.player] = Motion.vz[g.player]! * 0.4;
  Health.invuln[g.player] = Math.max(Health.invuln[g.player]!, g.time + 0.2);
  say(g, SkillId.BlackHorseWay, 2, g.player, px(g), pz(g), 1);
}

// ------------------------------------------------------------------------------------------ The Whole Village

export function oneByOne(g: Game) {
  const flame = burnAll(g, ONEBYONE.least), full = Math.min(1, (flame - ONEBYONE.least) / 60);
  cool(g, SkillId.WholeVillage);
  P.gutterUntil = g.time + LANTERN.gutter;
  if (P.free > 0 && village.until > g.time) { village.until += ONEBYONE.life * P.free; return; }
  village.until = g.time + ONEBYONE.life; village.much = (ONEBYONE.poor + (ONEBYONE.whole - ONEBYONE.poor) * full) * fireMul(g); village.came = 0;
  hitStop(g, 0.09); shake(g, 0.5, 0.5);
  say(g, SkillId.WholeVillageWay, 0, g.player, px(g), pz(g), VILLAGE.ring);
  for (let k = 0; k < ONEBYONE.first; k++) { const s = besideHer(g, k ? 1.6 : -1.6, 1.6); invite(g, s[0]!, s[1]!, ONEBYONE.stays, village.much); }
}
/** A knock has landed: the next one comes out of the dark right beside whoever got it, and brings his fist with him. */
export function nextOne(g: Game) {
  if (village.until <= g.time) return;
  const t = namedOne(g), x = t >= 0 ? Transform.x[t]! : px(g), z = t >= 0 ? Transform.z[t]! : pz(g), from = Math.atan2(x - px(g), z - pz(g)), far = (t >= 0 ? Motion.radius[t]! : 0.4) + 0.75;
  let sx = px(g), sz = pz(g);
  for (let k = 0; k < 6; k++) { const a = from + (village.came & 1 ? 1 : -1) * (0.5 + k * 0.5), tx = x + Math.sin(a) * far, tz = z + Math.cos(a) * far; if (g.nav.free(tx, tz, 0.36) && g.nav.sight(x, z, tx, tz)) { sx = tx; sz = tz; break; } }
  village.came++;
  invite(g, sx, sz, ONEBYONE.stays, village.much);
  const n = collectCircle(g, Side.Mourner, x, z, ONEBYONE.radius), amount = ONEBYONE.damage * village.much * Fighter.power[g.player]!;
  for (let i = 0; i < n; i++) { const o = hits[i]!, dx = Transform.x[o]! - sx, dz = Transform.z[o]! - sz, d = Math.sqrt(dx * dx + dz * dz) || 1; if (strike(g, g.player, o, amount, 0, dx / d, dz / d, ONEBYONE.push) > 0 && !isBoss(Model.id[o]!)) stun(g, o, ONEBYONE.stun); }
  say(g, SkillId.WholeVillageWay, 1, g.player, sx, sz, ONEBYONE.radius, x - sx, z - sz);
}

// ------------------------------------------------------------------------------------------ every step

export function step2(g: Game, dt: number) {
  if (litter.until > 0) stepLitter(g);
  if (row.until > 0) stepRow(g, dt);
  if (village.until > 0 && g.time >= village.until) { village.until = 0; say(g, SkillId.WholeVillageWay, 2, g.player, px(g), pz(g), 1); }
  // Whatever ended the ride, he is not on it any more.
  if (saddle.on && P.act !== SkillId.BlackHorse) dismount(g);
  raise(g, saddle.on ? SADDLE.sits : litter.until > g.time ? CARRIED.high : 0, dt);
  if (saddle.ref !== 0) stepHorse2(g, dt);
}
