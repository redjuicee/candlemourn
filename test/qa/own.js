/**
 * Plays the public page with a save of its own, so that whoever uses this browser keeps theirs. Open `version.txt?seed=1207`
 * of the page (it does not run the game), then:
 *   own.boot()        writes the game's page into this tab, where `localStorage` is a stand-in kept for this tab only
 *   own.save()        that stand-in's night, as an object; own.put(save) to change it; own.clear()
 * The page has no sound at all: every way to make one is taken away before the game's code is fetched, and boot() refuses to
 * go on if one is left. Never load the game in somebody's browser by its plain address for a test: that one plays aloud.
 * The game's own reloads come back to `version.txt`: load this file and call own.boot() again, and the night goes on.
 */
window.own = (() => {
  const KEY = 'qa.store', SAVE = 'candlemourn.save.1', ses = window.sessionStorage;
  const all = () => JSON.parse(ses.getItem(KEY) ?? '{}'), set = (o) => ses.setItem(KEY, JSON.stringify(o));
  const store = {
    writes: 0, getItem: (k) => all()[k] ?? null, setItem: (k, v) => { store.writes++; set({ ...all(), [k]: String(v) }); },
    removeItem: (k) => { const o = all(); delete o[k]; set(o); }, clear: () => set({}), key: (i) => Object.keys(all())[i] ?? null, get length() { return Object.keys(all()).length; },
  };
  const mute = () => { throw new Error('silent'); };
  for (const k of ['AudioContext', 'webkitAudioContext', 'Audio']) Object.defineProperty(window, k, { get: mute, configurable: false });
  HTMLMediaElement.prototype.play = async () => {}; if (window.speechSynthesis) speechSynthesis.speak = () => {};
  const silent = () => ['AudioContext', 'webkitAudioContext', 'Audio'].every((k) => { try { return window[k] === null; } catch { return true; } });
  // Another tab of the same browser is somebody's own game: what it writes is no news here, and nothing here is news there.
  const listen = window.addEventListener.bind(window);
  window.addEventListener = (type, f, ...more) => listen(type, type === 'storage' ? (e) => { if (!e.isTrusted) f(e); } : f, ...more);
  Object.defineProperty(window, 'localStorage', { value: store, configurable: true });
  return {
    store, silent, save: () => JSON.parse(store.getItem(SAVE)), put: (s) => store.setItem(SAVE, typeof s === 'string' ? s : JSON.stringify(s)), clear: () => store.clear(),
    async boot() {
      if (!silent()) throw new Error('it could make a sound');
      const text = await (await fetch('./index.html', { cache: 'no-store' })).text();
      if (window.localStorage !== store) throw new Error('not the stand-in');
      document.open(); document.write(text); document.close();
      for (let i = 0; i < 600 && !window.candlemourn; i++) await new Promise((r) => setTimeout(r, 50));
      return !!window.candlemourn;
    },
  };
})();
