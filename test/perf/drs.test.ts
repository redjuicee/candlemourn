// Dynamic resolution against a simple model of a graphics card and a screen.
import assert from 'node:assert/strict';
import test from 'node:test';
import { DynamicResolution } from '../../src/engine/drs.ts';
import { GPU_TARGET_MS } from '../../src/engine/quality.ts';

interface Setup { hz: number; timer: boolean; /** GPU ms at full scale at a time in seconds */ load(t: number): number; seconds: number; noise?: number; cpu?(t: number): number; min?: number; fixed?: number; onFrame?(t: number, d: DynamicResolution): void }
const FIXED = 3;

/**
 * One frame may wait on the GPU while the next is being prepared, as browsers do. The interval a page
 * sees is the time between two refreshes at which the picture changed. Times arrive three frames late.
 */
function play(s: Setup) {
  const d = new DynamicResolution(s.min ?? 0.5), tick = 1000 / s.hz, fixed = s.fixed ?? FIXED;
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  let now = 0, gpuFree = 0;
  const waiting: [ms: number, scale: number][] = [], out: { t: number; ms: number; scale: number; gpu: number }[] = [];
  while (now < s.seconds * 1000) {
    const t = now / 1000, cpu = s.cpu?.(t) ?? 3, gpu = (fixed + (s.load(t) - fixed) * d.scale ** 2) * (1 + (s.noise ?? 0) * rnd());
    // The next frame starts on the first refresh after this one is prepared and the one before it is drawn.
    const go = Math.max(now + cpu, gpuFree);
    gpuFree = go + gpu;
    const next = Math.max(tick, Math.ceil((go - now - 0.2) / tick) * tick);
    out.push({ t, ms: next, scale: d.scale, gpu });
    waiting.push([gpu, d.scale]);
    now += next;
    // A page's clock is not exact.
    if (s.timer && waiting.length > 3) { const [ms, scale] = waiting.shift()!; d.onGpuTime(ms, scale); }
    d.update(next + 0.4 * rnd(), cpu);
    s.onFrame?.(t, d);
  }
  return { d, out, late: (from: number, to = Infinity) => out.filter((f) => f.t >= from && f.t < to && f.ms > 17.5).length, at: (t: number) => out.find((f) => f.t >= t)!.scale };
}
const jump = (at: number, a: number, b: number) => (t: number) => (t < at ? a : b);
/** Scale at which a load meets the target. */
const ideal = (ms: number, target = GPU_TARGET_MS) => Math.sqrt((target - FIXED) / (ms - FIXED));

for (const hz of [60, 120, 144]) {
  test(`with a timer at ${hz} Hz: a sudden load costs few frames, does not overshoot, and lets go again`, () => {
    const r = play({ hz, timer: true, load: (t) => (t < 4 ? 9 : t < 14 ? 22 : 9), seconds: 40 });
    assert.equal(r.late(0, 4), 0);
    assert.ok(r.late(4, 14) <= 5, `${r.late(4, 14)} late frames`);
    assert.equal(r.late(5, 14), 0, 'late after the first second');
    const low = Math.min(...r.out.map((f) => f.scale)), want = ideal(22);
    assert.ok(low > want - 0.04, `fell to ${low.toFixed(2)}, ${want.toFixed(2)} was enough`);
    assert.ok(r.at(13) > want - 0.04 && r.at(13) < want + 0.02, `settled at ${r.at(13).toFixed(2)}, not ${want.toFixed(2)}`);
    assert.equal(r.d.scale, 1, 'did not climb back');
  });

  test(`without a timer at ${hz} Hz: a sudden load is dealt with and the scale does not swing`, () => {
    const r = play({ hz, timer: false, load: jump(4, 9, 22), seconds: 124 });
    assert.equal(r.late(0, 4), 0);
    assert.ok(r.late(4, 6) <= 12, `${r.late(4, 6)} late frames at the change`);
    // Trying for room costs a frame now and then, less and less often.
    assert.ok(r.late(6, 64) <= 5, `${r.late(6, 64)} late frames in the first minute`);
    assert.ok(r.late(64) <= 3, `${r.late(64)} late frames in the second minute`);
    assert.ok(r.at(120) > ideal(22) - 0.06, `stuck at ${r.at(120).toFixed(2)}`);
  });

  test(`without a timer at ${hz} Hz: climbs back when the load is gone`, () => {
    const r = play({ hz, timer: false, load: (t) => (t > 4 && t < 10 ? 24 : 7), seconds: 60 });
    assert.equal(r.d.scale, 1);
  });

  test(`a card with plenty of room at ${hz} Hz is left alone`, () => {
    for (const timer of [true, false]) { const r = play({ hz, timer, load: () => 8, seconds: 20, noise: 0.15 }); assert.equal(Math.min(...r.out.map((f) => f.scale)), 1); assert.equal(r.late(0), 0); }
  });
}

test('noisy timings settle without swinging', () => {
  const r = play({ hz: 60, timer: true, load: () => 18, seconds: 40, noise: 0.12 }), tail = r.out.filter((f) => f.t > 10);
  const lo = Math.min(...tail.map((f) => f.scale)), hi = Math.max(...tail.map((f) => f.scale));
  assert.ok(hi - lo < 0.12, `swings between ${lo.toFixed(2)} and ${hi.toFixed(2)}`);
  assert.ok(r.late(10) === 0, `${r.late(10)} late frames`);
});

test('a load that comes back every four seconds is not walked into each time', () => {
  const pulse = (t: number) => (t % 4 < 0.6 ? 24 : 10);
  const r = play({ hz: 60, timer: true, load: pulse, seconds: 60 });
  assert.ok(r.late(20) <= 8, `${r.late(20)} late frames in ten later pulses`);
});

test('a slow main thread is not answered with a blurred picture', () => {
  for (const timer of [true, false]) { const r = play({ hz: 60, timer, load: () => 6, cpu: () => 22, seconds: 10 }); assert.equal(r.d.scale, 1); }
});

test('one long pause, as from a hidden tab, changes nothing', () => {
  const d = new DynamicResolution(0.5);
  for (let i = 0; i < 200; i++) d.update(i === 100 ? 4000 : 16.7, 3);
  assert.equal(d.scale, 1);
  for (let i = 0; i < 200; i++) d.update(i === 100 ? 33.4 : 16.7, 3);
  assert.equal(d.scale, 1, 'one missed refresh by itself is not a load');
});

test('when the timer stops answering, the intervals take over', () => {
  const d = new DynamicResolution(0.5);
  for (let i = 0; i < 60; i++) { d.onGpuTime(9); d.update(16.7, 3); }
  for (let i = 0; i < 200; i++) d.update(33.3, 3);
  assert.ok(d.scale < 0.8);
});

test('stays between its limits and never becomes anything but a number', () => {
  const r = play({ hz: 60, timer: true, load: () => 90, seconds: 10, min: 0.55 });
  assert.ok(Math.abs(r.d.scale - 0.55) < 1e-9);
  assert.ok(r.out.every((f) => f.scale >= 0.55 && f.scale <= 1));
});
