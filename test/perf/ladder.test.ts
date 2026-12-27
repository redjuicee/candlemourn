// What is given up while the card is behind, and how it comes back (engine/post/ladder.ts).
import assert from 'node:assert/strict';
import test from 'node:test';
import { LADDER, Ladder } from '../../src/engine/post/ladder.ts';

const names = [...new Set(LADDER.filter((r) => r.length > 1).map((r) => r[0] as string))];
function all(min = 0.5) {
  const l = new Ladder(), level: Record<string, number> = {}, seen: string[] = [];
  for (const n of names) { level[n] = 0; l.add(n, Math.max(...LADDER.filter((r) => r[0] === n).map((r) => r[1]!)), (v) => { level[n] = v; seen.push(`${n} ${v}`); }); }
  return { l, level, seen, least: l.close(min) };
}
/** What a picture asks for at this size with these things gone, as a share of the whole. */
const work = (l: Ladder, level: Record<string, number>) => { let left = 1; for (const r of LADDER) if (r.length > 1 && level[r[0]]! >= r[1]!) left -= r[2]!; return l.size ** 2 * left; };

test('nothing is given up while there is room, and everything at the bottom', () => {
  const { l, level, least } = all(); l.frame(1, 0.016); assert.equal(l.size, 1); assert.equal(l.rung, 0);
  l.frame(least, 0.016); assert.ok(Math.abs(l.size - 0.5) < 0.01, `${l.size}`); for (const n of names) assert.ok(level[n]! > 0, n);
});
test('on the way down it is never more than asked for, never much less, and the picture never jumps', () => {
  const { l, level, least } = all(); let was = 1;
  for (let room = 1; room > least; room -= 0.002) {
    l.frame(room, 0.016); const w = work(l, level); assert.ok(w <= room * room + 0.002, `${w} for ${room * room}`); assert.ok(w > room * room - 0.055, `${w} for ${room * room}`);
    assert.ok(Math.abs(l.size - was) < 0.06, `from ${was} to ${l.size}`); was = l.size;
  }
});
test('what costs little to miss goes before the picture gets small', () => {
  const { l, seen } = all(); for (let room = 1; l.size > 0.85; room -= 0.001) l.frame(room, 0.016);
  assert.ok(seen.includes('streaks 1') && seen.includes('haze 1') && !seen.includes('lights 1') && !seen.includes('streaks 2'), seen.join());
});
test('things come back one by one, with patience, and more of it when it was too soon', () => {
  const { l } = all(); l.frame(0.7, 0.016); const low = l.rung; assert.ok(low > 6);
  l.frame(1, 0.016); assert.equal(l.rung, low); assert.ok(l.size > 0.75, 'the size follows at once');
  let t = 0; while (l.rung === low) { l.frame(1, 0.1); t += 0.1; } assert.ok(t > 1.3 && t < 1.8, `${t}`); assert.ok(l.rung >= low - 2);
  l.frame(0.7, 0.016); assert.equal(l.rung, low); t = 0; while (l.rung === low) { l.frame(1, 0.1); t += 0.1; } assert.ok(t > 2.8, `${t}`);
  for (let i = 0; i < 900; i++) l.frame(1, 0.1); assert.equal(l.rung, 0);
});
test('room that trembles about a step does not make anything come and go', () => {
  const { l, seen } = all(); for (let i = 0; i < 6000; i++) l.frame(0.8 + 0.01 * Math.sin(i * 0.37), 0.016);
  assert.ok(seen.length <= 8, `${seen.length}: ${seen.join()}`);
});
test('when the card is asked how it does with all there is, all there is comes at once', () => {
  const { l, level } = all(); l.frame(0.5, 0.016); l.frame(1, 0.016, true); assert.equal(l.rung, 0); assert.equal(l.size, 1); for (const n of names) assert.equal(level[n], 0);
  l.frame(0.5, 0.016); assert.ok(l.rung > 0);
});
test('what fades is gone before its pass is left out, and is there before it can be seen', () => {
  const l = new Ladder(); let level = 0, k = 1; l.add('reflect', 2, (v) => { if (v === 2) assert.equal(k, 0); if (v < 2 && level === 2) assert.equal(k, 0); level = v; }, (v) => { assert.ok(level < 2 || v === 0); k = v; });
  l.close(0.5); for (let i = 0; i < 200; i++) l.frame(0.5, 0.016); assert.equal(level, 2); assert.equal(k, 0);
  for (let i = 0; i < 2000; i++) l.frame(1, 0.016); assert.equal(level, 0); assert.equal(k, 1);
});
test('a place that lacks some of the things has its sizes all the same; an unknown name is refused', () => {
  const l = new Ladder(); assert.ok(Math.abs(l.close(0.5) - 0.5) < 1e-9); l.frame(0.62, 0.016); assert.ok(Math.abs(l.size - 0.62) < 0.001);
  assert.throws(() => l.add('hero', 1, () => {}));
});
test('the speed test is told what had to go', () => {
  const { l } = all(); l.frame(1, 0.016); assert.match(l.text(), /nothing/); for (let i = 0; i < 3; i++) l.frame(0.93, 0.016); assert.match(l.text(), /streaks less 75%/); l.clear(); l.frame(0.93, 0.016); assert.match(l.text(), /100%/);
});
