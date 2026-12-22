import type { Query } from '../../core/ecs.ts';
import { Brain, Corpse, Elite, Fighter, Health, Model, Transform } from '../components.ts';
import { Kind, KINDNESS_MOST, TRAIT_IDS } from '../data/nights.ts';
import { spawnEnemy, wake } from '../enemies/index.ts';
import type { System } from '../game.ts';
import { ModelId } from '../ids.ts';
import { crown, suits } from './elites.ts';
import { give, offer } from './kindness.ts';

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

/** Everything of docs/NIGHTS.md that shows, on top of that fight: every kindness that does something by itself, dishes set out, and up to `crowned` of the well-remembered, each with two traits. `few`: as much of it as somebody has after three lamps, and three of them. */
export function oddNight(few = false, crowned = few ? 3 : 6): System {
  let all: Query, next = 1;
  /** By body and trait. */
  const fits = new Uint8Array(8 * TRAIT_IDS.length).map((_, i) => (suits(Math.floor(i / TRAIT_IDS.length), i % TRAIT_IDS.length) ? 1 : 0)), fit = (model: number, trait: number) => fits[model * TRAIT_IDS.length + trait] === 1;
  const kinds = few ? [Kind.dog, Kind.smallLights, Kind.cobbles, Kind.window, Kind.thread] : [Kind.chestnuts, Kind.thread, Kind.cobbles, Kind.milk, Kind.elbows, Kind.saidTwice, Kind.chair, Kind.smallLights, Kind.window, Kind.dog, Kind.nettles, Kind.firstFree, Kind.soup, Kind.kindWord];
  return {
    name: 'odd night',
    init(g) { all = g.world.query(Fighter, Brain); next = 1; },
    step(g) {
      if (g.tick === 5) { for (const k of kinds) for (let i = 0; i < (few ? 1 : KINDNESS_MOST[k]!); i++) give(g, k); offer(g, g.dungeon.start.x, g.dungeon.start.z, 0, 3, 1); } // alloc-ok: once
      if (g.tick % 30 !== 6) return;
      let n = 0;
      for (let i = 0; i < all.count; i++) if (g.world.has(all.ids[i]!, Elite) && !g.world.has(all.ids[i]!, Corpse)) n++;
      for (let i = 0; i < all.count && n < crowned; i++) {
        const e = all.ids[i]!;
        if (g.world.has(e, Elite) || g.world.has(e, Corpse) || Fighter.side[e] !== 1 || !fit(Model.id[e]!, next)) continue;
        const second = 1 + ((next + 4) % (TRAIT_IDS.length - 1));
        crown(g, e, next, fit(Model.id[e]!, second) ? second : 0); next = 1 + (next % (TRAIT_IDS.length - 1)); n++;
      }
    },
  };
}
