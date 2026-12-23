/**
 * The four dead of the Round (docs/PLACES-5.md), and what they share: who walks arm in arm with whom, and which geese go together.
 * The Neighbours walk as one row and sweep the lane with it, until the middle one is hit hard or one is finished; then each looks for the
 * others. The Lamplighter sets small lights down. The Coalman swings a sack that gets lighter, and is empty in the end. The geese hiss, and go through.
 */
import { angleDelta, turn } from '../../core/math.ts';
import { MAX_ENTITIES, type Query } from '../../core/ecs.ts';
import { Ev } from '../../core/events.ts';
import { play } from '../anim.ts';
import { Anim, Brain, Corpse, Fighter, Health, Model, Motion, Transform } from '../components.ts';
import { ENEMIES, VIEW } from '../data/enemies.ts';
import { HABITS } from '../data/habits.ts';
import { COALMAN, GEESE, LAMPLIGHTER, NEIGHBOUR } from '../data/snowdead.ts';
import { HOLD } from '../data/weir.ts';
import type { Game } from '../game.ts';
import { Clip, ModelId, SkillId, TelegraphShape } from '../ids.ts';
import { melt } from '../systems/snow.ts';
import { attackPhase, beginAttack, interrupt, rested } from './attack.ts';
import { resetDark, stepDark } from './dark.ts';
import { backOff, comeCloser, keepOff } from './chandler.ts';
import { makesWay, wayInTheMiddle } from './habits.ts';
import { ctx, dropToken, enter, her, inView, Mind, S, takeToken } from './mind.ts';
import { dash, facePlayer, faceTravel, gait, halt, heading, pace, steer, towards, turnTo, wish } from './move.ts';
import { cancelStrikes, setPuddle, strike } from './strikes.ts';
import { hold, holding, mayHold, touchedHer } from './weir.ts';

const nSpec = ENEMIES[ModelId.Neighbour]!, lSpec = ENEMIES[ModelId.Lamplighter]!, cSpec = ENEMIES[ModelId.Coalman]!, gSpec = ENEMIES[ModelId.Goose]!;
let dead: Query | null = null;
const out = new Float32Array(2);

const ROWS = NEIGHBOUR.rows, WEDGES = GEESE.wedges, FULL = GEESE.most;
/**
 * The rows of Neighbours, for whoever draws them too. who: three handles from the left one on, n: how many (0: no row), x, z: the middle of it, rot: which way it
 * walks. `file`: one behind the other, because the way is narrow. `busy`: one of them is, so the others wait.
 */
export const rows = { who: new Int32Array(ROWS * 3), n: new Uint8Array(ROWS), x: new Float32Array(ROWS), z: new Float32Array(ROWS), rot: new Float32Array(ROWS), speed: new Float32Array(ROWS), file: new Uint8Array(ROWS), busy: new Uint8Array(ROWS), hp: new Float32Array(ROWS) };
/** Which place in its row one has; until when it is lost; whether it has been in a row tonight; whom it goes to. Its row is Mind.count - 1. */
const seat = new Uint8Array(MAX_ENTITIES), walked = new Uint8Array(MAX_ENTITIES), pal = new Int32Array(MAX_ENTITIES);
export const lostTill = new Float64Array(MAX_ENTITIES);

/** What a wedge of geese is doing. */
export const Wedge = { Form: 0, Hiss: 1, Run: 2, Upset: 3 } as const;
/** The wedges. who: five handles, the first in front. x, z, ux, uz, len: the run that is on the floor. at: since when it does this, until: for how long. */
export const wedges = { who: new Int32Array(WEDGES * FULL), n: new Uint8Array(WEDGES), phase: new Uint8Array(WEDGES), at: new Float64Array(WEDGES), until: new Float64Array(WEDGES), next: new Float64Array(WEDGES), x: new Float32Array(WEDGES), z: new Float32Array(WEDGES), ux: new Float32Array(WEDGES), uz: new Float32Array(WEDGES), len: new Float32Array(WEDGES) };
const shared = { run: 0, light: 0 };

export function resetSnow(g: Game) {
  dead = g.world.query(Brain);
  rows.n.fill(0); rows.who.fill(0); wedges.n.fill(0); wedges.who.fill(0); wedges.next.fill(0); seat.fill(0); walked.fill(0); pal.fill(0); lostTill.fill(0);
  shared.run = shared.light = 0;
  resetDark(g);
}

const alive = (g: Game, e: number) => e >= 0 && g.world.has(e, Brain) && !g.world.has(e, Corpse);

/** Once a step, before anybody thinks. */
export function stepSnow(g: Game) {
  for (let r = 0; r < ROWS; r++) if (rows.n[r]! > 0) row(g, r);
  for (let w = 0; w < WEDGES; w++) if (wedges.n[w]! > 0) wedge(g, w);
  stepDark(g, dead!);
}

/** One step of one of them. False when it is none of theirs. */
export function snowDead(g: Game, e: number): boolean {
  const k = Brain.kind[e]!;
  if (k === ModelId.Neighbour) neighbour(g, e);
  else if (k === ModelId.Goose) goose(g, e);
  else if (k === ModelId.Lamplighter) lamplighter(g, e);
  else if (k === ModelId.Coalman) coalman(g, e);
  else return false;
  return true;
}

// ------------------------------------------------------------------------------------ the Neighbours

/** How the row stands: where its middle is, whether anybody is held up, and whether they still have hold of each other. */
function row(g: Game, r: number) {
  const n = rows.n[r]!, b = r * 3;
  let x = 0, z = 0, busy = 0;
  for (let i = 0; i < n; i++) {
    const e = g.world.deref(rows.who[b + i]!);
    if (!alive(g, e)) { letGo(g, r, true); return; }
    const st = Brain.state[e]!;
    // Called off, or on the way home: they part as friends.
    if (st < S.Alert || st === S.Return || st === S.Calm || st === S.Errand || st === S.Chore) { letGo(g, r, false); return; }
    if ((st === S.Stagger || st === S.Stun) && (i === 1 || n < 3)) { letGo(g, r, true); return; }
    if (st !== S.Hunt) busy = 1;
    x += Transform.x[e]!; z += Transform.z[e]!;
  }
  const mid = g.world.deref(rows.who[b + 1]!), hp = Health.hp[mid]!;
  if (n === 3 && rows.hp[r]! - hp > Health.max[mid]! * NEIGHBOUR.hard) { letGo(g, r, true); return; }
  rows.hp[r] = hp; rows.x[r] = x / n; rows.z[r] = z / n; rows.busy[r] = busy;
}
/** They have lost hold of each other. `lost`: and each other. */
function letGo(g: Game, r: number, lost: boolean) {
  const n = rows.n[r]!, b = r * 3;
  rows.n[r] = 0;
  for (let i = 0; i < n; i++) {
    const e = g.world.deref(rows.who[b + i]!);
    rows.who[b + i] = 0;
    if (!alive(g, e)) continue;
    Mind.count[e] = 0; pal[e] = 0;
    if (!lost) continue;
    lostTill[e] = g.time + NEIGHBOUR.lost * (0.9 + Model.seed[e]! * 0.2);
    if (Brain.state[e] === S.Attack || Brain.state[e] === S.Hold) { interrupt(g, e); enter(e, S.Hunt); }
  }
}
/** Two of them, or one and a pair, arm in arm. */
function link(g: Game, e: number, o: number) {
  let r = Mind.count[o]! - 1;
  if (r < 0) {
    for (r = 0; r < ROWS && rows.n[r]! > 0; r++);
    if (r === ROWS) return;
    rows.n[r] = 1; rows.who[r * 3] = g.world.ref(o); rows.rot[r] = Math.atan2(ctx.px - Transform.x[o]!, ctx.pz - Transform.z[o]!); rows.speed[r] = 0; rows.file[r] = 0; rows.busy[r] = 1;
    Mind.count[o] = r + 1;
  }
  const b = r * 3, n = rows.n[r]!;
  if (n >= 3) return;
  rows.who[b + n] = g.world.ref(e); rows.n[r] = n + 1; Mind.count[e] = r + 1; pal[e] = pal[o] = 0; walked[e] = walked[o] = 1;
  // From left to right as they stand.
  const ax = Math.cos(rows.rot[r]!), az = -Math.sin(rows.rot[r]!);
  for (let i = 1; i <= n; i++) for (let k = i; k > 0; k--) {
    const p = g.world.deref(rows.who[b + k]!), q = g.world.deref(rows.who[b + k - 1]!);
    if ((Transform.x[p]! - Transform.x[q]!) * ax + (Transform.z[p]! - Transform.z[q]!) * az >= 0) break;
    const h = rows.who[b + k]!; rows.who[b + k] = rows.who[b + k - 1]!; rows.who[b + k - 1] = h;
  }
  let x = 0, z = 0;
  for (let i = 0; i <= n; i++) { const m = g.world.deref(rows.who[b + i]!); seat[m] = i; x += Transform.x[m]!; z += Transform.z[m]!; }
  rows.x[r] = x / (n + 1); rows.z[r] = z / (n + 1); rows.hp[r] = Health.hp[g.world.deref(rows.who[b + 1]!)]!;
}

/** Neighbour. cd0 of the first of the row: the next sweep; cd1: what one does alone. */
function neighbour(g: Game, e: number) {
  const st = Brain.state[e]!, r = Mind.count[e]! - 1;
  if (st === S.Hold) return holdingHer(g, e);
  if (r < 0) return alone(g, e);
  if (st === S.Attack) return sweeping(g, e, r);
  if (seat[e] === 0) lead(g, e, r);
  if (Brain.state[e] !== S.Attack) march(g, e, r);
}

/** The sweep that leaves the middle out (data/habits.ts). */
const WAY = { ...nSpec.attack, windup: HABITS.after.warn, recover: HABITS.after.recover };
/** The first of the row looks where they are going, and says when. */
function lead(g: Game, e: number, r: number) {
  const cx = rows.x[r]!, cz = rows.z[r]!, dx = ctx.px - cx, dz = ctx.pz - cz, d = Math.max(0.01, Math.sqrt(dx * dx + dz * dz)), n = rows.n[r]!;
  let hx = dx / d, hz = dz / d;
  if (!Mind.direct[e]) { const w = g.nav.flow(cx, cz, out); if (w >= 0 && (out[0] !== 0 || out[1] !== 0)) { hx = out[0]!; hz = out[1]!; } }
  const rot = turn(rows.rot[r]!, Math.atan2(hx, hz), NEIGHBOUR.turn * (rows.busy[r] ? 0.3 : 1) * (Mind.direct[e] ? 1 : 2) * ctx.dt), off = Math.abs(angleDelta(rot, Math.atan2(hx, hz)));
  rows.rot[r] = rot;
  const near = Mind.direct[e] === 1 && d < NEIGHBOUR.near;
  rows.speed[r] = rows.busy[r] || near || ctx.playerDead ? 0 : nSpec.run * pace(e) * Math.max(0.1, 1 - off * 0.9);
  if ((g.tick + r) % 6 === 0) {
    // Three abreast does not go through every gate.
    const wide = NEIGHBOUR.apart * (n - 1) * 0.5, ax = Math.cos(rot) * wide, az = -Math.sin(rot) * wide, fx = cx + Math.sin(rot) * 0.6, fz = cz + Math.cos(rot) * 0.6;
    rows.file[r] = g.nav.lineClear(fx - ax, fz - az, fx + ax, fz + az, 0.36) ? 0 : 1;
  }
  if (rows.busy[r] || rows.file[r] || !Mind.direct[e] || ctx.playerDead || d > NEIGHBOUR.from || off > 0.4 || !inView(e) || (ctx.time < Brain.cd0[e]! && !ctx.lull) || !takeToken(e)) return;
  const open = makesWay(g, n), a = open ? WAY : nSpec.attack, ux = Math.sin(rot), uz = Math.cos(rot);
  for (let i = 0; i < n; i++) { const m = g.world.deref(rows.who[r * 3 + i]!); Transform.rot[m] = rot; Brain.combo[m] = open ? 1 : 0; beginAttack(m, open && i === 1 ? Clip.alert : Clip.attack, a, SkillId.NeighbourSweep); }
  if (open) wayInTheMiddle(g, e, cx, cz, ux, uz);
  else strike(g, e, SkillId.NeighbourSweep, TelegraphShape.Line, cx, cz, ux, uz, a.reach, a.spread * n / 3, a.windup, a.damage, a.push, true);
  Brain.aimX[e] = cx; Brain.aimZ[e] = cz;
  const rest = rested(g, e, a) + a.windup + a.recover;
  for (let i = 0; i < n; i++) Brain.cd0[g.world.deref(rows.who[r * 3 + i]!)] = rest;
}
/** To its place in the row, and on with the others. */
function march(g: Game, e: number, r: number) {
  const n = rows.n[r]!, rot = rows.rot[r]!, fx = Math.sin(rot), fz = Math.cos(rot), at = (seat[e]! - (n - 1) * 0.5) * NEIGHBOUR.apart, v = rows.speed[r]!;
  const file = rows.file[r] === 1, sx = rows.x[r]! + (file ? -fx * at : fz * at), sz = rows.z[r]! + (file ? -fz * at : -fx * at);
  let vx = fx * v + (sx - Transform.x[e]!) * 5, vz = fz * v + (sz - Transform.z[e]!) * 5;
  const l = Math.sqrt(vx * vx + vz * vz), most = nSpec.run * 1.6;
  if (l > most) { vx *= most / l; vz *= most / l; }
  if (l < 0.12) { vx = 0; vz = 0; }
  const k = Math.min(1, ctx.dt * 14);
  Mind.vx[e] = Mind.vx[e]! + (vx - Mind.vx[e]!) * k; Mind.vz[e] = Mind.vz[e]! + (vz - Mind.vz[e]!) * k;
  Motion.vx[e] = Mind.vx[e]!; Motion.vz[e] = Mind.vz[e]!;
  turnTo(e, rot); gait(e);
}
function sweeping(g: Game, e: number, r: number) {
  const phase = attackPhase(e), left = Mind.hitAt[e]! - ctx.time, rot = rows.rot[r]!;
  // One step into it, all together.
  if (phase === 0 && left < 0.22) dash(e, Math.sin(rot), Math.cos(rot), 2.4); else halt(e, 16);
  if (phase === 1 && seat[e] === 0 && rows.n[r] === 3 && Brain.combo[e] === 0 && ctx.target === her.e && touchedHer(e)) {
    const across = Math.abs((her.x - Brain.aimX[e]!) * Math.cos(rot) - (her.z - Brain.aimZ[e]!) * Math.sin(rot)), m = g.world.deref(rows.who[r * 3 + 1]!);
    if (across < NEIGHBOUR.middle && alive(g, m) && mayHold() && hold(g, m)) { Mind.landed[m] = 1; enter(m, S.Hold, 0); Motion.kx[her.e] = 0; Motion.kz[her.e] = 0; }
  }
  if (phase === 3) enter(e, S.Hunt);
}
/** Has her by the arm, and is only seeing her home. */
function holdingHer(g: Game, e: number) {
  if (!holding(g, e)) { enter(e, S.Hunt); return; }
  Brain.timer[e] = Brain.timer[e]! + ctx.dt;
  if (Brain.timer[e]! > 0.15 && Anim.clip[e] !== Clip.stuck) play(e, Clip.stuck, 1, 0.1, true);
  const dx = her.x - Transform.x[e]!, dz = her.z - Transform.z[e]!, d = Math.max(0.01, Math.sqrt(dx * dx + dz * dz));
  if (d > HOLD.near + 0.08) dash(e, dx / d, dz / d, Math.min(HOLD.drag, (d - HOLD.near) * 9)); else halt(e, 20);
  facePlayer(e, 1.6);
}

/** Without the others. First it only turns round and looks; then it goes to whoever it has seen; and when there is nobody left, it wants your arm. */
function alone(g: Game, e: number) {
  if (Brain.state[e] === S.Attack) { halt(e, 14); if (attackPhase(e) === 3) enter(e, S.Hunt); return; }
  const lost = ctx.time < lostTill[e]!;
  if ((g.tick + e) % 6 === 0) look(g, e, lost);
  const o = g.world.deref(pal[e]!), known = pal[e] !== 0 && alive(g, o);
  if (lost) {
    if (known) { const dx = Transform.x[o]! - Transform.x[e]!, dz = Transform.z[o]! - Transform.z[e]!, d = Math.max(0.01, Math.sqrt(dx * dx + dz * dz)); wish[0] = dx / d; wish[1] = dz / d; wish[2] = d > 1.2 ? nSpec.run * NEIGHBOUR.slow : 0; }
    else { wish[0] = 0; wish[1] = 0; wish[2] = 0; }
    wish[3] = 6; wish[4] = 0.2; steer(g, e);
    Transform.rot[e] = turn(Transform.rot[e]!, Transform.rot[e]! + Mind.side[e]! * 1.2, 2.2 * ctx.dt);
    play(e, Clip.circle, 1, 0.15, true); Anim.rate[e] = 1;
    return;
  }
  if (known) {
    const dx = Transform.x[o]! - Transform.x[e]!, dz = Transform.z[o]! - Transform.z[e]!, d = Math.max(0.01, Math.sqrt(dx * dx + dz * dz));
    if (d < (walked[e] ? NEIGHBOUR.links : NEIGHBOUR.first) || (Mind.count[o]! > 0 && (rows.x[Mind.count[o]! - 1]! - Transform.x[e]!) ** 2 + (rows.z[Mind.count[o]! - 1]! - Transform.z[e]!) ** 2 < NEIGHBOUR.links * NEIGHBOUR.links * 1.6)) { link(g, e, o); return; }
    if (Mind.dist[e]! > 1.9 || !Mind.direct[e]) { wish[0] = dx / d; wish[1] = dz / d; wish[2] = nSpec.run * 1.2; wish[3] = 12; wish[4] = 0; steer(g, e); faceTravel(e); gait(e); return; }
  }
  const a = nSpec.attack2, d = Mind.dist[e]!;
  if (Mind.direct[e] && d < a.reach - 0.25 && inView(e) && ctx.time > Brain.cd1[e]! && Math.abs(angleDelta(Transform.rot[e]!, Math.atan2(ctx.px - Transform.x[e]!, ctx.pz - Transform.z[e]!))) < 0.4 && takeToken(e)) {
    beginAttack(e, Clip.reach, a, SkillId.NeighbourHold);
    strike(g, e, SkillId.NeighbourHold, TelegraphShape.Cone, Transform.x[e]!, Transform.z[e]!, Brain.aimX[e]!, Brain.aimZ[e]!, a.reach, a.spread, a.windup, a.damage, a.push, true);
    Brain.cd1[e] = rested(g, e, a) + a.windup + a.recover;
    return;
  }
  towards(g, e, 0);
  wish[0] = heading.x; wish[1] = heading.z; wish[2] = Mind.direct[e] && d < 1.2 ? 0 : nSpec.run * 0.85; wish[3] = 8; wish[4] = 0.28; steer(g, e);
  if (Mind.direct[e] && d < 5) facePlayer(e); else faceTravel(e);
  gait(e);
}
/** The nearest one who has nobody either, or a pair with an arm free. While it is lost itself it only looks for company. */
function look(g: Game, e: number, lost: boolean) {
  const q = dead!, x = Transform.x[e]!, z = Transform.z[e]!;
  let best = NEIGHBOUR.looks * NEIGHBOUR.looks, who = 0;
  for (let i = 0; i < q.count; i++) {
    const o = q.ids[i]!;
    if (o === e || Brain.kind[o] !== ModelId.Neighbour || Brain.state[o]! < S.Hunt || Brain.state[o] === S.Return || g.world.has(o, Corpse)) continue;
    const r = Mind.count[o]! - 1;
    if (r >= 0 ? rows.n[r] !== 2 : !lost && ctx.time < lostTill[o]!) continue;
    const d = (Transform.x[o]! - x) ** 2 + (Transform.z[o]! - z) ** 2;
    if (d < best && g.nav.lineClear(x, z, Transform.x[o]!, Transform.z[o]!, 0.3)) { best = d; who = g.world.ref(o); }
  }
  pal[e] = who;
}

// ------------------------------------------------------------------------------------ the Lamplighter

/** Lamplighter. cd0: next light, cd1: next poke, cd2: when he may back off again, aimX/aimZ: where the light goes. */
function lamplighter(g: Game, e: number) {
  const st = Brain.state[e]!, d = Mind.dist[e]!;
  if (st === S.Attack) {
    halt(e, 12);
    const phase = attackPhase(e);
    if (phase === 0 && Mind.skill[e] === SkillId.LampLight) facePlayer(e, 0.6);
    if (phase === 1 && Mind.skill[e] === SkillId.LampLight) melt(Brain.aimX[e]!, Brain.aimZ[e]!, LAMPLIGHTER.melts);
    if (phase === 3) enter(e, S.Hunt);
    return;
  }
  if (st === S.Flee) return backOff(g, e, lSpec, LAMPLIGHTER.near + 0.5, LAMPLIGHTER.backRest);
  if ((!Mind.direct[e] && !Mind.sees[e]) || d > LAMPLIGHTER.max || !inView(e)) return comeCloser(g, e, lSpec);
  if (!ctx.playerDead) {
    if (Mind.direct[e] && d < lSpec.attack2.reach - 0.5 && ctx.time > Brain.cd1[e]! && takeToken(e)) {
      const a = lSpec.attack2;
      facePlayer(e, 8);
      beginAttack(e, Clip.attack2, a, SkillId.LampPoke);
      const l = Math.max(0.01, d); Brain.aimX[e] = (ctx.px - Transform.x[e]!) / l; Brain.aimZ[e] = (ctx.pz - Transform.z[e]!) / l; Transform.rot[e] = Math.atan2(Brain.aimX[e]!, Brain.aimZ[e]!);
      strike(g, e, SkillId.LampPoke, TelegraphShape.Line, Transform.x[e]!, Transform.z[e]!, Brain.aimX[e]!, Brain.aimZ[e]!, a.reach, a.spread, a.windup, a.damage, a.push, true);
      Brain.cd1[e] = rested(g, e, a) + a.windup;
      return;
    }
    if (d < LAMPLIGHTER.backAt && ctx.time > Brain.cd2[e]!) {
      enter(e, S.Flee, LAMPLIGHTER.backFor);
      Mind.turnAt[e] = 0; Mind.heading[e] = Math.atan2(Transform.x[e]! - ctx.px, Transform.z[e]! - ctx.pz);
      return;
    }
    if (ctx.time > Brain.cd0[e]! && ctx.time > shared.light && Mind.sees[e]) {
      const a = lSpec.attack, ahead = g.rng.chance(LAMPLIGHTER.leads) ? LAMPLIGHTER.lead * a.windup : 0;
      facePlayer(e, 4);
      beginAttack(e, Clip.attack, a, SkillId.LampLight);
      let x = ctx.px + ctx.pvx * ahead, z = ctx.pz + ctx.pvz * ahead;
      if (!g.nav.free(x, z, 0.3)) { x = ctx.px; z = ctx.pz; }
      Brain.aimX[e] = x; Brain.aimZ[e] = z;
      setPuddle(strike(g, e, SkillId.LampLight, TelegraphShape.Circle, x, z, 0, 0, a.reach, 0, a.windup, a.damage, a.push, true), LAMPLIGHTER.burns, LAMPLIGHTER.dps * Fighter.power[e]!, LAMPLIGHTER.radius);
      Brain.cd0[e] = rested(g, e, a) + a.windup; shared.light = ctx.time + LAMPLIGHTER.gap;
      return;
    }
  }
  keepOff(g, e, lSpec, LAMPLIGHTER.near, LAMPLIGHTER.far);
}

// ------------------------------------------------------------------------------------ the Coalman

/** The three swings of one sack: the first with both arms, the others quicker. */
const SWINGS = COALMAN.windups.map((windup, i) => ({ ...cSpec.attack, windup, contact: i === 0 ? cSpec.attack.contact : 0.75 }));
/** Coalman. cd0: next swing, combo: how many the sack has given already. */
function coalman(g: Game, e: number) {
  const st = Brain.state[e]!, d = Mind.dist[e]!;
  if (st === S.Stuck) {
    halt(e);
    Brain.timer[e] = Brain.timer[e]! - ctx.dt;
    if (Brain.timer[e]! > 0) return;
    // Snow does as well.
    Health.armor[e] = cSpec.armor; Brain.combo[e] = 0;
    beginAttack(e, Clip.summon, cSpec.attack2, SkillId.CoalEmber);
    return;
  }
  if (st === S.Attack) return swinging(g, e);
  towards(g, e, 0);
  const open = Mind.direct[e] === 1, near = open && d < COALMAN.standOff, quick = cSpec.run * COALMAN.lighter ** Brain.combo[e]!;
  wish[0] = heading.x; wish[1] = heading.z; wish[2] = near ? 0 : Math.min(quick, open ? 0.3 + (heading.left - COALMAN.standOff) * 2 : quick); wish[3] = 6; wish[4] = 0.35; steer(g, e);
  if (d < 6 && open) facePlayer(e); else faceTravel(e);
  gait(e);
  const a = SWINGS[Math.min(2, Brain.combo[e]!)]!;
  if (!open || ctx.playerDead || !inView(e) || ctx.time < Brain.cd0[e]! || d > COALMAN.ahead + a.reach - 0.5 || Math.abs(angleDelta(Transform.rot[e]!, Math.atan2(ctx.px - Transform.x[e]!, ctx.pz - Transform.z[e]!))) > 0.4 || !takeToken(e)) return;
  beginAttack(e, Brain.combo[e] === 0 ? Clip.attack : Clip.attack2, a, SkillId.CoalSack);
  strike(g, e, SkillId.CoalSack, TelegraphShape.Circle, sackX(e), sackZ(e), Brain.aimX[e]!, Brain.aimZ[e]!, a.reach, 0, a.windup, a.damage, a.push, true);
  Brain.cd0[e] = rested(g, e, a) + a.windup;
}
const sackX = (e: number) => Transform.x[e]! + Brain.aimX[e]! * COALMAN.ahead, sackZ = (e: number) => Transform.z[e]! + Brain.aimZ[e]! * COALMAN.ahead;
function swinging(g: Game, e: number) {
  const phase = attackPhase(e);
  halt(e);
  if (phase === 1 && Mind.skill[e] === SkillId.CoalSack) {
    const x = sackX(e), z = sackZ(e), k = g.events.emit(Ev.Shake, e, -1, 0, x, 0, z, 0.4);
    g.events.w[k] = 0.3;
    melt(x, z, cSpec.attack.reach);
    // What was in it rolls on, the way he swung.
    const first = Math.atan2(Brain.aimX[e]!, Brain.aimZ[e]!) + g.rng.range(-0.5, 0.5);
    for (let i = 0; i < COALMAN.coals; i++) {
      const to = first + (i - (COALMAN.coals - 1) / 2) * 1.5, cx = x + Math.sin(to) * COALMAN.roll, cz = z + Math.cos(to) * COALMAN.roll;
      if (!g.nav.free(cx, cz, 0.3)) continue;
      setPuddle(strike(g, e, SkillId.CoalEmber, TelegraphShape.Circle, cx, cz, 0, 0, COALMAN.radius, 0, 0.6, 5, 0, false), COALMAN.glow, COALMAN.dps * Fighter.power[e]!, COALMAN.radius);
      melt(cx, cz, COALMAN.melts);
    }
    Brain.combo[e] = Brain.combo[e]! + 1;
    if (Brain.combo[e]! >= COALMAN.swings) { enter(e, S.Stuck, COALMAN.empty); Health.armor[e] = 0; play(e, Clip.stuck, 1, 0.15, true); return; }
  }
  if (phase === 3) enter(e, S.Hunt);
}

// ------------------------------------------------------------------------------------------ the geese

/** How a wedge stands: who is left of it, and whether what is on the floor still comes. */
function wedge(g: Game, w: number) {
  const b = w * FULL, W = wedges;
  let n = W.n[w]!, gone = false, off = false;
  for (let i = 0; i < n; i++) {
    const e = g.world.deref(W.who[b + i]!), st = alive(g, e) ? Brain.state[e]! : -1;
    if (st >= S.Hunt && st !== S.Return && st !== S.Calm && st !== S.Errand && st !== S.Chore) { if (W.phase[w] === Wedge.Hiss && i === 0 && st !== S.Attack) off = true; continue; }
    if (st < 0) gone = true;
    // The rest move up.
    for (let k = i; k < n - 1; k++) W.who[b + k] = W.who[b + k + 1]!;
    W.who[b + n - 1] = 0; n--; i--;
    if (st >= 0) Mind.count[e] = 0;
    if (W.phase[w] === Wedge.Hiss || W.phase[w] === Wedge.Run) off = true;
  }
  W.n[w] = n;
  if (n === 0) return;
  if (gone || off) { stop(g, w); W.phase[w] = gone ? Wedge.Upset : Wedge.Form; W.at[w] = g.time; W.until[w] = g.time + GEESE.upset; W.next[w] = g.time + (gone ? GEESE.upset + 0.8 : 1.2); return; }
  const first = g.world.deref(W.who[b]!);
  if (W.phase[w] === Wedge.Hiss && g.time >= W.until[w]!) { W.phase[w] = Wedge.Run; W.at[w] = g.time; W.until[w] = g.time + W.len[w]! / GEESE.speed + 0.25; }
  else if (W.phase[w] === Wedge.Run) {
    // Once is enough.
    if (touchedHer(first)) cancelStrikes(g, first);
    if (g.time >= W.until[w]!) { const rest = rested(g, first, gSpec.attack); stop(g, w); W.phase[w] = Wedge.Form; W.at[w] = g.time; W.next[w] = rest; }
  } else if (W.phase[w] === Wedge.Upset && g.time >= W.until[w]!) { W.phase[w] = Wedge.Form; W.at[w] = g.time; }
}
/** Whatever they were at, they are not at it now. */
function stop(g: Game, w: number) {
  for (let i = 0; i < wedges.n[w]!; i++) {
    const e = g.world.deref(wedges.who[w * FULL + i]!);
    if (e < 0) continue;
    cancelStrikes(g, e); dropToken(e); Motion.ghost[e] = 0;
    if (Brain.state[e] === S.Attack) enter(e, S.Hunt);
  }
}
/** Falls in with the nearest wedge that has room, or begins one. */
function fallIn(g: Game, e: number) {
  let best = 81, at = -1, free = -1;
  for (let w = 0; w < WEDGES; w++) {
    if (wedges.n[w] === 0) { if (free < 0) free = w; continue; }
    if (wedges.n[w]! >= FULL || wedges.phase[w] !== Wedge.Form) continue;
    const o = g.world.deref(wedges.who[w * FULL]!), d = (Transform.x[o]! - Transform.x[e]!) ** 2 + (Transform.z[o]! - Transform.z[e]!) ** 2;
    if (d < best) { best = d; at = w; }
  }
  if (at < 0) { if (free < 0) return false; at = free; wedges.n[at] = 0; wedges.phase[at] = Wedge.Form; wedges.at[at] = g.time; wedges.next[at] = g.time + g.rng.range(0.8, 2); }
  wedges.who[at * FULL + wedges.n[at]!] = g.world.ref(e); wedges.n[at] = wedges.n[at]! + 1; Mind.count[e] = at + 1;
  return true;
}
function placeIn(g: Game, w: number, e: number) { const me = g.world.ref(e); for (let i = 0; i < wedges.n[w]!; i++) if (wedges.who[w * FULL + i] === me) return i; return -1; }

/** Goose. heading: which way it runs when nobody knows. */
function goose(g: Game, e: number) {
  let w = Mind.count[e]! - 1, i = w < 0 ? -1 : placeIn(g, w, e);
  if (i < 0) { Mind.count[e] = 0; if (Brain.state[e] === S.Attack) { Motion.ghost[e] = 0; dropToken(e); enter(e, S.Hunt); } if (!fallIn(g, e)) { halt(e); gait(e); return; } w = Mind.count[e]! - 1; i = wedges.n[w]! - 1; }
  const W = wedges, phase = W.phase[w]!;
  if (phase === Wedge.Upset) {
    Mind.heading[e] = Mind.heading[e]! + Mind.side[e]! * (2.2 + Model.seed[e]! * 1.6) * ctx.dt;
    wish[0] = Math.sin(Mind.heading[e]!); wish[1] = Math.cos(Mind.heading[e]!); wish[2] = GEESE.circles; wish[3] = 24; wish[4] = 0.3; steer(g, e);
    faceTravel(e, 1.4); play(e, Clip.circle, 1, 0.1, true); Anim.rate[e] = 1;
    return;
  }
  if (phase === Wedge.Hiss) {
    halt(e, 14); turnTo(e, Math.atan2(W.ux[w]!, W.uz[w]!), 1.5);
    if (Brain.state[e] === S.Attack && Anim.clip[e] !== Clip.alert) play(e, Clip.alert, gSpec.attack.contact / gSpec.attack.windup, 0.08, false, true);
    return;
  }
  if (phase === Wedge.Run) {
    const gone = (Transform.x[e]! - W.x[w]!) * W.ux[w]! + (Transform.z[e]! - W.z[w]!) * W.uz[w]!;
    if (gone < W.len[w]! && Brain.state[e] === S.Attack) { Motion.ghost[e] = 1; dash(e, W.ux[w]!, W.uz[w]!, GEESE.speed); Transform.rot[e] = Math.atan2(W.ux[w]!, W.uz[w]!); play(e, Clip.run, 1.5, 0.06, true); }
    else { Motion.ghost[e] = 0; halt(e, 12); gait(e); }
    return;
  }
  if (Brain.state[e] === S.Attack) enter(e, S.Hunt);
  const first = g.world.deref(W.who[w * FULL]!);
  if (i === 0) {
    if (ready(g, e, w)) { runNow(g, e, w); return; }
    // In front of her, as far off as shows; less of the floor shows towards the camera.
    const d = Mind.dist[e]!, bx = (Transform.x[e]! - ctx.px) / Math.max(0.01, d), bz = (Transform.z[e]! - ctx.pz) / Math.max(0.01, d), down = (bx + bz) * Math.SQRT1_2;
    const far = Math.min((GEESE.form0 + GEESE.form1) / 2, down > 0.05 ? (VIEW.near - 0.7) / down : 99);
    if (!Mind.direct[e] || d > GEESE.form1 + 1) { towards(g, e, 0); wish[2] = gSpec.run * 0.75; }
    else { const s = Math.min(1, Math.abs(far - d)); heading.x = far > d ? bx : -bx; heading.z = far > d ? bz : -bz; wish[2] = s < 0.25 ? 0 : gSpec.run * 0.6 * s; }
    wish[0] = heading.x; wish[1] = heading.z; wish[3] = 18; wish[4] = 0.3; steer(g, e);
  } else {
    const ex = Transform.x[first]!, ez = Transform.z[first]!, l = Math.max(0.01, Mind.dist[first]!), fx = (ctx.px - ex) / l, fz = (ctx.pz - ez) / l, back = Math.ceil(i / 2), side = i & 1 ? 1 : -1;
    const tx = ex - fx * back * 0.75 + fz * side * back * 0.6, tz = ez - fz * back * 0.75 - fx * side * back * 0.6, dx = tx - Transform.x[e]!, dz = tz - Transform.z[e]!, d = Math.max(0.01, Math.sqrt(dx * dx + dz * dz));
    if (d > 5 && !g.nav.lineClear(Transform.x[e]!, Transform.z[e]!, tx, tz, 0.3)) towards(g, e, 0); else { heading.x = dx / d; heading.z = dz / d; }
    wish[0] = heading.x; wish[1] = heading.z; wish[2] = d < 0.15 ? 0 : Math.min(gSpec.run, d * 4); wish[3] = 26; wish[4] = 0.05; steer(g, e);
  }
  if (Mind.direct[e] && Mind.dist[e]! < 10 && Mind.vx[e]! ** 2 + Mind.vz[e]! ** 2 < 9) facePlayer(e); else faceTravel(e);
  gait(e);
}
/** Whether they go now: in line, in the picture, rested, and with room to run. */
function ready(g: Game, e: number, w: number): boolean {
  const W = wedges, d = Mind.dist[e]!;
  if (ctx.playerDead || ctx.time < W.next[w]! || ctx.time < shared.run || !Mind.direct[e] || d < GEESE.form0 - 1.2 || d > GEESE.form1 || !inView(e) || Brain.state[e] !== S.Hunt) return false;
  if (ctx.time < W.at[w]! + GEESE.gather * 3) for (let i = 1; i < W.n[w]!; i++) { const o = g.world.deref(W.who[w * FULL + i]!); if ((Transform.x[o]! - Transform.x[e]!) ** 2 + (Transform.z[o]! - Transform.z[e]!) ** 2 > 6) return false; }
  return takeToken(e);
}
function runNow(g: Game, e: number, w: number) {
  const W = wedges, a = gSpec.attack, n = W.n[w]!, x = Transform.x[e]!, z = Transform.z[e]!, d = Math.max(0.01, Mind.dist[e]!), ux = (ctx.px - x) / d, uz = (ctx.pz - z) / d;
  let len = a.reach;
  while (len > 4 && !g.nav.lineClear(x, z, x + ux * len, z + uz * len, 0.4)) len -= 0.8;
  W.x[w] = x; W.z[w] = z; W.ux[w] = ux; W.uz[w] = uz; W.len[w] = len; W.phase[w] = Wedge.Hiss; W.at[w] = ctx.time; W.until[w] = ctx.time + a.windup;
  shared.run = ctx.time + a.windup + len / GEESE.speed + GEESE.peace;
  const run = len / GEESE.speed, one = len / GEESE.pieces;
  for (let i = 0; i < n; i++) {
    const m = g.world.deref(W.who[w * FULL + i]!);
    if (Brain.state[m] !== S.Hunt) continue;
    enter(m, S.Attack); Mind.skill[m] = SkillId.GeeseRun; Mind.landed[m] = 0; Mind.hitAt[m] = ctx.time + a.windup + run; Mind.endAt[m] = Mind.hitAt[m]! + a.recover;
    play(m, Clip.alert, a.contact / a.windup, 0.08, false, true);
  }
  for (let k = 0; k < GEESE.pieces; k++) strike(g, e, SkillId.GeeseRun, TelegraphShape.Line, x + ux * one * k, z + uz * one * k, ux, uz, one, a.spread * (n > 3 ? 1 : n > 1 ? 0.75 : 0.45), a.windup + (k + 0.5) * one / GEESE.speed, a.damage, a.push, true);
}
