// Makes room in characters that are packed already: turns of bones as 16-bit numbers instead of floats, and no channel for a bone that
// only ever stays where it rests. Everything else is written back as it was read. tools/pack.mjs does the same for whatever is new.
// Usage: node tools/repack.mjs public/assets/char/*.glb      (a file that would not get smaller is left alone)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

/** Changes the animations of a document. Returns how many channels are gone. */
export function lighten(doc) {
  let gone = 0;
  for (const a of doc.getRoot().listAnimations()) for (const c of a.listChannels()) {
    const s = c.getSampler(), o = s.getOutput(), path = c.getTargetPath(), n = c.getTargetNode();
    const rest = path === 'rotation' ? n.getRotation() : path === 'translation' ? n.getTranslation() : null, e = [];
    let still = rest !== null;
    for (let i = 0; still && i < o.getCount(); i++) { o.getElement(i, e); const sign = path === 'rotation' && e[3] * rest[3] < 0 ? -1 : 1; for (let k = 0; k < rest.length; k++) if (Math.abs(e[k] * sign - rest[k]) > 2e-5) still = false; }
    // The first channel of a clip stays whatever it is: a clip has to be as long as it was.
    if (still && a.listChannels()[0] !== c) { c.dispose(); s.dispose(); gone++; continue; }
    if (path === 'rotation' && o.getArray() instanceof Float32Array) o.setArray(Int16Array.from(o.getArray(), (v) => Math.round(Math.max(-1, Math.min(1, v)) * 32767))).setNormalized(true);
  }
  // What a kit's stone reads its picture at may run past 0..1, so it stays a float; but nobody sees a millimetre of it, and round numbers pack to half.
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) for (const k of ['TEXCOORD_0', 'TEXCOORD_1']) { const a = p.getAttribute(k), v = a?.getArray(); if (v instanceof Float32Array) a.setArray(v.map((x) => Math.round(x * 1024) / 1024)); }
  return gone;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await MeshoptEncoder.ready; await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
  let before = 0, after = 0;
  for (const f of process.argv.slice(2)) {
    const doc = await io.read(f), was = fs.statSync(f).size; before += was;
    const long = (d) => d.getRoot().listAnimations().map((a) => Math.max(...a.listSamplers().map((s) => s.getInput().getArray().at(-1)))), had = long(doc), gone = lighten(doc);
    if (long(doc).some((t, i) => Math.abs(t - had[i]) > 1e-6)) throw new Error(`${f}: a clip changed its length`);
    await doc.transform(dedup(), prune({ keepAttributes: true, keepLeaves: true, keepSolidTextures: true }));
    doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
    const out = Buffer.from(await io.writeBinary(doc)); after += Math.min(was, out.length); if (out.length < was) fs.writeFileSync(f, out);
    console.log(`${f}: ${(was / 1024).toFixed(0)} to ${(out.length / 1024).toFixed(0)} KB, ${gone} channels gone`);
  }
  console.log(`${((before - after) / 1024).toFixed(0)} KB less`);
}
