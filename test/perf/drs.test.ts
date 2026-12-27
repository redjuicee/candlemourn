// Dynamic resolution against a simple model of a graphics card and a screen.
import assert from 'node:assert/strict';
import test from 'node:test';
import { DynamicResolution, FIXED } from '../../src/engine/drs.ts';
import { EASY, EASY_FOR, GPU_TARGET_MS, hasRoom, lostCard, moreProbing, remembered, tierFromProbe, tooMuch } from '../../src/engine/quality.ts';

interface Setup { hz: number; timer: boolean; /** GPU ms at full scale at a time in seconds */ load(t: number): number; seconds: number; noise?: number; cpu?(t: number): number; min?: number; /** milliseconds of it that stay whatever the scale; without it a share of the whole, `part` */ fixed?: number; part?: number; onFrame?(t: number, d: DynamicResolution): void; /** The screen's refresh rate changes, as with a battery saver. */ rate?(t: number): number; /** Share of frames that come a refresh late for a reason that is not the card. */ stray?: number }

/**
 * One frame may wait on the GPU while the next is being prepared, as browsers do. The interval a page
 * sees is the time between two refreshes at which the picture changed. Times arrive three frames late.
 */
function play(s: Setup) {
  const d = new DynamicResolution(s.min ?? 0.5), part = s.part ?? FIXED;
  d.idle = 1000 / s.hz;
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  let now = 0, gpuFree = 0;
  const waiting: [ms: number, scale: number][] = [], out: { t: number; ms: number; scale: number; gpu: number }[] = [];
  while (now < s.seconds * 1000) {
    const t = now / 1000, tick = 1000 / (s.rate?.(t) ?? s.hz), cpu = s.cpu?.(t) ?? 3, whole = s.load(t), fixed = s.fixed ?? whole * part, gpu = (fixed + (whole - fixed) * d.scale ** 2) * (1 + (s.noise ?? 0) * rnd());
    // The next frame starts on the first refresh after this one is prepared and the one before it is drawn.
    const go = Math.max(now + cpu, gpuFree);
    gpuFree = go + gpu;
    const next = Math.max(tick, Math.ceil((go - now - 0.2) / tick) * tick) + (s.stray && (rnd() + 1) / 2 < s.stray ? tick : 0);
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
const ideal = (ms: number, target = GPU_TARGET_MS) => Math.sqrt((target / ms - FIXED) / (1 - FIXED));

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

test('a card whose fixed share is another one than was reckoned with is met all the same', () => {
  for (const part of [0.08, 0.32]) for (const timer of [true, false]) {
    const r = play({ hz: 60, timer, part, load: (t) => (t < 4 ? 9 : 19), seconds: 90 }), want = Math.sqrt((GPU_TARGET_MS / 19 - part) / (1 - part));
    assert.ok(r.late(10, 90) <= 16, `${r.late(10, 90)} late frames with ${part}, ${timer}`); assert.ok(r.at(85) > want - 0.07 && r.at(85) < want + 0.22, `${r.at(85).toFixed(2)} for ${want.toFixed(2)} with ${part}, ${timer}`);
  }
});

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
  // A load that a lower scale can hold. (33 ms whatever the scale is a 30 Hz screen, tested below.)
  for (let i = 0; i < 200; i++) d.update(d.scale > 0.8 ? 33.3 : 16.7, 3);
  assert.ok(d.scale <= 0.8);
});

test('stays between its limits and never becomes anything but a number', () => {
  const r = play({ hz: 60, timer: true, load: () => 90, seconds: 10, min: 0.55 });
  assert.ok(Math.abs(r.d.scale - 0.55) < 1e-9);
  assert.ok(r.out.every((f) => f.scale >= 0.55 && f.scale <= 1));
});

/** Seconds of play at less than `below` of the full size, and the most the card was ever thought to drown. */
const blurred = (r: ReturnType<typeof play>, from = 0, below = 0.98) => r.out.filter((f) => f.t >= from && f.scale < below).reduce((a, f) => a + f.ms / 1000, 0);

for (const hz of [30, 50, 60, 75, 120, 144, 165]) for (const timer of [true, false]) {
  test(`a screen of ${hz} Hz ${timer ? 'with' : 'without'} GPU times is not taken for a slow card`, () => {
    let drowned = 0;
    const r = play({ hz, timer, load: () => 9, seconds: 120, noise: 0.1, onFrame: (_, d) => { drowned = Math.max(drowned, d.drowned); } });
    assert.equal(r.d.scale, 1);
    assert.ok(blurred(r) < 2.5, `blurred for ${blurred(r).toFixed(1)} s`); assert.equal(blurred(r, 4), 0, 'blurred again later');
    assert.ok(drowned < 3, `${drowned.toFixed(1)} s towards writing the tier off`);
  });
  test(`a card far too slow at ${hz} Hz ${timer ? 'with' : 'without'} GPU times is found out`, () => {
    let looks = 0, at = 0;
    play({ hz, timer, load: () => 200, seconds: 40, noise: 0.05, onFrame: (t, d) => { if (d.drowned > 10 && !at) at = t; if (t > 3 && d.scale > 0.6) looks++; } });
    assert.ok(at > 8 && at < 25, `written off after ${at.toFixed(1)} s`);
    assert.ok(looks < 30, `${looks} frames at full size after the first seconds`);
  });
  test(`a load that a lower scale can hold at ${hz} Hz ${timer ? 'with' : 'without'} GPU times is never written off`, () => {
    let drowned = 0;
    const r = play({ hz, timer, load: () => (hz < 57 ? 45 : 26), fixed: 2, seconds: 60, noise: 0.05, onFrame: (_, d) => { drowned = Math.max(drowned, d.drowned); } });
    assert.ok(drowned < 5, `${drowned.toFixed(1)} s`);
    // Three refreshes of a 165 Hz screen are 18.2 ms, so noise alone costs a frame there now and then.
    if (hz >= 57) assert.ok(r.late(20) <= (hz === 165 ? 40 : 8), `${r.late(20)} late frames`);
  });
}

/** How often the picture went from small to full or back in one step. */
const jumps = (r: ReturnType<typeof play>, from = 0) => r.out.filter((f, i) => i > 0 && f.t >= from && Math.abs(f.scale - r.out[i - 1]!.scale) > 0.2).length;
for (const hz of [50, 60, 75]) for (const stray of [0.01, 0.02, 0.05]) test(`${stray * 100} late frames in a hundred that are not the card's doing at ${hz} Hz do not hold the picture small`, () => {
  let drowned = 0;
  const r = play({ hz, timer: false, load: () => 8, seconds: 240, noise: 0.1, stray, onFrame: (_, d) => { drowned = Math.max(drowned, d.drowned); } });
  assert.ok(blurred(r) < 130, `small for ${blurred(r).toFixed(0)} of 240 s`); assert.equal(blurred(r, 130), 0, 'small again after two minutes');
  assert.ok(jumps(r) <= 12, `${jumps(r)} jumps`); assert.ok(drowned < 5, `${drowned.toFixed(1)} s towards writing the tier off`);
});
test('strays under a real load: full size is looked at less and less often and given up within a few frames', () => {
  for (const stray of [0.01, 0.02]) {
    const r = play({ hz: 60, timer: false, load: () => 24, seconds: 300, noise: 0.05, stray }), full = r.out.filter((f) => f.t > 5 && f.scale > 0.9).length;
    assert.ok(full < 80, `${full} frames at full size`); assert.ok(jumps(r) <= 12 && jumps(r, 150) <= 4, `${jumps(r)} jumps, ${jumps(r, 150)} in the second half`);
  }
});
test('strays first and a real load later: the load is still answered', () => {
  const r = play({ hz: 60, timer: false, load: (t) => (t < 90 ? 8 : 24), seconds: 120, noise: 0.05, stray: 0.02 });
  assert.ok(r.at(89) > 0.98, 'not sharp before'); assert.ok(r.at(92) < 0.9, `still ${r.at(92).toFixed(2)} two seconds in`);
  assert.ok(r.late(90, 93) <= 30, `${r.late(90, 93)} late frames at the change`);
});
test('a battery saver that comes and goes: sharp in between, and 60 again when it leaves', () => {
  const r = play({ hz: 60, timer: false, rate: (t) => (t > 10 && t < 40 ? 30 : 60), load: (t) => (t > 60 ? 24 : 9), seconds: 80 });
  assert.ok(blurred(r, 0) - blurred(r, 60) < 2.5); assert.equal(r.at(38), 1); assert.equal(r.at(55), 1);
  assert.ok(r.late(65) <= 6, `${r.late(65)} late frames under a real load afterwards`);
});
test('work that no scale can shorten leaves the picture sharp and the tier alone', () => {
  let drowned = 0;
  const r = play({ hz: 60, timer: false, load: () => 24, fixed: 21, seconds: 60, onFrame: (_, d) => { drowned = Math.max(drowned, d.drowned); } });
  assert.equal(r.d.scale, 1); assert.ok(drowned < 3); assert.ok(blurred(r) < 3, `${blurred(r)}`);
});
test('one hiccup of the driver does not blur the picture, two late answers in a row do', () => {
  const d = new DynamicResolution(0.5);
  for (let i = 0; i < 60; i++) d.onGpuTime(i === 30 ? 40 : 6);
  assert.equal(d.scale, 1);
  d.onGpuTime(25); d.onGpuTime(25); assert.ok(d.scale < 0.8);
});
test('a tier that failed is tried again after a day, then after a week, then after a month', () => {
  const kept = new Map<string, string>(), DAY = 864e5;
  Object.assign(globalThis, { localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } } });
  assert.equal(remembered('a', 'high', 0), 'high');
  tooMuch('a', 'high', 0);
  assert.equal(remembered('a', 'high', DAY / 2), 'medium'); assert.equal(remembered('a', 'low', DAY / 2), 'low'); assert.equal(remembered('b', 'high', DAY / 2), 'high', 'another card');
  assert.equal(remembered('a', 'high', DAY), 'high');
  tooMuch('a', 'high', DAY); assert.equal(remembered('a', 'high', 7 * DAY), 'medium'); assert.equal(remembered('a', 'high', 8 * DAY), 'high');
  tooMuch('a', 'high', 8 * DAY); assert.equal(remembered('a', 'high', 37 * DAY), 'medium'); assert.equal(remembered('a', 'high', 38 * DAY), 'high');
  assert.equal(remembered('a', 'high', -90 * DAY), 'high', 'a clock that was wrong');
  for (const bad of ['', 'null', '7', '{', '{"card":"a","tier":"x","times":1,"until":1e99}']) { kept.set('candlemourn.toomuch.2', bad); assert.equal(remembered('a', 'high', 0), 'high'); }
  delete (globalThis as { localStorage?: unknown }).localStorage;
});
test('one late frame in two or three hundred that is not the card\'s doing: not small for minutes', () => {
  for (const hz of [60, 75]) for (const stray of [0.0033, 0.005, 0.0075]) {
    const r = play({ hz, timer: false, load: () => 8, seconds: 600, noise: 0.1, stray });
    assert.ok(blurred(r, 0, 0.9) < 120, `${hz} Hz, ${stray}: under nine tenths for ${blurred(r, 0, 0.9).toFixed(0)} of 600 s`); assert.ok(jumps(r) <= 6);
  }
  // Under a real load it is nobody's fault but the card's: tried, and given up after two or three frames.
  const r = play({ hz: 60, timer: false, load: () => 80, seconds: 300, noise: 0.05, stray: 0.004 }); assert.ok(r.out.filter((f) => f.t > 5 && f.scale > 0.9).length < 60);
});
test('with a timer: a card just fast enough draws at full size, and one just too slow stands still where it holds', () => {
  for (const ms of [12, 13, 13.6]) { const r = play({ hz: 60, timer: true, load: () => ms, seconds: 60, noise: 0.03 }); assert.equal(r.late(5), 0, `${ms} ms: late`); assert.ok(r.out.every((f) => f.t < 5 || f.scale === 1), `${ms} ms: not at full size`); }
  // On a fast screen a frame that misses the second refresh waits for the third, so there full size may take less.
  for (const ms of [13, 14, 15, 17.5, 22]) for (const hz of [60, 144]) {
    const r = play({ hz, timer: true, load: () => ms, seconds: 120, noise: 0.08 }), o = r.out.filter((f) => f.t > 15).map((f) => f.scale), low = Math.min(...o), high = Math.max(...o);
    assert.ok(r.late(15) <= 4, `${ms} ms at ${hz} Hz: ${r.late(15)} late`); assert.ok(high - low <= 0.13, `${ms} ms at ${hz} Hz: between ${low} and ${high}`);
  }
});

test('a card that is lost twice within ten minutes is given a simpler picture, one that is lost once is not', () => {
  const box = new Map<string, string>(), storage = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => { box.set(k, v); } }; Object.assign(globalThis, { sessionStorage: storage, localStorage: storage });
  const at = 5e9;
  assert.equal(lostCard('lost', 'high', at), false); assert.equal(remembered('lost', 'high', at), 'high');
  assert.equal(lostCard('lost', 'high', at + 11 * 60e3), false); assert.equal(remembered('lost', 'high', at + 11 * 60e3), 'high');
  assert.equal(lostCard('lost', 'high', at + 12 * 60e3), true); assert.equal(remembered('lost', 'high', at + 12 * 60e3), 'medium');
  assert.equal(lostCard('lost', 'low', at + 13 * 60e3), false, 'there is nothing under low'); assert.equal(lostCard('lost', null, at + 14 * 60e3), false, 'whoever chose a tier keeps it');
});

/** What the probe reads on a card that needs `real` ms awake, starts at a fifth of its speed, and wakes over `wakes` ms of work. */
function probed(real: number, wakes: number) {
  let best = Infinity, spent = 0;
  for (let i = 0, same = 0; ; i++) { const awake = Math.min(1, spent / wakes), ms = real / (0.2 + 0.8 * awake); spent += ms * 2; same = ms < best * 0.95 ? 0 : same + 1; best = Math.min(best, ms); if (!moreProbing(i + 1, same, best, spent)) return { best, spent }; }
}
test('a laptop whose card is asleep is measured awake', () => {
  assert.equal(tierFromProbe(probed(0.8, 150).best), 'high', "the contract's card");
  assert.equal(tierFromProbe(probed(2.2, 150).best), 'medium'); assert.equal(tierFromProbe(probed(3.1, 100).best), 'low');
  assert.ok(probed(0.3, 1).spent < 8, 'a fast desktop card is through at once'); for (const ms of [2.2, 14, 60]) assert.ok(probed(ms, 150).spent < 2400, `${ms} ms`);
});
test('a card that finds its tier easy gets the next one, until that is too much', () => {
  const kept = new Map<string, string>(); (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) };
  const r = (busy: boolean, load: number) => play({ hz: 60, timer: true, seconds: EASY_FOR + 20, load: () => load, onFrame: (_t, d) => { d.easyMs = EASY.medium; d.busy = busy; } }).d.easy;
  assert.ok(r(true, 5) > EASY_FOR); assert.equal(r(true, 7), 0); assert.equal(r(false, 5), 0);
  const now = 1e12; hasRoom('laptop', 'low'); assert.equal(remembered('laptop', 'low', now), 'medium'); hasRoom('laptop', 'medium'); assert.equal(remembered('laptop', 'low', now), 'high'); assert.equal(remembered('laptop', 'high', now), 'high'); assert.equal(remembered('another', 'low', now), 'low');
  tooMuch('laptop', 'high', now); assert.equal(remembered('laptop', 'medium', now + 1000), 'medium');
});
