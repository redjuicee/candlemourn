import type { DungeonData, Nav } from '../world/types.ts';
import { createWorldClient, type WorldClient } from '../world/client.ts';
import { arenaDungeon } from './arena.ts';
import { gridNav } from './gridnav.ts';

let client: Promise<WorldClient> | null = null;

/** Tonight's place for a seed, made in the worker; or, with ?scene=arena, one built-in room that needs no worker. */
export async function loadLevel(scene: string | null, seed: number, area = 0, job = 0): Promise<{ dungeon: DungeonData; nav: Nav }> {
  if (scene === 'arena') { const dungeon = arenaDungeon(); return { dungeon, nav: gridNav(dungeon) }; }
  const world = await (client ??= createWorldClient());
  const dungeon = await world.generate(seed, area, job);
  return { dungeon, nav: world.nav(dungeon) };
}
