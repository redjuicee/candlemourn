import { ModelId } from '../game/ids.ts';
import type { DungeonData } from './types.ts';

/**
 * Who sits in the Ferry School where the abbey's plan speaks of its own dead (docs/PLACES-4.md). The small ones are Slates, the big one is
 * the Monitor, the dogs went everywhere. The first who would have thrown wax in each hall is the ferryman's dog, because there is only the
 * one of him; every other is an Inkwell, a Slate from the back row with a bottle in its other hand (`clip: 'ink'`, enemies/school.ts).
 * Changes who stands there and what they do, never where or how many.
 */
export function seat(d: DungeonData): DungeonData {
  const { spawns, rooms } = d, dogs = new Set<string>();
  for (const p of d.packs ?? []) for (let i = p.first; i < p.first + p.count; i++) {
    const s = spawns[i]!, place = rooms[p.room]!.place;
    if (s.model === ModelId.Wickhound) continue;
    // Whatever the hands of the others remember, these stand still when one looks, and nobody has ever seen them do anything else.
    delete s.clip; delete s.pace;
    if (s.pose === 'wander') s.pose = 'idle';
    if (s.model === ModelId.Tollman) s.model = ModelId.Monitor;
    else if (s.model !== ModelId.Chandler) s.model = ModelId.Slate;
    else if (p.wave < 0 && p.minLamps === 0 && !p.fixed && !dogs.has(place)) { dogs.add(place); s.model = ModelId.FerryDog; }
    else { s.model = ModelId.Slate; s.clip = 'ink'; }
  }
  return d;
}
