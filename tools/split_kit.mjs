// Takes out of kit.glb what the abbey has a newer piece of, and puts it into kit_elder.glb, which every other place reads as well: half a megabyte less before the first night.
// Run after tools/art/kit.py has written kit.glb or kit_abbey.glb anew: node tools/split_kit.mjs      (run twice it changes nothing)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { prune, unpartition } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import fs from 'node:fs';

await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }), at = (f) => `public/assets/${f}.glb`;
const roots = (d) => d.getRoot().listScenes()[0].listChildren(), names = (d) => new Set(roots(d).map((n) => n.getName()));
const newer = names(await io.read(at('kit_abbey'))), all = names(await io.read(at('kit'))), old = [...all].filter((n) => newer.has(n));
if (!old.length) { console.log('nothing to take out'); process.exit(0); }
const bytes = async (keep) => {
  const d = await io.read(at('kit'));
  for (const n of roots(d)) if (!keep(n.getName())) { const drop = (x) => { x.listChildren().forEach(drop); x.dispose(); }; drop(n); }
  await d.transform(prune({ keepAttributes: true, keepLeaves: true, keepSolidTextures: true }), unpartition());
  d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  return Buffer.from(await io.writeBinary(d));
};
const elder = await bytes((n) => newer.has(n)), rest = await bytes((n) => !newer.has(n));
fs.writeFileSync(at('kit_elder'), elder); fs.writeFileSync(at('kit'), rest);
console.log(`${old.length} pieces to kit_elder.glb (${(elder.length / 1024).toFixed(0)} KB); kit.glb keeps ${all.size - old.length} (${(rest.length / 1024).toFixed(0)} KB)`);
