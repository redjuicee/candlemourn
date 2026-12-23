/**
 * What the five leave with her on the Night of the Notice, as long as she holds on to it (GIFTS in data/notice.ts), and that nobody goes out in that night:
 * somebody has her by the arm. damage.ts asks `borneIn` and `caught`; the rest hears of her blows, her skills and the finished and answers them.
 */
import type { EventReader } from '../../core/events.ts';
import { Ev, HitFlag } from '../../core/events.ts';
import { MAX_ENTITIES } from '../../core/ecs.ts';
import { Corpse, Fighter, Health, Model, Motion, Status, Transform } from '../components.ts';
import { damage, slow, spawnFighter } from '../damage.ts';
import { isBoss } from '../data/skills.ts';
import { GIFTS as G, Held, NOTICE as N, Room } from '../data/notice.ts';
import type { Game } from '../game.ts';
import { ClassId, ModelId, Side } from '../ids.ts';
import { kit } from '../player/state.ts';
import { Bar } from '../ids.ts';
import { collectCircle, hits } from '../systems/combat.ts';
import { notice, NoticeNews, wish } from './state.ts';

const STONES = G.stone.most, BEES = 24;
const stones = { ref: new Int32Array(STONES), till: new Float64Array(STONES), next: 0 }, bees = { ref: new Int32Array(BEES), at: new Float64Array(BEES) }, turned = new Float64Array(MAX_ENTITIES);
let news: EventReader | null = null, rang = 0, eatenAt = 0;

const mine = (cls: number) => notice.held[Held.Gift + cls] === 1;
function does(g: Game, cls: number, a: number, x: number, z: number, v: number, dx = 0, dz = 0) { const i = g.events.emit(Ev.Notice, a, cls, NoticeNews.Does, x, 0, z, v); g.events.dx[i] = dx; g.events.dz[i] = dz; }

export function resetGifts(g: Game) { news = g.events.reader(); stones.ref.fill(0); stones.next = 0; bees.ref.fill(0); turned.fill(0); rang = eatenAt = 0; } // alloc-ok: once, as it begins

/** What is left of a blow meant for her. */
export function borneIn(g: Game, amount: number): number {
  if (!mine(ClassId.Eater)) return amount;
  if (g.time > eatenAt) { eatenAt = g.time + 0.5; does(g, ClassId.Eater, g.player, Transform.x[g.player]!, Transform.z[g.player]!, amount * G.eaten); }
  return amount * (1 - G.eaten);
}
/** She would have gone out (damage.ts). Before the Keeping somebody has her by the arm; in it, it is over, and that is no failure. The rules see to the rest. */
export function caught(g: Game, e: number) {
  const last = notice.room === Room.Keeping;
  wish.fell = last ? 2 : 1;
  Health.hp[e] = last ? 1 : Health.max[e]! * N.up.share; Health.invuln[e] = last ? Infinity : g.time + N.up.peace;
}

/** Everybody round (x, z) but the one it began with: so much, and so hard away from there. */
function round(g: Game, x: number, z: number, r: number, much: number, push: number, not: number, slows: number, slowFor: number) {
  const p = g.player, n = collectCircle(g, Side.Mourner, x, z, r), amount = much * Fighter.power[p]!;
  for (let i = 0; i < n; i++) {
    const o = hits[i]!; if (slowFor > 0) slow(g, o, slows, slowFor); if (o === not) continue;
    const dx = Transform.x[o]! - x, dz = Transform.z[o]! - z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    damage(g, o, p, amount, HitFlag.Kind, dx / d, dz / d, push);
  }
}
function stone(g: Game, x: number, z: number) {
  if (g.time < stones.next) return;
  let at = 0; for (let i = 1; i < STONES; i++) if (stones.till[i]! < stones.till[at]!) at = i;
  if (stones.ref[at] !== 0 && g.time < stones.till[at]!) return;
  clear(g, at);
  const o = spawnFighter(g, ModelId.Headstone, Side.Mourner, x, z, g.rng.range(-0.4, 0.4), 1, G.stone.radius, 60); if (o < 0) return;
  Health.hp[o] = Health.max[o] = Health.max[g.player]! * G.stone.hp; Fighter.poise[o] = Fighter.poiseLeft[o] = 1e9; Motion.ghost[o] = 2;
  stones.ref[at] = g.world.ref(o); stones.till[at] = g.time + G.stone.life; stones.next = g.time + G.stone.every;
  does(g, ClassId.Sexton, o, x, z, G.stone.radius);
}
function clear(g: Game, i: number) { const o = stones.ref[i] ? g.world.deref(stones.ref[i]!) : -1; if (o >= 0 && !g.world.has(o, Corpse)) g.world.kill(o); stones.ref[i] = 0; }
/** The stones go back where they came from. */
export function clearGifts(g: Game) { for (let i = 0; i < STONES; i++) clear(g, i); bees.ref.fill(0); }
/** To the nearest few, and not to the same one twice. */
function swarm(g: Game, x: number, z: number) {
  const B = G.bees, n = collectCircle(g, Side.Mourner, x, z, B.reach);
  for (let k = 0; k < B.many && k < n; k++) {
    let best = -1, least = Infinity;
    for (let i = 0; i < n; i++) { const o = hits[i]!; if (o < 0) continue; const d = (Transform.x[o]! - x) ** 2 + (Transform.z[o]! - z) ** 2; if (d < least) { least = d; best = i; } }
    if (best < 0) return;
    const o = hits[best]!; hits[best] = -1;
    for (let i = 0; i < BEES; i++) if (bees.ref[i] === 0) { bees.ref[i] = g.world.ref(o); bees.at[i] = g.time + B.after + k * 0.05; break; }
    does(g, ClassId.Teller, o, x, z, B.reach, Transform.x[o]! - x, Transform.z[o]! - z);
  }
}

/** One step of all of them. */
export function stepGifts(g: Game) {
  const p = g.player, ev = g.events, r = news!; let bursts = 0;
  while (r.next()) {
    const i = r.i, t = ev.type[i], a = ev.a[i]!, b = ev.b[i]!, c = ev.c[i]!;
    if (t === Ev.Hit) {
      if (b !== p || a === p || a < 0 || !mine(ClassId.Ringer) || c & (HitFlag.Kind | HitFlag.Burn) || g.time < rang) continue;
      rang = g.time + G.rings.every; const x = ev.x[i]!, z = ev.z[i]!;
      does(g, ClassId.Ringer, a, x, z, G.rings.reach); round(g, x, z, G.rings.reach, G.rings.damage, 1.5, a, G.rings.slow, G.rings.slowFor);
    } else if (t === Ev.Death) {
      if (a < 0 || a === p || c === ModelId.Headstone || Fighter.side[a] !== Side.Dead) continue;
      const x = ev.x[i]!, z = ev.z[i]!;
      if (mine(ClassId.Mourner) && bursts++ < 6) { does(g, ClassId.Mourner, a, x, z, G.burst.reach); round(g, x, z, G.burst.reach, G.burst.damage, G.burst.push, a, 1, 0); }
      if (mine(ClassId.Sexton)) stone(g, x, z);
    } else if (t === Ev.Cast && a === p && mine(ClassId.Teller) && c !== kit.bar[Bar.Main] && c !== kit.bar[Bar.Drink]) swarm(g, Transform.x[p]!, Transform.z[p]!);
  }
  for (let i = 0; i < BEES; i++) {
    if (bees.ref[i] === 0 || g.time < bees.at[i]!) continue;
    const o = g.world.deref(bees.ref[i]!); bees.ref[i] = 0;
    if (o >= 0 && !g.world.has(o, Corpse)) damage(g, o, p, G.bees.damage * Fighter.power[p]!, HitFlag.Kind, 0, 1, 0);
  }
  for (let i = 0; i < STONES; i++) if (stones.ref[i] !== 0 && g.time >= stones.till[i]!) clear(g, i);
  if (mine(ClassId.Bidder) && g.tick % 6 === 0) {
    const B = G.back, x = Transform.x[p]!, z = Transform.z[p]!, n = collectCircle(g, Side.Mourner, x, z, B.reach); let any = false;
    for (let i = 0; i < n; i++) {
      const o = hits[i]!; if (g.time < turned[o]! || isBoss(Model.id[o]!) || Status.stunUntil[o]! > g.time) continue;
      turned[o] = g.time + B.every; any = true;
      const dx = Transform.x[o]! - x, dz = Transform.z[o]! - z, k = B.push / (Math.sqrt(dx * dx + dz * dz) || 1) / Math.max(0.6, Motion.mass[o]!);
      Motion.kx[o] = Motion.kx[o]! + dx * k; Motion.kz[o] = Motion.kz[o]! + dz * k; slow(g, o, B.slow, B.slowFor);
    }
    if (any) does(g, ClassId.Bidder, -1, x, z, B.reach);
  }
}
