/** Checks a level without playing it: can every goal be walked to in the order the gates open, and is anything standing in a wall? */
import type { DungeonData } from '../../src/world/types.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import { ENEMIES } from '../../src/game/data/enemies.ts';
import { MODEL_FILES } from '../../src/game/ids.ts';
import { Field, openFloor } from './field.ts';

export interface LevelReport { seed: number; faults: string[]; metres: { toLamps: number[]; toBoss: number }; spawns: Record<string, number>; packs: number; firstSpawn: number }

export function auditLevel(d: DungeonData): LevelReport {
  const nav = createLocalNav(d), faults: string[] = [], shut = openFloor(d, () => false), open = openFloor(d, () => true);
  const before = new Field(d.w, d.h).build(shut, d.start.x, d.start.z), after = new Field(d.w, d.h).build(open, d.start.x, d.start.z);
  const need = (f: Field, what: string, x: number, z: number) => { const v = f.near(x, z); if (v < 0) faults.push(`${what} at ${x.toFixed(1)}, ${z.toFixed(1)} can't be reached`); return v; };
  if (after.at(d.start.x, d.start.z) < 0) faults.push('the start is inside something solid');
  const toLamps = d.lamps.map((l, i) => {
    // Lamps may be lit in any order, so each must be reachable with nothing lit.
    return need(before, `lamp ${i + 1} (${l.place}) with no lamp lit`, l.x, l.z);
  });
  const toBoss = need(after, 'Osmer', d.boss.x, d.boss.z);
  need(after, 'the free Chrism', d.chrism.x, d.chrism.z);
  d.arenaLamps.forEach((l, i) => need(after, `arena lamp ${i + 1}`, l.x, l.z));
  d.chests.forEach((c, i) => need(after, `chest ${i + 1} (${c.place})`, c.x, c.z));
  if (d.gates.length && before.near(d.boss.x, d.boss.z) >= 0) faults.push('Osmer can be reached with every gate shut');
  if (d.lamps.length !== 3) faults.push(`${d.lamps.length} lamps, not 3`);
  if (d.arenaLamps.length !== 4) faults.push(`${d.arenaLamps.length} arena lamps, not 4`);
  const spawns: Record<string, number> = {}, packs = new Set<number>();
  let firstSpawn = Infinity;
  for (const s of d.spawns) {
    const c = after.cell(s.x, s.z), walk = after.near(s.x, s.z), place = d.rooms.find((r) => r.id === s.room)?.place ?? 'nowhere', key = `${place}/${MODEL_FILES[s.model]}`;
    spawns[key] = (spawns[key] ?? 0) + 1; packs.add(s.pack);
    // The grid only knows whole cells; the game's own map knows the exact footprint of every prop.
    if (c < 0 || (d.solids ? !nav.free(s.x, s.z, ENEMIES[s.model]!.radius - 0.05) : d.blocked[c])) faults.push(`a ${MODEL_FILES[s.model]} stands in something solid at ${s.x.toFixed(1)}, ${s.z.toFixed(1)} (${place})`);
    else if (walk < 0) faults.push(`a ${MODEL_FILES[s.model]} is walled in at ${s.x.toFixed(1)}, ${s.z.toFixed(1)} (${place})`);
    else firstSpawn = Math.min(firstSpawn, walk);
  }
  return { seed: d.seed, faults, metres: { toLamps, toBoss }, spawns, packs: packs.size, firstSpawn };
}
