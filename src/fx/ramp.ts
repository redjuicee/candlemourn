import { float, saturate } from 'three/tsl';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/**
 * A smooth 0..1 step from `a` to `b` that may also run downwards. The shader languages leave
 * `smoothstep` undefined when its first edge is the larger one: some graphics cards cope, others
 * return anything. Every fade in the effects uses this instead.
 */
export function ramp(a: N, b: N, x: N): N {
  const v: N = typeof x === 'number' ? float(x) : x;
  let t: N;
  if (typeof a === 'number' && typeof b === 'number') t = saturate(v.sub(a).mul(1 / (b - a)));
  else {
    const from: N = typeof a === 'number' ? float(a) : a, wide: N = (typeof b === 'number' ? float(b) : b).sub(from).toVar();
    // Edges worked out in the shader can meet; keep the slope finite and its sign.
    const safe: N = wide.lessThan(0).select(wide.min(-1e-4), wide.max(1e-4));
    t = saturate(v.sub(from).div(safe)); // shader-ok: safe is at least 0.0001 away from zero
  }
  const s: N = t.toVar();
  return s.mul(s).mul(float(3).sub(s.mul(2)));
}
