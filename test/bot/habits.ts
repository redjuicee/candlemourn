/**
 * What the habits of the later nights (data/habits.ts) do to a whole night: the same one with them and without, in every place by turns. She lives through a few nights first (`--lived`); then the nights asked for are played with
 * what she has by then, which is less than she would have, so what is counted here is on the hard side.
 *   node test/bot/habits.ts [--who average,good] [--classes mourner,ringer,...] [--nights 8,12,18] [--lived 7] [--places 2] [--seeds 1] [--first 1] [--saves DIR: keeps what she has by then, for the next time]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { HABITS } from '../../src/game/data/habits.ts';
import { AREA_KEYS, CLASS_KEYS } from '../../src/game/ids.ts';
import { nextNight, type Save } from '../../src/game/save.ts';
import { campaign, oneNight } from './economy.ts';

const arg = (name: string, or: string) => { const i = process.argv.indexOf('--' + name); return i < 0 ? or : process.argv[i + 1] ?? or; };
const first = Number(arg('first', '1')), lived = Number(arg('lived', '7')), dir = arg('saves', ''), sum = new Map<string, number[]>(), classes = arg('classes', CLASS_KEYS.join(',')).split(',');
const add = (k: string, r: { deaths: number; seconds: number; ending: string }) => { const o = sum.get(k) ?? [0, 0, 0, 0]; o[0]!++; o[1]! += r.deaths; o[2]! += r.seconds; o[3]! += r.ending === 'finished' ? 1 : 0; sum.set(k, o); };
const report = () => { for (const [k, [n, out, seconds, done]] of [...sum].sort((a, b) => (a[0] < b[0] ? -1 : 1))) console.log(`${k.padEnd(34)} out ${(out! / n!).toFixed(2)} times, ${(seconds! / n!).toFixed(0)} s, finished ${done} of ${n}`); };
process.on('SIGTERM', () => { report(); process.exit(0); });
const set = (on: boolean) => { HABITS.open = on; };
for (const key of classes) for (const who of arg('who', 'average,good').split(',')) {
  const cls = (CLASS_KEYS as readonly string[]).indexOf(key), file = `${dir}/${key}-${who}-${lived}.json`; let save: Save | null = null; set(false);
  if (dir && existsSync(file)) save = JSON.parse(readFileSync(file, 'utf8')) as Save;
  else { campaign(who, 701, lived, cls, 0, (s) => { save = s; }); if (dir) { mkdirSync(dir, { recursive: true }); writeFileSync(file, JSON.stringify(save)); } }
  for (const [i, night] of arg('nights', '8,12,18').split(',').map(Number).entries()) for (let seed = first; seed < first + Number(arg('seeds', '1')); seed++) for (let k = 0; k < Number(arg('places', '2')); k++) for (const on of [false, true]) {
    set(on);
    const area = (cls * 2 + i * 2 + k + seed - 1 + (who === 'good' ? 2 : 0)) % AREA_KEYS.length, s = nextNight(JSON.parse(JSON.stringify(save)) as Save); s.run.area = area; s.night = night;
    const { r } = oneNight(who, 4000 + seed * 10 + area + night * 100, night - 1, s), w = on ? 'with' : 'without';
    add(`${who}, ${AREA_KEYS[area]}, ${w}`, r); add(`${who}, night ${night}, ${w}`, r); add(`${who}, all, ${w}`, r); console.error(key, who, night, AREA_KEYS[area], w, r.deaths, Math.round(r.seconds), r.ending);
  }
}
report();
