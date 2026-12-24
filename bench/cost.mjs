// What a picture of the Pouring Hall asks for, counted and compared: the quiet hall, the staged fight (as in bench/stage.mjs), and sixty dead.
// Draws, triangles and memory; every pass by the time it takes; the scene by who is in it (it is drawn again without each of them); the readings and
// sums written in each shader; and the main thread. Without a graphics card times are the processor time of the software renderer: no card's
// milliseconds, but good for comparing two builds with each other, because other work on the computer hardly changes them.
//   npx vite build && node bench/cost.mjs [--dist dist] [--only quiet,fight,sixty] [--n 3 rounds, 0 only counts] [--timed fight] [--w 1280 --h 720] [--tier high] [--json out.json] [--shaders [--wgsl dir: keeps them]] [--who "hall floor,bodies": only without these] [--webgl]
import fs from 'node:fs'; import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, gl = a.includes('--webgl'), only = opt('only', 'quiet,fight,sixty').split(','), tier = opt('tier', 'high');
/** Processor milliseconds used so far by the browser's processes (Linux). */
const mine = new Set([process.pid]);
const cpu = () => { let t = 0; for (const p of fs.readdirSync('/proc')) if (/^\d+$/.test(p)) try { const s = fs.readFileSync(`/proc/${p}/stat`, 'utf8'), f = s.slice(s.lastIndexOf(')') + 2).split(' '); if (mine.has(+f[1]) || mine.has(+p)) { mine.add(+p); if (+p !== process.pid) t += (+f[11] + +f[12]) * 10; } } catch { /* gone */ } return t; };
const site = await serve(opt('dist', 'dist')), browser = await launch(gl), all = {};
try {
  const { page, log } = await open(browser, `${site.url}?still&ui&tier=${tier}&seed=1207&class=mourner${gl ? '&webgl' : ''}${opt('q') ? `&${opt('q')}` : ''}`, +opt('w', 1280), +opt('h', 720));
  await page.exposeFunction('__cpu', () => { cpu(); return process.env.CHROME ? 0 : cpu(); });
  await page.evaluate(async () => {
    const cm = window.__cm, { g, T } = cm, p = g.player, o = new Float32Array(2), C = window.candlemourn.components; g.ps.godMode = true; g.ps.level = 6;
    g.nav.nearestFree(44, 84, 0.5, o); window.at = [o[0], o[1]]; T.x[p] = T.px[p] = o[0]; T.z[p] = T.pz[p] = o[1]; cm.rig.snap(o[0], o[1]);
    for (let i = 0; i < 40; i++) await cm.tick(false, false);
    await cm.presenters.find((q) => q.name === 'dungeon').sharpen();
    let n = 0; const kinds = [1, 1, 2, 1, 2, 1, 4, 1, 2, 1, 1, 2], [x, z] = window.at;
    window.more = (to, wide = 0.62) => { for (; n < to; n++) { const k = n * 2.4 + 0.6, r = 1.9 + Math.sqrt(n) * wide; g.nav.nearestFree(x + Math.sin(k) * r, z + Math.cos(k) * r, 0.45, o); const e = cm.spawnEnemy(g, kinds[n % kinds.length], o[0], o[1], Math.atan2(x - o[0], z - o[1]), -1, 'idle', 3); if (e >= 0) { cm.wake(g, e, 0); C.Health.hp[e] = C.Health.max[e] = 1e4; } } };
    window.swing = async (n) => { g.input.aimX = x + 1.6; g.input.aimZ = z + 1.2; for (let i = 0; i < n; i++) { g.input.held |= 256; if (i === 0) g.input.pressed |= 256; await cm.tick(false, false); } };
  });
  for (const what of ['quiet', 'fight', 'sixty']) {
    await page.evaluate(async (w) => { if (w === 'fight') { window.more(12); await window.swing(74); } else if (w === 'sixty') { window.more(60); await window.swing(74); } }, what);
    if (!only.includes(what)) continue;
    const r = await page.evaluate(async ([n, real, first, whom, some]) => {
      const cm = window.__cm, { pipeline: p, view } = cm, { renderer, scene, fxScene, camera } = view, info = renderer.info, b = renderer.backend, gl = b.gl, turn = () => new Promise((ok) => requestAnimationFrame(ok));
      const idle = async () => { if (b.isWebGLBackend) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); } else await b.device.queue.onSubmittedWorkDone(); };
      const out = { times: {}, who: {}, tris: {}, main: {}, shaders: {} };
      info.reset(); const was = info.calls; p.render(scene, fxScene, camera);
      Object.assign(out, { draws: info.render.drawCalls, triangles: info.render.triangles, passes: info.calls - was, MB: +(info.memory.total / 1048576).toFixed(1), texturesMB: +((info.memory.texturesSize ?? 0) / 1048576).toFixed(1), shapesMB: +(((info.memory.attributesSize ?? 0) + (info.memory.indexAttributesSize ?? 0)) / 1048576).toFixed(1) }); await idle();
      const fxp = cm.presenters.find((x) => x.name === 'effects' || x.parts), H = p.sceneBuf.rt.height, foc = 1 / Math.tan((camera.fov * Math.PI) / 360) * H / 2, dist = camera.position.distanceTo({ x: view.focusX, y: 0, z: view.focusZ }), px = foc / dist; out.marks = {};
      if (fxp) for (const [name, D] of [['', fxp.decals], ['over: ', fxp.over]]) for (let i = 0; i < D.n; i++) { const d = D.inst.data, o = i * 16, k = `${name}${d[o + 7]}`; const A = 4 * 0.83 * (d[o + 3] * 1.08) ** 2 * px * px * 0.78 / (p.sceneBuf.rt.width * H); const m = (out.marks[k] ??= [0, 0]); m[0]++; m[1] = +(m[1] + A).toFixed(2); }
      // Shadows are drawn once a page frame, so each pass gets a frame of its own. The least of n: what is over it is other work.
      const time = async (to, name, f, before) => { await turn(); if (before) before(); await idle(); const c = await window.__cpu(), t = performance.now(); f(); await idle(); const ms = real ? performance.now() - t : (await window.__cpu()) - c; to[name] = Math.min(to[name] ?? Infinity, ms); };
      const group = (o) => { const k = o.name || o.parent?.name || '?'; return /^crowd|^fallen/.test(k) ? 'bodies' : /hall floor/.test(k) ? 'hall floor' : /^kit (floor|cobble)/.test(k) ? 'kit floor' : /^kit/.test(k) ? 'kit' : k; };
      const named = (k) => !whom || whom.includes(k), parts = {}; for (const o of scene.children) if (!o.isLight && o.visible && (o.isMesh || o.children.length)) (parts[group(o)] ??= []).push(o);
      const fxParts = {}; for (const o of fxScene.children) if (o.visible) (fxParts[o.name || '?'] ??= []).push(o);
      for (const [k, list] of Object.entries(parts)) { for (const o of list) o.visible = false; await turn(); info.reset(); renderer.setRenderTarget(p.sceneBuf.rt); renderer.render(scene, camera); out.tris[k] = info.render.triangles; for (const o of list) o.visible = true; }
      await turn(); info.reset(); renderer.render(scene, camera); const whole = info.render.triangles; for (const k in out.tris) out.tris[k] = whole - out.tris[k];
      const scenic = () => { renderer.setRenderTarget(p.sceneBuf.rt); renderer.render(scene, camera); }, dusty = () => { renderer.setRenderTarget(p.fxBuf.rt); renderer.render(fxScene, camera); };
      if (n) for (let i = 0; i < n; i++) {
        const casting = scene.children.filter((o) => o.castShadow); 
        await time(out.times, 'scene, no shadows', scenic, () => { for (const o of casting) o.castShadow = false; }); for (const o of casting) o.castShadow = true;
        await time(out.who, 'without the small lights', scenic, () => { for (const o of casting) o.castShadow = false; cm.lights.setPerCell(0); }); cm.lights.setPerCell(view.quality.lightsPerCell); for (const o of casting) o.castShadow = true;
        await time(out.times, 'scene and shadows', () => { renderer.setRenderTarget(p.sceneBuf.rt); renderer.render(scene, camera); });
        for (const [k, list] of Object.entries(parts)) if (named(k) && (out.tris[k] > 20000 || k === 'hall floor')) { await time(out.who, `without ${k}`, scenic, () => { for (const o of list) o.visible = false; for (const o of casting) o.castShadow = false; }); for (const o of list) o.visible = true; for (const o of casting) o.castShadow = true; }
        await time(out.times, 'effects', dusty);
        for (const [k, list] of Object.entries(fxParts)) if (named(k) && /^fx (floor|warnings|particles)|^flames/.test(k)) { await time(out.who, `without ${k}`, dusty, () => { for (const o of list) o.visible = false; }); for (const o of list) o.visible = true; }
        for (const q of p.passes) if (!some || some.includes(q.quad.name)) await time(out.times, q.quad.name, () => { renderer.setRenderTarget(q.to ? q.to.rt : null); q.quad.render(renderer); });
      }
      p.render(scene, fxScene, camera); await idle();
      // The main thread: the shortest of eight runs of thirty.
      const best = (f) => { let m = Infinity; for (let i = 0; i < 8; i++) m = Math.min(m, f()); return +m.toFixed(3); };
      out.main['step'] = best(() => { const t = performance.now(); for (let i = 0; i < 30; i++) cm.stepOnly(); return (performance.now() - t) / 30; });
      out.main['show'] = best(() => cm.presentOnly(30));
      let hand = Infinity; for (let i = 0; i < 8; i++) { await turn(); const t = performance.now(); p.render(scene, fxScene, camera); hand = Math.min(hand, performance.now() - t); await idle(); } out.main['hand over'] = +hand.toFixed(2);
      if (first) {
        const seen = new Set(), code = async (s, o, rt) => { if (!o.material || seen.has(o.material)) return; seen.add(o.material); renderer.setRenderTarget(rt); try { const c = await renderer.debug.getShaderAsync(s, camera, o); out.shaders[o.material.name || o.name || o.material.type] = [c.fragmentShader, c.vertexShader]; } catch (e) { out.shaders[o.material.name || o.name] = [String(e), '']; } };
        const list = []; scene.traverse((o) => { if (o.isMesh && o.visible) list.push(o); }); for (const o of list) await code(scene, o, p.sceneBuf.rt);
        const fx = []; fxScene.traverse((o) => { if (o.isMesh && o.visible) fx.push(o); }); for (const o of fx) await code(fxScene, o, p.fxBuf.rt);
        for (const q of p.passes) { renderer.setRenderTarget(q.to ? q.to.rt : null); const c = await renderer.debug.getShaderAsync(q.quad, q.quad.camera ?? camera, q.quad).catch((e) => ({ fragmentShader: String(e), vertexShader: '' })); out.shaders[q.quad.name] = [c.fragmentShader, c.vertexShader]; }
        renderer.setRenderTarget(null);
      }
      return out;
    }, [opt('timed', 'fight').split(',').includes(what) ? +opt('n', 3) : 0, !!process.env.CHROME, a.includes('--shaders') && what === only.at(-1), opt('who')?.split(','), opt('passes')?.split(',')]);
    const base = r.times['scene, no shadows'], fx = r.times.effects, who = {}; for (const [k, v] of Object.entries(r.who)) who[k.slice(8)] = +((/^without (fx|flames|the player|outline)/.test(k) ? fx : base) - v).toFixed(1);
    const shaders = {}; for (const [k, [f, v]] of Object.entries(r.shaders)) {
      if (opt('wgsl')) { fs.mkdirSync(opt('wgsl'), { recursive: true }); fs.writeFileSync(`${opt('wgsl')}/${k.replace(/\W+/g, '-')}.wgsl`, `${f}\n\n// ---- vertex\n${v}`); }
      const count = (s) => ({ readings: (s.match(/textureSample\w*\s*\(|textureLoad\s*\(|\btexture(?:Lod|Grad|Bias)?\s*\(|texelFetch\s*\(/g) ?? []).length, sums: (s.replace(/\/\/.*$/gm, '').replace(/->/g, '').match(/[^\w)\]]*[-+*/][^/=]|\b(?:mix|smoothstep|clamp|max|min|dot|cross|sqrt|sin|cos|pow|exp|log2|fract|floor|abs|normalize|length|dpdx|dpdy|select|step|inverseSqrt)\s*\(/g) ?? []).length }), F = count(f), V = count(v);
      shaders[k] = { readings: F.readings, sums: F.sums, 'readings, corners': V.readings, 'sums, corners': V.sums };
    }
    const sum = Object.entries(r.times).filter(([k]) => k !== 'scene, no shadows').reduce((s, [, v]) => s + v, 0);
    all[what] = { ...r, who, shaders, whole: sum };
    console.log(`\n== ${what}, ${tier}, ${opt('w', 1280)}x${opt('h', 720)}: ${r.draws} draws, ${Math.round(r.triangles / 1000)} k triangles, ${r.passes} passes, ${r.MB} MB (textures ${r.texturesMB}, shapes ${r.shapesMB})`);
    console.log(`   main thread, ms: ${Object.entries(r.main).map(([k, v]) => `${k} ${v}`).join(', ')}`);
    console.log(`   triangles, shadows included: ${Object.entries(r.tris).sort((x, y) => y[1] - x[1]).slice(0, 8).map(([k, v]) => `${k} ${Math.round(v / 1000)} k`).join(', ')}`);
    console.log(`   marks on the floor, kind: how many, whole pictures (not cut at the picture's edge): ${Object.entries(r.marks).sort((x, y) => y[1][1] - x[1][1]).slice(0, 9).map(([k, [n, A]]) => `${k}: ${n}, ${A}`).join('; ')}`);
    if (Object.keys(r.times).length) { console.log(`   passes, ${process.env.CHROME ? 'ms' : 'ms of processor time'}, ${sum.toFixed(0)} in all: ${Object.entries(r.times).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ')}`); console.log(`   of the scene and the effects: ${Object.entries(who).sort((x, y) => y[1] - x[1]).slice(0, 14).map(([k, v]) => `${k} ${v}`).join(', ')}`); }
    if (Object.keys(shaders).length) console.table(shaders);
  }
  if (log.length) console.log([...new Set(log)].slice(0, 6).join('\n').slice(0, 1500));
  for (const k in all) delete all[k].shaderText; if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify(all, (k, v) => (Array.isArray(v) && v.length === 2 && typeof v[0] === 'string' && v[0].length > 300 ? undefined : v), 1));
} finally { await browser.close(); site.close(); }
