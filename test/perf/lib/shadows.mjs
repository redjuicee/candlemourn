// How many triangles a body really has, in the picture, in a shadow, and lying on the floor: made as engine/characters.ts makes them while loading.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { BufferAttribute, BufferGeometry } from 'three/webgpu';
import { coarser } from '../../../src/engine/rig.ts';
import { fewer } from '../../../src/engine/cheap.ts';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './source.mjs';

// The engine keeps these to itself, so they are read where it says them.
const [SHADOW_CELL, FALLEN_CELL, FALLEN_SHARE] = ['SHADOW_CELL', 'FALLEN_CELL', 'FALLEN_SHARE'].map((k) => { const v = Number(new RegExp(`\\b${k} = ([\\d.]+)`).exec(fs.readFileSync(path.join(ROOT, 'src/engine/characters.ts'), 'utf8'))?.[1]); if (!v) throw new Error(`src/engine/characters.ts no longer says ${k}`); return v; });

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
export async function drawnAs(file) {
  await MeshoptDecoder.ready;
  const p = (await io.read(file)).getRoot().listMeshes()[0].listPrimitives()[0], g = new BufferGeometry(), of = (name, size, fill) => { const a = p.getAttribute(name), n = p.getAttribute('POSITION').getCount(), out = new Float32Array(n * size), e = []; for (let i = 0; i < n; i++) { if (a) a.getElement(i, e); for (let k = 0; k < size; k++) out[i * size + k] = a ? e[k] ?? fill : fill; } return out; };
  const n = p.getAttribute('POSITION').getCount(), joints = of('JOINTS_0', 4, 0), weights = of('WEIGHTS_0', 4, 0), skin = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { let best = 0; for (let k = 1; k < 4; k++) if (weights[i * 4 + k] > weights[i * 4 + best]) best = k; skin[i * 4] = joints[i * 4 + best]; }
  g.setAttribute('position', new BufferAttribute(of('POSITION', 3, 0), 3)); g.setAttribute('normal', new BufferAttribute(of('NORMAL', 3, 0), 3)); g.setAttribute('uv', new BufferAttribute(of('TEXCOORD_0', 2, 0), 2)); g.setAttribute('skin', new BufferAttribute(skin, 4));
  if (p.getAttribute('COLOR_0')) { g.setAttribute('color', new BufferAttribute(of('COLOR_0', 4, 1), 4)); const a = of('TEXCOORD_0', 2, 0), b = of('TEXCOORD_1', 2, 0), s = new Float32Array(n * 4); for (let i = 0; i < n; i++) s.set([a[i * 2], a[i * 2 + 1], b[i * 2], b[i * 2 + 1]], i * 4); g.setAttribute('surface', new BufferAttribute(s, 4)); }
  const index = new Uint32Array(p.getIndices().getArray()); g.setIndex(new BufferAttribute(n > 65535 ? index : new Uint16Array(index), 1));
  const thin = await fewer(g, FALLEN_SHARE), less = thin ? new BufferAttribute(thin, 1) : null;
  return { whole: index.length / 3, shadow: coarser(g, SHADOW_CELL, false, less ?? g.index).length / 3, lying: (less ? less.count : coarser(g, FALLEN_CELL, true, g.index).length) / 3 };
}
