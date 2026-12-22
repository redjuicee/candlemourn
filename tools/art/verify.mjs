// Checks a packed character against docs/ART.md: node tools/art/verify.mjs public/assets/char/mourner.glb
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready;
for (const f of process.argv.slice(2)) {
  const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(f), root = doc.getRoot(), p = root.listMeshes()[0].listPrimitives()[0];
  console.log(f, 'meshes', root.listMeshes().length, 'primitives', root.listMeshes()[0].listPrimitives().length, 'skins', root.listSkins().length, 'triangles', p.getIndices().getCount() / 3, 'vertices', p.getAttribute('POSITION').getCount());
  for (const s of p.listSemantics()) { const a = p.getAttribute(s); console.log('  ', s, a.getType(), a.getComponentType(), a.getNormalized() ? 'normalized' : '', 'min', a.getMinNormalized([]).map((x) => +x.toFixed(3)).join(' '), 'max', a.getMaxNormalized([]).map((x) => +x.toFixed(3)).join(' ')); }
  const sk = root.listSkins()[0]; console.log('  joints', sk.listJoints().length, sk.listJoints().map((j) => j.getName()).join(' '));
  let two = 0; const w = p.getAttribute('WEIGHTS_0'), e = []; for (let i = 0; i < w.getCount(); i++) { w.getElement(i, e); if (e[2] > 0 || e[3] > 0) two++; } console.log('  vertices with more than two influences', two);
  for (const a of root.listAnimations()) { let t = 0; const n = new Set(); for (const c of a.listChannels()) { t = Math.max(t, c.getSampler().getInput().getMax([])[0]); n.add(c.getTargetPath()); } console.log('  ', a.getName().padEnd(10), t.toFixed(3), 's', a.listChannels().length, 'channels', [...n].join('/')); }
}
