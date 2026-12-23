/**
 * What a cherished thing is worth: whole nights from real saves with whatever she wears in its place doing this, that or nothing.
 *   node test/bot/treasures.ts /tmp/saves --effects none,lightsOut,statues [--slot hood] [--nights 8] [--steps 5] [--classes eater] [--who average,good] [--seeds 2] [--out rows.json]
 */
import { readdirSync, readFileSync, writeFileSync, writeSync } from 'node:fs';
import { AREA_COUNT, SLOT_COUNT } from '../../src/game/ids.ts';
import { nextNight, readSave } from '../../src/game/save.ts';
import { last, oneNight, PLAY, trySet, wearing } from './economy.ts';

const dir = process.argv[2]!, arg = (n: string, or: string) => { const i = process.argv.indexOf('--' + n); return i < 0 ? or : process.argv[i + 1] ?? or; }, list = (n: string, or: string) => arg(n, or).split(',').filter(Boolean);
PLAY.happens = 1; trySet(list('set', ''));
const slot = Number(arg('slot', '0')), rows: unknown[] = [], most = Number(arg('seeds', '1')), nights = list('nights', '8').map(Number);
if (!(slot < SLOT_COUNT)) throw new Error('slot is a number');
for (const f of readdirSync(dir).sort()) {
  const [cls, by, seed, night] = f.replace('.json', '').split('-') as [string, string, string, string];
  if (!nights.includes(+night) || !list('who', 'average,good').includes(by) || !list('classes', cls).includes(cls) || +seed > most) continue;
  for (const heavy of list('steps', '5').map(Number)) for (let k = 0; k < Number(arg('reps', '1')); k++) for (const effect of list('effects', 'none')) {
    const s = readSave(readFileSync(`${dir}/${f}`, 'utf8'))!; s.heavy = heavy;
    const n = nextNight(s); n.run.area = (+night + +seed + k) % AREA_COUNT; n.run.heavy = heavy; wearing.slot = slot; wearing.effect = effect === 'none' ? null : effect;
    const { r } = oneNight(by, +seed * 1000 + +night + k * 100000, +night, n, 0, 8);
    rows.push({ cls, by, effect, heavy, area: n.run.area, seed: +seed, k, boss: r.boss, seconds: r.seconds, deaths: r.deaths, ending: r.ending, worst: r.worst, has: !!last!.ps.equipped[slot] });
    if (r.ending !== 'finished') writeSync(1, `${cls} ${by} ${seed} ${effect}: ${r.ending}, out ${r.deaths}\n`);
  }
}
const out = arg('out', ''); if (out) writeFileSync(out, JSON.stringify(rows));
