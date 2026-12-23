import test from 'node:test';
import assert from 'node:assert/strict';
import { Feet } from '../../src/engine/feet.ts';

// The page's own measures, which `ui/dom.ts` asks for when it is loaded.
Object.assign(globalThis, { innerWidth: 1920, innerHeight: 1080 });
const { num } = await import('../../src/ui/dom.ts');

const read = (f: Feet, x: number, z: number) => { const d = f.tex.image.data as Uint8Array; return d[Math.floor(z * 4) * 160 + Math.floor(x * 4)]!; };
test('it is dark under a body, the more the closer, and nowhere else; the rim of the sheet stays white', () => {
  const f = new Feet();
  f.begin(20, 20); f.at.set([20, 0, 20, 1, 0.9]); f.put(); f.at.set([0.2, 0, 20, 1, 0.9]); f.put(); f.end();
  assert.ok(read(f, 20, 20) < 50); assert.ok(read(f, 20.6, 20) > read(f, 20, 20)); assert.equal(read(f, 22, 20), 255);
  for (let i = 0; i < 40; i++) assert.equal(read(f, 0, i), 255);
  // Two who stand close share their dark and it never turns round to light; somebody in the air has less of it.
  f.begin(20, 20); for (let i = 0; i < 30; i++) { f.at.set([20, 0, 20, 1, 0.9]); f.put(); } assert.ok(read(f, 20, 20) < 5);
  f.begin(20, 20); f.at.set([20, 1.2, 20, 1, 0.9]); f.put(); assert.ok(read(f, 20, 20) > 160);
});
test('numbers are written as they are, small and large, one after another', () => {
  for (const n of [0, 7, 1023, 1024, 1536, 1024, 9000, 9512, 9000, 999999]) assert.equal(num(n), String(n));
  assert.equal(num(-3), '0'); assert.equal(num(12.6), '13'); assert.equal(num(5e7), '999999');
});
