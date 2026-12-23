/** What a stranger and somebody who comes back meet first: the picture of each fight, the line on the title page, and what is said when. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { flatDungeon, flatNav } from '../harness.ts';
import { AREA_COUNT, CLASS_COUNT } from '../../src/game/ids.ts';
import { newGame } from '../../src/game/state.ts';
import { newSave } from '../../src/game/save.ts';
import { CLASSES } from '../../src/game/text.ts';

const wrong: string[] = [], calls = new Set<string>(); let called = 0;
/** A pen that writes nothing, and says so when it is given something that is no number. */
const pen = new Proxy({ globalAlpha: 1 } as Record<string, unknown>, {
  get: (t, k: string) => (k in t ? t[k] : (...a: unknown[]) => { called++; calls.add(k); for (const x of a) if (typeof x === 'number' && !Number.isFinite(x)) wrong.push(k); if ((k === 'arc' && (a[2] as number) < 0) || (k === 'ellipse' && ((a[2] as number) < 0 || (a[3] as number) < 0))) wrong.push(`${k} of a circle smaller than nothing`); return { addColorStop() {} }; }),
  set: (t, k: string, v) => { if (typeof v === 'number' && !Number.isFinite(v)) wrong.push(k); if (typeof v === 'string' && v.includes('NaN')) wrong.push(`${k} ${v}`); t[k] = v; return true; },
});
Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => pen, setAttribute() {}, width: 480, height: 280 }) } });
const { Plays, ROUND, TELLS } = await import('../../src/ui/plays.ts'), { leftOff } = await import('../../src/ui/left.ts'), { LEFT, HINT, HINT_IDS } = await import('../../src/ui/say.ts');

test('each of the six has a picture of how they fight, whole at every moment', () => {
  const p = new Plays(); assert.equal(TELLS.length, CLASS_COUNT);
  for (let c = 0; c < CLASS_COUNT; c++) { assert.ok(TELLS[c]! > 0 && TELLS[c]! < ROUND); const before = called; for (let t = 0; t < ROUND; t += 0.04) p.draw(c, t); assert.ok(called - before > 5000, `${c}`); }
  assert.deepEqual([...new Set(wrong)], []);
});
test('what each plays like is said in one breath', () => { for (const c of CLASSES) for (const [i, l] of c.about.entries()) assert.ok(l.length <= (i ? 100 : 112), `${c.name}: ${l.length}`); });
test('whoever comes back reads where they were', () => {
  assert.equal(LEFT.where.length, AREA_COUNT);
  const d = flatDungeon(40), g = newGame(d, flatNav(d), 1, { ...newSave(1), night: 3 });
  g.run.area = 1; assert.equal(leftOff(g), 'The Ringer, night 3, at the Weir.');
  g.home.bundle = { x: 0, z: 0, items: [] } as never; assert.equal(leftOff(g), 'The Ringer, night 3, at the Weir. What you dropped is waiting there.');
  g.level.state = 'ended'; assert.equal(leftOff(g), 'The Ringer. Night 3 is over, and the candle is out.');
  for (let a = 0; a < AREA_COUNT; a++) { g.level.state = 'playing'; g.run.area = a; assert.doesNotMatch(leftOff(g), /[~#+]|undefined/); }
  g.run.job = 1; assert.match(leftOff(g), /^The Ringer, out on a small job: .+\.$/);
});
test('what a light on the floor means is said after how to strike, and before what is only good to know', () => {
  const at = (id: keyof typeof HINT) => HINT_IDS.indexOf(id); assert.ok(at('reap') < at('sign') && at('sign') < at('lance') && at('wickstep') < at('sign'));
});
