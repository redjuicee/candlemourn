/** What surfaces tell the passes after them (engine/post/gloss.ts), and what those passes may cost. */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
import { QUALITY } from '../../src/engine/quality.ts';

const root = new URL('../../', import.meta.url).pathname, read = (f: string) => fs.readFileSync(path.join(root, f), 'utf8');

/** The same sums as the shader's, for one value of its dice. */
const steps = (v: number, most: number, d: number) => Math.min(most, Math.floor(Math.max(0, Math.min(1, v)) * most + d));
const face = (v: number) => (v < 0 ? -1 : 1);
function there(n: readonly number[]): [number, number] { const s = Math.abs(n[0]!) + Math.abs(n[1]!) + Math.abs(n[2]!), x = n[0]! / s, y = n[1]! / s, o = n[2]! < 0 ? [(1 - Math.abs(y)) * face(x), (1 - Math.abs(x)) * face(y)] : [x, y]; return [Math.round((o[0]! * 0.5 + 0.5) * 255), Math.round((o[1]! * 0.5 + 0.5) * 255)]; }
function back([a, b]: [number, number]) { const x = (a / 255) * 2 - 1, y = (b / 255) * 2 - 1, z = 1 - Math.abs(x) - Math.abs(y), t = Math.max(0, -z), n = [x - face(x) * t, y - face(y) * t, z], l = Math.hypot(...n); return n.map((v) => v / l); }

test('a direction comes back out of two bytes within a degree', () => {
  for (let i = 0; i < 400; i++) { const z = 1 - (2 * i + 1) / 400, r = Math.sqrt(1 - z * z), a = i * 2.39996, n = [r * Math.cos(a), r * Math.sin(a), z], m = back(there(n)), cos = n.reduce((s, v, k) => s + v * m[k]!, 0); assert.ok(Math.acos(Math.min(1, cos)) < Math.PI / 180, `${n} came back as ${m}`); }
});
test('dice between two steps have the number itself on the average', () => {
  for (const [v, most] of [[0.13, 31], [0.5, 15], [0.777, 14], [1, 7], [0, 15]] as const) { let s = 0; for (let k = 0; k < 256; k++) s += steps(v, most, k / 256) / most; assert.ok(Math.abs(s / 256 - v) < 0.004, `${v}: ${s / 256}`); }
});
test('the low tier has none of it, and high asks no less than medium', () => {
  const { low, medium, high } = QUALITY; assert.deepEqual([low.ao, low.aoSteps, low.contactSteps, low.glossSteps], [false, 0, 0, 0]);
  for (const k of ['aoSteps', 'contactSteps', 'glossSteps'] as const) { assert.ok(medium[k] > 0 && high[k] >= medium[k], k); }
  // Readings of the depth at half the size, both slices, both sides, three rays: no more than 16 to a pixel of the picture.
  assert.ok((high.aoSteps * 4 + high.contactSteps * 3) / 4 <= 16);
});
test('floors that people walk on in halls have their coat, and whoever brings a whole shader of their own to the water tells what it is', () => {
  for (const f of ['hallfloor', 'weirfloor', 'schoolfloor', 'housefloor', 'dungeon']) assert.match(read(`src/engine/${f}.ts`), /userData\['coat'\] = coated\(/, f);
  assert.match(read('src/engine/water.ts'), /gloss: told/);
});
