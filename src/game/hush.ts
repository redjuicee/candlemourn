/** A place where no sound carries (the Ringer's other way with the leathers, player/kits/ringer_ways.ts): nobody of the dead who stands in it throws, rings or sends anything up. */
import { Brain, Transform } from './components.ts';
import { ModelId } from './ids.ts';

export const hush = { x: 0, z: 0, r: 0, until: 0 };
export const inHush = (x: number, z: number, now: number) => now < hush.until && (x - hush.x) ** 2 + (z - hush.z) ** 2 < hush.r * hush.r;
/** Asked for each of the awake dead before it thinks: whatever it could do from afar waits. The places of the clocks are those of its own file. */
export function quieten(e: number, now: number) {
  if (now >= hush.until || !inHush(Transform.x[e]!, Transform.z[e]!, now)) return;
  const k = Brain.kind[e]!, till = now + 0.3;
  if (k === ModelId.Chandler || k === ModelId.Eelwife || k === ModelId.Monitor || k === ModelId.Lamplighter || (k === ModelId.Slate)) Brain.cd0[e] = Math.max(Brain.cd0[e]!, till);
  else if (k === ModelId.Gleaner || k === ModelId.Crowman) Brain.cd1[e] = Math.max(Brain.cd1[e]!, till);
}
