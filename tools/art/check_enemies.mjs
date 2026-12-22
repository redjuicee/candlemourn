// Loads a packed character the way the game does and compares it with what Blender's side computed.
// Usage: node tools/art/check_enemies.mjs public/assets/char/x.glb tools/art/out/x.json
import fs from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

globalThis.self ??= globalThis;
const [, , file, expected] = process.argv;
const want = JSON.parse(fs.readFileSync(expected, 'utf8'));
const buf = fs.readFileSync(file);
await MeshoptDecoder.ready;
const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), '');
const meshes = [];
gltf.scene.traverse((o) => { if (o.isMesh) meshes.push(o); });
const fail = (m) => { console.error(`${file}: ${m}`); process.exit(1); };
if (meshes.length !== 1 || !meshes[0].isSkinnedMesh) fail('expected exactly one skinned mesh');
const mesh = meshes[0], g = mesh.geometry;
for (const [a, n] of [['position', 3], ['normal', 3], ['color', 4], ['uv', 2], ['uv1', 2], ['skinIndex', 4], ['skinWeight', 4]]) if (g.attributes[a]?.itemSize !== n) fail(`attribute ${a} is missing or has the wrong size`);
const w = g.attributes.skinWeight;
for (let i = 0; i < w.count; i++) if (w.getZ(i) > 0 || w.getW(i) > 0 || Math.abs(w.getX(i) + w.getY(i) - 1) > 0.01) fail(`vertex ${i} has more than two bones or does not add up`);
const mixer = new THREE.AnimationMixer(gltf.scene), p = new THREE.Vector3(), box = new THREE.Box3();
let worst = 0;
for (const [name, frames] of Object.entries(want)) {
  const clip = gltf.animations.find((a) => a.name === name);
  if (!clip) fail(`clip ${name} is missing`);
  mixer.stopAllAction();
  const act = mixer.clipAction(clip); act.loop = THREE.LoopOnce; act.clampWhenFinished = true; act.play();
  const n = Math.round(clip.duration * 30);
  [0, Math.floor((n + 1) / 2), n].forEach((f, k) => {
    act.reset().play(); mixer.setTime(0); act.time = Math.min(f / 30, clip.duration); mixer.update(0);
    gltf.scene.updateMatrixWorld(true); mesh.skeleton.update(); box.makeEmpty();
    for (let i = 0; i < g.attributes.position.count; i++) { mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld); box.expandByPoint(p); }
    const got = [...box.min.toArray(), ...box.max.toArray()];
    got.forEach((v, j) => { worst = Math.max(worst, Math.abs(v - frames[k][j])); });
  });
}
if (worst > 0.012) fail(`poses differ by ${(worst * 100).toFixed(1)} cm`);
console.log(`  checked in three.js: ${Object.keys(want).length} clips, ${mesh.skeleton.bones.length} bones, poses within ${(worst * 1000).toFixed(1)} mm`);
