/**
 * The Long Way Home (docs/LONGWAY.md): nine stretches of road, a post after each, and whoever wants to be walked behind her. The ground is `dungeon.road`
 * (world/longway.ts), the state `road` (road.ts), every number data/longway.ts. Nobody stands on a stretch before she has chosen it: they come once she is there.
 */
import { Ev, HitFlag } from '../../core/events.ts';
import { Brain, Corpse, Elite, Fighter, Health, Model, Motion, Transform } from '../components.ts';
import { JobId } from '../data/jobs.ts';
import { Across, BEHIND, DEAD, Ending, GIFT, KIN_GIFT, KIN_OF, KIN_STRENGTH, NARROW_IDS, ROAD as R, Room, ROOM_KINDS, Scene, stranger, Walker, WALKERS, Ware } from '../data/longway.ts';
import { Kind, TRAIT_IDS } from '../data/nights.ts';
import { damage } from '../damage.ts';
import { Button, type Game } from '../game.ts';
import { AreaId, ModelId, Rarity, Side } from '../ids.ts';
import { P, refreshStats } from '../player/state.ts';
import { collectCircle, hits } from '../systems/combat.ts';
import { crown, suits } from '../systems/elites.ts';
import { dropLoot, levelOf } from '../systems/loot.ts';
import { FINISHED } from '../text.ts';
import { wake } from '../enemies/index.ts';
import type { RoadRoom } from '../../world/roadnet.ts';
import { errand, giveUp, idle, send } from '../enemies/chore.ts';
import { S as Doing } from '../enemies/mind.ts';
import { stands, type Job } from './job.ts';
import { arrive, everybody, gather, keep, people } from './people.ts';
import { CROSSING, lights, road, Stage, STEPS, type RoadSave } from './road.ts';

export { lights, road, Stage };

/**
 * Ev.Job of its own. NextStretch: it begins (b: stretch 0 to 8, v: Room, w: Ending or Scene, else -1). Chosen: she is through a gate (b: which arm, v: Room as it stood on the post, x, z the gate).
 * Joined: somebody falls in (b: walker, v: place 0 to 4, x, z). WentOut, LitAgain, Ducked: a light (b: walker, v: place, x, z). Rested: at the bench (v: life given back). Bought: at the cart (b: Ware, v: price).
 * Gate: a stretch is done and the arms stand open (b: how many, x, z the post). Home: she is there (b: how many lights, v: score). Door: one of them goes in (b: walker, v: place). Pennies: found (v: how many, x, z).
 * GotUp: the midwife (x, z). Crosses: something is on its way over the narrow place (b: which of road.across, v: metres, w: seconds until it comes, x, z, dx, dz). Knocks: it has touched her (x, z).
 * Gust: the wind (b: 0 one hears it, w: seconds, v: from where; 1 it blows). Touched: a scene (b: Scene, v: 1 well, 0 not). Today: Nobody's gift is another (b: walker whose it is). Asks: a light by the wall may come along now (b: walker, x, z).
 * Wants: one of the dead has turned from her and goes for a light (b: walker, v: place, x, z where it stands).
 */
export const RoadNews = { NextStretch: 60, Chosen: 61, Joined: 62, WentOut: 63, LitAgain: 64, Rested: 65, Bought: 66, Gate: 67, Home: 68, Ducked: 69, Door: 70, Pennies: 71, GotUp: 72, Crosses: 73, Knocks: 74, Gust: 75, Touched: 76, Today: 77, Asks: 78, Wants: 79 } as const;

export const roomsOf = (g: Game): readonly RoadRoom[] => g.dungeon.road!.rooms;

const W = road.walkers, C = road.choices, X = road.across, T = road.steps;
/** Private: `wave` how many have come, `led` an arm she was sent to by a click or a key, `entryX/Z` where she came in, `shut` whether the gate behind is shut again. */
const S = { side: 0, crowded: 0, wave: 0, owed: 0, next: 0, count: 0, led: -1, shut: true, gate: -1, entryX: 0, entryZ: 0, dirX: 0, dirZ: 1, hill: 0, doors: 0, dog: 0, pups: 0, blowsAt: 0, stung: 0, find: false, asks: -1, buys: -1, sits: -2, resumes: false, blown: 0, strayAt: 0 };
const clean = { ...S };
const spot = new Float32Array(2);
const emit = (g: Game, c: number, b: number, x: number, z: number, v = 0, w = 0) => { const i = g.events.emit(Ev.Job, -1, b, c, x, 0, z, v); g.events.w[i] = w; };

// ------------------------------------------------------------------------------------------ what one may ask of it

/** She goes through the nth arm by herself, until she is told otherwise. */
export const chooseArm = (i: number) => { S.asks = i; };
/** On the bench: -1 she rests, 0 to 4 the light in that place is put right. */
export const atBench = (i: number) => { S.sits = i; };
/** From the cart: the nth of road.wares. */
export const buy = (i: number) => { S.buys = i; };
export const priceOf = (ware: number) => R.wares.price[ware]!;
/** Whether a thing on the cart would do her any good, and she has the pennies. */
export function canBuy(g: Game, i: number): boolean {
  const w = road.wares[i]!; if (road.stage !== Stage.Rest || road.kind !== Room.Cart || w < 0 || road.sold[i] || road.purse < priceOf(w)) return false;
  return w === Ware.Swallow ? g.ps.chrism < g.ps.chrismMax : w === Ware.Pie ? Health.hp[g.player]! < Health.max[g.player]! : w === Ware.Light ? firstOut() >= 0 : true;
}
const firstOut = () => { for (let i = 0; i < BEHIND; i++) if (W.who[i]! >= 0 && !W.lit[i]) return i; return -1; };

// ------------------------------------------------------------------------------------------ whoever walks behind her

/** Everything that hangs on who is lit is worked out again. */
function count(g: Game) {
  road.gifts.fill(0); road.kin.fill(0);
  for (let i = 0; i < BEHIND; i++) if (W.who[i]! >= 0 && W.lit[i]) road.kin[KIN_OF[W.who[i]!]!]!++;
  for (let i = 0; i < BEHIND; i++) {
    const w = W.who[i]!; if (w < 0 || !W.lit[i]) continue;
    const strong = KIN_STRENGTH[road.kin[KIN_OF[w]!]!]!;
    road.gifts[w] = Math.max(road.gifts[w]!, strong);
    if (w === Walker.Nobody && road.today >= 0) road.gifts[road.today] = Math.max(road.gifts[road.today]!, strong);
  }
  g.run.gifts[Kind.saidTwice] = road.gifts[Walker.Sisters]! > 0 ? 1 : 0;
  refreshStats(g);
}
function join(g: Game, w: number, x: number, z: number): boolean {
  let at = -1;
  for (let i = 0; i < BEHIND && at < 0; i++) if (W.who[i]! < 0) at = i;
  // All five places taken: whoever sits by the road is fetched tomorrow, and gives theirs up.
  if (at < 0) at = firstOut();
  if (at < 0) return false;
  W.who[at] = w; W.lit[at] = 1; W.x[at] = W.px[at] = x; W.z[at] = W.pz[at] = z; W.ducks[at] = ducks(); W.down[at] = 0; W.out[at] = 0; W.home[at] = 0;
  road.met |= 1 << w; road.waits = -1;
  if (w === Walker.Nobody) another(g);
  count(g); emit(g, RoadNews.Joined, w, x, z, at);
  return true;
}
const ducks = () => R.line.ducks + (road.kin[KIN_OF[Walker.Ferryman]!]! >= KIN_GIFT.from ? KIN_GIFT.water : 0);
function relight(g: Game, i: number) {
  if (i < 0 || W.who[i]! < 0 || W.lit[i]) return false;
  W.lit[i] = 1; W.out[i] = 0; W.ducks[i] = ducks(); W.down[i] = g.time + 1;
  // They have come up behind in the dark: a few steps back along the road.
  if (at(R.line.first + R.line.apart * BEHIND)) { W.x[i] = W.px[i] = spot[0]!; W.z[i] = W.pz[i] = spot[1]!; }
  count(g); emit(g, RoadNews.LitAgain, W.who[i]!, W.x[i]!, W.z[i]!, i);
  return true;
}
function goesOut(g: Game, i: number) { W.lit[i] = 0; W.out[i] = 0; W.pace[i] = 0; count(g); emit(g, RoadNews.WentOut, W.who[i]!, W.x[i]!, W.z[i]!, i); }
/** Something has reached the one in place i. The first time they duck by themselves. */
function touch(g: Game, i: number) {
  if (W.who[i]! < 0 || !W.lit[i] || W.down[i]! > g.time || road.stage === Stage.Hill) return;
  if (W.ducks[i]! > 0) { W.ducks[i]!--; W.down[i] = g.time + R.line.safe; emit(g, RoadNews.Ducked, W.who[i]!, W.x[i]!, W.z[i]!, i); return; }
  goesOut(g, i);
}
/** A blow of the dead lands (enemies/strikes.ts): whoever of them stands in it. */
export function strikeWalkers(g: Game, shape: number, x: number, z: number, dx: number, dz: number, size: number, second: number, inShape: (kind: number, sx: number, sz: number, ux: number, uz: number, size: number, second: number, px: number, pz: number) => boolean) {
  for (let i = 0; i < BEHIND; i++) if (W.who[i]! >= 0 && W.lit[i] && inShape(shape, x, z, dx, dz, size, second, W.x[i]!, W.z[i]!)) touch(g, i);
}
/** The same for a round thing that flies or rolls. */
export function brushWalkers(g: Game, x: number, z: number, r: number): boolean {
  let any = false; const d = r + R.line.radius;
  for (let i = 0; i < BEHIND; i++) if (W.who[i]! >= 0 && W.lit[i] && W.down[i]! <= g.time && (W.x[i]! - x) ** 2 + (W.z[i]! - z) ** 2 < d * d) { touch(g, i); any = true; }
  return any;
}

/** Where the road was `back` metres ago, into `spot`. False when she has not come so far. */
function at(back: number): boolean {
  const k = Math.round(back / 0.35); if (T.count === 0) return false;
  const i = (T.head - 1 - Math.min(k, T.count - 1) + STEPS * 2) % STEPS; spot[0] = T.x[i]!; spot[1] = T.z[i]!;
  return k < T.count;
}
function treads(x: number, z: number) {
  const i = (T.head - 1 + STEPS) % STEPS;
  if (T.count > 0 && (T.x[i]! - x) ** 2 + (T.z[i]! - z) ** 2 < 0.35 * 0.35) return;
  T.x[T.head] = x; T.z[T.head] = z; T.head = (T.head + 1) % STEPS; T.count = Math.min(STEPS, T.count + 1);
}
/** Where they stand while there is a fight: along the wall by the gate, on the side she is not. When she has come to them for a while they go over to the other. */
const STAND = new Float32Array(BEHIND * 2);
function stand(g: Game, dt: number) {
  const L = R.line, dx = Transform.x[g.player]! - S.entryX, dz = Transform.z[g.player]! - S.entryZ, over = -S.dirZ * dx + S.dirX * dz, deep = S.dirX * dx + S.dirZ * dz, near = S.side !== 0 && deep < L.shy && over * S.side > 0;
  S.crowded = near ? S.crowded + dt : 0;
  if (S.side !== 0 && S.crowded < 0.6) return;
  S.side = over > 0 ? -1 : 1; S.crowded = -2;
  for (let n = 0; n < BEHIND; n++) {
    const a = (L.beside + n * L.spread) * S.side, x = S.entryX - S.dirZ * a + S.dirX * L.wall, z = S.entryZ + S.dirX * a + S.dirZ * L.wall;
    if (!g.nav.nearestFree(x, z, 0.35, spot)) { spot[0] = S.entryX; spot[1] = S.entryZ; }
    STAND[n * 2] = spot[0]!; STAND[n * 2 + 1] = spot[1]!;
  }
}
/** A line in her steps; in a fight a row by the wall, beside the gate they came in by. */
function follow(g: Game, dt: number) {
  const back = road.stage === Stage.Fight && road.kind !== Room.Narrow && !(road.kind === Room.Last && road.ending === Ending.Wind), L = R.line;
  if (back) stand(g, dt);
  let line = 0;
  for (let i = 0; i < BEHIND; i++) {
    W.px[i] = W.x[i]!; W.pz[i] = W.z[i]!;
    if (W.who[i]! < 0 || !W.lit[i] || W.home[i]) continue;
    const n = line++;
    if (W.ducks[i] === 0 && g.time > W.down[i]! + L.again) W.ducks[i] = 1;
    if (W.down[i]! > g.time) { W.pace[i] = 0; continue; }
    let tx: number, tz: number;
    if (road.stage === Stage.Hill && S.doors > i) { const q = g.dungeon.road!.hill.homes[i % 5]!; tx = q.x; tz = q.z; }
    else if (back) { tx = STAND[n * 2]!; tz = STAND[n * 2 + 1]!; }
    else { at(L.first + L.apart * n); tx = spot[0]!; tz = spot[1]!; }
    const dx = tx - W.x[i]!, dz = tz - W.z[i]!, d = Math.sqrt(dx * dx + dz * dz);
    if (d < 0.08) { W.pace[i] = 0; continue; }
    const v = Math.min(L.speed * (d > 6 ? 1.7 : 1), d * 5), go = Math.min(d, v * dt);
    W.x[i] = W.x[i]! + dx / d * go; W.z[i] = W.z[i]! + dz / d * go; W.pace[i] = v;
    if (v > 0.4) W.rot[i] = Math.atan2(dx, dz);
  }
}

// ------------------------------------------------------------------------------------------ gifts

/** One of the others' gifts, not the same as before and not one that somebody else brings already. */
function another(g: Game) {
  let k = road.today;
  for (let n = 0; n < 30; n++) { k = g.rng.int(0, WALKERS - 1); if (k !== road.today && k !== Walker.Lampboy && k !== Walker.Midwife && road.gifts[k] === 0) break; }
  road.today = k; emit(g, RoadNews.Today, k, 0, 0);
}
function gives(g: Game, dt: number) {
  const p = g.player, G = GIFT, gift = road.gifts, x = Transform.x[p]!, z = Transform.z[p]!;
  if (gift[Walker.Baker]! > 0 && P.act === 0 && P.stillSince > 0 && g.time - P.stillSince > G.baker.after && Health.hp[p]! < Health.max[p]!) Health.hp[p] = Math.min(Health.max[p]!, Health.hp[p]! + Health.max[p]! * G.baker.share * gift[Walker.Baker]! * dt);
  if (gift[Walker.Bees]! > 0 && g.time >= S.stung) {
    S.stung = g.time + G.bees.every;
    const n = collectCircle(g, Side.Mourner, x, z, G.bees.reach), much = G.bees.dps * G.bees.every * gift[Walker.Bees]! * Fighter.power[p]!;
    for (let i = 0; i < n; i++) damage(g, hits[i]!, p, much, HitFlag.Kind | HitFlag.Burn, 0, 0, 0);
  }
}
function heal(g: Game, share: number) {
  const p = g.player, got = Math.min(Health.max[p]! - Health.hp[p]!, Health.max[p]! * share);
  if (got <= 0) return 0;
  Health.hp[p] = Health.hp[p]! + got; g.events.emit(Ev.Heal, p, -1, 0, Transform.x[p], 1.1, Transform.z[p], got);
  return got;
}
function pays(g: Game, n: number, x: number, z: number) { n = Math.round(n * (1 + GIFT.carrier.more * road.gifts[Walker.Carrier]!)); road.purse += n; emit(g, RoadNews.Pennies, -1, x, z, n); }

// ------------------------------------------------------------------------------------------ the dead

const heavier = (by: readonly [number, number] | readonly number[]) => (by[0]! + by[1]! * road.stretch) * (1 + R.crowd.further * road.further);
/** One more, somewhere in this room that is neither near her nor near the wall they stand at. Returns the entity or -1. */
function come(g: Game, model: number, delay: number, hp = 1, power = 1): number {
  const r = roomsOf(g)[road.room]!, px = Transform.x[g.player]!, pz = Transform.z[g.player]!;
  let x = r.x, z = r.z, best = -1;
  for (let k = 0; k < 14; k++) {
    // Out of the edge at one of four spots, or up out of the ground.
    const at = k < 10 && r.from.length ? r.from[g.rng.int(0, r.from.length)]! : null, qx = at ? at.x + g.rng.range(-1.6, 1.6) : r.x + g.rng.range(-0.5, 0.5) * (r.w - 4), qz = at ? at.z + g.rng.range(-1.6, 1.6) : r.z + g.rng.range(-0.5, 0.5) * (r.d - 4);
    if (!g.nav.free(qx, qz, 0.7) || !g.nav.lineClear(qx, qz, r.x, r.z, 0.3)) continue;
    const far = Math.min(Math.sqrt((qx - S.entryX) ** 2 + (qz - S.entryZ) ** 2), 9), her = Math.min(Math.sqrt((qx - px) ** 2 + (qz - pz) ** 2), 6), much = far + her;
    if (much > best) { best = much; x = qx; z = qz; }
    if (far >= 7.5 && her >= 5) break;
  }
  const still = road.gifts[Walker.Poacher]! > 0, e = arrive(g, model, x, z, still ? GIFT.poacher.waits + g.rng.range(0, 2) : delay, heavier(R.crowd.power) * power);
  if (e < 0) return -1;
  Health.hp[e] = Health.max[e] = Health.max[e]! * heavier(R.crowd.hp) * hp;
  return e;
}
/** Whose turn it is: mostly this place's own, and from the fourth stretch on somebody from elsewhere. */
function whom(g: Game): number {
  const { crowd } = R, here = g.dungeon.area ?? 0;
  let a = here;
  if (road.stretch >= 3 && stranger(here) && g.rng.chance(crowd.elsewhere)) a = (here + g.rng.int(1, 4)) % 4;
  if (g.rng.chance(crowd.dog)) return here === AreaId.Snow ? ModelId.Neighbour : ModelId.Wickhound;
  const who = DEAD[a]!;
  return g.rng.chance(crowd.far) ? who.far : g.rng.chance(0.5) ? who.small : who.other;
}
/** So many of them, a big one among them from the fourth stretch on. */
function crowd(g: Game, many: number, big: boolean) {
  for (let i = 0; i < many; i++) come(g, whom(g), 0.35 + g.rng.range(0, 0.9));
  if (big) come(g, DEAD[g.dungeon.area ?? 0]!.big, 0.8);
}
const manyNow = () => Math.round((R.crowd.from + R.crowd.more * road.stretch) * (1 + 0.5 * R.crowd.further * road.further));
function remembered(g: Game) {
  const N = R.named, model = DEAD[g.dungeon.area ?? 0]!.small, e = come(g, model, 0.6, N.hp, N.power); if (e < 0) return;
  const one = trait(g, model, 0), two = road.stretch >= N.two ? trait(g, model, one) : 0;
  let name = -1; for (let k = 0; k < 60 && name < 0; k++) { const i = g.rng.int(0, FINISHED.length); if (NAMED[Brain.kind[e]!] === (FINISHED[i]!.kind as string)) name = i; }
  crown(g, e, one, two, name, -1);
}
const NAMED: Partial<Record<number, string>> = { [ModelId.Gleaner]: 'gleaner', [ModelId.Drowned]: 'drowned', [ModelId.TallowedA]: 'tallowed', [ModelId.TallowedB]: 'tallowed', [ModelId.Slate]: 'slate', [ModelId.Neighbour]: 'neighbour' };
function trait(g: Game, model: number, not: number) { for (let k = 0; k < 40; k++) { const t = g.rng.int(1, TRAIT_IDS.length); if (t !== not && suits(model, t)) return t; } return 0; }

// ------------------------------------------------------------------------------------------ a stretch

/** She is in: what is it, then? */
function begins(g: Game) {
  const r = roomsOf(g)[road.room]!;
  road.stretch = r.row; road.way[r.row] = road.room; road.kind = road.asked = ROOM_KINDS.indexOf(r.kind); road.scene = Scene.None; road.touched = false; road.ending = -1; road.bench = 0; road.waits = -1; road.part = 0;
  road.wares.fill(-1); road.sold.fill(0); S.wave = 0; S.owed = 0; S.count = 0; S.next = g.time; S.find = false; S.side = 0; S.crowded = 0; S.dog = 0; S.buys = S.asks = S.led = -1; S.sits = -2; X.on.fill(0);
  const m = r.wait; S.entryX = r.enter.x; S.entryZ = r.enter.z; S.dirX = Math.round(Math.sin(r.enter.rot)); S.dirZ = Math.round(Math.cos(r.enter.rot));
  if (road.kind === Room.Unknown) {
    if (g.rng.chance(R.unknown.scene)) { road.scene = g.rng.int(0, 4); road.sceneX = m.x; road.sceneZ = m.z; }
    else { road.kind = g.rng.int(0, 3); if (road.kind === Room.Walker && wants(g) < 0) road.kind = Room.Fight; }
  }
  if (road.kind === Room.Walker) {
    const who = wants(g);
    if (who < 0) road.kind = Room.Fight;
    else { road.waits = who; if (!g.nav.nearestFree(m.x, m.z, 0.5, spot)) { spot[0] = m.x; spot[1] = m.z; } road.waitsX = spot[0]!; road.waitsZ = spot[1]!; }
  }
  if (road.kind === Room.Last) road.ending = g.rng.int(0, 3);
  S.strayAt = g.time + R.strays.after; S.blowsAt = g.time + R.windy.after; road.gust.at = 0; road.tug.fill(0); road.wanted.fill(0);
  if (road.kind === Room.Narrow) { X.kind = NARROW_IDS.indexOf(r.narrow!.what); LINES.fill(g.time + 0.4); }
  for (let i = 0; i < BEHIND; i++) W.ducks[i] = ducks();
  emit(g, RoadNews.NextStretch, road.stretch, r.x, r.z, road.kind, road.kind === Room.Last ? road.ending : road.scene);
  to(Stage.Arrive);
}
/** Of the dead, whoever has turned from her to a light: how near it stands counts up in `road.tug`, and then that light has been reached for. A blow, or she herself, brings it back to her. */
const LIGHT = 9;
function strays(g: Game, dt: number) {
  const N = R.strays, k = g.run.round - 1, q = everybody(), px = Transform.x[g.player]!, pz = Transform.z[g.player]!; let on = 0;
  for (let i = 0; i < BEHIND; i++) { road.wanted[i] = 0; road.tug[i] = W.lit[i] && W.down[i]! <= g.time ? Math.max(0, road.tug[i]! - dt / N.takes) : 0; }
  for (let n = 0; n < q.count; n++) {
    const e = q.ids[n]!; if (Brain.state[e] !== Doing.Chore || errand.what[e] !== LIGHT || g.world.has(e, Corpse)) continue;
    const i = errand.which[e]!; if (W.who[i]! < 0 || !W.lit[i]) { giveUp(g, e); continue; }
    on++; road.wanted[i] = 1; errand.x[e] = W.x[i]!; errand.z[e] = W.z[i]!;
    if (!errand.there[e] || W.down[i]! > g.time) continue;
    road.tug[i] = road.tug[i]! + 2 * dt / N.takes; if (road.tug[i]! >= 1) { road.tug[i] = 0; touch(g, i); }
  }
  if (road.stretch < N.first[k]! || on >= (road.kind === Room.Last ? 1 : N.most[k]!) || g.time < S.strayAt || lights() === 0) return;
  // The last in line, and whoever of the small ones is nearest to them and not yet with her.
  let at = -1; for (let i = BEHIND - 1; i >= 0 && at < 0; i--) if (W.who[i]! >= 0 && W.lit[i] && !road.wanted[i]) at = i;
  if (at < 0) return;
  let best = -1, least = 1e9;
  for (let n = 0; n < q.count; n++) {
    const e = q.ids[n]!; if (!idle(g, e) || !small(Model.id[e]!) || g.world.has(e, Corpse) || g.world.has(e, Elite) || Model.dissolve[e]! > 0) continue;
    const x = Transform.x[e]!, z = Transform.z[e]!; if ((x - px) ** 2 + (z - pz) ** 2 < N.from * N.from) continue;
    const d = (x - W.x[at]!) ** 2 + (z - W.z[at]!) ** 2; if (d < least) { least = d; best = e; }
  }
  if (best < 0) return;
  S.strayAt = g.time + N.every[k]! * (road.kind === Room.Last ? N.last : 1) * g.rng.range(0.8, 1.2); send(best, LIGHT, at, W.x[at]!, W.z[at]!, N.near, N.shy, N.fast); road.wanted[at] = 1;
  emit(g, RoadNews.Wants, W.who[at]!, Transform.x[best]!, Transform.z[best]!, at);
}
const small = (model: number) => { for (let a = 0; a < DEAD.length; a++) if (DEAD[a]!.small === model || DEAD[a]!.other === model) return true; return false; };
/** Somebody she has not met tonight, or -1. */
function wants(g: Game): number {
  const from = g.rng.int(0, WALKERS);
  for (let k = 0; k < WALKERS; k++) { const w = (from + k) % WALKERS; if (!(road.met & (1 << w))) return w; }
  return -1;
}
function to(stage: number) { road.stage = stage; road.since = 0; }

function fight(g: Game, dt: number) {
  const { kind } = road, F = R.crowd;
  road.part = 0;
  if (kind === Room.Narrow) { narrow(g); return; }
  if (kind === Room.Last && road.ending === Ending.Wind) { wind(g, dt); return; }
  strays(g, dt);
  if (kind === Room.Last && road.ending === Ending.Dog) { dog(g); return; }
  // From the third round on it is up all the way, and does not wait for the last gate.
  if (g.run.round >= R.windy.round && road.stretch >= R.windy.first && lights() > 0) gusts(g, dt, R.windy.every, people.up > 0);
  const crowds = kind === Room.Last, waves = crowds ? R.crowdEnd.waves : kind === Room.Fight ? F.waves : kind === Room.Walker ? 3 : 2, many = Math.round(manyNow() * (crowds ? R.crowdEnd.many : kind === Room.Walker ? R.few : kind === Room.Named ? R.named.company : 1) / waves);
  if (S.wave < waves && (S.wave === 0 || people.up <= Math.floor(many * F.second) || (crowds && road.since > R.crowdEnd.gap * S.wave))) {
    crowd(g, Math.max(2, many), kind === Room.Fight ? S.wave === 1 && road.stretch >= F.bigFrom && g.rng.chance(0.5) : crowds && S.wave === waves - 1);
    if (kind === Room.Named && S.wave === 1) remembered(g);
    S.wave++; S.count += many; return;
  }
  road.part = Math.min(1, (S.wave - people.up / Math.max(1, many)) / waves);
  if (S.wave >= waves && people.up === 0) over(g);
}
/** Something comes along each of its lines now and then, and is seen before it does. It is over when she is on the far side with everybody. */
function narrow(g: Game) {
  const N = R.narrow, r = roomsOf(g)[road.room]!, { lines } = r.narrow!, k = X.kind, speed = N.speed[k]!, p = g.player, px = Transform.x[p]!, pz = Transform.z[p]!, long = S.dirZ !== 0 ? r.d : r.w;
  const past = ((px - S.entryX) * S.dirX + (pz - S.entryZ) * S.dirZ) / (long - 4);
  road.part = Math.max(0, Math.min(1, past));
  for (let l = 0; l < lines.length && l < LINES.length; l++) {
    if (g.time < LINES[l]!) continue;
    LINES[l] = g.time + N.every * g.rng.range(0.75, 1.35) / (1 + 0.04 * road.stretch);
    let i = 0; while (i < CROSSING && X.on[i]) i++; if (i === CROSSING) break;
    const q = lines[l]!, dx = q.x1 - q.x0, dz = q.z1 - q.z0, d = Math.sqrt(dx * dx + dz * dz) || 1;
    BED[i] = l; X.on[i] = 1; X.x[i] = q.x0; X.z[i] = q.z0; X.dx[i] = dx / d; X.dz[i] = dz / d; X.len[i] = d; X.from[i] = g.time + N.warns;
    const e = g.events.emit(Ev.Job, -1, i, RoadNews.Crosses, X.x[i], 0, X.z[i], d); g.events.w[e] = N.warns; g.events.dx[e] = X.dx[i]!; g.events.dz[e] = X.dz[i]!;
  }
  if (k === Across.Tide) tide(g, lines.length);
  for (let i = 0; i < CROSSING; i++) {
    if (!X.on[i]) continue;
    const gone = (g.time - X.from[i]!) * speed, rad = N.radius[k]!; if (gone < 0) continue; if (gone > X.len[i]!) { X.on[i] = 0; continue; }
    const x = X.x[i]! + X.dx[i]! * gone, z = X.z[i]! + X.dz[i]! * gone;
    brushWalkers(g, x, z, rad * 0.8);
    if ((px - x) ** 2 + (pz - z) ** 2 < (rad + Motion.radius[p]!) ** 2 && Health.invuln[p]! <= g.time) { damage(g, p, -1, Health.max[p]! * N.hurts, HitFlag.Heavy, X.dx[i]!, X.dz[i]!, N.push); Health.invuln[p] = Math.max(Health.invuln[p]!, g.time + 0.9); emit(g, RoadNews.Knocks, i, x, z); }
  }
  if (past < 0.93) { S.next = g.time + 2.5; return; }
  let left = 0; for (let i = 0; i < BEHIND; i++) if (W.who[i]! >= 0 && W.lit[i] && ((W.x[i]! - S.entryX) * S.dirX + (W.z[i]! - S.entryZ) * S.dirZ) / (long - 4) < 0.72) left++;
  if (left === 0 || g.time > S.next) over(g);
}
const LINES = new Float64Array(3), BED = new Uint8Array(CROSSING);
/** The water in the three beds comes up before a wave as it nears the planks, and runs off behind it. */
function tide(g: Game, beds: number) {
  const N = R.narrow, w = g.level.water;
  for (let l = 0; l < beds; l++) {
    let high: number = N.ebb; for (let i = 0; i < CROSSING; i++) if (X.on[i] && BED[i] === l) { const off = (g.time - X.from[i]!) * N.speed[Across.Tide] - X.len[i]! / 2; if (off > -N.swell && off < N.radius[Across.Tide]) high = 1; }
    const now = w[l + 1]!; w[l + 1] = now < high ? Math.min(high, now + N.rises / 60) : Math.max(high, now - N.falls / 60);
  }
}
/** Where a thing that goes across is now, for whoever draws it: metres from its side, or -1 while it is only heard. */
export const crossed = (g: Game, i: number) => (X.on[i] && g.time >= X.from[i]! ? (g.time - X.from[i]!) * R.narrow.speed[X.kind]! : -1);

/** It is heard, and then it blows: whoever has stood still meanwhile gives it something to hold on to. */
function gusts(g: Game, dt: number, every: number, more: boolean) {
  const B = R.windEnd, p = g.player, G = road.gust, x = Transform.x[p]!, z = Transform.z[p]!;
  G.walked += Math.sqrt(Motion.vx[p]! ** 2 + Motion.vz[p]! ** 2) * dt;
  if (G.at === 0 && more && g.time >= S.blowsAt) { G.at = g.time + B.warns; G.angle = g.rng.range(0, 6.283); G.walked = 0; emit(g, RoadNews.Gust, 0, x, z, G.angle, B.warns); }
  else if (G.at > 0 && g.time >= G.at) {
    G.at = 0; S.blowsAt = g.time + every - B.warns; emit(g, RoadNews.Gust, 1, x, z, G.angle);
    if (G.walked < B.walks) for (let i = BEHIND - 1; i >= 0; i--) if (W.who[i]! >= 0 && W.lit[i]) { touch(g, i); break; }
  }
}
function wind(g: Game, dt: number) {
  const B = R.windEnd;
  road.part = Math.min(1, road.since / B.seconds);
  if (S.wave === 0 || (S.wave < B.waves && road.since > S.wave * B.seconds / 4)) { S.wave++; crowd(g, Math.max(2, Math.round(manyNow() * B.crowd / 2.5)), false); }
  gusts(g, dt, B.every, road.since > 3 && road.since < B.seconds - B.warns);
  if (road.since > B.seconds && people.up === 0) over(g);
}
/** It lets nobody near her, not even them; its pups come and look now and then. */
function dog(g: Game) {
  const D = R.dogEnd;
  if (S.wave === 0) {
    S.wave = 1; const e = come(g, ModelId.Wickhound, 1.2, D.hp / Math.max(0.5, 1), D.power); if (e < 0) { over(g); return; }
    Model.scale[e] = D.scale; Motion.mass[e] = 8; Motion.radius[e] = Motion.radius[e]! * 1.4; Fighter.poise[e] = Fighter.poiseLeft[e] = Health.max[e]! * 0.2; S.dog = g.world.ref(e); S.next = g.time + D.every * 0.6;
  }
  const e = g.world.deref(S.dog);
  if (stands(g, e)) { road.part = 1 - Health.hp[e]! / Health.max[e]!; if (g.time >= S.next) { S.next = g.time + D.every; for (let i = 0; i < D.pups; i++) come(g, ModelId.Wickhound, 0.4); } return; }
  if (people.up === 0) over(g);
}
/** The dog at the last gate, or -1. */
export const guardDog = (g: Game) => (road.ending === Ending.Dog && road.stage === Stage.Fight ? g.world.deref(S.dog) : -1);

/** What was there is done: pay, whoever waited falls in, the arms stand open. */
function over(g: Game) {
  const r = roomsOf(g)[road.room]!, K = R.pennies, { kind } = road;
  X.on.fill(0); road.part = 1; road.gust.at = 0; road.tug.fill(0); road.wanted.fill(0); gate(g, r.out, true);
  if (kind === Room.Fight || kind === Room.Walker) pays(g, K.fight * (kind === Room.Walker ? 0.5 : 1) + K.each * road.stretch, r.x, r.z);
  else if (kind === Room.Narrow) { if (lights() > 0) pays(g, K.over * lights(), r.x, r.z); }
  else if (kind === Room.Named) { pays(g, K.named + K.each * road.stretch, r.x, r.z); const p = g.player; if (g.nav.nearestFree(Transform.x[p]!, Transform.z[p]!, 0.5, spot)) dropLoot(g, spot[0]!, spot[1]!, levelOf(g), g.rng.chance(0.18 * (1 + road.gifts[Walker.Carrier]!)) ? Rarity.Cherished : Rarity.Kept); }
  if (kind === Room.Walker && road.waits >= 0) join(g, road.waits, road.waitsX, road.waitsZ);
  if (kind === Room.Last) {
    // They only ever wanted to be asked.
    if (road.ending === Ending.Crowd) { const w = wants(g); if (w >= 0 && lights() < BEHIND) join(g, w, Transform.x[g.player]!, Transform.z[g.player]!); }
    hill(g); return;
  }
  post(g, kind === Room.Bench || kind === Room.Cart || road.scene >= 0 ? Stage.Rest : Stage.Choose);
}
/** The post at the end of a stretch: the gates open, and it is written down. */
function post(g: Game, stage: number) {
  const r = roomsOf(g)[road.room]!, rooms = roomsOf(g);
  C.n = Math.min(3, r.arms.length);
  for (let i = 0; i < C.n; i++) { const k = r.gates[i]!, q = g.dungeon.gates[k]!; C.room[i] = r.arms[i]!; C.kind[i] = ROOM_KINDS.indexOf(rooms[r.arms[i]!]!.kind); C.gate[i] = k; C.x[i] = q.x; C.z[i] = q.z; gate(g, k, true); }
  gate(g, r.out, true);
  if (!S.resumes) {
    for (let i = 0; i < BEHIND; i++) if (W.who[i]! >= 0 && !W.lit[i]) W.out[i]!++;
    if (road.gifts[Walker.Lampboy]! > 0) { const back = GIFT.lampboy.after - (road.gifts[Walker.Lampboy]! > 1 ? 1 : 0); for (let i = 0; i < BEHIND; i++) if (W.who[i]! >= 0 && !W.lit[i] && W.out[i]! >= back) { relight(g, i); break; } }
    heal(g, R.post[g.run.round - 1]! + (road.kin[0]! >= KIN_GIFT.from ? KIN_GIFT.hearth : 0));
    if (road.today >= 0 && road.gifts[Walker.Nobody]! > 0) { another(g); count(g); }
  }
  S.resumes = false; S.led = S.asks = -1; road.kept = null;
  const sign = g.dungeon.road!.lanes[r.lane]?.post ?? r;
  to(stage); emit(g, RoadNews.Gate, C.n, sign.x, sign.z);
  road.kept = note(g); g.home.saveVersion++; g.home.saveAtOnce++; // alloc-ok: once at each post, for the save
}
function gate(g: Game, k: number, open: boolean) { if ((g.level.gatesOpen[k] === 1) === open) return; g.level.gatesOpen[k] = open ? 1 : 0; g.nav.setGate(k, open); const q = g.dungeon.gates[k]!; if (open) g.events.emit(Ev.GateOpen, -1, -1, k, q.x, 0, q.z); }

/** At the bench, at the cart, and what is not on the map. */
function rest(g: Game) {
  const p = g.player, x = Transform.x[p]!, z = Transform.z[p]!;
  if (road.kind === Room.Bench && road.bench === 0 && S.sits > -2) {
    if (S.sits === -1) { road.bench = 1; emit(g, RoadNews.Rested, -1, x, z, heal(g, R.rest)); refreshKept(g); }
    else if (relight(g, S.sits)) { road.bench = 2; refreshKept(g); }
  } else if (road.kind === Room.Cart && S.buys >= 0 && S.buys < 3 && canBuy(g, S.buys)) {
    const w = road.wares[S.buys]!, cost = priceOf(w); road.purse -= cost; road.sold[S.buys] = 1;
    if (w === Ware.Swallow) g.ps.chrism = Math.min(g.ps.chrismMax, g.ps.chrism + 1); else if (w === Ware.Pie) heal(g, R.wares.pie); else if (w === Ware.Stone) { road.stone++; refreshStats(g); } else relight(g, firstOut());
    emit(g, RoadNews.Bought, w, x, z, cost); refreshKept(g);
  } else if (road.scene >= 0 && !road.touched && (road.sceneX - x) ** 2 + (road.sceneZ - z) ** 2 < R.unknown.near ** 2) scene(g);
  S.sits = -2; S.buys = -1;
}
function refreshKept(g: Game) { road.kept = note(g); g.home.saveVersion++; g.home.saveAtOnce++; } // alloc-ok: when something was bought or put right
function scene(g: Game) {
  const U = R.unknown, x = road.sceneX, z = road.sceneZ, well = road.scene === Scene.Table || road.scene === Scene.Lights || g.rng.chance(U.well);
  road.touched = true; emit(g, RoadNews.Touched, road.scene, x, z, well ? 1 : 0);
  const K = R.pennies.purse, purse = () => pays(g, g.rng.range(K[0], K[1]), x, z); // alloc-ok: once a road, twice at most
  if (road.scene === Scene.Table) { heal(g, U.eats); g.ps.flame = g.ps.flameMax; }
  else if (road.scene === Scene.Lights) { if (!relight(g, firstOut())) purse(); }
  else if (!well) { for (let i = 0; i < C.n; i++) gate(g, C.gate[i]!, false); gate(g, roomsOf(g)[road.room]!.out, false); C.n = 0; road.kind = Room.Fight; road.scene = Scene.None; S.wave = 1; S.count = 0; to(Stage.Fight); crowd(g, Math.max(3, Math.round(manyNow() * R.few)), false); return; }
  else { const w = wants(g); if (w < 0 || !join(g, w, x, z)) purse(); }
  refreshKept(g);
}

/** Through a gate, by foot or by being sent. */
function choose(g: Game) {
  const p = g.player, x = Transform.x[p]!, z = Transform.z[p]!, rooms = roomsOf(g);
  if (S.asks >= 0 && S.asks < C.n) S.led = S.asks;
  S.asks = -1;
  if (S.led >= 0) {
    if (g.input.pressed & Button.Move || P.act !== 0) S.led = -1;
    else { const n = rooms[C.room[S.led]!]!.enter; P.goalX = n.x + Math.sin(n.rot) * R.inside; P.goalZ = n.z + Math.cos(n.rot) * R.inside; if (!P.going) { P.going = true; P.checkAt = g.time + 0.4; P.checkX = x; P.checkZ = z; } }
  }
  for (let i = 0; i < C.n; i++) {
    if ((C.x[i]! - x) ** 2 + (C.z[i]! - z) ** 2 > R.through ** 2) continue;
    // Not until she is on the far side of it: she may still look and turn round.
    const r = rooms[C.room[i]!]!, dx = Math.round(Math.sin(r.enter.rot)), dz = Math.round(Math.cos(r.enter.rot));
    if ((x - C.x[i]!) * dx + (z - C.z[i]!) * dz < 0.35) continue;
    emit(g, RoadNews.Chosen, i, C.x[i]!, C.z[i]!, C.kind[i]!);
    for (let k = 0; k < C.n; k++) if (k !== i) gate(g, C.gate[k]!, false);
    S.gate = C.gate[i]!; S.entryX = C.x[i]!; S.entryZ = C.z[i]!; S.dirX = dx; S.dirZ = dz; S.shut = false; S.led = -1; road.room = C.room[i]!; C.n = 0; to(Stage.Walk);
    return;
  }
}
/** In she comes, and they after her; then the gate falls to. */
function walk(g: Game) {
  const p = g.player, r = roomsOf(g)[road.room]!, past = (Transform.x[p]! - r.enter.x) * S.dirX + (Transform.z[p]! - r.enter.z) * S.dirZ;
  if (past >= R.inside - 1.5) begins(g);
}
function shut(g: Game) {
  if (S.shut || S.gate < 0) return;
  const q = g.dungeon.gates[S.gate]!; let left = 0;
  for (let i = 0; i < BEHIND; i++) if (W.who[i]! >= 0 && W.lit[i] && (W.x[i]! - q.x) * S.dirX + (W.z[i]! - q.z) * S.dirZ < 0.6) left++;
  const past = (Transform.x[g.player]! - q.x) * S.dirX + (Transform.z[g.player]! - q.z) * S.dirZ;
  if (past > 1.1 && (left === 0 || road.since > 1.5)) { S.shut = true; gate(g, S.gate, false); }
}

// ------------------------------------------------------------------------------------------ the end of it

function hill(g: Game) {
  gate(g, roomsOf(g)[road.room]!.out, true);
  to(Stage.Hill); road.home = lights(); road.score = Math.min(100, road.home * R.each); S.doors = 0; S.hill = 0;
  for (let i = 0; i < BEHIND; i++) if (W.who[i]! >= 0 && W.lit[i] && !(g.home.register.counts[WALKED[W.who[i]!]!]! > 0)) road.first |= 1 << W.who[i]!;
  emit(g, RoadNews.Home, road.home, Transform.x[g.player]!, Transform.z[g.player]!, road.score);
}
/** Once she is up there they go in, one after the other, each at a door of their own. */
function doors(g: Game) {
  const h = g.dungeon.road!.hill, x = Transform.x[g.player]!, z = Transform.z[g.player]!;
  if (S.hill === 0) { if (Math.abs(x - h.x) < h.w / 2 - 2 && Math.abs(z - h.z) < h.d / 2 - 2) { S.hill = g.time; S.next = g.time + R.hill.doors * 0.5; } return; }
  if (S.doors < BEHIND && g.time >= S.next) { while (S.doors < BEHIND && !(W.who[S.doors]! >= 0 && W.lit[S.doors])) S.doors++; if (S.doors < BEHIND) { S.doors++; S.next = g.time + R.hill.doors; } }
  for (let i = 0; i < S.doors; i++) {
    if (W.who[i]! < 0 || !W.lit[i] || W.home[i]) continue;
    const d = h.homes[i % h.homes.length]!; if ((W.x[i]! - d.x) ** 2 + (W.z[i]! - d.z) ** 2 < 0.5) { W.home[i] = 1; W.pace[i] = 0; const l = g.level.arenaLamps[i % h.homes.length]; if (l) l.lit = true; emit(g, RoadNews.Door, W.who[i]!, W.x[i]!, W.z[i]!, i); }
  }
}
const allIn = () => { for (let i = 0; i < BEHIND; i++) if (W.who[i]! >= 0 && W.lit[i] && !W.home[i]) return false; return true; };

/** In the register, by walker: how often each was walked home; and the numbers of the whole of it. */
export const WALKED: readonly string[] = Array.from({ length: WALKERS }, (_, i) => `walked.${i}`);
export const ROAD_COUNTS = { furthest: 'job.home.further', walked: 'job.home.walked', most: 'job.home.most', all: 'job.home.all', met: 'job.home.met' } as const;

// ------------------------------------------------------------------------------------------ keeping it

function note(g: Game): RoadSave { return { room: road.room, at: 1, way: Array.from(road.way), who: Array.from(W.who), lit: Array.from(W.lit), out: Array.from(W.out), life: Math.round(Health.hp[g.player]! / Health.max[g.player]! * 1000) / 1000, drinks: g.ps.chrism, purse: road.purse, met: road.met, stone: road.stone, woken: road.woken, seconds: Math.floor(g.level.job?.seconds ?? 0) }; } // alloc-ok: once at each post, for the save
function goOn(g: Game, r: RoadSave) {
  const rooms = roomsOf(g), room = rooms[r.room]; if (!room || room.arms.length === 0) return false;
  W.who.set(r.who); W.lit.set(r.lit); W.out.set(r.out); road.way.set(r.way); road.met = r.met; road.stone = r.stone; road.woken = r.woken; road.purse = r.purse; road.room = r.room; road.stretch = room.row; road.kind = road.asked = ROOM_KINDS.indexOf(room.kind); road.bench = 1;
  const p = g.player, lane = g.dungeon.road!.lanes[room.lane], m = lane ?? room; if (!g.nav.nearestFree(m.x, m.z, 0.6, spot)) { spot[0] = room.x; spot[1] = room.z; }
  Transform.x[p] = Transform.px[p] = spot[0]!; Transform.z[p] = Transform.pz[p] = spot[1]!; Health.hp[p] = Health.max[p]! * r.life; g.ps.chrism = Math.min(g.ps.chrismMax, r.drinks);
  for (let i = 0; i < BEHIND; i++) { W.x[i] = W.px[i] = spot[0]!; W.z[i] = W.pz[i] = spot[1]!; }
  if (W.who.includes(Walker.Nobody)) another(g);
  count(g); S.resumes = true; g.level.job!.seconds = r.seconds;
  return true;
}

export const homeJob: Job = {
  id: JobId.Home, area: AreaId.Abbey, plain: true,
  init(g) {
    // The windows at the top are dark until somebody is home.
    for (const l of g.level.arenaLamps) l.lit = false;
    Object.assign(S, clean); Object.assign(road, { on: true, stretch: 0, room: 0, kind: 0, asked: 0, stage: Stage.Walk, since: 0, waits: -1, waitsX: 0, waitsZ: 0, today: -1, purse: 0, bench: 0, scene: -1, touched: false, ending: -1, part: 0, stone: 0, woken: false, home: 0, score: 0, first: 0, met: 0, blows: 0, kept: null });
    for (let z = 1; z <= 3; z++) g.level.water[z] = R.narrow.ebb;
    C.n = 0; W.who.fill(-1); W.lit.fill(0); W.home.fill(0); W.ducks.fill(1); W.down.fill(0); W.out.fill(0); W.pace.fill(0); W.rot.fill(0); road.gifts.fill(0); road.kin.fill(0); road.wares.fill(-1); road.sold.fill(0); road.way.fill(-1); X.on.fill(0); T.head = T.count = 0; road.tug.fill(0); road.wanted.fill(0); road.gust.at = 0; road.gust.walked = 0;
    refreshStats(g); g.ps.chrism = Math.min(g.ps.chrismMax, R.drinks);
  },
  enter(g) {
    gather(g);
    const r = road.resumes; road.resumes = null;
    if (r && goOn(g, r)) { post(g, Stage.Choose); return; }
    S.gate = -1; road.room = 0;
    begins(g);
  },
  step(g, dt) {
    const p = g.player, x = Transform.x[p]!, z = Transform.z[p]!;
    road.since += dt;
    keep(g, dt); treads(x, z); gives(g, dt);
    if (road.gifts[Walker.Poacher]! > 0) notice(g, x, z);
    switch (road.stage) {
      case Stage.Walk: walk(g); break;
      case Stage.Arrive: shut(g); if (road.since >= R.arrive) { if (road.kind === Room.Bench || road.kind === Room.Cart || road.scene >= 0) { stock(g); over(g); } else to(Stage.Fight); } break;
      case Stage.Fight: shut(g); fight(g, dt); break;
      case Stage.Rest: shut(g); rest(g); choose(g); break;
      case Stage.Choose: shut(g); choose(g); break;
      case Stage.Hill: doors(g); break;
    }
    follow(g, dt);
  },
  goal(g) { const j = g.level.job!; j.goal = 0; j.n = road.stretch + 1; j.of = R.rows; j.bar = (road.stretch + road.part) / R.rows; j.danger = -1; },
  done: (g) => (road.stage === Stage.Hill && S.hill > 0 && allIn() && g.time - S.hill > R.hill.stays ? 1 : 0),
  score: () => road.score, reckon,
};
/** The road is over (systems/jobs.ts): pennies of the evening, and what goes into the register. `won`: she got there. Returns the pennies. */
function reckon(g: Game, won: boolean): number {
  const { counts } = g.home.register, purse = Math.round(road.purse * (won ? 1 : R.kept));
  road.purse = 0; road.kept = null;
  if (!won) return purse;
  let n = 0, met = 0;
  for (let i = 0; i < BEHIND; i++) if (W.who[i]! >= 0 && W.lit[i]) count1(counts, WALKED[W.who[i]!]!);
  for (let i = 0; i < WALKERS; i++) { if (counts[WALKED[i]!]! > 0) n++; if (road.met & (1 << i)) met++; }
  counts[ROAD_COUNTS.walked] = (counts[ROAD_COUNTS.walked] ?? 0) + road.home; counts[ROAD_COUNTS.most] = Math.max(counts[ROAD_COUNTS.most] ?? 0, road.home); counts[ROAD_COUNTS.all] = n; counts[ROAD_COUNTS.met] = Math.max(counts[ROAD_COUNTS.met] ?? 0, met);
  // With nobody behind her it was a walk, and the next one is no longer for it.
  if (road.home > 0) counts[ROAD_COUNTS.furthest] = Math.max(counts[ROAD_COUNTS.furthest] ?? 0, g.run.round + road.further);
  return purse;
}
const count1 = (counts: Record<string, number>, id: string) => { counts[id] = (counts[id] ?? 0) + 1; };
/** She is close enough now, or one of them has been hurt. */
function notice(g: Game, x: number, z: number) {
  const q = everybody(), d = GIFT.poacher.near;
  for (let i = 0; i < q.count; i++) { const e = q.ids[i]!; if ((Transform.x[e]! - x) ** 2 + (Transform.z[e]! - z) ** 2 < d * d || Health.hp[e]! < Health.max[e]!) wake(g, e, 0.15); }
}
/** Three things on the cart; a light put right among them when somebody sits by the road. */
function stock(g: Game) {
  if (road.kind !== Room.Cart) return;
  const none = firstOut() < 0, off = none ? Ware.Light : g.rng.int(0, 3); let n = 0;
  for (let w = 0; w < 4; w++) if (w !== off) road.wares[n++] = w;
}
