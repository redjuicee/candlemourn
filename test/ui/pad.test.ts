import assert from 'node:assert/strict';
import test from 'node:test';
import { Motion, Transform } from '../../src/game/components.ts';
import { actOf, ACTS, bind, codeOf, firstKeys, keyName, keysLine, mayBind, useKeys, walkingKeys, walksByKeys } from '../../src/engine/keys.ts';
import { meantBy, pad, PadB, paceOfStick, readPad } from '../../src/engine/pad.ts';
import { PLAYER, REAP } from '../../src/game/data/skills.ts';
import { Button, STEP } from '../../src/game/game.ts';
import { P } from '../../src/game/player/state.ts';
import { nearestOf, reachOf, type Box } from '../../src/ui/walk.ts';
import { arena, press, release, tap } from '../combat/arena.ts';

test('keys: the first ones are what they always were, with Shift, Tab and C beside them', () => {
  firstKeys(); assert.equal(keysLine(), '');
  for (const [code, act] of [['KeyQ', 'q'], ['KeyW', 'w'], ['KeyE', 'e'], ['KeyR', 'r'], ['Space', 'step'], ['Digit1', 'drink'], ['KeyF', 'stand'], ['ShiftLeft', 'stand'], ['ShiftRight', 'stand'], ['KeyI', 'keepsakes'], ['Tab', 'keepsakes'], ['KeyC', 'keepsakes'], ['KeyK', 'trade'], ['KeyB', 'register'], ['KeyM', 'map'], ['KeyG', 'names'], ['KeyN', 'sound'], ['KeyA', undefined], ['ArrowUp', undefined], ['Escape', undefined]] as const) assert.equal(actOf(code), act, code);
  assert.equal(walksByKeys(), false);
});
test('keys: given twice they change places, and every act keeps one', () => {
  firstKeys(); assert.ok(bind('q', 'KeyI')); assert.equal(codeOf('q'), 'KeyI'); assert.equal(codeOf('keepsakes'), 'KeyQ');
  assert.ok(bind('map', 'KeyC')); assert.equal(actOf('KeyC'), 'map'); assert.equal(actOf('KeyM'), undefined); assert.equal(actOf('Tab'), 'keepsakes');
  for (const c of ['Escape', 'Enter', 'F5', 'ControlLeft', 'ArrowUp', 'NumpadEnter']) { assert.equal(mayBind(c), false); assert.equal(bind('q', c), false); }
  // Kept as one line, and read again.
  const line = keysLine(); firstKeys(); assert.equal(actOf('KeyC'), 'keepsakes'); useKeys(line); assert.equal(keysLine(), line); assert.equal(codeOf('q'), 'KeyI');
  for (const bad of ['', 'nonsense', line.replace('KeyI', 'F5').replace('KeyQ', 'KeyW'), ACTS.map(() => 'KeyQ').join(',')]) { useKeys(bad); const all = ACTS.map(codeOf).filter(Boolean); assert.equal(new Set(all).size, all.length); assert.ok(all.length >= 13); }
  firstKeys();
});
test('keys: walking with them is one press, and one press back', () => {
  walkingKeys(); assert.ok(walksByKeys()); assert.deepEqual(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp'].map(actOf), ['up', 'left', 'down', 'right', 'up']);
  const all = ACTS.map(codeOf); assert.ok(all.every(Boolean)); assert.equal(new Set(all).size, ACTS.length); assert.equal(keyName('stand'), 'Shift');
  const line = keysLine(); firstKeys(); useKeys(line); assert.ok(walksByKeys()); firstKeys(); assert.equal(actOf('KeyW'), 'w');
});

test('keys: a line from before the photo key is still read, and nobody loses a key to it', () => {
  firstKeys(); assert.equal(actOf('KeyP'), 'photo');
  const old = (change: Record<string, string>) => ACTS.slice(0, -1).map((a) => change[a] ?? codeOf(a)).join(',');
  useKeys(old({ q: 'KeyX' })); assert.equal(codeOf('q'), 'KeyX'); assert.equal(codeOf('photo'), 'KeyP');
  firstKeys(); useKeys(old({ map: 'KeyP' })); assert.equal(codeOf('map'), 'KeyP'); assert.equal(codeOf('photo'), 'KeyM'); assert.equal(actOf('KeyM'), 'photo');
  const line = keysLine(); firstKeys(); useKeys(line); assert.equal(codeOf('photo'), 'KeyM'); firstKeys();
});

test('the stick: rest, a stroll, and full from 80 of 100', () => {
  assert.equal(paceOfStick(0), 0); assert.equal(paceOfStick(0.19), 0); assert.ok(paceOfStick(0.25) > 0.25 && paceOfStick(0.25) < 0.45); assert.equal(paceOfStick(0.8), 1); assert.equal(paceOfStick(1.2), 1);
  for (let r = 0.2; r < 0.8; r += 0.05) assert.ok(paceOfStick(r + 0.05) >= paceOfStick(r));
});
test('the help: the nearest inside the cone, and nobody outside of it', () => {
  assert.equal(meantBy(0, -3, 0, 1, 0.7, 11), Infinity); assert.equal(meantBy(0, 12, 0, 1, 0.7, 11), Infinity);
  assert.ok(meantBy(0, 3, 0, 1, 0.7, 11) < meantBy(0, 5, 0, 1, 0.7, 11)); assert.ok(meantBy(0, 4, 0, 1, 0.7, 11) < meantBy(2, 3.46, 0, 1, 0.7, 11));
});
test('the controller is read into bits, a press once, and only what is plugged in', () => {
  const b = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), one = { connected: true, buttons: b, axes: [0, 0, 0, 0] };
  let asked = 0; Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => { asked++; return [null, one]; } } });
  pad.here = false; readPad(1); assert.equal(asked, 0, 'nobody asks without one'); pad.here = true;
  readPad(2); readPad(2); assert.equal(asked, 1); assert.equal(pad.used, false);
  b[PadB.A]!.pressed = true; b[PadB.RT]!.value = 0.6; readPad(3); assert.equal(pad.pressed, (1 << PadB.A) | (1 << PadB.RT)); assert.equal(pad.used, true);
  pad.pressed = 0; readPad(4); assert.equal(pad.pressed, 0); assert.equal(pad.down, (1 << PadB.A) | (1 << PadB.RT));
  one.axes[0] = 0.9; b[PadB.A]!.pressed = false; readPad(5); assert.equal(pad.lx, 0.9); assert.equal(pad.down, 1 << PadB.RT);
  one.connected = false; readPad(6); assert.equal(pad.down, 0); assert.equal(pad.lx, 0); pad.here = pad.used = false;
});

test('whoever waits for a hand hears of every press, and of no holding', () => {
  const b = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), one = { connected: true, buttons: b, axes: [0, 0, 0, 0] }; let n = 0;
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => [one] } }); pad.here = true; pad.awaited = () => { n++; };
  readPad(101); b[0]!.pressed = true; readPad(102); readPad(103); assert.equal(n, 1); b[1]!.pressed = true; readPad(104); assert.equal(n, 2); pad.awaited = null; b[1]!.pressed = false; readPad(105); b[1]!.pressed = true; readPad(106); assert.equal(n, 2);
  one.connected = false; readPad(107); pad.here = pad.used = false; pad.pressed = 0;
});

test('over a page: to the nearest thing that way, a row before a corner', () => {
  const box = (x: number, y: number, w = 40, h = 20): Box => ({ left: x, right: x + w, top: y, bottom: y + h });
  const all = [box(100, 0), box(50, 60), box(0, 200), box(300, 4), box(0, 0)];
  assert.equal(nearestOf(all[4]!, all, 1, 0), 0); assert.equal(nearestOf(all[4]!, all, 0, 1), 1); assert.equal(nearestOf(all[2]!, all, 0, -1), 1); assert.equal(nearestOf(all[4]!, all, -1, 0), -1); assert.equal(nearestOf(all[4]!, all, 0, -1), -1);
  assert.equal(reachOf(all[4]!, all[4]!, 1, 0), Infinity, 'never to itself');
  // A grid of cells that touch: every cell is reached from any other by going there and back.
  const grid = Array.from({ length: 24 }, (_, i) => box((i % 6) * 50, Math.floor(i / 6) * 50, 50, 50));
  for (let i = 0; i < 24; i++) { if (i % 6 < 5) assert.equal(nearestOf(grid[i]!, grid, 1, 0), i + 1); if (i % 6) assert.equal(nearestOf(grid[i]!, grid, -1, 0), i - 1); if (i < 18) assert.equal(nearestOf(grid[i]!, grid, 0, 1), i + 6); }
});

test('walked by hand: straight on, as fast as it is pushed, and she stands when it is let go', () => {
  const { s, g, p, run } = arena(), x = Transform.x[p]!, z = Transform.z[p]!; let asked = 0; g.nav.requestPath = () => { asked++; };
  g.input.stickX = 1; s.step(STEP); assert.ok(Math.abs(Transform.x[p]! - x - PLAYER.speed * STEP) < 1e-4);
  run(0.5); assert.ok(Math.abs(Transform.z[p]! - z) < 1e-3); assert.equal(asked, 0, 'no way is looked for');
  g.input.stickX = 0; g.input.stickZ = 0.5; s.step(STEP); assert.ok(Math.abs(Math.hypot(Motion.vx[p]!, Motion.vz[p]!) - PLAYER.speed / 2) < 1e-3);
  g.input.stickZ = 0; s.step(STEP); assert.equal(Motion.vz[p], 0); assert.equal(P.going, false);
  // And a click afterwards is a click.
  tap(g, Button.Move, Transform.x[p]! + 2, Transform.z[p]!); run(1); assert.ok(Math.abs(Transform.z[p]! - z) < 5 && Motion.vx[p] === 0);
});
test('walked by hand while she strikes she stands, and is no faster at it', () => {
  const blows = (stick: number) => { const { s, g, p } = arena(); let n = 0, was = 0; const x = Transform.x[p]!; press(g, Button.Move | Button.Stand, x + 4, Transform.z[p]!); g.input.stickX = stick; for (let i = 0; i < 180; i++) { s.step(STEP); if (P.act !== 0 && was === 0) n++; was = P.t < 0.02 ? 0 : P.act; } release(g, Button.Move | Button.Stand); return [n, Transform.x[p]! - x]; };
  const still = blows(0), pushed = blows(1); assert.ok(still[0]! >= 2); assert.equal(pushed[0], still[0]); assert.ok(Math.abs(pushed[1]! - still[1]!) < 0.05); void REAP;
});
test('with a controller no hint speaks of clicking, for any of the six', async () => {
  const { HINT_IDS, hintText, padHint } = await import('../../src/ui/say.ts');
  for (let c = 0; c < 6; c++) for (const id of HINT_IDS) { const s = padHint(id, c); assert.ok(!/\bclick/i.test(s), `${id}: ${s}`); assert.ok(s === hintText(id, c) || s.length > 10); }
});
test('a sentence says the key that does it now, or the button, and one about a key no button stands for is left out', async () => {
  const kept = globalThis as unknown as Record<string, unknown>, had = kept['document']; kept['window'] ??= { addEventListener() {} }; kept['innerWidth'] ??= 1280; kept['innerHeight'] ??= 720; kept['document'] = { body: { classList: { toggle() {} } }, querySelectorAll: () => [] };
  const { handText } = await import('../../src/ui/caps.ts'), { DEED_LINES_NOTE, LOOT_NAMES_NOTE, MINIMAP_NOTE, keysOf } = await import('../../src/ui/say.ts');
  firstKeys(); assert.equal(handText(MINIMAP_NOTE), 'M opens the large one.'); bind('map', 'KeyC'); assert.equal(handText(MINIMAP_NOTE), 'C opens the large one.');
  pad.used = true; assert.equal(handText(MINIMAP_NOTE), 'Select opens the large one.'); assert.equal(handText(LOOT_NAMES_NOTE), ''); assert.equal(handText(DEED_LINES_NOTE), 'Said once it is quiet. Left on the cross opens it.'); assert.equal(handText('Click takes it. Or drag.'), 'A takes it.');
  pad.used = false; firstKeys(); assert.ok(!keysOf(0, true, true, true).some(([k, what]) => /Tab|Shift/.test(k + what))); kept['document'] = had;
});
