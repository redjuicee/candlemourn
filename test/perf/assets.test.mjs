// The budgets of docs/ART.md and the performance contract, read from the files themselves.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { glb, ktx2, meshInfo, readGlb, readKtx2 } from './lib/assets.mjs';
import { ROOT } from './lib/source.mjs';
import { FIELD_PIECES, SNOW_PIECES, WEIR_PIECES } from '../../src/world/kit.ts';
import { AREA_COUNT, PLACE_KEYS } from '../../src/game/ids.ts';
import { filesAfter, filesFor, filesWith, PAINTED } from '../../src/engine/files.ts';
import { drawnAs } from './lib/shadows.mjs';

const MB = 1024 * 1024, ASSETS = path.join(ROOT, 'public/assets');
const files = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true, recursive: true }).filter((f) => f.isFile()).map((f) => path.join(f.parentPath, f.name)) : []);
const rel = (f) => path.relative(ROOT, f).split(path.sep).join('/');
const art = fs.readFileSync(path.join(ROOT, 'docs/ART.md'), 'utf8');

const TRIS = { mourner: 14000, tallowed_a: 4500, tallowed_b: 4500, wickhound: 4000, chandler: 5500, tollman: 8000, osmer: 20000, drowned: 2500, eelwife: 5500, lockman: 8000, hester: 20000,
  gleaner: 2500, crowman: 5000, mower: 8000, harvey: 20000,
  monitor: 8000, slate: 2500, ferry_dog: 3300, allbright: 20000,
  neighbour: 2700, lamplighter: 6500, coalman: 9000, goose: 2700, perrin: 20000 };
/**
 * A painted body (docs/LOOK.md) has its colours in pictures and not in its corners, so its shape has to carry what noise carried before: by class of body,
 * most triangles (the common dead carry every build of theirs in one mesh, so that a crowd of them stays one draw), most kB of its three pictures before the door, and how large those may be: colour, normal, what it is made of. The pictures are as fine as
 * the nearest camera sees them (tools/art/hi/slim.py), and no finer.
 */
const PAINT = { hero: [26000, 900, [1024, 512, 512]], common: [13500, 480, [512, 512, 256]], big: [14000, 480, [512, 512, 256]], keeper: [24000, 480, [768, 512, 256]],
  /** The four of the Late House: every night fetches them. */ folk: [8200, 260, [512, 384, 192]] };
const PAINT_OF = { mourner: 'hero', ringer: 'hero', sexton: 'hero', teller: 'hero', tallowed_a: 'common', tallowed_b: 'common', chandler: 'big', tollman: 'big', bidder: 'hero', eater: 'hero', guest: 'common', horse: 'big', osmer: 'keeper', wickhound: 'common', drowned: 'common', eelwife: 'common', lockman: 'big', hester: 'keeper', slate: 'common', monitor: 'common', allbright: 'keeper', gleaner: 'common', mower: 'big', crowman: 'big', harvey: 'keeper',
  neighbour: 'common', lamplighter: 'big', coalman: 'big', goose: 'common', perrin: 'keeper', ferry_dog: 'common', table: 'keeper', headstone: 'common', skep: 'common', bell_frame: 'common', grave: 'common',
  ida: 'folk', bess: 'folk', tobit: 'folk', maud: 'folk' };
const EVERYONE = ['idle', 'walk', 'run', 'hit', 'death', 'alert'];
const TALLOWED = ['attack', 'attack2', 'rise', 'sit'];
const CLIPS = {
  mourner: ['reap1', 'reap2', 'reap3', 'lance', 'censer', 'snuff', 'vigil', 'dawnfall', 'dash', 'drink'],
  tallowed_a: TALLOWED, tallowed_b: TALLOWED, wickhound: ['attack', 'circle'], chandler: ['attack', 'attack2'], tollman: ['attack', 'attack2', 'stuck'],
  osmer: ['attack', 'attack2', 'reach', 'snuffout', 'summon', 'frenzy', 'kneel', 'speak'],
  drowned: [...TALLOWED, 'stuck'], eelwife: ['attack', 'attack2', 'sit'], lockman: ['attack', 'attack2', 'stuck', 'sit'],
  hester: ['attack', 'attack2', 'reach', 'snuffout', 'summon', 'speak', 'circle', 'stuck', 'frenzy', 'rise', 'kneel', 'sit'],
  gleaner: [...TALLOWED, 'stuck'], crowman: ['attack', 'attack2', 'sit', 'speak', 'circle', 'snuffout'], mower: ['attack', 'attack2', 'reach', 'stuck', 'sit'],
  harvey: ['attack', 'attack2', 'reach', 'snuffout', 'summon', 'speak', 'circle', 'stuck', 'frenzy', 'rise', 'kneel', 'sit'],
  monitor: ['attack', 'attack2', 'summon', 'stuck', 'sit'], slate: ['attack', 'speak', 'circle', 'snuffout', 'rise', 'sit'], ferry_dog: ['attack', 'stuck', 'sit', 'attack2', 'rise', 'kneel', 'snuffout', 'reach', 'speak', 'frenzy', 'circle', 'summon'],
  allbright: ['attack', 'attack2', 'reach', 'snuffout', 'summon', 'speak', 'circle', 'stuck', 'frenzy', 'rise', 'kneel', 'sit'],
  neighbour: ['attack', 'attack2', 'reach', 'stuck', 'circle', 'rise', 'sit'], lamplighter: ['attack', 'attack2', 'snuffout', 'sit'], coalman: ['attack', 'attack2', 'stuck', 'summon'], goose: ['attack', 'circle', 'sit'],
  perrin: ['attack', 'attack2', 'reach', 'snuffout', 'summon', 'speak', 'circle', 'rise', 'kneel', 'sit'],
};
const BONES = ['root', 'spine', 'chest', 'head', 'flame'];
/** The four of the Late House never fight, fall or carry a flame on their heads: they need fewer clips and bones than the rest. */
const PEOPLE = { ida: 8000, bess: 8000, tobit: 8000, maud: 8000 };
const AT_HOME = ['idle', 'speak', 'alert'];
/** 10% over a ceiling is a rounding matter; more is a different model. */
const SLACK = 1.1;

function box(json) {
  const text = Buffer.from(JSON.stringify(json).padEnd(Math.ceil(JSON.stringify(json).length / 4) * 4)), b = Buffer.alloc(20 + text.length);
  b.writeUInt32LE(0x46546c67, 0); b.writeUInt32LE(2, 4); b.writeUInt32LE(b.length, 8); b.writeUInt32LE(text.length, 12); b.write('JSON', 16); text.copy(b, 20);
  return b;
}
test('the check itself: reads triangles, influences and texture memory', () => {
  const j = readGlb(box({ accessors: [{ count: 8, type: 'VEC3', componentType: 5126 }, { count: 36, type: 'SCALAR', componentType: 5123 }, { count: 8, type: 'VEC4', componentType: 5121 }], meshes: [{ primitives: [{ attributes: { POSITION: 0, JOINTS_0: 2, JOINTS_1: 2 }, indices: 1 }] }] }));
  const m = meshInfo(j, j.meshes[0]);
  assert.equal(m.triangles, 12); assert.equal(m.influences, 8); assert.equal(m.bytes, 72 + 96 + 32 + 32);
  const k = Buffer.alloc(80); k.write('\u00abKTX 20\u00bb', 'latin1'); [1024, 1024, 0, 8, 1, 11].forEach((v, i) => k.writeUInt32LE(v, 20 + i * 4));
  assert.equal(readKtx2(k).gpuBytes, Math.round((8 * MB * 4) / 3));
  assert.throws(() => readGlb(Buffer.from('nope')), /not a GLB/);
});

test('what one night fetches stays under 12.25 MB, 18 with the finest stone, and all five places together under 64', (t) => {
  const every = files(ASSETS), size = (list) => list.reduce((s, f) => s + fs.statSync(f).size, 0), of = (area) => [...filesFor(area), ...filesAfter(area)];
  if (!every.length) return t.skip('no assets in this checkout yet');
  // A place that is still shut (AREA_COUNT) is fetched by nobody. It counts from the day it opens, and until then it has a limit of its own.
  const open = new Set(PLACE_KEYS.slice(0, AREA_COUNT).flatMap((_, a) => of(a))), shut = PLACE_KEYS.slice(AREA_COUNT).map((_, i) => new Set(of(AREA_COUNT + i).filter((f) => !open.has(f)))), key = (f) => path.relative(ASSETS, f).split(path.sep).join('/');
  const all = every.filter((f) => !shut.some((s) => s.has(key(f)))), total = size(all);
  for (const [i, s] of shut.entries()) { const more = size(every.filter((f) => s.has(key(f)))); t.diagnostic(`${PLACE_KEYS[AREA_COUNT + i]}, still shut: ${(more / MB).toFixed(1)} MB more`); assert.ok(more < 5 * MB, `${PLACE_KEYS[AREA_COUNT + i]}: ${(more / MB).toFixed(1)} MB`); }
  t.diagnostic(`${(total / MB).toFixed(1)} MB in ${all.length} files`);
  assert.ok(total < 64 * MB, `${(total / MB).toFixed(1)} MB`);
  // Nobody fetches all of it: a night has its own place and hers. The next place comes quietly while she plays.
  for (const [a, k] of PLACE_KEYS.entries()) { const need = new Set([...filesFor(a), ...filesWith(0)]), fine = new Set(filesAfter(a)), one = size(every.filter((f) => need.has(key(f)))), more = size(every.filter((f) => fine.has(key(f)))); t.diagnostic(`a night in the ${k}: ${(one / MB).toFixed(1)} MB, and ${(more / MB).toFixed(1)} for a picture that can show it`); assert.ok(one < 12.25 * MB && one + more < 18 * MB, `${k}: ${(one / MB).toFixed(1)} and ${(more / MB).toFixed(1)} MB`); }
});

for (const id of [...Object.keys(TRIS), ...Object.keys(PEOPLE)]) test(`character ${id}: triangles, bones, influences and clips`, (t) => {
  const f = path.join(ASSETS, 'char', `${id}.glb`);
  if (!fs.existsSync(f)) return t.skip('not in this checkout yet');
  const j = glb(f), infos = j.meshes.map((m) => meshInfo(j, m)), bad = [], home = id in PEOPLE, painted = infos.every((m) => !m.attributes.has('COLOR_0')), [ceiling, kB, sides] = painted ? PAINT[PAINT_OF[id] ?? 'common'] : [home ? PEOPLE[id] : TRIS[id]], most = ceiling;
  if (painted !== PAINTED.has(id)) bad.push(painted ? 'is painted, and PAINTED in src/engine/files.ts does not know it: its pictures would come late' : 'has colours in its corners, and src/engine/files.ts asks for pictures');
  if (painted) {
    let all = 0; for (const [i, k] of ['color', 'normal', 'surface'].entries()) { const p = path.join(ASSETS, 'char', `${id}_${k}.ktx2`); if (!fs.existsSync(p)) { bad.push(`no ${k}`); continue; } const x = ktx2(p); all += fs.statSync(p).size / 1000; if (x.width > sides[i] || x.height > sides[i]) bad.push(`${k} is ${x.width}x${x.height}, and nobody sees more than ${sides[i]}: run tools/art/hi/slim.py`); if (x.levels < Math.floor(Math.log2(x.width)) + 1) bad.push(`${k} has ${x.levels} mip levels`); }
    t.diagnostic(`pictures: ${all.toFixed(0)} KB`); if (all > kB) bad.push(`pictures of ${all.toFixed(0)} KB, the ceiling is ${kB}`);
  }
  const tris = infos.reduce((s, m) => s + m.triangles, 0), joints = j.skins?.[0]?.joints ?? [], names = joints.map((n) => j.nodes[n].name), clips = (j.animations ?? []).map((a) => a.name);
  t.diagnostic(`${tris} triangles, ${joints.length} bones, ${clips.length} clips, ${(fs.statSync(f).size / 1024).toFixed(0)} KB`);
  if (tris > most * SLACK) bad.push(`${tris} triangles, the ceiling is ${most}`);
  if (infos.length !== 1 || infos[0].primitives !== 1) bad.push('must be one mesh with one primitive, because each extra one is a draw call per character');
  if (j.skins?.length !== 1) bad.push(`${j.skins?.length ?? 0} skeletons`);
  if (joints.length > 40) bad.push(`${joints.length} bones, the ceiling is 40`);
  if (infos.some((m) => m.influences > 4)) bad.push('more than one set of joints per vertex');
  for (const a of [...(painted ? [] : ['COLOR_0', 'TEXCOORD_1']), 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0', 'NORMAL']) if (!infos.every((m) => m.attributes.has(a))) bad.push(`no ${a}`);
  if (j.images?.length || j.textures?.length) bad.push('carries textures; a body has them beside it or none');
  for (const b of home ? ['root', 'hips', 'spine', 'chest', 'neck', 'head', 'handL', 'handR', 'weapon'] : id === 'wickhound' || id === 'goose' ? BONES : [...BONES, 'hips', 'handR']) if (!names.includes(b)) bad.push(`no bone called ${b}`);
  if (home && names.includes('flame')) bad.push('has a flame bone, and the living do not burn');
  for (const c of home ? AT_HOME : [...EVERYONE, ...CLIPS[id]]) if (!clips.includes(c)) bad.push(`no clip called ${c}`);
  assert.equal(bad.length, 0, `\n  ${bad.join('\n  ')}`);
});

/** The five beside the Mourner, and what they bring: [triangles, most kB, bones it needs, clips it needs]. */
const SKILLS = CLIPS.mourner, SPINE = ['root', 'hips', 'spine', 'chest', 'neck', 'head', 'handL', 'handR', 'weapon', 'lantern', 'flame'], ALIKE = ['idle', 'walk', 'run', 'hit', 'death'];
const COMPANY = {
  ringer: [14000, 420, [...SPINE, 'bell'], [...ALIKE, ...SKILLS]], sexton: [14000, 420, SPINE, [...ALIKE, ...SKILLS]], teller: [14000, 420, [...SPINE, 'skep'], [...ALIKE, ...SKILLS]], bidder: [14000, 420, SPINE, [...ALIKE, ...SKILLS]],
  eater: [14000, 420, [...SPINE, 'bowl', 'bag'], [...ALIKE, ...SKILLS]], table: [11000, 220, ['root', 'chair', 'loaf'], ['idle', 'rise', 'death', 'sit', 'stuck']],
  guest: [1500, 100, ['root', 'head', 'handL', 'handR'], [...ALIKE, 'attack', 'attack2', 'alert']], horse: [2500, 100, ['root', 'head'], ['idle', 'run']],
  headstone: [600, 40, ['root'], ['idle']], skep: [600, 40, ['root'], ['idle']], bell_frame: [600, 40, ['root', 'bell'], ['idle']], grave: [1400, 60, ['root'], ['idle']],
};
for (const [id, [plain, kBPlain, bones, wanted]] of Object.entries(COMPANY)) test(`character ${id}: triangles, size, bones and clips`, (t) => {
  const [most, pictures, sides] = PAINTED.has(id) ? PAINT[PAINT_OF[id]] : [plain, 0, []], kB = pictures ? 560 : kBPlain;
  if (pictures) { let all = 0; for (const [i, k] of ['color', 'normal', 'surface'].entries()) { const p = path.join(ASSETS, 'char', `${id}_${k}.ktx2`), x = ktx2(p); all += fs.statSync(p).size / 1000; assert.ok(x.width <= sides[i] && x.height <= sides[i], `${k} is ${x.width}x${x.height}: run tools/art/hi/slim.py`); } assert.ok(all <= pictures, `pictures of ${all.toFixed(0)} KB, the ceiling is ${pictures}`); }
  const f = path.join(ASSETS, 'char', `${id}.glb`), j = glb(f), infos = j.meshes.map((m) => meshInfo(j, m)), tris = infos.reduce((s, m) => s + m.triangles, 0), size = fs.statSync(f).size / 1024;
  const names = j.skins[0].joints.map((n) => j.nodes[n].name), clips = j.animations.map((a) => a.name);
  t.diagnostic(`${tris} triangles, ${names.length} bones, ${clips.length} clips, ${size.toFixed(0)} KB`);
  assert.ok(tris <= most, `${tris} triangles, the ceiling is ${most}`); assert.ok(size <= kB, `${size.toFixed(0)} KB, the ceiling is ${kB}`); assert.ok(names.length <= 39, `${names.length} bones`);
  assert.equal(infos.length, 1); assert.equal(infos[0].primitives, 1);
  assert.deepEqual(bones.filter((b) => !names.includes(b)), []); assert.deepEqual(wanted.filter((c) => !clips.includes(c)), []);
  if (id === 'guest') assert.ok(!names.includes('flame'), 'the guests carry no flame, ever');
});

test('the heaviest fight leaves room for the dungeon under 1.5 million triangles', async (t) => {
  const has = Object.keys(TRIS).every((id) => id === 'osmer' || fs.existsSync(path.join(ASSETS, 'char', `${id}.glb`)));
  if (!has) return t.skip('not every character is in this checkout yet');
  // Sixty dead in the mix of the Row of Names, all of them in the picture, and all of them in both of the high tier's shadow cascades, with the lighter triangles that shadows are drawn with.
  // The most it could ever be: as if every one of them stood right before the camera. As they are drawn (LEVEL in src/engine/characters.ts) it is some 360,000, and the hall takes 330,000 (bench/cost.mjs).
  let seen = 0, cast = 0;
  for (const [id, n] of [['mourner', 1], ['tallowed_a', 22], ['tallowed_b', 20], ['wickhound', 8], ['chandler', 7], ['tollman', 3]]) { const d = await drawnAs(path.join(ASSETS, 'char', `${id}.glb`)); t.diagnostic(`${id}: ${d.whole} triangles, ${d.shadow} in a shadow, ${d.lying} on the floor`); /* A dog a metre high is 180 pixels tall at the nearest zoom and never the 440 (LEVEL.near) from which a body is drawn whole: it has the lighter triangles always, as many as the fallen. */ seen += n * (id === 'wickhound' ? d.lying : d.whole); cast += n * d.shadow * 2; }
  t.diagnostic(`${seen} triangles of characters and ${cast} of their shadows, which leaves ${1500000 - seen - cast} for everything else`);
  assert.ok(seen + cast < 950000, `characters and their shadows take ${seen + cast} triangles`);
});

/** Name of every top-level node with a mesh at or below it, with those meshes. */
function piecesOf(j) {
  const out = new Map(), below = (i) => { const n = j.nodes[i]; return [...(n.mesh !== undefined ? [n.mesh] : []), ...(n.children ?? []).flatMap(below)]; };
  for (const i of j.scenes[j.scene ?? 0].nodes) { const meshes = below(i); if (meshes.length) out.set(j.nodes[i].name, meshes); }
  return out;
}
test('the check itself: finds a piece whose mesh hangs below its name', () => {
  const j = { scenes: [{ nodes: [0, 1, 4] }], nodes: [{ name: 'bench', mesh: 0 }, { name: 'brazier', children: [2, 3] }, { name: 'body', mesh: 1 }, { name: 'flame' }, { name: 'empty' }] };
  assert.deepEqual([...piecesOf(j)], [['bench', [0]], ['brazier', [1]]]);
});

/** What every place builds of its own timber (tools/art/kit_yard.py), the abbey too: the shared kit has them no more. */
const YARD = ['bench', 'table', 'crate', 'barrel', 'chest', 'chest_open'];
test('every place has its own benches, tables, crates, barrels and chests', () => { for (const k of PLACE_KEYS) { const p = piecesOf(glb(path.join(ASSETS, `kit_${k}.glb`))); for (const n of YARD) assert.ok(p.has(n), `kit_${k} has no ${n}`); } });

test('dungeon kit: every piece is there and under its ceiling', (t) => {
  const f = path.join(ASSETS, 'kit.glb');
  if (!fs.existsSync(f)) return t.skip('not in this checkout yet');
  const both = ['kit', 'kit_elder'].map((n) => glb(path.join(ASSETS, `${n}.glb`))), kit = art.slice(art.indexOf('Pieces (triangle ceilings'), art.indexOf('Flames are not modelled')), bad = [];
  // "`floor_a/b/c` (2x2 m slabs, 120), `bench`, `lectern`, `table` (300)": names run up to the bracket whose last number is their ceiling.
  const want = new Map(); let open = [];
  for (const m of kit.matchAll(/`([a-z_/]+)`|\(([^)]*)\)/g)) {
    if (m[1]) { const [first, ...more] = m[1].split('/'); open.push(first, ...more.map((x) => first.replace(/[a-z]$/, x))); } else { const n = Number(/(\d{2,})\s*$/.exec(m[2])?.[1]); for (const p of open) want.set(p, n || Infinity); open = []; }
  }
  assert.ok(want.size > 35, `read only ${want.size} pieces from docs/ART.md`);
  // As engine/kit.ts reads it: a piece is a top node of the file. One with candles holds its mesh below it, beside its flames.
  // What the abbey has a newer one of is in a file of its own (tools/split_kit.mjs), and nothing is in both.
  const pieces = new Map(both.flatMap((j) => [...piecesOf(j)].map(([name, meshes]) => [name, meshes.map((i) => [j, i])])));
  assert.equal(pieces.size, both.reduce((n, j) => n + piecesOf(j).size, 0), 'a piece is in both files');
  let heaviest = 0;
  for (const [name, max] of want) {
    if (YARD.includes(name)) { assert.ok(!pieces.has(name), `${name} is in the shared kit, and every place has its own`); continue; }
    const meshes = pieces.get(name);
    if (!meshes) { bad.push(`${name} is missing`); continue; }
    if (meshes.length > 1) { bad.push(`${name} has ${meshes.length} meshes, and the engine keeps only one`); continue; }
    const [j, at] = meshes[0], m = meshInfo(j, j.meshes[at]);
    heaviest = Math.max(heaviest, m.triangles);
    if (m.triangles > max * SLACK) bad.push(`${name}: ${m.triangles} triangles, the ceiling is ${max}`);
    for (const a of ['NORMAL', 'TEXCOORD_0', 'TEXCOORD_1', 'COLOR_0']) if (!m.attributes.has(a)) bad.push(`${name}: no ${a}`);
  }
  if (both.some((j) => (j.materials?.length ?? 0) > 1)) bad.push('more than one material; all pieces share one');
  t.diagnostic(`${want.size} pieces, heaviest ${heaviest} triangles`);
  assert.equal(bad.length, 0, `\n  ${bad.join('\n  ')}`);
});

for (const [whose, file, LIMIT, PIECES] of [['Weir', 'kit_weir', 'WEIR_LIMIT', WEIR_PIECES], ['Long Field', 'kit_field', 'FIELD_LIMIT', FIELD_PIECES], ['Round', 'kit_snow', 'SNOW_LIMIT', SNOW_PIECES]]) test(`the ${whose}'s kit: the pieces the plan knows, each under the ceiling its script gives it, as for the abbey`, () => {
  const read = (f, name) => fs.readFileSync(path.join(ROOT, `tools/art/${f}.py`), 'utf8').split(`${name} = dict(`)[1].split(')')[0], ceilings = new Map([...`${read(file, LIMIT)}, ${read('kit_yard', 'YARD_LIMIT')}`.matchAll(/(\w+)=(\d+)/g)].map((m) => [m[1], Number(m[2])]));
  const j = glb(path.join(ASSETS, `${file}.glb`)), pieces = piecesOf(j), bad = [];
  assert.deepEqual([...pieces.keys()].sort(), [...PIECES, ...YARD].sort());
  for (const [name, meshes] of pieces) {
    const n = meshInfo(j, j.meshes[meshes[0]]).triangles;
    if (meshes.length > 1) bad.push(`${name} has ${meshes.length} meshes`);
    if (n > ceilings.get(name) * SLACK) bad.push(`${name}: ${n} triangles, the ceiling is ${ceilings.get(name)}`);
  }
  assert.equal(bad.length, 0, `\n  ${bad.join('\n  ')}`);
});

test('textures: array textures of 8 layers with a full mip chain', (t) => {
  const all = files(path.join(ASSETS, 'tex')).filter((f) => f.endsWith('.ktx2'));
  if (!all.length) return t.skip('not in this checkout yet');
  const bad = []; let gpu = 0;
  for (const f of all) {
    const k = ktx2(f), name = path.basename(f, '.ktx2'); gpu += k.gpuBytes;
    t.diagnostic(`${name}: ${k.width}x${k.height}, ${k.layers} layers, ${k.levels} mips, about ${(k.gpuBytes / MB).toFixed(1)} MB on the graphics card`);
    // The finest level of the normals and the roughness is a file of its own (tools/splitktx.mjs): the pair makes the whole chain.
    // The Round's ground (snowground.ts) has lean, height and colour of its own in one, and is read near the camera from edge to edge: whole, in one file.
    const two = !name.endsWith('albedo') && name !== 'snow_ground', fine = name.endsWith('_fine'), whole = two ? 512 >> (fine ? 0 : 1) : 512;
    if (fine ? k.levels !== 1 : k.levels < Math.log2(Math.max(k.width, k.height)) + 1) bad.push(`${name} has ${k.levels} mip levels, so it will shimmer and read slowly`);
    if (['albedo', 'normal', 'orm'].includes(name) && k.layers !== 8) bad.push(`${name} has ${k.layers} layers, not 8`);
    if (k.width !== whole || k.height !== whole) bad.push(`${name} is ${k.width}x${k.height}, not ${whole}x${whole}`);
    if (two && !fine && !all.some((o) => path.basename(o) === `${name}_fine.ktx2`)) bad.push(`${name} has no finest level beside it: run tools/splitktx.mjs`);
    if (k.width % 4 || k.height % 4) bad.push(`${name} is not a multiple of 4 wide and high, which block compression needs`);
  }
  // The other 750 MB of the 1 GB budget belong to render targets, shadow maps and geometry.
  if (gpu > 250 * MB) bad.push(`textures take ${(gpu / MB).toFixed(0)} MB on the graphics card`);
  assert.equal(bad.length, 0, `\n  ${bad.join('\n  ')}`);
});

test('no picture is shipped uncompressed to the graphics card by accident', (t) => {
  const big = files(ASSETS).filter((f) => /\.(png|jpe?g|webp|exr|hdr)$/i.test(f) && fs.statSync(f).size > 1.5 * MB);
  t.diagnostic(`${files(ASSETS).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)).length} plain pictures`);
  assert.deepEqual(big.map(rel), []);
});

test('ASSETS.md lists everything under public/', () => {
  const shipped = files(path.join(ROOT, 'public')).map(rel);
  if (!shipped.length) return;
  const f = path.join(ROOT, 'ASSETS.md');
  assert.ok(fs.existsSync(f), 'there is no ASSETS.md, and the brief asks for every asset and its licence in it');
  const text = fs.readFileSync(f, 'utf8');
  // A folder listed with a trailing slash, or as folder/*, covers what is in it.
  const missing = shipped.filter((s) => { const parts = s.split('/'); const names = [s, s.replace(/^public\//, ''), parts.at(-1)]; for (let i = 1; i < parts.length; i++) names.push(`${parts.slice(0, i).join('/')}/`, `${parts.slice(1, i).join('/')}/`); return !names.some((x) => x.length > 7 && text.includes(x)); });
  assert.deepEqual(missing, []);
});
