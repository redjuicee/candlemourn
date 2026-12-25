// What every place but the abbey builds anew of its own timber (tools/art/kit_yard.py) leaves kit_elder.glb, and the brazier and the vigil lamp, which are iron everywhere, take the
// place of the old ones in it, so that they are kept once. Run after `python3 tools/art/kit.py --yard`, which writes those two: node tools/yard_kit.mjs
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { mergeDocuments, prune, unpartition } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import fs from 'node:fs';

await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }), at = (f) => `public/assets/${f}.glb`;
const NOW = ['bench', 'table', 'crate', 'barrel', 'chest', 'chest_open'], IRON = ['brazier', 'vigil_lamp'], roots = (d) => d.getRoot().listScenes()[0].listChildren(), gone = (x) => { x.listChildren().forEach(gone); x.dispose(); };
async function into(file, out, names) {
  const d = await io.read(at(file)), more = await io.read(process.argv[2] ?? 'tools/art/out/kit_yard.glb');
  for (const n of roots(d)) if (out.includes(n.getName())) gone(n);
  for (const n of roots(more)) if (!names.includes(n.getName())) gone(n);
  const mat = d.getRoot().listMaterials()[0]; mergeDocuments(d, more);
  const [one, ...rest] = d.getRoot().listScenes(); for (const s of rest) { for (const n of s.listChildren()) { s.removeChild(n); one.addChild(n); } s.dispose(); }
  for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) p.setMaterial(mat);
  await d.transform(prune({ keepAttributes: true, keepLeaves: true, keepSolidTextures: true }), unpartition());
  d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  fs.writeFileSync(at(file), Buffer.from(await io.writeBinary(d)));
  console.log(`${file}.glb: ${roots(d).length} pieces, ${(fs.statSync(at(file)).size / 1024).toFixed(0)} KB`);
}
await into('kit_elder', [...NOW, ...IRON], IRON);
// The candelabrum is one and the same everywhere, the abbey too: it stands in the file that every place reads.
await into('kit', ['candelabrum'], ['candelabrum']);
