/**
 * The frame of a small job (docs/JOBS.md): three kindnesses at the start, then the job itself (game/jobs/<key>.ts), then its end, the pay, and the page for
 * it. Nothing of the night she left is touched: that waits in HomeState.waits, and Commands.toJob(0) takes her back to it.
 */
import { Ev } from '../../core/events.ts';
import { Fighter, Health } from '../components.ts';
import type { Query } from '../../core/ecs.ts';
import { PENNIES } from '../data/home.ts';
import { JOB_KEYS, JOB_ROUNDS, JobId, JOBS } from '../data/jobs.ts';
import { C } from '../data/deeds.ts';
import { WAKE } from '../data/jobs3.ts';
import { die } from '../damage.ts';
import type { Game, JobState, System } from '../game.ts';
import { Rarity, Side } from '../ids.ts';
import { rollItem, treasuresOf } from '../keepsakes.ts';
import { JOB_LIST } from '../jobs/index.ts';
import { JobNews } from '../jobs/job.ts';
import { ROAD_COUNTS } from '../jobs/longway.ts';
import { road } from '../jobs/road.ts';
import { WALKERS } from '../data/longway.ts';
import { wake } from '../jobs/tally.ts';
import { best, count, earn, foundCherished } from '../register.ts';
import { findItem, type CherishedItem } from '../text.ts';
import { clearOffers, offer } from './kindness.ts';
import { levelOf } from './loot.ts';
import { JOB_GIFTS } from '../data/jobgifts.ts';

/** Numbers in the register, by JobId: how often done, the best score, the stubs of all rounds together, those of each round, the gift, and how many candles were out at the last full pay. */
export const JOB_COUNTS = JOB_KEYS.map((k) => ({ done: `job.${k}.done`, best: `job.${k}.best`, stubs: `job.${k}.stubs`, round: [1, 2, 3].map((r) => `job.${k}.r${r}`), gift: `job.${k}.gift`, paid: `job.${k}.paid` }));
/** Best stubs in one round of a job, 0 when nobody has done it. */
export const stubsOf = (counts: Readonly<Record<string, number>>, job: number, round: number) => counts[JOB_COUNTS[job]!.round[round - 1]!] ?? 0;
/** The road has rounds beyond the third: each is open once the one before it was walked to the end with somebody still behind her. */
export const roundOpen = (counts: Readonly<Record<string, number>>, job: number, round: number) => round === 1 || (job === JobId.Home && round > 1 ? (counts[ROAD_COUNTS.furthest] ?? 0) >= round - 1 : stubsOf(counts, job, round - 1) > 0);
/** The round she is on, counted on past the third for each step further on the road: what `toJob` wants to begin the same once more. */
export const roundNow = (g: Game) => g.run.round + (g.run.job === JobId.Home ? road.further : 0);
/** The round after this one, or 0 when there is none or it is not open. */
export function roundAfter(g: Game) { const r = roundNow(g) + 1; return (r <= JOB_ROUNDS[g.run.job]! || g.run.job === JobId.Home) && roundOpen(g.home.register.counts, g.run.job, r) ? r : 0; }
/** What the third round on the page of small jobs means: on the road the furthest that is open, once the third has been walked. */
export const roundMeant = (counts: Readonly<Record<string, number>>, job: number, round: number) => (job === JobId.Home && round === JOB_ROUNDS[job] ? Math.max(round, (counts[ROAD_COUNTS.furthest] ?? 0) + 1) : round);
const outSoFar = (g: Game) => { let n = 0; for (const c of g.home.candles) n += c; return n; };
/** Whether the next time pays in full. */
export const paysFull = (g: Game, job: number) => (g.home.register.counts[JOB_COUNTS[job]!.paid] ?? 0) <= outSoFar(g);
export const payFor = (stubs: number, round: number, full: boolean) => Math.round(JOBS.pennies[stubs]! * JOBS.pay[round - 1]! * (full ? 1 : JOBS.again));

export const newJob = (): JobState => ({ stage: 0, picks: JOBS.picks, seconds: 0, since: 0, goal: 0, n: 0, of: 0, bar: 0, danger: -1, who: 0, stubs: 0, score: 0, pennies: 0, years: 0, full: false, gift: null, best: false, opened: false, asks: 0, finished: 0 });

/** What sitting up pays, by stubs, none among them. */
export const sitPay = (stubs: number, full: boolean) => Math.round(WAKE.pennies[stubs]! * (full ? 1 : JOBS.again));
/** The Wake is over: she went out, or went home early, and either way it counts for as long as it was. */
export function sitUp(g: Game) {
  const j = g.level.job, { run, home, ps } = g;
  // Turned round on the road: what was picked up is half hers.
  if (j && j.stage === 1 && JOB_LIST[run.job]!.reckon) { ps.pennies = Math.min(PENNIES.most, ps.pennies + JOB_LIST[run.job]!.reckon!(g, false)); return; }
  if (!j || j.stage !== 1 || !JOB_LIST[run.job]!.endless) return;
  const id = JOB_COUNTS[run.job]!, counts = home.register.counts, score = Math.floor(JOB_LIST[run.job]!.score(g));
  j.stage = 2; j.since = 0; j.asks = 0; j.score = score;
  j.stubs = score >= JOBS.very[run.job]! ? 3 : score >= JOBS.well[run.job]! ? 2 : score >= WAKE.first ? 1 : 0;
  j.full = paysFull(g, run.job); const share = j.full ? 1 : JOBS.again;
  // Somebody who only looked in has not sat up.
  if (score >= 60) {
    j.pennies = sitPay(j.stubs, j.full); ps.pennies = Math.min(PENNIES.most, ps.pennies + j.pennies);
    j.years = Math.round(JOBS.years[j.stubs]! * share); earn(g, j.years);
    if (j.full) counts[id.paid] = outSoFar(g) + 1;
    count(g, id.done); count(g, 'jobs.done');
  }
  const was = stubsOf(counts, run.job, 1);
  if (j.stubs > was) { counts[id.round[0]!] = j.stubs; count(g, id.stubs, j.stubs - was); }
  j.best = score > (counts[id.best] ?? 0); best(g, id.best, score); best(g, C.wakeMinutes, Math.floor(score / 60)); best(g, C.wakeRings, wake.rings); best(g, C.wakeGuests, wake.finished);
  if (j.stubs > 0 && !counts[id.gift] && (j.gift = present(g))) counts[id.gift] = 1;
  home.saveVersion++; home.saveAtOnce++;
  g.events.emit(Ev.Job, -1, j.stubs, JobNews.Done);
}

let had = 0, waited = 0, dead: Query;

function begin(g: Game, j: JobState) {
  j.stage = 1; j.picks = 0; j.seconds = 0;
  clearOffers(g);
  JOB_LIST[g.run.job]!.enter(g);
  g.events.emit(Ev.Job, -1, g.run.job, JobNews.Begins);
}
/** The three dishes, three times, where she stands. */
function choose(g: Game, j: JobState, dt: number) {
  const { run, dungeon: { start } } = g;
  if (run.offers.length === 0 && had === run.order.length && waited === 0) offer(g, start.x, start.z, -1, JOBS.dishes, 1);
  waited += dt;
  if (run.order.length > had) { had = run.order.length; waited = 0; if (--j.picks <= 0) { begin(g, j); return; } }
  if (waited > JOBS.waits) begin(g, j);
}
function end(g: Game, j: JobState, won: boolean) {
  const { run, home, ps } = g, job = JOB_LIST[run.job]!;
  if (job.own) { j.stage = 2; j.since = 0; j.score = Math.floor(job.score(g)); job.close?.(g); home.saveVersion++; home.saveAtOnce++; g.events.emit(Ev.Job, -1, 0, JobNews.Done); return; }
  const id = JOB_COUNTS[run.job]!, counts = home.register.counts;
  j.stage = won ? 2 : 3; j.since = 0;
  if (!won && job.reckon) { j.pennies = job.reckon(g, false); ps.pennies = Math.min(PENNIES.most, ps.pennies + j.pennies); }
  if (won) {
    // Whoever is left goes with the others.
    for (let i = dead.count - 1; i >= 0; i--) { const e = dead.ids[i]!; if (Fighter.side[e] === Side.Dead && Health.hp[e]! > 0) die(g, e, g.player, 0, 1); }
    const k = run.round - 1, score = Math.max(0, Math.min(100, Math.round(job.score(g))));
    j.score = score; j.stubs = score >= JOBS.very[run.job]! ? 3 : score >= JOBS.well[run.job]! ? 2 : 1;
    j.full = paysFull(g, run.job); const could = roundAfter(g) > 0;
    j.pennies = payFor(j.stubs, run.round, j.full) + (job.reckon?.(g, true) ?? 0);
    const share = j.full ? 1 : JOBS.again; j.years = Math.round(JOBS.years[j.stubs]! * share);
    ps.pennies = Math.min(PENNIES.most, ps.pennies + j.pennies); earn(g, j.years);
    if (j.full) counts[id.paid] = outSoFar(g) + 1;
    const was = stubsOf(counts, run.job, run.round);
    if (j.stubs > was) { counts[id.round[k]!] = j.stubs; count(g, id.stubs, j.stubs - was); }
    j.opened = !could && run.round < JOB_ROUNDS[run.job]! && roundAfter(g) > 0;
    j.best = score > (counts[id.best] ?? 0); best(g, id.best, score);
    count(g, id.done); count(g, 'jobs.done');
    if (!counts[id.gift]) j.gift = present(g);
    if (j.gift) counts[id.gift] = 1;
  }
  home.saveVersion++; home.saveAtOnce++;
  g.events.emit(Ev.Job, -1, j.stubs, won ? JobNews.Done : JobNews.Lost);
}
/** The one thing that is only had here, or on the road one of the good ones, once all twelve have been walked home: into the bag, or the cupboard when that is full. Null when there is room in neither, and then it waits for the next time. */
function present(g: Game) {
  const { ps } = g, all = g.run.job === JobId.Home && (g.home.register.counts[ROAD_COUNTS.all] ?? 0) >= WALKERS, good = treasuresOf(ps.cls), base = all ? good[g.rng.int(0, good.length)] : findItem(JOB_GIFTS[g.run.job] ?? '') as CherishedItem | undefined;
  if (!base) return null;
  const list = ps.bag.length < ps.bagMax ? ps.bag : ps.stash.length < ps.stashMax ? ps.stash : null;
  if (!list) return null;
  const it = rollItem(g.rng, base, Rarity.Cherished, levelOf(g) + 1);
  list.push(it); ps.itemsVersion++; foundCherished(g, it.base);
  return it;
}

export const jobSystem: System = {
  name: 'job',
  init(g) {
    had = 0; waited = 0; dead = g.world.query(Fighter, Health);
    g.level.job = g.run.job ? newJob() : null;
    if (g.run.job) JOB_LIST[g.run.job]!.init?.(g);
  },
  step(g, dt) {
    const j = g.level.job, { level, ps } = g;
    if (!j || g.player < 0) return;
    const job = JOB_LIST[g.run.job]!;
    if (j.stage === 0) { if (job.plain) begin(g, j); else choose(g, j, dt); job.goal(g); return; }
    if (j.stage === 1) {
      j.seconds += dt; level.seconds += dt;
      if (ps.dead && job.endless) { sitUp(g); return; }
      if (ps.dead) { end(g, j, false); level.state = 'dead'; return; }
      job.step(g, dt); job.goal(g);
      const how = job.done(g);
      if (how !== 0) end(g, j, how > 0);
      return;
    }
    // Nothing hurts any more, and after a moment there is the page for it.
    j.since += dt;
    if (!ps.dead) Health.invuln[g.player] = Infinity;
    if (j.since >= JOBS.after && level.state !== 'ended') level.state = 'ended';
  },
};
