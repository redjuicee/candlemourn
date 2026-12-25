/** What is knitted, plaited or bristles: nets, eel traps, ears of corn. A card or a plain surface in the kit (tools/art/kit_things.py), marked by a layer that no sheet has; cord and straw are cut here out of its place on the card, so that they cost no picture and a cord is never thinner than a pixel. */
import { abs, dot, float, floor, fract, fwidth, max, min, mix, saturate, sin, smoothstep, vec2, vec3 } from 'three/tsl';

type N = any; // three's node types cannot be followed by hand; checked by eye and by the shader test
/** The layers of uv1.x: cord crossing cord, and straws side by side. 16 is a leaf in the Long Field (spray.ts), where nobody knits. */
export const CORD = 16, BRISTLE = 17;
/** What has such cards, at the Weir and in the Field. */
export const KNITTED = /^(net_|eel_traps|punt)/, STRAWY = /^(sheaf|stook|straw_heap|rick|cart$|crow_post|trough)/;
/** From one crossing to the next, metres, coarse enough that whoever stands behind a curtain is seen; one unit of a card's place is 2 m. */
const MESH = 0.125;

export interface Cut { /** 1 on a card */ is: N; colour: N; /** false where one sees through */ there: N }

/** Two sets of cords on the slant, thicker where they are knotted. `dyed`: what the cord was steeped in. */
export function cordOf(layer: N, st: N, tint: N, dyed: N): Cut {
  const is: N = saturate(layer.add(0.5).floor().sub(CORD).abs().oneMinus()).greaterThan(0.5).select(float(1), float(0));
  const q: N = st.mul(2 / MESH).toVar(), slack: N = sin(q.yx.mul(1.3).add(tint.mul(20))).mul(0.10), ab: N = vec2(q.x.add(q.y), q.x.sub(q.y)).add(slack).toVar();
  const d: N = abs(fract(ab).sub(0.5)).toVar(), wide: N = max(fwidth(ab).mul(0.62), vec2(0.058)).toVar();
  const near: N = min(d.x.div(wide.x), d.y.div(wide.y)).toVar(), knot: N = dot(d, d).div(max(dot(wide, wide).mul(1.5), 1e-6)).toVar(), k: N = min(near, knot);
  const twist: N = sin(ab.x.sub(ab.y).mul(38)).mul(0.12).add(1), each: N = sin(floor(ab.x).mul(12.9).add(floor(ab.y).mul(7.7))).mul(0.10).add(1);
  return { is, colour: vec3(0.235, 0.180, 0.115).mul(dyed).mul(saturate(k).mul(saturate(k)).mul(-0.62).add(1)).mul(twist).mul(each).mul(tint.mul(0.55).add(0.55)), there: k.lessThan(1).or(is.lessThan(0.5)) };
}

/** Straws from the foot of a card (v 0) up, each as tall and as crooked as chance has it, with an ear on it. u counts straws; from 64 on they have no ears. */
export function bristleOf(layer: N, st: N, tint: N): Cut {
  const is: N = saturate(layer.add(0.5).floor().sub(BRISTLE).abs().oneMinus()).greaterThan(0.5).select(float(1), float(0));
  const v: N = saturate(st.y).toVar(), i0: N = floor(st.x), seed: N = fract(sin(i0.mul(12.9898).add(tint.mul(78.233))).mul(4375.85)).toVar(), u: N = fract(st.x).sub(0.5).sub(sin(v.mul(3).add(seed.mul(6.28))).mul(v).mul(0.14)).toVar();
  const tall: N = seed.mul(0.42).add(0.58).toVar(), ear: N = smoothstep(0.24, 0.34, tall.sub(v)).oneMinus().mul(smoothstep(0, 0.05, tall.sub(v))).mul(st.x.lessThan(64).select(float(1), float(0))).toVar();
  const beard: N = sin(v.mul(95).add(abs(u).mul(-14))).mul(0.5).add(0.5), wide: N = max(mix(float(0.13), beard.mul(0.10).add(0.24), ear), fwidth(st.x).mul(0.5)).toVar(), d: N = abs(u);
  const light: N = mix(float(0.72), float(1.18), seed).mul(d.div(wide.max(1e-3)).mul(-0.45).add(1)).mul(mix(float(0.78), float(1.12), v)).mul(ear.mul(beard).mul(0.35).add(0.92));
  return { is, colour: mix(vec3(0.47, 0.31, 0.105), vec3(0.60, 0.40, 0.13), fract(seed.mul(7.3))).mul(light), there: d.lessThan(wide).and(v.lessThan(tall)).or(is.lessThan(0.5)) };
}
