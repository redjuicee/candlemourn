import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, PerspectiveCamera, Vector4 } from 'three/webgpu';
import { CUT, Eyes, LEAP, MOST, DRAWN, HERO, MOST_PIXELS, NEW, packWay, rowBefore, SHIFTS, shutter, trust, TURNS, unpackWay } from '../../src/engine/temporal.ts';

const W = 1920, H = 1080;
const looking = (x = 0, z = 0) => { const c = new PerspectiveCamera(32, W / H, 4.5, 64); c.position.set(x + 7.4, 14.3, z + 7.4); c.lookAt(x, 0.9, z); c.updateMatrixWorld(); return c; };
/** Where a place in the world is in the picture, in pixels, x to the right and y down. */
const seen = (m: Matrix4, x: number, y: number, z: number): [number, number] => { const v = new Vector4(x, y, z, 1).applyMatrix4(m); return [(v.x / v.w * 0.5 + 0.5) * W, (0.5 - v.y / v.w * 0.5) * H]; };
const close = (a: number, b: number, by: number, what: string) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} and ${b}`);

test('the shifts lie inside a pixel, are all different and lean to no side', () => {
  let x = 0, y = 0; const all = new Set<string>();
  for (let i = 0; i < TURNS; i++) { const a = SHIFTS[i * 2]!, b = SHIFTS[i * 2 + 1]!; x += a; y += b; assert.ok(Math.abs(a) < 0.56 && Math.abs(b) < 0.56); all.add(`${a.toFixed(4)},${b.toFixed(4)}`); }
  close(x, 0, 1e-5, 'x'); close(y, 0, 1e-5, 'y'); assert.equal(all.size, TURNS);
});

test('nothing is kept after a cut, more with each picture, never all of it; a still picture is finished after one round', () => {
  assert.equal(trust(0, false), 0); assert.equal(trust(0, true), 0);
  for (let n = 1; n < 40; n++) { assert.ok(trust(n, false) >= trust(n - 1, false)); assert.ok(trust(n, false) <= MOST); }
  // All pictures of a still one count alike.
  let first = 1; for (let n = 1; n < TURNS; n++) first *= trust(n, true); close(first, 1 / TURNS, 1e-9, 'the first of sixteen');
  assert.equal(trust(TURNS, true), 1);
});

test('a streak is as long at 30 pictures a second as at 144', () => {
  for (const hz of [30, 60, 90, 144]) close(shutter(1 / hz) * (600 / hz), 0.35 * 10, 1e-9, `${hz}`);
  assert.equal(shutter(0), 0); assert.ok(shutter(1e-6) <= 2);
});

test('the camera is shifted by exactly what it says, and is put back', () => {
  const c = looking(), e = new Eyes(), clean = c.projectionMatrix.clone(), m = new Matrix4(), v = new Matrix4();
  for (let i = 0; i < TURNS; i++) {
    e.open(c, W, H, W, H);
    v.copy(c.matrixWorld).invert(); const a = seen(m.multiplyMatrices(clean, v), 1, 0.5, -2), b = seen(m.multiplyMatrices(c.projectionMatrix, v), 1, 0.5, -2);
    close(b[0] - a[0], e.shift.value.x, 1e-3, 'right'); close(b[1] - a[1], e.shift.value.y, 1e-3, 'down');
    e.shut(c); e.done(); assert.deepEqual(c.projectionMatrix.elements, clean.elements);
  }
});

test('what stands still before a camera that stands still has gone no way', () => {
  const c = looking(), e = new Eyes();
  for (let i = 0; i < 5; i++) { e.open(c, W, H, W, H); e.shut(c); e.done(); }
  for (const [x, y, z] of [[0, 0, 0], [3, 1.8, -4], [-6, 0.2, 2]] as const) { const a = seen(e.now.value, x, y, z), b = seen(e.was.value, x, y, z); close(a[0], b[0], 1e-9, 'x'); close(a[1], b[1], 1e-9, 'y'); }
  close(e.pan.value.length(), 0, 1e-3, 'the floor');
});

test('from a depth and the two cameras: where a place on the floor was', () => {
  const e = new Eyes(), one = looking(), two = looking(0.12, -0.05), m = new Matrix4();
  e.open(one, W, H, W, H); e.shut(one); e.done(); e.open(two, W, H, W, H); e.shut(two);
  const at = new Vector4(2, 0, 1, 1), view = at.clone().applyMatrix4(m.copy(two.matrixWorld).invert()), clip = view.applyMatrix4(e.back.value), was = seen(e.was.value, 2, 0, 1);
  close((clip.x / clip.w * 0.5 + 0.5) * W, was[0], 1e-3, 'x'); close((0.5 - clip.y / clip.w * 0.5) * H, was[1], 1e-3, 'y');
  // The floor in the middle of the picture goes the way the whole picture is said to go.
  const now = seen(e.now.value, 0, 0, 0), then = seen(e.was.value, 0, 0, 0);
  close(e.pan.value.x, now[0] - then[0], 0.6, 'across'); close(e.pan.value.y, now[1] - then[1], 0.6, 'down'); assert.ok(e.pan.value.length() > 5);
});

test('a door is a cut, a step is not', () => {
  const e = new Eyes(); let c = looking(); for (let i = 0; i < 4; i++) { e.open(c, W, H, W, H); e.shut(c); e.done(); }
  c = looking(0.4); e.open(c, W, H, W, H); assert.ok(e.old.value > 0.5); e.shut(c); e.done();
  c = looking(0.4 + CUT * 1.1); e.open(c, W, H, W, H); assert.equal(e.old.value, 0); assert.deepEqual(e.was.value.elements, e.now.value.elements);
});

test('a still picture is added up as long as nothing moves, and begins again when the eye does', () => {
  const e = new Eyes(); e.still = true; let c = looking(); e.cut();
  for (let i = 0; i <= TURNS; i++) { e.open(c, W, H, W, H); if (i > 0) assert.equal(e.held.value, 1); close(e.shift.value.x, SHIFTS[(i % TURNS) * 2]!, 1e-6, 'its own shift'); e.shut(c); e.done(); }
  assert.equal(e.old.value, 1);
  c = looking(0.02); e.open(c, W, H, W, H); assert.equal(e.held.value, 0); assert.ok(e.old.value < 0.8);
});

test('whose last pose is asked for', () => {
  assert.equal(rowBefore(7, 1234, 1234, 0.01), 7);
  assert.equal(rowBefore(-1, 1234, 1234, 0), -1, 'not in the last picture');
  assert.equal(rowBefore(7, 1234, 3282, 0), -1, 'somebody else with the same number');
  assert.equal(rowBefore(7, 1234, 1234, (LEAP * 1.1) ** 2), -1, 'set down somewhere else');
});

test('a way is right to a small part of a pixel after two half floats, and says who it is', () => {
  const half = (x: number) => { const e = Math.floor(Math.log2(Math.abs(x))), s = 2 ** (e - 10); return Math.round(x / s) * s; };
  assert.equal(unpackWay(half(packWay(0))), 0, 'standing still is exactly nought');
  for (const v of [0.05, 0.4, 1, 3.7, 8, 20, 59]) for (const s of [1, -1]) { close(unpackWay(half(packWay(v * s))), v * s, 0.005 + 0.03 * Math.sqrt(v), `${v * s}`); const hers = half(packWay(v * s) + HERO); assert.ok(hers > HERO && hers < NEW / 2); assert.ok(packWay(v * s) <= HERO, 'nobody else is taken for her'); }
  assert.ok(packWay(-MOST_PIXELS * 9) >= DRAWN / 2, 'and whoever is drawn at all is seen to be');
});
