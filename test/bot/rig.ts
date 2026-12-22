/** Builds a simulation to play in: the real game, or with `pretend` a small stand-in that only tests the test player. */
import { readFileSync } from 'node:fs';
import { clipLength } from '../../src/game/anim.ts';
import type { Game } from '../../src/game/game.ts';
import { CLIPS, MODEL_FILES } from '../../src/game/ids.ts';
import { Simulation } from '../../src/game/run.ts';
import { newGame } from '../../src/game/state.ts';
import { systems } from '../../src/game/systems.ts';
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import type { DungeonData } from '../../src/world/types.ts';
import { gridNav } from './field.ts';
import { standinDungeon, standinSystems } from './standin.ts';

const PARTS = ['player', 'enemies', 'boss', 'combat', 'status', 'movement', 'loot', 'level', 'corpses', 'dungeon', 'paths'];

export interface Rig { /** Parts that are the real game's, and parts that are pretend. */ real: string[]; standin: string[]; dungeon(seed: number): DungeonData; make(seed: number, level?: DungeonData): Simulation }

/** Clip lengths as the browser reads them from the models, because the way the dead walk depends on them. */
function readClips() {
  interface Gltf { animations?: { name: string; samplers: { input: number }[] }[]; accessors: { max?: number[] }[] }
  MODEL_FILES.forEach((file, m) => {
    const b = readFileSync(new URL(`../../public/assets/char/${file}.glb`, import.meta.url)), json = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))) as Gltf;
    const len = (name: string) => { const a = json.animations?.find((q) => q.name === name); return a ? Math.max(...a.samplers.map((q) => json.accessors[q.input]!.max?.[0] ?? 0)) : 0; };
    CLIPS.forEach((name, c) => { clipLength[m]![c] = len(name) || len('idle') || 1; });
  });
}

export async function loadRig(pretend = false): Promise<Rig> {
  if (!pretend) readClips();
  let last: Game | null = null;
  return {
    real: pretend ? [] : PARTS, standin: pretend ? PARTS : [], dungeon: pretend ? standinDungeon : generate,
    make(seed, level) {
      // Component arrays are shared by every game in the process, so the last one has to be cleared away first.
      last?.world.reset();
      const d = level ?? (pretend ? standinDungeon : generate)(seed), g = newGame(d, (pretend ? gridNav : createLocalNav)(d), seed);
      last = g;
      const sim = new Simulation(g, pretend ? Object.values(standinSystems()) : systems);
      sim.init();
      return sim;
    },
  };
}
