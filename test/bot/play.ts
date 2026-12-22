import { Ev, type EventReader } from '../../src/core/events.ts';
import { Health } from '../../src/game/components.ts';
import { STEP, type Game } from '../../src/game/game.ts';
import { CLASS_KEYS, type ClassKey } from '../../src/game/ids.ts';
import type { DungeonData } from '../../src/world/types.ts';
import { Bot } from './player.ts';
import { kitOf, startAs } from './kits.ts';
import { PROFILES } from './profiles.ts';
import { Recorder, type RunResult } from './recorder.ts';
import type { Rig } from './rig.ts';

/**
 * Tried from outside. lamp and arenaLamp: health given back by a vigil lamp and by one in the Keeping, as a share of the maximum,
 * in place of what the game gives (-1 leaves the game alone). class: who is played, a name in kits.ts. rest: she goes back to a lit lamp when nobody is about and she has less than this share.
 */
export const TRY = { lamp: -1, arenaLamp: -1, rest: 0, class: 'mourner' };

/** One whole run, from the first stair to the end of Osmer or to wherever it stops. */
export function playRun(rig: Rig, seed: number, profile: string, trace?: (bot: Bot) => void, level?: DungeonData): RunResult {
  const sim = rig.make(seed, level, CLASS_KEYS.indexOf(TRY.class as ClassKey)), bot = new Bot(sim.g, PROFILES[profile]!, seed, kitOf(TRY.class)), rec = new Recorder(sim.g, bot, seed), lights = sim.g.events.reader();
  startAs(sim.g, TRY.class);
  bot.rests = TRY.rest;
  for (;;) {
    try { bot.step(); const before = Health.hp[sim.g.player]!; sim.step(STEP); giveHealth(sim.g, lights, before); } catch (err) { rec.end('crashed', String((err as Error).stack ?? err).split('\n').slice(0, 3).join(' | ')); return rec.r; }
    trace?.(bot);
    if (rec.step(STEP)) return rec.r;
  }
}

function giveHealth(g: Game, lights: EventReader, before: number) {
  while (lights.next()) {
    const { type, a, c } = g.events, i = lights.i, e = g.player;
    // Osmer lights his own lamps again when he starts over; only hers count.
    if (type[i] !== Ev.BrazierLit || a[i] !== e || c[i]! > 6 || g.ps.dead) continue;
    const share = c[i]! < 3 ? TRY.lamp : TRY.arenaLamp;
    if (share >= 0) Health.hp[e] = Math.min(Health.max[e]!, Math.min(before, Health.hp[e]!) + Health.max[e]! * share);
  }
}
