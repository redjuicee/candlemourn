/** Not a test: prints the numbers used for tuning. `node test/combat/tune.ts [level] [enemies] [care]`, or `node test/combat/tune.ts skills` */
import { Button, STEP } from '../../src/game/game.ts';
import { Fighter, Health } from '../../src/game/components.ts';
import { ALL, Bot } from './bot.ts';
import { arena, post, press, spawnTallowed, tap } from './arena.ts';

export function fight(level: number, count: number, seed: number, care = 0.7, use: ReadonlySet<number> = ALL, enemyLevel = level) {
  const { s, g, p } = arena(level, seed), bot = new Bot(g, { care, use });
  g.ps.xp = -1e9;
  for (let i = 0; i < count; i++) { const a = (i / count) * Math.PI * 2, d = 7 + (i % 4) * 1.6; spawnTallowed(g, 20 + Math.sin(a) * d, 20 + Math.cos(a) * d, enemyLevel); }
  let low = 1;
  while (g.time < 120 && !g.ps.dead && s.countEnemies() > 0) { bot.think(); s.step(STEP); low = Math.min(low, Health.hp[p]! / Health.max[p]!); }
  return { seconds: g.time, left: s.countEnemies(), dead: g.ps.dead, low, chrism: g.ps.chrismMax - g.ps.chrism, bot: bot.stats, items: g.ps.itemsVersion };
}

/** One use of a skill on one body or on a tight group of six, at power 1: damage, and what it cost in time and Flame. */
function skills() {
  const rows: [string, number, number, number][] = [
    // name, button, seconds held, seconds it keeps her busy until she can swing or walk again
    ['Reap (chain of 3)', Button.Move | Button.Stand, 1.25, 1.55], ['Cinder Lance', Button.Lance, 0, 0.45], ['Censer (full)', Button.Censer, 1.6, 1.6],
    ['Vigil', Button.Vigil, 0, 0.35], ['Snuff', Button.Snuff, 0, 0.42], ['Dawnfall (100)', Button.Dawnfall, 0, 0.6], ['Wickstep', Button.Wickstep, 0, 0.25],
  ];
  for (const [name, button, held, busy] of rows) {
    const out: number[] = []; let spent = 0;
    for (const group of [1, 6]) {
      const { g, p, run } = arena(5, 7, []);
      Fighter.power[p] = 1; g.ps.flame = 100; g.rng.next = () => 0.5; g.rng.range = (a, b) => (a + b) / 2;
      const them = Array.from({ length: group }, (_, i) => post(g, 21.6 + (i % 3) * 0.75, 20 + (i > 2 ? 0.45 : 0) - 0.22 * +(group > 1), 1e5));
      g.ps.flameMax = 100;
      if (held) press(g, button, 30, 20); else tap(g, button, 30, 20);
      run(held || STEP); g.input.held = 0; run(button === Button.Dawnfall ? 0.62 : 0.45); spent = 100 - g.ps.flame; run(7);
      out.push(them.reduce((s, e) => s + 1e5 - Health.hp[e]!, 0));
    }
    const f = Math.max(0, spent);
    console.log(`${name.padEnd(18)} one ${out[0]!.toFixed(0).padStart(4)}  six ${out[1]!.toFixed(0).padStart(4)}  | per busy second ${(out[0]! / busy).toFixed(0).padStart(4)} ${(out[1]! / busy).toFixed(0).padStart(5)}  | per Flame ${f > 1 ? `${(out[0]! / f).toFixed(1)} ${(out[1]! / f).toFixed(1)}` : 'free'}`);
  }
}

/** The same with the real dead and the real walking: groups of several sizes, as they come at her. */
async function real(level: number, count: number, seeds = 10) {
  const { arenaSystems } = await import('../../src/game/systems.ts'), { spawnEnemy, wake } = await import('../../src/game/enemies/index.ts'), { flatSim } = await import('../harness.ts');
  let seconds = 0, dead = 0, hurt = 0; const flame: number[] = [];
  for (let i = 0; i < seeds; i++) {
    const s = flatSim(arenaSystems([]), 100 + i), { g } = s;
    g.ps.level = level; s.init(); g.ps.xp = -1e9;
    const bot = new Bot(g, { care: 0.7 });
    for (let k = 0; k < count; k++) { const a = (k / count) * Math.PI * 2, d = 7 + (k % 4) * 1.6; wake(g, spawnEnemy(g, k % 3 === 2 ? 2 : 1, 20 + Math.sin(a) * d, 20 + Math.cos(a) * d, a, -1, 'idle', level)); }
    s.step(STEP);
    while (g.time < 120 && !g.ps.dead && s.countEnemies() > 0) { bot.think(); s.step(STEP); }
    seconds += g.time / seeds; dead += +g.ps.dead; hurt += bot.stats.hurt / seeds; flame.push(...bot.stats.flame);
    g.world.reset();
  }
  flame.sort((a, b) => a - b);
  console.log(`real, level ${level}, ${count} Tallowed: ${seconds.toFixed(1)} s, died ${dead}/${seeds}, hurt ${hurt.toFixed(0)}, flame p10/50/90 ${[0.1, 0.5, 0.9].map((q) => flame[Math.floor(flame.length * q)]!.toFixed(0)).join('/')}`);
}

if (process.argv[2] === 'skills') skills();
else if (process.argv[2] === 'real') for (const [level, count] of [[1, 3], [2, 5], [2, 20], [4, 6], [5, 20], [5, 40]] as const) await real(level, count);
else if (process.argv[1]?.endsWith('tune.ts')) {
  const [level = 2, count = 20, care = 0.7] = process.argv.slice(2).map(Number);
  let t = 0, dead = 0, chrism = 0, hurt = 0;
  const N = 12, f: number[] = [], casts = new Int32Array(40);
  for (let i = 0; i < N; i++) { const r = fight(level, count, 100 + i, care); t += r.seconds; dead += +r.dead; chrism += r.chrism; hurt += r.bot.hurt; f.push(...r.bot.flame); r.bot.casts.forEach((c, k) => { casts[k]! += c; }); if (i < 4) console.log(r.seconds.toFixed(1), 'left', r.left, 'dead', r.dead, 'low', r.low.toFixed(2), 'chrism', r.chrism, 'flame', r.bot.flame.filter((_, k) => k % 4 === 0).map((v) => v.toFixed(0)).join(' ')); }
  f.sort((a, b) => a - b);
  const q = (x: number) => f[Math.floor(f.length * x)]!.toFixed(0);
  console.log(`level ${level}, ${count} Tallowed, care ${care}: ${(t / N).toFixed(1)} s, died ${dead}/${N}, chrism ${(chrism / N).toFixed(1)}, hurt ${(hurt / N).toFixed(0)}, flame p10/50/90 ${q(0.1)}/${q(0.5)}/${q(0.9)}, casts/fight ${Array.from(casts).slice(1, 9).map((c) => (c / N).toFixed(1)).join(' ')}`);
}
