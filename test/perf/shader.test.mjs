// Shader maths that test browsers forgive and real graphics cards turn into black pixels.
import assert from 'node:assert/strict';
import test from 'node:test';
import { scanShader } from './lib/shader.mjs';
import { accept, DEV, list, parse, reviewed, show } from './lib/source.mjs';

const scan = (body) => scanShader(parse('src/fixture.ts', `import { Fn, vec3, max, pow, sqrt, normalize, float, uv, smoothstep, normalWorld, div } from 'three/tsl';\n${body}`)).map((f) => f.code);

test('the check itself: finds unguarded maths', () => {
  assert.deepEqual(scan('const a = v.normalize();'), ['v.normalize()']);
  assert.deepEqual(scan('const a = pow(n.dot(l), 5);'), ['pow(n.dot(l), 5)']);
  assert.deepEqual(scan('const a = sqrt(float(1).sub(r));'), ['sqrt(float(1).sub(r))']);
  assert.deepEqual(scan('const len = v.length(); const a = v.div(len);'), ['v.div(len)']);
  assert.deepEqual(scan('const a = x.max(0).log();'), ['x.max(0).log()']);
  assert.deepEqual(scan('const a = smoothstep(1, 0.2, d);'), ['smoothstep(1, 0.2, d)']);
  assert.deepEqual(scan('const d = max(x, 0.1).toVar(); d.assign(y); const a = z.div(d);'), ['z.div(d)']);
});

test('the check itself: accepts guarded maths', () => {
  for (const ok of ['a.div(2)', 'a.div(v.length().max(0.001))', 'pow(n.dot(l).max(0), 5)', 'pow(x.saturate().oneMinus(), 5)', 'sqrt(v.dot(v))', 'a.div(v.dot(v).add(0.1))', 'normalize(vec3(p.x, 1, p.z))', 'normalWorld.normalize()', 'Math.sqrt(x)', 'a.div(b.mul(b).add(1))']) assert.deepEqual(scan(`const q = ${ok};`), [], ok);
  assert.deepEqual(scan('const R = 4; const a = x.div(R);'), []);
  assert.deepEqual(scan('const a = x.div(y); // shader-ok: y is the tile count, never zero'), []);
});

test('no shader divides by zero, normalizes nothing or takes the root of a negative', (t) => {
  const found = list('src').filter((f) => !DEV.test(f)).flatMap((f) => scanShader(parse(f))), ok = reviewed('shader');
  const bad = found.filter((f) => !accept(ok, f));
  t.diagnostic(`${found.length - bad.length} reviewed exceptions`);
  assert.equal(bad.length, 0, `${bad.length} unguarded:\n  ${bad.map(show).join('\n  ')}\nGuard it with max(x, small), or say why it is safe with "// shader-ok: why" on that line.`);
});
