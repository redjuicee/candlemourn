import { float, smoothstep, max } from 'three/tsl';
import { ClassId } from '../game/ids.ts';

type N = any;
/** Black and soot have no colour to know them by: on these two a corner says that it is cloth. */
const dark = (cls: number) => cls === ClassId.Bidder || cls === ClassId.Eater;
/** For every corner, by its `_PART`: 1 where what is worn dyes only cloth of her own colour, 0.5 for such cloth that nothing worn dyes (7, the two dark ones), else 0. One varying: there is no room for a second. */
export const clothOf = (cls: number, part: N): N => (dark(cls) ? part.equal(2).select(float(1), part.equal(7).select(float(0.5), float(0))) : cls === ClassId.Ringer || cls === ClassId.Sexton || cls === ClassId.Teller ? part.equal(2).select(float(1), float(0)) : part.lessThan(3).select(float(1), float(0)));
/** Between which heights, in metres, the dye of a shroud climbs from the hem: the Ringer's and the Sexton's coats end at the knee. Their hats (a leather cap, felt gone pale at the edge, straw) are dyed all over, whatever colour a place has (`clothOf`). */
export const hemOf = (cls: number): readonly [number, number] => (cls === ClassId.Ringer ? [0.5, 0.67] : cls === ClassId.Sexton ? [0.42, 0.6] : [0.24, 0.5]);
/** Sour plum: the Sin-Eater's lining, lapels and patches, wherever they are. Bread and skin are red too, but have no blue in them. */
export const ownPlum = (color: N): N => smoothstep(2.2, 4.5, color.r.div(max(color.g, 0.001))).mul(smoothstep(0.22, 0.5, color.b.div(max(color.r, 0.001))));
/** What of a painted hero is cloth of her own colour and takes her second coat (engine/dresses.ts), 0 to 1: red wool by its colour alone, black and soot where they are cloth, so that braid, buttons and dirt keep what they are. */
export function ownCloth(cls: number, color: N, bright: N, cloth: N): N {
  // Verdigris: green and blue over red. Moss: green over both. Ink: hardly any colour, which iron has not either, so only where a corner says that it is cloth; honey, leather and straw are red.
  if (cls === ClassId.Ringer) return smoothstep(2.2, 3.6, color.g.add(color.b).mul(0.5).div(max(color.r, 0.002)));
  if (cls === ClassId.Sexton) return smoothstep(0.8, 1.2, color.g.div(max(color.r.add(color.b), 0.002)));
  if (cls === ClassId.Teller) return smoothstep(0.62, 0.86, color.g.add(color.b).mul(0.5).div(max(color.r, 0.002))).mul(smoothstep(0.6, 0.9, cloth));
  if (!dark(cls)) return smoothstep(1.7, 3.4, color.r.div(max(color.g.add(color.b), 0.002)));
  return smoothstep(0.2, 0.4, cloth).mul((cls === ClassId.Bidder ? smoothstep(0.045, 0.1, bright) : ownPlum(color)).oneMinus());
}
