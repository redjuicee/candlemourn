// Plays for a few seconds with real mouse and keyboard events and checks that the loop, input, overlay and resize work.
import { launch, open, serve } from './browser.mjs';
const site = await serve('dist'), b = await launch(true), { page, log } = await open(b, `${site.url}?webgl&seed=1&tier=low&scale=0.5`, 480, 270);
const at = () => page.evaluate(() => { const { g, stats } = window.__cm, under = document.elementFromPoint(90, 60), p = g.player, T = window.__cm.T; return { under: `${under?.tagName}.${under?.className}#${under?.id}`, held: g.input.held, dead: g.ps.dead, x: T.x[p], z: T.z[p], t: g.time, tick: g.tick, aim: [g.input.aimX, g.input.aimZ], calls: stats.calls, tris: stats.triangles }; });
await page.keyboard.press('Enter'); // the button has the focus, and in so small a window it lies below the edge
 await page.waitForTimeout(3000);
const a = await at();
await page.mouse.move(90, 60); await page.mouse.down(); await page.waitForTimeout(5000);
await page.setViewportSize({ width: 420, height: 300 }); await page.waitForTimeout(2500); await page.mouse.up();
const c = await at();
await page.screenshot({ path: 'bench/out/smoke.png', timeout: 60000 });
const moved = Math.hypot(c.x - a.x, c.z - a.z), ok = moved > 0.6 && c.tick > a.tick + 30 && c.calls > 0 && !log.some((l) => /exception|^error/.test(l));
console.log(JSON.stringify({ a, c, moved }), ok ? 'PASS' : 'FAIL'); if (log.length) console.log([...new Set(log)].slice(0, 6).join('\n'));
await b.close(); site.close(); process.exit(ok ? 0 : 1);
