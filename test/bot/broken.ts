/**
 * Broken and older saves: takes texts that test/bot/campaign.ts wrote (--pool), spoils each in its own way (fields that are missing, numbers out of range, things
 * that no longer exist, lists where there should be numbers, texts cut short, the version of long ago), and lives with every one for ten seconds a page, for three pages.
 *   node test/bot/broken.ts --pool /tmp/pool [--many 200] [--from 1] [--tell]
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Rng } from '../../src/core/math.ts';
import { life } from './campaign.ts';

const arg = (n: string, or: string) => { const i = process.argv.indexOf('--' + n); return i < 0 ? or : process.argv[i + 1] ?? or; };
type Any = Record<string, unknown> | unknown[];
const ODD: readonly unknown[] = [null, -1, 0, 1e300, -1e300, 2.5, 1e9, 4294967296, NaN, '', 'gone.since', '17', true, [], {}, [null], [[]], { b: 'gone' }, [-5, 'x', null], 255, 99, 7, 6, 5];
/** Every place in it that holds something. */
function places(v: unknown, out: [Any, string][] = []): [Any, string][] { if (typeof v === 'object' && v !== null) for (const k of Object.keys(v)) { out.push([v as Any, k]); places((v as Record<string, unknown>)[k], out); } return out; }
/** Spoils a text in one of twelve ways, and says how. */
export function spoil(text: string, seed: number): { text: string; how: string } {
  const r = new Rng(seed * 7717 + 3), s = JSON.parse(text) as Record<string, unknown>, how: string[] = [], pick = <T,>(l: readonly T[]) => l[r.int(0, l.length)]!;
  const set = (o: Any, k: string, v: unknown) => { how.push(`${k}=${JSON.stringify(v)?.slice(0, 40)}`); (o as Record<string, unknown>)[k] = v; }, own = s.run as Record<string, unknown>;
  const kind = seed % 12;
  if (kind === 0) for (let i = 0; i < 4; i++) { const k = pick(Object.keys(s).filter((q) => q !== 'v')); how.push(`no ${k}`); delete s[k]; }
  else if (kind === 1) for (let i = 0; i < 6; i++) { const [o, k] = pick(places(s)); if (k !== 'v') set(o, k, pick(ODD)); }
  else if (kind === 2) for (let i = 0; i < 25; i++) { const [o, k] = pick(places(s)); if (k !== 'v') set(o, k, pick(ODD)); }
  else if (kind === 3) { s.v = r.int(1, 10); how.push(`version ${String(s.v)}`); for (const k of ['almanack', 'ways', 'job', 'heavy']) delete s[k]; delete own.with; delete own.leaf; delete own.heavy; if ((s.v as number) < 3) { for (const k of ['run', 'board', 'picked', 'candles', 'register', 'trade', 'longest']) delete s[k]; } if ((s.v as number) < 7) s.candles = [2, 1, 1]; if (s.v === 1) { delete s.cls; delete s.others; } }
  else if (kind === 4) set(s, 'job', { id: r.int(-1, 12), round: r.int(-3, 200), seed: pick([0, -4, 1e12, 77]), road: pick<unknown>([null, 5, {}, { room: 39, at: 1, way: [0, 40, -1, 3, 99], who: [0, 0, 11, 45, 3], lit: [1, 1, 1, 1, 1], out: [], life: 0, drinks: 99, purse: 1e9, met: 1e9, stone: 70, woken: 1, seconds: -4 }, { room: r.int(0, 30), at: 1, way: [], who: [1, 2, 3, 4, 5], lit: [1, 0, 1, 0, 1], out: [9, 9, 9, 9, 9], life: 0.5, drinks: 2, purse: 12, met: 63, stone: 6, woken: false, seconds: 400 }]) });
  else if (kind === 5) { const c = (s.register as { counts: Record<string, unknown> }).counts, keys = Object.keys(c); for (let i = 0; i < Math.max(8, keys.length / 3); i++) set(c, pick(keys), pick([1e9, 0, 1e300, 99, -7, 'x', 2.5, null, 12, 6, 1])); for (const k of ['house.pin', 'house.garden', 'house.table', 'asked.slip.mourner', 'asked.out.mourner', 'visits', 'visit.on.mourner', 'dog.scarf', 'dog.learned', 'points', 'job.home.furthest', 'three', 'coat.mourner', 'with.ringer', 'heard.ringer']) if (r.chance(0.4)) set(c, k, pick([1e9, 99, 15, 16, 7, 101])); }
  else if (kind === 6) { const all = places(s).filter((q) => q[1] === 'b' && typeof (q[0] as Record<string, unknown>).b === 'string'); for (const [o] of all) if (r.chance(0.5)) set(o, pick(['b', 'l', 'a', 's', 'c', 'n', 'h', 'o', 'k']), pick([...ODD, 1, 1])); }
  else if (kind === 7) { set(own, 'area', r.int(-2, 9)); set(own, 'depth', pick([0, 1, 3, 40, 9999, 1e9])); set(own, 'stubs', pick([0, 1, 3, 99])); set(own, 'over', r.chance(0.3)); set(own, 'with', r.int(-3, 9)); set(own, 'level', pick([0, 1, 6, 30, 99, 1e9])); set(own, 'xp', pick([0, 1e9, -3])); set(s, 'candles', pick<unknown>([[], [1, 0, 0, 0, 5], [9, 9, 9, 9, 9, 9, 9], [null, 'x', 3], 4])); }
  else if (kind === 8) { set(s, 'night', pick([0, 1, 40, 9999, 1e9])); set(s, 'nightsDone', pick([0, 39, 9999, 1e12])); set(s, 'told', pick([99, 6, -1])); set(s, 'pennies', pick([1e12, 99999, 0, 7.5])); set(s, 'cls', r.int(-2, 9)); set(s, 'repeat', r.chance(0.5)); set(s, 'ways', pick([255, -1, 1e9])); set(s, 'trade', pick<unknown>([null, { earned: 1e12, knacks: new Array(40).fill(99) }, { earned: 9, knacks: [5, 5, 5, 5] }])); }
  else if (kind === 9) { set(own, 'leaf', { date: pick(['2026-12-22', '2026-02-30', '1970-01-01', '9999-12-31', 'today']), day: pick([1, 1e9, -4]), tries: pick([0, 3, 1e9]), tally: pick<unknown>([null, [1e9, 1e9, 1e9, 1e9, 1e9], [1]]), score: pick([0, 4, 1e9]), counted: r.chance(0.5), pay: pick(['point', 'coat', 'gold']), own: pick<unknown>([null, {}, { worn: s.worn, bag: s.bag, bundle: 4 }]) }); set(own, 'notice', pick<unknown>([null, { area: 99, condition: 99, pay: 99, slot: 99, pennies: 1e9, with: 99 }, { condition: 3 }, 'x'])); set(s, 'board', pick<unknown>([null, [null, 5, {}], [{ area: 4, condition: 1, pay: 2, slot: -5, pennies: -5 }], new Array(9).fill({})])); set(s, 'picked', pick([LEAFY, 2, 9, -7])); }
  else if (kind === 10) return { text: text.slice(0, r.int(1, text.length)), how: 'cut short' };
  else { const o = JSON.parse(text) as Record<string, unknown>; set(s, 'others', [o, o, { night: 3 }, 5, null, o, o, o]); set(s, 'stash', new Array(300).fill(((s.stash as unknown[])[0]) ?? { b: 'x' })); set(s, 'bundle', new Array(150).fill((s.stash as unknown[])[0])); set(s, 'soldBack', (s.bag as unknown[]).concat(s.stash as unknown[])); set(s, 'soldFor', pick<unknown>([[], [-5, 1e9], 'x'])); set(s, 'shelf', pick<unknown>([[s.bag, s.bag, s.bag, s.bag, s.bag, s.bag], 5, [5, null, {}]])); }
  return { text: JSON.stringify(s), how: how.join(' ').slice(0, 400) };
}
const LEAFY = 100;

if (import.meta.main) {
  const pool = arg('pool', ''), many = +arg('many', '200'), from = +arg('from', '1'), files = readdirSync(pool).sort(), seen = new Map<string, number>();
  let bad = 0;
  for (let i = from; i < from + many; i++) {
    const file = files[(i * 37) % files.length]!, { text, how } = spoil(readFileSync(`${pool}/${file}`, 'utf8'), i), t = await life(0, i, { nights: 2, who: 'average', quick: true, tell: false, brief: true, text });
    const fresh = t.wrong.filter((q) => { const n = seen.get(q.what) ?? 0; seen.set(q.what, n + 1); return n < 2; });
    if (t.wrong.length) bad++;
    if (fresh.length || process.argv.includes('--tell')) { console.log(`${i} ${file}: ${how}`); for (const q of fresh) console.log(`   !! ${q.what} (${q.n}) | ${q.where} | ${q.detail}`.slice(0, 900)); }
    if (fresh.length && arg('out', '')) writeFileSync(`${arg('out', '')}/${i}.json`, text);
  }
  console.log(`${many} saves, ${bad} with something wrong: ${[...seen].map(([k, n]) => `${k} ${n}`).join('; ')}`);
}
