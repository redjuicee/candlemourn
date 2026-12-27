// Every pass of a picture by what it asks for: where it is drawn, how much, and what its shaders read and sum at the most. Whatever pass somebody adds to the pipeline is in the table by itself.
// Without a graphics card its time is the processor time of the software renderer: RELATIVE ONLY, good for before and after of the same scene on a quiet computer, and it says nothing of a card.
// On a real card: `?bench=heavy&cost` in the address, or CHROME=/path/to/chrome here (engine/passmeter.ts).
//   npx vite build && node bench/passcost.mjs [--dist dist] [--at 44,84] [--q "area=weir"] [--n 4: rounds, 0 only counts] [--w 1920 --h 1080] [--tier high] [--webgl] [--json out.json] [--scene: the scene's materials too]
import fs from 'node:fs'; import { launch, open, serve } from './browser.mjs'; import { shaderCost } from './shadercost.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, gl = a.includes('--webgl'), real = !!process.env.CHROME, n = +opt('n', 4);
/** Processor milliseconds used so far by the browser's processes (Linux). */
const mine = new Set([process.pid]), cpu = () => { let t = 0; for (const p of fs.readdirSync('/proc')) if (/^\d+$/.test(p)) try { const s = fs.readFileSync(`/proc/${p}/stat`, 'utf8'), f = s.slice(s.lastIndexOf(')') + 2).split(' '); if (mine.has(+f[1]) || mine.has(+p)) { mine.add(+p); if (+p !== process.pid) t += (+f[11] + +f[12]) * 10; } } catch { /* gone */ } return t; };
const site = await serve(opt('dist', 'dist')), browser = await launch(gl);
try {
  const { page, log } = await open(browser, `${site.url}?still&ui&mute&cost&seed=1207&tier=${opt('tier', 'high')}${gl ? '&webgl' : ''}${opt('q') ? `&${opt('q')}` : ''}`, 480, 270), W = +opt('w', 1920), H = +opt('h', 1080);
  await page.exposeFunction('__cpu', () => { cpu(); return real ? 0 : cpu(); });
  await page.evaluate(async ([x, z]) => { const cm = window.__cm, { g, T } = cm, p = g.player, o = new Float32Array(2); g.ps.godMode = true; g.nav.nearestFree(x, z, 0.5, o); T.x[p] = T.px[p] = o[0]; T.z[p] = T.pz[p] = o[1]; cm.rig.snap(o[0], o[1]); for (let i = 0; i < 40; i++) await cm.tick(false, false); await cm.presenters.find((q) => q.name === 'dungeon').sharpen(); }, opt('at', '44,84').split(',').map(Number));
  await page.setViewportSize({ width: W, height: H }); await page.waitForTimeout(200); await page.evaluate(async () => { window.__cm.resize(); await window.__cm.advance(0.02); });
  const r = await page.evaluate(async ([n, real, all]) => {
    const cm = window.__cm, { pipeline: p, view } = cm, { renderer: R, scene, fxScene, camera } = view, info = R.info, b = R.backend, glc = b.gl, turn = () => new Promise((ok) => requestAnimationFrame(ok));
    const idle = async () => { if (b.isWebGLBackend) { glc.bindFramebuffer(glc.READ_FRAMEBUFFER, null); glc.readPixels(0, 0, 1, 1, glc.RGBA, glc.UNSIGNED_BYTE, new Uint8Array(4)); } else await b.device.queue.onSubmittedWorkDone(); };
    // One picture is drawn while somebody writes down what is drawn and where to; then each of them again, alone.
    const draw = R.render, list = []; let deep = 0; R.render = (s, c) => { const t = R.getRenderTarget(); if (!deep) list.push({ s, c, t, name: s.isQuadMesh ? s.name || 'quad' : t === p.sceneBuf.rt ? 'scene' : t === p.fxBuf.rt ? 'effects' : s.name || t?.texture.name || 'another' }); deep++; draw.call(R, s, c); deep--; };
    p.render(scene, fxScene, camera); R.render = draw; await idle(); info.autoReset = false;
    const rows = list.map((q) => ({ name: q.name, w: q.t ? q.t.viewport.z : R.domElement.width, h: q.t ? q.t.viewport.w : R.domElement.height, bytes: 0, ms: Infinity, draws: 0, tris: 0, shaders: [] })), per = { 1015: 4, 1016: 2, 1009: 1 }, chan = { 1023: 4, 1030: 2, 1028: 1 };
    list.forEach((q, i) => { rows[i].bytes = q.t ? (per[q.t.texture.type] ?? 1) * (chan[q.t.texture.format] ?? 4) * q.t.width * q.t.height : 0; });
    for (let k = 0; k < Math.max(1, n); k++) for (const [i, q] of list.entries()) { await turn(); await idle(); info.reset(); const c = await window.__cpu(), t = performance.now(); R.setRenderTarget(q.t); draw.call(R, q.s, q.c); await idle(); if (n) rows[i].ms = Math.min(rows[i].ms, real ? performance.now() - t : (await window.__cpu()) - c); rows[i].draws = info.render.drawCalls; rows[i].tris = info.render.triangles; }
    const text = async (s, c, o, t) => { R.setRenderTarget(t); try { return (await R.debug.getShaderAsync(s, c, o)).fragmentShader; } catch (e) { return `// ${e}`; } };
    for (const [i, q] of list.entries()) if (q.s.isQuadMesh) rows[i].shaders.push([q.name, await text(q.s, q.s.camera ?? camera, q.s, q.t)]); else if (all) { const seen = new Set(), them = []; q.s.traverse((o) => { if (o.isMesh && o.visible && o.material && !seen.has(o.material)) { seen.add(o.material); them.push(o); } }); for (const o of them) rows[i].shaders.push([o.material.name || o.name, await text(q.s, q.c, o, q.t)]); }
    // A few frames the usual way: what the page's own meter says of them, if this browser has a clock for the card.
    const m = cm.meter; if (m) { for (let i = 0; i < 24; i++) { m.begin(); p.render(scene, fxScene, camera); m.end(); await idle(); await turn(); } await new Promise((ok) => setTimeout(ok, 300)); }
    R.setRenderTarget(null); return { rows, MB: info.memory.total / 1048576, meter: m ? m.text() : 'no meter in this build' };
  }, [n, real, a.includes('--scene')]);
  const out = r.rows.map((q) => ({ ...q, ms: Number.isFinite(q.ms) ? q.ms : null, shaders: q.shaders.map(([k, s]) => ({ name: k, ...shaderCost(s) })) })), pixels = W * H, sum = out.reduce((s, q) => s + (q.ms ?? 0), 0);
  console.log(`${opt('tier', 'high')}, ${W}x${H}, ${gl ? 'WebGL 2' : 'WebGPU'}, ${r.MB.toFixed(1)} MB. ${real ? 'Milliseconds until the card was done.' : 'Times are the software renderer\'s: relative only, no graphics card.'}`);
  console.log(`${'pass'.padEnd(22)}${'drawn at'.padEnd(11)}${'MB'.padStart(6)}${'draws'.padStart(6)}${'reads/px'.padStart(9)}${'sums/px'.padStart(9)}${'reads of a screen'.padStart(19)}${(real ? 'ms' : 'relative').padStart(10)}${'share'.padStart(7)}`);
  let reads = 0; for (const q of out) { const s = q.shaders.length === 1 && q.draws <= 1 ? q.shaders[0] : null, whole = s ? s.reads * q.w * q.h / pixels : NaN; if (s) reads += whole; console.log(`${q.name.padEnd(22)}${`${q.w}x${q.h}`.padEnd(11)}${(q.bytes / 1048576).toFixed(1).padStart(6)}${String(q.draws).padStart(6)}${(s ? String(s.reads) : '').padStart(9)}${(s ? String(Math.round(s.sums)) : '').padStart(9)}${(s ? whole.toFixed(2) : '').padStart(19)}${(q.ms === null ? '' : q.ms.toFixed(0)).padStart(10)}${(q.ms === null ? '' : `${((q.ms / sum) * 100).toFixed(0)}%`).padStart(7)}${s?.open.length ? `  (a loop to ${s.open.join(', ')} counted as 8)` : ''}`); }
  console.log(`${'all quads'.padEnd(54)}${''.padEnd(9)}${reads.toFixed(2).padStart(19)}${sum.toFixed(0).padStart(10)}   reads: at the most, every branch taken`);
  if (a.includes('--scene')) for (const q of out.filter((q) => q.shaders.length > 1)) { console.log(`\n${q.name}, by material: reads/px, sums/px`); for (const s of q.shaders.sort((x, y) => y.reads - x.reads)) console.log(`  ${s.name.padEnd(26)}${String(s.reads).padStart(5)}${String(Math.round(s.sums)).padStart(7)}${s.open.length ? `  (${s.open.join(', ')}: 8)` : ''}`); }
  console.log(`\n${r.meter}`); if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify(out, null, 1));
  if (log.length) console.log([...new Set(log)].slice(0, 5).join('\n').slice(0, 1200));
} finally { await browser.close(); site.close(); }
