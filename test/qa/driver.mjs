/** Plays the game through a Playwright page with a real mouse and keyboard. Scenarios only ever talk to this interface. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { installProbe } from './hook.mjs';
import { complaints, pictureChange, pictureStats } from './look.mjs';

export class PageDriver {
  constructor(page, out, tag = '') { this.page = page; this.out = out; this.tag = tag; this.shots = []; this.pictureFaults = []; mkdirSync(out, { recursive: true }); }

  async open(url, { timeout = 240000 } = {}) {
    await this.page.addInitScript(installProbe);
    this.page.on('console', (m) => { if (m.type() === 'error') this.consoleErrors.push(m.text().slice(0, 600)); });
    const t0 = Date.now();
    await this.page.goto(url, { timeout });
    await this.page.waitForFunction(() => window.__qa.ready, null, { timeout, polling: 100 });
    return Date.now() - t0;
  }
  consoleErrors = [];

  state() { return this.page.evaluate(() => window.__qa.state()); }
  probe() { return this.page.evaluate(() => ({ errors: window.__qa.errors, lost: window.__qa.lost, bar: window.__qa.bar, menus: window.__qa.menus, defaults: window.__qa.defaults })); }
  events(since = 0) { return this.page.evaluate((t) => window.__qa.events.filter((e) => e.t > t), since); }
  toScreen(x, y, z) { return this.page.evaluate(([a, b, c]) => window.__qa.toScreen(a, b, c), [x, y, z]); }
  cheat(...a) { return this.page.evaluate((v) => window.__qa.cheat(...v), a); }

  move(x, y) { return this.page.mouse.move(x, y); }
  down(button = 'left') { return this.page.mouse.down({ button }); }
  up(button = 'left') { return this.page.mouse.up({ button }); }
  keyDown(k) { return this.page.keyboard.down(k); }
  keyUp(k) { return this.page.keyboard.up(k); }
  async press(k) { await this.keyDown(k); await this.sim(0.05, 2000); await this.keyUp(k); }
  async aim(x, z, y = 0) { const p = await this.toScreen(x, y, z); await this.move(p.x, p.y); return p; }
  async click(x, z, button) { await this.aim(x, z); await this.sim(0.05); await this.down(button); await this.sim(0.05); await this.up(button); }

  /** Waits in game seconds, because a software renderer can be far slower than the clock on the wall. Returns false if the game stood still. */
  async sim(seconds, patience = 60000) {
    const from = (await this.state()).time;
    try { await this.page.waitForFunction((t) => window.candlemourn.g.time >= t, from + seconds, { timeout: patience, polling: 'raf' }); return true; } catch { return false; }
  }
  wall(ms) { return this.page.waitForTimeout(ms); }
  /** Waits until `test(state)` holds. Returns that state, or null after `seconds` of game time. */
  async until(test, seconds = 10) {
    const s0 = await this.state();
    for (let s = s0; ; ) {
      if (test(s)) return s;
      if (s.time - s0.time > seconds || !(await this.sim(0.1))) return null;
      s = await this.state();
    }
  }

  resize(w, h) { return this.page.setViewportSize({ width: w, height: h }); }
  blur() { return this.page.evaluate(() => { window.dispatchEvent(new Event('blur')); }); }
  /** Blocks the page, as a slow computer or a sleeping tab does. */
  stall(ms) { return this.page.evaluate((n) => { const t = performance.now(); while (performance.now() - t < n); }, ms); }
  pressText(text) { return this.page.getByText(text, { exact: true }).first().click({ timeout: 20000 }); }

  async shot(name) {
    const file = join(this.out, `${this.tag}${name}.png`), png = await this.page.screenshot({ timeout: 120000 });
    writeFileSync(file, png); this.shots.push(file);
    const stats = await this.#pixels('stats', [png]);
    for (const c of complaints(stats)) this.pictureFaults.push(`${name}: ${c}`);
    return { file, stats };
  }
  /** Pictures `gap` game seconds apart on one sheet, read left to right. `change` is how much each differs from the one before. */
  async strip(name, count = 8, gap = 0.08, cols = 4) {
    const shots = [];
    for (let i = 0; i < count; i++) { shots.push(await this.page.screenshot({ timeout: 120000 })); if (i < count - 1) await this.sim(gap); }
    const r = await this.#pixels('strip', shots, cols), file = join(this.out, `${this.tag}${name}.jpg`);
    writeFileSync(file, Buffer.from(r.sheet, 'base64')); this.shots.push(file);
    return { file, change: r.change };
  }
  /** Pixel work happens in a separate window, so that the game's tab is never sent to the background. */
  async #pixels(kind, pngs, cols = 4) {
    this.lab ??= await (await this.page.context().browser().newContext()).newPage();
    const out = await this.lab.evaluate(async ([kind, list, cols, statsSrc, changeSrc]) => {
      const stats = (0, eval)(`(${statsSrc})`), change = (0, eval)(`(${changeSrc})`);
      const load = (b) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = `data:image/png;base64,${b}`; });
      const pics = await Promise.all(list.map(load)), w = pics[0].width, h = pics[0].height;
      const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
      c.width = w; c.height = h;
      const data = pics.map((p) => { x.drawImage(p, 0, 0); return x.getImageData(0, 0, w, h).data; });
      if (kind === 'stats') return stats(data[0], w, h);
      const tw = Math.min(480, w), th = Math.round(h * tw / w), rows = Math.ceil(pics.length / cols);
      c.width = tw * cols; c.height = th * rows;
      pics.forEach((p, i) => x.drawImage(p, (i % cols) * tw, Math.floor(i / cols) * th, tw, th));
      return { sheet: c.toDataURL('image/jpeg', 0.88).split(',')[1], change: data.slice(1).map((d, i) => change(data[i], d)) };
    }, [kind, pngs.map((p) => p.toString('base64')), cols, pictureStats.toString(), pictureChange.toString()]);
    return out;
  }
}
