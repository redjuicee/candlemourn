/**
 * Pennyweights on the scale (docs/NIGHTS.md, 10): how often she goes out in a night, by how many there are, for every class in every place.
 * Each Mourner lives through a few ordinary nights first, with nothing on the scale, so that she has things to match; then the same evening
 * is played again in each place with each number on it. After going out eight times in a night she goes home.
 *   node test/bot/scale.ts [--seeds 1] [--from 1] [--steps 0,1,2,3,5] [--who average,good] [--classes mourner,...] [--areas abbey,...] [--first 4] [--last 8] [--workers 2] [--set HEAVY.damage.5=0.8] [--why]
 */
import { writeFileSync } from 'node:fs';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { AREA_KEYS, CLASS_KEYS } from '../../src/game/ids.ts';
import { HEAVY, HEAVY_IDS } from '../../src/game/data/nights.ts';
import { nextNight, type Save } from '../../src/game/save.ts';
import { campaign, oneNight, trySet } from './economy.ts';

interface Job { who: string; cls: number; seed: number }
interface Row extends Job { area: number; heavy: number; night: number; deaths: number; done: boolean; seconds: number; boss: number; worst: number; low: number; by: string[] }

function play(j: Job, areas: readonly number[], steps: readonly number[], first: number, last: number): Row[] {
  const saves: Save[] = [], out: Row[] = [];
  campaign(j.who, 700 + j.seed, last - 1, j.cls, 0, null, (s) => saves.push(s));
  areas.forEach((area, a) => {
    // The night goes round, so that every place sees early and late ones.
    const night = first + ((j.seed + a + j.cls * 2) % (last - first + 1)), from = saves[night - 2];
    if (!from) return;
    for (const heavy of steps) {
      const s: Save = JSON.parse(JSON.stringify(from));
      s.candles = AREA_KEYS.map((_, i) => Math.max(1, s.candles[i] ?? 0)); for (let i = 1; i < HEAVY.most; i++) s.register.counts[HEAVY_IDS[i]!] = 1;
      s.heavy = heavy;
      const n = nextNight(s); n.run.area = area; n.run.heavy = heavy;
      const { r } = oneNight(j.who, (700 + j.seed) * 100 + night + area * 10 + j.cls * 1000, night - 1, n, 0, 8);
      out.push({ ...j, area, heavy, night, deaths: r.deaths, done: r.ending === 'finished', seconds: r.seconds, boss: r.boss, worst: r.worst, low: r.low, by: r.died });
    }
  });
  return out;
}

if (!isMainThread) {
  const w = workerData as { settings: string[]; areas: number[]; steps: number[]; first: number; last: number };
  trySet(w.settings);
  parentPort!.on('message', (j: Job) => parentPort!.postMessage(play(j, w.areas, w.steps, w.first, w.last)));
  parentPort!.postMessage('ready');
} else {
  const arg = (name: string, or: string) => { const i = process.argv.indexOf('--' + name); return i < 0 ? or : process.argv[i + 1] ?? or; }, list = (name: string, or: string) => arg(name, or).split(',').filter(Boolean);
  const at = (keys: readonly string[], s: string) => { const i = keys.indexOf(s); if (i < 0) throw new Error(`nothing called ${s}`); return i; };
  const steps = list('steps', '0,1,2,3,5').map(Number), whos = list('who', 'average,good'), classes = list('classes', CLASS_KEYS.join(',')).map((s) => at(CLASS_KEYS, s)), areas = list('areas', AREA_KEYS.join(',')).map((s) => at(AREA_KEYS, s)), settings = list('set', '');
  const jobs: Job[] = [], rows: Row[] = [], from = Number(arg('from', '1'));
  for (let i = 0; i < Number(arg('seeds', '1')); i++) for (const who of whos) for (const cls of classes) jobs.push({ who, cls, seed: from + i });
  if (settings.length) console.log(`Trying: ${settings.join(', ')}`);
  let next = 0;
  process.on('SIGTERM', () => { report(); process.exit(0); });
  await Promise.all(Array.from({ length: Math.min(Number(arg('workers', '2')), jobs.length) }, () => new Promise<void>((ok, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { settings, areas, steps, first: Number(arg('first', '4')), last: Number(arg('last', '8')) } });
    w.on('error', fail);
    w.on('message', (m: 'ready' | Row[]) => { if (m !== 'ready') rows.push(...m); if (next < jobs.length) w.postMessage(jobs[next++]); else { void w.terminate(); ok(); } });
  })));
  report();
  const out = arg('out', ''); if (out) writeFileSync(out, JSON.stringify(rows));

  function report() {
    const mean = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN), f = (v: number, k = 1) => (Number.isFinite(v) ? v.toFixed(k) : '-').padStart(6);
    console.log(`times she goes out in a night${' '.repeat(3)}all | ${areas.map((a) => AREA_KEYS[a]!.slice(0, 6).padStart(6)).join(' ')} | ${classes.map((c) => CLASS_KEYS[c]!.slice(0, 6).padStart(6)).join(' ')} | none  minutes keeper worst second  least hp  unfinished  nights`);
    for (const who of whos) for (const k of steps) {
      const r = rows.filter((q) => q.who === who && q.heavy === k), d = (q: Row[]) => f(mean(q.map((v) => v.deaths)), 2);
      console.log(`${who.padEnd(10)}${String(k).padStart(3)} on the scale ${d(r)} | ${areas.map((a) => d(r.filter((q) => q.area === a))).join(' ')} | ${classes.map((c) => d(r.filter((q) => q.cls === c))).join(' ')} | ${f(mean(r.map((q) => (q.deaths ? 0 : 1))) * 100, 0)}% ${f(mean(r.map((q) => q.seconds)) / 60)} ${f(mean(r.map((q) => q.boss)), 0)} ${f(mean(r.map((q) => q.worst)) * 100, 0)}% ${f(mean(r.map((q) => q.low)) * 100, 0)}% ${String(r.filter((q) => !q.done).length).padStart(8)} ${String(r.length).padStart(8)}`);
    }
    if (process.argv.includes('--why')) for (const who of whos) for (const k of steps) {
      const n: Record<string, number> = {}; for (const r of rows) if (r.who === who && r.heavy === k) for (const b of r.by) n[b] = (n[b] ?? 0) + 1;
      console.log(`${who} ${k}: ${Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 9).map(([b, c]) => `${b} ${c}`).join(', ')}`);
    }
  }
}
