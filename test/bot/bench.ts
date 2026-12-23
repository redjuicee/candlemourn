/**
 * How hard each class hits, away from the abbey: the real dead in an open room, played by the test player. Not a test.
 *   node test/bot/bench.ts [--level 5] [--seeds 8] [--who good] [--class ringer] [--ways q,e] [--set ringer.PEAL.splash=0.1]
 * One: damage a second on one Tollman who cannot die. Crowd: the same on so many Tallowed who cannot die. Clear: seconds to put down so many as they are.
 */
import { Fighter, Health } from '../../src/game/components.ts';
import { STEP } from '../../src/game/game.ts';
import { CLASS_KEYS, ModelId, Side } from '../../src/game/ids.ts';
import { spawnEnemy, wake } from '../../src/game/enemies/index.ts';
import { newSave } from '../../src/game/save.ts';
import { refreshStats } from '../../src/game/player/state.ts';
import { arenaSystems } from '../../src/game/systems.ts';
import { newGame } from '../../src/game/state.ts';
import { Simulation } from '../../src/game/run.ts';
import { takeWayBits, waysNamed } from '../../src/game/ways.ts';
import { flatDungeon, flatNav } from '../harness.ts';
import { classNamed } from './kits.ts';
import { Bot } from './player.ts';
import { PROFILES } from './profiles.ts';
import { trySettings } from './rig.ts';

const arg = (name: string, or: string) => { const i = process.argv.indexOf('--' + name); return i < 0 ? or : process.argv[i + 1] ?? or; };
await trySettings(arg('set', '').split(',').filter(Boolean));
const seeds = Number(arg('seeds', '8')), who = arg('who', 'good'), only = arg('class', ''), ways = waysNamed(arg('ways', ''));

function fight(cls: number, level: number, model: number, count: number, undying: boolean, seed: number, longest: number) {
  const room = flatDungeon(), g = newGame(room, flatNav(room), seed, newSave(cls)), s = new Simulation(g, arenaSystems([]));
  g.ps.level = level; s.init(); g.ps.level = level; takeWayBits(g, ways); refreshStats(g); g.ps.xp = -1e9;
  const p = g.player, bot = new Bot(g, PROFILES[who]!, seed), them: number[] = [];
  Health.hp[p] = Health.max[p]!;
  for (let k = 0; k < count; k++) {
    const a = (k / count) * Math.PI * 2, d = count === 1 ? 4 : 5 + (k % 4) * 1.4, e = spawnEnemy(g, model < 0 ? (k % 3 === 2 ? 2 : 1) : model, 20 + Math.sin(a) * d, 20 + Math.cos(a) * d, a, -1, 'idle', level);
    wake(g, e); if (undying) Health.hp[e] = Health.max[e] = 1e6; them.push(g.world.ref(e));
  }
  s.step(STEP);
  let hurt = 0, before = Health.hp[p]!;
  const t0 = g.time;
  while (g.time - t0 < longest) {
    bot.step(); s.step(STEP);
    const now = Health.hp[p]!; if (now < before) hurt += before - now;
    if (undying || now < Health.max[p]! * 0.5) Health.hp[p] = Health.max[p]!; before = Health.hp[p]!;
    if (!undying && !them.some((r) => { const e = g.world.deref(r); return e >= 0 && Fighter.side[e] === Side.Dead && Health.hp[e]! > 0; })) break;
  }
  let dealt = 0;
  if (undying) for (const r of them) { const e = g.world.deref(r); if (e >= 0) dealt += 1e6 - Health.hp[e]!; }
  const out = { seconds: g.time - t0, dps: dealt / (g.time - t0), hurt: hurt / (g.time - t0) };
  g.world.reset();
  return out;
}
const mean = (f: (seed: number) => number) => { let t = 0; for (let i = 0; i < seeds; i++) t += f(100 + i); return t / seeds; };

const levels = arg('level', '1,3,5').split(',').map(Number);
for (const level of levels) {
  console.log(`\nLevel ${level}, ${who}   ${'one'.padStart(6)} ${'six'.padStart(6)} ${'16'.padStart(6)} ${'30'.padStart(6)}   | clear 6, 16, 30 (s)   | hurt a second in 16`);
  CLASS_KEYS.forEach((name, cls) => {
    if (only && cls !== 0 && classNamed(only) !== cls) return;
    const d = (m: number, n: number) => mean((q) => fight(cls, level, m, n, true, q, 30).dps), c = (n: number) => mean((q) => fight(cls, level, -1, n, false, q, 120).seconds);
    console.log(`${name.padEnd(16)} ${d(ModelId.Tollman, 1).toFixed(0).padStart(6)} ${d(-1, 6).toFixed(0).padStart(6)} ${d(-1, 16).toFixed(0).padStart(6)} ${d(-1, 30).toFixed(0).padStart(6)}   | ${c(6).toFixed(1).padStart(5)} ${c(16).toFixed(1).padStart(5)} ${c(30).toFixed(1).padStart(5)}      | ${mean((q) => fight(cls, level, -1, 16, true, q, 30).hurt).toFixed(1)}`);
  });
}
