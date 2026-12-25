// Puts the newer furniture of the Late House (python3 tools/art/kit_home.py) into the files that have the old: a piece takes the place of the one of its name in kit.glb or kit_mended.glb.
// Run again after either file was made afresh or merged: node tools/home_kit.mjs [tools/art/out/kit_home.glb]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { mergeDocuments, prune, unpartition } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import fs from 'node:fs';

await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }), from = process.argv[2] ?? 'tools/art/out/kit_home.glb';
/** What nobody draws any more: the yard grows them itself (src/world/yard.ts). Without them the game has nothing in their place, which is as it should be. */
const GROWN = ['house_plot', 'house_sprouts', 'house_beans', 'house_bloom'];
/** What the house has of its own in place of the place's bench, barrel, crate and lectern (AT_HOME in src/engine/dungeon.ts): new names, in the file that everybody reads. */
const OWN = /^inn_/;
const roots = (d) => d.getRoot().listScenes()[0].listChildren(), gone = (x) => { x.listChildren().forEach(gone); x.dispose(); };
for (const file of ['kit', 'kit_mended']) {
  const at = `public/assets/${file}.glb`, d = await io.read(at), more = await io.read(from), has = new Set(roots(d).map((n) => n.getName())), was = fs.statSync(at).size;
  for (const n of roots(more)) if (!has.has(n.getName()) && !(file === 'kit' && OWN.test(n.getName()))) gone(n);
  const now = roots(more).map((n) => n.getName()); if (!now.length) continue;
  for (const n of roots(d)) if (now.includes(n.getName()) || GROWN.includes(n.getName())) gone(n);
  const mat = d.getRoot().listMaterials()[0]; mergeDocuments(d, more);
  const [one, ...rest] = d.getRoot().listScenes(); for (const s of rest) { for (const n of s.listChildren()) { s.removeChild(n); one.addChild(n); } s.dispose(); }
  for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) p.setMaterial(mat);
  await d.transform(prune({ keepAttributes: true, keepLeaves: true, keepSolidTextures: true }), unpartition());
  d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  fs.writeFileSync(at, Buffer.from(await io.writeBinary(d)));
  console.log(`${file}.glb: ${now.join(' ')}; ${(was / 1024).toFixed(0)} KB before, ${(fs.statSync(at).size / 1024).toFixed(0)} KB now`);
}
