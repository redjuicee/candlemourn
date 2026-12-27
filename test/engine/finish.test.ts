import test from 'node:test';
import assert from 'node:assert/strict';
import { CROSS, HEAT, HUE } from '../../src/engine/post/finish.ts';
import { Eye } from '../../src/engine/post/eye.ts';

/** `tone` in post/finish.ts, in plain numbers. */
const curve = (v: number) => { const x = v / 0.6; return Math.min(1, Math.max(0, (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.432951) + 0.238081))); };
const tone = (c: readonly number[]) => {
  const l0 = 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!, hot = 1 + HEAT * l0 * l0 / (l0 * l0 + 1.5), l = l0 * hot, k = CROSS[0] + CROSS[1] * l / (l + CROSS[2]);
  const x = c.map((v) => v * hot + (l - v * hot) * k), p = x.map(curve), top = Math.max(...x), low = Math.min(...x), a = Math.max(...p), b = Math.min(...p);
  return p.map((v, i) => v + ((x[i]! - low) / Math.max(top - low, 1e-5) * (a - b) + b - v) * HUE);
};
const hue = (c: readonly number[]) => { const top = Math.max(...c), low = Math.min(...c); return (60 * (c[1]! - c[2]!)) / Math.max(top - low, 1e-6); };

test('a flame goes from orange to yellow to white, and red stays red', () => {
  const flame = [1, 0.36, 0.08], red = [1, 0.08, 0.05], at = (c: number[], k: number) => tone(c.map((v) => v * k));
  let was = -1; for (const k of [0.1, 0.4, 1.2, 4, 12]) { const h = hue(at(flame, k)); assert.ok(h > was - 0.5 && h < 48, `${k}: hue ${h.toFixed(1)}, never lemon`); was = h; }
  assert.ok(Math.min(...at(flame, 40)) > 0.85, 'the hottest is white');
  for (const k of [0.1, 0.4, 1]) { const h = hue(at(red, k)), c = at(red, k); assert.ok(h < 14, `red at ${k} has hue ${h.toFixed(1)}`); assert.ok(c[1]! / c[0]! < 0.45, 'and is no salmon'); }
});
test('greys get lighter all the way, and the dark ones are what they were', () => {
  let was = -1; for (let k = 0.002; k < 60; k *= 1.2) { const v = tone([k, k, k])[1]!; assert.ok(v >= was); was = v; }
  for (const k of [0.01, 0.03, 0.08]) assert.ok(Math.abs(tone([k, k, k])[0]! / curve(k) - 1) < 0.25);
});
test('the eye takes turns with its two pixels, sees a new place at once and does nothing where it is not wanted', () => {
  const eye = new Eye() as unknown as { to: { rt: object }; before(dt: number): void; cut(): void; off: boolean; opens: { value: number }; learns: { value: number }; much: { value: number } };
  eye.before(1 / 60); const a = eye.to.rt; assert.equal(eye.opens.value, 1); assert.equal(eye.learns.value, 1);
  eye.before(1 / 60); assert.notEqual(eye.to.rt, a); assert.ok(eye.opens.value < 0.05 && eye.learns.value < 0.01); assert.ok(eye.much.value > 0);
  eye.before(0); assert.equal(eye.to.rt, a); assert.equal(eye.opens.value, 0);
  eye.cut(); eye.off = true; eye.before(1 / 60); assert.equal(eye.opens.value, 1); assert.equal(eye.much.value, 0);
});
