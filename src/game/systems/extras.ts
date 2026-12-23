/**
 * What there is to be done in the rooms that are only there on some nights (docs/ROOMS.md, "Rooms one has not seen"; numbers in data/extras.ts).
 * One thing in each, once: F beside it, or a click on it.
 *
 *   infirmary  a draught through the room every few seconds, which has some of her flame and pushes; the shutter stops it, and a warm room heals
 *   loft       a year of candles comes down on whoever stands under them
 *   eel house  the baskets are opened, and everybody slides
 *   lock house the top water goes through the room and out of the door, and takes along whoever is in the way
 *   threshing  the chaff goes up, with whoever is threshing in it, or stands too near
 *   well       a drink of cold water, and the reapers who were waiting for theirs wake
 *   map room   on all five places on the floor, one after the other in any order: the round trip is paid
 *   harmonium  everybody sits down for the hymn
 *   font       the ice cracks: everybody lies on the floor of the chapel, and there is water under it
 *   woodshed   the peg is drawn, and the logs roll out of the door
 *
 * Ev.Room says so: a she, b which of `extras`, c News, x/z where, dx/dz the way out of the room, v how many it did something to.
 */
import type { Query } from '../../core/ecs.ts';
import { Ev, HitFlag } from '../../core/events.ts';
import { Brain, Corpse, Fighter, Health, Transform } from '../components.ts';
import { damage, slow, stun } from '../damage.ts';
import { EXTRA as K, Extra, MARKS, PER_PLACE } from '../data/extras.ts';
import { sitDown, wakePack } from '../enemies/index.ts';
import { isBig } from '../foes.ts';
import { Button, type Game, type System } from '../game.ts';
import { Side } from '../ids.ts';
import { gainFlame } from '../player/state.ts';
import { count } from '../register.ts';
import { shake, strike } from './combat.ts';
import { pay } from './trade.ts';

/** `c` of Ev.Room. Done: she has done it. Over: what it set going is over. Warn: the draught is coming. Gust: it is here. Mark: she stands on a place of the map (`v` which). In: she comes in for the first time. */
export const RoomNews = { Done: 0, Over: 1, Warn: 2, Gust: 3, Mark: 4, In: 5, Lands: 6 } as const;
const MOST = PER_PLACE;
/**
 * For whoever shows them. x, z: the middle of the room. ux, uz: the way out of it, sx, sz: along its own x. ax, az: where it is done.
 * at: when it was done, or -1. front: how far the water or the logs have come from the back wall, -1 when they have not. gust: when the draught last began. marks: the places she has stood on, as bits.
 */
export const extras = {
  count: 0, kind: new Uint8Array(MOST), x: new Float32Array(MOST), z: new Float32Array(MOST), ux: new Float32Array(MOST), uz: new Float32Array(MOST), sx: new Float32Array(MOST), sz: new Float32Array(MOST),
  ax: new Float32Array(MOST), az: new Float32Array(MOST), at: new Float64Array(MOST), front: new Float32Array(MOST), gust: new Float64Array(MOST), marks: new Uint8Array(MOST), seen: new Uint8Array(MOST), on: -1,
};
const X = extras, ticked = new Float64Array(MOST), landed = new Uint8Array(MOST);
/** Whom the water or the logs have had already. */
const had = new Set<number>();
let brains: Query, asked = false, held = false;

export const toDo = (i: number) => X.at[i]! < 0 && X.kind[i] !== Extra.Maps;
export function extraAt(g: Game, reach: number = K.reach): number {
  const x = Transform.x[g.player]!, z = Transform.z[g.player]!;
  for (let i = 0; i < X.count; i++) if ((X.ax[i]! - x) ** 2 + (X.az[i]! - z) ** 2 < reach * reach) return i;
  return -1;
}
/** Metres along the room's own x and z, from its middle. */
const across = (i: number, x: number, z: number) => (x - X.x[i]!) * X.sx[i]! + (z - X.z[i]!) * X.sz[i]!;
const out = (i: number, x: number, z: number) => (x - X.x[i]!) * X.ux[i]! + (z - X.z[i]!) * X.uz[i]!;
const within = (i: number, x: number, z: number, more = 0) => Math.abs(across(i, x, z)) < 4 + more && Math.abs(out(i, x, z)) < 4 + more;

function say(g: Game, i: number, news: number, v = 0) {
  const k = g.events.emit(Ev.Room, g.player, i, news, X.ax[i], 1, X.az[i], v);
  g.events.dx[k] = X.ux[i]!; g.events.dz[k] = X.uz[i]!;
}
function heal(g: Game, share: number) {
  const p = g.player, got = Math.min(Health.max[p]! - Health.hp[p]!, Health.max[p]! * share);
  if (got <= 0) return;
  Health.hp[p] = Health.hp[p]! + got; g.events.emit(Ev.Heal, p, -1, 0, Transform.x[p], 1.1, Transform.z[p], got);
}
const dead = (g: Game, e: number) => Fighter.side[e] === Side.Dead && !g.world.has(e, Corpse) && Health.hp[e]! > 0;
/** Everybody in the room sits or lies for so long. The big ones only lose a moment. */
function down(g: Game, i: number, seconds: number, reach: number, after = 0, slower = 1): number {
  let n = 0;
  for (let k = 0; k < brains.count; k++) {
    const e = brains.ids[k]!, x = Transform.x[e]!, z = Transform.z[e]!;
    if (!dead(g, e) || (x - X.x[i]!) ** 2 + (z - X.z[i]!) ** 2 > reach * reach || !within(i, x, z, 1)) continue;
    if (isBig(Brain.kind[e]!)) stun(g, e, 0.8); else sitDown(g, e, g.time + seconds);
    if (after > 0) slow(g, e, slower, seconds + after);
    n++;
  }
  return n;
}
function rouse(g: Game, i: number) { const d = g.dungeon, room = d.extras![i]!.room; for (const p of d.packs ?? []) if (p.room === room) wakePack(g, p.id, X.ax[i]!, X.az[i]!); } // alloc-ok: once in a night, at the well

function act(g: Game, i: number) {
  const kind = X.kind[i]!;
  let n = 0;
  X.at[i] = g.time; had.clear();
  switch (kind) {
    case Extra.Infirmary: heal(g, K.gust.heals); break;
    case Extra.Eels: n = down(g, i, K.eels.sits, K.eels.reach, K.eels.for, K.eels.slow); break;
    case Extra.Lock: case Extra.Logs: X.front[i] = 0.6; shake(g, 0.16, 0.4); break;
    case Extra.Well: heal(g, K.well.heals); gainFlame(g, K.well.flame, false); rouse(g, i); break;
    case Extra.Music: n = down(g, i, K.music.sits, K.music.reach); break;
    case Extra.Font: n = down(g, i, K.font.sits, K.font.reach); heal(g, K.font.heals); shake(g, 0.12, 0.2); break;
  }
  count(g, 'room.done'); say(g, i, RoomNews.Done, n);
}

/** What has been set going, until it is over. */
function goesOn(g: Game, i: number, dt: number) {
  const kind = X.kind[i]!, t = g.time - X.at[i]!, p = g.player, power = Fighter.power[p]!, px = Transform.x[p]!, pz = Transform.z[p]!;
  if (kind === Extra.Loft && landed[i] === 0 && t >= K.loft.falls) {
    landed[i] = 1;
    const L = K.loft, cx = X.x[i]! + X.sx[i]! * L.x + X.ux[i]! * L.z, cz = X.z[i]! + X.sz[i]! * L.x + X.uz[i]! * L.z;
    let n = 0;
    for (let k = 0; k < brains.count; k++) {
      const e = brains.ids[k]!, dx = Transform.x[e]! - cx, dz = Transform.z[e]! - cz;
      if (!dead(g, e) || dx * dx + dz * dz > L.radius * L.radius) continue;
      stun(g, e, L.stun); strike(g, p, e, L.damage * power, HitFlag.Kind, 0, 1, 0); n++;
    }
    if ((px - cx) ** 2 + (pz - cz) ** 2 < L.radius * L.radius) damage(g, p, -1, Health.max[p]! * L.hers, HitFlag.OnPlayer, X.ux[i]!, X.uz[i]!, 4);
    shake(g, 0.3, 0.35); say(g, i, RoomNews.Lands, n);
  } else if (kind === Extra.Chaff && t >= K.chaff.warn && t < K.chaff.lasts && g.time >= ticked[i]!) {
    ticked[i] = g.time + 0.4;
    const C = K.chaff, cx = X.x[i]! + X.sx[i]! * C.x + X.ux[i]! * C.z, cz = X.z[i]! + X.sz[i]! * C.x + X.uz[i]! * C.z;
    for (let k = 0; k < brains.count; k++) {
      const e = brains.ids[k]!, dx = Transform.x[e]! - cx, dz = Transform.z[e]! - cz;
      if (dead(g, e) && dx * dx + dz * dz < C.radius * C.radius) strike(g, p, e, C.dps * 0.4 * power, HitFlag.Kind | HitFlag.Burn, 0, 1, 0);
    }
    if ((px - cx) ** 2 + (pz - cz) ** 2 < (C.radius - 0.3) ** 2) damage(g, p, -1, Health.max[p]! * C.hers, HitFlag.OnPlayer | HitFlag.Burn, 0, 1, 0);
  } else if ((kind === Extra.Lock || kind === Extra.Logs) && X.front[i]! >= 0) {
    const water = kind === Extra.Lock, S = water ? K.lock : K.logs, was = X.front[i]!, now = was + S.speed * dt;
    X.front[i] = now;
    for (let k = 0; k <= brains.count; k++) {
      const e = k < brains.count ? brains.ids[k]! : p, ex = Transform.x[e]!, ez = Transform.z[e]!, along = out(i, ex, ez) + 4, side = Math.abs(across(i, ex, ez));
      // Through the doorway it is as wide as the doorway.
      if (along < was - 0.5 || along > now + 0.4 || side > (along > 8 ? Math.min(S.half, 1.9) : S.half) || had.has(e)) continue;
      if (e === p) { had.add(e); if (!g.ps.dead) damage(g, p, -1, water ? 1 : Health.max[p]! * K.logs.hers, HitFlag.OnPlayer, X.ux[i]!, X.uz[i]!, water ? K.lock.hers : 6); continue; }
      if (!dead(g, e)) continue;
      had.add(e); if (!isBig(Brain.kind[e]!)) stun(g, e, S.stun);
      strike(g, p, e, S.damage * power, HitFlag.Kind | HitFlag.Heavy, X.ux[i]!, X.uz[i]!, S.push);
    }
    if (now > S.long) { X.front[i] = -1; say(g, i, RoomNews.Over, had.size); }
  }
}
/** The window that will not stay shut. It blows only while she is about. */
function draught(g: Game, i: number, near: boolean) {
  const G = K.gust, t = g.time - X.gust[i]!;
  if (t > G.every) { if (near) { X.gust[i] = g.time; ticked[i] = 0; landed[i] = 0; say(g, i, RoomNews.Warn); } return; }
  if (t < G.warn || t > G.warn + G.blows) return;
  if (landed[i] === 0) { landed[i] = 1; say(g, i, RoomNews.Gust); }
  const p = g.player, x = Transform.x[p]!, z = Transform.z[p]!, along = out(i, x, z);
  if (ticked[i] === 1 || Math.abs(across(i, x, z) - 1) > G.half || along < -4 || along > 6) return;
  ticked[i] = 1;
  g.ps.flame = Math.max(0, g.ps.flame - G.flame);
  damage(g, p, -1, 1, HitFlag.OnPlayer, X.ux[i]!, X.uz[i]!, G.push); slow(g, p, G.slow, 0.9);
}

export const extraSystem: System = {
  name: 'extras',
  init(g) {
    const all = g.dungeon.extras ?? [];
    brains = g.world.query(Brain, Fighter); X.count = Math.min(MOST, all.length); X.at.fill(-1); X.front.fill(-1); X.gust.fill(-100); X.marks.fill(0); X.seen.fill(0); ticked.fill(0); landed.fill(0); had.clear(); X.on = -1; asked = held = false;
    for (let i = 0; i < X.count; i++) {
      const e = all[i]!;
      X.kind[i] = e.kind; X.x[i] = e.x; X.z[i] = e.z; X.ux[i] = e.t; X.uz[i] = 1 - e.t; X.sx[i] = 1 - e.t; X.sz[i] = e.t; X.ax[i] = e.at.x; X.az[i] = e.at.z;
    }
    g.commands.doExtra = () => { asked = true; };
  },
  step(g, dt) {
    if (X.count === 0) return;
    const { input } = g, want = asked, x = Transform.x[g.player] ?? 0, z = Transform.z[g.player] ?? 0;
    asked = false;
    if (g.player < 0 || g.home.inside || g.home.passing > 0 || g.level.state !== 'playing') { X.on = -1; return; }
    for (let i = 0; i < X.count; i++) {
      const near = (X.x[i]! - x) ** 2 + (X.z[i]! - z) ** 2 < 14 * 14;
      if (near && X.seen[i] === 0 && within(i, x, z)) { X.seen[i] = 1; count(g, 'room'); say(g, i, RoomNews.In); }
      if (X.at[i]! >= 0) goesOn(g, i, dt);
      else if (X.kind[i] === Extra.Infirmary) draught(g, i, near);
      else if (X.kind[i] === Extra.Maps && near && !g.ps.dead) walks(g, i, x, z);
    }
    if (g.ps.dead) { X.on = -1; return; }
    if (input.pressed & Button.Move) {
      X.on = -1; held = true;
      if (input.hover === 0 && !(input.held & Button.Stand)) for (let i = 0; i < X.count; i++) if (toDo(i) && pointed(g, i)) X.on = i;
    } else if (!(input.held & Button.Move)) held = false;
    else if (held && X.on >= 0 && !pointed(g, X.on)) X.on = -1;
    const at = extraAt(g);
    if (at < 0 || !toDo(at) || (!want && at !== X.on)) return;
    X.on = -1; act(g, at);
  },
};
function walks(g: Game, i: number, x: number, z: number) {
  for (let k = 0; k < MARKS.length; k++) {
    const m = MARKS[k]!;
    if (X.marks[i]! & (1 << k) || (across(i, x, z) - m[0]) ** 2 + (out(i, x, z) - m[1]) ** 2 > K.maps.on * K.maps.on) continue;
    X.marks[i] = X.marks[i]! | (1 << k);
    if (X.marks[i] !== (1 << MARKS.length) - 1) { say(g, i, RoomNews.Mark, k); return; }
    X.at[i] = g.time; heal(g, K.maps.heals); pay(g, K.maps.pennies, x, z); count(g, 'room.done'); say(g, i, RoomNews.Done, k);
    return;
  }
}
/** The pointer means it: the thing itself stands a little further back than where she stands to do it. */
function pointed(g: Game, i: number): boolean {
  const dx = g.input.aimX - X.ax[i]! + X.ux[i]! * 0.7, dz = g.input.aimZ - X.az[i]! + X.uz[i]! * 0.7, up = Math.max(0, Math.min(1.2, -(dx + dz) * 0.5)), x = dx + up, z = dz + up;
  return x * x + z * z < K.meant * K.meant;
}
