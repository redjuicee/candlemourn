import { ModelId } from '../game/ids.ts';
import type { DungeonData } from './types.ts';

/**
 * Who sits in the Ferry School where the abbey's plan speaks of its own dead (docs/PLACES-4.md). The small ones are Slates, the big one is
 * the Monitor. The first who would have thrown wax in each hall is the ferryman's dog, because there is only the one of him; every other
 * is an Inkwell, a Slate from the back row with a bottle in its other hand (`clip: 'ink'`, enemies/school.ts). Of eight small ones in a
 * crowd one is a wickhound and one an Inkwell: with nobody but Slates about there would be nothing to make her look away from them.
 * And no lamp is lit without somebody who has a bell. Changes who stands there and what they do, never where or how many.
 */
export function seat(d: DungeonData): DungeonData {
  const { spawns, rooms } = d, dogs = new Set<string>();
  for (const p of d.packs ?? []) {
    let small = 0, big = false;
    for (let i = p.first; i < p.first + p.count; i++) if (spawns[i]!.model === ModelId.Tollman) big = true;
    for (let i = p.first; i < p.first + p.count; i++) {
      const s = spawns[i]!, place = rooms[p.room]!.place;
      if (s.model === ModelId.Wickhound) continue;
      // Whatever the hands of the others remember, these stand still when one looks, and nobody has ever seen them do anything else.
      delete s.clip; delete s.pace;
      if (s.pose === 'wander') s.pose = 'idle';
      if (s.model === ModelId.Tollman) s.model = ModelId.Monitor;
      else if (s.model !== ModelId.Chandler) {
        const k = p.fixed || p.count < 5 ? 0 : small++ % EACH;
        s.model = k === HOUND ? ModelId.Wickhound : ModelId.Slate;
        if (k === INK) s.clip = 'ink';
      } else if (p.wave < 0 && p.minLamps === 0 && !p.fixed && !dogs.has(place)) { dogs.add(place); s.model = ModelId.FerryDog; }
      else if (p.wave >= 0 && !big) { big = true; s.model = ModelId.Monitor; }
      else { s.model = ModelId.Slate; s.clip = 'ink'; }
    }
  }
  return d;
}
/** Of so many small ones the third brings ink and the sixth is a dog. */
const EACH = 8, INK = 2, HOUND = 5;
