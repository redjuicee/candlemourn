import { cornSystem } from './corn.ts';
import { bossSystems, spawnBoss } from './enemies/keepers.ts';
import { createEnemySystem, spawnEnemy, wakePack } from './enemies/index.ts';
import type { System } from './game.ts';
import { playerSystem, spawnPlayer } from './player/player.ts';
import { almanackSystem } from './systems/almanack.ts';
import { addZone, combatSystem, fireProjectile } from './systems/combat.ts';
import { findSystem } from './systems/finds.ts';
import { corpseSystem } from './systems/corpses.ts';
import { deedSystem } from './systems/deeds.ts';
import { kindnessSystem } from './systems/kindness.ts';
import { happeningSystem } from './systems/happenings.ts';
import { eliteSystem } from './systems/elites.ts';
import { createHomeSystem } from './systems/home.ts';
import { createLevelSystem } from './systems/level.ts';
import { dropLoot, lootSystem } from './systems/loot.ts';
import { movementSystem } from './systems/movement.ts';
import { noticeSystem } from './systems/notices.ts';
import { ropeSystem } from './systems/ropes.ts';
import { statusSystem } from './systems/status.ts';
import { tradeSystem } from './systems/trade.ts';
import { visitorSystem } from './systems/visitor.ts';

const hooks = { fireProjectile, addZone };
const mourner: System = { name: 'spawn player', init(g) { spawnPlayer(g); }, step() {} };

/** The simulation, in step order. See docs/ARCHITECTURE.md. */
export const systems: System[] = [
  mourner, playerSystem, createHomeSystem(), ropeSystem, kindnessSystem, findSystem, createEnemySystem(hooks), ...bossSystems(hooks), combatSystem, statusSystem, movementSystem, lootSystem, tradeSystem, noticeSystem, almanackSystem, eliteSystem, happeningSystem, cornSystem,
  createLevelSystem({ spawnEnemy, spawnBoss, dropLoot, wakePack }), corpseSystem, deedSystem, visitorSystem,
];

/** The same without a level to run: for the arena and the benchmark, which bring their own crowd. */
export const arenaSystems = (extra: System[]): System[] => [
  mourner, ...extra, playerSystem, kindnessSystem, findSystem, createEnemySystem(hooks), ...bossSystems(hooks), combatSystem, statusSystem, movementSystem, lootSystem, eliteSystem, cornSystem, corpseSystem,
];
