/**
 * The Quarry: three to carry out. Three big ones who are remembered very well, one after another, among eight blocks of stone. A heavy blow cracks a
 * block, hers or theirs; the third brings it down, away from whoever struck it, on whoever stands there. New ones come down from the rim. Each block is
 * one of `dungeon.gates` (shut: it stands), and `level.stones` says how high over its place it is drawn.
 */
import { Ev, HitFlag, type EventReader } from '../../core/events.ts';
import type { Query } from '../../core/ecs.ts';
import { Brain, Fighter, Health, Model, Motion, Transform } from '../components.ts';
import { JobId, QUARRY as Q } from '../data/jobs.ts';
import { Trait } from '../data/nights.ts';
import { damage, stun } from '../damage.ts';
import { strike } from '../enemies/strikes.ts';
import type { Game } from '../game.ts';
import { AreaId, ModelId, Side, SkillId, TelegraphShape } from '../ids.ts';
import { crown } from '../systems/elites.ts';
import { bring, JobNews, stands, type Job } from './job.ts';

/** Ev.Job of its own, all with b: which stone, x, z. Cracks: v how many blows it has had. Leans: it is going over (dx, dz: which way, w: seconds). Goes: it is down, x, z where it lands. Above: one is coming from the rim (w: seconds). Lands: it stands there now. */
export const QuarryNews = { Cracks: JobNews.Own, Leans: JobNews.Own + 1, Goes: JobNews.Own + 2, Above: JobNews.Own + 3, Lands: JobNews.Own + 4 } as const;
/** How a stone is drawn when it is not there. */
const GONE = -4;
/** Who they are is in words/jobs.ts (bigs), in this order. */
const WHO = [[Trait.plates, Trait.toldNot], [Trait.twice, Trait.letGo], [Trait.stove, Trait.late]] as const;

const N = 8;
/** The blow of a falling block goes by a name that has no look or sound of its own here: both are its own (Ev.Job). */
const STONE = SkillId.HarveyOver;
const S = { who: 0, big: 0, nextAt: 0, rimAt: 0, least: 1, blows: new Uint8Array(N), /** 0 it stands, 1 it goes over, 2 gone, 3 one is on its way down. */ is: new Uint8Array(N), at: new Float64Array(N), dx: new Float32Array(N), dz: new Float32Array(N), by: new Int32Array(N) };
let news: EventReader | null = null, brains: Query;

/** Every one of the dead within r of a place gets what a block of stone gives. */
function under(g: Game, x: number, z: number, r: number) {
  for (let i = brains.count - 1; i >= 0; i--) {
    const e = brains.ids[i]!, dx = Transform.x[e]! - x, dz = Transform.z[e]! - z, far = r + Motion.radius[e]!;
    if (Fighter.side[e] !== Side.Dead || dx * dx + dz * dz > far * far) continue;
    const d = Math.sqrt(dx * dx + dz * dz) || 1;
    damage(g, e, g.player, Health.max[e]! * Q.stone.share / Math.max(0.3, 1 - Health.armor[e]!), HitFlag.Heavy, dx / d, dz / d, 4);
    stun(g, e, Q.stone.stun);
  }
}
function crack(g: Game, i: number, by: number, x: number, z: number, n: number) {
  const m = g.dungeon.job!.marks[i]!;
  S.blows[i] = S.blows[i]! + n; S.at[i] = g.time + 0.35;
  g.events.emit(Ev.Job, by, i, QuarryNews.Cracks, m.x, 1, m.z, S.blows[i]!);
  if (S.blows[i]! < Q.stone.holds) return;
  let dx = m.x - x, dz = m.z - z; const d = Math.sqrt(dx * dx + dz * dz);
  if (d > 0.2) { dx /= d; dz /= d; } else { dx = 0; dz = 1; }
  S.is[i] = 1; S.at[i] = g.time + Q.stone.delay; S.dx[i] = dx; S.dz[i] = dz; S.by[i] = by === g.player ? 1 : 0;
  const k = g.events.emit(Ev.Job, by, i, QuarryNews.Leans, m.x, 0, m.z); g.events.dx[k] = dx; g.events.dz[k] = dz; g.events.w[k] = Q.stone.delay;
  // One that she has brought down does nothing to her.
  const big = g.world.deref(S.big);
  if (by !== g.player && big >= 0) strike(g, big, STONE, TelegraphShape.Circle, m.x + dx * Q.stone.leans, m.z + dz * Q.stone.leans, dx, dz, Q.stone.wide, 0, Q.stone.delay, Q.stone.hers, Q.stone.push, false);
}
function heard(g: Game) {
  const ev = g.events, marks = g.dungeon.job!.marks;
  while (news!.next()) {
    const k = news!.i;
    if (ev.type[k] !== Ev.Impact || ev.c[k] === STONE) continue;
    const a = ev.a[k]!, hers = a === g.player, big = a >= 0 && a === g.world.deref(S.big);
    // Of her plain strokes only the third is a heavy one, and nothing that burns on and on breaks stone.
    if ((!hers && !big) || (hers && (ev.b[k] === 0 || ev.b[k] === 1))) continue;
    // The clapper comes down once and then runs out in a ring; only the first is a blow.
    if (big && ev.b[k] === TelegraphShape.Ring) continue;
    const x = ev.x[k]!, z = ev.z[k]!, r = Math.min(3.2, ev.v[k]!) * 0.7 + Q.stone.near;
    let best = -1, least = r * r;
    for (let i = 0; i < N; i++) { if (S.is[i] !== 0 || (hers && g.time < S.at[i]!)) continue; const d = (marks[i]!.x - x) ** 2 + (marks[i]!.z - z) ** 2; if (d < least) { least = d; best = i; } }
    if (best >= 0) crack(g, best, a, hers ? Transform.x[a]! : x, hers ? Transform.z[a]! : z, hers ? 1 : Q.stone.theirs);
  }
}
function set(g: Game, i: number, there: boolean) { g.level.gatesOpen[i] = there ? 0 : 1; g.nav.setGate(i, !there); }
function stones(g: Game) {
  const T = Q.stone, marks = g.dungeon.job!.marks, up = g.level.stones!;
  for (let i = 0; i < N; i++) {
    const m = marks[i]!;
    if (S.is[i] === 1 && g.time >= S.at[i]!) {
      S.is[i] = 2; S.blows[i] = 0; up[i] = GONE; set(g, i, false);
      const x = m.x + S.dx[i]! * T.leans, z = m.z + S.dz[i]! * T.leans, k = g.events.emit(Ev.Job, -1, i, QuarryNews.Goes, x, 0, z, T.wide);
      g.events.dx[k] = S.dx[i]!; g.events.dz[k] = S.dz[i]!;
      const s = g.events.emit(Ev.Shake, -1, -1, 0, x, 0, z, 0.55); g.events.w[s] = 0.35;
      under(g, x, z, T.wide);
    } else if (S.is[i] === 3) {
      const left = S.at[i]! - g.time;
      up[i] = left > T.drop ? GONE : Math.max(0, left / T.drop) * 11;
      if (left > 0) continue;
      up[i] = 0; S.is[i] = 0; set(g, i, true);
      g.events.emit(Ev.Job, -1, i, QuarryNews.Lands, m.x, 0, m.z, T.wide);
      const s = g.events.emit(Ev.Shake, -1, -1, 0, m.x, 0, m.z, 0.65); g.events.w[s] = 0.4;
      under(g, m.x, m.z, T.wide - 0.4);
    }
  }
}
/** Another one from the rim, on the empty place nearest to her. */
function rim(g: Game, big: number) {
  if (g.time < S.rimAt) return;
  S.rimAt = g.time + Q.stone.every[g.run.round - 1]!;
  const marks = g.dungeon.job!.marks, x = Transform.x[g.player]!, z = Transform.z[g.player]!;
  let best = -1, least = 81;
  for (let i = 0; i < N; i++) if (S.is[i] === 2) { const d = (marks[i]!.x - x) ** 2 + (marks[i]!.z - z) ** 2; if (d < least) { least = d; best = i; } }
  if (best < 0) return;
  const m = marks[best]!;
  S.is[best] = 3; S.at[best] = g.time + Q.stone.falls;
  strike(g, big, STONE, TelegraphShape.Circle, m.x, m.z, 0, 1, Q.stone.wide - 0.3, 0, Q.stone.falls, Q.stone.hers, Q.stone.push, false);
  const k = g.events.emit(Ev.Job, -1, best, QuarryNews.Above, m.x, 0, m.z); g.events.w[k] = Q.stone.falls;
}

export const quarry: Job = {
  id: JobId.Quarry, area: AreaId.Abbey,
  init(g) {
    S.who = 0; S.big = 0; S.nextAt = S.rimAt = 0; S.least = 1; S.blows.fill(0); S.is.fill(0); S.at.fill(0);
    brains = g.world.query(Brain); news = g.events.reader();
    g.level.stones = new Float32Array(N); // alloc-ok: once, while the page loads
    for (let i = 0; i < N; i++) set(g, i, true);
  },
  enter(g) { S.nextAt = g.time + Q.first; S.least = 1; news = g.events.reader(); },
  step(g, dt) {
    heard(g); stones(g);
    const share = Health.hp[g.player]! / Health.max[g.player]!, k = g.run.round - 1;
    if (share < S.least) S.least = share;
    let e = g.world.deref(S.big);
    if (S.big !== 0 && !stands(g, e)) {
      S.big = 0; S.who++; S.nextAt = g.time + Q.pause;
      g.ps.chrism = Math.min(g.ps.chrismMax, g.ps.chrism + Q.swallows); g.ps.flame = g.ps.flameMax;
      return;
    }
    if (S.big === 0) {
      if (S.who >= WHO.length || g.time < S.nextAt) return;
      const m = g.dungeon.job!.marks[N]!;
      e = bring(g, ModelId.Tollman, m.x, m.z, -1, Q.forms, Q.hp[k]!, Q.power[k]!);
      if (e < 0) return;
      crown(g, e, WHO[S.who]![0], WHO[S.who]![1], -2 - S.who);
      Model.dissolve[e] = 1; S.big = g.world.ref(e); S.rimAt = g.time + Q.stone.first;
      g.events.emit(Ev.Job, e, S.who, JobNews.Who, m.x, 0, m.z);
      return;
    }
    if (Model.dissolve[e]! > 0) Model.dissolve[e] = Math.max(0, Model.dissolve[e]! - dt / Q.forms);
    rim(g, e);
  },
  goal(g) {
    const j = g.level.job!, e = g.world.deref(S.big); j.goal = 0; j.n = Math.min(3, S.who); j.of = 3; j.who = Math.min(2, S.who);
    j.danger = stands(g, e) ? Health.hp[e]! / Health.max[e]! : -1; j.bar = Math.min(1, (S.who + (stands(g, e) ? 1 - j.danger : 0)) / 3);
  },
  done: () => (S.who >= WHO.length ? 1 : 0),
  score: () => S.least * 100,
};
