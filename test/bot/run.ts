/**
 * Plays many seeds with every kind of player and prints the balance table.
 *   node test/bot/run.ts [--seeds 60] [--from 1] [--who careless,average,good] [--levels 500] [--out results.json] [--jobs 2] [--standin]
 */
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { auditLevel, type LevelReport } from './audit.ts';
import { playRun } from './play.ts';
import type { RunResult } from './recorder.ts';
import { loadRig } from './rig.ts';
import { pct, summarise } from './summary.ts';

type Job = { seed: number; who: string };
if (isMainThread) await main(); else await work();

async function work() {
  const rig = await loadRig(workerData.standin as boolean);
  parentPort!.on('message', (j: Job) => parentPort!.postMessage(j.who === 'level' ? auditLevel(rig.dungeon(j.seed)) : playRun(rig, j.seed, j.who)));
  parentPort!.postMessage('ready');
}

async function main() {
  const arg = (name: string, or: string) => { const i = process.argv.indexOf('--' + name); return i < 0 ? or : process.argv[i + 1] ?? or; };
  const standin = process.argv.includes('--standin'), from = Number(arg('from', '1')), seeds = Number(arg('seeds', '60')), levels = Number(arg('levels', '500'));
  const rig = await loadRig(standin);
  if (rig.standin.length) console.log(`PRETEND PARTS: ${rig.standin.join(', ')}. These numbers say nothing about the real game's ${rig.standin.join(', ')}.\n`);
  const jobs: Job[] = [];
  for (let i = 0; i < levels; i++) jobs.push({ seed: from + i, who: 'level' });
  for (let i = 0; i < seeds; i++) for (const who of arg('who', 'careless,average,good').split(',')) jobs.push({ seed: from + i, who });
  const runs: RunResult[] = [], maps: LevelReport[] = [];
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(Number(arg('jobs', String(availableParallelism()))), jobs.length) }, () => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { standin } });
    w.on('error', fail);
    w.on('message', (m: 'ready' | RunResult | LevelReport) => {
      if (m !== 'ready') { if ('ending' in m) runs.push(m); else maps.push(m); }
      if (next < jobs.length) w.postMessage(jobs[next++]); else { void w.terminate(); done(); }
    });
  })));
  const rank = ['careless', 'average', 'good'];
  runs.sort((a, b) => rank.indexOf(a.profile) - rank.indexOf(b.profile) || a.seed - b.seed); maps.sort((a, b) => a.seed - b.seed);
  if (maps.length) {
    const bad = maps.filter((m) => m.faults.length);
    console.log(`Levels checked without playing: ${maps.length}. With a fault: ${bad.length}.`);
    for (const m of bad.slice(0, 12)) console.log(`- seed ${m.seed}: ${m.faults.slice(0, 3).join('; ')}`);
    console.log(`Shortest walk from the start to Osmer: ${pct(maps.map((m) => m.metres.toBoss), 0.5).toFixed(0)} m. First of the dead after ${pct(maps.map((m) => m.firstSpawn), 0.5).toFixed(0)} m.\n`);
  }
  if (runs.length) console.log(summarise(runs));
  const out = arg('out', ''); if (out) writeFileSync(out, JSON.stringify({ rig: { real: rig.real, standin: rig.standin }, runs, maps }));
}
