/**
 * The four bigger happenings (docs/NIGHTS.md, 9): a minute or two each, with something to choose in them, in any place, on about every second night.
 *
 *   cake      a wedding that never got to its dancing: guests come to blow the candle out and are turned round by whoever stands in their way,
 *             and there are steps on the floor for whoever has a moment
 *   cards     three round a lamp and a game that goes to nine: another card, that will do, or let her have it
 *   well      three questions about tonight: a right one goes in the pot, a wrong one empties it, not knowing costs nothing
 *   likeness  somebody draws her, alone or with whoever she has fetched, and it hangs in the Late House afterwards
 *
 * What there is to be seen and read is in `scene`; Ev.Happen's Step says what has just been done, `v` by Did. Each ends by itself when she walks off.
 */
import { Rng, turn } from '../../core/math.ts';
import { play } from '../anim.ts';
import { turnOf } from '../almanack.ts';
import { Anim, Health, Model, Motion, Transform } from '../components.ts';
import { ACROSS, DRAWN, HAPPEN as N, Happen, Is, Now } from '../data/happenings.ts';
import { KINDNESS_IDS } from '../data/nights.ts';
import { smallOne, under } from '../foes.ts';
import type { Game } from '../game.ts';
import { AREA_COUNT, Clip, Rarity } from '../ids.ts';
import { keeperOf, PLACES } from '../text.ts';
import { CAKE, CARDS, LIKENESS, numberWord, WELL } from '../words/happenings.ts';
import { KINDNESSES } from '../words/nights.ts';
import { beside, close, find, more, quiet, say, somebody, stood, things as T, up } from './aside.ts';
import { anyKind, give } from './kindness.ts';
import { dropLoot, levelOf } from './loot.ts';
import { pay } from './trade.ts';

/** `v` of a Step, by which of the four it is. */
export const Did = { Step: 1, Puff: 2, Turned: 3, Card: 1, Won: 2, Lost: 3, Drop: 1, Right: 2, Wrong: 3, Unsure: 4, Came: 1, Moved: 2 } as const;
const GUESTS = 14, POINTS = 160, EACH = 0.4;
/** For whoever shows it. One of each a night, so there is one of everything. */
export const scene = {
  /** What was said last, and over the thing itself: put together when it changes, never in the loop. */ said: '', done: '', name: '', line: '',
  /** What the three places to stand on say. */ choices: ['', '', ''], under: ['', '', ''], /** Whether they are to be chosen now. */ open: false,
  /** The candle on the cake, 1 to 0, and how many steps she has danced. */ flame: 1, danced: 0, /** Which place round the cake is next, and how much of its time is gone. */ place: 0, late: 0,
  /** Cards: hers, the other's, and pennies on it. */ mine: 0, hers: 0, stake: 0, /** Hers are turned over. */ shown: false,
  /** The well: what is in the pot. */ pot: 0,
  /** The likeness: how many stand in the row beside her, and how far he has got. */ inRow: 0, drawn: 0,
};
/** Where the ones who are fetched stand, in metres along the row. */
const ROW = [-1.65, -0.55, 1.65] as const;
const at = { time: 0, next: 0, puffs: 0, guests: 0, turned: 0, found: 0, hand: 0, read: 0, wins: 0, let: 0, drops: 0, asked: 0, right: 0, rights: 0, way: 0, came: 0, sent: false, wait: 0 };
const fresh = { ...at }, blank = { said: '', done: '', name: '', line: '', open: false, flame: 1, danced: 0, place: 0, late: 0, mine: 0, hers: 0, stake: 0, shown: false, pot: 0, inRow: 0, drawn: 0 };
const who = new Int32Array(GUESTS), doing = new Uint8Array(GUESTS), step = new Int32Array(GUESTS), trail = new Float32Array(POINTS * 2), spot = new Float32Array(2);
interface Question { asks: string; right: string; wrong: string }
let asks: Question[] = [], dice = new Rng(1);
export function clearScenes() { Object.assign(at, fresh); Object.assign(scene, blank); who.fill(0); doing.fill(0); step.fill(0); asks = []; }
/** Pennies that fell tonight, since the page was opened: what may be played for. */
export const found = (n: number) => { at.found += n; };
/** Nobody walks on while nobody is thinking for them. */
export function stay(g: Game) { for (let i = 0; i < GUESTS; i++) { const e = who[i] ? g.world.deref(who[i]!) : -1; if (e >= 0) Motion.vx[e] = Motion.vz[e] = 0; } }

function one(g: Game, x: number, z: number, rot: number, clip: number): number {
  const r = somebody(g, smallOne(g), x, z, rot, clip), e = g.world.deref(r);
  if (e >= 0) { Health.invuln[e] = Infinity; Model.flame[e] = 0.4; }
  return r;
}
const seated = (e: number) => { Motion.vx[e] = Motion.vz[e] = 0; Model.flame[e] = 0.7; play(e, Clip.sit, 1.3, 0.3, false, true); };
const step1 = (g: Game, i: number, did: number, said: string) => { scene.said = said; say(g, i, Now.Step, did); };
/** Over, whichever way: nobody goes on walking. */
function ends(g: Game, i: number, done: boolean, said = '') { scene.done = said; scene.open = false; stay(g); close(g, i, done); }
/** A kindness for tonight, or pennies where there is none to be had. */
function kindness(g: Game, x: number, z: number) { const k = under(g, 'nobody') ? -1 : anyKind(g); if (k < 0 || !give(g, k)) pay(g, more(g, N.dinner.pennies, 6), x, z); } // alloc-ok: once in a night

/** Thing `i` is set out: who sits there from the beginning. */
export function sets(g: Game, i: number) {
  const of = T.of[i]!, part = T.part[i]!, x = T.x[i]!, z = T.z[i]!;
  if (part > 0) T.is[i] = Is.Away;
  if (of === Happen.cards && part === 0) {
    who[0] = one(g, x - 1.05, z - 1.05, Math.PI / 4, Clip.sit); who[1] = one(g, x - 1.5, z + 0.3, Math.PI / 2 + 0.2, Clip.sit); who[2] = one(g, x + 0.3, z - 1.5, -0.2, Clip.sit);
  } else if (of === Happen.likeness && part === 0) { T.ref[i] = one(g, x + 0.55 * ACROSS, z + 0.55 * ACROSS, Math.PI / 4 + Math.PI, Clip.sit); const e = g.world.deref(T.ref[i]!); if (e >= 0) Model.flame[e] = 0.9; }
  else if (of === Happen.likeness && part > 1) T.ref[i] = one(g, x, z, T.rot[i]!, Clip.sit);
}

/** Seconds she must stand on one of three places before it counts. 0: none yet, else which. */
function chosen(g: Game, of: number, dt: number, x: number, z: number, choose: number, on: number): number {
  let got = 0;
  for (let i = 0; i < T.count; i++) {
    const part = T.part[i]!;
    if (T.of[i] !== of || part === 0) continue;
    if (g.time < at.read || !beside(i, x, z, on)) { T.held[i] = g.time < at.read ? 0 : Math.max(0, T.held[i]! - dt * 3); continue; }
    T.held[i] = T.held[i]! + dt / choose;
    if (T.held[i]! >= 1) got = part;
  }
  if (got) for (let i = 0; i < T.count; i++) if (T.of[i] === of && T.part[i]! > 0) T.held[i] = 0;
  return got;
}
function lays(of: number) { for (let i = 0; i < T.count; i++) if (T.of[i] === of && T.part[i]! > 0) { T.is[i] = Is.Waits; T.seen[i] = 1; T.held[i] = 0; } }
const begun = (g: Game, i: number) => { dice = new Rng((g.dungeon.seed ^ Math.imul(turnOf(g) + 7, 0x2545f491) ^ Math.imul(T.of[i]!, 0x9e3779b1)) >>> 0); T.is[i] = Is.Busy; T.held[i] = 0; at.time = 0; }; // alloc-ok: once in a night

// ------------------------------------------------------------------------------------------- the cake

export function cake(g: Game, i: number, dt: number, x: number, z: number) {
  const C = N.cake, to = find(Happen.cake, 1), cx = T.x[i]!, cz = T.z[i]!;
  if (to < 0) return;
  if (T.is[i] === Is.Waits) {
    if (!stood(g, i, C.hold, dt, x, z, 1.9)) return;
    begun(g, i); at.next = C.first; at.guests = 0; at.puffs = 0; scene.flame = 1; scene.danced = 0; T.is[to] = Is.Waits; T.seen[to] = 1; onward(i, to, Math.round(Math.atan2(x - cx, z - cz) / (Math.PI * 2) * C.places + C.places)); say(g, i, Now.Begins);
    return;
  }
  at.time += dt; T.held[i] = Math.min(1, at.time / C.lasts);
  if (g.ps.dead || !beside(i, x, z, C.leave)) { home(g); ends(g, i, false); return; }
  if (at.time >= C.lasts) {
    const n = scene.danced; home(g); ends(g, i, true);
    pay(g, more(g, C.pennies, 6) + n * C.each, cx, cz); if (n >= C.whole) kindness(g, x, z); else dropLoot(g, x, z, levelOf(g), Rarity.Kept);
    return;
  }
  if (at.guests < C.guests && at.time >= at.next && at.time < C.lasts - 3) { at.next = at.time + C.every; comes(g, cx, cz); }
  for (let k = 0; k < at.guests; k++) {
    const e = doing[k] === 1 ? g.world.deref(who[k]!) : -1;
    if (e < 0) continue;
    const ex = Transform.x[e]!, ez = Transform.z[e]!, dx = cx - ex, dz = cz - ez, d = Math.sqrt(dx * dx + dz * dz) || 1;
    if ((ex - x) ** 2 + (ez - z) ** 2 < C.turns * C.turns) { doing[k] = 2; seated(e); Transform.rot[e] = Math.atan2(x - ex, z - ez); step1(g, i, Did.Turned, at.turned++ ? '' : CAKE.turned); continue; }
    if (d < C.blows) {
      doing[k] = 2; seated(e); scene.flame -= C.puff; at.puffs++;
      if (scene.flame <= 0) { scene.flame = 0; home(g); ends(g, i, false); return; }
      step1(g, i, Did.Puff, CAKE.puffs[at.puffs - 1] ?? ''); continue;
    }
    Motion.vx[e] = dx / d * C.speed; Motion.vz[e] = dz / d * C.speed; Transform.rot[e] = turn(Transform.rot[e]!, Math.atan2(dx, dz), 8 * dt); play(e, Clip.walk, 1.25, 0.2, true);
  }
  // The dance waits for nobody, and minds nothing.
  scene.late += dt / C.step; T.held[to] = Math.min(1, scene.late);
  if (beside(to, x, z, C.on)) { scene.danced++; step1(g, to, Did.Step, CAKE.danced[scene.danced] ?? ''); onward(i, to, scene.place + 1 + dice.int(0, 2)); }
  else if (scene.late >= 1) onward(i, to, scene.place + 1);
}
function onward(i: number, to: number, place: number) {
  const C = N.cake, a = ((scene.place = place % C.places) / C.places) * Math.PI * 2;
  T.x[to] = T.x[i]! + Math.sin(a) * C.ring; T.z[to] = T.z[i]! + Math.cos(a) * C.ring; T.rot[to] = a + Math.PI / 2; T.held[to] = scene.late = 0;
}
/** Another guest, out of the dark, with a straight way to the cake. */
function comes(g: Game, cx: number, cz: number) {
  const C = N.cake, a0 = dice.range(0, Math.PI * 2);
  for (let far: number = C.from; far > 3.5; far -= 1.3) for (let k = 0; k < 9; k++) {
    const a = a0 + k * 2.399;
    if (!g.nav.nearestFree(cx + Math.sin(a) * far, cz + Math.cos(a) * far, 0.45, spot) || !g.nav.lineClear(cx, cz, spot[0]!, spot[1]!, 0.3) || Math.hypot(spot[0]! - cx, spot[1]! - cz) < 3) continue;
    const n = at.guests; who[n] = one(g, spot[0]!, spot[1]!, a + Math.PI, Clip.walk); if (!who[n]) return;
    doing[n] = 1; at.guests++; return;
  }
}
/** Whoever is nearest to the cake and on the way there, or -1. */
export function nextGuest(g: Game, x: number, z: number): number {
  let best = -1, least = Infinity;
  for (let k = 0; k < at.guests; k++) { const e = doing[k] === 1 ? g.world.deref(who[k]!) : -1; if (e < 0) continue; const d = (Transform.x[e]! - x) ** 2 + (Transform.z[e]! - z) ** 2; if (d < least) { least = d; best = e; } }
  return best;
}
/** Whoever is still on the way sits down where they are. */
function home(g: Game) { for (let k = 0; k < at.guests; k++) { const e = g.world.deref(who[k]!); if (e >= 0 && doing[k] === 1) { doing[k] = 2; seated(e); } } }

// ------------------------------------------------------------------------------------------ the cards

export function cards(g: Game, i: number, dt: number, x: number, z: number) {
  const C = N.cards;
  if (T.is[i] === Is.Waits) {
    if (!stood(g, i, C.hold, dt, x, z, 1.7)) return;
    begun(g, i); lays(Happen.cards); at.hand = 0; at.wins = at.let = 0; say(g, i, Now.Begins); deal(g);
    return;
  }
  if (g.ps.dead || !beside(i, x, z, C.leave)) { ends(g, i, false); return; }
  scene.open = g.time >= at.read;
  if (at.sent && scene.open) { at.sent = false; if (++at.hand >= C.hands) { played(g, i, x, z); return; } deal(g); return; }
  if (at.sent) return;
  const p = chosen(g, Happen.cards, dt, x, z, C.choose, C.on);
  if (!p) return;
  if (p === 1) {
    const card = dice.int(1, C.most + 1); scene.mine += card;
    if (scene.mine > C.aim) { hand(g, i, -1, CARDS.over.replace('~', numberWord(scene.mine))); return; } // alloc-ok: a card at a time
    score(g); step1(g, i, Did.Card, CARDS.card.replace('~', numberWord(card))); // alloc-ok: a card at a time
  } else if (p === 2) hand(g, i, Math.sign(scene.mine - scene.hers), scene.mine > scene.hers ? CARDS.won : scene.mine < scene.hers ? CARDS.lost : CARDS.same);
  else { at.let++; hand(g, i, -1, CARDS.let); }
}
/** Two cards for her, and the other one shows what she has. */
function deal(g: Game) {
  const C = N.cards;
  scene.mine = dice.int(1, 5) + dice.int(1, 5); scene.hers = dice.int(6, C.aim); scene.shown = false;
  scene.stake = at.found >= C.stake && g.ps.pennies >= C.stake ? C.stake : 0;
  for (let k = 0; k < 3; k++) { scene.choices[k] = CARDS.choices[k]![0]!; scene.under[k] = CARDS.choices[k]![1]!; }
  score(g);
}
function score(g: Game) { scene.name = CARDS.score.replace('~', numberWord(scene.mine)) + numberWord(scene.hers); scene.line = scene.stake ? CARDS.under[at.hand]! : CARDS.buttons; at.read = g.time + N.cards.read; scene.open = false; } // alloc-ok: a card at a time
function hand(g: Game, i: number, won: number, said: string) {
  const { ps } = g, S = scene.stake;
  scene.shown = true; at.sent = true; at.read = g.time + N.cards.read + 0.5; scene.open = false;
  if (won > 0) { at.wins++; pay(g, S || N.cards.buttons, T.x[i]!, T.z[i]!); } else if (won < 0) { ps.pennies -= Math.min(ps.pennies, S); at.found -= S; }
  g.home.saveVersion++;
  step1(g, i, won > 0 ? Did.Won : won < 0 ? Did.Lost : Did.Card, said);
}
function played(g: Game, i: number, x: number, z: number) {
  for (let k = 0; k < 3; k++) { const e = g.world.deref(who[k]!); if (e >= 0) Model.flame[e] = 1; }
  ends(g, i, true, at.let > 0 ? CARDS.thanks : '');
  pay(g, more(g, N.cards.pennies, 5), T.x[i]!, T.z[i]!);
  if (at.let > 0) kindness(g, x, z); else if (at.wins > 1) dropLoot(g, x, z, levelOf(g), Rarity.Kept);
}

// ------------------------------------------------------------------------------------------- the well

export function well(g: Game, i: number, dt: number, x: number, z: number) {
  const C = N.well;
  if (T.is[i] === Is.Waits) {
    if (!stood(g, i, C.hold, dt, x, z, 1.9)) return;
    begun(g, i); at.drops = dice.int(2, 6); at.next = C.listen; at.asked = -1; at.rights = 0; scene.pot = 0; at.guests = 0; scene.name = ''; asks = questions(g); say(g, i, Now.Begins);
    return;
  }
  if (g.ps.dead || !beside(i, x, z, C.leave)) { ends(g, i, false); return; }
  at.time += dt;
  if (at.guests < at.drops) { if (at.time >= at.next) { at.guests++; at.next += C.drop * (0.7 + 0.5 * dice.next()); step1(g, i, Did.Drop, ''); if (at.guests === at.drops) at.next = at.time + C.listen; } return; }
  if (at.asked < 0) { if (at.time >= at.next) { lays(Happen.well); ask(g, 0); } return; }
  scene.open = g.time >= at.read;
  if (at.sent) { if (!scene.open) return; at.sent = false; if (at.asked + 1 >= asks.length) { heard(g, i, x, z); return; } ask(g, at.asked + 1); return; }
  const p = chosen(g, Happen.well, dt, x, z, C.choose, C.on);
  if (!p) return;
  const q = asks[at.asked]!;
  at.sent = true; at.read = g.time + C.read; scene.open = false;
  if (p === 3) step1(g, i, Did.Unsure, WELL.honest);
  else if (p === at.right) { scene.pot += C.each; step1(g, i, Did.Right, WELL.right[at.rights++] ?? ''); }
  else { scene.pot = 0; step1(g, i, Did.Wrong, WELL.wrong.replace('~', q.right.charAt(0).toLowerCase() === q.right.charAt(0) || /^(None|One|Two|Three|Four|Five|Six|About|Fewer)/.test(q.right) ? q.right.toLowerCase() : q.right)); } // alloc-ok: three times in a night
}
function ask(g: Game, n: number) {
  const q = asks[n]!; at.asked = n; at.right = dice.int(1, 3); at.read = g.time + N.well.read * 0.5; scene.open = false;
  scene.name = q.asks; scene.line = scene.pot ? WELL.pot.replace('~', String(scene.pot)) : WELL.first; // alloc-ok: three times in a night
  for (let k = 0; k < 2; k++) { scene.choices[k] = k + 1 === at.right ? q.right : q.wrong; scene.under[k] = ''; }
  scene.choices[2] = WELL.unsure[0]; scene.under[2] = WELL.unsure[1];
}
/** Which of the two that may be right is: for the test player. */
export const wellKnows = () => at.right;
function heard(g: Game, i: number, x: number, z: number) {
  const n = at.rights, pot = scene.pot;
  ends(g, i, pot > 0 || n > 0);
  if (pot > 0) pay(g, more(g, pot, n * 2), T.x[i]!, T.z[i]!);
  if (n > 2) dropLoot(g, x, z, levelOf(g), Rarity.Cherished); else if (n === 2) dropLoot(g, x, z, levelOf(g), Rarity.Kept);
}
const big = (s: string) => s.charAt(0).toUpperCase() + s.slice(1); // alloc-ok: once in a night
/** Three things about tonight. The first is always what she has just heard. */
function questions(g: Game): Question[] {
  const lv = g.level, d = g.dungeon, can: Question[] = [], other = (n: number, least: number, most: number) => { const m = n + (dice.chance(0.5) ? 1 : -1); return m < least ? n + 1 : m > most ? n - 1 : m; }, word = (n: number) => big(numberWord(n)); // alloc-ok: once in a night
  can.push({ asks: WELL.lamps, right: word(lv.lampsLit), wrong: word(other(lv.lampsLit, 0, d.lamps.length)) });
  const k = lv.kills, about = (n: number) => WELL.about.replace('~', String(n)); // alloc-ok: once in a night
  can.push(k < 10 ? { asks: WELL.off, right: WELL.fewer, wrong: about(20 + Math.round(k / 5) * 5) } : { asks: WELL.off, right: about(Math.round(k / 5) * 5), wrong: dice.chance(0.5) ? about(Math.round((k * 1.8 + 10) / 5) * 5) : k < 25 ? about(60) : about(Math.round((k * 0.45) / 5) * 5) }); // alloc-ok: once in a night
  const here = PLACES[lv.place], i = find(Happen.well, 0), room = d.rooms[d.roomOf[Math.floor(T.z[i]!) * d.w + Math.floor(T.x[i]!)]! - 1], place = room ? PLACES[room.place] : here, rest = d.rooms.filter((r) => PLACES[r.place].title !== place.title); // alloc-ok: once in a night
  if (rest.length) can.push({ asks: WELL.here, right: place.title, wrong: PLACES[rest[dice.int(0, rest.length)]!.place].title }); // alloc-ok: once in a night
  can.push({ asks: WELL.keeps, right: keeperOf(g.run.area).name, wrong: keeperOf((g.run.area + dice.int(1, AREA_COUNT)) % AREA_COUNT).name }); // alloc-ok: once in a night
  const has = g.run.order;
  if (has.length) { const a = has[dice.int(0, has.length)]!, not = KINDNESS_IDS.map((_, n) => n).filter((n) => !g.run.gifts[n]); can.push({ asks: WELL.left, right: KINDNESSES[KINDNESS_IDS[a]!].name, wrong: KINDNESSES[KINDNESS_IDS[not[dice.int(0, not.length)]!]!].name }); } // alloc-ok: once in a night
  for (let n = can.length - 1; n > 0; n--) { const j = dice.int(0, n + 1), q = can[n]!; can[n] = can[j]!; can[j] = q; }
  return [{ asks: WELL.drops, right: word(at.drops), wrong: word(other(at.drops, 1, 6)) }, can[0]!, can[1]!]; // alloc-ok: once in a night
}

// --------------------------------------------------------------------------------------- the likeness

export function likeness(g: Game, i: number, dt: number, x: number, z: number) {
  const L = N.likeness, mark = find(Happen.likeness, 1);
  if (mark < 0) return;
  if (T.is[i] === Is.Waits) {
    if (!stood(g, i, L.hold, dt, x, z, 1.9)) return;
    begun(g, i); at.came = 0; at.way = 0; scene.inRow = 0; trail[0] = x; trail[1] = z;
    for (let k = 0; k < T.count; k++) if (T.of[k] === Happen.likeness && T.part[k]! > 0) { T.is[k] = Is.Waits; T.seen[k] = 1; doing[T.part[k]!] = 0; }
    say(g, i, Now.Begins);
    return;
  }
  if (g.ps.dead) { ends(g, i, false); return; }
  // They walk where she walked, one behind the other.
  let h = at.way % POINTS;
  const lx = x - trail[h * 2]!, lz = z - trail[h * 2 + 1]!;
  if (lx * lx + lz * lz > EACH * EACH) { h = ++at.way % POINTS; trail[h * 2] = x; trail[h * 2 + 1] = z; }
  let going = 0; scene.inRow = 0;
  for (let k = 0; k < T.count; k++) {
    const part = T.part[k]!;
    if (T.of[k] !== Happen.likeness || part < 2) continue;
    const e = g.world.deref(T.ref[k]!);
    if (e < 0) continue;
    if (doing[part] === 0) {
      if (!beside(k, x, z, L.near) || !g.nav.sight(x, z, T.x[k]!, T.z[k]!)) continue;
      doing[part] = 1; step[part] = at.way; T.is[k] = Is.Busy; Model.flame[e] = 1; step1(g, k, Did.Came, LIKENESS.came[at.came++] ?? '');
    }
    const o = ROW[part - 2]!, ox = T.x[i]! - 2.6 * ACROSS + o * ACROSS, oz = T.z[i]! - 2.6 * ACROSS - o * ACROSS, ex = (T.x[k] = Transform.x[e]!), ez = (T.z[k] = Transform.z[e]!);
    if (doing[part] === 1 && (g.tick + part) % 10 === 0 && (ex - ox) ** 2 + (ez - oz) ** 2 < 64 && g.nav.lineClear(ex, ez, ox, oz, 0.3)) doing[part] = 2;
    if (doing[part] === 2) {
      if (to(e, ox - ex, oz - ez, 0.12, dt)) { Transform.rot[e] = turn(Transform.rot[e]!, Math.PI / 4, 6 * dt); scene.inRow++; } else going++;
      continue;
    }
    // Too far behind to know the way: she has it from where the trail begins now.
    if (at.way - step[part]! >= POINTS - 2) step[part] = at.way - POINTS + 3;
    const last = at.way - Math.ceil((L.behind * (part - 1)) / EACH), n = (step[part]! % POINTS) * 2;
    if (step[part]! >= last) { Motion.vx[e] = Motion.vz[e] = 0; if (Anim.clip[e] !== Clip.idle) play(e, Clip.idle, 1, 0.2, true); } else if (to(e, trail[n]! - ex, trail[n + 1]! - ez, 0.3, dt, Math.min(7, 2 + (last - step[part]!) * EACH * 1.5))) step[part] = step[part]! + 1;
    going++;
  }
  const p = g.player, still = beside(mark, x, z, L.on) && Motion.vx[p]! ** 2 + Motion.vz[p]! ** 2 < 0.36 && quiet(g, x, z, N.peace);
  if (!still) { if (scene.drawn > 0.25) step1(g, mark, Did.Moved, LIKENESS.moved); scene.drawn = T.held[mark] = at.wait = 0; return; }
  // He waits for whoever is still coming, but not for ever.
  if (going > 0 && scene.drawn === 0 && (at.wait += dt) < L.patience) return;
  T.held[mark] = scene.drawn = scene.drawn + dt / L.still;
  if (scene.drawn < 1) return;
  const n = scene.inRow, { counts } = g.home.register;
  scene.drawn = 1; counts[DRAWN] = n + 1;
  for (let k = 0; k < T.count; k++) if (T.of[k] === Happen.likeness && T.part[k]! > 1) { const e = g.world.deref(T.ref[k]!); if (e >= 0) Motion.vx[e] = Motion.vz[e] = 0; }
  up(g, i, x, z); ends(g, i, true);
  pay(g, more(g, L.pennies + n * L.each, 5), x, z); if (n >= L.many) kindness(g, x, z); else if (n > 0) dropLoot(g, x, z, levelOf(g), Rarity.Kept);
}
/** A step that way; true when they are there. */
function to(e: number, dx: number, dz: number, near: number, dt: number, least = 1.4): boolean {
  const d = Math.sqrt(dx * dx + dz * dz);
  if (d < near) { Motion.vx[e] = Motion.vz[e] = 0; if (near < 0.2) play(e, Clip.idle, 1, 0.25, true); return true; }
  const v = Math.min(7, Math.max(least, d * 4)); Motion.vx[e] = dx / d * v; Motion.vz[e] = dz / d * v; Transform.rot[e] = turn(Transform.rot[e]!, Math.atan2(dx, dz), 9 * dt); play(e, v > 3 ? Clip.run : Clip.walk, v > 3 ? 1.1 : 1.2, 0.15, true);
  return false;
}
