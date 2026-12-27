/** Everything solid that light falls on is written down in docs/MATERIALS.md, with what it is made of. A new one that is not fails here; so does a row whose thing is gone. */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';

const root = new URL('../../', import.meta.url).pathname, read = (f: string) => fs.readFileSync(path.join(root, f), 'utf8');
const files = (fs.readdirSync(path.join(root, 'src'), { recursive: true }) as string[]).map((f) => `src/${f}`).filter((f) => f.endsWith('.ts') && !f.includes('/dev/') && !f.startsWith('src/ui/'));
/** Whatever makes a material that takes light, by itself or by `solid` and `solidThing` (engine/cheap.ts). */
const LIT = /new (?:Mesh(?:Standard|Physical|Lambert|Phong|Toon|SSS)(?:Node)?Material|LeanMaterial|PlainMaterial)\(|(?<![.\w])(?<!function )(?:solid\((?=v\.quality|quality|q\))|solidThing\()/g;
const doc = read('docs/MATERIALS.md'), lit = doc.slice(doc.indexOf('\n## Lit'), doc.indexOf('\n## Not lit')), rows = new Set([...lit.matchAll(/^\| `([^`]+)` \|/gm)].map((m) => m[1]!));

/** The names a piece of code gives a material: the first `.name =` after it, and all the strings in that. */
const named = (code: string) => { const m = code.match(/\bm\.name = ([^;]+);/); return m ? [...m[1]!.matchAll(/'([^']+)'/g)].map((x) => x[1]!) : []; };

const found = new Map<string, string>(), nameless: string[] = [];
for (const f of files) {
  const s = read(f); if (f === 'src/engine/cheap.ts') continue;
  for (const m of s.matchAll(LIT)) {
    // A body's material is made in one place and dressed in another (`material` in characters.ts); one bell is named by whoever asks for it.
    const names = f.endsWith('characters.ts') ? named(s.slice(s.indexOf("userData['character']"))) : /m\.name = name;/.test(s.slice(m.index, m.index + 160)) ? [...s.matchAll(/\bplain\([^']*'(fx [^']+)'/g)].map((x) => x[1]!) : named(s.slice(m.index, m.index + 1200));
    if (!names.length) nameless.push(`${f}:${s.slice(0, m.index).split('\n').length}`);
    for (const n of names) found.set(n, f);
  }
  for (const m of s.matchAll(/new Props\(\s*(?:'([^']+)'|(`fx hall \$\{name\}`)|(\w+))/g)) {
    if (m[1]) found.set(m[1], f); else if (m[2]) for (const k of s.matchAll(/\bmake\('([^']+)'/g)) found.set(`fx hall ${k[1]!}`, f); else if (m[3] !== 'name') nameless.push(`${f}: Props(${m[3]})`);
  }
}

test('every lit material has a name', () => assert.deepEqual(nameless, []));
test('every lit material and every prop has its row in docs/MATERIALS.md', () => { assert.ok(found.size > 50, `only ${found.size} found: has the way they are made changed?`); assert.deepEqual([...found].filter(([n]) => !rows.has(n)).map(([n, f]) => `${n} (${f})`), []); });
test('and no row is for something that is gone', () => assert.deepEqual([...rows].filter((n) => !found.has(n)), []));
test('a row says all there is to say', () => { for (const l of lit.split('\n')) if (/^\| `/.test(l)) { const c = l.split('|').slice(1, -1).map((x) => x.trim()); assert.ok(c.length === 9 || c.length === 4, l); assert.ok(c.every(Boolean), `an empty field: ${l}`); } });
