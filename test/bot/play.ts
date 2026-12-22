import { STEP } from '../../src/game/game.ts';
import type { DungeonData } from '../../src/world/types.ts';
import { Bot } from './player.ts';
import { PROFILES } from './profiles.ts';
import { Recorder, type RunResult } from './recorder.ts';
import type { Rig } from './rig.ts';

/** One whole run, from the first stair to the end of Osmer or to wherever it stops. */
export function playRun(rig: Rig, seed: number, profile: string, trace?: (bot: Bot) => void, level?: DungeonData): RunResult {
  const sim = rig.make(seed, level), bot = new Bot(sim.g, PROFILES[profile]!, seed), rec = new Recorder(sim.g, bot, seed);
  for (;;) {
    try { bot.step(); sim.step(STEP * sim.g.hitStop); } catch (err) { rec.end('crashed', String((err as Error).stack ?? err).split('\n').slice(0, 3).join(' | ')); return rec.r; }
    trace?.(bot);
    if (rec.step(STEP)) return rec.r;
  }
}
