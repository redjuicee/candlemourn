// Quantises and meshopt-compresses a GLB, keeping vertex colours, both UV sets, joints and names.
// Usage: node tools/pack.mjs in.glb out.glb [--kit [--room]]     --kit: colours are shares (occlusion, wear) and not dyes, so 8 bits hold them, and 8 the normals of stone; --room: furniture no longer than a bed, whose corners half a millimetre is near enough for
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, quantize, reorder, resample, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import fs from 'node:fs';
import { lighten } from './repack.mjs';

const [, , src, dst, kind, near] = process.argv, fine = kind !== '--kit';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(src);
// Vertex colours are linear, and most of this world sits below 0.05: 8 bits would show steps there, so they keep 12.
// The kit's UVs run past 0..1 and its layer index is an integer, so texture coordinates keep 16 bits or stay float.
await doc.transform(dedup(), weld(), resample(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: near === '--room' ? 12 : 14, quantizeNormal: fine ? 10 : 8, quantizeColor: fine ? 12 : 8, quantizeTexcoord: 16, quantizeWeight: 8, quantizationVolume: 'mesh' }));
lighten(doc);
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await io.write(dst, doc);
let tris = 0;
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3;
console.log(`${dst}: ${(fs.statSync(dst).size / 1024).toFixed(0)} KB, ${tris} triangles, clips: ${doc.getRoot().listAnimations().map((a) => a.getName()).join(' ') || 'none'}`);
