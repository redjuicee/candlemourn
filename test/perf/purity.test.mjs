// The simulation must run the same everywhere: no three.js, no page, no clock, no Math.random.
import assert from 'node:assert/strict';
import test from 'node:test';
import { bare, importsOf, list, parse, resolveImport, walk } from './lib/source.mjs';

/** The files whose whole job is to talk to the worker. They may use Worker and messages, and nothing else from this list. */
const BRIDGE = /^src\/world\/(client|worker|nav\.worker|nav-worker)\.ts$/;
/**
 * How often the page asks its worker for a flow field is paced by the clock, not by the simulation:
 * the answers arrive in real time anyway. That is this one file and `performance.now` alone. The
 * headless tests run on world/localnav.ts, which has no clock.
 */
const PACED = 'src/world/client.ts';
const PAGE = new Set(['window', 'document', 'navigator', 'location', 'localStorage', 'sessionStorage', 'indexedDB', 'fetch', 'XMLHttpRequest', 'Image', 'Audio', 'AudioContext', 'HTMLElement', 'requestAnimationFrame', 'cancelAnimationFrame', 'crypto', 'matchMedia', 'alert']);
const CLOCK = new Set(['performance', 'Date', 'setTimeout', 'setInterval', 'queueMicrotask', 'requestIdleCallback']);
const THREADS = new Set(['Worker', 'postMessage', 'self', 'globalThis', 'MessageChannel']);
const OUTSIDE = /^src\/(engine|fx|audio|ui)\/|^src\/main\.ts$/;

/** A name used as a value: not a property, a key, a type or something the file declares itself. */
function globals(src) {
  const declared = new Set(), used = [];
  walk(src.ast, (n, p) => {
    if (n.type.startsWith('TS') && bare(n) === n) return false;
    if (n.type !== 'Identifier') return true;
    if ((p.type === 'VariableDeclarator' && p.id === n) || (/Function/.test(p.type) && (p.id === n || p.params?.includes(n))) || p.type === 'ImportSpecifier' || (p.type === 'Property' && p.parent.type === 'ObjectPattern' && p.value === n)) { declared.add(n.name); return true; }
    if ((p.type === 'MemberExpression' && p.property === n && !p.computed) || ((p.type === 'Property' || p.type === 'MethodDefinition' || p.type === 'PropertyDefinition') && p.key === n && !p.computed && p.value !== n)) return true;
    used.push({ name: n.name, line: src.lineOf(n.start), parent: p });
    return true;
  });
  return used.filter((u) => !declared.has(u.name));
}

function check(src) {
  const bad = [], say = (line, what) => bad.push(`${src.file}:${line}  ${what}`), bridge = BRIDGE.test(src.file);
  for (const i of importsOf(src)) {
    const to = resolveImport(src.file, i.spec);
    if (to === null) { say(i.line, `imports the package ${i.spec}`); continue; }
    if (OUTSIDE.test(to)) say(i.line, `imports ${to}`);
    if (!i.typeOnly && !/\.(ts|js|json)(\?.*)?$/.test(i.spec)) say(i.line, `imports ${i.spec} without its .ts ending, which Node cannot load`);
  }
  for (const u of globals(src)) {
    if (PAGE.has(u.name)) say(u.line, `uses ${u.name}, which only a web page has`);
    else if (u.name === 'performance' && src.file === PACED && u.parent.type === 'MemberExpression' && u.parent.property.name === 'now') continue;
    else if (CLOCK.has(u.name)) say(u.line, `uses ${u.name}; the simulation has only g.time`);
    else if (THREADS.has(u.name) && !bridge) say(u.line, `uses ${u.name} outside the worker bridge`);
    else if (u.name === 'Math' && u.parent.type === 'MemberExpression' && u.parent.property.name === 'random') say(u.line, 'uses Math.random; use g.rng');
  }
  return bad;
}
const fixture = (text, file = 'src/game/fixture.ts') => check(parse(file, text)).length;

test('the check itself', () => {
  for (const t of ["import { Vector3 } from 'three';", "import type { View } from '../engine/view.ts';", 'const t = performance.now();', 'const r = Math.random();', 'document.title = "x";', 'const pick = (f = Math.random) => f();', 'postMessage(1);', "import { a } from './b';"]) assert.equal(fixture(t), 1, t);
  for (const t of ['const d = { document: 1 }; d.document;', "import type { A } from './b';", 'function f(self: number) { return self; }', 'type W = Window; let w: Document;']) assert.equal(fixture(t), 0, t);
  assert.equal(fixture("const w = new Worker(new URL('./worker.ts', import.meta.url)); w.postMessage(1);", 'src/world/client.ts'), 0);
  assert.equal(fixture('const t = performance.now();', 'src/world/client.ts'), 0);
  for (const [t, f] of [['const t = performance.now();', 'src/world/worker.ts'], ['const t = performance.now();', 'src/world/localnav.ts'], ['const t = Date.now();', 'src/world/client.ts'], ['setTimeout(f, 1);', 'src/world/client.ts']]) assert.equal(fixture(t, f), 1, `${f}: ${t}`);
});

test('src/core, src/game and src/world stay free of rendering, the page and the clock', () => {
  const files = ['src/core', 'src/game', 'src/world'].flatMap(list);
  assert.ok(files.length > 5);
  const bad = files.flatMap((f) => check(parse(f)));
  assert.equal(bad.length, 0, `\n  ${bad.join('\n  ')}`);
});
