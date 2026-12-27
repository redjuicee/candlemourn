import { Fn, abs, cross, dFdx, dFdy, dot, float, floor, interleavedGradientNoise, length, max, mrt, normalView, output, positionView, property, roughness, saturate, screenCoordinate, select, smoothstep, specularColorBlended, vec2, vec3, vec4 } from '../tsl.ts';
import { TURN } from '../temporal.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/**
 * What a surface tells the passes after it, beside its colour, in one texel of four bytes: which way it looks (relief and all), how smooth it is, how much it gives back of what stands before it,
 * and how much of its light came from all sides and how much from the moon or the sun. The rest came from lamps. So a shadow can take away the light that it is a shadow of, and nothing else.
 *
 *   r, g  the normal as the camera has it, on an octahedron        b  roughness in 32 steps, and in 8 how much it mirrors looking straight at it (4 % to all)
 *   a     share of the light from all sides in 16 steps, of the key light in 16; both at the top: it shines by itself, and nothing can shade it
 *
 * Steps so coarse would show. Each pixel rolls dice between two of them, others in every picture, and the pictures laid over each other have the number itself.
 */
export const LUM = vec3(0.2126, 0.7152, 0.0722);
/** Light from all sides, and from the key light, that a lit material has added up (shine.ts). */
export const kAround = property('float', 'gAround') as N, kKeyed = property('float', 'gKeyed') as N;

const dice = (x: number, y: number): N => interleavedGradientNoise(screenCoordinate.xy.add(TURN).add(vec2(x, y)));
const steps = (v: N, most: number, d: N): N => floor(saturate(v).mul(most).add(d)).min(most);
const face = (v: N): N => select(v.lessThan(0), -1, 1);

/** `n` before the camera, of length one; `mirrors` as above, 0..1; `around` and `key` as shares of what the pixel gives off; a key of 2: it is its own light. */
export function pack(n: N, rough: N, mirrors: N, around: N, key: N): N {
  const q: N = n.xy.div(max(abs(n.x).add(abs(n.y)).add(abs(n.z)), 1e-4)).toVar(), o: N = select(n.z.lessThan(0), vec2(abs(q.y).oneMinus().mul(face(q.x)), abs(q.x).oneMinus().mul(face(q.y))), q);
  const b: N = steps(rough, 31, dice(17, 5)).mul(8).add(steps(mirrors.sub(0.04).div(0.96), 7, dice(5, 41))), a: N = steps(around, 15, dice(31, 23)).mul(16).add(select(key.greaterThan(1.5), 15, steps(key, 14, dice(11, 59))));
  return vec4(o.mul(0.5).add(0.5), b.div(255), a.div(255));
}


export interface Told { n: N; rough: N; mirrors: N; around: N; key: N; lamps: N }
export const normalOf = (t: N): N => { const o: N = t.xy.mul(2).sub(1).toVar(), z: N = abs(o.x).add(abs(o.y)).oneMinus().toVar(), back: N = saturate(z.negate()).toVar(), n: N = vec3(o.x.sub(face(o.x).mul(back)), o.y.sub(face(o.y).mul(back)), z).toVar(); return n.div(max(n.length(), 1e-3)); };
export function unpack(t: N): Told {
  const b: N = floor(t.z.mul(255).add(0.5)).toVar(), a: N = floor(t.w.mul(255).add(0.5)).toVar(), r: N = floor(b.div(8)).toVar(), s: N = floor(a.div(16)).toVar(), k: N = a.sub(s.mul(16)).toVar(), own: N = k.greaterThan(14.5).toVar();
  const around: N = select(own, 0, s.div(15)).toVar(), key: N = select(own, 0, k.div(14)).toVar();
  return { n: normalOf(t).toVar(), rough: r.div(31).toVar(), mirrors: b.sub(r.mul(8)).mul(0.96 / 7).add(0.04).toVar(), around, key, lamps: select(own, 0, saturate(float(1).sub(around).sub(key))).toVar() };
}

/** `userData.blades`: the share of its pixels in a picture that corners and contact shadows are asked for, for corn and grass, which have their dark foot painted and would lose their gold.
 * For every material of the scene; those with a shader of their own from end to end (water) bring theirs. */
export const TELLS = mrt({
  gloss: Fn((builder: N) => {
    const m = builder.material;
    // What has no lamps on it (the yard, what lies under broken floors): two thirds from all sides, as far as shut-in corners go.
    // Which way it looks is worked out from its own slope: such a material need not have normals that three.js knows of.
    if (!m.isMeshStandardNodeMaterial) { const n: N = cross(dFdx(positionView), dFdy(positionView)).toVar(); n.mulAssign(select(dot(n, positionView).greaterThan(0), -1, 1)); return pack(select(dot(n, n).greaterThan(1e-20), n.div(max(length(n), 1e-10)), vec3(0, 0, 1)), float(1), float(0.04), float(0.67), float(0)); }
    // What is seen through (gilt letters, a wave) writes these four bytes whole, also where it is thin: so it only says to leave it alone.
    if (m.transparent) return pack(normalView.toVar(), float(1), float(0.04), float(0), float(2));
    const all: N = max(dot(output.rgb, LUM), 1e-5).toVar();
    return pack(normalView.toVar(), roughness, dot(specularColorBlended, LUM), kAround.div(all), m.userData.blades ? select(dice(43, 13).lessThan(m.userData.blades), kKeyed.div(all), 2) : kKeyed.div(all)); // shader-ok: held above nought
  })(),
}) as N;
/** How much of the light that is mirrored counts to that from all sides: on what is smooth the rays of ground.ts say what stands before it, and shut-in corners need not. */
export const dullShare = (rough: N): N => smoothstep(0.35, 0.62, rough);
