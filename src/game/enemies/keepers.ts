import type { Game, System } from '../game.ts';
import { AreaId, ModelId } from '../ids.ts';
import { createAllbrightSystem, spawnAllbright } from './allbright.ts';
import { createHarveySystem, spawnHarvey } from './harvey.ts';
import { createHesterSystem, spawnHester } from './hester.ts';
import { createBossSystem, spawnOsmer } from './osmer.ts';
import { createPerrinSystem, spawnPerrin } from './perrin.ts';
import type { EnemyHooks } from './strikes.ts';

/** Who keeps the candle of each place, by AreaId. Their words are KEEPERS in game/text.ts. A place without one of its own borrows the abbey's. */
export interface Keeper { readonly model: number; spawn(g: Game, x: number, z: number): number }
const KEEPERS: Readonly<Record<number, Keeper>> = {
  [AreaId.Abbey]: { model: ModelId.Osmer, spawn: spawnOsmer },
  [AreaId.Weir]: { model: ModelId.Hester, spawn: spawnHester },
  [AreaId.Field]: { model: ModelId.Harvey, spawn: spawnHarvey },
  [AreaId.School]: { model: ModelId.Allbright, spawn: spawnAllbright },
  [AreaId.Snow]: { model: ModelId.Perrin, spawn: spawnPerrin },
};

export const boss = (g: Game): Keeper => KEEPERS[g.run.area] ?? KEEPERS[AreaId.Abbey]!;
/** Whoever is to be met tonight, in the place where she stands. */
export const spawnBoss = (g: Game, x: number, z: number): number => boss(g).spawn(g, x, z);
/** A system for each of them, in step order. Only the one that is there does anything. */
export const bossSystems = (hooks: EnemyHooks): System[] => [createBossSystem(hooks), createHesterSystem(hooks), createHarveySystem(hooks), createAllbrightSystem(hooks), createPerrinSystem(hooks)];
