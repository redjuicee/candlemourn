/**
 * The twelve who were asked after, each in whole nights played from real saves: how long they stand, what they cost, whether the night still ends, what they leave.
 *   node test/bot/named.ts /tmp/saves [--nights 3,8,15] [--steps 0,5] [--classes eater] [--who average,good] [--asked 0,1,2] [--asks 1] [--none 1: the same nights without them] [--set QUIRKS.net.damage=9] [--out rows.json]
 */
import { readdirSync, readFileSync, writeFileSync, writeSync } from 'node:fs';
import { forced, placeOf } from '../../src/game/askedafter.ts';
import { ASKED } from '../../src/game/data/asked.ts';
import { nextNight, readSave } from '../../src/game/save.ts';
import { type Night, oneNight, PLAY, trySet } from './economy.ts';

const dir = process.argv[2]!, arg = (n: string, or: string) => { const i = process.argv.indexOf('--' + n); return i < 0 ? or : process.argv[i + 1] ?? or; }, list = (n: string, or: string) => arg(n, or).split(',').filter(Boolean);
PLAY.happens = 1; PLAY.asks = Number(arg('asks', '1')); trySet(list('set', ''));
export interface NamedRow extends NonNullable<Night['asked']> { cls: string; by: string; heavy: number; night: number; ending: string; deaths: number; length: number }
const rows: NamedRow[] = [], nights = list('nights', '3,8,15').map(Number), whos = list('who', 'careless,average,good'), ones = list('asked', ASKED.map((_, i) => i).join(',')).map(Number), most = Number(arg('seeds', '1')), none = arg('none', '') !== '';
for (const f of readdirSync(dir).sort()) {
  const [cls, by, seed, night] = f.replace('.json', '').split('-') as [string, string, string, string];
  if (!nights.includes(+night) || !whos.includes(by) || !list('classes', cls).includes(cls) || +seed > most) continue;
  for (const heavy of list('steps', '0').map(Number)) for (const who of ones) {
    const s = readSave(readFileSync(`${dir}/${f}`, 'utf8'))!; s.heavy = heavy;
    const n = nextNight(s); n.run.area = placeOf(who); n.run.heavy = heavy; forced.who = none ? 99 : who;
    const { r } = oneNight(by, +seed * 1000 + +night + who * 7000, +night, n, 0, 8);
    rows.push({ ...(r.asked ?? { who, slip: false, met: -1, seconds: 0, close: 0, cost: 0, killed: 0, outs: 0, found: false, left: 1, sudden: 0, news: '' }), cls, by, heavy, night: +night + 1, ending: r.ending, deaths: r.deaths, length: r.seconds });
    if (r.ending !== 'finished') writeSync(1, `${cls} ${by} ${seed} night ${+night + 1} ${ASKED[who]!.id} step ${heavy}: ${r.ending} after ${r.seconds | 0} s, out ${r.deaths}, news ${r.asked?.news}\n`);
  }
}
const out = arg('out', ''); if (out) writeFileSync(out, JSON.stringify(rows));
