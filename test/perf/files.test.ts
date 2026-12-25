import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import test from 'node:test';
import zlib from 'node:zlib';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { APART, APART_BODIES, filesAfter, filesBehind, filesFiner, filesFor, filesWith, PAINTED } from '../../src/engine/files.ts';
import { squeeze } from '../../src/engine/squeeze.ts';
import { AREA_KEYS, CLASS_KEYS, MODEL_FILES, modelsBehind, modelsFirst, modelsLater, modelsOfPlace } from '../../src/game/ids.ts';
import { generate } from '../../src/world/gen.ts';
// @ts-expect-error a tool of the build, in plain JavaScript
import { roundingOf } from '../../tools/squeezed.mjs';
// @ts-expect-error as above
import { inTwo } from '../../tools/splitktx.mjs';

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

/** Bytes of a file as the built page sends it: pictures taken apart (vite.config.ts, engine/files.ts, APART), models squeezed (engine/squeeze.ts). `finer`: of the half that comes behind the door. */
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }), said = new Map<string, number>();
async function sent(f: string): Promise<number> {
  const whole = f.replace(/_(mid|fine)\.ktx2$/, ''), key = whole.replace('.ktx2', ''), had = said.get(f); if (had !== undefined) return had;
  const apart = f !== key && [...APART.mid, ...APART.fine].includes(key) && !fs.existsSync(`public/assets/${f}`) ? 'finer' : [...APART.mid, ...APART.fine].includes(key) ? 'rest' : '';
  const b = fs.readFileSync(`public/assets/${apart === 'finer' ? `${key}.ktx2` : f}`); let n = b.length;
  if (apart) n = (inTwo(b) as [Buffer, Buffer])[apart === 'finer' ? 1 : 0].length;
  else if (f.endsWith('.glb')) { await MeshoptDecoder.ready; const doc = await io.readBinary(b); for (const e of doc.getRoot().listExtensionsUsed()) if (e.extensionName === 'EXT_meshopt_compression') e.dispose(); const plain = await io.writeBinary(doc); n = zlib.gzipSync(squeeze(plain, roundingOf(plain).rounding)).length; }
  said.set(f, n); return n;
}
const MB = async (of: string[]) => { let n = 0; for (const f of of) n += await sent(f); return n / 1e6; };

test('the door opens on less than 4.1 MB of art in every place, and she goes in with less than 5.7', async (t) => {
  for (const [a, k] of AREA_KEYS.entries()) {
    const door = await MB([...filesFor(a), ...filesWith(0), 'icons/marks.avif', 'icons/title.webp']), stone = await MB(filesFiner(a).filter((f) => /_mid|snow_ground_fine/.test(f))), more = await MB(filesFiner(a, 0).filter((f) => !/_mid|snow_ground_fine/.test(f))), behind = await MB(filesBehind(a));
    t.diagnostic(`${k}: ${door.toFixed(2)} MB, with the stone before she goes in ${(door + stone).toFixed(2)}; behind it ${more.toFixed(2)} of finer levels and ${behind.toFixed(2)} of bodies`);
    // With the code (1.7 MB) that is 5.6 in the abbey on a first night, where it was 13.3 before (bench/load.mjs). The four of the Late House are there from the second night's first picture on: 1 MB more, kept by the browser by then.
    assert.ok(door < 4.1 && door + stone < 5.7, `${k}: ${door.toFixed(2)} and ${(door + stone).toFixed(2)} MB`);
  }
});

test('whatever is taken apart is there whole, and belongs to somebody who stands on the first stair', () => {
  for (const n of [...APART.mid, ...APART.fine]) assert.ok(fs.existsSync(`public/assets/${n}.ktx2`), n);
  for (const n of APART_BODIES) assert.ok(PAINTED.has(n), n);
  // Everybody of a place comes once: before the door, behind it, or later.
  for (let a = 0; a < AREA_KEYS.length; a++) for (const dog of [false, true]) for (const home of [false, true]) {
    const all = [...modelsFirst(a, dog, home), ...modelsBehind(a, dog), ...modelsLater(a, home)];
    assert.equal(new Set(all).size, all.length, AREA_KEYS[a]); for (const id of modelsOfPlace(a, dog)) assert.ok(all.includes(id), `${AREA_KEYS[a]}: ${MODEL_FILES[id]} never comes`);
  }
});

test('nobody of the first twenty metres is left for later', () => {
  for (let a = 0; a < AREA_KEYS.length; a++) for (let seed = 1; seed <= 25; seed++) {
    const d = generate(seed, a), first = new Set<number>(modelsFirst(a));
    for (const p of d.packs ?? []) for (let i = p.first; i < p.first + p.count; i++) { const s = d.spawns[i]!; if (p.minLamps <= 0 && !(p.wave >= 0) && Math.hypot(s.x - d.start.x, s.z - d.start.z) < 20) assert.ok(first.has(s.model), `${AREA_KEYS[a]}, seed ${seed}: ${MODEL_FILES[s.model]} stands ${Math.hypot(s.x - d.start.x, s.z - d.start.z).toFixed(0)} m from the stair`); }
  }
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
