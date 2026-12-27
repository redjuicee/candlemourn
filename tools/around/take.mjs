// Takes the light round a spot in every place, six pictures of 90 degrees each, in half floats, out of the game itself.   npx vite build first
//   node tools/around/take.mjs OUT [--dist dist] [--only abbey,home]      then bake.mjs OUT
// Bodies and effects are left out (they move), and so is everything the game never shows: over the walls the picture is empty, and bake.mjs hangs a sky there.
import fs from 'node:fs'; import { launch, open, serve } from '../../bench/browser.mjs'; import { PLACES } from './places.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = a[0], only = opt('only', '').split(',').filter(Boolean), N = 128;
fs.mkdirSync(out, { recursive: true });
const site = await serve(opt('dist', 'dist')), browser = await launch(false), t0 = Date.now();
try {
  for (const [place, states] of Object.entries(PLACES)) for (const s of states) {
    if (only.length && !only.includes(place)) continue;
    const { page, log } = await open(browser, `${site.url}?still&ui&mute&tier=high&class=mourner&${s.q}`, 320, 180);
    const got = await page.evaluate(async ([s, N]) => {
      const cm = window.__cm, { g, T, view } = cm, p = g.player, d = g.dungeon, C = window.candlemourn.components, free = (x, z) => { const o = new Float32Array(2); g.nav.nearestFree(x, z, 0.5, o); return [o[0], o[1]]; };
      g.ps.godMode = true; const put = (x, z) => { T.x[p] = T.px[p] = x; T.z[p] = T.pz[p] = z; cm.rig.snap(x, z); };
      const clear = () => { const q = g.world.query(C.Fighter, C.Health); for (let i = q.count - 1; i >= 0; i--) if (q.ids[i] !== p && C.Fighter.side[q.ids[i]] === 1) g.world.kill(q.ids[i]); };
      let at = s.at;
      if (at === 'job') at = free(d.job.x, d.job.z + 1);
      else if (at === 'road') at = free(d.road.rooms[1].x, d.road.rooms[1].z);
      else if (at === 'home') { const h = d.home; g.home.inside = true; for (let i = 0; i < 300; i++) cm.stepOnly(); at = free(h.mat.x - 4, h.mat.z + 4); }
      else if (typeof at === 'string' && at.startsWith('notice')) { const r = d.notice.rooms[+at.split(':')[1]]; for (let i = 0; i < d.gates.length; i++) { g.level.gatesOpen[i] = 1; g.nav.setGate(i, true); } cm.hall.reset(); cm.hall.now.set(cm.hall.light); at = free(r.x, r.z); }
      else if (typeof at === 'string') { const r = d.rooms.filter((r) => r.place === at).sort((a, b) => b.w * b.d - a.w * a.d)[0]; at = free(r.x + r.w / 2, r.z + r.d / 2); }
      put(...at); for (let i = 0; i < 120; i++) { clear(); await cm.tick(false, false); } put(...at);
      if (s.js) await (0, eval)(`(async (cm) => { ${s.js} })`)(cm); put(...at); await cm.advance(0.02);
      const hid = view.scene.children.filter((o) => o.visible && /^(crowd|fallen|fx) /.test(o.name)); for (const o of hid) o.visible = false;
      // Her own lantern is not part of the place.
      cm.lights.level[cm.lights.carried] = 0; cm.lights.update(at[0], at[1], 0);
      const R = view.renderer, src = cm.pipeline.sceneBuf.rt, rt = new src.constructor(N, N, { type: src.texture.type, format: src.texture.format, depthBuffer: true }), cam = view.camera.clone(), faces = []; rt.texture.name = src.texture.name; // water writes by name
      cam.fov = 90; cam.aspect = 1; cam.near = 0.05; cam.updateProjectionMatrix();
      for (const [dir, up] of [[[1, 0, 0], [0, 1, 0]], [[-1, 0, 0], [0, 1, 0]], [[0, 1, 0], [0, 0, 1]], [[0, -1, 0], [0, 0, -1]], [[0, 0, 1], [0, 1, 0]], [[0, 0, -1], [0, 1, 0]]]) {
        cam.up.set(...up); cam.position.set(at[0], 1.3, at[1]); cam.lookAt(at[0] + dir[0], 1.3 + dir[1], at[1] + dir[2]); cam.updateMatrixWorld(); R.setRenderTarget(rt); R.sortObjects = false; R.render(view.scene, cam); R.sortObjects = true;
        const px = await R.readRenderTargetPixelsAsync(rt, 0, 0, N, N), row = px.length / N; for (let y = 0; y < N; y++) for (let x = 0; x < N * 4; x++) faces.push(px[y * row + x]);
      }
      R.setRenderTarget(null); rt.dispose(); const c = (n) => n.value.toArray ? n.value.toArray() : n.value;
      return { faces, night: c(cm.sky.night), tint: c(cm.sky.tint), key: c(cm.sky.color), towards: c(cm.sky.direction), at, second: cm.mood.dawn };
    }, [s, N]);
    const { faces, ...rest } = got; fs.writeFileSync(`${out}/${place}-${s.state}.bin`, Buffer.from(new Uint16Array(faces).buffer)); fs.writeFileSync(`${out}/${place}-${s.state}.json`, JSON.stringify({ N, ...rest }));
    console.log(place, s.state, JSON.stringify(rest), ((Date.now() - t0) / 1000).toFixed(0), 's', [...new Set(log)].slice(0, 2).join(' ').slice(0, 300)); await page.close();
  }
} finally { await browser.close(); site.close(); }
