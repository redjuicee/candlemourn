// Keeps the words fit to show and the scenes fit to place. Run: node --test test/story.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from '../src/game/text.ts';
import { VIGNETTES } from '../src/game/data/vignettes.ts';

const art = readFileSync(new URL('../docs/ART.md', import.meta.url), 'utf8');
const lore = readFileSync(new URL('../docs/LORE.md', import.meta.url), 'utf8');

/** Every string in a value, with the path to it. */
function* strings(value, path = '') {
  if (typeof value === 'string') yield [path, value];
  else if (value && typeof value === 'object') for (const k of Object.keys(value)) yield* strings(value[k], `${path}.${k}`);
}
const shown = Object.entries(T).filter(([, v]) => typeof v !== 'function').flatMap(([k, v]) => [...strings(v, k)]);

test('every line fits in 70 characters', () => {
  assert.deepEqual(shown.filter(([, s]) => s.length > 70).map(([p, s]) => `${p} ${s.length}: ${s}`), []);
  const fight = [...strings(T.OSMER)].filter(([, s]) => s.length > 56);
  assert.deepEqual(fight, []);
});

test('no dashes, old-fashioned English or stock phrases', () => {
  const bad = /[\u2013\u2014]|\b(thee|thou|thy|ancient|evil|chosen|darkness|doom|cursed|undead|demon|soul|souls|destiny|prophecy|eternal|legendary|realm)\b/i;
  assert.deepEqual(shown.filter(([, s]) => bad.test(s)), []);
});

test('the finished: enough, no duplicates, nobody alone in a tie', () => {
  assert.ok(T.FINISHED.length >= 90);
  for (const key of ['name', 'line']) assert.equal(new Set(T.FINISHED.map((f) => f[key])).size, T.FINISHED.length, key);
  const ties = new Map();
  for (const f of T.FINISHED) if (f.tie) ties.set(f.tie, (ties.get(f.tie) ?? 0) + 1);
  assert.ok(ties.size >= 12);
  for (const [tie, n] of ties) assert.ok(n >= 2, tie);
  for (const f of T.FINISHED) assert.ok(!f.line.endsWith('.'), f.name);
  const decks = T.dealFinished(Math.random);
  assert.equal(new Set(Object.values(decks).flat()).size, T.FINISHED.length);
});

test('flavour lines, items and effects are all different', () => {
  const all = [...T.ITEMS, ...T.CHERISHED];
  for (const key of ['id', 'name', 'flavour']) assert.equal(new Set(all.map((i) => i[key])).size, all.length, key);
  assert.equal(new Set(T.CHERISHED.map((c) => c.effect)).size, 12);
  for (const slot of ['snuffer', 'shroud', 'lantern', 'ring']) {
    assert.ok(T.ITEMS.filter((i) => i.slot === slot).length >= 6, slot);
  }
});

test('the lamp memories are word for word from the story', () => {
  for (const line of Object.values(T.LAMP_MEMORIES)) assert.ok(lore.includes(`*${line}*`), line);
});

test('scenes use real pieces, real inscriptions and stay in their footprint', () => {
  const kit = art.slice(art.indexOf('## Dungeon kit'), art.indexOf('## Textures'));
  const inscriptions = new Map(Object.entries(T.INSCRIPTIONS).flatMap(([place, l]) => l.map((i) => [i.id, place])));
  assert.ok(VIGNETTES.length >= 24);
  assert.equal(new Set(VIGNETTES.map((v) => v.id)).size, VIGNETTES.length);
  for (const v of VIGNETTES) {
    if (v.inscription) assert.equal(inscriptions.get(v.inscription), v.place, v.id);
    for (const p of v.pieces) {
      const family = p.piece.replace(/_[abc]$/, '');
      assert.ok(kit.includes(`\`${p.piece}\``) || kit.includes(`\`${family}_a`), `${v.id}: ${p.piece}`);
    }
    for (const p of [...v.pieces, ...(v.figures ?? [])]) {
      assert.ok(Math.abs(p.x) <= v.w / 2 && Math.abs(p.z) <= v.d / 2, `${v.id}: ${p.piece ?? p.kind} is outside`);
    }
    for (const f of v.figures ?? []) {
      const a = (f.rot * Math.PI) / 180;
      const x = f.x + Math.sin(a) * (f.pace ?? 0);
      const z = f.z + Math.cos(a) * (f.pace ?? 0);
      assert.ok(Math.abs(x) <= v.w / 2 && Math.abs(z) <= v.d / 2, `${v.id}: ${f.kind} walks out`);
    }
  }
});
