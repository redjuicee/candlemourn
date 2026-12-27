import { BufferAttribute, LightingModel, MeshStandardNodeMaterial, type BufferGeometry } from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Quality } from './quality.ts';
import { LeanMaterial, mirrorWay, sharesNode } from './shine.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { diffuseContribution, roughness, specularColorBlended, positionViewDirection, normalView } = TSL as N;

/**
 * What makes the low tier cheap: a shorter sum for every light, and models with fewer triangles.
 * Both hang on switches in quality.ts; the materials themselves are written once.
 */

/** Lambert and one Blinn-Phong highlight. A third of the arithmetic of the full model, and wet stone still shines. */
class PlainLight extends (LightingModel as N) {
  direct({ lightDirection, lightColor, reflectedLight }: N) {
    const n: N = normalView, light: N = n.dot(lightDirection).clamp().mul(lightColor).toVar();
    reflectedLight.directDiffuse.addAssign(light.mul(diffuseContribution).mul(1 / Math.PI));
    const h: N = lightDirection.add(positionViewDirection).toVar();
    // Two unit vectors on the same side of a surface never cancel out, but a pixel seen from behind may.
    const nh: N = n.dot(h).max(0).div(h.dot(h).max(1e-4).sqrt()).min(1);
    // The power that gives a highlight of the same width as the full model's.
    const r2: N = roughness.mul(roughness), p: N = r2.mul(r2).max(0.002).reciprocal().mul(2).toVar();
    reflectedLight.directSpecular.addAssign(light.mul(specularColorBlended).mul(p.mul(0.04).add(0.08)).mul(nh.max(1e-4).pow(p)));
  }
  indirectRadiance(radianceAt: (d: N, rough: N) => N, builder: N) { builder.context.radiance.addAssign(radianceAt(mirrorWay(), roughness)); }
  indirect({ context }: N) {
    const share: N = sharesNode(roughness, normalView.dot(positionViewDirection).clamp()).toVar();
    context.reflectedLight.indirectSpecular.addAssign(context.radiance.mul(specularColorBlended.mul(share.x).add(share.y)).mul(context.ambientOcclusion));
    context.reflectedLight.indirectDiffuse.addAssign(context.irradiance.mul(context.ambientOcclusion).mul(diffuseContribution).mul(1 / Math.PI));
  }
}
class PlainMaterial extends MeshStandardNodeMaterial {
  override setupLightingModel() { return new (PlainLight as N)(); }
}
/** The material of everything solid, with the lighting this tier can pay for. Takes the same nodes either way. */
export function solid(q: Quality): MeshStandardNodeMaterial { return q.fullLighting ? new LeanMaterial() : new PlainMaterial(); }
/** The same for the solid things of the effects, which are made in many places: main.ts says once which tier it is, before any of them. */
let tonights: Quality | null = null;
export function setSolid(q: Quality) { tonights = q; }
export function solidThing(): MeshStandardNodeMaterial { return tonights === null || tonights.fullLighting ? new LeanMaterial() : new PlainMaterial(); }

/**
 * Fewer triangles over the same vertices, at about `keep` of the number, with colours and edges held in
 * place. Null when a model is small already. Made while loading, so the art needs no second set of files.
 */
export async function fewer(g: BufferGeometry, keep = 0.4, far = 0.03): Promise<Uint16Array | null> {
  const index = g.index, position = g.getAttribute('position'), n = index?.count ?? 0;
  if (!index || n < 450 || position.count > 65535) return null;
  const { MeshoptSimplifier: S } = await import('meshoptimizer/simplifier');
  await S.ready;
  const uv = g.getAttribute('uv'), normal = g.getAttribute('normal'), color = g.getAttribute('color'), extra = (g.getAttribute('surface') ?? g.getAttribute('uv1')) as BufferAttribute | undefined, V = position.count, A = 8;
  const at = new Float32Array(V * 3), more = new Float32Array(V * A);
  for (let i = 0; i < V; i++) {
    for (let k = 0; k < 3; k++) { at[i * 3 + k] = position.getComponent(i, k); more[i * A + k] = normal.getComponent(i, k); more[i * A + 3 + k] = color?.getComponent(i, k) ?? 1; }
    // A painted body: where in its textures a corner lies, or the seams would slip.
    if (uv) { more[i * A + 6] = uv.getX(i); more[i * A + 7] = uv.getY(i); }
    if (extra) { more[i * A + 6] = extra.getComponent(i, 0); more[i * A + 7] = extra.getComponent(i, extra.itemSize > 2 ? 2 : 1); }
  }
  const [less] = S.simplifyWithAttributes(new Uint32Array(index.array), at, 3, more, A, [0.25, 0.25, 0.25, 0.5, 0.5, 0.5, 0.5, 0.5], null, Math.floor((n * keep) / 3) * 3, far, []);
  return less.length > n * 0.85 ? null : new Uint16Array(less);
}
/** Only the shape, for its way from picture to picture: neither colours nor seams count. Corners that lie in the same place are one for it. */
export async function shapeOnly(g: BufferGeometry, index: Uint16Array | Uint32Array, keep: number, far: number): Promise<Uint16Array | null> {
  const position = g.getAttribute('position'), V = position.count; if (V > 65535 || index.length < 900) return null;
  const { MeshoptSimplifier: S } = await import('meshoptimizer/simplifier'), at = new Float32Array(V * 3); await S.ready;
  for (let i = 0; i < V; i++) for (let k = 0; k < 3; k++) at[i * 3 + k] = position.getComponent(i, k);
  const first = S.generatePositionRemap(at, 3), whole: number[] = [];
  for (let i = 0; i < index.length; i += 3) { const a = first[index[i]!]!, b = first[index[i + 1]!]!, c = first[index[i + 2]!]!; if (a !== b && b !== c && c !== a) whole.push(a, b, c); }
  const [less] = S.simplify(Uint32Array.from(whole), at, 3, Math.floor((index.length * keep) / 3) * 3, far, ['Prune', 'Permissive']);
  return new Uint16Array(less);
}
/** Puts the lighter triangles behind the real ones in one index: shadows draw those, and with `everywhere` the picture does too. */
export async function lighten(g: BufferGeometry, everywhere: boolean) {
  const less = await fewer(g), n = g.index?.count ?? 0;
  if (!less) return;
  const both = new Uint16Array(n + less.length);
  both.set(g.index!.array); both.set(less, n);
  g.setIndex(new BufferAttribute(both, 1)); g.userData['full'] = n;
  if (everywhere) g.setDrawRange(n, less.length); else g.setDrawRange(0, n);
}
/** Before a shadow is drawn: the lighter triangles. After it: the real ones again. */
export function lightTriangles(g: BufferGeometry) { const n = g.userData['full'] as number | undefined; if (n) { g.drawRange.start = n; g.drawRange.count = g.index!.count - n; } }
export function allTriangles(g: BufferGeometry, everywhere: boolean) { const n = g.userData['full'] as number | undefined; if (n && !everywhere) { g.drawRange.start = 0; g.drawRange.count = n; } }
