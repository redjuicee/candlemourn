// Tries the in-page probe on the real simulation core, so a renamed field shows up here and not in the middle of a play test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../../src/game/components.ts';
import { ModelId } from '../../src/game/ids.ts';
import { Ev } from '../../src/core/events.ts';
import { flatSim } from '../harness.ts';
import { installProbe } from './hook.mjs';

test('the probe reads and nudges a real Game', async () => {
  const sim = flatSim([]), g = sim.g, frames = [];
  const body = (model, x, z, hp) => { const e = g.world.spawn(); for (const c of [C.Transform, C.Health, C.Model, C.Fighter, C.Motion, C.Anim]) g.world.add(e, c); C.Transform.x[e] = x; C.Transform.z[e] = z; C.Health.hp[e] = C.Health.max[e] = hp; C.Model.id[e] = model; return e; };
  g.player = body(ModelId.Mourner, 20, 20, 100); const foe = body(ModelId.Tollman, 24, 20, 300); g.world.flush();
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], canvas = { clientWidth: 1280, clientHeight: 720, width: 1280, height: 720 };
  Object.assign(globalThis, {
    window: globalThis, addEventListener() {}, innerWidth: 1280, innerHeight: 720, requestAnimationFrame: (f) => frames.push(f),
    document: { baseURI: 'http://x/', querySelector: (q) => q === '#view' ? canvas : null, activeElement: { id: 'view' }, body: { innerText: 'Go in' } },
    candlemourn: { g, components: C, view: { camera: { aspect: 16 / 9, matrixWorldInverse: { elements: I }, projectionMatrix: { elements: I } }, quality: { tier: 'low' }, renderer: { backend: {} } } },
  });
  installProbe(); await new Promise((r) => setTimeout(r, 0));
  const Q = globalThis.__qa; assert.ok(Q.ready);
  sim.step(1 / 60); g.events.emit(Ev.Alert, foe); frames.splice(0).forEach((f) => f());
  const s = Q.state();
  assert.deepEqual([s.player.x, s.player.hp, s.level, s.flame, s.chrism, s.steps, s.view.tier, s.view.webgpu], [20, 100, 1, 60, 3, 2, 'low', false]);
  assert.deepEqual(s.foes.map((f) => [f.e, f.model, f.x]), [[foe, ModelId.Tollman, 24]]);
  assert.deepEqual(Q.events.map((e) => [e.type, e.a]), [[Ev.Alert, foe]]);
  assert.deepEqual(Q.toScreen(0, 0, 0), { x: 640, y: 360 });
  Q.cheat('to', 10, 12); Q.cheat('hp', foe, 1); Q.cheat('hp', -1, 5); Q.cheat('unlock');
  const u = Q.state(); assert.deepEqual([u.player.x, u.player.z, u.player.hp, u.foes[0].hp, u.unlocked[6]], [10, 12, 5, 1, 1]);
  assert.equal(Q.cheat('clear', 12, 12), true); assert.deepEqual(Q.errors, []);
});
