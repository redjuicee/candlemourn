// Plays the simulation with sixty enemies for a long time and fails on memory growth, allocation,
// leaked entities, broken numbers, or a run that does not repeat. LONGRUN_MINUTES changes the length.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const script = fileURLToPath(new URL('./lib/longrun.mjs', import.meta.url));
const run = async (minutes, seed) => JSON.parse((await promisify(execFile)(process.execPath, ['--expose-gc', '--max-semi-space-size=64', script, String(minutes), String(seed)], { maxBuffer: 1 << 24 })).stdout.trim().split('\n').at(-1));

/**
 * V8 boxes a fraction returned from a call it did not inline (16 bytes), so a perfect zero is out of
 * reach. At this ceiling a 16 MB nursery fills about every nine minutes, and never in a 10-minute fight
 * often enough to be felt. One object literal per enemy per step is already far above it.
 */
const BYTES_PER_STEP = 512;

const minutes = Number(process.env.LONGRUN_MINUTES ?? 10);
const [first, second] = await Promise.all([run(minutes, 7), run(0.1, 7)]);

test(`${minutes} minutes of a sixty-enemy fight`, async (t) => {
  t.diagnostic(first.real ? `systems: ${first.systems.join(', ')}` : 'src/game/systems.ts is not in this checkout, so a stand-in fight exercised only the core, damage, events and spatial grid');
  t.diagnostic(`${first.steps} steps, ${first.spawned} spawned, at most ${first.peak.live} entities, ${first.stepMs.median} ms per step (99% under ${first.stepMs.p99} ms, on this machine's processor)`);
  await t.test('the fight was really there', () => assert.ok(first.peak.enemies >= 55, `only ${first.peak.enemies} enemies at once`));
  await t.test('nothing is allocated per step', (u) => {
    const who = first.top.map((x) => `${String(x.bytesPerStep).padStart(8)} bytes  ${x.where}`).join('\n  ');
    u.diagnostic(`${first.bytesPerStep} bytes per step`);
    assert.ok(first.bytesPerStep <= BYTES_PER_STEP, `${first.bytesPerStep} bytes per step, mostly from:\n  ${who}`);
  });
  await t.test('memory does not grow', () => assert.ok(first.grownKB < 256, `${first.grownKB} KB more held after ${minutes} minutes`));
  await t.test('entities are cleaned up', () => assert.ok(first.peak.live < 700 && first.liveAfter < first.liveBefore + 200, `${first.liveBefore} entities after a minute, ${first.liveAfter} at the end, ${first.peak.live} at most of 1024`));
  await t.test('every position stays a number', () => assert.equal(first.badNumber, null));
  await t.test('no step asks for the clock or unseeded chance', () => assert.deepEqual(first.caught, []));
  await t.test('the same seed plays the same fight', () => assert.equal(first.midHash, second.midHash));
});
