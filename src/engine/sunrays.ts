import type { DataTexture, Texture } from 'three/webgpu';
import { exp, float, max, mix, saturate, sin, smoothstep, texture, vec2 } from './tsl.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/**
 * The evening sun of the Long Field, as rays. It stands low behind a row of trees that nobody ever sees, up on the hill, and comes through between them: so there are
 * lanes in its light, a stride to a few strides wide, all along the way it shines. A lane is told by where a point of the air lies on the ground once it is slid
 * down the light (Sky.slide), as the abbey's holes are. The camera never turns, and seen from it that place moves along x and hardly along z; so
 * lanes that lie along x stay apart as rays, and the bright strips on the ground lie where the rays come down.
 */
/** How much of the sun comes through at such a place, 0 to 1. They sway a little, as trees do. */
export const laneAt = (at: N, clock: N): N => {
  const z: N = at.y.add(sin(at.x.mul(0.043)).mul(0.7)), t: N = clock.mul(0.05);
  const a: N = sin(z.mul(1.37).add(sin(z.mul(0.53).add(t)).mul(1.9)).add(t)), b: N = sin(z.mul(3.3).add(at.x.mul(0.03)).add(sin(z.mul(0.9)).mul(1.4)).sub(t.mul(1.7))), c: N = sin(z.mul(0.41).add(at.x.mul(0.021)).add(1.1));
  const d: N = sin(z.mul(7.9).add(sin(z.mul(2.3)).mul(1.6)).add(t.mul(2.3)));
  return smoothstep(-0.45, 1.0, a.mul(0.50).add(b.mul(0.27)).add(c.mul(0.40)).add(d.mul(0.13)));
};
/** The same for the ground, which is never quite without sun: a factor on what falls on it, one on average. */
export const laneOnGround = (at: N, clock: N): N => laneAt(at, clock).mul(0.46).add(0.76);

/** What hangs in the air over the stubble, by height: chaff and dust, in threads along the rays and in heaps that drift. */
export function dustAt(smoke: DataTexture, q: N, at: N, clock: N): N {
  const read = (p: N): N => (texture(smoke as Texture, p) as N).level(0).r;
  const thread: N = read(vec2(at.y.mul(0.21).add(clock.mul(0.004)), at.x.mul(0.020).add(q.y.mul(0.018)).sub(clock.mul(0.006)))), heap: N = read(q.xz.mul(0.075).add(vec2(clock.mul(-0.012).add(q.y.mul(0.03)), q.y.mul(0.06).sub(clock.mul(0.009)))));
  return mix(float(1), thread.mul(heap).mul(4), 0.75).mul(exp(max(q.y, 0).mul(-0.30))).mul(smoothstep(4.5, 7, q.y).oneMinus());
}
/** Dust shines most towards the sun, so the side of the picture it comes from is the brightest. `cos`: between the way one looks and the way to the sun. */
export const towardsSun = (cos: N): N => { const k: N = saturate(cos.mul(0.5).add(0.5)); return k.mul(k).mul(k).mul(2.2).add(0.20); };
