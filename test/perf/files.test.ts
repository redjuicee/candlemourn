import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import test from 'node:test';
import zlib from 'node:zlib';
import { filesAfter, filesBehind, filesFor, filesWith, PAINTED } from '../../src/engine/files.ts';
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

test('whoever is met further in comes behind the title: there, and not asked for before', () => {
  for (let a = 0; a < AREA_KEYS.length; a++) { const first = new Set(filesFor(a)); for (const f of filesBehind(a)) { assert.ok(fs.existsSync(`public/assets/${f}`), `${f} is missing`); assert.ok(!first.has(f), `${f} is asked for twice`); } }
  assert.ok(['chandler', 'tollman', 'osmer'].every((n) => filesBehind(0).includes(`char/${n}.glb`)));
  assert.ok(filesBehind(4).includes('char/perrin.glb'));
});

test('a night in the abbey begins with less than 11.75 MB of art, packed as the page packs it, and what the new look brought is under 5', () => {
  const size = (f: string) => { const b = fs.readFileSync(`public/assets/${f}`); return f.endsWith('.glb') ? zlib.gzipSync(b).length : b.length; };
  const list = [...filesFor(0), ...filesWith(0), 'icons/marks.webp', 'icons/title.webp'], sum = (of: string[]) => of.reduce((n, f) => n + size(f), 0) / 1e6, all = sum(list), bodies = sum(list.filter((f) => /^char\/.*ktx2$/.test(f))), fx = sum(list.filter((f) => f.startsWith('fx/')));
  // Until the bodies were painted it was 5. Whoever does not stand on the first stair and is large comes behind the title (filesBehind): 1.7 MB less before it. The four of the Late House are there from the second night's first picture on, so they are in it: 1 MB.
  assert.ok(all < 11.75, `${all.toFixed(2)} MB`); assert.ok(bodies < 3.85 && fx < 1.35, `bodies' pictures ${bodies.toFixed(2)} MB, effects ${fx.toFixed(2)}`);
});

test('whose bodies are painted is known before anything is fetched', () => {
  const there = fs.readdirSync('public/assets/char').filter((f) => f.endsWith('_color.ktx2')).map((f) => f.replace('_color.ktx2', ''));
  assert.deepEqual([...PAINTED].sort(), there.sort());
});

test('the small sheet of pictures has every skill and mark of the large one', () => {
  const read = (f: string) => JSON.parse(fs.readFileSync(`public/assets/icons/${f}.json`, 'utf8')) as Record<string, Record<string, unknown>>, a = read('atlas'), m = read('marks');
  for (const k of ['skills', 'slots']) assert.deepEqual(Object.keys(m[k]!), Object.keys(a[k]!), 'run tools/art/icons/build_marks.py');
});

test('the sheets that come behind the door are the small ones, and made of what they stand for', () => {
  const of = JSON.parse(fs.readFileSync('tools/art/icons/smaller.json', 'utf8')) as Record<string, string>, at = (n: string, k: string) => fs.readFileSync(`public/assets/icons/${n}.${k}`);
  for (const [n, hash] of Object.entries(of)) { assert.equal(crypto.createHash('sha256').update(at(n, 'webp')).digest('hex').slice(0, 16), hash, `${n}.webp has changed: run tools/art/icons/smaller.py`); assert.ok(at(n, 'avif').length < at(n, 'webp').length * 0.65, n); }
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
