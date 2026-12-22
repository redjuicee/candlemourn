/** Turns many runs into the few numbers docs/DESIGN.md makes promises about. */
import { PLACES } from '../../src/game/ids.ts';
import { SKILLS, type RunResult } from './recorder.ts';

export const pct = (a: number[], q: number) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), i = (s.length - 1) * q, f = Math.floor(i); return s[f]! + ((s[f + 1] ?? s[f]!) - s[f]!) * (i - f); };
const mean = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN);
const min = (s: number) => (Number.isFinite(s) ? `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}` : 'none');
const spread = (a: number[], f: (v: number) => string) => (a.length ? `${f(pct(a, 0.5))} (${f(pct(a, 0.1))} to ${f(pct(a, 0.9))})` : 'none');
const n1 = (v: number) => v.toFixed(1), share = (v: number) => `${Math.round(v * 100)}%`;
const topOf = (c: Record<string, number>, k = 3) => { const t = Object.values(c).reduce((s, v) => s + v, 0) || 1; return Object.entries(c).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, k).map(([n, v]) => `${n} ${share(v / t)}`).join(', ') || 'none'; };

/** What the design promises, in the units measured. Bands are how far off still counts as kept for an average player. */
export const PROMISES = {
  seconds: [540, 690], boss: [75, 110], drops: [11, 17], cherished: 2,
  place: { stair: [40, 80], pouring: [90, 150], belfry: [90, 150], names: [120, 180], ninth: [15, 45] } as Record<string, [number, number]>,
};

/** One line for each kind of player, for comparing one set of numbers with another. */
export function brief(all: RunResult[]): string {
  return [...new Set(all.map((r) => r.profile))].map((who) => {
    const r = all.filter((q) => q.profile === who), w = r.filter((q) => q.ending === 'finished'), mid = (f: (q: RunResult) => number) => pct(w.map(f), 0.5);
    return `${who.padEnd(8)} finished ${w.length}/${r.length}, run ${min(mid((q) => q.seconds))} (${min(pct(w.map((q) => q.seconds), 0.1))} to ${min(pct(w.map((q) => q.seconds), 0.9))}), halls ${(['pouring', 'belfry', 'names'] as const).map((p) => min(mid((q) => q.time[p]))).join(' ')} (in order ${[0, 1, 2].map((i) => min(mid((q) => q.time[q.halls[i]!]))).join(' ')}), Osmer ${min(mid((q) => q.boss.seconds))} (${[0, 1, 2].map((i) => mid((q) => q.boss.phases[i]!).toFixed(0)).join('+')}) in ${mean(w.map((q) => q.boss.tries)).toFixed(2)} tries, deaths ${mean(r.map((q) => q.deaths.length)).toFixed(2)} (${topOf(count(r.flatMap((q) => q.deaths.map((d) => d.place))))}), no death ${share(r.filter((q) => !q.deaths.length).length / r.length)}, Chrism ${mean(r.map((q) => q.chrismUsed)).toFixed(1)}, Flame ${share(mean(r.map((q) => q.flame.mean)))} low ${share(mean(r.map((q) => q.flame.under25)))}, crowd ${mid((q) => q.crowd).toFixed(0)}, kills ${mid((q) => q.kills).toFixed(0)}, drops ${mid((q) => q.drops[0] + q.drops[1] + q.drops[2]).toFixed(0)}`;
  }).join('\n');
}

export function summarise(all: RunResult[]): string {
  const out: string[] = [], by = new Map<string, RunResult[]>();
  for (const r of all) by.set(r.profile, [...(by.get(r.profile) ?? []), r]);
  const names = [...by.keys()], row = (what: string, f: (r: RunResult[]) => string, promised = '') => out.push(`| ${what} | ${promised} | ${names.map((n) => f(by.get(n)!)).join(' | ')} |`);
  const won = (r: RunResult[]) => r.filter((q) => q.ending === 'finished');
  out.push('Middle run, with the fastest and slowest tenth in brackets.', '', `| | Promised | ${names.join(' | ')} |`, `| --- | --- | ${names.map(() => '---').join(' | ')} |`);
  row('Runs', (r) => String(r.length));
  row('Finished', (r) => share(won(r).length / r.length), '100%');
  row('Whole run', (r) => spread(won(r).map((q) => q.seconds), min), '10:00');
  const promised: Record<string, string> = { stair: '1:00', pouring: '2:00', belfry: '2:00', names: '2:30', ninth: '0:30', keeping: '2:00' };
  for (const p of PLACES) row(`Time in ${p}`, (r) => spread(won(r).map((q) => q.time[p]), min), promised[p]);
  for (const i of [0, 1, 2] as const) row(`Time in the ${['first', 'second', 'third'][i]} hall, whichever it is`, (r) => spread(won(r).map((q) => q.time[q.halls[i]!]), min));
  row('Most on screen when the Row of Names comes last', (r) => spread(won(r).filter((q) => q.halls[2] === 'names').map((q) => q.crowd), n1), '60');
  row('Share of the run spent fighting', (r) => share(mean(won(r).map((q) => Object.values(q.fight).reduce((s, v) => s + v, 0) / q.seconds))));
  row('Osmer, the attempt that won', (r) => spread(won(r).map((q) => q.boss.seconds), min), '1:30');
  for (const i of [0, 1, 2] as const) row(`Osmer phase ${i + 1}`, (r) => spread(won(r).map((q) => q.boss.phases[i]), min));
  row('Tries at Osmer', (r) => n1(mean(won(r).map((q) => q.boss.tries))));
  row('Level on meeting Osmer', (r) => spread(won(r).map((q) => q.boss.levelAtStart), n1));
  row('Deaths in a run', (r) => n1(mean(r.map((q) => q.deaths.length))));
  row('Runs without a death', (r) => share(r.filter((q) => q.deaths.length === 0).length / r.length));
  row('Where they die', (r) => topOf(count(r.flatMap((q) => q.deaths.map((d) => d.place)))));
  row('What kills them', (r) => topOf(count(r.flatMap((q) => q.deaths.map((d) => d.by)))));
  row('Damage taken from', (r) => topOf(add(r.map((q) => q.takenBy))));
  row('Damage taken a second', (r) => mean(r.map((q) => Object.values(q.takenBy).reduce((s, v) => s + v, 0) / q.seconds)).toFixed(2));
  row('Worst second, share of health', (r) => share(pct(r.map((q) => q.worstSecond), 0.5)));
  row('Big hits with no warning', (r) => `${r.reduce((s, q) => s + q.unannounced, 0)} of ${r.reduce((s, q) => s + q.bigHits, 0)}`, '0');
  row('Flame, average', (r) => share(mean(r.map((q) => q.flame.mean))));
  row('Time under a quarter Flame', (r) => share(mean(r.map((q) => q.flame.under25))));
  row('Time with Flame full', (r) => share(mean(r.map((q) => q.flame.full))));
  row('Chrism drunk', (r) => n1(mean(r.map((q) => q.chrismUsed))));
  row('Things dropped', (r) => spread(won(r).map((q) => q.drops[0] + q.drops[1] + q.drops[2]), n1), 'about 14');
  row('Runs with 2 or more cherished', (r) => share(won(r).filter((q) => q.drops[2] >= 2).length / Math.max(1, won(r).length)), '100%');
  row('Dead finished', (r) => spread(won(r).map((q) => q.kills), n1));
  row('Most on screen at once', (r) => spread(r.map((q) => q.crowd), n1));
  row('Died after Osmer had lost', (r) => share(r.filter((q) => q.diedAfterWinning).length / r.length), '0%');
  row('Times stuck on something', (r) => n1(mean(r.map((q) => q.stuck))), '0');
  out.push('', `| Skill: casts a minute, share of runs that never use it, opened at | ${names.join(' | ')} |`, `| --- | ${names.map(() => '---').join(' | ')} |`);
  for (const s of SKILLS) out.push(`| ${s} | ${names.map((n) => { const r = by.get(n)!, o = r.map((q) => q.unlockedAt[s]!).filter((v) => v >= 0); return `${n1(mean(r.map((q) => (q.casts[s]! / q.seconds) * 60)))}, ${share(r.filter((q) => !q.casts[s]).length / r.length)}, ${o.length ? min(pct(o, 0.5)) : 'never'}`; }).join(' | ')} |`);
  const bad = all.filter((r) => r.ending !== 'finished');
  out.push('', bad.length ? `Runs that did not finish: ${bad.length} of ${all.length}.` : 'Every run finished.');
  for (const r of bad.slice(0, 12)) out.push(`- seed ${r.seed}, ${r.profile}: ${r.ending}. ${r.why}`);
  return out.join('\n');
}
function count(a: string[]) { const c: Record<string, number> = {}; for (const k of a) c[k] = (c[k] ?? 0) + 1; return c; }
function add(a: Record<string, number>[]) { const c: Record<string, number> = {}; for (const o of a) for (const k in o) c[k] = (c[k] ?? 0) + o[k]!; return c; }
