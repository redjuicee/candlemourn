import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { LOOKS, Wardrobe, HABITS, ALL_PARTS } from '../../src/engine/looks.ts';
import { dyeing } from '../../src/engine/dresses.ts'; import { PARTS } from '../../src/engine/worn.ts';
import { Model, Transform } from '../../src/game/components.ts'; import { ModelId, MODEL_FILES } from '../../src/game/ids.ts';

test('every kind of the abbey and the school has at least four looks and three coats, and no look twice', () => {
  for (const id of [ModelId.TallowedA, ModelId.TallowedB, ModelId.Chandler, ModelId.Tollman, ModelId.Wickhound, ModelId.Slate, ModelId.Monitor]) { const l = LOOKS[id]!; assert.ok(l.parts.length >= 4 && l.coats.length >= 3); assert.equal(new Set(l.parts).size, l.parts.length); for (const p of l.parts) assert.ok((p & 1) === 1 && p <= ALL_PARTS); }
});
test('the dead of the Long Field too: the many have looks and coats, the few have coats', () => {
  const g = LOOKS[ModelId.Gleaner]!; assert.ok(g.parts.length >= 6 && new Set(g.parts).size === g.parts.length); for (const id of [ModelId.Gleaner, ModelId.Crowman, ModelId.Mower]) { const l = LOOKS[id]!; assert.ok(l.coats.length >= 4 && HABITS[id]!.length >= 2); for (const p of l.parts) assert.ok((p & 1) === 1 && p <= ALL_PARTS); }
});
test('the numbers of the parts are those of the art scripts', () => {
  const said = { tallowed_a: ModelId.TallowedA, tallowed_b: ModelId.TallowedB, chandler: ModelId.Chandler, tollman: ModelId.Tollman, wickhound: ModelId.Wickhound, drowned: ModelId.Drowned, eelwife: ModelId.Eelwife, lockman: ModelId.Lockman, slate: ModelId.Slate, monitor: ModelId.Monitor, gleaner: ModelId.Gleaner, neighbour: ModelId.Neighbour, lamplighter: ModelId.Lamplighter, coalman: ModelId.Coalman, goose: ModelId.Goose };
  for (const [file, id] of Object.entries(said)) {
    const s = fs.readFileSync(new URL(`../../tools/art/hi/${file}.py`, import.meta.url), 'utf8'), n = [...s.match(/^PART = dict\((.*)\)$/m)![1]!.matchAll(/=(\d+)/g)].map((m) => +m[1]!), all = LOOKS[id]!.parts.reduce((m, p) => m | p, 0);
    for (let p = 1; p < 24; p++) if (all & (1 << p)) assert.ok(n.includes(p), `${file}: part ${p} is worn and not made`);
    for (const p of n) assert.ok(all & (1 << p), `${file}: part ${p} is made and never worn`);
    assert.equal(MODEL_FILES[id], file);
  }
});
test('neighbours are never the same, and somebody once dressed stays so', () => {
  const w = new Wardrobe(), many = 60, ids = Int32Array.from({ length: many }, (_, i) => i + 1);
  for (const e of ids) { Model.id[e] = ModelId.TallowedA; Model.seed[e] = (e * 0.37) % 1; Transform.x[e] = (e % 8) * 1.1; Transform.z[e] = Math.floor(e / 8) * 1.1; }
  for (const e of ids) assert.equal(w.dress(e, e + 1000, ids, many), true);
  let same = 0, near = 0;
  for (const a of ids) for (const b of ids) if (a < b && Math.hypot(Transform.x[a]! - Transform.x[b]!, Transform.z[a]! - Transform.z[b]!) < 1.2) { near++; if (w.look[a] === w.look[b] && w.coat[a] === w.coat[b]) same++; }
  assert.ok(near > 80); assert.equal(same, 0);
  const l = w.look[5]; assert.equal(w.dress(5, 1005, ids, many), false); assert.equal(w.look[5], l); assert.ok(HABITS[ModelId.TallowedA]!.includes(w.habit[5]!));
});
test('a painted hero: as she came nothing is dyed; her second coat and what is dear to her have colours', () => {
  const out = new Float32Array((PARTS.length + 1) * 4), none = new Uint8Array(PARTS.length); dyeing(0, false, none, out); for (let i = 0; i < out.length; i += 4) assert.equal(out[i + 3], 0);
  dyeing(0, true, Uint8Array.of(3, 0, 0, 40, 1), out); assert.equal(out[3], 1); assert.ok(out[2]! > out[0]! * 3, 'blue'); assert.ok(out[7]! > 0.9 && out[7]! < 1); assert.equal(out[11], 0); assert.ok(out[19]! > 1.5, 'beloved'); assert.ok(out[23]! > 0.9);
});
