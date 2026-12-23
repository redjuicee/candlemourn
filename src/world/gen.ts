import { AreaId } from '../game/ids.ts';
import { Generator } from './plan.ts';
import type { DungeonData } from './types.ts';
import { Field } from './field.ts';
import { School } from './school.ts';
import { Snow } from './snow.ts';
import { Weir } from './weir.ts';
import { JobGround } from './jobs.ts';
import { Road } from './longway.ts';
import { Notice } from './notice.ts';
import { JobId } from '../game/data/jobs.ts';

/** Builds the level for a seed. Pure: the same seed gives the same bytes. The area is one of AreaId; an area nobody has built is the abbey. `job`: a JobId, for the ground of a small job instead. */
export function generate(seed: number, area = 0, job = 0): DungeonData { return (job === JobId.Notice ? new Notice(seed) : job === JobId.Home ? new Road(seed, area) : job > 0 ? new JobGround(seed, job) : area === AreaId.Weir ? new Weir(seed) : area === AreaId.Field ? new Field(seed) : area === AreaId.School ? new School(seed) : area === AreaId.Snow ? new Snow(seed) : new Generator(seed)).build(); }

/** Every buffer in a level, for handing it from the worker without copying. */
export function buffersOf(d: DungeonData): ArrayBufferLike[] {
  const p = d.pieces, out: ArrayBufferLike[] = [];
  for (const a of [d.tile, d.blocked, d.opaque, d.roomOf, d.pillars, d.solids, d.ground, d.water, d.veil, d.corn, d.ice, p.piece, p.x, p.y, p.z, p.rot, p.scale, p.lit, d.notice?.candles]) if (a) out.push(a.buffer);
  for (const g of d.gates) out.push(g.cells.buffer);
  return out;
}
