// The speed test must not call something a pass that is not one.
import assert from 'node:assert/strict';
import test from 'node:test';
import { grid, onTimeUpTo, oneLine, report, summarise, table, type Raw } from '../../src/engine/verdict.ts';

const fill = (n: number, v: number | ((i: number) => number)) => Array.from({ length: n }, (_, i) => (typeof v === 'number' ? v : v(i)));
const raw = (o: Partial<Raw> = {}, n = 1800): Raw => ({ ms: fill(n, (i) => 16.67 + (i % 2 ? 0.4 : -0.4)), cpu: fill(n, 4), gpu: fill(n, (i) => (i % 2 ? 11 : -1)), scale: fill(n, 0.9), enemies: fill(n, 60.4), seen: fill(n, 60.2), frames: n, tier: 'high', adapter: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Laptop GPU Direct3D11)', backend: 'WebGPU', software: false, width: 1920, height: 1080, inW: 1920, inH: 1080, hz: 60, calls: 200, triangles: 9e5, memory: 4e8, characters: 61, skills: 50, skillKinds: 7, interrupted: false, ...o });
const missed = (o: Partial<Raw>) => summarise(raw(o)).checks.filter((c) => !c.ok).map((c) => c.name);

test('a steady 60 fps on the target card passes with nothing to add', () => {
  const s = summarise(raw());
  assert.equal(s.verdict, 'pass'); assert.deepEqual(s.notes, []); assert.equal(s.workShare, 1); assert.equal(Math.round(s.gpu!.p95), 11);
});
test('each broken promise is named', () => {
  assert.deepEqual(missed({ gpu: fill(1800, (i) => (i % 10 === 0 ? 19 : 11)) }), ['work of a frame (CPU or GPU)']);
  assert.deepEqual(missed({ ms: fill(1800, (i) => (i === 900 ? 33.4 : 16.7)) }), ['frames over 33 ms']);
  assert.deepEqual(missed({ ms: fill(1800, (i) => (i % 10 === 0 ? 25 : 16.7)) }), ['frames in time for 60 fps']);
  assert.deepEqual(missed({ cpu: fill(1800, 18) }), ['work of a frame (CPU or GPU)']);
  assert.deepEqual(missed({ enemies: fill(1800, 59) }), ['living enemies']); assert.equal(summarise(raw({ enemies: fill(1800, 30) })).verdict, 'fail');
  assert.deepEqual(missed({ seen: fill(1800, 44) }), ['enemies in the picture']); assert.equal(summarise(raw({ seen: fill(1800, 44) })).verdict, 'fail');
  const few = summarise(raw({ seen: fill(1800, 52) })); assert.equal(few.verdict, 'pass'); assert.match(report(few), /FEWER THAN 60 IN VIEW \(52 on average\)/);
  assert.deepEqual(missed({ calls: 300, triangles: 1.6e6, memory: 1.2e9 }), ['draw calls', 'triangles', 'GPU memory (estimate)']);
  assert.match(report(summarise(raw({ calls: 340 }))), /FAILED[\s\S]*Missed: draw calls, 340 \(limit under 300\)/);
});
test('a run that was not the test is neither a pass nor a fail', () => {
  for (const o of [{ software: true, adapter: 'SwiftShader' }, { skillKinds: 2 }, { skillKinds: 6 }, { interrupted: true }, { hz: 30 }]) { const s = summarise(raw(o)); assert.equal(s.verdict, 'invalid', JSON.stringify(Object.keys(o))); assert.ok(s.notes.length > 0); }
  assert.ok(!summarise(raw({ software: true })).checks.some((c) => /frame/.test(c.name)), 'times from a software renderer must not be judged');
});
test('says what a pass does not prove', () => {
  const notes = (o: Partial<Raw>) => summarise(raw(o)).notes.join(' ');
  assert.match(notes({ adapter: 'NVIDIA GeForce RTX 4080' }), /another card/);
  assert.match(notes({ width: 1280, height: 720 }), /smaller than 1920x1080/);
  assert.match(notes({ gpu: fill(1800, -1) }), /no GPU times/);
  assert.match(notes({ scale: fill(1800, 0.55) }), /55%/);
  assert.match(report(summarise(raw({ scale: fill(1800, 0.8) }))), /ONLY AT A REDUCED RENDER SCALE \(80%/);
  assert.match(report(summarise(raw({ scale: fill(1800, 1) }))), /: PASSED\n/);
});
test('the table lines the tiers up', () => {
  const t = table([summarise(raw({ tier: 'low' })), summarise(raw({ tier: 'medium' })), summarise(raw({ tier: 'high', calls: 400 }))]);
  assert.match(t, /low\s+medium\s+high/); assert.match(t, /high missed: draw calls/);
});
test('one line says where, who, how long and how many were dropped', () => {
  const ms = fill(1200, (i) => (i === 601 ? 50 : 16.67)), s = summarise(raw({ place: 'weir', who: 'ringer', ms, cpu: fill(1200, (i) => (i === 600 ? 3 : 4)) }, 1200));
  assert.equal(s.dropped, 2); assert.ok(Math.abs(s.longest.at - 10) < 0.02, String(s.longest.at)); assert.equal(s.longest.cpu, 3, 'the work is that of the frame the interval was spent on');
  assert.match(oneLine(s), /^weir, ringer, high: average 16\.7, 95% 16\.7, 99% 16\.7, longest 50\.0 ms \(10\.0 s in, 3\.0 ms of it the game's\), 99\.9% in 16\.7 ms, 1 over 33, 2 of 1201 dropped, scale 90% \(lowest 90%\), \d+ draws, \d\.\d\d M triangles$/);
  assert.match(oneLine(summarise(raw({ software: true }))), /NO GRAPHICS CARD/);
  assert.equal(summarise(raw({ ms: fill(1800, 6.06) })).dropped, 0, 'a fast screen drops nothing');
});
test('the big table has a line for each place and class and says whose limits were missed', () => {
  const all = ['abbey', 'weir'].flatMap((place) => ['mourner', 'teller'].map((who) => summarise(raw({ place, who, triangles: place === 'weir' && who === 'teller' ? 1.6e6 : 9e5 })))), t = grid(all, 15);
  assert.match(t, /4 of 15, stopped early/); assert.equal(t.split('\n').filter((l) => /^(abbey|weir) +(mourner|teller) /.test(l)).length, 4);
  assert.match(grid([summarise(raw({ probe: 2.2 }))]), /On a first visit: measured at 2\.20 ms, which gives the medium tier/); assert.match(report(summarise(raw({ probe: 0.8 }))), /first visit +measured at 0\.80 ms, which gives the high tier/);
  assert.match(t, /! triangles: the limit is under 1\.5 M \(weir teller\)/); assert.ok(!/undefined|NaN/.test(t), t);
});
test('a fast screen is judged by the contract, not by its own refreshes', () => {
  assert.equal(onTimeUpTo(60), 17.7); assert.equal(onTimeUpTo(0), 17.7);
  assert.ok(Math.abs(onTimeUpTo(144) - 21.83) < 0.01); assert.ok(Math.abs(onTimeUpTo(165) - 19.18) < 0.01); assert.ok(onTimeUpTo(120) < 17.8 && onTimeUpTo(240) < 17.8);
  // 14 ms of work in a fifth of the frames: shown at the third refresh of 144 Hz, and in time on a screen of 60.
  const beat = 1000 / 144, slow = (work: number, hz = 144): Partial<Raw> => ({ hz, ms: fill(1800, (i) => (i % 5 === 0 ? 3 * beat : 2 * beat)), gpu: fill(1800, (i) => (i % 5 === 4 ? work : 9)) });
  assert.equal(summarise(raw(slow(14))).onTime, 1); assert.equal(summarise(raw(slow(14))).verdict, 'pass');
  // Work that did not fit is late on every screen, and so is a long interval when nobody knows the work or the game had no part in it.
  assert.deepEqual(missed(slow(18)), ['work of a frame (CPU or GPU)', 'frames in time for 60 fps']);
  assert.deepEqual(missed({ ...slow(14), gpu: fill(1800, -1) }), ['frames in time for 60 fps']);
  assert.deepEqual(missed({ hz: 144, ms: fill(1800, (i) => (i % 10 === 0 ? 4 * beat : beat)) }), ['frames in time for 60 fps']);
  // Pictures at half the screen's rate are no failure, one of 35 ms is, on a fast screen too.
  assert.equal(summarise(raw({ hz: 165, ms: fill(1800, 12.12) })).verdict, 'pass');
  assert.deepEqual(missed({ hz: 144, ms: fill(1800, (i) => (i === 7 ? 5 * beat : beat)) }), ['frames over 33 ms']);
});
test('both numbers of the contract stand in every form of the result', () => {
  const ms = fill(1800, (i) => (i === 900 ? 40 : i % 50 === 0 ? 25 : 8)), s = summarise(raw({ ms, hz: 120 }));
  assert.match(report(s), /the contract +98\.0% of frames in time for 60 fps, 16\.7 ms \(at least 95%\), 1 of 1799 over 33 ms \(none\)/);
  const g = grid([s, summarise(raw({ who: 'teller' }))]); assert.match(g, /in 16\.7 +over 33/); assert.match(g, /abbey +mourner +98\.0% +1 /); assert.match(g, /Kept 60 frames a second, by both numbers: 1 of 2\. Kept every limit: 1 of 2\./);
  assert.match(table([s]), /in time for 60 +98\.0%/);
});
