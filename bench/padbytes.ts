// What one picture costs with a controller plugged in, in bytes of garbage: ours alone (the browser's list is one that stays), and with a list made anew
// at every look, as the older browsers do it (one object for each of 17 buttons, the arrays, the sticks).   node --expose-gc bench/padbytes.ts
const g_ = globalThis as unknown as Record<string, unknown>, nobody = { addEventListener() {}, removeEventListener() {} };
g_['window'] ??= nobody; g_['document'] ??= { ...nobody, hidden: false };
const { Input } = await import('../src/engine/input.ts'), { pad, readPad } = await import('../src/engine/pad.ts'), { arena, spawnTallowed } = await import('../test/combat/arena.ts'), { Transform } = await import('../src/game/components.ts');
const { PerspectiveCamera } = await import('three/webgpu');
const fresh = (t: number) => ({ connected: true, axes: [Math.sin(t / 40), Math.cos(t / 50), 0.5, 0.1], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === 0 && t % 60 < 30, value: 0 })) }), kept = [fresh(1), null, null, null]; let anew = false, t = 0;
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => (anew ? [fresh(t), null, null, null] : kept) } });
const { g, p } = arena(), camera = new PerspectiveCamera(32, 16 / 9, 1, 100), input = new Input(nobody as unknown as HTMLElement); for (let i = 0; i < 30; i++) spawnTallowed(g, Transform.x[p]! + 4 + (i % 6), Transform.z[p]! + 3 + Math.floor(i / 6));
camera.position.set(Transform.x[p]! + 10, 14, Transform.z[p]! + 10); camera.lookAt(Transform.x[p]!, 0, Transform.z[p]!); camera.updateMatrixWorld(true); pad.here = pad.used = true;
const play = (n: number) => { for (let i = 0; i < n; i++) { t++; readPad(t); input.frame(g, camera, t); g.input.pressed = 0; } }, gc = (globalThis as unknown as { gc?: () => void }).gc!;
for (const [what, a] of [['ours alone', false], ['with a list made anew', true]] as const) { anew = a; play(60000); let least = Infinity; for (let k = 0; k < 6; k++) { gc(); const m = process.memoryUsage().heapUsed; play(2000); least = Math.min(least, (process.memoryUsage().heapUsed - m) / 2000); } console.log(`${what}: ${least.toFixed(0)} bytes a picture`); }
