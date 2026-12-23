/** The small jobs, heard. What the place they borrow does by itself goes on beneath (field.ts, weir.ts). Recipes: jobs.sounds.ts, work.sounds.ts. */
import { Ev } from '../../core/events.ts';
import { JobId } from '../../game/data/jobs.ts';
import type { Game } from '../../game/game.ts';
import { GateDoes } from '../../game/jobs/gate.ts';
import { JobNews } from '../../game/jobs/job.ts';
import { OrchardDoes, picking } from '../../game/jobs/orchard.ts';
import { QuarryNews } from '../../game/jobs/quarry.ts';
import { TollNews } from '../../game/jobs/toll.ts';
import { WakeNews } from '../../game/jobs/wake.ts';
import { longwayHeard } from './longway.ts';
import { Group, soundId as id, type Mixer } from '../mixer.ts';

const lit = id('lanternLit'), out = id('lanternOut'), falls = id('appleFalls'), got = id('appleGot'), into = id('appleIn'), ten = id('appleTen'), lost = id('appleLost'), taken = id('appleTaken'), bite = id('frostBite'), creeps = id('frostCreeps'), frozen = id('frostHasIt'), allIn = id('orchardIn');
const tooth = id('chainTooth'), slips = id('chainSlips'), round = id('wheelRound'), bell = id('tideBell'), comes = id('tideComes'), goes = id('tideGoes'), fish = id('fishBack'), draws = id('seaDraws'), breaks = id('seaBreaks');
const begins = id('jobBegins'), done = id('jobDone'), notDone = id('jobLost'), penny = id('pennyFalls'), mended = id('gateMended'), struck = id('gateStruck'), down = id('gateFalls'), cracks = id('stoneCracks'), over = id('stoneGoes'), above = id('stoneAbove');
const s = { next: 0 };

/** Ev.Job. False: nobody here knows it. */
export function jobHeard(m: Mixer, g: Game, i: number): boolean {
  const ev = g.events, c = ev.c[i]!, b = ev.b[i]!, x = ev.x[i]!, z = ev.z[i]!;
  if (ev.type[i] !== Ev.Job) return false;
  if (c < JobNews.Own) {
    if (c === JobNews.Begins) { m.play(begins, 1); m.duck(0.5, 1.2); }
    // The orchard and the sea have an end of their own to be heard first.
    else if (c === JobNews.Done) { if (g.run.job === JobId.Toll || g.run.job === JobId.Quarry || g.run.job === JobId.Wake || g.run.job === JobId.Home) { m.play(done, 1); m.duck(0.3, 2.6); } } else if (c === JobNews.Lost && g.run.job !== JobId.Orchard) { m.play(notDone, 1); m.duck(0.3, 2); }
    return true;
  }
  if (g.run.job === JobId.Home) return longwayHeard(m, g, i);
  if (g.run.job === JobId.Toll) switch (c) {
    case TollNews.Coin: m.playAt(penny, x, z); return true;
    case TollNews.Mends: m.playAt(mended, x, z); return true;
    case TollNews.Struck: m.playAt(struck, x, z); return true;
    case TollNews.Falls: m.playAt(down, x, z); m.duck(0.4, 1.4); return true;
    default: return true;
  }
  if (g.run.job === JobId.Wake) switch (c) {
    // Every drip a little higher than the last, until the ring is full.
    case WakeNews.Got: m.play(got, 0.5, 0.85 + 0.45 * ev.v[i]!); return true;
    case WakeNews.Ring: m.play(ten, 1, 1 + 0.02 * Math.min(12, b)); m.duck(0.35, 1.4); return true;
    case WakeNews.Took: m.play(mended, 1); return true;
    default: return true;
  }
  if (g.run.job === JobId.Quarry) switch (c) {
    case QuarryNews.Cracks: m.playAt(cracks, x, z); return true;
    case QuarryNews.Leans: m.playAt(over, x, z); return true;
    case QuarryNews.Above: m.playAt(above, x, z, 1, 1, 0, Group.Warn); m.heed(1.3); return true;
    default: return true;
  }
  if (g.run.job === JobId.Orchard) switch (c) {
    case OrchardDoes.Lit: m.playAt(lit, x, z, ev.a[i]! < 0 ? 0.6 : 1); return true;
    case OrchardDoes.Out: m.playAt(out, x, z); return true;
    case OrchardDoes.Falls: m.playAt(falls, x, z); return true;
    // The fourth is a little higher than the first: she cannot carry more.
    case OrchardDoes.Picked: m.play(got, 1, 0.92 + 0.08 * b); return true;
    case OrchardDoes.InCart: m.playAt(into, x, z, 1, 0.9 + (b % 10) * 0.035); if (b % 10 === 0) m.play(ten, 1, b >= 20 ? 1.122 : 1); return true;
    case OrchardDoes.Knocked: m.play(lost, 1); return true;
    case OrchardDoes.Stolen: m.playAt(taken, x, z); return true;
    case OrchardDoes.Lost: m.playAt(taken, x, z, 0.7, 0.8); return true;
    case OrchardDoes.Bites: m.play(bite, 1); return true;
    case OrchardDoes.Won: m.play(allIn, 1); m.duck(0.3, 3); return true;
    case OrchardDoes.Frozen: m.play(frozen, 1); m.duck(0.2, 3.5); return true;
    default: return true;
  }
  if (g.run.job === JobId.Gate) switch (c) {
    case GateDoes.Clicks: m.playAt(tooth, x, z, 1, 0.9 + 0.35 * ev.v[i]!); return true;
    case GateDoes.TurnedBack: m.playAt(slips, x, z, 1, 0.85 + 0.2 * ev.v[i]!); return true;
    case GateDoes.Round: m.playAt(round, x, z); m.duck(0.35, 1.8); return true;
    case GateDoes.Warn: m.play(bell, 1, 1, 0, 18000, 0, Group.Warn); m.heed(1.5); return true;
    case GateDoes.Comes: m.play(comes, 1); return true;
    case GateDoes.Goes: m.play(goes, 1); return true;
    case GateDoes.Fish: m.play(fish, 1); return true;
    case GateDoes.Purse: return true;
    case GateDoes.Draws: m.play(draws, 1); m.duck(0.12, 7); return true;
    case GateDoes.Breaks: m.play(breaks, 1); m.duck(0.05, 6); return true;
    default: return true;
  }
  return false;
}
/** What is there without anybody doing it: grass going stiff, nearer the less there is left. */
export function jobRoom(m: Mixer, g: Game, dt: number) {
  if (g.run.job !== JobId.Orchard || g.level.job?.stage !== 1 || (s.next -= dt) > 0) return;
  s.next = 1.2 + 3.4 * Math.min(1, picking.left / 150) * (0.6 + 0.8 * Math.abs(Math.sin(g.time * 7.7)));
  const a = g.time * 2.4, r = Math.max(2, picking.ring);
  m.playAt(creeps, picking.x + Math.sin(a) * r, picking.z + Math.cos(a) * r, 1, 1);
}
