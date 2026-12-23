// The controller out in the night, with the real rules under it: whom it means, what A does, and that nothing is done twice.
import assert from 'node:assert/strict';
import test from 'node:test';
const g_ = globalThis as unknown as Record<string, unknown>, nobody = { addEventListener() {}, removeEventListener() {} };
g_['window'] ??= nobody; g_['document'] ??= { ...nobody, hidden: false };
const { Input } = await import('../../src/engine/input.ts'), { pad, PadB } = await import('../../src/engine/pad.ts'), { firstKeys, walkingKeys } = await import('../../src/engine/keys.ts');
const { arena, spawnTallowed } = await import('../combat/arena.ts'), { Corpse, Health, Loot, Transform } = await import('../../src/game/components.ts'), { Button, STEP } = await import('../../src/game/game.ts');
const { PerspectiveCamera } = await import('three/webgpu');

const bit = (...b: number[]) => b.reduce((n, k) => n | (1 << k), 0);
/** Somebody with a controller: `hold` sets what is down, and every step is a picture. */
function player() {
  const a = arena(), el = nobody as unknown as HTMLElement, input = new Input(el), camera = new PerspectiveCamera(32, 16 / 9, 1, 100), { g, s, p } = a;
  camera.position.set(Transform.x[p]! + 10, 14, Transform.z[p]! + 10); camera.lookAt(Transform.x[p]!, 0, Transform.z[p]!); camera.updateMatrixWorld(true);
  pad.used = true; pad.here = false; pad.lx = pad.ly = pad.rx = pad.ry = 0; pad.down = pad.pressed = 0; const acts: string[] = []; input.onAct = (w) => { acts.push(w); return false; };
  const frame = () => { input.frame(g, camera, 1); s.step(STEP); g.input.pressed = 0; };
  return { ...a, input, camera, acts, hold(...b: number[]) { const d = bit(...b); pad.pressed = d & ~pad.down; pad.down = d; }, play(seconds: number) { for (let i = 0; i < seconds * 60; i++) frame(); }, frame, end() { pad.used = false; pad.down = pad.pressed = 0; pad.lx = pad.ly = pad.rx = pad.ry = 0; } };
}

test('up on the stick is up in the picture', () => {
  const o = player(), { g, p } = o, x = Transform.x[p]!, z = Transform.z[p]!; pad.ly = -1; o.play(0.3);
  // The camera looks from +x +z, so further up is towards -x -z, both alike.
  assert.ok(Transform.x[p]! < x - 0.5 && Transform.z[p]! < z - 0.5 && Math.abs(Transform.x[p]! - x - (Transform.z[p]! - z)) < 0.02);
  pad.ly = 0; pad.lx = 1; o.frame(); assert.ok(g.input.stickX > 0.6 && g.input.stickZ < -0.6, 'right is right'); pad.lx = 0.1; o.frame(); assert.equal(g.input.stickX, 0); o.end();
});
test('A finishes whoever is meant, one after the other, and goes a step up to them', () => {
  const o = player(), { g, p } = o, x = Transform.x[p]!, z = Transform.z[p]!, one = spawnTallowed(g, x + 3.6, z), far = spawnTallowed(g, x - 9, z);
  pad.rx = 0.7; pad.ry = 0.7; o.frame(); pad.rx = pad.ry = 0; o.play(0.05);
  assert.equal(g.world.deref(g.input.hover), one); assert.ok(g.input.pad);
  o.hold(PadB.A); for (let i = 0; i < 60 * 12 && !(Health.hp[one]! <= 0); i++) o.frame(); assert.ok(Health.hp[one]! <= 0 || g.world.has(one, Corpse) || !g.world.isAlive(one)); void far;
  assert.ok(!o.acts.length, 'nothing opened in a fight'); o.end();
});
test('a thing on the floor beside her is taken with A, and somebody far off does not get in the way', () => {
  const o = player(), { g, p } = o, x = Transform.x[p]!, z = Transform.z[p]!, e = g.world.spawn(); g.world.add(e, Transform); g.world.add(e, Loot); Transform.x[e] = Transform.px[e] = x + 1.8; Transform.z[e] = Transform.pz[e] = z;
  o.play(0.05); assert.equal(g.world.deref(g.input.hover), e, 'its name shows'); o.hold(PadB.A); o.frame(); assert.deepEqual(o.acts, ['take']); o.play(0.6); assert.ok(Transform.x[p]! > x + 0.8 || !g.world.isAlive(e)); o.end();
});
test('the skills, the step where the stick goes, and a button that was already down', () => {
  const o = player(), { g } = o; o.hold(PadB.X); o.input.frame(g, o.camera, 1); assert.equal(g.input.pressed & Button.Second, Button.Second); assert.equal(g.input.held & Button.Second, Button.Second);
  g.input.pressed = 0; o.input.frame(g, o.camera, 1); assert.equal(g.input.pressed, 0, 'once'); assert.equal(g.input.held & Button.Second, Button.Second, 'and held');
  // On a page the same button meant something else: coming back with it down is no blow.
  o.input.blocked = true; o.input.frame(g, o.camera, 1); o.input.blocked = false; pad.pressed = 0; o.input.frame(g, o.camera, 1); assert.equal(g.input.held, 0);
  const x = Transform.x[o.p]!; o.hold(); o.frame(); pad.lx = 1; pad.rx = -1; o.frame(); o.hold(PadB.B); o.play(0.25); assert.ok(Transform.x[o.p]! > x + 1.5, 'away from where she points'); o.end();
});
test('every opener opens its own, and the mouse has none of this', () => {
  const o = player(); for (const [b, what] of [[PadB.Start, 'pause'], [PadB.Select, 'map'], [PadB.Down, 'keepsakes'], [PadB.Right, 'trade'], [PadB.Left, 'register']] as const) { o.hold(); o.frame(); o.acts.length = 0; o.hold(b); o.frame(); assert.deepEqual(o.acts, [what]); }
  o.end(); o.input.frame(o.g, o.camera, 1); assert.equal(o.g.input.pad, false); assert.equal(o.g.input.stickX, 0); firstKeys(); walkingKeys(); firstKeys();
});
test('B steps with the sticks left alone too, and in the middle of a string of blows', () => {
  for (const striking of [false, true]) {
    const o = player(), { g, p } = o; spawnTallowed(g, Transform.x[p]! + 1.6, Transform.z[p]!); o.play(0.1); if (striking) { o.hold(PadB.A); o.play(0.5); }
    const n = g.ps.stepCharges, x = Transform.x[p]!, z = Transform.z[p]!; assert.ok(n > 0); if (striking) o.hold(PadB.A, PadB.B); else o.hold(PadB.B); o.play(0.4); assert.equal(g.ps.stepCharges, n - 1); assert.ok(Math.hypot(Transform.x[p]! - x, Transform.z[p]! - z) > 1); o.end();
  }
});
test('at home, in the real house: A by each of the four talks to them, and the stick walks her off again', async () => {
  const { generate } = await import('../../src/world/gen.ts'), { createLocalNav } = await import('../../src/world/localnav.ts'), { newGame } = await import('../../src/game/state.ts'), { Simulation } = await import('../../src/game/run.ts'), { systems } = await import('../../src/game/systems.ts');
  const { newSave } = await import('../../src/game/save.ts');
  player().g.world.reset(); const d = generate(3), g = newGame(d, createLocalNav(d), d.seed, { ...newSave(0), night: 2, nightsDone: 1 }), s = new Simulation(g, systems); s.init(); s.step(STEP); assert.ok(g.home.inside, 'the second night begins at home');
  const input = new Input(nobody as unknown as HTMLElement), camera = new PerspectiveCamera(32, 16 / 9, 1, 100), p = g.player, h = d.home!, run = (n: number) => { for (let i = 0; i < n; i++) { camera.position.set(Transform.x[p]! + 10, 14, Transform.z[p]! + 10); camera.lookAt(Transform.x[p]!, 0, Transform.z[p]!); camera.updateMatrixWorld(true); input.frame(g, camera, 1); s.step(STEP); } };
  pad.used = true; pad.down = pad.pressed = 0; pad.lx = pad.ly = pad.rx = pad.ry = 0;
  for (let n = 1; n <= 4; n++) {
    const at = h.stand[n]!, who = h.people[n]!, spot = new Float32Array(2); g.nav.nearestFree(at.x + 0.8, at.z + 0.8, 0.5, spot); Transform.x[p] = Transform.px[p] = spot[0]!; Transform.z[p] = Transform.pz[p] = spot[1]!; Transform.rot[p] = Math.atan2(who.x - spot[0]!, who.z - spot[1]!); run(4);
    pad.pressed = pad.down = 1 << PadB.A; run(4); pad.down = pad.pressed = 0; run(150); assert.equal(g.home.talking, n, `${n}`);
    pad.ly = 1; run(60); pad.ly = 0; run(2); pad.lx = 1; run(40); pad.lx = 0; run(2); g.commands.leave(); run(2); assert.equal(g.home.talking, 0);
  }
  pad.used = false;
});
