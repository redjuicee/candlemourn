/** Fire does what the data files say it does. Every balance figure leans on this: it was once ten times too strong. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Health, Transform } from '../../src/game/components.ts';
import { burn, spawnFighter } from '../../src/game/damage.ts';
import { ModelId, Side, SkillId } from '../../src/game/ids.ts';
import { STEP } from '../../src/game/game.ts';
import { spawnPlayer } from '../../src/game/player/player.ts';
import { addZone, combatSystem } from '../../src/game/systems/combat.ts';
import { statusSystem } from '../../src/game/systems/status.ts';
import { flatSim } from '../harness.ts';

const room = () => { const s = flatSim([combatSystem, statusSystem]); spawnPlayer(s.g); s.init(); return s; };

test('burning at 5 a second for 4 seconds takes about 20', () => {
  const s = room(), e = spawnFighter(s.g, ModelId.TallowedA, Side.Dead, 10, 10, 0, 1000, 0.4, 1);
  burn(s.g, e, s.g.player, 5, 4);
  for (let i = 0; i < 360; i++) s.step(STEP);
  const took = 1000 - Health.hp[e]!; assert.ok(took > 16 && took < 23, String(took));
});

test('a patch of fire hurts by its own number, on either side', () => {
  for (const mine of [true, false]) {
    const s = room(), e = mine ? spawnFighter(s.g, ModelId.TallowedA, Side.Dead, 10, 10, 0, 1000, 0.4, 1) : s.g.player;
    Transform.x[e] = 10; Transform.z[e] = 10; Health.hp[e] = Health.max[e] = 1000;
    addZone(s.g, mine ? SkillId.Vigil : SkillId.WaxPuddle, mine ? Side.Mourner : Side.Dead, mine ? s.g.player : -1, 10, 10, 2, 4, 9, 0, 0, 0);
    for (let i = 0; i < 360; i++) s.step(STEP);
    const took = 1000 - Health.hp[e]!; assert.ok(took > 30 && took < 42, `${mine}: ${took}`);
  }
});
