// Keeps the words fit to show and the scenes fit to place. Run: node --test test/story.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from '../src/game/text.ts';
import { VIGNETTES } from '../src/game/data/vignettes.ts';
import { ASKED_GIFTS, COMPANY_GIFTS, NOTICE_GIFTS } from '../src/game/data/askedgifts.ts';
import { TURNS } from '../src/game/data/finds.ts';
import { JOB_GIFTS } from '../src/game/data/jobgifts.ts';

const art = readFileSync(new URL('../docs/ART.md', import.meta.url), 'utf8');
const lore = readFileSync(new URL('../docs/LORE.md', import.meta.url), 'utf8');

/** Every string in a value, with the path to it. */
function* strings(value, path = '') {
  if (typeof value === 'string') yield [path, value];
  else if (value && typeof value === 'object') for (const k of Object.keys(value)) yield* strings(value[k], `${path}.${k}`);
}
const shown = Object.entries(T).filter(([, v]) => typeof v !== 'function').flatMap(([k, v]) => [...strings(v, k)]);

test('every line fits in 70 characters', () => {
  assert.deepEqual(shown.filter(([p, s]) => s.length > (/^CLASSES\.\d\.about/.test(p) ? 130 : /^(KEEPERS\.\d|HESTER)\.memories/.test(p) ? 90 : 70)).map(([p, s]) => `${p} ${s.length}: ${s}`), []);
  const fight = T.KEEPERS.flatMap((k) => [...strings(k.says), ...strings(k.first)]).filter(([, s]) => s.length > 56);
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
  const all = [...T.ITEMS, ...T.CHERISHED, ...T.BELONGINGS];
  for (const key of ['id', 'name', 'flavour']) assert.equal(new Set(all.map((i) => i[key])).size, all.length, key);
  assert.equal(new Set(T.CHERISHED.map((c) => c.effect)).size, 32 + 24 + 2 + 5 + JOB_GIFTS.filter(Boolean).length + ASKED_GIFTS.length + COMPANY_GIFTS.length + TURNS.length + NOTICE_GIFTS.length);
  assert.equal(new Set(T.CHERISHED.map((c) => c.effectText)).size, 32 + 24 + 2 + 5 + JOB_GIFTS.filter(Boolean).length + ASKED_GIFTS.length + COMPANY_GIFTS.length + TURNS.length + NOTICE_GIFTS.length);
  // Six people and then three more, four things each in four places, and a ferryman's six in six, one of them a lantern; and every picture that is borrowed is there.
  assert.equal(T.BELONGINGS.length, 24 + 6 + 12);
  for (const who of new Set(T.BELONGINGS.map((b) => b.of))) { const things = T.BELONGINGS.filter((b) => b.of === who); assert.equal(new Set(things.map((b) => b.slot)).size, who === 'tallis' ? 6 : 4, who); assert.ok(things.some((b) => b.slot === 'lantern'), who); }
  for (const i of all) if (i.pic) assert.ok(T.ITEMS.some((b) => b.id === i.pic && b.slot === i.slot), i.id);
  // Four weapons and five cherished things for each of the five who came after the Mourner.
  assert.equal(T.ITEMS.length, 28 + 24 + 4 * 5);
  for (const who of ['ringer', 'sexton', 'teller', 'bidder', 'eater']) { assert.equal(T.ITEMS.filter((i) => i.for === who).length, 4, who); assert.equal(T.CHERISHED.filter((i) => i.for === who).length, 5 + 2, who); }
  for (const slot of ['snuffer', 'shroud', 'lantern', 'ring', 'hood', 'gloves', 'boots', 'brooch']) {
    assert.ok(T.ITEMS.filter((i) => i.slot === slot).length >= 6, slot);
    assert.ok(T.CHERISHED.filter((i) => i.slot === slot).length >= 2, slot);
  }
  for (const slot of ['hood', 'gloves', 'boots', 'brooch']) {
    assert.equal(T.ITEMS.filter((i) => i.slot === slot).length, 6, slot);
    assert.equal(T.CHERISHED.filter((i) => i.slot === slot && !i.for && !JOB_GIFTS.includes(i.id) && !ASKED_GIFTS.includes(i.id) && !COMPANY_GIFTS.includes(i.id) && !NOTICE_GIFTS.includes(i.id)).length, slot === 'brooch' ? 5 : 4, slot);
  }
  for (const i of all) assert.ok(i.name.length <= 30, i.name);
});

test('the people of the Late House: enough to say, nobody repeats anybody', () => {
  const said = [...strings(T.NPC_LINES)].map(([, s]) => s).concat(T.IDA_EVENINGS.flat().map((l) => l.line));
  assert.deepEqual(said.filter((s, i) => said.indexOf(s) !== i), []);
  assert.deepEqual(T.NPC_KEYS, Object.keys(T.NPC_LINES));
  const needs = { ida: ['stashed', 'taken', 'full', 'bagFull'], bess: ['bought', 'sold', 'tooPoor', 'bagFull'], tobit: ['bought', 'sold', 'tooPoor', 'bagFull'], maud: ['strengthened', 'changed', 'tooPoor', 'full'] };
  for (const [who, moments] of Object.entries(needs)) {
    const l = T.NPC_LINES[who];
    assert.equal(l.greet.length, 8, who);
    for (const m of ['again', 'idle', 'bye']) assert.ok(l[m].length >= 3, `${who} ${m}`);
    for (const m of moments) assert.ok(l[m].length >= 2, `${who} ${m}`);
  }
  assert.equal(T.npcGreeting(3, 2, true, 0), T.NPC_LINES.tobit.greet[1]);
  assert.ok(T.NPC_LINES.tobit.again.includes(T.npcGreeting(3, 40, true, 7)));
  assert.equal(T.npcLine(0, 'idle', 3), '');
});

test('six evenings by the fire, and her name is the last thing in them', () => {
  assert.equal(T.IDA_EVENINGS.length, 6);
  for (const e of T.IDA_EVENINGS) assert.ok(e.length >= 3 && e.length <= 6);
  // The player is not told who she is, and does not see her name before the Mourner says it.
  const relation = /\b(mothers?|mum|mam|ma|daughters?|parents?)\b/i;
  for (const v of [T.NPC_LINES, T.IDA_EVENINGS, T.NPCS, T.IDA_BEFORE, T.HOUSE_UI, T.NIGHT_OPENINGS, T.HINTS]) assert.deepEqual([...strings(v)].filter(([, s]) => relation.test(s)), []);
  const lines = T.IDA_EVENINGS.flat(), at = lines.findIndex((l) => l.line.includes('Ida'));
  assert.equal(lines[at].by, 'you');
  assert.ok(at >= T.IDA_EVENINGS.slice(0, 5).flat().length);
  assert.deepEqual(lines.filter((l) => l.by === 'you').length, 1);
  for (const who of T.NPC_KEYS) assert.deepEqual([...strings(T.NPC_LINES[who])].filter(([, s]) => /\bIda\b/.test(s)), [], who);
  assert.equal(T.npcName(1, 5), T.IDA_BEFORE);
  assert.equal(T.npcName(1, 6), 'Ida');
  assert.equal(T.npcName(4, 0), 'Sister Maud');
});

test('each of the six is spoken to: a greeting from everybody, one line of Osmer, one at the end', () => {
  assert.equal(T.CLASS_SAYS.length, 6); assert.equal(T.FOR_CLASS[1], 'For the Ringer');
  const relation = /\b(mothers?|mum|mam|ma|daughters?|sons?|parents?|child|children)\b/i, all = [];
  T.CLASS_SAYS.forEach((c, cls) => {
    for (const k of ['sent', 'trade', 'osmer', 'end']) { assert.ok(c[k].length > 10, `${cls} ${k}`); all.push(c[k]); }
    assert.ok(c.osmer.length <= 56, c.osmer); for (const h of Object.values(c.hints)) assert.ok(h.length <= 64, h);
    T.NPC_KEYS.forEach((who, i) => { const said = T.npcGreeting(i + 1, 1, true, 0, cls); all.push(said); assert.equal(said, c.greet ? c.greet[who] : T.NPC_LINES[who].greet[0]); assert.equal(T.npcGreeting(i + 1, 2, true, 0, cls), T.NPC_LINES[who].greet[1]); });
    // Ida speaks of a small one, never of whom, and never of more than one.
    const e = T.idaEvening(1, cls); assert.equal(e.length, T.IDA_EVENINGS[1].length); assert.equal(e[0].line, c.trade);
    assert.deepEqual([c.trade, c.greet?.ida ?? ''].filter((s) => relation.test(s) || /\b(small ones|others?|all of you|both)\b/i.test(s)), []);
    assert.equal(T.openingFor(cls).length, 3); assert.equal(T.darkFor(cls).length, T.ENDING.dark.length); assert.equal(T.slotName(0, cls), T.CLASSES[cls].weapon);
  });
  assert.equal(new Set(all).size, all.length);
  // What anybody may be told is true of anybody.
  const only = /\b(mourner|snuffer|reap|cinder lance|wickstep|dawnfall)\b/i;
  for (const [k, v] of Object.entries({ hints: T.HINTS, opening: T.OPENING.slice(1), nights: T.NIGHT_OPENINGS, deaths: T.DEATH_LINES, ending: T.ENDING, npcs: T.NPC_LINES, evenings: T.IDA_EVENINGS, osmer: T.OSMER, ui: T.UI, who: T.WHO })) assert.deepEqual([...strings(v)].filter(([, s]) => only.test(s)), [], k);
});

test('house labels: eight places, numbers where they belong, one opening for each heavier night', () => {
  assert.equal(T.HOUSE_UI.slots.length, 8);
  assert.equal(T.withNumber(T.HOUSE_UI.night, 3), 'Night 3');
  assert.equal(T.NIGHT_OPENINGS.length, 7);
  for (const [k, v] of Object.entries(T.HOUSE_UI)) if (typeof v === 'string') assert.ok(v.length > 0 && v.split('#').length <= 2, k);
});

test('whoever keeps a candle has something for every moment, a first line for each of the six, three memories and something to be told', () => {
  for (const k of T.KEEPERS) {
    assert.deepEqual(Object.keys(k.says), Object.keys(T.OSMER)); assert.equal(k.phases.length, 3); assert.equal(k.first.length, T.CLASSES.length); assert.equal(k.memories.length, 3); assert.equal(k.last.length, 2);
    for (const line of k.first) assert.ok(line.length > 10, line);
    assert.ok(k.tells.length >= 1); k.tells.forEach((t, i) => assert.ok(i === k.tells.length - 1 || t.answer, `${k.name} says nothing to "${t.word}"`));
  }
  const places = readFileSync(new URL('../docs/PLACES.md', import.meta.url), 'utf8');
  for (const line of T.KEEPERS[1].memories) assert.ok(places.includes(`*${line}*`), line);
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

test('more nights: every kindness, trait, condition and pay has its words, and they fit', async () => {
  const d = await import('../src/game/data/nights.ts'), w = await import('../src/game/words/nights.ts');
  assert.deepEqual(Object.keys(w.KINDNESSES), [...d.KINDNESS_IDS]); assert.deepEqual(Object.keys(w.TRAITS), [...d.TRAIT_IDS]); assert.deepEqual(Object.keys(w.CONDITIONS), [...d.CONDITION_IDS]); assert.deepEqual(Object.keys(w.PAYS), [...d.PAY_IDS]);
  assert.equal(d.KINDNESS_COUNT, d.SHARED_KINDNESSES + 6 * d.CLASS_KINDNESSES); assert.equal(d.CONDITION_WEIGHT.length, d.CONDITION_IDS.length);
  for (const k of Object.values(w.KINDNESSES)) { assert.ok(k.name.length <= 28, k.name); assert.ok(k.line.length <= 60, k.line); assert.ok(k.from.length <= 60, k.from); }
  for (const c of Object.values(w.CONDITIONS)) assert.ok(c.line.length <= 60, c.line);
  assert.ok(!/[\u2013\u2014]/.test(JSON.stringify(w)), 'a dash');
});

test('what the four say about what has happened: enough, short, said once, true of anybody, and never what she is to you', async () => {
  const h = await import('../src/game/words/house.ts');
  const lines = [...strings(h.REMARKS)].map(([, s]) => s), told = [...h.THREADS.flatMap((t) => t.lines), ...h.IDA_LATER.flat().map((l) => l.line)], every = [...lines, ...told];
  assert.ok(lines.length >= 85, `${lines.length}`); assert.equal(h.THREADS.length, 6); assert.equal(h.IDA_LATER.length, T.IDA_EVENINGS.length + 3);
  assert.deepEqual(every.filter((s) => s.length > 70), []); assert.deepEqual(every.filter((s) => /[\u2013\u2014]/.test(s)), []);
  const before = new Set([...strings(T.NPC_LINES)].map(([, s]) => s).concat(T.IDA_EVENINGS.flat().map((l) => l.line))); assert.deepEqual(every.filter((s, i) => before.has(s) || every.indexOf(s) !== i), []);
  assert.deepEqual(every.filter((s) => /\b(mothers?|mum|mam|ma|daughters?|sons?|parents?|child|children|small ones|Ida|mourner|ringer|sexton|teller|bidder|sin-eater|snuffer|souls?|ancient|evil|darkness)\b/i.test(s)), []);
  for (const e of h.IDA_LATER) { assert.ok(e.length >= 3 && e.length <= 6); assert.ok(e.every((l) => l.by !== 'you'), 'she has said her two words'); }
  // Everybody has something to say about each of the other places, and about being beaten.
  for (const id of ['weir', 'hester', 'field', 'harvey', 'school', 'allbright', 'known.school', 'three', 'beaten', 'sitting', 'remembered', 'beloved']) assert.deepEqual(Object.keys(h.REMARKS[id]), [...T.NPC_KEYS], id);
});

test('two stories of twelve letters: 25 to 45 words, different hands, the first ends at the Late House, the second is signed once', async () => {
  const { LETTERS, LETTERS_UI, STORY } = await import('../src/game/words/letters.ts');
  assert.equal(LETTERS.length, 24); assert.equal(LETTERS.length, (await import('../src/game/data/happenings.ts')).LETTERS); assert.equal(new Set(LETTERS.map((l) => l.id)).size, 24); assert.ok(new Set(LETTERS.map((l) => l.hand)).size >= 8);
  for (const l of LETTERS) { const n = l.text.split(' ').length; assert.ok(n >= 25 && n <= 45, `${l.id} ${n}`); assert.ok(!/[\u2013\u2014]/.test(l.to + l.text + l.from), l.id); }
  // The lamps tell these, and nobody else does.
  assert.deepEqual(LETTERS.filter((l) => /Linnet|scar|one hat|sit down/i.test(l.text)), []); assert.equal(LETTERS[STORY - 1].from, 'The Late House'); assert.ok(LETTERS_UI.name && LETTERS_UI.second);
  // He never signs, and she never lets on until the last.
  const two = LETTERS.slice(STORY); two.forEach((l, i) => assert.equal(l.hand, i % 2 ? 'agnes' : 'perrin', l.id));
  assert.ok(two.every((l) => (l.hand === 'perrin') === (l.from === ''))); assert.deepEqual(two.filter((l) => /Perrin|Lowe/.test(l.to + l.text)).map((l) => l.id), ['bag']);
});
