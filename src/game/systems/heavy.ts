import type { Query } from '../../core/ecs.ts';
import { Brain, Corpse, Elite, Fighter, Health, Model, Transform } from '../components.ts';
import { Kind, KINDNESS_MOST, TRAIT_IDS } from '../data/nights.ts';
import { JobId } from '../data/jobs.ts';
import { WAKE } from '../data/jobs3.ts';
import { wake as candle } from '../jobs/tally.ts';
import { spawnEnemy, wake } from '../enemies/index.ts';
import type { System } from '../game.ts';
import { ModelId, modelsFor, type Place } from '../ids.ts';
import type { DungeonData } from '../../world/types.ts';
import { crown, suits } from './elites.ts';
import { give, offer } from './kindness.ts';

/** Who fights in an area, the common ones first: two on foot, the dog, the one who throws, the big one. A place whose own dead are not there yet has the abbey's. */
export const deadAt = (area: number): readonly number[] => {
  const here = modelsFor(area);
  if (here.includes(ModelId.Drowned)) return [ModelId.Drowned, ModelId.Drowned, ModelId.Wickhound, ModelId.Eelwife, ModelId.Lockman];
  if (here.includes(ModelId.Gleaner)) return [ModelId.Gleaner, ModelId.Gleaner, ModelId.Wickhound, ModelId.Crowman, ModelId.Mower];
  if (here.includes(ModelId.Neighbour)) return [ModelId.Neighbour, ModelId.Neighbour, ModelId.Goose, ModelId.Lamplighter, ModelId.Coalman];
  if (here.includes(ModelId.Slate)) return [ModelId.Slate, ModelId.Slate, ModelId.Wickhound, ModelId.FerryDog, ModelId.Monitor];
  return [ModelId.TallowedA, ModelId.TallowedB, ModelId.Wickhound, ModelId.Chandler, ModelId.Tollman];
};
/** For the speed test in a real place: moves the start into the middle of the hall that costs most there, the flooded one and the one full of corn. */
export function fightIn(d: DungeonData, at: string | null) {
  const want: Place = (at as Place | null) ?? (d.corn ? 'corn' : d.water ? 'eels' : 'belfry');
  let best = d.rooms[0]!;
  for (const r of d.rooms) if (r.place === want && (best.place !== want || r.w * r.d > best.w * best.d)) best = r;
  d.start = { ...d.start, x: best.x + best.w / 2, z: best.z + best.d / 2, place: best.place };
}

/** The heaviest fight of the contract, on demand: keeps `size` of the dead alive, awake and around the Mourner. */
export function heavyFight(size: number, level = 5, from = 9.5): System {
  let all: Query, n = 0, who = deadAt(0);
  const spot = new Float32Array(2);
  let everybody = false;
  // At the Wake all four places' dead stand there together.
  const kind = (i: number) => everybody ? WAKE.guests[(i * 5) % WAKE.guests.length]!.model : who[i % 20 === 7 ? 4 : i % 8 === 3 ? 3 : i % 6 === 1 ? 2 : i % 2 ? 0 : 1]!;
  return {
    name: 'heavy fight',
    init(g) { all = g.world.query(Fighter, Health); n = 0; g.ps.level = level; who = deadAt(g.run.area); everybody = g.run.job === JobId.Wake; },
    step(g) {
      let alive = 0;
      // In a small job the dishes are taken as they come, and what would end it does not: the crowd and the job's own things are what is measured.
      const j = g.level.job;
      if (j) { if (j.stage === 0 && g.run.offers.length > 0 && g.tick % 20 === 0) g.commands.takeKindness(0); if (everybody) candle.wax = 0; if (j.stage > 1) { j.stage = 1; g.level.state = 'playing'; } }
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
