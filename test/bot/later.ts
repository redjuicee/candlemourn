/**
 * The night after one that was really lived, again and again with other things on the scale: how hard nights 10 to 40 are, by pennyweights.
 *   SAVES=/tmp/saves node test/bot/economy.ts --class eater --nights 40 ...        first, keeps every night's save
 *   node test/bot/later.ts /tmp/saves [--nights 9,14,19,29,39] [--steps 0,3,5] [--classes eater] [--who average,good] [--set HEAVY.damage.5=1] [--out rows.json]
 * One process, one core. After going out eight times in a night she has had enough of it.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { AREA_KEYS } from '../../src/game/ids.ts';
import { nextNight, readSave } from '../../src/game/save.ts';
import { oneNight, PLAY, trySet } from './economy.ts';

export interface LaterRow { cls: string; who: string; night: number; heavy: number; area: number; deaths: number; done: boolean; seconds: number; boss: number; tries: number; worst: number; by: string[]; keeper: number; gifts: string[] }
const dir = process.argv[2]!, arg = (n: string, or: string) => { const i = process.argv.indexOf('--' + n); return i < 0 ? or : process.argv[i + 1] ?? or; }, list = (n: string, or: string) => arg(n, or).split(',').filter(Boolean);
trySet(list('set', '')); PLAY.happens = 1;
const nights = list('nights', '9,14,19,29,39').map(Number), steps = list('steps', '0,3,5').map(Number), whos = list('who', 'careless,average,good'), rows: LaterRow[] = [];
for (const f of readdirSync(dir).sort()) {
  const [cls, who, seed, night] = f.replace('.json', '').split('-') as [string, string, string, string];
  if (!nights.includes(+night) || !whos.includes(who) || !list('classes', cls).includes(cls)) continue;
  for (const heavy of steps) {
    const s = readSave(readFileSync(`${dir}/${f}`, 'utf8'))!; s.heavy = heavy;
    const n = nextNight(s), area = (+night + +seed) % AREA_KEYS.length; n.run.area = area; n.run.heavy = heavy;
    const { r } = oneNight(who, +seed * 1000 + +night, +night, n, 0, 8);
    rows.push({ cls, who, night: +night + 1, heavy, area, deaths: r.deaths, done: r.ending === 'finished', seconds: r.seconds, boss: r.boss, tries: r.tries, worst: r.worst, by: r.died, keeper: r.died.filter((d) => /osmer|hester|harvey|allbright/.test(d)).length, gifts: r.gifts });
  }
}
const mean = (a: LaterRow[], q: (r: LaterRow) => number) => (a.length ? (a.reduce((s, r) => s + q(r), 0) / a.length).toFixed(1) : '-').padStart(5);
for (const who of whos) for (const k of steps) {
  const a = rows.filter((r) => r.who === who && r.heavy === k); if (!a.length) continue;
  console.log(`${who.padEnd(9)}${k} out ${mean(a, (r) => r.deaths)} | ${nights.map((n) => `n${n + 1} ${mean(a.filter((r) => r.night === n + 1), (r) => r.deaths)}`).join(' ')} | ${[...new Set(rows.map((r) => r.cls))].map((c) => `${c} ${mean(a.filter((r) => r.cls === c), (r) => r.deaths)}`).join(' ')} | keeper ${mean(a, (r) => r.boss)} s, his ${mean(a, (r) => r.keeper)}, given up ${a.filter((r) => !r.done).length}/${a.length}, ${mean(a, (r) => r.seconds / 60)} min`);
}
const out = arg('out', ''); if (out) writeFileSync(out, JSON.stringify(rows));
