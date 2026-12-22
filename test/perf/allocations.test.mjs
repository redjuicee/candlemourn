// The contract: no allocations in the game loop. This reads the source; longrun.test.mjs measures it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAll, scanAllocations } from './lib/allocations.mjs';
import { accept, parse, reviewed, show } from './lib/source.mjs';

const scan = (text) => scanAllocations([parse('src/fixture.ts', text)]).found.map((f) => f.what);

test('the check itself: finds each kind of allocation, also through calls', () => {
  assert.deepEqual(scan('export const s = { name: "a", step() { const a = [1]; } }'), ['array created']);
  assert.deepEqual(scan('class A { step() { this.go(); } go() { return { x: 1 }; } }'), ['object created']);
  assert.deepEqual(scan('function help() { return new Map(); } class A { frame() { help(); } }'), ['object created with new']);
  assert.deepEqual(scan('class A { frame() { this.list.forEach((x) => x.y++); } }'), ['function created']);
  assert.deepEqual(scan('class A { frame(n: number) { el.textContent = `hp ${n}`; } }'), ['text built']);
  assert.deepEqual(scan('class A { step() { for (const x of this.all) x.t++; } }'), ['for...of makes an iterator']);
  assert.deepEqual(scan('class A { step() { f(...this.args); const [a, b] = this.pair; } }'), ['spread into a call', 'array destructuring makes an iterator']);
  assert.deepEqual(scan('const loop = () => { const v = arr.slice(); requestAnimationFrame(loop); }; requestAnimationFrame(loop);'), ['.slice() allocates']);
});

test('the check itself: leaves clean code and setup code alone', () => {
  assert.deepEqual(scan('class A { constructor() { this.a = [1, 2]; } init() { return { b: 1 }; } step(g: G, dt: number) { const { world } = g; for (let i = 0; i < 3; i++) world.x[i]! += dt as number; if (dt < 0) throw new Error(`bad ${dt}`); } }'), []);
  assert.deepEqual(scan('class A { step() {\n// alloc-ok: once per level\nconst a = [1]; } }'), []);
});

test('the check itself: follows a call to the class it is made on, not to everything of that name', () => {
  const two = 'class Bank { put() { return [1]; } } class Flat { put() { return 1; } }';
  assert.deepEqual(scan(`${two} class A { private f = new Flat(); step() { this.f.put(); } }`), []);
  assert.deepEqual(scan(`${two} class A { private f!: Bank; step() { this.f.put(); } }`), ['array created']);
  assert.deepEqual(scan(`${two} class A { list: Bank[] = []; step() { const b = this.list[0]!; b.put(); } }`), ['array created']);
  assert.deepEqual(scan(`${two} function get(): Bank { return bank; } class A { step(f: Flat) { f.put(); get().put(); } }`), ['array created']);
  assert.deepEqual(scan('class A { b = new Uint8Array(4); step() { this.b.fill(0); } } class B { fill() { return {}; } }'), []);
  // Through an interface to whoever stands behind it: a class, a table of objects, and a hook set later.
  assert.deepEqual(scan('interface P { put(): void } class X implements P { put() { new Map(); } } class Y { put() { return [1]; } } class A { step(p: P) { p.put(); } }'), ['object created with new']);
  assert.deepEqual(scan('interface S { run(g: G): void } interface G { m: M } class M { go() { return {}; } } const all: S[] = [{ run(g) { g.m.go(); } }]; class A { step() { for (let i = 0; i < 1; i++) all[i]!.run(g); } }'), ['object created']);
  assert.deepEqual(scan('interface H { hit(): void } const h: H = { hit: () => {} }; h.hit = () => { [1]; }; class A { step() { h.hit(); } }'), ['array created']);
  // Starting again may allocate, whoever asks for it.
  assert.deepEqual(scan('class A { init() { return [1]; } frame() { if (this.again) this.init(); } }'), []);
});

test('nothing reachable from step(), frame() or the animation loop allocates', (t) => {
  const { found, functions, roots, unknown } = scanAllocations(loadAll()), ok = reviewed('allocations');
  const bad = found.filter((f) => !accept(ok, f));
  t.diagnostic(`${functions} functions reachable from ${roots.length} starting points, ${found.length - bad.length} reviewed exceptions, ${unknown.length} calls on something of unknown type`);
  assert.ok(roots.length > 0, 'found no step() or frame() at all, so this check is looking in the wrong place');
  assert.equal(bad.length, 0, `${bad.length} allocations in the game loop:\n  ${bad.map(show).join('\n  ')}\nIf one runs only on a rare event, say so with "// alloc-ok: why" on that line, or accept the whole function in test/perf/reviewed/allocations.json.`);
});
