import type { DungeonData, Nav } from '../world/types.ts';
import type { Room } from '../game/mending.ts';
import { furnish } from '../world/furnish.ts';
import { createWorldClient, type WorldClient } from '../world/client.ts';
import { arenaDungeon } from './arena.ts';
import { gridNav } from './gridnav.ts';
import { beginYard } from './yard.ts';

let client: Promise<WorldClient> | null = null;

/** Tonight's place for a seed, made in the worker, with the Late House as `room` says it stands; or, with ?scene=arena, one built-in room that needs no worker. */
export async function loadLevel(scene: string | null, seed: number, area = 0, job = 0, room: Room | null = null): Promise<{ dungeon: DungeonData; nav: Nav }> {
  if (scene === 'arena') { const dungeon = arenaDungeon(); return { dungeon, nav: gridNav(dungeon) }; }
  const world = await (client ??= createWorldClient());
  const laid = await world.generate(seed, area, job), dungeon = room ? furnish(laid, room) : laid;
  if (room) beginYard(dungeon, area);
  return { dungeon, nav: world.nav(dungeon) };
}
