import { Ev, type EventReader } from '../../src/core/events.ts';
import { Health } from '../../src/game/components.ts';
import { STEP, type Game } from '../../src/game/game.ts';
import type { DungeonData } from '../../src/world/types.ts';
import { takeWayBits } from '../../src/game/ways.ts';
import { learnAtRandom } from './learn.ts';
import { Bot } from './player.ts';
import { PROFILES } from './profiles.ts';
import { Recorder, type RunResult } from './recorder.ts';
import type { Rig } from './rig.ts';

/**
 * Tried from outside. lamp and arenaLamp: health given back by a vigil lamp and by one in the Keeping, as a share of the maximum,
 * in place of what the game gives (-1 leaves the game alone). cls: who is played, a ClassId. rest: she goes back to a lit lamp when nobody is about and she has less than this share. knacks: points spent at random before she sets out. gifts: she takes a kindness at each lamp. night: which night it is, with nothing in her bag. heavy: pennyweights on the scale. happens: she does the happenings she comes across. ways: bits of the skills done the other way.
 */
export const TRY = { lamp: -1, arenaLamp: -1, rest: 0, cls: 0, gifts: true, knacks: 0, night: 1, heavy: 0, happens: false, ways: 0, /** Who comes along (ClassId), -1 for nobody. */ along: -1 };

/** One whole run, from the first stair to the end of Osmer or to wherever it stops. */
export function playRun(rig: Rig, seed: number, profile: string, trace?: (bot: Bot) => void, level?: DungeonData): RunResult {
  const sim = rig.make(seed, level, TRY.cls, TRY.night, TRY.heavy), bot = new Bot(sim.g, PROFILES[profile]!, seed), rec = new Recorder(sim.g, bot, seed), lights = sim.g.events.reader();
  sim.g.run.with = TRY.along;
  if (TRY.ways) takeWayBits(sim.g, TRY.ways);
  if (TRY.knacks > 0) learnAtRandom(sim.g, seed, TRY.knacks);
  bot.rests = TRY.rest; bot.gifts = TRY.gifts; bot.happens = TRY.happens;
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
