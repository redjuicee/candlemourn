/** Not a test: prints the numbers used for tuning. `node test/combat/tune.ts` */
import { STEP } from '../../src/game/game.ts';
import { Health } from '../../src/game/components.ts';
import { ALL, Bot } from './bot.ts';
import { arena, spawnTallowed } from './arena.ts';

export function fight(level: number, count: number, seed: number, care = 0.7, use: ReadonlySet<number> = ALL, enemyLevel = level) {
  const { s, g, p } = arena(level, seed), bot = new Bot(g, { care, use });
  g.ps.xp = -1e9;
  for (let i = 0; i < count; i++) { const a = (i / count) * Math.PI * 2, d = 7 + (i % 4) * 1.6; spawnTallowed(g, 20 + Math.sin(a) * d, 20 + Math.cos(a) * d, enemyLevel); }
  let low = 1;
  while (g.time < 120 && !g.ps.dead && s.countEnemies() > 0) { bot.think(); s.step(STEP); low = Math.min(low, Health.hp[p]! / Health.max[p]!); }
  return { seconds: g.time, left: s.countEnemies(), dead: g.ps.dead, low, chrism: g.ps.chrismMax - g.ps.chrism, bot: bot.stats, items: g.ps.itemsVersion };
}

if (process.argv[1]?.endsWith('tune.ts')) {
  const [level = 2, count = 20, care = 0.7] = process.argv.slice(2).map(Number);
  let t = 0, dead = 0, chrism = 0, hurt = 0;
  const N = 12, f: number[] = [], casts = new Int32Array(40);
  for (let i = 0; i < N; i++) { const r = fight(level, count, 100 + i, care); t += r.seconds; dead += +r.dead; chrism += r.chrism; hurt += r.bot.hurt; f.push(...r.bot.flame); r.bot.casts.forEach((c, k) => { casts[k]! += c; }); if (i < 4) console.log(r.seconds.toFixed(1), 'left', r.left, 'dead', r.dead, 'low', r.low.toFixed(2), 'chrism', r.chrism, 'flame', r.bot.flame.filter((_, k) => k % 4 === 0).map((v) => v.toFixed(0)).join(' ')); }
  f.sort((a, b) => a - b);
  const q = (x: number) => f[Math.floor(f.length * x)]!.toFixed(0);
  console.log(`level ${level}, ${count} Tallowed, care ${care}: ${(t / N).toFixed(1)} s, died ${dead}/${N}, chrism ${(chrism / N).toFixed(1)}, hurt ${(hurt / N).toFixed(0)}, flame p10/50/90 ${q(0.1)}/${q(0.5)}/${q(0.9)}, casts/fight ${Array.from(casts).slice(1, 9).map((c) => (c / N).toFixed(1)).join(' ')}`);
}
