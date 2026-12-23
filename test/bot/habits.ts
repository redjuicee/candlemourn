/**
 * What the two habits of the later nights (data/habits.ts) do to a whole night in the abbey and at the Weir: the same one with them and without. They are put on early, so that no long run of nights has to be played first.
 *   node test/bot/habits.ts [--who average,good] [--classes mourner,ringer,...] [--night 4] [--seeds 1]
 */
import { HABITS } from '../../src/game/data/habits.ts';
import { AREA_KEYS, CLASS_KEYS } from '../../src/game/ids.ts';
import { nextNight, type Save } from '../../src/game/save.ts';
import { campaign, oneNight } from './economy.ts';

const arg = (name: string, or: string) => { const i = process.argv.indexOf('--' + name); return i < 0 ? or : process.argv[i + 1] ?? or; };
const night = Number(arg('night', '4')), sum = new Map<string, number[]>();
const report = () => { for (const [k, [n, out, seconds, done]] of sum) console.log(`${k.padEnd(28)} out ${(out! / n!).toFixed(2)} times, ${(seconds! / n!).toFixed(0)} s, finished ${done} of ${n}`); };
process.on('SIGTERM', () => { report(); process.exit(0); });
for (const key of arg('classes', 'mourner,ringer,sexton,teller,bidder,eater').split(',')) for (const who of arg('who', 'average').split(',')) {
  const cls = (CLASS_KEYS as readonly string[]).indexOf(key), saves: Save[] = []; HABITS_FROM(999); campaign(who, 701, night - 1, cls, 0, (s) => saves.push(s));
  for (let seed = 1; seed <= Number(arg('seeds', '1')); seed++) for (const area of [0, 1]) for (const on of [false, true]) {
    HABITS_FROM(on ? 1 : 999);
    const s = nextNight(JSON.parse(JSON.stringify(saves[night - 2])) as Save); s.run.area = area;
    const { r } = oneNight(who, 4000 + seed * 10 + area, night - 1, s), k = `${who}, ${AREA_KEYS[area]}, ${on ? 'with' : 'without'}`, o = sum.get(k) ?? [0, 0, 0, 0];
    o[0]!++; o[1]! += r.deaths; o[2]! += r.seconds; o[3]! += r.ending === 'finished' ? 1 : 0; sum.set(k, o); console.error(key, k, r.deaths, Math.round(r.seconds), r.ending);
  }
}
report();
function HABITS_FROM(n: number) { (HABITS as { from: number }).from = n; }
