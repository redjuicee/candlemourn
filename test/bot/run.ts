/**
 * Plays many seeds with every kind of player and prints the balance table.
 *   node test/bot/run.ts [--seeds 60] [--from 1] [--who careless,average,good] [--levels 500] [--out results.json] [--standin] [--brief]
 *                         [--set skills.PLAYER.hp=140,enemies.OSMER_STATS.hp=2000]   try other numbers without editing the game
 *                         [--lamp 0.5] [--arena-lamp 0.1] [--rest 0.8]               lamps that give back this share of health instead; rest by a lamp below this share
 *                         [--area weir]                                              where: abbey, weir, field
 *                         [--class ringer]                                           who is played: mourner, ringer, sexton, teller, bidder, eater
 *                         [--knacks 40]                                              so many points of her years in the trade spent at random
 *                         [--night 4] [--happens]                                    which night, bare-handed; she does the happenings she comes across
 *                         [--heavy 3]                                                so many pennyweights on the scale
 *                         [--ways right,q,e]                                         these skills done the other way (all: every one)
 *                         [--dog 6]                                                  Farthing goes along, and has learned so many things
 *                         [--with ringer]                                            one of the others comes along (docs/COMPANY.md)
 *                         [--gifts none]                                             she takes no kindness at any lamp
 */
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { auditLevel, type LevelReport } from './audit.ts';
import { PLACE_KEYS } from '../../src/game/ids.ts';
import { waysNamed } from '../../src/game/ways.ts';
import { classNamed } from './kits.ts';
import { playRun, TRY } from './play.ts';
import type { RunResult } from './recorder.ts';
import { loadRig, trySettings } from './rig.ts';
import { brief, pct, summarise } from './summary.ts';

type Job = { seed: number; who: string };
/** A place by its name or its number; anything else is a mistake, and not the abbey. */
function placeNamed(s: string): number { const i = /^\d+$/.test(s) ? +s : (PLACE_KEYS as readonly string[]).indexOf(s); if (i < 0 || i >= PLACE_KEYS.length) throw new Error(`no place called ${s}`); return i; }
if (isMainThread) await main(); else await work();

async function work() {
  await trySettings(workerData.settings as string[]);
  Object.assign(TRY, workerData.extra);
  const rig = loadRig(workerData.standin as boolean, workerData.area as number, (workerData.dog as number | undefined) ?? -1);
  const check = (seed: number) => { const d = rig.dungeon(seed); return auditLevel(d, rig.nav(d)); };
  parentPort!.on('message', (j: Job) => parentPort!.postMessage(j.who === 'level' ? check(j.seed) : playRun(rig, j.seed, j.who)));
  parentPort!.postMessage('ready');
}

async function main() {
  const arg = (name: string, or: string) => { const i = process.argv.indexOf('--' + name); return i < 0 ? or : process.argv[i + 1] ?? or; };
  const standin = process.argv.includes('--standin'), from = Number(arg('from', '1')), seeds = Number(arg('seeds', '60')), levels = Number(arg('levels', '500'));
  const extra = { lamp: Number(arg('lamp', '-1')), arenaLamp: Number(arg('arena-lamp', '-1')), rest: Number(arg('rest', '0')), cls: classNamed(arg('class', 'mourner')), gifts: arg('gifts', 'any') !== 'none', knacks: Number(arg('knacks', '0')), night: Number(arg('night', '1')), heavy: Number(arg('heavy', '0')), ways: waysNamed(arg('ways', '')), along: arg('with', '') ? classNamed(arg('with', '')) : -1, happens: process.argv.includes('--happens') };
  if (extra.lamp >= 0) console.log(`Trying: a vigil lamp gives back ${extra.lamp * 100}% health`);
  if (extra.arenaLamp >= 0) console.log(`Trying: a lamp in the Keeping gives back ${extra.arenaLamp * 100}% health`);
  if (extra.rest > 0) console.log(`Trying: she goes back to a lit lamp when she has less than ${extra.rest * 100}% health`);
  const settings = arg('set', '').split(',').filter(Boolean);
  if (standin) console.log('PRETEND LEVEL. These numbers say nothing about the real game.\n');
  if (settings.length) console.log(`Trying: ${settings.join(', ')}\n`);
  const jobs: Job[] = [];
  for (let i = 0; i < levels; i++) jobs.push({ seed: from + i, who: 'level' });
  for (let i = 0; i < seeds; i++) for (const who of arg('who', 'careless,average,good').split(',')) jobs.push({ seed: from + i, who });
  const runs: RunResult[] = [], maps: LevelReport[] = [];
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(availableParallelism(), jobs.length) }, () => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { standin, settings, extra, area: placeNamed(arg('area', 'abbey')), dog: Number(arg('dog', '-1')) } });
    w.on('error', fail);
    w.on('message', (m: 'ready' | RunResult | LevelReport) => {
      if (m !== 'ready') { if ('ending' in m) runs.push(m); else maps.push(m); }
      if (next < jobs.length) w.postMessage(jobs[next++]); else { void w.terminate(); done(); }
    });
  })));
  const rank = ['stubborn', 'careless', 'average', 'good'];
  runs.sort((a, b) => rank.indexOf(a.profile) - rank.indexOf(b.profile) || a.seed - b.seed); maps.sort((a, b) => a.seed - b.seed);
  if (maps.length) {
    const bad = maps.filter((m) => m.faults.length);
    console.log(`Levels checked without playing: ${maps.length}. With a fault: ${bad.length}.`);
    for (const m of bad.slice(0, 12)) console.log(`- seed ${m.seed}: ${m.faults.slice(0, 3).join('; ')}`);
    console.log(`Shortest walk from the start to Osmer: ${pct(maps.map((m) => m.metres.toBoss), 0.5).toFixed(0)} m. First of the dead after ${pct(maps.map((m) => m.firstSpawn), 0.5).toFixed(0)} m.\n`);
  }
  if (runs.length) console.log(process.argv.includes('--brief') ? brief(runs) : summarise(runs));
  const out = arg('out', ''); if (out) writeFileSync(out, JSON.stringify({ standin, settings, runs, maps }));
}
