/** The Mourner in the empty room with everything she could own, and nobody to fight. */
import { Transform } from '../../src/game/components.ts';
import type { AffixId } from '../../src/game/text.ts';
import { STEP, type Game, type Item } from '../../src/game/game.ts';
import { Rarity, SLOT_COUNT } from '../../src/game/ids.ts';
import { rollItem, slotOf } from '../../src/game/keepsakes.ts';
import { Simulation } from '../../src/game/run.ts';
import type { Save } from '../../src/game/save.ts';
import { newGame } from '../../src/game/state.ts';
import { combatSystem } from '../../src/game/systems/combat.ts';
import { lootSystem } from '../../src/game/systems/loot.ts';
import { statusSystem } from '../../src/game/systems/status.ts';
import { tradeSystem } from '../../src/game/systems/trade.ts';
import { playerSystem, spawnPlayer } from '../../src/game/player/player.ts';
import { CHERISHED, ITEMS } from '../../src/game/text.ts';
import { mover } from '../combat/arena.ts';
import { flatDungeon, flatNav } from '../harness.ts';

let last: Game | null = null;
export function home(seed = 7, save: Save | null = null, lampsLit = 0) {
  last?.world.reset();
  const d = flatDungeon(); d.seed = seed;
  const g = newGame(d, flatNav(d), seed, save), s = new Simulation(g, [playerSystem, combatSystem, statusSystem, mover, lootSystem, tradeSystem]);
  last = g; g.level.lampsLit = lampsLit;
  s.init(); spawnPlayer(g); s.step(STEP);
  return { g, s, p: g.player, step: (n = 1) => { for (let i = 0; i < n; i++) s.step(STEP); }, go: (x: number, z: number) => { Transform.x[g.player] = x; Transform.z[g.player] = z; } };
}
/** One item of a slot and rarity, from the game's own dice. */
export function thing(g: Game, slot: number, rarity: number = Rarity.Kept, level = 3): Item {
  const all = rarity === Rarity.Cherished ? CHERISHED : ITEMS, of = all.filter((b) => slotOf(b) === slot && (b.for ?? 'mourner') === 'mourner');
  return rollItem(g.rng, of[g.rng.int(0, of.length)]!, rarity, level);
}
export const fillWorn = (g: Game) => { for (let s = 0; s < SLOT_COUNT; s++) g.ps.equipped[s] = thing(g, s); };
/** Every item the game knows of, wherever it is, and what each is made of. */
export const everything = (g: Game): Item[] => [...g.ps.equipped.filter((i) => i !== null), ...g.ps.bag, ...g.ps.stash, ...g.home.shelf.flat(), ...g.home.soldBack, ...(g.home.bundle?.items ?? []), ...g.ps.floorItems.filter((i) => i !== null)];
export const statsOf = (it: Item) => it.affixes.map((a) => a.stat as AffixId);
