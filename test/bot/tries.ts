/**
 * The same night, over and over, with one thing changed: a kindness, two of them, or what a notice asks. Not a test.
 *   node test/bot/tries.ts --what gifts|notices|pairs [--class mourner] [--who average] [--seeds 8] [--night 5] [--times 1] [--area weir] [--of bread,coat] [--set CONDITIONS_DO.thinSkin.both=1.6] [--out file.json]
 * She has played the nights before it as anybody would. gifts: she has the kindness from the first step, as often as it may be taken
 * (or --times), and is offered no other. notices: kindnesses as usual. Every number is against the same seeds with nothing changed.
 */
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { CONDITION_IDS, CONDITION_WEIGHT, KINDNESS_IDS, KINDNESS_MOST, kindFor, type KindnessId } from '../../src/game/data/nights.ts';
import { AREA_KEYS } from '../../src/game/ids.ts';
import { newSave, nextNight, readSave, toSave, type Save } from '../../src/game/save.ts';
import { playNight, trySet, type Night } from './economy.ts';
import { classNamed } from './kits.ts';
import { pct } from './summary.ts';

interface Job { cls: number; who: string; seed: number; night: number; change: string; times: number; area: number }
const starts = new Map<string, Save>();
/** The evening before: the same for every change. */
function before(j: Job): Save {
  const key = `${j.cls}.${j.who}.${j.seed}.${j.night}`;
  let s = starts.get(key);
  if (!s) {
    s = newSave(j.cls);
    for (let n = 0; n < j.night - 1; n++) s = nextNight(readSave(JSON.stringify(toSave(playNight(j.who, j.seed, n, n > 0 || j.cls > 0 ? s : null).g)))!);
    starts.set(key, s);
  }
  return structuredClone(s);
}
function one(j: Job): Night {
  const s = before(j), [what, which = ''] = j.change.split(':') as [string, string?];
  if (what === 'gift' || what === 'bare') {
    s.run.offered = 15;
    s.run.gifts = which.split('+').filter(Boolean).flatMap((id) => new Array<string>(Math.min(j.times, KINDNESS_MOST[KINDNESS_IDS.indexOf(id as KindnessId)]!)).fill(id));
  } else if (what === 'notice') s.run.notice = { area: j.area, condition: CONDITION_IDS.indexOf(which as never), pay: 2, slot: -1, pennies: 0 };
  s.run.area = j.area;
  return playNight(j.who, j.seed, j.night - 1, s).r;
}

if (!isMainThread && workerData?.tries) {
  trySet(workerData.settings as string[]);
  parentPort!.on('message', (j: Job) => parentPort!.postMessage({ j, r: one(j) }));
  parentPort!.postMessage(null);
} else if (process.argv[1]?.endsWith('tries.ts')) {
  const arg = (name: string, or: string) => { const i = process.argv.indexOf('--' + name); return i < 0 ? or : process.argv[i + 1] ?? or; };
  const what = arg('what', 'gifts'), cls = classNamed(arg('class', 'mourner')), whos = arg('who', 'average').split(','), seeds = Number(arg('seeds', '8')), night = Number(arg('night', '5')), times = Number(arg('times', '9')), area = Math.max(0, (AREA_KEYS as readonly string[]).indexOf(arg('area', 'abbey'))), settings = arg('set', '').split(',').filter(Boolean), of = arg('of', '').split(',').filter(Boolean);
  const mine = KINDNESS_IDS.filter((id, k) => (kindFor(k) < 0 || kindFor(k) === cls) && (!of.length || of.includes(id)));
  const base = what === 'notices' ? 'plain' : 'bare';
  const changes = what === 'notices' ? CONDITION_IDS.filter((id) => !of.length || of.includes(id)).map((id) => `notice:${id}`)
    : what === 'pairs' ? mine.flatMap((a, i) => mine.slice(i + 1).map((b) => `gift:${a}+${b}`)) : mine.map((id) => `gift:${id}`);
  // Seed by seed, so that each worker mostly finds the evening before already played.
  const jobs: Job[] = [];
  for (let seed = 1; seed <= seeds; seed++) for (const who of whos) for (const change of [base, ...changes]) jobs.push({ cls, who, seed, night, change, times, area });
  const lanes = Math.min(availableParallelism(), seeds), done: { j: Job; r: Night }[] = [];
  process.on('SIGTERM', () => { report(); process.exit(0); });
  await Promise.all(Array.from({ length: lanes }, (_, lane) => new Promise<void>((ok, fail) => {
    const mineOnly = jobs.filter((j) => (j.seed - 1) % lanes === lane), w = new Worker(new URL(import.meta.url), { workerData: { tries: true, settings } });
    w.on('error', fail);
    w.on('message', (m) => { if (m) done.push(m); const j = mineOnly.shift(); if (j) w.postMessage(j); else { void w.terminate(); ok(); } });
  })));
  report();
  const out = arg('out', ''); if (out) writeFileSync(out, JSON.stringify(done));

  function report() {
    for (const who of whos) {
      const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length), of1 = (change: string, seed: number) => done.find((q) => q.j.who === who && q.j.change === change && q.j.seed === seed)?.r;
      const was = Array.from({ length: seeds }, (_, i) => of1(base, i + 1)).filter((q) => q !== undefined);
      console.log(`\n${arg('class', 'mourner')}, ${who}, night ${night}, ${seeds} seeds. Nothing changed: ${mean(was.map((q) => q.seconds)).toFixed(0)} s, Osmer ${mean(was.map((q) => q.boss)).toFixed(0)} s, went out ${mean(was.map((q) => q.deaths)).toFixed(2)} times, worst second ${(mean(was.map((q) => q.worst)) * 100).toFixed(0)}%`);
      console.log(`${'change'.padEnd(30)} night s  (off by)  Osmer s  (off by)  goes out  worst second  finished`);
      const rows = changes.map((change) => {
        const pairs: [Night, Night][] = [];
        for (let s = 1; s <= seeds; s++) { const a = of1(base, s), b = of1(change, s); if (a && b) pairs.push([a, b]); }
        const t = pairs.map(([a, b]) => b.seconds / a.seconds - 1), o = pairs.filter(([a, b]) => a.boss > 0 && b.boss > 0).map(([a, b]) => b.boss / a.boss - 1);
        // How far the mean may be off by chance alone (one standard error).
        const off = (v: number[]) => { const m = mean(v); return Math.sqrt(mean(v.map((q) => (q - m) ** 2)) / Math.max(1, v.length - 1)); };
        return { change, t: mean(t), tOff: off(t), o: mean(o), oOff: off(o), deaths: mean(pairs.map(([, b]) => b.deaths)), worst: pct(pairs.map(([, b]) => b.worst), 0.5), fin: pairs.filter(([, b]) => b.ending === 'finished').length, n: pairs.length, w: what === 'notices' ? CONDITION_WEIGHT[CONDITION_IDS.indexOf(change.slice(7) as never)] : '' };
      }).sort((a, b) => a.t + a.o / 2 - b.t - b.o / 2);
      const p = (v: number) => `${v > 0 ? '+' : ''}${(v * 100).toFixed(0)}%`;
      for (const r of rows) console.log(`${`${r.change.replace(/^\w+:/, '')} ${r.w}`.padEnd(30)} ${p(r.t).padStart(7)}  ${`(${(r.tOff * 100).toFixed(0)})`.padStart(8)}  ${p(r.o).padStart(7)}  ${`(${(r.oOff * 100).toFixed(0)})`.padStart(8)}  ${r.deaths.toFixed(2).padStart(8)}  ${`${(r.worst * 100).toFixed(0)}%`.padStart(12)}  ${r.fin}/${r.n}`);
    }
  }
}
