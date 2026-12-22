/**
 * What the dead of the Long Field share: what Gleaners make off with, who of the Crowmen is about, and the birds.
 * Nothing a Gleaner takes is ever gone: a keepsake stays the same thing on the floor (Loot), it only goes with her until she puts it down, and
 * she takes plain ones alone. The pennies' worth she finds on a body is found money: it was on nobody's list.
 */
import type { Query } from '../../core/ecs.ts';
import { Ev, type EventReader } from '../../core/events.ts';
import { resetBirds } from '../birds.ts';
import { play } from '../anim.ts';
import { Anim, Brain, Corpse, Fighter, Health, Loot, Model, Transform } from '../components.ts';
import { cornAt } from '../corn.ts';
import { CROWMAN, GLEANER } from '../data/fielddead.ts';
import type { Game } from '../game.ts';
import { Clip, ModelId, Rarity, Side } from '../ids.ts';
import { pay } from '../systems/trade.ts';
import { ctx, enter, her, Mind, S } from './mind.ts';

let news: EventReader | null = null, lying: Query | null = null, gleaners = 0, given = 0, nextThief = 0;
/** What the finished left for her: where, and until when. */
const HEAPS = 6, heapX = new Float32Array(HEAPS), heapZ = new Float32Array(HEAPS), heapTill = new Float64Array(HEAPS);
const Doing = { Nothing: 0, Fetching: 1, Off: 2 } as const;
/** Who has something, or is after it. thing: the keepsake's handle, or 0 for pennies' worth. */
export const thieves = {
  who: new Int32Array(GLEANER.thieves), thing: new Int32Array(GLEANER.thieves), doing: new Uint8Array(GLEANER.thieves), heap: new Int8Array(GLEANER.thieves),
  x: new Float32Array(GLEANER.thieves), z: new Float32Array(GLEANER.thieves), since: new Float64Array(GLEANER.thieves),
};
/** When the next clod may be thrown, whoever throws it. */
export const clods = { next: 0 };
/** The Crowmen who are about, nearest first. */
const near = new Int32Array(CROWMAN.awake), nearness = new Float32Array(CROWMAN.awake);
const spot = new Float32Array(2);

export function resetField(g: Game) {
  news = g.events.reader(); lying = g.world.query(Transform, Loot);
  gleaners = given = nextThief = clods.next = 0; heapTill.fill(0); thieves.doing.fill(0); thieves.who.fill(0); thieves.thing.fill(0);
  resetBirds();
  for (const at of g.dungeon.scarecrows ?? []) {
    const { world } = g, e = world.spawn();
    if (e < 0) return;
    // Like the people of the Late House: something to look at, and nothing that can be hurt.
    world.add(e, Transform); world.add(e, Model); world.add(e, Anim);
    Transform.x[e] = Transform.px[e] = at.x; Transform.z[e] = Transform.pz[e] = at.z; Transform.rot[e] = Transform.prot[e] = at.rot;
    const seed = (at.x * 0.37 + at.z * 0.71) % 1;
    Model.id[e] = ModelId.Crowman; Model.scale[e] = 0.94 + seed * 0.12; Model.seed[e] = seed;
    Anim.rate[e] = 1; Anim.blend[e] = 1;
    // Most hold their arms out. One in five has let one hang.
    play(e, seed > 0.8 ? Clip.speak : Clip.idle, 1, 0, true);
  }
}

/** Whether the corn stands high enough where this one lies to hide it. */
export const inCorn = (g: Game, e: number) => cornAt(g, Transform.x[e]!, Transform.z[e]!) >= GLEANER.hides;
/** It gets up out of the corn. */
export function rustle(g: Game, e: number, seconds: number) { const k = g.events.emit(Ev.Splash, e, -1, 2, Transform.x[e], 0, Transform.z[e], 0.7); g.events.w[k] = seconds; }

/** Once a step, before anybody thinks. */
export function stepField(g: Game, brains: Query) {
  const r = news!, ev = g.events;
  while (r.next()) {
    const i = r.i;
    if (gleaners === 0 || ev.type[i] !== Ev.Death || ev.a[i] === g.player || given >= GLEANER.most || !g.world.has(ev.a[i]!, Fighter) || Fighter.side[ev.a[i]!] !== Side.Dead) continue;
    if (g.rng.chance(GLEANER.leaves)) for (let k = 0; k < HEAPS; k++) if (g.time > heapTill[k]!) { heapTill[k] = g.time + GLEANER.lies; heapX[k] = ev.x[i]!; heapZ[k] = ev.z[i]!; break; }
  }
  carry(g);
  if (g.tick % 12 === 0) about(g, brains);
}

/** Who of them is about, and whether one of the others could make off with something. */
function about(g: Game, brains: Query) {
  gleaners = 0;
  let n = 0;
  for (let i = 0; i < brains.count; i++) {
    const e = brains.ids[i]!, kind = Brain.kind[e]!;
    if (kind === ModelId.Gleaner) { if (!g.world.has(e, Corpse)) gleaners++; continue; }
    if (kind !== ModelId.Crowman || Brain.state[e]! < S.Alert || g.world.has(e, Corpse)) continue;
    // Whoever was about stays about unless another has come well nearer; nobody is stopped in the middle of a blow.
    const d = Brain.state[e] === S.Attack ? -10 : Mind.dist[e]! - (Mind.count[e] === 1 ? 2 : 0);
    Mind.count[e] = 0;
    let j = n < CROWMAN.awake ? n++ : nearness[n - 1]! > d ? n - 1 : -1;
    if (j < 0) continue;
    while (j > 0 && nearness[j - 1]! > d) { nearness[j] = nearness[j - 1]!; near[j] = near[j - 1]!; j--; }
    nearness[j] = d; near[j] = e;
  }
  for (let i = 0; i < n; i++) Mind.count[near[i]!] = 1;
  if (gleaners === 0 || ctx.playerDead || g.time < nextThief) return;
  for (let s = 0; s < GLEANER.thieves; s++) if (thieves.doing[s] === Doing.Nothing) { tempt(g, brains, s); return; }
}

function tempt(g: Game, brains: Query, s: number) {
  const q = lying!;
  for (let i = 0; i < q.count; i++) {
    const t = q.ids[i]!;
    if (Loot.rarity[t] !== Rarity.Plain || Loot.age[t]! < GLEANER.lain || taken(g.world.ref(t))) continue;
    if (send(g, brains, s, Transform.x[t]!, Transform.z[t]!)) { thieves.thing[s] = g.world.ref(t); return; }
  }
  for (let k = 0; k < HEAPS; k++) {
    if (g.time > heapTill[k]! || heapTill[k]! - g.time > GLEANER.lies - GLEANER.lain * 0.5) continue;
    if (send(g, brains, s, heapX[k]!, heapZ[k]!)) { thieves.thing[s] = 0; thieves.heap[s] = k; heapTill[k] = 0; return; }
  }
}
function taken(thing: number) { for (let s = 0; s < GLEANER.thieves; s++) if (thieves.doing[s] !== Doing.Nothing && thieves.thing[s] === thing) return true; return false; }
/** The nearest who has nothing better to do goes for what lies at (x, z). */
function send(g: Game, brains: Query, s: number, x: number, z: number): boolean {
  if ((x - her.x) ** 2 + (z - her.z) ** 2 < GLEANER.mine * GLEANER.mine) return false;
  let best = -1, d2 = GLEANER.look * GLEANER.look;
  for (let i = 0; i < brains.count; i++) {
    const e = brains.ids[i]!;
    if (Brain.kind[e] !== ModelId.Gleaner || Brain.state[e] !== S.Hunt || Mind.ally[e] !== 0 || g.world.has(e, Corpse)) continue;
    const dx = Transform.x[e]! - x, dz = Transform.z[e]! - z, d = dx * dx + dz * dz;
    if (d < d2 && g.nav.lineClear(Transform.x[e]!, Transform.z[e]!, x, z, 0.3)) { d2 = d; best = e; }
  }
  if (best < 0) return false;
  thieves.who[s] = g.world.ref(best); thieves.doing[s] = Doing.Fetching; thieves.x[s] = x; thieves.z[s] = z; thieves.since[s] = g.time;
  enter(best, S.Fetch, GLEANER.fetchFor);
  return true;
}

/** Which of the thieves this one is, or -1. */
export function thief(g: Game, e: number): number {
  const me = g.world.ref(e);
  for (let s = 0; s < GLEANER.thieves; s++) if (thieves.doing[s] !== Doing.Nothing && thieves.who[s] === me) return s;
  return -1;
}
/** She has it in her apron. False when somebody was quicker. */
export function takes(g: Game, s: number, e: number): boolean {
  if (thieves.thing[s] !== 0 && g.world.deref(thieves.thing[s]!) < 0) return false;
  thieves.doing[s] = Doing.Off; thieves.since[s] = g.time;
  g.events.emit(Ev.Gleaned, e, thieves.thing[s] !== 0 ? g.world.deref(thieves.thing[s]!) : -1, 0, Transform.x[e], 0, Transform.z[e]);
  return true;
}
/** Down with it where she stands. `hers`: it was knocked out of her apron, so what is only pennies' worth goes to whoever did it. */
export function putDown(g: Game, s: number, hers: boolean) {
  const e = g.world.deref(thieves.who[s]!), t = thieves.thing[s] !== 0 ? g.world.deref(thieves.thing[s]!) : -1, off = thieves.doing[s] === Doing.Off, x = thieves.x[s]!, z = thieves.z[s]!;
  thieves.doing[s] = Doing.Nothing; thieves.who[s] = 0; nextThief = g.time + (off ? GLEANER.again : 1);
  if (off) {
    if (t >= 0) {
      const free = g.nav.nearestFree(x, z, 0.35, spot);
      Transform.x[t] = Transform.px[t] = free ? spot[0]! : x; Transform.z[t] = Transform.pz[t] = free ? spot[1]! : z; Transform.y[t] = Transform.py[t] = 0; Loot.age[t] = 0;
    } else if (thieves.thing[s] === 0 && hers) { given++; pay(g, GLEANER.worth, x, z); }
    g.events.emit(Ev.Gleaned, e, t, hers ? 1 : 2, x, 0, z);
  }
  thieves.thing[s] = 0;
  if (e >= 0 && g.world.has(e, Brain) && !g.world.has(e, Corpse) && (Brain.state[e] === S.Fetch || Brain.state[e] === S.MakeOff)) { enter(e, S.Hunt); Mind.standing[e] = 0; }
}
/** What she has goes where she goes, until a blow, a stagger or her end makes her let go of it. */
function carry(g: Game) {
  for (let s = 0; s < GLEANER.thieves; s++) {
    if (thieves.doing[s] === Doing.Nothing) continue;
    const e = g.world.deref(thieves.who[s]!), off = thieves.doing[s] === Doing.Off;
    if (e < 0 || !g.world.has(e, Brain) || g.world.has(e, Corpse) || Brain.state[e] !== (off ? S.MakeOff : S.Fetch) || Health.hurtAt[e]! > thieves.since[s]!) { putDown(g, s, true); continue; }
    if (!off) continue;
    const x = Transform.x[e]!, z = Transform.z[e]!;
    thieves.x[s] = x; thieves.z[s] = z;
    const t = thieves.thing[s] !== 0 ? g.world.deref(thieves.thing[s]!) : -1;
    // Taken back out of her arms.
    if (thieves.thing[s] !== 0 && t < 0) { putDown(g, s, false); continue; }
    if (t < 0) continue;
    Transform.x[t] = x + Math.sin(Transform.rot[e]!) * 0.3; Transform.z[t] = z + Math.cos(Transform.rot[e]!) * 0.3; Transform.y[t] = 0.4; Loot.age[t] = 0.4;
  }
}
