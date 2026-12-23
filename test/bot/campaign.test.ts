/** A few evenings of a whole life (campaign.ts), a few seconds each, through the real keeper of the save; and one spoiled save of every kind (broken.ts). The long ones are run by hand. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { life } from './campaign.ts';
import { spoil } from './broken.ts';

test('some evenings one after another, with everything there is at home: nothing breaks, is lost, or changes by being read', async () => {
  const texts: string[] = [];
  for (const cls of [0, 3]) {
    const t = await life(cls, 11 + cls, { nights: 4, who: 'average', quick: true, tell: false, brief: true, keep: (s) => texts.push(s) });
    assert.deepEqual(t.wrong, []); assert.ok(t.nights >= 4 && t.pages >= 4 && texts.length > 2);
  }
  const text = texts[texts.length - 1]!;
  for (let i = 0; i < 12; i++) { const { text: bad, how } = spoil(text, 12 + i), t = await life(0, i, { nights: 1, who: 'average', quick: true, tell: false, brief: true, text: bad }); assert.deepEqual(t.wrong.filter((w) => /^(crash|a thing|things|a save|wears|no )/.test(w.what)), [], how); }
});
