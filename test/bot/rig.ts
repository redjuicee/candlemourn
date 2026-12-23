/** Builds a simulation to play in: the real game, or the pretend one that tests the test player itself. */
import type { DungeonData, Nav } from '../../src/world/types.ts';
import type { Game, System } from '../../src/game/game.ts';
import { Simulation } from '../../src/game/run.ts';
import { newSave, type Save } from '../../src/game/save.ts';
import { newGame } from '../../src/game/state.ts';
import { systems } from '../../src/game/systems.ts';
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import { gridNav } from './field.ts';
import { AreaId } from '../../src/game/ids.ts';
import { lane } from '../lane.ts';
import { standinDungeon, standinSystems } from './standin.ts';

export interface Rig { pretend: boolean; dungeon(seed: number): DungeonData; nav(d: DungeonData): Nav; make(seed: number, level?: DungeonData, cls?: number, night?: number, heavy?: number): Simulation }

/**
 * Tries other numbers without touching anybody's files: `skills.PLAYER.hp=140`, `enemies.ENEMIES.1.hp=30`. The first word is a file
 * in src/game/data. Numbers that other tables copy when they load (SHOTS, PATCHES, the contact and total times) can't be tried this way.
 */
export async function trySettings(settings: readonly string[]) {
  for (const s of settings) {
    const [path, value] = s.split('=') as [string, string], keys = path.split('.'), file = keys.shift()!, last = keys.pop()!;
    let at = (await import(`../../src/game/data/${file}.ts`)) as Record<string, unknown>;
    for (const k of keys) at = at[k] as Record<string, unknown>;
    if (typeof at?.[last] !== 'number' || !Number.isFinite(+value)) throw new Error(`no number at ${path}`);
    at[last] = +value;
  }
}

const withDog = (s: Save, dog: number): Save => (dog < 0 ? s : { ...s, candles: s.candles.map(() => 1), register: { counts: { 'dog.learned': dog, 'dog.met': 1 }, deeds: [] } });
/** `area`: AreaId of the place that is played. `dog`: Farthing goes along and has learned so many things, -1 for without him. */
export function loadRig(pretend = false, area = 0, dog = -1): Rig {
  const dungeon = pretend ? standinDungeon : (seed: number) => (area === AreaId.Snow ? lane(seed) : generate(seed, area)), nav = pretend ? gridNav : createLocalNav;
  let last: Game | null = null;
  return {
    pretend, dungeon, nav,
    make(seed, level, cls = 0, night = 1, heavy = 0) {
      // Component arrays are shared by every game in the process, so the last one has to be cleared away first.
      last?.world.reset();
      const d = level ?? dungeon(seed), g = newGame(d, nav(d), seed, cls > 0 || night > 1 || dog >= 0 ? withDog({ ...newSave(cls), night, nightsDone: night - 1 }, dog) : null), list: System[] = pretend ? Object.values(standinSystems()) : systems;
      last = g;
      g.run.area = area; g.run.heavy = heavy;
      const sim = new Simulation(g, list);
      sim.init();
      return sim;
    },
  };
}
