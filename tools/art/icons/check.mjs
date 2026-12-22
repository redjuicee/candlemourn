// Every id the game uses has a picture, no picture is left over, and no cell is shared.
//   node tools/art/icons/check.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { BELONGINGS, ITEMS, CHERISHED, SKILL_PICTURES } from '../../../src/game/text.ts';

const dir = new URL('../../../public/assets/icons/', import.meta.url);
const a = JSON.parse(fs.readFileSync(new URL('atlas.json', dir), 'utf8'));
// Those with a `pic` share the picture of another until they have one of their own.
const items = [...ITEMS, ...CHERISHED, ...BELONGINGS].filter((i) => !i.pic);
const same = (have, want, what) => assert.deepEqual([...have].sort(), [...want].sort(), what);
same(Object.keys(a.keepsakes), items.map((i) => i.id), 'keepsakes');
same(Object.keys(a.skills), new Set(SKILL_PICTURES.flat()), 'skills');
same(Object.keys(a.slots), new Set(items.map((i) => i.slot)), 'slots');
same(Object.keys(a.things), ['penny', 'bundle', 'door'], 'things of the house');
const cells = [a.keepsakes, a.skills, a.slots, a.things].flatMap((g) => Object.values(g));
assert.equal(new Set(cells.map(String)).size, cells.length, 'two pictures share a cell');
for (const [x, y] of cells) assert.ok(x >= 0 && x < a.cols && y >= 0 && y < a.rows, 'cell outside the atlas');
const bytes = fs.readdirSync(dir).reduce((n, f) => n + fs.statSync(new URL(f, dir)).size, 0);
assert.ok(bytes < 2_050_000, `icons take ${bytes} bytes`);
console.log(`${cells.length} pictures, all accounted for, ${(bytes / 1024).toFixed(0)} KB in all`);
