import { cornSystem } from './corn.ts';
import { callerSystem } from './systems/caller.ts';
import { bossSystems, spawnBoss } from './enemies/keepers.ts';
import { createEnemySystem, spawnEnemy, wakePack } from './enemies/index.ts';
import type { System } from './game.ts';
import { playerSystem, spawnPlayer } from './player/player.ts';
import { askedSystem } from './systems/asked.ts';
import { almanackSystem } from './systems/almanack.ts';
import { addZone, combatSystem, fireProjectile } from './systems/combat.ts';
import { companySystem } from './systems/company.ts';
import { farthingSystem } from './systems/farthing.ts';
import { findSystem } from './systems/finds.ts';
import { corpseSystem } from './systems/corpses.ts';
import { deedSystem } from './systems/deeds.ts';
import { jobSystem } from './systems/jobs.ts';
import { kindnessSystem } from './systems/kindness.ts';
import { happeningSystem } from './systems/happenings.ts';
import { eliteSystem } from './systems/elites.ts';
import { createHomeSystem } from './systems/home.ts';
import { createLevelSystem } from './systems/level.ts';
import { dropLoot, lootSystem } from './systems/loot.ts';
import { movementSystem } from './systems/movement.ts';
import { noticeSystem } from './systems/notices.ts';
import { knockSystem } from './systems/knock.ts';
import { extraSystem } from './systems/extras.ts';
import { ropeSystem } from './systems/ropes.ts';
import { snowSystem } from './systems/snow.ts';
import { statusSystem } from './systems/status.ts';
import { tradeSystem } from './systems/trade.ts';
import { visitorSystem } from './systems/visitor.ts';

const hooks = { fireProjectile, addZone };
const mourner: System = { name: 'spawn player', init(g) { spawnPlayer(g); }, step() {} };

/** The simulation, in step order. See docs/ARCHITECTURE.md. */
export const systems: System[] = [
  mourner, playerSystem, createHomeSystem(), ropeSystem, knockSystem, extraSystem, kindnessSystem, findSystem, createEnemySystem(hooks), ...bossSystems(hooks), farthingSystem, companySystem, combatSystem, statusSystem, movementSystem, snowSystem, lootSystem, tradeSystem, noticeSystem, almanackSystem, eliteSystem, askedSystem, happeningSystem, cornSystem,
  createLevelSystem({ spawnEnemy, spawnBoss, dropLoot, wakePack }), callerSystem, corpseSystem, deedSystem, visitorSystem,
];

/** A small job: no halls, no house, no keeper of a candle (systems/jobs.ts). What the dead leave is the job's to pay. */
export const jobSystems: System[] = [
  mourner, playerSystem, kindnessSystem, jobSystem, findSystem, createEnemySystem(hooks), ...bossSystems(hooks), farthingSystem, companySystem, combatSystem, statusSystem, movementSystem, lootSystem, eliteSystem, corpseSystem,
];

/** A small job with the crowd of the speed test in it. */
export const jobFight = (extra: System[]): System[] => [jobSystems[0]!, ...extra, ...jobSystems.slice(1)];

/** The same without a level to run: for the arena and the benchmark, which bring their own crowd. */
export const arenaSystems = (extra: System[]): System[] => [
  mourner, ...extra, playerSystem, kindnessSystem, findSystem, createEnemySystem(hooks), ...bossSystems(hooks), companySystem, combatSystem, statusSystem, movementSystem, snowSystem, lootSystem, eliteSystem, cornSystem, corpseSystem,
];
