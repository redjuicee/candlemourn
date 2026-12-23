/** Which of the jobs' sounds goes with what (Ev.Job). True when there is nothing more to be heard of it. */
import type { Game } from '../../game/game.ts';
import { JobId } from '../../game/data/jobs.ts';
import { JobNews } from '../../game/jobs/job.ts';
import { QuarryNews } from '../../game/jobs/quarry.ts';
import { TollNews } from '../../game/jobs/toll.ts';
import { soundId as id, type Mixer } from '../mixer.ts';

const N = {
  jobBegins: id('jobBegins'), jobDone: id('jobDone'), jobLost: id('jobLost'), pennyFalls: id('pennyFalls'), gateMended: id('gateMended'), gateStruck: id('gateStruck'), gateFalls: id('gateFalls'),
  stoneCracks: id('stoneCracks'), stoneGoes: id('stoneGoes'), stoneAbove: id('stoneAbove'),
};

export function jobSounds(m: Mixer, g: Game, i: number) {
  const ev = g.events, c = ev.c[i]!, x = ev.x[i]!, z = ev.z[i]!;
  if (c === JobNews.Begins) { m.play(N.jobBegins, 1); m.duck(0.5, 1.2); return; }
  if (c === JobNews.Done) { m.play(N.jobDone, 1); m.duck(0.3, 2.6); return; }
  if (c === JobNews.Lost) { m.play(N.jobLost, 1); m.duck(0.3, 2); return; }
  if (c < JobNews.Own) return;
  if (g.run.job === JobId.Toll) {
    if (c === TollNews.Coin) m.playAt(N.pennyFalls, x, z); else if (c === TollNews.Mends) m.playAt(N.gateMended, x, z); else if (c === TollNews.Struck) m.playAt(N.gateStruck, x, z); else if (c === TollNews.Falls) { m.playAt(N.gateFalls, x, z); m.duck(0.4, 1.4); }
  } else if (g.run.job === JobId.Quarry) {
    if (c === QuarryNews.Cracks) m.playAt(N.stoneCracks, x, z); else if (c === QuarryNews.Leans) m.playAt(N.stoneGoes, x, z); else if (c === QuarryNews.Above) m.playAt(N.stoneAbove, x, z);
  }
}
