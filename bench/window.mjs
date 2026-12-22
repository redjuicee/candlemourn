// What happens to the window round the game, in the real page: every size and shape it is dragged to, the tab left alone, the pointer that goes
// out with a button held, the right button, the sound key, a second tab, a wish for less motion, and a graphics card that gives up.
//   npx vite build && node bench/window.mjs [--dist dist] [--shots DIR] [--from "name of a part"]
import { hands } from './hands.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; };
const me = await hands({ W: 1280, H: 720, dist: opt('dist', 'dist'), shots: opt('shots', 'bench/out/window'), from: opt('from'), how: { reducedMotion: 'reduce' } });
const { W, H, context, page, look, wait, shot, until, need, point, click, press, loaded, goIn, part, url } = me;
const SIZES = [[1920, 1080], [2560, 1440], [1024, 576], [2400, 1350], [720, 1280], [2560, 800], [1280, 720]];

await me.run(async () => {
  await part('the title, and in', async () => { await page.goto(url('seed=3'), { timeout: 60000 }); await goIn(); await page.evaluate(() => { window.candlemourn.g.ps.godMode = true; }); });
  await part('a wish for less motion', async () => { need(await page.locator('#ui.calm').count(), 'the page flashes all the same'); });
  await part('every size and shape', async () => {
    for (const [w, h] of SIZES) {
      await page.setViewportSize({ width: w, height: h }); await wait(700); const s = await look(); await until('the night going on', (e) => e.t > s.t + 0.2, 20);
      const { gl, out, ink } = await page.evaluate(() => { const c = document.getElementById('view'), r = c.getBoundingClientRect(), her = window.J.screen(...Object.values((({ x, z }) => ({ x, y: 1, z }))(window.J.state()))); const out = []; for (const e of document.querySelectorAll('.hud, .tospend, .candle, .round')) { const b = e.getBoundingClientRect(); if (b.width > 0 && (b.left < -2 || b.top < -2 || b.right > innerWidth + 2 || b.bottom > innerHeight + 2)) out.push(`${e.className} ${[b.left, b.top, b.right, b.bottom].map(Math.round)}`); } return { gl: [r.width, r.height, c.width, c.height], out, ink: her }; });
      need(Math.abs(gl[0] - w) < 2 && Math.abs(gl[1] - h) < 2, `the picture is ${gl} in ${w}x${h}`); need(Math.abs(gl[2] / gl[3] - w / h) < 0.02, `the picture is stretched: ${gl}`); need(!out.length, `${w}x${h}: ${out.join('; ')}`);
      need(Math.abs(ink[0] / w - 0.5) < 0.2 && ink[1] > h * 0.2 && ink[1] < h * 0.85, `she stands at ${ink.map(Math.round)} in ${w}x${h}`); await shot(`size-${w}x${h}`);
      await page.keyboard.press('KeyI'); await page.locator('.pg-keepsakes.on').waitFor({ state: 'visible' }); await wait(200); await page.keyboard.press('KeyI'); await wait(200);
    }
  });
  await part('the page made larger and smaller', async () => {
    // Ctrl and plus in a window that stays as it is: fewer of the page's own pixels, and more of the screen's to each.
    const cdp = await context.newCDPSession(page);
    for (const k of [1.25, 0.8, 1.5, 1]) {
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: Math.round(1920 / k), height: Math.round(1080 / k), deviceScaleFactor: k, mobile: false }); await wait(900);
      const c = await page.evaluate(() => { const c = document.getElementById('view'), r = c.getBoundingClientRect(); return [c.width, c.height, Math.round(r.width), innerWidth, devicePixelRatio]; }); need(Math.abs(c[0] - 1920) < 4 && Math.abs(c[1] - 1080) < 4 && Math.abs(c[2] - c[3]) < 2, `at ${k * 100} per cent the picture is ${c}`);
    }
    await cdp.send('Emulation.clearDeviceMetricsOverride'); await cdp.detach(); await page.setViewportSize({ width: W, height: H }); await wait(700);
  });
  await part('the pointer out of the window, the button held', async () => {
    const s = await look(), to = await page.evaluate(() => { const g = window.candlemourn.g, p = g.dungeon.packs[0]; return window.J.way(p.x, p.z); }); await point(to[0], 0, to[1]); await page.mouse.down(); await wait(300);
    // Let go out there, where nobody hears of it: the first the page knows is a pointer that comes back with nothing held.
    await page.mouse.move(-60, -60); await wait(200); await page.evaluate(() => { window.dispatchEvent(new MouseEvent('mousemove', { clientX: 700, clientY: 300, buttons: 0 })); }); await wait(400); const held = await page.evaluate(() => window.candlemourn.g.input.held); await page.mouse.up(); need(held === 0, `still held: ${held}`); return `from ${s.x.toFixed(1)}, ${s.z.toFixed(1)}`;
  });
  await part('the right button brings up no menu', async () => {
    const ok = await page.evaluate(() => [document.getElementById('view'), document.querySelector('#ui button'), document.body].map((e) => !e.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })))); need(ok.every(Boolean), ok.join());
    await page.mouse.move(W * 0.6, H * 0.4); await page.mouse.down({ button: 'right' }); await wait(250); await page.mouse.up({ button: 'right' }); await wait(300); need((await page.evaluate(() => window.candlemourn.g.input.held)) === 0, 'the right button sticks');
  });
  await part('the sound key', async () => {
    const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('candlemourn.settings.1') ?? '{}').muted ?? false); await page.keyboard.press('KeyN'); await wait(300); need(await state(), 'N does not turn it off'); await page.keyboard.press('KeyN'); await wait(300); need(!(await state()), 'N does not turn it on again');
    need(await page.evaluate(() => JSON.parse(localStorage.getItem('candlemourn.settings.1')).reducedFlashes === true), 'the wish for less motion was forgotten');
  });
  await part('a minute in another tab', async () => {
    const other = await context.newPage(); await other.goto('about:blank'); await other.bringToFront(); await wait(300);
    // Headless, every tab believes itself in front: it is told.
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); window.dispatchEvent(new Event('blur')); document.dispatchEvent(new Event('visibilitychange')); });
    await wait(1000); const s = await look(); await wait(+opt('away', 20) * 1000); const e = await look(); need(e.t === s.t, `the night went on for ${(e.t - s.t).toFixed(1)} s`); need(e.saved, 'nothing was written down');
    await page.evaluate(() => { delete document.hidden; delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); }); await other.close(); await page.bringToFront();
    await page.locator('.menu.on').waitFor({ state: 'visible' }); await press('.menu .front button.item'); await until('going on', (q) => q.t > s.t + 0.3);
  });
  await part('the same page in a second tab', async () => {
    const s = await look(), two = await context.newPage(); two.setDefaultTimeout(120000); await two.goto(url('seed=3'), { timeout: 60000 }); await two.waitForFunction(() => window.candlemourn, null, { timeout: 150000 }); await two.locator('button.start').waitFor({ state: 'visible', timeout: 90000 }); await two.waitForTimeout(500); await two.locator('button.start').click(); await two.waitForTimeout(800); if (await two.locator('.goes.on').count()) await two.locator('.goes .main').click();
    await two.waitForFunction(() => window.candlemourn.g.time > 0.3, null, { timeout: 60000 }); const mine = await two.evaluate(() => localStorage.getItem('candlemourn.tab'));
    await until('the first tab saying so', () => page.locator('.notkept.on').count(), 30); need(await page.evaluate(() => window.candlemourn.g.home.saveFailed > 0), 'the first tab goes on writing');
    await page.evaluate(() => { window.candlemourn.g.ps.pennies = 4321; window.candlemourn.g.home.saveVersion++; }); await wait(2500); const kept = await two.evaluate(() => [localStorage.getItem('candlemourn.tab'), JSON.parse(localStorage.getItem('candlemourn.save.1')).pennies]); need(kept[0] === mine && kept[1] !== 4321, `the first tab wrote over it: ${kept}`); await shot('two-tabs'); await two.close(); return `${s.pennies}`;
  });
  await part('the graphics card gives up', async () => {
    await page.evaluate(() => { const gl = document.getElementById('view').getContext('webgl2'); gl.getExtension('WEBGL_lose_context').loseContext(); }); await page.locator('#trouble button').waitFor({ state: 'visible', timeout: 30000 }); await wait(500); await shot('lost'); const s = await look(); await wait(800); need((await look()).t === s.t, 'the night goes on in the dark');
    me.log.length = 0; await Promise.all([page.waitForEvent('load', { timeout: 120000 }), press('#trouble button')]); await goIn();
  });
});
