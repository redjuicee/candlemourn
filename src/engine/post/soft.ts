import * as TSL from 'three/tsl';
import { TURN } from '../temporal.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { Fn, Loop, cos, float, fract, int, interleavedGradientNoise, reference, renderGroup, screenCoordinate, sin, sqrt, texture, uniform, vec2 } = TSL as N;

/** Comparisons with the shadow map for each pixel that asks it; the card blends four texels in each. The ladder takes half of them. */
export const SOFT = (uniform(4, 'int') as N).setGroup(renderGroup);

/**
 * The soft edge of the key light's shadow. three.js asks five times on a disc that is turned from pixel to pixel but lies the same in every picture, so its grain stays in the picture for ever.
 * Here the disc turns from picture to picture as well (temporal.ts), and what is gathered over a dozen of them is an edge of some fifty readings for four.
 */
export const softShadow = Fn(({ depthTexture, shadowCoord, shadow }: N) => {
  const size: N = reference('mapSize', 'vec2', shadow).setGroup(renderGroup), reach: N = reference('radius', 'float', shadow).setGroup(renderGroup).div(size.x); // shader-ok: the map has a size
  const dice: N = interleavedGradientNoise(screenCoordinate.xy.add(TURN)).toVar(), other: N = fract(dice.mul(31.7)).toVar(), turn: N = dice.mul(Math.PI * 2).toVar(), sum: N = float(0).toVar();
  Loop({ start: int(0), end: SOFT, type: 'int', condition: '<', name: 'softly' }, ({ softly }: N) => {
    const a: N = float(softly).mul(2.399963).add(turn), r: N = sqrt(float(softly).add(other).div(float(SOFT))).mul(reach); // shader-ok: neither is below nought, and at least one is asked
    sum.addAssign(texture(depthTexture, shadowCoord.xy.add(vec2(cos(a), sin(a)).mul(r))).compare(shadowCoord.z));
  });
  return sum.div(float(SOFT)); // shader-ok: at least one
});
