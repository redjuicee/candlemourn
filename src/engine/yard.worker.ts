import { makeYard, type YardState } from '../world/yard.ts';
import { drawLeaves } from '../world/yardleaves.ts';

self.onmessage = (e: MessageEvent<YardState>) => {
  const yard = makeYard(e.data), leaves = drawLeaves(), of = (m: typeof yard.solid) => [m.position.buffer, m.normal.buffer, m.uv.buffer, m.tint.buffer, m.light.buffer, m.index.buffer];
  (self as unknown as Worker).postMessage({ yard, leaves }, [...of(yard.solid), ...of(yard.leaves), yard.sheet.buffer, leaves.buffer] as Transferable[]);
};
