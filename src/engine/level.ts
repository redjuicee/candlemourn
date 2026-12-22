import type { DungeonData, Nav } from '../world/types.ts';
import { arenaDungeon } from './arena.ts';
import { gridNav } from './gridnav.ts';

/** Where levels come from. The generator in src/world plugs in here; the arena always works. */
export async function loadLevel(scene: string | null, seed: number): Promise<{ dungeon: DungeonData; nav: Nav }> {
  void scene; void seed;
  const dungeon = arenaDungeon();
  return { dungeon, nav: gridNav(dungeon) };
}
