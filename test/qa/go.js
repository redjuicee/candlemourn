/**
 * Opens the public page for the scripts here, silent and with a save of its own. On `version.txt?mute`, once per tab:
 *   GO.load(base)                    keeps the scripts beside this file in the tab (base: their raw address, ending in /test/qa/)
 *   await GO.boot('&job=orchard')    after every load: the game with that query, own.js first, then live.js, nights.js and jobs.js
 *   GO.put({ heavy: 5, area: 1 })    a save on its sixth night with every candle put out once, dressed from the shelves, so many pennyweights on
 */
window.GO = (() => {
  const files = ['own.js', 'live.js', 'nights.js', 'jobs.js', 'go.js'], sleep = (ms) => new Promise((r) => setTimeout(r, ms)), kept = () => JSON.parse(sessionStorage.getItem('qa.src'));
  const it = (b) => ({ b, l: 4, a: [], s: 2, c: 0 });
  return {
    async load(base) { const src = await Promise.all(files.map((f) => fetch(base + f).then((r) => r.text()))); sessionStorage.setItem('qa.src', JSON.stringify(src)); return src.map((s) => s.length); },
    put({ heavy = 0, area = 0, cls = 0, night = 6 } = {}) {
      const s = { v: 10, cls, seed: 1207, night, nightsDone: night - 1, told: 99, pennies: 6000, candles: [1, 1, 1, 1], register: { counts: { 'heavy.1': 1, 'heavy.2': 1, 'heavy.3': 1, 'heavy.4': 1, three: 3, lampDown: 4, 'dog.met': 1, 'dog.learned': 2 }, deeds: [] }, longest: 1, heavy, run: { area, heavy }, worn: cls ? [] : ['daisy_hook', 'toast_habit', 'poacher_lantern', 'bell_ring', 'haymaking_hood', 'market_mitts', 'handed_boots', 'coat_button'].map(it) };
      sessionStorage.setItem('qa.store', JSON.stringify({ 'candlemourn.save.1': JSON.stringify(s) }));
    },
    async boot(query = '') {
      const src = kept(); history.replaceState(null, '', `version.txt?mute&seed=1207${query}`); (0, eval)(src[0]);
      if (!await own.boot()) return 'did not open';
      await sleep(1500); for (const s of src.slice(1)) (0, eval)(s);
      document.querySelector('button.start')?.click(); await sleep(1500);
      for (let i = 0; i < 20 && document.querySelector('.tale.on'); i++) { Q.tap('Escape'); await sleep(200); }
      await Q.step(30); return { silent: own.silent(), ...Q.s() };
    },
    /** Out of the kitchen door into the night. */
    async out() { await Q.play({ goal: { x: Q.s().x + 1.2, z: Q.s().z - 1.2 }, near: 0.4, sec: 3 }); await Q.step(60); return [candlemourn.g.run.heavy, candlemourn.g.run.area, Q.s().place, Q.s().hp, Q.err]; },
    short: (r) => [r.t, r.place, r.hp, 'level', r.level, 'lamps', r.lamps, 'kills', r.kills, 'part', r.boss, r.keeper, r.errs, r.log.slice(-6).join(' | '), N.said.slice(-3)],
  };
})();
