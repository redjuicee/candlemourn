/**
 * What the ten things of data/more.ts do to the fights with the five who keep a light: the same fight twice, once without them and once with, for every class in every place.
 * She has lived through some ordinary nights first; then she stands before whoever it is, at the level one has by then, with all lamps lit.
 *   node test/bot/keepers.ts [--nights 3,8,15] [--who careless,average,good] [--classes mourner,...] [--areas abbey,...] [--heavy 0,3] [--seeds 1] [--level 9] [--workers 2]
 */
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { Health, Transform } from '../../src/game/components.ts';
import { MORE, MORE_IDS, THIRD } from '../../src/game/data/more.ts';
import { moreMind } from '../../src/game/enemies/more.ts';
import { landed } from '../../src/game/enemies/strikes.ts';
import { STEP } from '../../src/game/game.ts';
import { AREA_KEYS, CLASS_KEYS } from '../../src/game/ids.ts';
import { CANDLE_IDS } from '../../src/game/register.ts';
import { Simulation } from '../../src/game/run.ts';
import { newGame } from '../../src/game/state.ts';
import { nextNight, type Save } from '../../src/game/save.ts';
import { systems } from '../../src/game/systems.ts';
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import { campaign } from './economy.ts';
import { Bot } from './player.ts';
import { PROFILES } from './profiles.ts';

interface Job { who: string; cls: number; seed: number }
interface Row extends Job { area: number; night: number; heavy: number; more: boolean; won: boolean; ended: boolean; seconds: number; low: number; begun: number; from: number; deaths: number; /** By place in MORE_IDS: how often each began, and how many of its blows found her. */ did: number[]; found: number[] }

function fight(j: Job, save: Save, night: number, area: number, heavy: number, more: boolean, level: number): Row {
  for (const id of MORE_IDS) (MORE[id] as { on: boolean }).on = more;
  const s = nextNight(JSON.parse(JSON.stringify(save)) as Save), seed = (900 + j.seed) * 100 + night + area * 10 + j.cls * 1000;
  s.run.area = area; s.run.heavy = heavy; s.run.level = level; s.register.counts[CANDLE_IDS[area]!] = THIRD;
  const d = generate(seed, area), g = newGame(d, createLocalNav(d), seed, s), sim = new Simulation(g, systems);
  sim.init(); sim.step(STEP);
  g.home.inside = false;
  for (const l of g.level.lamps) { l.lit = true; l.progress = 1; } g.level.lampsLit = g.level.lamps.length;
  const bot = new Bot(g, PROFILES[j.who]!, seed), p = g.player, put = () => {
    const l = g.level.arenaLamps, cx = l.reduce((a, v) => a + v.x, 0) / l.length, cz = l.reduce((a, v) => a + v.z, 0) / l.length;
    Transform.x[p] = Transform.px[p] = cx + 1; Transform.z[p] = Transform.pz[p] = cz + 1.5; Health.hp[p] = Health.max[p]!;
  };
  put();
  let t = 0, since = 0, low = 1, begun = 0, was = -1, deaths = 0, down = false, lastPhase = 0;
  const r: Row = { ...j, area, night, heavy, more, won: false, ended: false, seconds: 0, low: 1, begun: 0, from: 0, deaths: 0, did: MORE_IDS.map(() => 0), found: MORE_IDS.map(() => 0) };
  let hitAt = landed.time;
  // Until one of the two has had enough.
  while (t < 900 && deaths === 0) {
    bot.step(); sim.step(STEP); t += STEP;
    if (g.level.bossPhase > 0 && lastPhase === 0) { since = t; low = 1; }
    lastPhase = g.level.bossPhase;
    const share = Health.hp[p]! / Health.max[p]!; if (!g.ps.dead) low = Math.min(low, share);
    if (moreMind.kind >= 0 && was < 0) { begun++; r.did[moreMind.kind]!++; } was = g.time < moreMind.until ? moreMind.kind : -1;
    if (landed.time !== hitAt) { hitAt = landed.time; const k = MORE_IDS.findIndex((id) => MORE[id].skill === landed.skill); if (k >= 0) r.found[k]!++; }
    if (g.ps.dead && !down) deaths++;
    down = g.ps.dead;
    if (g.level.state === 'naming' || g.level.state === 'ended') { r.won = true; break; }
  }
  g.world.reset();
  r.ended = r.won || deaths > 0; r.seconds = t - since; r.low = low; r.begun = begun; r.deaths = deaths;
  return r;
}

if (!isMainThread) {
  const w = workerData as { nights: number[]; areas: number[]; heavy: number[]; level: number };
  parentPort!.on('message', (j: Job) => {
    const saves: Save[] = [], rows: Row[] = [];
    campaign(j.who, 700 + j.seed, Math.max(...w.nights) - 1, j.cls, 0, (s) => saves.push(s));
    for (const night of w.nights) { const from = saves[night - 2]; if (from) for (const area of w.areas) for (const heavy of w.heavy) for (const more of [false, true]) rows.push(fight(j, from, night, area, heavy, more, w.level)); }
    parentPort!.postMessage(rows);
  });
  parentPort!.postMessage('ready');
} else {
  const arg = (name: string, or: string) => { const i = process.argv.indexOf('--' + name); return i < 0 ? or : process.argv[i + 1] ?? or; }, list = (name: string, or: string) => arg(name, or).split(',').filter(Boolean);
  const at = (keys: readonly string[], s: string) => { const i = keys.indexOf(s); if (i < 0) throw new Error(`nothing called ${s}`); return i; };
  const nights = list('nights', '3,8,15').map(Number), whos = list('who', 'careless,average,good'), classes = list('classes', CLASS_KEYS.join(',')).map((s) => at(CLASS_KEYS, s)), areas = list('areas', AREA_KEYS.join(',')).map((s) => at(AREA_KEYS, s)), heavy = list('heavy', '0,3').map(Number);
  const jobs: Job[] = [], rows: Row[] = [];
  for (let i = 0; i < Number(arg('seeds', '1')); i++) for (const cls of classes) for (const who of whos) jobs.push({ who, cls, seed: i + 1 });
  let next = 0;
  process.on('SIGTERM', () => { report(); process.exit(0); });
  await Promise.all(Array.from({ length: Math.min(Number(arg('workers', '2')), jobs.length) }, () => new Promise<void>((ok, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { nights, areas, heavy, level: Number(arg('level', '9')) } });
    w.on('error', fail);
    w.on('message', (m: 'ready' | Row[]) => { if (m !== 'ready') { rows.push(...m); console.error(`${rows.length} fights`); } if (next < jobs.length) w.postMessage(jobs[next++]); else { void w.terminate(); ok(); } });
  })));
  report();

  function report() {
    const mean = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN), f = (v: number, k = 0) => (Number.isFinite(v) ? v.toFixed(k) : '-');
    const line = (name: string, q: (r: Row) => boolean) => {
      const off = rows.filter((r) => !r.more && q(r)), on = rows.filter((r) => r.more && q(r)); if (!on.length) return;
      // Seconds only of fights that were won both times.
      const pairs = on.map((r, i) => [r, off[i]!] as const).filter(([a, b]) => a.won && b.won), a = mean(pairs.map(([, b]) => b.seconds)), b = mean(pairs.map(([r]) => r.seconds));
      console.log(`${name.padEnd(28)} goes out ${f(mean(off.map((r) => r.deaths)), 2)} -> ${f(mean(on.map((r) => r.deaths)), 2)} | ${f(a)} -> ${f(b)} s (${f((b / a - 1) * 100)}%) | least hp ${f(mean(off.map((r) => r.low)) * 100)} -> ${f(mean(on.map((r) => r.low)) * 100)}% | ${f(mean(on.map((r) => r.begun)), 1)} of them | stuck ${on.filter((r) => !r.ended).length} (${off.filter((r) => !r.ended).length}) of ${on.length}`);
    };
    for (const who of whos) { for (const h of heavy) line(`${who}, ${h} on the scale`, (r) => r.who === who && r.heavy === h); }
    for (const n of nights) line(`night ${n}`, (r) => r.night === n);
    for (const x of areas) for (const h of heavy) line(`${AREA_KEYS[x]}, ${h} on the scale`, (r) => r.area === x && r.heavy === h);
    for (const c of classes) line(CLASS_KEYS[c]!, (r) => r.cls === c);
    for (const who of whos) console.log(`${who}: blows that found her for each time one began: ${MORE_IDS.map((id, k) => { const of = rows.filter((r) => r.who === who && r.more), n = of.reduce((s, r) => s + r.did[k]!, 0); return `${id} ${f(of.reduce((s, r) => s + r.found[k]!, 0) / n, 2)} (${n})`; }).join(', ')}`);
  }
}
