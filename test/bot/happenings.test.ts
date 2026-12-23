/** The test player can find and do the happenings, with nobody else in the house; and unless she is told to, she walks past them. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Corpse, Fighter, Health } from '../../src/game/components.ts';
import { damage } from '../../src/game/damage.ts';
import { HAPPEN_COUNTS, HAPPEN_IDS, Happen, Is, OWN, RARE } from '../../src/game/data/happenings.ts';
import { STEP } from '../../src/game/game.ts';
import { rareTonight, tonights } from '../../src/game/happenspots.ts';
import { Side } from '../../src/game/ids.ts';
import { generate } from '../../src/world/gen.ts';
import { things } from '../../src/game/systems/happenings.ts';
import { Bot } from './player.ts';
import { PROFILES } from './profiles.ts';
import { loadRig } from './rig.ts';

function walked(of: number, happens: boolean) {
  const area = Math.max(0, OWN.indexOf(of)); let night = OWN.includes(of) ? 3 : 2; const there = () => OWN.includes(of) || (RARE.includes(of) ? rareTonight(0, night) : tonights(0, night, 0)).includes(of); while (!there()) { night++; assert.ok(night < 99, HAPPEN_IDS[of]); }
  const sim = loadRig().make(5, area > 0 ? generate(5, area) : undefined, 0, night), { g } = sim, bot = new Bot(g, PROFILES['good']!, 1), all = g.world.query(Fighter, Health); bot.happens = happens; g.ps.godMode = true;
  let i = -1;
  for (let t = 0; t < 150; t += STEP) {
    bot.step(); sim.step(STEP);
    if (i < 0) { for (let k = 0; k < things.count; k++) if (things.of[k] !== of) things.is[k] = Is.Away; else { things.seen[k] = 1; if (i < 0) i = k; } }
    const her = of === Happen.change ? g.world.deref(things.ref[i]!) : -1;
    if (g.tick % 10 === 0) for (let k = all.count - 1; k >= 0; k--) { const e = all.ids[k]!; if (e !== her && Fighter.side[e] === Side.Dead && !g.world.has(e, Corpse)) damage(g, e, g.player, 1e6, 0, 0, 0, 0); }
    // The well and the cards are over as well when she has answered wrong or lost: the test player guesses.
    if (g.home.register.counts[HAPPEN_COUNTS[of]!] || (RARE.includes(of) && i >= 0 && things.is[i] === Is.Done)) return t;
    if (!happens && g.level.lampsLit === 3) break;
  }
  return -1;
}
test('each can be done by somebody on foot, in a minute or so and the way there', () => {
  for (let of = 0; of < HAPPEN_IDS.length; of++) { const t = walked(of, true); assert.ok(t > 0, `${HAPPEN_IDS[of]} is not done after 150 s`); }
});
test('she does not begin one that she was not told to begin', () => {
  for (const k of [Happen.gong, Happen.dinner, Happen.draught, Happen.stones]) assert.equal(walked(k, false), -1, HAPPEN_IDS[k]);
});
