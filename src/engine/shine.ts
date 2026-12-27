import { LightingModel, MeshStandardNodeMaterial, PhysicalLightingModel } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { EDGE_OF, SUM_OF } from './aroundsums.ts';
import { through } from './thin.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { If, cameraViewMatrix, diffuseContribution, dot, exp2, inverseSqrt, max, min, mix, normalView, normalWorld, positionViewDirection, roughness, saturate, specularColor, specularColorBlended, specularF90, sqrt, vec2, vec3, vec4 } = TSL as N;

/**
 * What a surface gives back of a small light: the same sum as three.js's PhysicalLightingModel.direct (GGX, Schlick, its share for light that bounces twice), written for a
 * place where it is done eight times a pixel. What does not change from light to light is worked out once, in the world's own axes, so that no light has to be turned into the
 * camera's; and the angles to the half-way direction come from three cosines instead of two more directions of length one.
 */
export interface Shine { facing(toLight: N): N; add(radiance: N): void }

/** `out`: the material's sums. `more`: the lighting model's own factor for light that bounces twice, null for the short sum of the low tier. `thin`: thin.ts, or null. */
export function shine(out: { directDiffuse: N; directSpecular: N }, more: N | null, thin: N | null): Shine {
  // The camera looks down its own axes; its matrix only turns, so a cosine in the world is a cosine before the camera.
  const n: N = normalWorld.toVar(), v: N = (TSL as N).cameraViewMatrix.transpose().mul((TSL as N).vec4(positionViewDirection, 0)).xyz.toVar(), nv: N = dot(normalView, positionViewDirection).toVar();
  const paint: N = diffuseContribution.mul(1 / Math.PI).toVar(), see: N = saturate(nv).toVar();
  const a: N = more ? max(roughness, 0.045).pow2().toVar() : null, a2: N = more ? a.mul(a).toVar() : null, rest: N = more ? a2.oneMinus().toVar() : null;
  const mine: N = more ? sqrt(a2.add(rest.mul(see).mul(see))).toVar() : null; // shader-ok: a sum of squares
  const power: N = more ? null : roughness.mul(roughness).toVar(); if (power) power.assign(max(power.mul(power), 0.002).reciprocal().mul(2)); // shader-ok: at least 0.002
  let cos: N, l: N;
  return {
    /** Whether anything of this light can be seen here at all: asked before its shadow is. */
    facing(toLight) {
      const d: N = toLight.add(vec3(0, 1e-4, 0)).toVar(); l = d.mul(inverseSqrt(max(dot(d, d), 1e-12))).toVar(); cos = dot(n, l).toVar(); // shader-ok: held above zero
      return thin ? cos.greaterThan(0).or(thin.greaterThan(0)) : cos.greaterThan(0);
    },
    add(radiance) {
      const nl: N = saturate(cos).toVar(), light: N = radiance.mul(nl).toVar(), lv: N = dot(l, v).toVar();
      const half: N = inverseSqrt(max(lv.mul(2).add(2), 1e-6)).toVar(), nh: N = saturate(cos.add(nv).mul(half)).toVar(); // shader-ok: held above zero
      if (more) {
        const vh: N = saturate(lv.add(1).mul(half)).toVar(), k: N = exp2(vh.mul(-5.55473).sub(6.98316).mul(vh)).toVar(), k1: N = k.oneMinus().toVar();
        const both: N = max(nl.mul(mine).add(see.mul(sqrt(a2.add(rest.mul(nl).mul(nl))))), 1e-6), flat: N = nh.mul(nh).mul(rest).oneMinus(); // shader-ok: a sum of squares
        out.directDiffuse.addAssign(light.mul(paint).mul(specularColor.mul(k1).add(specularF90.mul(k)).oneMinus()));
        out.directSpecular.addAssign(light.mul(specularColorBlended.mul(k1).add(specularF90.mul(k))).mul(a2.mul(0.5 / Math.PI).div(both.mul(flat).mul(flat))).mul(more)); // shader-ok: both above zero: a2 is at least 4e-6
      } else {
        out.directDiffuse.addAssign(light.mul(paint));
        out.directSpecular.addAssign(light.mul(specularColorBlended).mul(power.mul(0.04).add(0.08)).mul(max(nh, 1e-4).pow(power)));
      }
      if (thin) out.directDiffuse.addAssign(radiance.mul(paint).mul(thin).mul(through(cos)));
    },
  };
}

/** `shares` of aroundsums.ts, in the shader: how much of the light round it a surface gives back, as (times its colour, plus). */
export function sharesNode(rough: N, facing: N): N {
  const [a, b, c, d, e, f] = EDGE_OF, [p, q, r, s, t, u] = SUM_OF, line = (k: number, l: number): N => facing.mul(l).add(k);
  const sum: N = rough.mul(rough.mul(rough.mul(line(t, u)).add(line(r, s))).add(line(p, q))).add(1).clamp(0.2, 1).toVar();
  const y: N = min(sum, exp2(facing.mul(rough.mul(d).add(line(b, c))).add(rough.mul(rough.mul(f).add(e))).add(a))).toVar();
  return vec2(sum.sub(y), y);
}
/** Where a surface seen by the camera has its mirror picture from, in the world: rough ones look more along themselves than a mirror would. No length asked for. */
export function mirrorWay(): N {
  const n: N = normalWorld, v: N = cameraViewMatrix.transpose().mul(vec4(positionViewDirection, 0)).xyz, r2: N = roughness.mul(roughness);
  return mix(n.mul(dot(normalView, positionViewDirection).max(0).mul(2)).sub(v), n, r2.mul(r2));
}

/** three.js's own model for the moon and the sun; but nine floors in ten of the abbey get neither, and there the whole sum is left out. */
class Lean extends (PhysicalLightingModel as N) {
  /** What three.js reads out of a table is a sum here, and all that it does for glass, silk and lacquer is left out. */
  start(builder: N) {
    this.dfg = sharesNode(roughness, dot(normalView, positionViewDirection).clamp()).toVar();
    this.multiScatteringCompensation = specularColorBlended.mul(max(this.dfg.x.add(this.dfg.y), 0.1).reciprocal().sub(1).max(0)).add(1).toVar();
    this.totalScatteringDielectric = this.computeMultiscattering(specularF90, specularColor, null).toVar();
    (LightingModel.prototype as N).start.call(this, builder);
  }
  indirectRadiance(radianceAt: (d: N, rough: N) => N, builder: N) { builder.context.radiance.addAssign(radianceAt(mirrorWay(), roughness)); }
  direct(data: N, builder: N) {
    const light: N = data.lightColor.toVar();
    If(max(light.x, max(light.y, light.z)).mul(dot(normalView, data.lightDirection)).greaterThan(0), () => { super.direct({ ...data, lightColor: light }, builder); });
  }
}
export class LeanMaterial extends MeshStandardNodeMaterial { override setupLightingModel() { return new (Lean as N)(); } }
