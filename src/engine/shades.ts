import { BoxGeometry, BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicNodeMaterial, Matrix4 } from 'three/webgpu';
import type { DungeonData } from '../world/types.ts';

/** What of a house stands in the moon's way: width, depth, height, and how far its middle lies behind its front, metres. A cottage of the kit is a front and half a roof, and light would come through between them. */
const HOUSES: readonly (readonly [RegExp, number, number, number, number])[] = [[/^cot_(wall|hip|nook)/, 2.06, 0.62, 2.95, -0.42], [/^far_cottage$/, 5.0, 3.5, 2.35, 0], [/^last_house$/, 7.7, 3.7, 2.8, -1.8]];

/** The bodies of the houses, for the shadow map alone: one draw there, and one triangle without a colour in the picture. */
export function shades(d: DungeonData): Mesh | null {
  const P = d.pieces, box = new BoxGeometry(1, 1, 1), at = box.getAttribute('position'), idx = box.index!, pos: number[] = [], index: number[] = [], m = new Matrix4(), t = new Matrix4();
  for (let i = 0; i < P.count; i++) {
    const h = HOUSES.find(([q]) => q.test(d.pieceNames[P.piece[i]!]!)); if (!h) continue;
    const base = pos.length / 3; m.makeRotationY(P.rot[i]!).setPosition(P.x[i]!, 0, P.z[i]!).multiply(t.makeScale(h[1], h[3], h[2]).setPosition(0, h[3] / 2, h[4]));
    const e = m.elements; for (let k = 0; k < at.count; k++) { const x = at.getX(k), y = at.getY(k), z = at.getZ(k); pos.push(e[0]! * x + e[4]! * y + e[8]! * z + e[12]!, e[1]! * x + e[5]! * y + e[9]! * z + e[13]!, e[2]! * x + e[6]! * y + e[10]! * z + e[14]!); }
    for (let k = 0; k < idx.count; k++) index.push(base + idx.getX(k));
  }
  if (!pos.length) return null;
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(index); g.setDrawRange(0, 3);
  const w = new MeshBasicNodeMaterial(); w.name = 'shades'; w.colorWrite = false; w.depthWrite = false; w.side = DoubleSide;
  const mesh = new Mesh(g, w); mesh.name = 'shades'; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.castShadow = true; mesh.receiveShadow = false;
  mesh.onBeforeShadow = () => { g.setDrawRange(0, Infinity); }; mesh.onAfterShadow = () => { g.setDrawRange(0, 3); };
  return mesh;
}
