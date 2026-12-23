/** The Round for tests, until world/snow.ts makes the real one: the abbey's rooms with its dead dressed for the weather, one door in each hall, and a pond in the well. */
import { AreaId, roleOf } from '../src/game/ids.ts';
import { generate } from '../src/world/gen.ts';
import { outdoors } from '../src/world/snowcast.ts';
import { createLocalNav } from '../src/world/localnav.ts';
import type { DungeonData, PointSpec } from '../src/world/types.ts';

export function lane(seed: number): DungeonData {
  const real = generate(seed, AreaId.Snow);
  if (real.area === AreaId.Snow && real.doors5) return real;
  const d = outdoors(generate(seed)), nav = createLocalNav(d); d.area = AreaId.Snow;
  d.doors5 = d.lamps.map((l): PointSpec => {
    // Four to nine metres from the lamp, with the longest way before it.
    let best: PointSpec = { ...l, rot: 0 }, most = 0;
    for (let k = 0; k < 64; k++) for (const far of [4, 6, 8]) {
      const x = l.x + Math.sin(k / 10) * far, z = l.z + Math.cos(k / 10) * far, rot = (k % 8) * Math.PI / 4;
      if (d.rooms[(d.roomOf[Math.floor(z) * d.w + Math.floor(x)] ?? 1) - 1]?.place !== l.place || !nav.free(x, z, 0.5)) continue;
      let long = 0; while (long < 9 && nav.lineClear(x, z, x + Math.sin(rot) * (long + 1), z + Math.cos(rot) * (long + 1), 0.3)) long++;
      if (long > most) { most = long; best = { x, z, rot, place: l.place }; }
    }
    return best;
  });
  d.ice = new Uint8Array(d.w * d.h);
  const hub = d.rooms.find((r) => roleOf(r.place) === 'hub')!, cx = hub.x + hub.w / 2, cz = hub.z + hub.d / 2;
  for (let z = hub.z; z < hub.z + hub.d; z++) for (let x = hub.x; x < hub.x + hub.w; x++) if ((x + 0.5 - cx) ** 2 + (z + 0.5 - cz) ** 2 < 16) d.ice[z * d.w + x] = 1;
  return d;
}
