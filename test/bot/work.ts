/**
 * The small jobs as somebody comes to them who has really lived through her nights: in the things, the years and the night of a save.
 *   SAVES=/tmp/saves node test/bot/economy.ts --class eater --nights 40 ...        first, keeps every night's save
 *   node test/bot/work.ts /tmp/saves [--jobs toll,quarry,orchard,gate] [--rounds 1,2,3] [--nights 3,6,10,20,30,40] [--seeds 2] [--picks 0] [--ways 62] [--mended 1] [--dog 6] [--set jobs.TOLL.radius=2] [--out rows.json]
 * One process, one core; test/bot/jobs.ts and jobs2.ts play them in things made up for the night.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Fighter, Health } from '../../src/game/components.ts';
import { JOB_AREA, JOB_KEYS } from '../../src/game/data/jobs.ts';
import { STEP } from '../../src/game/game.ts';
import { Simulation } from '../../src/game/run.ts';
import { readSave } from '../../src/game/save.ts';
import { newGame } from '../../src/game/state.ts';
import { jobSystems } from '../../src/game/systems.ts';
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import { asked, PLAY } from './economy.ts';
import { HOW } from './jobs.ts';
import { WORK } from './jobs2.ts';
import { Bot } from './player.ts';
import { PROFILES } from './profiles.ts';
import { trySettings } from './rig.ts';

export interface WorkRow { who: string; cls: string; night: number; job: string; round: number; seed: number; end: 'done' | 'went out' | 'lost' | 'never over'; seconds: number; score: number; stubs: number; least: number; pennies: number; power: number; health: number }
let last: Simulation | null = null;
/** `text` is a save of somebody between two nights. */
export function workFrom(text: string, job: number, round: number, seed: number, who: string, picks = 3) {
  last?.g.world.reset();
  const s = asked(readSave(text)!)!; s.job = { id: job, round, seed };
  const d = generate(seed, JOB_AREA[job]!, job), g = newGame(d, createLocalNav(d), seed, readSave(JSON.stringify(s))!), sim = new Simulation(g, jobSystems);
  sim.init(); last = sim;
  const p = PROFILES[who]!, bot = new Bot(g, p, seed), how = HOW[job], j = g.level.job!;
  if (how) bot.job = (x, z) => (j.stage === 1 ? how(g, p, x, z) : null);
  bot.work = WORK[job]!;
  let least = 1, picked = 0, taken = 0; const had = g.ps.pennies;
  for (let i = 0; i < 60 * 600 && g.level.state !== 'ended'; i++) {
    if (j.stage === 0 && taken < picks && g.run.offers.length && g.time > picked) { g.commands.takeKindness(g.rng.int(0, g.run.offers.length)); picked = g.time + 1; taken++; }
    if (j.stage === 1) bot.step(); else g.input.held = g.input.pressed = 0;
    sim.step(STEP);
    if (j.stage === 1) least = Math.min(least, Health.hp[g.player]! / Health.max[g.player]!);
  }
  return { end: g.level.state !== 'ended' ? 'never over' as const : j.stage === 2 ? 'done' as const : g.ps.dead ? 'went out' as const : 'lost' as const, seconds: j.seconds, score: j.score, stubs: j.stubs, least, pennies: g.ps.pennies - had, power: Fighter.power[g.player]!, health: Health.max[g.player]! };
}

if (import.meta.main) {
  const dir = process.argv[2]!, arg = (n: string, or: string) => { const i = process.argv.indexOf('--' + n); return i < 0 ? or : process.argv[i + 1] ?? or; }, list = (n: string, or: string) => arg(n, or).split(',').filter(Boolean);
  await trySettings(list('set', ''));
  PLAY.ways = Number(arg('ways', '0')); PLAY.mended = Number(arg('mended', '0')); PLAY.dog = Number(arg('dog', '-1'));
  const nights = list('nights', '3,6,10,20,30,40').map(Number), jobs = list('jobs', 'toll,quarry,orchard,gate'), rounds = list('rounds', '1,2,3').map(Number), seeds = Number(arg('seeds', '1')), whos = list('who', 'careless,average,good'), rows: WorkRow[] = [];
  for (const f of readdirSync(dir).sort()) {
    const [cls, who, seed, night] = f.replace('.json', '').split('-') as [string, string, string, string];
    if (!nights.includes(+night) || !whos.includes(who) || !list('classes', cls).includes(cls)) continue;
    const text = readFileSync(`${dir}/${f}`, 'utf8');
    for (const job of jobs) for (const round of rounds) for (let k = 0; k < seeds; k++) { const no = +seed * 1000 + +night * 10 + k; rows.push({ who, cls, night: +night, job, round, seed: no, ...workFrom(text, JOB_KEYS.indexOf(job as 'toll'), round, no, who, Number(arg('picks', '3'))) }); }
  }
  const show = (name: string, a: WorkRow[]) => { const n = (f: (r: WorkRow) => number) => a.reduce((s, r) => s + f(r), 0) / Math.max(1, a.length); return `${name.padEnd(8)}${String(Math.round(100 * n((r) => (r.end === 'done' ? 1 : 0)))).padStart(4)}%`; };
  for (const job of jobs) for (const round of rounds) for (const who of whos) {
    const a = rows.filter((r) => r.job === job && r.round === round && r.who === who); if (!a.length) continue;
    const won = a.filter((r) => r.end === 'done'), mean = (b: WorkRow[], f: (r: WorkRow) => number) => (b.reduce((s, r) => s + f(r), 0) / Math.max(1, b.length)).toFixed(1);
    console.log(`${job.padEnd(8)}${'I'.repeat(round).padEnd(4)}${show(who.padEnd(9), a)} | ${nights.map((n) => show('n' + n, a.filter((r) => r.night === n)).replace(/ +/, ' ')).join(' ')} | ${[...new Set(rows.map((r) => r.cls))].map((c) => show(c, a.filter((r) => r.cls === c)).replace(/ +/, ' ')).join(' ')} | ${mean(a, (r) => r.seconds)} s stubs ${mean(won, (r) => r.stubs)} out ${a.filter((r) => r.end === 'went out').length} lost ${a.filter((r) => r.end === 'lost').length} never ${a.filter((r) => r.end === 'never over').length}`);
  }
  const out = arg('out', ''); if (out) writeFileSync(out, JSON.stringify(rows));
}
