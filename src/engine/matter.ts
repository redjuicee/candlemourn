/** What the small solid things of the effects are made of, worked out from the one picture of noise that all of them share (textures.ts): slopes, dull and shiny, and no highlight finer than a pixel. */
import { abs, cross, dFdx, dFdy, dot, max, min, normalView, positionView, sin, smoothstep, sqrt, texture, vec2 } from 'three/tsl';
import type { DataTexture } from 'three/webgpu';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/** A surface with a relief on it: how much higher the next pixel is, to the right and up (Mikkelsen's way, without a tangent). `high` in metres. */
export function relief(flat: N, high: N): N {
  const q0: N = dFdx(positionView).toVar(), q1: N = dFdy(positionView).toVar(), r0: N = cross(q1, flat).toVar(), r1: N = cross(flat, q0).toVar(), det: N = q0.dot(r0).toVar(), lean: N = r0.mul(dFdx(high)).add(r1.mul(dFdy(high))).mul(det.sign()), bent: N = flat.mul(max(det.abs(), 1e-9)).sub(lean).toVar();
  return bent.div(max(bent.length(), 1e-9));
}
/** Where a surface turns much from one pixel to the next its light is spread over as much more of it, and does not jump from pixel to pixel (Kaplanyan and Hill's rule, as in the stone). */
export function calm(rough: N): N {
  const r: N = (rough as N).toVar(), turn: N = max(dot(dFdx(normalView), dFdx(normalView)), dot(dFdy(normalView), dFdy(normalView)));
  return sqrt(sqrt(r.mul(r).mul(r).mul(r).add(min(turn.mul(0.35), 0.10)))).min(1); // shader-ok: a sum of fourth powers and squares
}
/** Metal is metal or it is not; what lies between in a drawing is dirt on it. */
export const metal = (m: N): N => smoothstep(0.28, 0.5, m);
/** Black iron out of the forge gives back a fifth of the light, and tin and pewter half: what the drawings say is their colour under dirt. */
export const bare = (c: N, m: N): N => c.mul(metal(m).mul(0.55).add(1));

/** Wax that has run: long soft ribs down it, and dull where it is old. `on`: round it and up, in metres. */
export function run(noise: DataTexture, on: N): { high: N; rough: N; tone: N } {
  const g: N = texture(noise, on.mul(vec2(2.3, 0.55))).toVar(), old: N = smoothstep(0.42, 0.7, texture(noise, on.mul(1.1).add(0.37)).x);
  return { high: g.x.mul(0.012).add(g.y.mul(0.003)), rough: old.mul(0.16).add(0.32).sub(g.y.sub(0.5).mul(0.08)), tone: g.x.mul(0.26).add(0.87).mul(old.mul(-0.08).add(1)) };
}
/** Threads over and under each other, `n` to a metre; gone where they are finer than a pixel. */
export function weave(on: N, n: number): N {
  const at: N = on.mul(n * 6.2832).toVar(), wide: N = max(max(abs(dFdx(at.x)).add(abs(dFdy(at.x))), abs(dFdx(at.y)).add(abs(dFdy(at.y)))), 0);
  return sin(at.x).mul(sin(at.y)).mul(smoothstep(0.9, 2.2, wide).oneMinus());
}
/** Laid rope: strands that wind round it. `along` it in metres, `side` from -1 to 1 across, `thick` its half width. Which way it looks there, across it, and how deep between two strands. */
export function rope(along: N, side: N, thick: number): { lean: N; deep: N } {
  const s: N = sin(along.div(thick * 2.2).add(side.mul(0.9)).mul(6.2832)); // shader-ok: a rope has a thickness
  return { lean: side.mul(0.85).add(s.mul(0.22)), deep: s.mul(0.5).add(0.5).mul(0.5).add(0.5).mul(side.mul(side).mul(0.45).oneMinus()) };
}
