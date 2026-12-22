// Tests the tests: every scenario passes on an honest stand-in, and complains about the fault it is there for.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCENARIOS } from './scenarios.mjs';
import { runScenario } from './check.mjs';
import { StandIn } from './standin.mjs';
import { complaints, pictureChange, pictureStats } from './look.mjs';

const run = (id, ...bugs) => { const d = new StandIn(...bugs); return runScenario(SCENARIOS.find((s) => s.id === id), d, () => d.open()); };

for (const s of SCENARIOS) test(`${s.id} passes on an honest game`, async () => { const r = await run(s.id); assert.deepEqual([r.verdict, r.faults], ['PASS', []]); });

for (const [id, bug] of [
  ['LOAD-1', 'barBack'], ['LOAD-1', 'pageError'], ['CTRL-1', 'aimOff'], ['CTRL-2', 'deafHold'], ['CTRL-4', 'stuckKeys'], ['CTRL-5', 'menu'], ['CTRL-5', 'browserKeys'], ['CTRL-6', 'stiff'],
  ['SKILL-1', 'freeSkills'], ['SKILL-1', 'stillPicture'], ['SKILL-2', 'silentDenied'], ['SKILL-3', 'wasteChrism'], ['PAUSE-1', 'pauseRuns'], ['RESIZE-1', 'squash'], ['SLOW-1', 'spiral'],
  ['ENEMY-1', 'noWarning'], ['ENEMY-4', 'noKill'], ['DEATH-1', 'lampLine'], ['DEATH-1', 'upHere'], ['BOSS-1', 'noBossDark'], ['BOSS-1', 'keeps'], ['BOSS-1', 'unnamed'],
]) test(`${id} notices: ${bug}`, async () => { const r = await run(id, bug); assert.equal(r.verdict, 'FAIL', JSON.stringify(r)); });

test('pictures: missing, flat and magenta are flagged, a dark room is not', () => {
  const w = 64, h = 64, pic = (f) => { const a = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) { const [r, g, b] = f(i % w, Math.floor(i / w)); a.set([r, g, b, 255], i * 4); } return a; };
  const dark = pic((x, y) => { const l = Math.max(2, 120 - 5 * Math.hypot(x - 30, y - 30)) + (x * 7 + y * 13) % 5; return [l, l * 0.6, l * 0.3]; });
  assert.deepEqual(complaints(pictureStats(dark, w, h)), []);
  assert.equal(complaints(pictureStats(pic(() => [0, 0, 0]), w, h)).length, 2);
  assert.ok(complaints(pictureStats(pic(() => [40, 40, 60]), w, h)).length);
  assert.ok(complaints(pictureStats(pic((x) => x < 8 ? [255, 0, 255] : [x, x * 2, 9]), w, h)).some((c) => /magenta/.test(c)));
  assert.equal(pictureChange(dark, dark), 0);
});
