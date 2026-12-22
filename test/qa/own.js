/**
 * Plays the public page with a save of its own, so that whoever uses this browser keeps theirs. Open `version.txt?seed=1207`
 * of the page (it does not run the game), then:
 *   own.boot()        writes the game's page into this tab, where `localStorage` is a stand-in kept for this tab only
 *   own.save()        that stand-in's night, as an object; own.put(save) to change it; own.clear()
 * The game's own reloads come back to `version.txt`: load this file and call own.boot() again, and the night goes on.
 */
window.own = (() => {
  const KEY = 'qa.store', SAVE = 'candlemourn.save.1', ses = window.sessionStorage;
  const all = () => JSON.parse(ses.getItem(KEY) ?? '{}'), set = (o) => ses.setItem(KEY, JSON.stringify(o));
  const store = {
    writes: 0, getItem: (k) => all()[k] ?? null, setItem: (k, v) => { store.writes++; set({ ...all(), [k]: String(v) }); },
    removeItem: (k) => { const o = all(); delete o[k]; set(o); }, clear: () => set({}), key: (i) => Object.keys(all())[i] ?? null, get length() { return Object.keys(all()).length; },
  };
  Object.defineProperty(window, 'localStorage', { value: store, configurable: true });
  return {
    store, save: () => JSON.parse(store.getItem(SAVE)), put: (s) => store.setItem(SAVE, typeof s === 'string' ? s : JSON.stringify(s)), clear: () => store.clear(),
    async boot() {
      const text = await (await fetch('./index.html', { cache: 'no-store' })).text();
      if (window.localStorage !== store) throw new Error('not the stand-in');
      document.open(); document.write(text); document.close();
      for (let i = 0; i < 600 && !window.candlemourn; i++) await new Promise((r) => setTimeout(r, 50));
      return !!window.candlemourn;
    },
  };
})();
