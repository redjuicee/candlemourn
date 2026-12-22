// Plays whole levels without a browser: an invulnerable bot with an endless lantern walks lamp to lamp and fights what it sees.
// node tools/playthrough.mjs <seed> [seed...]   Needs the player, combat, enemy and loot systems. One process per seed.
// Checks that a seed can be finished, how full the fights get, that nobody ends up in a wall, and what a step costs.
import { spawnSync } from 'node:child_process';
const seeds = process.argv.slice(2);
if (seeds.length !== 1) { for (const s of seeds.length ? seeds : ['1', '2', '3']) spawnSync(process.execPath, [process.argv[1], s], { stdio: 'inherit' }); process.exit(0); }

const { generate } = await import('../src/world/gen.ts'), { createLocalNav } = await import('../src/world/localnav.ts');
const { newGame } = await import('../src/game/state.ts'), { Simulation } = await import('../src/game/run.ts'), { STEP, Button } = await import('../src/game/game.ts');
const { createEnemySystem, spawnEnemy, wakePack } = await import('../src/game/enemies/index.ts'), { createBossSystem, spawnOsmer } = await import('../src/game/enemies/osmer.ts');
const { combatSystem, fireProjectile, addZone } = await import('../src/game/systems/combat.ts'), { statusSystem } = await import('../src/game/systems/status.ts');
const { lootSystem, dropLoot } = await import('../src/game/systems/loot.ts'), { movementSystem } = await import('../src/game/systems/movement.ts');
const { createLevelSystem } = await import('../src/game/systems/level.ts'), { corpseSystem } = await import('../src/game/systems/corpses.ts');
const { playerSystem, spawnPlayer } = await import('../src/game/player/player.ts'), { Transform, Brain, Motion, Corpse } = await import('../src/game/components.ts');

const seed = +seeds[0], d = generate(seed), g = newGame(d, createLocalNav(d), seed), hooks = { fireProjectile, addZone };
const sim = new Simulation(g, [playerSystem, createEnemySystem(hooks), createBossSystem(hooks), combatSystem, statusSystem, movementSystem, lootSystem, createLevelSystem({ spawnEnemy, spawnBoss: spawnOsmer, dropLoot, wakePack }), corpseSystem]);
const p = (g.player = spawnPlayer(g));
sim.init();
g.ps.godMode = true;
const dead = g.world.query(Brain, Transform), stops = [...d.lamps, d.chrism, d.boss], cost = [];
let stop = 0, peak = 0, walls = 0, path = g.nav.path(3), k = 0;
for (let i = 0; i < 60 * 60 * 12 && g.level.state !== 'naming'; i++) {
  const x = Transform.x[p], z = Transform.z[p], to = stops[stop];
  let best = -1, bd = 81;
  for (let j = 0; j < dead.count; j++) {
    const e = dead.ids[j], dd = (Transform.x[e] - x) ** 2 + (Transform.z[e] - z) ** 2;
    if (dd < bd && !g.world.has(e, Corpse) && g.nav.sight(x, z, Transform.x[e], Transform.z[e])) { bd = dd; best = e; }
  }
  const boss = g.world.deref(g.level.boss);
  if (stop === 4 && boss >= 0 && (Transform.x[boss] - x) ** 2 + (Transform.z[boss] - z) ** 2 < bd * 4 + 100) best = boss;
  g.input.held = Button.Move; g.input.hover = 0; g.ps.flame = g.ps.flameMax;
  if (best >= 0) {
    g.input.aimX = Transform.x[best]; g.input.aimZ = Transform.z[best]; g.input.hover = g.world.ref(best);
    if (i % 40 === 0) g.input.pressed |= Button.Second | Button.W | Button.E;
  } else {
    if (i % 30 === 0) { g.nav.requestPath(3, x, z, to.x, to.z, 0.45); path = g.nav.path(3); k = 0; g.input.pressed |= Button.Move; }
    while (k < path.count - 1 && Math.hypot(path.points[k * 2] - x, path.points[k * 2 + 1] - z) < 0.6) k++;
    if (path.count) { g.input.aimX = path.points[k * 2]; g.input.aimZ = path.points[k * 2 + 1]; }
    if (stop < 3 ? g.level.lamps[stop].lit : stop === 3 && Math.hypot(to.x - x, to.z - z) < 1.8) stop++;
  }
  const t = performance.now();
  sim.step(STEP);
  cost.push(performance.now() - t);
  let near = 0;
  for (let j = 0; j < dead.count; j++) {
    const e = dead.ids[j];
    if (g.world.has(e, Corpse)) continue;
    if (Math.hypot(Transform.x[e] - x, Transform.z[e] - z) < 20) near++;
    if (!g.nav.free(Transform.x[e], Transform.z[e], Math.min(0.5, Motion.radius[e]) - 0.08)) walls++;
  }
  peak = Math.max(peak, near);
}
cost.sort((a, b) => a - b);
console.log(`seed ${seed}: ${g.level.state === 'naming' ? 'finished' : `STUCK in ${g.level.place}`} after ${Math.round(g.level.seconds)} s, ${g.level.kills} kills, level ${g.ps.level}, ${g.level.finished.length} names, at most ${peak} within 20 m, ${walls} body-steps in a wall, step ${cost[cost.length >> 1].toFixed(3)} ms, 99th ${cost[Math.floor(cost.length * 0.99)].toFixed(2)}`);
process.exit(g.level.state === 'naming' ? 0 : 1);
