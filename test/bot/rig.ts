/** Builds a simulation to play in: the real game where its parts exist, the stand-in where they do not yet. */
import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { DungeonData, Nav } from '../../src/world/types.ts';
import { clipLength } from '../../src/game/anim.ts';
import type { Game, System } from '../../src/game/game.ts';
import { Simulation } from '../../src/game/run.ts';
import { newGame } from '../../src/game/state.ts';
import { gridNav } from './field.ts';
import { standinDungeon, standinSystems } from './standin.ts';

/** Step order, from docs/ARCHITECTURE.md, with the name each owner exports. */
const ORDER = [['player', 'playerSystem'], ['enemies', 'enemySystem'], ['boss', 'bossSystem'], ['combat', 'combatSystem'], ['status', 'statusSystem'], ['movement', 'movementSystem'], ['loot', 'lootSystem'], ['level', 'levelSystem'], ['corpses', 'corpseSystem']] as const;
const SRC = fileURLToPath(new URL('../../src/', import.meta.url));

export interface Rig { /** Parts that are the real game's, and parts that are pretend. */ real: string[]; standin: string[]; dungeon(seed: number): DungeonData; make(seed: number, level?: DungeonData): Simulation }

async function modules(...dirs: string[]) {
  const out: Record<string, unknown>[] = [];
  for (const dir of dirs) {
    if (!existsSync(SRC + dir)) continue;
    const files = dir.endsWith('.ts') ? [''] : readdirSync(SRC + dir, { recursive: true }).map((f) => '/' + String(f)).filter((f) => f.endsWith('.ts') && !/worker|client/.test(f));
    for (const f of files) out.push(await import(new URL('../../src/' + dir + f, import.meta.url).href));
  }
  return out;
}

export async function loadRig(pretend = false): Promise<Rig> {
  const real: string[] = [], standin: string[] = [];
  const mods = pretend ? [] : await modules('game/player', 'game/systems', 'game/enemies', 'game/data');
  const found: Record<string, System> = {};
  for (const [name, exp] of ORDER) { const m = mods.find((q) => exp in q); if (m) { found[name] = m[exp] as System; real.push(name); } else standin.push(name); }
  const world = pretend ? [] : await modules('world/gen.ts', 'world/navcore.ts');
  const generate = world.map((m) => m['generate'] ?? m['generateDungeon']).find((f) => typeof f === 'function') as ((seed: number) => DungeonData) | undefined;
  (generate ? real : standin).push('dungeon');
  const syncNav = world.map((m) => m['createNav'] ?? m['syncNav']).find((f) => typeof f === 'function') as ((d: DungeonData) => Nav) | undefined;
  (syncNav ? real : standin).push('paths');
  const clips = mods.map((m) => m['CLIP_LENGTHS']).find(Boolean) as ArrayLike<ArrayLike<number>> | undefined;
  if (clips) for (let m = 0; m < clips.length; m++) for (let c = 0; c < clips[m]!.length; c++) if (clips[m]![c]! > 0) clipLength[m]![c] = clips[m]![c]!;
  const dungeon = (seed: number) => (generate ?? standinDungeon)(seed);
  let last: Game | null = null;
  return {
    real, standin, dungeon,
    make(seed, level) {
      // Component arrays are shared by every game in the process, so the last one has to be cleared away first.
      last?.world.reset();
      const d = level ?? dungeon(seed), g = newGame(d, (syncNav ?? gridNav)(d), seed), pretendParts = standinSystems() as Record<string, System>;
      last = g;
      const sim = new Simulation(g, ORDER.map(([name]) => found[name] ?? pretendParts[name]!));
      sim.init();
      return sim;
    },
  };
}
