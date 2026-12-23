/** How long each kind of player sits up (docs/JOBS.md, the Wake): node test/bot/wake.ts [--seeds 6] [--who careless,average,good] [--class all] [--night 4] [--ways all] */
import { CLASS_KEYS, MODEL_FILES } from '../../src/game/ids.ts';
import { JobId } from '../../src/game/data/jobs.ts';
import { takeWayBits, waysNamed } from '../../src/game/ways.ts';
import { classNamed } from './kits.ts';
import { playJob, tale } from './jobs.ts';

const arg = (name: string, or: string) => { const i = process.argv.indexOf('--' + name); return i < 0 ? or : process.argv[i + 1] ?? or; };
const seeds = +arg('seeds', '6'), night = +arg('night', '4'), cls = arg('class', 'mourner'), ways = arg('ways', ''), clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
for (const c of cls === 'all' ? CLASS_KEYS : [cls]) for (const who of arg('who', 'careless,average,good').split(',')) {
  const all = Array.from({ length: seeds }, (_, i) => ({ ...playJob(JobId.Wake, 1, i + 1, who, classNamed(c), night, (g) => { if (ways !== '') takeWayBits(g, waysNamed(ways)); }), ...tale, by: [...tale.by] })).sort((a, b) => a.seconds - b.seconds), mid = all[Math.floor(all.length / 2)]!;
  console.log(`${c.padEnd(8)} ${who.padEnd(9)} from ${clock(all[0]!.seconds)} to ${clock(all.at(-1)!.seconds)}, middle ${clock(mid.seconds)}, hurt by ${MODEL_FILES.map((m, i) => [m, all.reduce((n, r) => n + r.by[i]!, 0) / seeds] as const).filter((x) => x[1] > 15).sort((a, b) => b[1] - a[1]).map(([m, n]) => `${m} ${n.toFixed(0)}`).join(', ')}\n  rings ${all.map((r) => r.rings).join(' ')}  finished ${mid.finished}  ring at ${mid.at.join(' ')}`);
}
