/** All five classes can be played: the bar opens level by level, every button does something, nothing is left over after getting up again. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Ev } from '../../src/core/events.ts';
import { Health, Transform } from '../../src/game/components.ts';
import { EFFECT_IDS } from '../../src/game/data/items.ts';
import { OPENS_AT, UNLOCK } from '../../src/game/data/skills.ts';
import { Button, STEP } from '../../src/game/game.ts';
import { Bar, CLASS_KEYS, classOfSkill, SkillId } from '../../src/game/ids.ts';
import { kitFor } from '../../src/game/player/kits/index.ts';
import { refreshStats } from '../../src/game/player/state.ts';
import { newSave, readSave, toSave, withClass } from '../../src/game/save.ts';
import { newGame } from '../../src/game/state.ts';
import { flatDungeon, flatNav } from '../harness.ts';
import { arena } from './arena.ts';

const BUTTONS = [Button.Move, Button.Second, Button.Q, Button.W, Button.E, Button.R, Button.Step, Button.Drink];

CLASS_KEYS.forEach((name, cls) => {
  test(`${name}: its bar is its own, and every place on it works`, () => {
    const kit = kitFor(cls);
    assert.equal(kit.cls, cls); assert.equal(kit.bar.length, 8); assert.equal(kit.bar[Bar.Drink], SkillId.Chrism);
    kit.bar.forEach((id, at) => { assert.equal(UNLOCK[id], OPENS_AT[at], `place ${at}`); if (at < 7) assert.equal(classOfSkill(id), cls); });
    const { s, g } = arena(6, 7, [], cls), p = g.player, news = g.events.reader(), cast = new Set<number>();
    g.ps.level = 6; refreshStats(g);
    for (let at = 0; at < 8; at++) {
      Health.hp[p] = Health.max[p]! * 0.4; g.ps.flame = g.ps.flameMax; g.ps.cooldown.fill(0);
      g.input.aimX = Transform.x[p]! + 2; g.input.aimZ = Transform.z[p]!;
      g.input.held = g.input.pressed = BUTTONS[at]! | (at === 0 ? Button.Stand : 0);
      s.step(STEP); g.input.held = 0;
      for (let i = 0; i < 300; i++) s.step(STEP);
      while (news.next()) if (g.events.type[news.i] === Ev.Cast) cast.add(g.events.c[news.i]!);
      assert.ok(cast.has(kit.bar[at]!), `place ${at}`);
    }
  });
});

test('an old save is the Mourner\'s, and the house is shared', () => {
  const old = readSave('{"v":1,"seed":77,"night":3,"nightsDone":2,"best":400,"told":2,"pennies":50,"worn":[{"b":"daisy_hook","l":2,"a":[["damage",9]],"s":1,"c":0}],"bag":[],"stash":[{"b":"church_key","l":1,"a":[["damage",8]],"s":0,"c":0}]}')!;
  assert.equal(old.cls, 0); assert.equal(old.night, 3); assert.equal(old.worn[0]?.b, 'daisy_hook'); assert.equal(old.stash.length, 1);
  const ringer = readSave(JSON.stringify(withClass(old, 1)))!;
  assert.equal(ringer.cls, 1); assert.equal(ringer.night, 1); assert.equal(ringer.worn[0], null); assert.equal(ringer.pennies, 50); assert.equal(ringer.told, 2); assert.equal(ringer.stash[0]?.b, 'church_key');
  const g = newGame(flatDungeon(), flatNav(flatDungeon()), 1, ringer);
  assert.equal(g.ps.cls, 1);
  const back = readSave(JSON.stringify(withClass(toSave(g), 0)))!;
  assert.equal(back.night, 3); assert.equal(back.seed, 77); assert.equal(back.worn[0]?.b, 'daisy_hook'); assert.equal(back.nightsDone, 2);
  assert.equal(newSave(4).cls, 4);
  // Somebody else's weapon does not stay in her hand, however it got there.
  assert.equal(readSave('{"v":2,"cls":1,"others":[],"worn":[{"b":"daisy_hook","l":1,"a":[],"s":0,"c":0}]}')!.worn[0], null);
});

test('what the found things do fits into the one number they are kept in', () => { assert.ok(EFFECT_IDS.length <= 32); });
