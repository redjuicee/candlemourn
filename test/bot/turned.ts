/**
 * What the things that turn a skill into another do to a night (data/finds.ts, TURNS and the three belongings that ask for a way of playing), against a good
 * ordinary set of the same worth: node test/bot/turned.ts [--class n] [--seeds 2] [--who average,good] [--night 4]
 */
import { FIND, TURNS, type FindId } from '../../src/game/data/finds.ts';
import { PEAL } from '../../src/game/data/ringer.ts';
import { type Game } from '../../src/game/game.ts';
import { Bar, CLASS_KEYS, Rarity, SLOT_COUNT } from '../../src/game/ids.ts';
import { BELONGINGS, buildItem, slotOf } from '../../src/game/keepsakes.ts';
import { refreshStats } from '../../src/game/player/state.ts';
import { cherishedWith } from '../../src/game/systems/loot.ts';
import { CHERISHED, findItem, ITEMS, type AffixId } from '../../src/game/text.ts';
import { AFFIX_VALUE, SLOT_AFFIXES, SLOT_IDS, SLOT_SHARE, SLOT_STAT } from '../../src/game/data/items.ts';
import { HABITS } from './kits.ts';
import { playRun, TRY } from './play.ts';
import { PROFILES } from './profiles.ts';
import { loadRig } from './rig.ts';

const arg = (k: string, d: string) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1]! : d; };
const seeds = +arg('seeds', '2'), night = +arg('night', '4'), who = arg('who', 'average').split(','), LEVEL = 9;
for (const p of Object.values(PROFILES)) { p.equip = 0; p.loot = 0; p.chest = 0; p.read = 0; }
const value = (id: AffixId, slot: number) => Math.round((AFFIX_VALUE[id].base + AFFIX_VALUE[id].perLevel * (LEVEL - 1)) * SLOT_SHARE[slot]!);
/** Every place filled: her own stat and two good lines, always the same ones. */
const plain = (slot: number, base = ITEMS.find((i) => slotOf(i) === slot && !i.for)?.id ?? '') => { const stats = [SLOT_STAT[slot]!, ...SLOT_AFFIXES[slot]!.filter((s) => s !== SLOT_STAT[slot]).slice(0, 2)]; return buildItem(findItem(base)!, LEVEL, stats, stats.map((s) => value(s, slot))); };
/** The same with one line fewer, as cherished things have. */
const dear = (g: Game, f: FindId) => { const it = cherishedWith(g, f, LEVEL, Rarity.Cherished), stats = [SLOT_STAT[it.slot]!, SLOT_AFFIXES[it.slot]!.filter((s) => s !== SLOT_STAT[it.slot])[0]!]; return buildItem(findItem(it.base)!, LEVEL, stats, stats.map((s) => value(s, it.slot))); };
function dress(g: Game, wear: readonly string[]) {
  for (let s = 0; s < SLOT_COUNT; s++) g.ps.equipped[s] = ITEMS.some((i) => slotOf(i) === s && !i.for) ? plain(s) : plain(s, ITEMS.find((i) => i.slot === SLOT_IDS[s] && i.for === CLASS_KEYS[g.ps.cls])!.id);
  for (const w of wear) if (CHERISHED.some((c) => c.effect === w)) { const it = dear(g, w as FindId); g.ps.equipped[it.slot] = it; } else { let n = 0; for (const b of BELONGINGS.filter((q) => q.of === w)) if (n++ < 4) g.ps.equipped[slotOf(b)] = plain(slotOf(b), b.id); }
  refreshStats(g); g.ps.flame = g.ps.flameMax;
}
/** For somebody who has read the line: Peal is held until it is all there, and the bowl for two helpings more. */
for (const h of [HABITS[1]!, HABITS[5]!]) for (const u of h.uses as unknown as { at: number; way?: number; hold?: { longest: number; on: () => boolean } }[]) if (!u.way && u.at === (h.cls === 1 ? Bar.Second : Bar.Q)) u.hold = { longest: h.cls === 1 ? PEAL.contact + FIND.holdIt.full + 0.06 : 1.7, on: () => holds };
let holds = false;

const rig = loadRig(false, +arg('area', '0')), only = arg('class', '');
TRY.night = night; TRY.gifts = false;
for (let cls = 0; cls < 6; cls++) {
  if (only !== '' && !only.split(',').includes(String(cls))) continue;
  TRY.cls = cls;
  const [a, b] = [TURNS[cls * 2]!, TURNS[cls * 2 + 1]!], tries: (readonly string[])[] = arg('sets', '') ? arg('sets', '').split('/').map((s) => (s === '-' ? [] : s.split('+'))) : [[], [a], [b], [a, b], ['lisle'], ['rook'], ['quay']];
  for (const w of who) {
    let was = 0;
    for (const wear of tries) {
      holds = wear.includes('holdIt') || wear.includes('heldOut');
      let seconds = 0, deaths = 0, boss = 0, ended = '';
      for (let s = 0; s < seeds; s++) {
        let on = false; const r = playRun(rig, 11 + s * 7, w, (bot) => { if (!on) { on = true; dress(bot.g, wear); } });
        seconds += Object.values(r.fight).reduce((n, v) => n + v, 0); deaths += r.deaths.length; boss += r.boss.seconds; ended += r.ending === 'finished' ? '.' : '!';
      }
      if (wear.length === 0) was = seconds;
      console.log(`${CLASS_KEYS[cls]!.padEnd(8)} ${w.padEnd(8)} ${(wear.join('+') || 'ordinary').padEnd(24)} fights ${(seconds / seeds).toFixed(0).padStart(4)} s ${((was / seconds) * 100).toFixed(0).padStart(4)}%  the last ${(boss / seeds).toFixed(0).padStart(3)} s  deaths ${(deaths / seeds).toFixed(1)}  ${ended}`);
    }
  }
}
