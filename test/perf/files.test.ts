import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import zlib from 'node:zlib';
import { filesAfter, filesFor, filesWith } from '../../src/engine/files.ts';
import { AREA_KEYS, CLASS_KEYS } from '../../src/game/ids.ts';

test('what a night in each place asks for is there, once, and nothing of another place', () => {
  const all = AREA_KEYS.map((_, a) => filesFor(a));
  for (const [a, list] of all.entries()) {
    assert.equal(new Set(list).size, list.length, `${AREA_KEYS[a]}: a file is asked for twice`);
    for (const f of list) assert.ok(fs.existsSync(`public/assets/${f}`), `${AREA_KEYS[a]}: ${f} is missing`);
    for (const [b, other] of AREA_KEYS.entries()) if (b !== a) assert.ok(!list.some((f) => f.includes(`${other}`)), `${AREA_KEYS[a]} asks for a file of ${other}`);
  }
});

test('each of the six brings what is there, and no night asks for somebody who stays at home', () => {
  const place = new Set(AREA_KEYS.flatMap((_, a) => filesFor(a))), seen = new Set<string>();
  for (let c = 0; c < CLASS_KEYS.length; c++) for (const f of filesWith(c)) { assert.ok(fs.existsSync(`public/assets/${f}`), `${f} is missing`); assert.ok(!place.has(f) && !seen.has(f), `${f} is asked for twice`); seen.add(f); }
  assert.ok(filesWith(0).some((f) => f.endsWith('mourner.glb')));
  for (let a = 0; a < AREA_KEYS.length; a++) for (const f of filesAfter(a)) { assert.ok(fs.existsSync(`public/assets/${f}`), `${f} is missing`); assert.ok(!place.has(f)); }
});

test('a night in the abbey begins with less than 5 MB of art, packed as the page packs it', () => {
  const size = (f: string) => { const b = fs.readFileSync(`public/assets/${f}`); return f.endsWith('.glb') ? zlib.gzipSync(b).length : b.length; };
  const all = [...filesFor(0), ...filesWith(0), 'icons/marks.webp', 'icons/title.webp'].reduce((n, f) => n + size(f), 0) / 1e6;
  assert.ok(all < 5, `${all.toFixed(2)} MB`);
});

test('the small sheet of pictures has every skill and mark of the large one', () => {
  const read = (f: string) => JSON.parse(fs.readFileSync(`public/assets/icons/${f}.json`, 'utf8')) as Record<string, Record<string, unknown>>, a = read('atlas'), m = read('marks');
  for (const k of ['skills', 'slots']) assert.deepEqual(Object.keys(m[k]!), Object.keys(a[k]!), 'run tools/art/icons/build_marks.py');
});

test('the first code of the page is the title and nothing else', () => {
  // Every file that start.ts pulls in at once. What it asks for later, with import(), does not count.
  const seen = new Set<string>(), todo = ['src/start.ts'];
  for (let f = todo.pop(); f; f = todo.pop()) {
    if (seen.has(f)) continue; seen.add(f);
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/^(?:import|export)\s+(?!type\b)[^;]*?from\s+'([^']+)'/gm)) { assert.ok(m[1]!.startsWith('.'), `${f} brings ${m[1]}`); todo.push(new URL(m[1]!, `file:///${f}`).pathname.slice(1)); }
  }
  const bytes = [...seen].reduce((n, f) => n + fs.statSync(f).size, 0);
  assert.ok(seen.has('src/ui/title.ts') && bytes < 130e3, `${Math.round(bytes / 1e3)} KB in ${[...seen].join(', ')}`);
});
