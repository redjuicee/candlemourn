import { Ev, type EventReader } from '../../src/core/events.ts';
import { Health } from '../../src/game/components.ts';
import { STEP, type Game } from '../../src/game/game.ts';
import type { DungeonData } from '../../src/world/types.ts';
import { Bot } from './player.ts';
import { PROFILES } from './profiles.ts';
import { Recorder, type RunResult } from './recorder.ts';
import type { Rig } from './rig.ts';

/** Something the game doesn't do yet, tried from outside: health given back by a vigil lamp and by an arena lamp, as a share of the maximum. */
export const TRY = { lamp: 0, arenaLamp: 0 };

/** One whole run, from the first stair to the end of Osmer or to wherever it stops. */
export function playRun(rig: Rig, seed: number, profile: string, trace?: (bot: Bot) => void, level?: DungeonData): RunResult {
  const sim = rig.make(seed, level), bot = new Bot(sim.g, PROFILES[profile]!, seed), rec = new Recorder(sim.g, bot, seed), lights = sim.g.events.reader();
  for (;;) {
    try { bot.step(); sim.step(STEP); giveHealth(sim.g, lights); } catch (err) { rec.end('crashed', String((err as Error).stack ?? err).split('\n').slice(0, 3).join(' | ')); return rec.r; }
    trace?.(bot);
    if (rec.step(STEP)) return rec.r;
  }
}

function giveHealth(g: Game, lights: EventReader) {
  while (lights.next()) {
    const { type, a, c } = g.events, i = lights.i, e = g.player;
    // Osmer lights his own lamps again when he starts over; only hers count.
    if (type[i] !== Ev.BrazierLit || a[i] !== e || c[i]! > 6 || g.ps.dead) continue;
    Health.hp[e] = Math.min(Health.max[e]!, Health.hp[e]! + Health.max[e]! * (c[i]! < 3 ? TRY.lamp : TRY.arenaLamp));
  }
}
