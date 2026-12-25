// How a model travels (src/engine/squeeze.ts): every one of ours comes out as it went in, and small.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import zlib from 'node:zlib';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { squeeze, unsqueeze } from '../../src/engine/squeeze.ts';
import { alike, roundingOf } from '../../tools/squeezed.mjs';

const DIR = 'public/assets';
test('every model comes out of the packing as it went in, and a third smaller than before', async () => {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }), files = fs.readdirSync(DIR, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.glb'));
  let was = 0, now = 0;
  assert.ok(files.length > 40);
  for (const f of files) {
    const b = fs.readFileSync(`${DIR}/${f}`), doc = await io.readBinary(b); for (const e of doc.getRoot().listExtensionsUsed()) if (e.extensionName === 'EXT_meshopt_compression') e.dispose();
    const plain = await io.writeBinary(doc), { rounding } = roundingOf(plain), small = squeeze(plain, rounding);
    assert.ok(alike(plain, new Uint8Array(unsqueeze(small.slice().buffer)), rounding), `${f} is another one`);
    was += zlib.gzipSync(b).length; now += zlib.gzipSync(small).length;
  }
  assert.ok(now < was * 0.72, `${(now / was).toFixed(2)} of what they were`);
});
