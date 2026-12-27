import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const read = (f: string) => fs.readFileSync(new URL(`../../src/engine/${f}`, import.meta.url), 'utf8');

/** `mrt({ output, gloss })` finds its two pictures by their names: once the first was called something else, and every river was black. */
test("the scene's two pictures keep the names that the water writes to", () => {
  const p = read('pipeline.ts'); assert.match(p, /seen!\.name = 'output'/); assert.match(p, /told\.name = 'gloss'/); assert.match(read('water.ts'), /mrt\(\{ output: look, gloss: told \}\)/);
  assert.doesNotMatch(p, /sceneBuf\.rt\.(texture|textures\[[01]\]!?)\.name = /);
});
