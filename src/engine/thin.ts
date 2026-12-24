import type { MeshStandardNodeMaterial } from 'three/webgpu';
import { dot, float, positionWorld, saturate } from './tsl.ts';
import type { Sky } from './sky.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/**
 * Light that goes through things: the rim of a wax shroud, a frayed hem, an ear. Where a surface is thin, what falls on its far side comes out on this one, in the
 * colour of the stuff. Two calls for whoever makes a material: `letsThrough(m, thin)` once, and lights.ts gives it a share of every flame behind it (no reading, no loop of its own);
 * `sunThrough(...)`, added to `emissiveNode`, does the same for the moon and the morning's sun (one reading of the sky's sheet).
 */
export function letsThrough(m: MeshStandardNodeMaterial, thin: N) { m.userData['thin'] = thin; }

/** How much of a light behind a thin surface comes through, by the cosine between its face and the way to that light. Nothing from in front: that is lit already. */
export const through = (cos: N): N => { const k: N = saturate(float(0.22).sub(cos.mul(0.78))).toVar(); return k.mul(k).mul(1.6); };

/** `normal` in the world, of length one; `color` what the stuff is painted with. */
export function sunThrough(sky: Sky, thin: N, normal: N, color: N): N { return sky.irradianceAt(positionWorld).mul(color).mul(thin).mul(through(dot(normal, sky.direction))).mul(1 / Math.PI); }
