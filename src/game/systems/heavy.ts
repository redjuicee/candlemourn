import type { Query } from '../../core/ecs.ts';
import { Corpse, Fighter, Health, Transform } from '../components.ts';
import { spawnEnemy, wake } from '../enemies/index.ts';
import type { System } from '../game.ts';
import { ModelId } from '../ids.ts';

/** The heaviest fight of the contract, on demand: keeps `size` of the dead alive, awake and around the Mourner. */
export function heavyFight(size: number, level = 5, from = 9.5): System {
  let all: Query, n = 0;
  const spot = new Float32Array(2);
  const kind = (i: number) => (i % 20 === 7 ? ModelId.Tollman : i % 8 === 3 ? ModelId.Chandler : i % 6 === 1 ? ModelId.Wickhound : i % 2 ? ModelId.TallowedA : ModelId.TallowedB);
  return {
    name: 'heavy fight',
    init(g) { all = g.world.query(Fighter, Health); n = 0; g.ps.level = level; },
    step(g) {
      let alive = 0;
      for (let i = 0; i < all.count; i++) { const e = all.ids[i]!; if (e !== g.player && !g.world.has(e, Corpse)) alive++; }
      const s = g.dungeon.start;
      // A few at a time, except at the very start, so that a big blow does not cause a spawning spike.
      for (let k = 0; k < (g.tick < 3 ? size : 3) && alive < size; k++, alive++) {
        const a = n * 2.399, r = g.tick < 3 ? 2.5 + Math.sqrt(n) * 1.05 : from, x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r;
        if (!g.nav.nearestFree(x, z, 0.8, spot)) { spot[0] = x; spot[1] = z; }
        const e = spawnEnemy(g, kind(n), spot[0]!, spot[1]!, Math.atan2(Transform.x[g.player]! - x, Transform.z[g.player]! - z), -1, 'idle', level);
        n++;
        if (e >= 0) wake(g, e, 0);
      }
    },
  };
}
