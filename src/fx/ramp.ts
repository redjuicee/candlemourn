import { float, max, mix, pow, saturate, vec3 } from 'three/tsl';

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

/**
 * What something glows like at heat `h`, 0..1, when `base` is its colour at full heat: the strongest channel dies last. So orange
 * goes through deep red to soot, the blue of the other ways through the blue of evening, and only the hottest tenth is white.
 */
export function blaze(base: N, h: N): N {
  const most: N = max(max(base.x, base.y), max(base.z, 1e-3)).toVar(), rel: N = base.div(most).toVar(); // shader-ok: at least 0.001
  const heat: N = saturate(h).toVar(), core: N = ramp(0.8, 1.04, heat);
  return base.mul(pow(max(heat, 1e-4), mix(vec3(3.0), vec3(1.6), rel))).add(mix(rel, vec3(1), 0.55).mul(most).mul(core).mul(0.75));
}
