/** Where somebody was who comes back: one line on the title page, in the place of what the word means. */
import type { Game } from '../game/game.ts';
import { CLASSES } from '../game/text.ts';
import { JOB_WORDS } from '../game/words/jobs.ts';
import { LEFT } from './say.ts';

export function leftOff(g: Game): string {
  const who = CLASSES[g.ps.cls]!.name, night = String(g.home.night);
  if (g.run.job) return LEFT.job.replace('~', who).replace('+', JOB_WORDS[g.run.job]!.name);
  if (g.level.state === 'ended') return LEFT.over.replace('~', who).replace('#', night);
  return (g.home.bundle ? LEFT.bundle : LEFT.night).replace('~', who).replace('#', night).replace('+', LEFT.where[g.run.area]!);
}
