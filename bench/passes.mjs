// Where a picture's time goes: draws each pass of the heavy fight alone, waits for it, and lists them.
// Without a graphics card it counts the processor time the software renderer spends, which other work on
// the computer hardly changes. Those are no graphics card's milliseconds, but the shares between passes
// and between tiers show which asks for how much.
//   npx vite build && node bench/passes.mjs [--tier low] [--webgl] [--n 6] [--dist dist] [--q "scale=1"]
import fs from 'node:fs';
import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, has = (k) => a.includes(`--${k}`);
/** Processor milliseconds used so far by the browser's processes (Linux). */
const cpu = () => { let t = 0; for (const p of fs.readdirSync('/proc')) if (/^\d+$/.test(p)) try { const s = fs.readFileSync(`/proc/${p}/stat`, 'utf8'), f = s.slice(s.lastIndexOf(')') + 2).split(' '); if (/chrom/.test(s) && mine.has(+p) || mine.has(+f[1]) && mine.add(+p)) t += (+f[11] + +f[12]) * 10; } catch { /* gone */ } return t; };
const mine = new Set([process.pid]);
const site = await serve(opt('dist', 'dist')), browser = await launch(has('webgl'));
try {
  const { page } = await open(browser, `${site.url}?still&scene=arena&seed=1&tier=${opt('tier', 'high')}${has('webgl') ? '&webgl' : ''}${opt('q') ? `&${opt('q')}` : ''}`, +opt('w', 1920), +opt('h', 1080));
  const real = !!process.env.CHROME;
  await page.exposeFunction('__cpu', () => { cpu(); return real ? 0 : cpu(); });
  const r = await page.evaluate(async ([n, real]) => {
    const cm = window.__cm, { pipeline: p, view } = cm, { renderer, scene, fxScene, camera } = view, info = renderer.info;
    for (let i = 0; i < 40; i++) await cm.tick(false, false);
    const b = renderer.backend, gl = b.gl, turn = () => new Promise((r) => requestAnimationFrame(r));
    const idle = async () => { if (b.isWebGLBackend) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); } else await b.device.queue.onSubmittedWorkDone(); };
    p.render(scene, fxScene, camera); await idle();
    const sum = new Map(), tris = new Map(), time = async (name, f) => { // Shadows are drawn once a page frame, so each pass gets a frame of its own.
      await turn(); const c = await window.__cpu(), t = performance.now(); f(); await idle(); const ms = real ? performance.now() - t : (await window.__cpu()) - c; sum.set(name, (sum.get(name) ?? 0) + ms / n); };
    info.autoReset = false;
    const shadows = [];
    scene.traverse((o) => { if (o.isMesh && o.visible) tris.set(o.name, (Math.min(o.geometry.drawRange.count, o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3) * (o.count ?? 1)); if (o.castShadow && o.isMesh && o.visible) shadows.push(o.name); });
    for (let i = 0; i < n; i++) {
      renderer.setRenderTarget(p.sceneBuf.rt);
      info.reset(); await time('scene and shadows', () => renderer.render(scene, camera));
      sum.set('calls', info.render.drawCalls); sum.set('triangles', info.render.triangles);
      const was = scene.children.filter((o) => o.castShadow && o.isMesh); for (const o of was) o.castShadow = false;
      info.reset(); await time('scene alone', () => renderer.render(scene, camera)); sum.set('triangles without shadows', info.render.triangles);
      for (const o of was) o.castShadow = true; 
      renderer.setRenderTarget(p.fxBuf.rt); await time('effects', () => renderer.render(fxScene, camera));
      for (const q of p.passes) { renderer.setRenderTarget(q.to ? q.to.rt : null); await time(q.quad.name, () => q.quad.render(renderer)); }
    }
    return { size: [p.sceneBuf.rt.width, p.sceneBuf.rt.height], sum: [...sum], tris: [...tris].sort((x, y) => y[1] - x[1]).slice(0, 14).map(([k, v]) => `${k} ${v}${shadows.includes(k) ? ' (and in the shadow)' : ''}`) };
  }, [+opt('n', 6), real]);
  let total = 0;
  console.log(`${opt('tier', 'high')} tier, inside ${r.size.join('x')}, ${real ? 'milliseconds until the card was done' : 'processor time of the software renderer'}`);
  for (const [k, v] of r.sum) { if (!/calls|triangles|scene alone/.test(k)) total += v; console.log(`  ${k.padEnd(28)} ${/calls|triangles/.test(k) ? v : `${v.toFixed(1)} ms`}`); }
  console.log(`  ${'all passes'.padEnd(28)} ${total.toFixed(1)} ms`); console.log(r.tris.map((t) => `    ${t}`).join('\n'));
} finally { await browser.close(); site.close(); }
