/**
 * The Toll House: hold the gate. The dead come up three roads and want through; the gate is a body on her side that some of them have come for
 * (`wanted` in enemies/allies.ts). What they drop mends it when she walks over it. Two fires slow whoever passes. Six waves in two minutes and a half.
 */
import { Ev, type EventReader } from '../../core/events.ts';
import { Brain, Fighter, Health, Model, Motion, Transform } from '../components.ts';
import type { Query } from '../../core/ecs.ts';
import { JobId, TOLL as T } from '../data/jobs.ts';
import { Trait } from '../data/nights.ts';
import { slow, spawnFighter } from '../damage.ts';
import { wanted } from '../enemies/allies.ts';
import { deadPower, isBig } from '../foes.ts';
import type { Game } from '../game.ts';
import { AreaId, ModelId, Side } from '../ids.ts';
import { kit } from '../player/state.ts';
import { crown } from '../systems/elites.ts';
import { bring, JobNews, say, stands, type Job } from './job.ts';

/** Ev.Job of its own. a: the gate or -1, x, z. Coin: one falls (v: seconds it lies). Mends: she has picked one up (v: share of the gate now). Struck: a blow on the gate (v: share). Falls: it is down. */
export const TollNews = { Coin: JobNews.Own, Mends: JobNews.Own + 1, Struck: JobNews.Own + 2, Falls: JobNews.Own + 3 } as const;
/** Pennies on the ground, for whoever draws them: there while `till` is ahead. */
export const COINS = 40;
export const coins = { x: new Float32Array(COINS), z: new Float32Array(COINS), from: new Float64Array(COINS), till: new Float64Array(COINS) };
/** The fires: until when each burns. */
export const fires = { till: new Float64Array(2) };

const S = { gate: 0, wave: 0, said: 0, next: 0, dogsLeft: 0, struckAt: 0, last: 0, foot: new Int32Array(3), big: new Int32Array(3), led: false };
const LED = [Trait.temper, Trait.late, Trait.lookedAfter, Trait.stove, Trait.plates, Trait.twice] as const;
let news: EventReader | null = null, brains: Query;

const share = (g: Game) => { const e = g.world.deref(S.gate); return e < 0 ? 0 : Math.max(0, Health.hp[e]! / Health.max[e]!); };

function drop(g: Game, x: number, z: number) {
  let i = 0;
  for (let k = 0; k < COINS; k++) { if (coins.till[k]! <= g.time) { i = k; break; } if (coins.till[k]! < coins.till[i]!) i = k; }
  const a = g.rng.range(0, 6.28), d = g.rng.range(0.1, 0.8);
  coins.x[i] = x + Math.sin(a) * d; coins.z[i] = z + Math.cos(a) * d; coins.from[i] = g.time; coins.till[i] = g.time + T.coin.lies;
  if (!g.nav.free(coins.x[i]!, coins.z[i]!, 0.3)) { coins.x[i] = x; coins.z[i] = z; }
  g.events.emit(Ev.Job, -1, i, TollNews.Coin, coins.x[i], 0, coins.z[i], T.coin.lies);
}
/** Walked over: it is owed to the gate. */
function gather(g: Game, x: number, z: number) {
  const e = g.world.deref(S.gate);
  for (let i = 0; i < COINS; i++) {
    if (coins.till[i]! <= g.time || g.time - coins.from[i]! < 0.35) continue;
    if ((coins.x[i]! - x) ** 2 + (coins.z[i]! - z) ** 2 > T.coin.near * T.coin.near) continue;
    coins.till[i] = 0;
    if (e >= 0) Health.hp[e] = Math.min(Health.max[e]!, Health.hp[e]! + Health.max[e]! * T.coin.mends);
    g.events.emit(Ev.Job, e, -1, TollNews.Mends, coins.x[i], 0, coins.z[i], share(g));
  }
}

function waves(g: Game) {
  const j = g.level.job!, w = T.waves[S.wave];
  if (w && j.seconds >= w.at) {
    const more = T.more[g.run.round - 1]!;
    for (let r = 0; r < 3; r++) { S.foot[r] = S.foot[r]! + Math.round(w.foot[r]! * more); S.big[r] = S.big[r]! + w.big[r]!; }
    S.dogsLeft += w.dogs; S.wave++; const led = T.led[g.run.round - 1]!; S.led = led === 0 || S.wave % led !== 0;
    if (S.wave === 3) say(g, 1); else if (S.wave === 5) say(g, 2); else if (S.wave === T.waves.length) say(g, 4);
  }
  if (g.time < S.next) return;
  S.next = g.time + T.gap;
  const marks = g.dungeon.job!.marks;
  for (let r = 0; r < 3; r++) {
    const m = marks[r + 1]!;
    for (let n = 0; n < T.perStep && (S.big[r]! > 0 || S.foot[r]! > 0); n++) {
      const big = S.big[r]! > 0, x = m.x + g.rng.range(-1.3, 1.3), z = m.z + g.rng.range(-1.3, 1.3);
      const e = bring(g, big ? ModelId.Mower : ModelId.Gleaner, x, z, wanted.pack, 0.05);
      if (big) S.big[r] = S.big[r]! - 1; else S.foot[r] = S.foot[r]! - 1;
      if (e >= 0 && !big && !S.led) { S.led = true; crown(g, e, LED[(S.wave + g.run.round) % LED.length]!, 0, -1); }
    }
    if (S.dogsLeft > 0) { S.dogsLeft--; bring(g, ModelId.Wickhound, m.x, m.z, -1, 0.05); }
  }
}

function burning(g: Game, x: number, z: number, dt: number) {
  const F = T.fire, { arenaLamps: all } = g.level;
  for (let i = 0; i < all.length && i < 2; i++) {
    const l = all[i]!;
    if (l.lit) {
      if (g.time >= fires.till[i]!) { l.lit = false; l.progress = 0; g.events.emit(Ev.BrazierOut, -1, -1, 3 + i, l.x, 0, l.z); continue; }
      if (g.tick % 10 === i * 5) for (let k = 0; k < brains.count; k++) { const e = brains.ids[k]!; if (Fighter.side[e] === Side.Dead && (Transform.x[e]! - l.x) ** 2 + (Transform.z[e]! - l.z) ** 2 < F.reach * F.reach) slow(g, e, F.slow, 0.4); }
      continue;
    }
    if ((l.x - x) ** 2 + (l.z - z) ** 2 > F.near * F.near || g.ps.dead) { l.progress = Math.max(0, l.progress - dt); continue; }
    l.progress += dt / F.light;
    if (l.progress >= 1) { l.lit = true; fires.till[i] = g.time + F.burns; g.events.emit(Ev.BrazierLit, g.player, -1, 3 + i, l.x, 0, l.z); }
  }
}

export const toll: Job = {
  id: JobId.Toll, area: AreaId.Field,
  init(g) {
    S.gate = 0; S.wave = S.said = S.next = S.dogsLeft = S.struckAt = 0; S.last = 1; S.foot.fill(0); S.big.fill(0); S.led = false;
    coins.till.fill(0); fires.till.fill(0);
    for (const l of g.level.arenaLamps) { l.lit = false; l.progress = 0; }
    brains = g.world.query(Brain);
    news = g.events.reader();
    // It is a body like any other, as strong as the dead are heavy tonight, only that it never moves and is drawn by the kit.
    const m = g.dungeon.job!.marks[0]!, e = spawnFighter(g, kit.model, Side.Mourner, m.x, m.z, m.rot, T.gate[g.run.round - 1]! * deadPower(g), T.radius, 1e6);
    if (e < 0) return;
    Model.hidden[e] = 1; Motion.ghost[e] = 0; Fighter.poise[e] = Fighter.poiseLeft[e] = 1e9; Health.armor[e] = 0;
    S.gate = g.world.ref(e);
  },
  enter(g) { while (news!.next()); S.next = g.time; wanted.ref = S.gate; say(g, 5); }, // alloc-ok: once, as the job begins
  step(g, dt) {
    const x = Transform.x[g.player]!, z = Transform.z[g.player]!, ev = g.events, gate = g.world.deref(S.gate);
    wanted.ref = S.gate;
    if (gate >= 0) { Motion.kx[gate] = Motion.kz[gate] = Motion.vx[gate] = Motion.vz[gate] = 0; }
    while (news!.next()) {
      const i = news!.i, type = ev.type[i]!, a = ev.a[i]!;
      if (type === Ev.Death && a !== g.player && a !== gate) {
        if (Fighter.side[a] !== Side.Dead) continue;
        const big = isBig(ev.c[i]!), n = big ? T.coin.big : g.rng.chance(T.coin.chance) ? 1 : 0;
        for (let k = 0; k < n; k++) drop(g, ev.x[i]!, ev.z[i]!);
      } else if (type === Ev.Hit && a === gate && a >= 0 && g.time - S.struckAt > 0.12) { S.struckAt = g.time; g.events.emit(Ev.Job, gate, ev.b[i]!, TollNews.Struck, ev.x[i]!, 0.9, ev.z[i]!, share(g)); }
    }
    waves(g); burning(g, x, z, dt); gather(g, x, z);
    const s = share(g);
    if (s < T.low && S.last >= T.low) say(g, 3);
    S.last = s;
    if (!stands(g, gate)) { wanted.ref = 0; g.events.emit(Ev.Job, -1, -1, TollNews.Falls, g.dungeon.job!.marks[0]!.x, 0, g.dungeon.job!.marks[0]!.z); for (let i = 0; i < g.dungeon.gates.length; i++) { g.level.gatesOpen[i] = 1; g.nav.setGate(i, true); } }
  },
  goal(g) { const j = g.level.job!; j.goal = 0; j.n = Math.min(T.waves.length, Math.max(1, S.wave)); j.of = T.waves.length; j.bar = Math.min(1, j.seconds / T.seconds); j.danger = share(g); },
  done(g) {
    if (!stands(g, g.world.deref(S.gate))) return -1;
    if (g.level.job!.seconds >= T.seconds) return 1;
    if (S.wave < T.waves.length || S.dogsLeft > 0) return 0;
    for (let r = 0; r < 3; r++) if (S.foot[r]! + S.big[r]! > 0) return 0;
    for (let i = 0; i < brains.count; i++) if (stands(g, brains.ids[i]!) && Fighter.side[brains.ids[i]!] === Side.Dead) return 0;
    return 1;
  },
  score: (g) => share(g) * 100,
};
