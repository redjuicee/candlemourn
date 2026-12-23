/**
 * What company is worth (docs/COMPANY.md): the same evening alone and with each of the others, in every place, on several nights.
 * Each player lives through the ordinary nights before it first, so that she wears what somebody on that night would.
 *   node test/bot/company.ts [--seeds 2] [--from 1] [--who careless,average] [--cls mourner] [--nights 2,5,9] [--areas abbey,field,school,snow]
 *                            [--with none,ringer,sexton,teller,bidder,eater] [--known 0] [--workers 2] [--set COMPANY.much=0.8] [--out rows.json]
 *   --known: so many nights they have been out together already.
 */
import { writeFileSync } from 'node:fs';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { WITH_IDS } from '../../src/game/data/company.ts';
import { CLASS_KEYS, PLACE_KEYS } from '../../src/game/ids.ts';
import { nextNight, type Save } from '../../src/game/save.ts';
import { campaign, oneNight, trySet } from './economy.ts';

interface Job { who: string; cls: number; seed: number; withs: number[]; nights: number[]; areas: number[]; known: number }
interface Row { who: string; seed: number; night: number; area: number; along: number; deaths: number; done: boolean; seconds: number; boss: number }

function play(j: Job, tell: (r: Row) => void) {
  const saves: Save[] = [];
  campaign(j.who, 700 + j.seed, Math.max(...j.nights) - 1, j.cls, 0, (s) => saves.push(s));
  for (const night of j.nights) for (const area of j.areas) for (const along of j.withs) {
    const from = saves[night - 2]; if (!from || along === j.cls) continue;
    const s: Save = JSON.parse(JSON.stringify(from)), n = nextNight(s);
    n.run.area = area; n.run.with = along;
    if (along >= 0 && j.known > 0) n.register.counts[WITH_IDS[along]!] = j.known;
    const { r } = oneNight(j.who, (700 + j.seed) * 100 + night + area * 10, night - 1, n, 0, 8);
    tell({ who: j.who, seed: j.seed, night, area, along, deaths: r.deaths, done: r.ending === 'finished', seconds: r.seconds, boss: r.boss });
  }
}

if (!isMainThread) {
  trySet(workerData as string[]);
  parentPort!.on('message', (j: Job) => { play(j, (r) => parentPort!.postMessage(r)); parentPort!.postMessage('ready'); });
  parentPort!.postMessage('ready');
} else {
  const arg = (name: string, or: string) => { const i = process.argv.indexOf('--' + name); return i < 0 ? or : process.argv[i + 1] ?? or; }, list = (name: string, or: string) => arg(name, or).split(',').filter(Boolean);
  const at = (keys: readonly string[], s: string) => { const i = keys.indexOf(s); if (i < 0) throw new Error(`nothing called ${s}`); return i; };
  const cls = at(CLASS_KEYS, arg('cls', 'mourner')), withs = list('with', ['none', ...CLASS_KEYS.filter((_, c) => c !== cls)].join(',')).map((s) => (s === 'none' ? -1 : at(CLASS_KEYS, s)));
  const nights = list('nights', '2,5,9').map(Number), areas = list('areas', 'abbey,field,school,snow').map((s) => at(PLACE_KEYS, s)), whos = list('who', 'careless,average'), known = Number(arg('known', '0')), settings = list('set', '');
  const jobs: Job[] = [], rows: Row[] = [], out = arg('out', '');
  for (let i = 0; i < Number(arg('seeds', '2')); i++) for (const who of whos) jobs.push({ who, cls, seed: Number(arg('from', '1')) + i, withs, nights, areas, known });
  let next = 0;
  process.on('SIGTERM', () => { report(); process.exit(0); });
  await Promise.all(Array.from({ length: Math.min(Number(arg('workers', '2')), jobs.length) }, () => new Promise<void>((ok, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: settings });
    w.on('error', fail);
    w.on('message', (m: 'ready' | Row) => { if (m !== 'ready') { rows.push(m); if (out) writeFileSync(out, JSON.stringify(rows)); } else if (next < jobs.length) w.postMessage(jobs[next++]); else { void w.terminate(); ok(); } });
  })));
  report();

  function report() {
    const mean = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN), f = (v: number, k = 2) => (Number.isFinite(v) ? v.toFixed(k) : '-').padStart(6);
    for (const who of whos) {
      console.log(`${who}: out / minutes`.padEnd(22), 'all'.padStart(13), ...areas.map((a) => PLACE_KEYS[a]!.padStart(13)), ...nights.map((n) => `night ${n}`.padStart(13)), '  nights');
      for (const w of withs) {
        const r = rows.filter((x) => x.who === who && x.along === w), one = (some: Row[]) => `${f(mean(some.map((x) => x.deaths)))} ${f(mean(some.map((x) => x.seconds)) / 60)}`;
        console.log((w < 0 ? 'alone' : `with ${CLASS_KEYS[w]}`).padEnd(22), one(r), ...areas.map((a) => one(r.filter((x) => x.area === a))), ...nights.map((n) => one(r.filter((x) => x.night === n))), `  ${r.length}`);
      }
    }
  }
}
