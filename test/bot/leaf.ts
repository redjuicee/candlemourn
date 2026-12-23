/**
 * The test player takes leaves of the almanack: node test/bot/leaf.ts [2026-12-20] [12 dates] [average] [night she has got to].
 * One line a date, with the five taking turns: what it was, whether it was finished, minutes, times out, and what it came to. One process, one core.
 */
import { daysOn, leafOn } from '../../src/game/almanack.ts';
import type { Game } from '../../src/game/game.ts';
import { CONDITION_IDS } from '../../src/game/data/nights.ts';
import { AREA_KEYS, CLASS_COUNT, CLASS_KEYS } from '../../src/game/ids.ts';
import { Simulation } from '../../src/game/run.ts';
import { newSave, nextNight } from '../../src/game/save.ts';
import { newGame } from '../../src/game/state.ts';
import { systems } from '../../src/game/systems.ts';
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import { playRun, TRY } from './play.ts';
import type { Rig } from './rig.ts';

const [from = '2026-12-20', many = '12', who = 'average', reached = '4'] = process.argv.slice(2);
const outs: number[] = [], minutes: number[] = [], scores: number[] = [];
let last: Game | null = null;
for (let i = 0; i < Number(many); i++) {
  const date = daysOn(from, i), cls = i % CLASS_COUNT, leaf = leafOn(date, [1, 1, 1, 1]), was = newSave(cls); was.night = was.nightsDone = Number(reached); was.candles = [1, 1, 1, 1];
  const rig = { make() { last?.world.reset(); const d = generate(leaf.seed, leaf.area), g = newGame(d, createLocalNav(d), leaf.seed, nextNight(was, null, leaf)), sim = new Simulation(g, systems); last = g; sim.init(); return sim; } } as unknown as Rig;
  Object.assign(TRY, { cls, happens: true });
  const r = playRun(rig, leaf.seed, who), run = last!.run.leaf!;
  outs.push(r.deaths.length); minutes.push(r.seconds / 60); if (run.score) scores.push(run.score);
  console.log(`${date} ${CLASS_KEYS[cls]!.padEnd(8)} ${AREA_KEYS[leaf.area]!.padEnd(6)} ${`${CONDITION_IDS[leaf.notice.condition]}+${CONDITION_IDS[leaf.notice.with!]}`.padEnd(22)} ${leaf.heavy} ${r.ending} ${(r.seconds / 60).toFixed(1)} min, out ${r.deaths.length}, level ${r.endLevel}, [${run.tally}] = ${run.score}`);
}
const mean = (a: number[]) => (a.reduce((x, y) => x + y, 0) / Math.max(1, a.length)).toFixed(1);
console.log(`${who}: out ${mean(outs)} times, ${mean(minutes)} minutes, ${mean(scores)} pennies`);
