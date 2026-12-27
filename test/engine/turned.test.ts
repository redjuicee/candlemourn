// What moves by itself in a place: drawn once more for its way while it does, and not otherwise (engine/post/turned.ts, `swaying` in engine/pipeline.ts).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { BoxGeometry, Matrix4, NodeMaterial, Scene, type Mesh } from 'three/webgpu';
import type { Pipeline } from '../../src/engine/pipeline.ts';
import { Turned } from '../../src/engine/post/turned.ts';

test('a gate has a way only while it moves, from where it was to where it is', () => {
  const moving = new Scene(), t = new Turned({ moving, trail: () => new NodeMaterial() } as unknown as Pipeline, 'gate', new BoxGeometry(), 2), mesh = moving.children[0] as Mesh, M = new Float32Array(32), m = new Matrix4();
  const show = () => { t.begin(); t.put(0, M, 0); t.put(1, M, 16); t.end(); }, data = (t as unknown as { data: Float32Array }).data;
  m.makeTranslation(3, 0, 5).toArray(M, 0); m.makeTranslation(-3, 0, 5).toArray(M, 16);
  show(); assert.equal(mesh.visible, false, 'the first time says nothing'); show(); assert.equal(mesh.visible, false);
  M[16 + 13] = 0.5; show(); assert.equal(mesh.visible, true); assert.equal((mesh.geometry as unknown as { instanceCount: number }).instanceCount, 1);
  // Three rows as it is, three as it was: x and y of where it stands.
  assert.equal(data[3], -3); assert.equal(data[7], 0.5); assert.equal(data[15], -3); assert.equal(data[19], 0);
  show(); assert.equal(mesh.visible, false, 'it stands again'); t.dispose(); assert.equal(moving.children.length, 0);
});

test('what sways says so in the alpha with less than any wet floor is worth', () => {
  const s = fs.readFileSync('src/engine/pipeline.ts', 'utf8'), sways = Number(/SWAYS = ([\d.]+)/.exec(s)![1]);
  // Half a float has steps of a thousandth just over 1: eight of them say how far up. Water begins at 1.01 (the mirror) and 1.02 (what is gathered less of).
  assert.ok(sways >= 0.007 && sways < 0.01);
});
