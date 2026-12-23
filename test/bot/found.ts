/**
 * What somebody has found by night so and so, without a fight: every night's things fall as they fall in a night (about so many, `--each`), whatever is
 * cherished or somebody's is kept, and she goes where Tobit says or she doesn't: node test/bot/found.ts [--class 0,2,3] [--lives 40] [--nights 20] [--each 14]
 */
import { SET_IDS, TURNS, type FindId } from '../../src/game/data/finds.ts';
import { AREA_COUNT, CLASS_KEYS, Rarity } from '../../src/game/ids.ts';
import { hearSay, heardOf } from '../../src/game/rumours.ts';
import { Simulation } from '../../src/game/run.ts';
import { newSave, nextNight, readSave, toSave, type Save } from '../../src/game/save.ts';
import { newGame } from '../../src/game/state.ts';
import { systems } from '../../src/game/systems.ts';
import { dropLoot } from '../../src/game/systems/loot.ts';
import { Transform } from '../../src/game/components.ts';
import type { Item } from '../../src/game/game.ts';
import { flatDungeon, flatNav } from '../harness.ts';

const arg = (k: string, d: string) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1]! : d; };
const lives = +arg('lives', '40'), nights = +arg('nights', '20'), each = +arg('each', '14');

export interface Life { cherished: number[]; turning: number[]; set: number[]; first: number; second: number; whole: number; ways: Set<string> }
export function life(cls: number, seed: number, follows: boolean): Life {
  const out: Life = { cherished: [], turning: [], set: [], first: 99, second: 99, whole: 99, ways: new Set() }, has = new Map<string, Item>();
  let save: Save = newSave(cls); save.candles = save.candles.map((_, i) => (i < AREA_COUNT ? 1 : 0));
  for (let n = 1; n <= nights; n++) {
    const d = flatDungeon(), g = newGame(d, flatNav(d), seed * 1000 + n, save), sim = new Simulation(g, systems); sim.init(); g.ps.godMode = true; sim.step(1 / 60);
    hearSay(g); const said = heardOf(g); g.run.area = said && follows ? said.area : (seed + n) % AREA_COUNT;
    for (let i = 0; i < each; i++) {
      g.level.lampsLit = Math.min(4, Math.floor(i / 3)); g.ps.level = 1 + Math.floor(i * 0.6);
      dropLoot(g, Transform.x[g.player]! + 3, Transform.z[g.player]! + 3, g.ps.level, Rarity.Plain);
      g.ps.floorItems.forEach((it, k) => { if (!it) return; if ((it.rarity >= Rarity.Cherished || it.of) && !has.has(it.base)) { has.set(it.base, it); if (it.rarity >= Rarity.Cherished || it.of) g.ps.stash.push(it); } g.ps.floorItems[k] = null; });
    }
    // Whatever she keeps lies in the cupboard, as many as there are: this counts what is found, not what there is room for.
    const all = [...has.values()], turns = all.filter((i) => TURNS.includes(i.effect as FindId)), best = Math.max(0, ...SET_IDS.map((s) => all.filter((i) => i.of === s).length));
    for (const t of turns) out.ways.add(t.effect!);
    out.cherished.push(all.filter((i) => i.rarity >= Rarity.Cherished).length); out.turning.push(turns.length); out.set.push(best);
    if (turns.length && out.first === 99) out.first = n; if (turns.length > 1 && out.second === 99) out.second = n; if (best >= 4 && out.whole === 99) out.whole = n;
    save = toSave(g); save = { ...readSave(JSON.stringify(save))!, nightsDone: n, night: n }; save = nextNight(save); g.world.reset();
  }
  return out;
}
if (process.argv[1]?.endsWith('found.ts')) for (const cls of arg('class', '0,2,3').split(',').map(Number)) for (const follows of [false, true]) {
  const all = Array.from({ length: lives }, (_, s) => life(cls, s + 1, follows)), mid = (f: (l: Life) => number) => all.map(f).sort((a, b) => a - b)[Math.floor(lives / 2)]!, late = (f: (l: Life) => number) => all.map(f).sort((a, b) => a - b)[Math.floor(lives * 0.85)]!;
  const at = (n: number) => `night ${n}: cherished ${mid((l) => l.cherished[n - 1]!)}, turning ${mid((l) => l.turning[n - 1]!)}, best set ${mid((l) => l.set[n - 1]!)}`;
  console.log(`${CLASS_KEYS[cls]!.padEnd(8)} ${follows ? 'follows Tobit' : 'goes anywhere'}  first turning thing night ${mid((l) => l.first)} (85%: ${late((l) => l.first)})  second ${mid((l) => l.second)}  first whole set night ${mid((l) => l.whole)} (85%: ${late((l) => l.whole)})  ${at(6)}; ${at(10)}; ${at(Math.min(20, nights))}`);
}
