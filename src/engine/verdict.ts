/**
 * Turns the frames of a speed test into numbers and a verdict. Used by the test in the page
 * (?bench=heavy) and by bench/run.mjs, so that both judge by the same rules. No page, no three.js.
 */
import { tierFromProbe } from './quality.ts';

export const CONTRACT = { frameMs: 16.7, share: 0.95, worstMs: 33, calls: 300, triangles: 1.5e6, memoryMB: 1024, enemies: 60, pixels: 1920 * 1080 } as const;
/** Sixty are to be in the picture. Where rows of benches or water keep some of them at its edge not all can be: down to this many the rest still counts, and the result says that there were fewer. */
const STILL_A_CROWD = CONTRACT.enemies * 0.75, CROWD = 'enemies in the picture';
/** An interval this long missed 60 fps. A page's clock wobbles by about half a millisecond, so 16.7 itself cannot be the line. */
const ON_TIME_MS = 17.7;
/**
 * The longest interval that still kept 60 fps on this screen. A fast screen shows a picture at its next refresh, and those of 144 or 165 Hz
 * do not fall on sixtieths of a second: work of 14 ms is shown after 20.8 or 18.2 ms there and after 16.7 on a 60 Hz screen. The contract is about
 * the game and not the screen, so such an interval counts as kept when the work of the frame is known to have fitted (`summarise`).
 */
export function onTimeUpTo(hz: number): number {
  if (!(hz > 62)) return ON_TIME_MS;
  const beat = 1000 / hz;
  return Math.max(ON_TIME_MS, Math.ceil((CONTRACT.frameMs - 0.5) / beat) * beat + 1);
}

export interface Raw {
  ms: ArrayLike<number>; cpu: ArrayLike<number>;
  /** GPU milliseconds that arrived during that frame, -1 when none did. */
  gpu: ArrayLike<number>;
  scale: ArrayLike<number>;
  /** The living dead in each frame, and how many of them stood inside the picture. */
  enemies: ArrayLike<number>; seen?: ArrayLike<number>;
  frames: number;
  tier: string; adapter: string; backend: string; software: boolean;
  /** Where the fight was and who fought it. */
  place?: string; who?: string;
  /** Milliseconds of the shader that picks the tier on a first visit, below 0 when it was not timed. */
  probe?: number;
  /** Canvas size in real pixels, and the internal size at a render scale of 100%. */
  width: number; height: number; inW: number; inH: number;
  /** Screen refresh rate measured with nothing being drawn, 0 when unknown. */
  hz: number;
  calls: number; triangles: number; memory: number; characters: number; skills: number; skillKinds: number;
  /** Whether the sound played, as it does for a player. */
  sound?: boolean;
  /** The tab was hidden or lost focus for part of the test. */
  interrupted: boolean;
}
export interface Row { p50: number; p95: number; p99: number; max: number; avg: number }
export interface Summary {
  place: string; who: string; probe: number; tier: string; adapter: string; backend: string; software: boolean; size: string; internal: string; scale: { min: number; mean: number; max: number }; hz: number;
  frames: number; seconds: number; interval: Row; cpu: Row; gpu: Row | null;
  /** Share of frames whose work (the longer of CPU and GPU) fits in 16.7 ms, and of intervals that kept 60 fps. */
  workShare: number; onTime: number; over33: number;
  /** Sixtieths of a second that passed without a new picture, and the longest frame: how far into the test it came and what the game's own work in it was. */
  dropped: number; longest: { ms: number; at: number; cpu: number };
  calls: number; triangles: number; memoryMB: number; enemies: number; seen: { min: number; mean: number }; characters: number; skills: number; skillKinds: number;
  verdict: 'pass' | 'fail' | 'invalid'; checks: Check[]; notes: string[];
}
export interface Check { name: string; value: string; limit: string; ok: boolean }

function row(v: number[]): Row {
  const s = [...v].sort((a, b) => a - b), at = (p: number) => (s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))]! : NaN);
  return { p50: at(0.5), p95: at(0.95), p99: at(0.99), max: at(1), avg: s.reduce((a, b) => a + b, 0) / s.length };
}
const share = (v: number[], ok: (x: number) => boolean) => (v.length ? v.filter(ok).length / v.length : 0);

export function summarise(r: Raw): Summary {
  const cut = (a: ArrayLike<number>) => Array.from(a).slice(1, r.frames);
  const ms = cut(r.ms), cpu = cut(r.cpu), gpuAt = cut(r.gpu), scale = cut(r.scale), gpu = gpuAt.filter((x) => x >= 0);
  // Every frame is judged with the newest GPU time known at that point.
  let known = gpu[0] ?? 0;
  const work = cpu.map((c, i) => { if (gpuAt[i]! >= 0) known = gpuAt[i]!; return Math.max(c, known); });
  const pct = (x: number) => `${(Math.floor(x * 1000) / 10).toFixed(1)}%`, mb = r.memory / 1048576;
  // The interval that ends with a frame was spent on the one before it. Without GPU times nobody knows whether the work fitted, so the plain line holds.
  // A GPU time arrives some frames later, so none of those that came around it may have been too long.
  const wide = gpu.length >= 30 ? onTimeUpTo(r.hz) : ON_TIME_MS, fitted = (i: number) => { if (r.cpu[i]! >= CONTRACT.frameMs) return false; for (let k = Math.max(0, i - 1); k < Math.min(work.length, i + 5); k++) if (work[k]! >= CONTRACT.frameMs) return false; return true; };
  const kept = ms.map((x, i) => x < ON_TIME_MS || (x < wide && fitted(i)));
  let long = 0, before = 0; for (let i = 1; i < ms.length; i++) if (ms[i]! > ms[long]!) long = i;
  for (let i = 0; i < long; i++) before += ms[i]!;
  const s: Summary = {
    probe: r.probe ?? -1, place: r.place ?? 'abbey', who: r.who ?? 'mourner', tier: r.tier, adapter: r.adapter, backend: r.backend, software: r.software, size: `${r.width}x${r.height}`, internal: `${r.inW}x${r.inH}`, hz: r.hz,
    scale: { min: scale.length ? Math.min(...scale) : NaN, mean: row(scale).avg, max: scale.length ? Math.max(...scale) : NaN },
    frames: ms.length, seconds: ms.reduce((a, b) => a + b, 0) / 1000, interval: row(ms), cpu: row(cpu), gpu: gpu.length >= 30 ? row(gpu) : null,
    workShare: share(work, (x) => x < CONTRACT.frameMs), onTime: kept.filter(Boolean).length / (ms.length || 1), over33: ms.filter((x) => x > CONTRACT.worstMs).length,
    dropped: ms.reduce((n, x) => n + Math.max(0, Math.round(x * 0.06) - 1), 0), longest: { ms: ms[long] ?? NaN, at: before / 1000, cpu: r.cpu[long] ?? NaN },
    calls: r.calls, triangles: r.triangles, memoryMB: mb, enemies: row(cut(r.enemies)).avg, seen: { min: r.seen && ms.length ? Math.min(...cut(r.seen)) : NaN, mean: r.seen ? row(cut(r.seen)).avg : NaN }, characters: r.characters, skills: r.skills, skillKinds: r.skillKinds,
    verdict: 'invalid', checks: [], notes: [],
  };
  const check = (name: string, value: string, limit: string, ok: boolean) => { s.checks.push({ name, value, limit, ok }); };
  // Speed: says something only about a real card on a screen that can show 60 frames a second.
  const speed: [string, string, string, boolean][] = [
    [s.gpu ? 'work of a frame (CPU or GPU)' : 'work of a frame (CPU only)', `${pct(s.workShare)} under 16.7 ms`, '95%', s.workShare >= CONTRACT.share],
    ['frames in time for 60 fps', `${pct(s.onTime)} in time`, '95%', s.onTime >= CONTRACT.share],
    ['frames over 33 ms', `${s.over33} of ${s.frames}, worst ${s.interval.max.toFixed(1)} ms`, 'none', s.over33 === 0],
  ];
  if (!r.software) for (const c of speed) check(...c);
  check('draw calls', String(s.calls), 'under 300', s.calls > 0 && s.calls < CONTRACT.calls);
  check('triangles', `${(s.triangles / 1e6).toFixed(2)} M`, 'under 1.5 M', s.triangles > 0 && s.triangles < CONTRACT.triangles);
  check('GPU memory (estimate)', `${mb.toFixed(0)} MB`, 'under 1024 MB', mb < CONTRACT.memoryMB);
  if (s.frames > 0) check('living enemies', `${s.enemies.toFixed(1)} on average`, `at least ${CONTRACT.enemies}`, s.enemies >= CONTRACT.enemies);
  if (Number.isFinite(s.seen.mean)) check(CROWD, `${s.seen.mean.toFixed(1)} on average, ${s.seen.min} at the fewest`, `at least ${CONTRACT.enemies} on average`, s.seen.mean >= CONTRACT.enemies);
  // The test itself has to have been the test.
  const why: string[] = [];
  if (r.software) why.push('This browser draws without a graphics card, so the times mean nothing.');
  const enough = s.frames >= 30;
  if (!enough) why.push(`Only ${s.frames} frames were drawn, too few to judge anything by.`);
  if (enough && s.skillKinds < 7) why.push(`Only ${s.skillKinds} kinds of skill were used, not all 7.`);
  if (r.interrupted && !r.software) why.push('The tab was hidden or lost focus during the test. Run it again and leave it in front.');
  if (r.hz > 0 && r.hz < 57) why.push(`This screen shows ${r.hz.toFixed(0)} frames a second at most (a battery saver can do that), so it can't show 60.`);
  const failed = s.checks.some((c) => !c.ok && !(c.name === CROWD && s.seen.mean >= STILL_A_CROWD));
  s.verdict = failed && !why.length ? 'fail' : why.length ? 'invalid' : 'pass';
  s.notes.push(...why);
  if (r.sound === false) s.notes.push('The browser kept the sound asleep, so its share of the main thread is missing. Press any key right after the page opens.');
  if (!r.software) {
    // Drawn at a scale of 100% this is the picture the contract speaks of, whatever the window.
    if (r.inW * r.inH < CONTRACT.pixels * 0.98) s.notes.push(`Drawn at ${s.internal} inside, less than 1920x1080${r.tier === 'low' ? ' as the low tier always is' : ''}.`);
    if (r.width * r.height < CONTRACT.pixels * 0.98) s.notes.push(`The window is ${s.size}, smaller than 1920x1080. The inside was drawn at ${s.internal} all the same; only the last pass was cheaper.`);
    if (s.scale.mean < 0.75) s.notes.push(`It kept up by drawing at ${(s.scale.mean * 100).toFixed(0)}% of the width and height on average.`);
    if (!s.gpu) s.notes.push('This browser gives no GPU times, so the spare room is unknown.');
    if (!/rtx 3060.*laptop/i.test(r.adapter)) s.notes.push('The target is an RTX 3060 laptop. This is another card, so a pass here does not prove it.');
  }
  return s;
}

const f = (x: number, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : 'n/a');
/** The two numbers that count, whatever the screen's rate. Every frame of the test is in them. */
const contract = (s: Summary) => `${f(Math.floor(s.onTime * 1000) / 10)}% of frames in time for 60 fps, 16.7 ms (at least 95%), ${s.over33} of ${s.frames} over 33 ms (none)`;
/** What was not measured comes back from the tab's store as null. */
const pc = (x: number | null) => (x === null || !Number.isFinite(x) ? 'n/a' : `${(x * 100).toFixed(0)}%`);
/** A pass at full size and one that needed fewer pixels are not the same news. */
const title = (s: Summary) => (s.verdict === 'pass' && s.seen.mean < CONTRACT.enemies ? `PASSED, BUT WITH FEWER THAN ${CONTRACT.enemies} IN VIEW (${f(s.seen.mean, 0)} on average)` : s.verdict === 'pass' && s.scale.mean < 0.995 ? `PASSED, BUT ONLY AT A REDUCED RENDER SCALE (${pc(s.scale.mean)} on average, ${pc(s.scale.min)} at the lowest)` : TITLE[s.verdict]);
const TITLE = { pass: 'PASSED', fail: 'FAILED', invalid: 'NOT A VALID MEASUREMENT' } as const;

/** The result of one tier as plain text, to be copied. */
export function report(s: Summary): string {
  const line = (name: string, r: Row | null) => `${name.padEnd(16)}${r ? `avg ${f(r.avg)}  p95 ${f(r.p95)}  p99 ${f(r.p99)}  worst ${f(r.max)} ms` : 'not available in this browser'}`;
  const bad = s.checks.filter((c) => !c.ok);
  return [
    `Candlemourn heavy fight, ${s.tier} tier: ${title(s)}`,
    oneLine(s),
    ...bad.map((c) => `Missed: ${c.name}, ${c.value} (limit ${c.limit})`),
    ...s.notes,
    '',
    `${'card'.padEnd(16)}${s.adapter} (${s.backend})`,
    ...(s.probe > 0 ? [`${'first visit'.padEnd(16)}${probed(s)}`] : []),
    `${'picture'.padEnd(16)}window ${s.size}, inside ${s.internal} at ${pc(s.scale.min)} to ${pc(s.scale.max)} scale (average ${pc(s.scale.mean)})`,
    `${'screen'.padEnd(16)}${s.hz ? `${f(s.hz, 0)} Hz` : 'refresh rate unknown'}`,
    line('frame interval', s.interval), line('CPU', s.cpu), line('GPU', s.gpu),
    `${'work'.padEnd(16)}${f(s.workShare * 100)}% of frames under 16.7 ms (longer of CPU and GPU)`,
    `${'the contract'.padEnd(16)}${contract(s)}${s.software ? ' (not judged: no graphics card)' : ''}`,
    `${'drawn'.padEnd(16)}${s.calls} draw calls, ${(s.triangles / 1e6).toFixed(2)} M triangles, ${f(s.memoryMB, 0)} MB GPU memory`,
    `${'fight'.padEnd(16)}${f(s.enemies, 0)} enemies alive on average, ${f(s.seen.mean, 0)} of them in the picture (${f(s.seen.min, 0)} at the fewest), ${s.skills} skills of ${s.skillKinds} kinds in ${f(s.seconds, 0)} s`,
  ].join('\n');
}

const probed = (s: Summary) => `measured at ${s.probe.toFixed(2)} ms, which gives the ${tierFromProbe(s.probe)} tier`;
const mil = (x: number) => `${(x / 1e6).toFixed(2)} M`;
/** A run in one line, for a chat or a notebook. */
export const oneLine = (s: Summary) => `${s.place}, ${s.who}, ${s.tier}: average ${f(s.interval.avg)}, 95% ${f(s.interval.p95)}, 99% ${f(s.interval.p99)}, longest ${f(s.longest.ms)} ms (${f(s.longest.at)} s in, ${f(s.longest.cpu)} ms of it the game's), ${f(Math.floor(s.onTime * 1000) / 10)}% in 16.7 ms, ${s.over33} over 33, ${s.dropped} of ${Math.round(s.seconds * 60)} dropped, scale ${pc(s.scale.mean)} (lowest ${pc(s.scale.min)}), ${s.calls} draws, ${mil(s.triangles)} triangles${s.software ? ', NO GRAPHICS CARD: the times mean nothing' : ''}`;

/** Every place and class: a line each. A star marks a run that says nothing, and why stands below. */
export function grid(all: Summary[], of = all.length): string {
  const cols: [string, number, (s: Summary) => string][] = [
    ['place', -7, (s) => s.place], ['class', -9, (s) => s.who], ['in 16.7', 9, (s) => `${f(Math.floor(s.onTime * 1000) / 10)}%`], ['over 33', 9, (s) => String(s.over33)], ['average', 8, (s) => f(s.interval.avg)], ['95%', 7, (s) => f(s.interval.p95)], ['99%', 7, (s) => f(s.interval.p99)], ['longest', 9, (s) => f(s.longest.ms)], ['at s', 6, (s) => f(s.longest.at)], ['its CPU', 9, (s) => f(s.longest.cpu)],
    ['dropped', 9, (s) => String(s.dropped)], ['CPU 95%', 9, (s) => f(s.cpu.p95)], ['GPU 95%', 9, (s) => (s.gpu ? f(s.gpu.p95) : 'n/a')], ['scale', 7, (s) => pc(s.scale.mean)], ['lowest', 8, (s) => pc(s.scale.min)], ['draws', 7, (s) => String(s.calls)], ['triangles', 11, (s) => mil(s.triangles)], ['MB', 5, (s) => f(s.memoryMB, 0)], ['seen', 6, (s) => f(s.seen.mean, 0)],
    ['', -2, (s) => (s.verdict === 'invalid' ? ' *' : s.verdict === 'fail' ? ' !' : '')],
  ];
  const cell = (t: string, w: number) => (w < 0 ? t.padEnd(-w + 1) : t.padStart(w)), one = all[0]!, why = new Map<string, string[]>(), valid = all.filter((s) => s.verdict !== 'invalid');
  const note = (what: string, s: Summary) => { const l = why.get(what); if (l) l.push(`${s.place} ${s.who}`); else why.set(what, [`${s.place} ${s.who}`]); };
  for (const s of all) { for (const c of s.checks) if (!c.ok) note(`! ${c.name}: the limit is ${c.limit}`, s); for (const n of s.notes) note(`${s.verdict === 'invalid' ? '* ' : ''}${n}`, s); }
  return [
    `Candlemourn heavy fight, every place and class, ${one.tier} tier${all.length < of ? `: ${all.length} of ${of}, stopped early` : ''}`,
    `${one.adapter} (${one.backend}), ${one.hz ? `${f(one.hz, 0)} Hz` : 'unknown refresh rate'}, window ${one.size}, inside ${one.internal}. Milliseconds between frames; in 16.7 is the share of frames in time for 60 a second (the contract asks for 95%), over 33 how many took longer than 33 ms (none); no frame is left out; dropped counts sixtieths of a second without a new picture.${one.probe > 0 ? ` On a first visit: ${probed(one)}.` : ''}`, '',
    cols.map(([n, w]) => cell(n, w)).join('').trimEnd(), ...all.map((s) => cols.map(([, w, g]) => cell(g(s), w)).join('').trimEnd()), '',
    ...(valid.length ? [`Kept 60 frames a second, by both numbers: ${valid.filter((s) => s.onTime >= CONTRACT.share && s.over33 === 0).length} of ${valid.length}. Kept every limit: ${valid.filter((s) => s.verdict === 'pass').length} of ${valid.length}.`] : []),
    ...[...why].map(([n, who]) => (who.length === all.length ? n : `${n} (${who.join(', ')})`)),
  ].join('\n').trimEnd();
}

/** Several tiers side by side. */
export function table(all: Summary[], where = 'the round arena'): string {
  const rows: [string, (s: Summary) => string][] = [
    ['verdict', (s) => ({ pass: s.scale.mean < 0.995 ? 'at less scale' : 'passed', fail: 'FAILED', invalid: 'not valid' })[s.verdict]],
    ['inside', (s) => s.internal], ['scale', (s) => `${pc(s.scale.min)} to ${pc(s.scale.max)}`],
    ['interval avg', (s) => f(s.interval.avg)], ['interval p95', (s) => f(s.interval.p95)], ['interval p99', (s) => f(s.interval.p99)], ['interval worst', (s) => f(s.interval.max)],
    ['CPU p95 ms', (s) => f(s.cpu.p95)], ['GPU p95 ms', (s) => (s.gpu ? f(s.gpu.p95) : 'n/a')], ['under 16.7 ms', (s) => `${f(s.workShare * 100)}%`], ['in time for 60', (s) => `${f(Math.floor(s.onTime * 1000) / 10)}%`], ['over 33 ms', (s) => String(s.over33)],
    ['draw calls', (s) => String(s.calls)], ['triangles', (s) => `${(s.triangles / 1e6).toFixed(2)} M`], ['GPU memory', (s) => `${f(s.memoryMB, 0)} MB`], ['enemies', (s) => f(s.enemies, 0)], ['in the picture', (s) => f(s.seen.mean, 0)],
  ];
  const one = all[0]!, wide = 14, notes = new Set<string>();
  for (const s of all) { for (const c of s.checks) if (!c.ok) notes.add(`${s.tier} missed: ${c.name}, ${c.value} (limit ${c.limit})`); for (const n of s.notes) notes.add(n.startsWith('The target') || n.startsWith('This browser') ? n : `${s.tier}: ${n}`); }
  return [`Candlemourn heavy fight, ${where}, all tiers`, `${one.adapter} (${one.backend}), ${one.hz ? `${f(one.hz, 0)} Hz` : 'unknown refresh rate'}, window ${one.size}`, '', ''.padEnd(wide + 2) + all.map((s) => s.tier.padStart(wide)).join(''), ...rows.map(([n, g]) => n.padEnd(wide + 2) + all.map((s) => g(s).padStart(wide)).join('')), '', ...notes].join('\n');
}
