/** What a fight says back (engine/moments.ts), and that nothing pressed a moment too early is lost. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { BREATH, LIFT, MANY, Moments } from '../../src/engine/moments.ts';
import { Elite, Health, Transform } from '../../src/game/components.ts';
import { damage } from '../../src/game/damage.ts';
import { resetStrikes, strike } from '../../src/game/enemies/strikes.ts';
import { Mind } from '../../src/game/enemies/mind.ts';
import { Button, STEP, type Game } from '../../src/game/game.ts';
import { Bar, CLASS_KEYS, SkillId, TelegraphShape } from '../../src/game/ids.ts';
import { kitFor } from '../../src/game/player/kits/index.ts';
import { P } from '../../src/game/player/state.ts';
import { FIRST, MOST, wordFor } from '../../src/game/words/moments.ts';
import { arena, post, tap } from './arena.ts';

const FRAME = 1 / 60;
/** A quiet room, and a crowd in it that can be finished by the number. */
function crowd(n: number) {
  const a = arena(3, 7, []), m = new Moments(), all: number[] = [];
  for (let i = 0; i < n; i++) all.push(post(a.g, 5 + (i % 10) * 2, 5 + Math.floor(i / 10) * 2, 10));
  m.frame(a.g, FRAME, false);
  const finish = (k: number) => { for (let i = 0; i < k; i++) damage(a.g, all.pop()!, a.g.player, 1000, 0, 1, 0, 0); };
  const wait = (s: number, still = false) => { for (let t = 0; t < s; t += FRAME) { a.s.step(STEP); m.frame(a.g, FRAME, still); } };
  return { ...a, m, all, finish, wait };
}

test('five at once: embers from each, one breath of 0.18 s at the most, and they are counted once', () => {
  const { g, m, finish, wait } = crowd(20);
  finish(4); m.frame(g, FRAME, false);
  assert.equal(m.fell, 0); assert.equal(m.clock(FRAME), FRAME, 'four are not many');
  wait(0.1); finish(3); m.frame(g, FRAME, false);
  assert.equal(m.fell, 7);
  let real = 0, game = 0; for (let i = 0; i < 60; i++) { real += FRAME; game += m.clock(FRAME); }
  assert.ok(Math.abs(real - game - BREATH.seconds * (1 - BREATH.pace)) < 1e-6);
  wait(MANY.quiet + 0.1);
  assert.equal(m.told, 1); assert.equal(m.total, 7);
  // The next crowd comes too soon for another breath, and for another word.
  finish(6); m.frame(g, FRAME, false);
  assert.equal(m.fell, 6); assert.equal(m.clock(FRAME), FRAME);
  wait(1); assert.equal(m.told, 1);
});

test('five one after the other are not many', () => {
  const { m, finish, wait } = crowd(8);
  for (let i = 0; i < 8; i++) { finish(1); wait(0.15); }
  assert.equal(m.told, 0); assert.equal(m.clock(1), 1);
});

test('no breath while a blow is about to land on her, nor for whoever asked for less movement', () => {
  const blow = (at: number, delay: number) => {
    const { g, m, finish } = crowd(6), p = g.player, by = post(g, 21, 20);
    resetStrikes(g); strike(g, by, SkillId.TollSlam, TelegraphShape.Circle, Transform.x[p]! + at, Transform.z[p]!, 0, 1, 2, 0, delay, 5, 0, true);
    finish(6); m.frame(g, FRAME, false); return m.clock(FRAME) < FRAME;
  };
  assert.equal(blow(0, 0.6), false); assert.equal(blow(9, 0.6), true, 'that one is not for her'); assert.equal(blow(0, 1.6), true, 'that one is a long way off');
  const { g, m, finish, wait } = crowd(6);
  finish(6); m.frame(g, FRAME, true);
  assert.equal(m.clock(FRAME), FRAME); assert.equal(m.fell, 6);
  wait(0.5, true); assert.equal(m.told, 1);
});

test('the light comes up for the last of a hall and for one of the well-remembered, and goes again', () => {
  const { g, m, all, finish, wait } = crowd(LIFT.least + 1);
  const d = g.dungeon as unknown as { packs: unknown[]; rooms: unknown[] }; d.packs = [{ id: 0, room: 0 }]; d.rooms = [{ place: 'pouring' }];
  for (const e of all) Mind.from[e] = 0;
  finish(LIFT.least); wait(0.3); assert.equal(m.lift, 0, 'one is left');
  finish(1); wait(LIFT.comes); assert.ok(m.lift > 0.9);
  wait(LIFT.seconds); assert.equal(m.lift, 0);
  const e = post(g, 20, 24, 10); g.world.add(e, Elite); Mind.from[e] = -1; damage(g, e, g.player, 1000, 0, 1, 0, 0);
  wait(LIFT.comes); assert.ok(m.lift > 0.9);
});

test('the word has the right number in it, and is not the same one twice', () => {
  assert.equal(wordFor(FIRST - 1, 0), ''); assert.match(wordFor(8, 0), /^Eight\./); assert.match(wordFor(12, 5), /^Twelve\./); assert.match(wordFor(20, 1), /^Twenty\./); assert.equal(wordFor(MOST, 0), wordFor(300, 0));
  for (let n = FIRST; n <= MOST; n++) for (let t = 0; t < 5; t++) { assert.notEqual(wordFor(n, t), wordFor(n, t + 1)); assert.doesNotMatch(wordFor(n, t), /[#\u2014]|undefined/); }
});

const BUTTONS = [[Bar.Second, Button.Second], [Bar.Q, Button.Q], [Bar.W, Button.W], [Bar.E, Button.E], [Bar.R, Button.R], [Bar.Step, Button.Step], [Bar.Drink, Button.Drink]] as const;
const casts = (g: Game, from: number, skill: number) => { let n = 0; for (let i = from; i < g.events.head; i++) if (g.events.type[i % 1024] === Ev.Cast && g.events.c[i % 1024] === skill) n++; return n; };
CLASS_KEYS.forEach((name, cls) => {
  test(`${name}: everything on the bar pressed 0.15 s too early happens as soon as it can`, () => {
    for (const [at, button] of BUTTONS) {
      const { s, g, p } = arena(6, 7, [], cls), skill = kitFor(cls).bar[at]!, from = g.events.head;
      post(g, 23, 20); g.ps.flame = g.ps.flameMax; Health.hp[p] = Health.max[p]! * 0.5;
      if (at === Bar.Step) g.ps.stepCharges = 0;
      // The right button waits for its own clip, not for a cooldown.
      if (at === Bar.Second) P.secondReady = g.time + 0.15; else g.ps.cooldown[skill] = 0.15;
      tap(g, button, 23, 20);
      s.step(STEP); assert.equal(casts(g, from, skill), 0, `place ${at} waits`);
      for (let i = 0; i < 9; i++) s.step(STEP);
      assert.equal(casts(g, from, skill), 1, `place ${at}`);
    }
  });
});
