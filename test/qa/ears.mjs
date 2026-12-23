// How loud it is: a real fight and a visit home, through the whole mix, measured in LUFS (ITU-R BS.1770) with the loudest sample.
//   node test/qa/ears.mjs [folder for the WAVs] [--nights: only the fights and what docs/NIGHTS.md adds]
//   node test/qa/ears.mjs [folder] --area=1 [--quick: only the fights]     the Weir (1), the Long Field (2) or the Ferry School (3): its fights, its keeper, its music, its rooms.
//       Under each fight stands how far the warnings rise over everything else while they sound. --area=0 does the same for the abbey.
import { chromium } from 'playwright-core';
import spx from '@sparticuz/chromium';
import { createServer } from 'vite';
import fs from 'node:fs';
const asked = process.argv.find((a) => a.startsWith('--area=')), area = asked ? Number(asked.slice(7)) : 0;
const out = process.argv[2]?.startsWith('--') ? undefined : process.argv[2]; if (out) fs.mkdirSync(out, { recursive: true });
const server = await createServer({ server: { port: 5800 + (process.pid % 90), host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: await spx.executablePath(), headless: true, args: [...spx.args.filter((x) => !/single-process|in-process-gpu|use-gl|use-angle|webgl|vulkan|mute/i.test(x)), '--disable-gpu', '--no-sandbox'] });
// The two filters of the standard, for 44.1 kHz.
const biquad = (x, b0, b1, b2, a1, a2) => { const y = new Float64Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; };
const weigh = (x) => biquad(biquad(x, 1.5308412300503478, -2.6509799951547297, 1.169079079921587, -1.6636551132560204, 0.7125954280732254), 1, -2, 1, -1.9891696736297957, 0.9891990357870394);
function read(b64) { const b = Buffer.from(b64, 'base64'), n = (b.length - 44) / 4, l = new Float64Array(n), r = new Float64Array(n); for (let i = 0; i < n; i++) { l[i] = b.readInt16LE(44 + i * 4) / 32768; r[i] = b.readInt16LE(46 + i * 4) / 32768; } return [l, r, weigh(l), weigh(r)]; }
function lufs([, , l, r], from, to) {
  const e = []; for (let t = from; t + 0.4 <= to + 1e-6; t += 0.1) { const a = Math.floor(t * 44100), n = 17640; let s = 0; for (let i = a; i < Math.min(l.length, a + n); i++) s += l[i] ** 2 + r[i] ** 2; e.push(s / n); }
  const db = (v) => -0.691 + 10 * Math.log10(v + 1e-12), mean = (a) => a.reduce((p, c) => p + c, 0) / Math.max(1, a.length), loud = e.filter((v) => db(v) > -70); if (!loud.length) return -99; const gate = db(mean(loud)) - 10; return db(mean(loud.filter((v) => db(v) > gate)));
}
const peak = ([l, r], from, to) => { let p = 0; for (let i = Math.floor(from * 44100); i < Math.min(l.length, to * 44100); i++) p = Math.max(p, Math.abs(l[i]), Math.abs(r[i])); return 20 * Math.log10(p + 1e-9); };
const row = (name, w, a, b) => console.log(`${name.padEnd(34)} ${lufs(w, a, b).toFixed(1).padStart(6)} LUFS  peak ${peak(w, a, b).toFixed(1).padStart(6)} dB`);
try {
  const page = await browser.newPage(); page.on('pageerror', (e) => console.log(String(e)));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/src/audio/listen.html?area=${area}`); await page.waitForFunction(() => window.fight, null, { timeout: 240000, polling: 500 });
  const get = async (name, code) => { const r = await page.evaluate(`(async () => (await ${code}).wav)()`); if (out) fs.writeFileSync(`${out}/${name}.wav`, Buffer.from(r, 'base64')); return read(r); };
  if (asked) {
    const about = await page.evaluate('({ baked, failed, places, names })'); console.log(`baked in ${(about.baked / 1000).toFixed(1)} s, ${about.names.length} sounds`);
    const WARN = [['leap', 'slamRise', 'sweepIron', 'osmerSweep', 'osmerRise', 'osmerReach', 'osmerGasp'], ['armsOpen', 'netWhirl', 'hookSweep', 'hookDraw', 'keySwing', 'keyThrust', 'keyLift', 'waveCome', 'paddleCome', 'hesterRun', 'hesterReach'], ['crowStrike', 'birds', 'scytheOne', 'scytheTwo', 'scytheWide', 'overhead', 'inCorn'], ['bellUp', 'bellRing', 'bellSwing', 'ruleLine', 'pointer', 'clap', 'lampSwing', 'crankBack']][area];
    // Over the moments when a warning is sounding: how loud it is alone, less how loud everything else is alone.
    const rises = ([, , l, r], [, , L, R]) => { const n = 4410, d = []; for (let i = 0; i + n <= l.length; i += n) { let a = 0, b = 0; for (let k = i; k < i + n; k++) { a += l[k] ** 2 + r[k] ** 2; b += L[k] ** 2 + R[k] ** 2; } a = 10 * Math.log10(a / n + 1e-9); b = 10 * Math.log10(b / n + 1e-9); if (a > -34) d.push(a - b); } d.sort((x, y) => x - y); const at = (q) => (d.length ? d[Math.floor((d.length - 1) * q)].toFixed(1) : '-'); return `${d.length / 10} s of warnings, over the rest by ${at(0.5)} dB (middle), ${at(0.9)} (best tenth)`; };
    for (const [name, spec, s] of [['a fight, 24 of them', 'crowd: 24', 30], ['the keeper, one', 'boss: true, phase: 1', 24], ['the keeper, two', 'boss: true, phase: 2', 24], ['the keeper, three', 'boss: true, phase: 3', 24]]) {
      const key = name.replace(/\W+/g, '-'), w = await get(key, `fight({ seconds: ${s}, ${spec}, dry: true })`); row(name, w, spec.startsWith('boss') ? 4 : 0, s);
      if (process.argv.includes('--quick') || !WARN.some((n) => about.names.includes(n))) continue;
      const only = await get(`${key}-warnings`, `fight({ seconds: ${s}, ${spec}, dry: true, only: ${JSON.stringify(WARN)} })`), but = await get(`${key}-rest`, `fight({ seconds: ${s}, ${spec}, dry: true, but: ${JSON.stringify(WARN)} })`); console.log(`  ${rises(only, but)}`);
    }
    if (process.argv.includes('--quick')) throw 0;
    for (const st of ['walk', 'fight', 'stair', 'boss1', 'boss2', 'boss3']) row(`  music: ${st}`, await get(`music-${st}`, `measure({ kind: 'music', state: '${st}', place: '${st.startsWith('boss') ? about.places[6] : about.places[4]}', heat: ${st === 'fight' ? 0.85 : 0}, seconds: 40 })`), 4, 40);
    for (const p of about.places) row(`  air: ${p}`, await get(`air-${p}`, `measure({ kind: 'room', place: '${p}', seconds: 24 })`), 4, 24);
    throw 0;
  }
  const f = await get('fight', 'fight({ seconds: 30, crowd: 24, dry: true })'); row('a fight, 30 s', f, 0, 30); row('  its first 5 s', f, 0, 5);
  const odd = await get('odd', 'fight({ seconds: 30, crowd: 24, odd: true, dry: true })'); row('the same on an odd night', odd, 0, 30);
  for (const n of await page.evaluate("import('/src/audio/kits/nights.sounds.ts').then((m) => Object.keys(m.NIGHTS_SOUNDS))")) { const w = await get(n, `measure({ kind: 'sound', name: '${n}', seconds: 5 })`); row(`  ${n}`, w, 0, 5); }
  if (process.argv.includes('--nights')) throw 0;
  const b = await get('osmer', 'fight({ seconds: 24, boss: true, dry: true })'); row('Osmer, 24 s', b, 0, 24);
  const v = await get('visit', 'visit({})'), q = await get('visit-no-music', 'visit({ music: false })');
  for (const [n, a, c] of [['the stair, walking', 0.5, 4.8], ['ten pennies at once', 5.5, 7.5], ['the door comes open', 9.5, 11], ['through the door', 11, 12.6], ['the house, walking', 12.6, 17.5], ['the house, standing', 18.8, 26.3], ['Bess says a word', 18, 19.2], ['coins', 20, 20.8], ['a dip', 22, 23.4], ['the cupboard', 24, 25.2], ['out again', 26.5, 28.5], ['the stair again', 28.5, 33.5]]) { row(n, v, a, c); console.log(`${''.padEnd(34)} ${lufs(q, a, c).toFixed(1).padStart(6)} without music`); }
} catch (e) { if (e !== 0) throw e; } finally { await browser.close(); await server.close(); }
