import fs from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/**
 * Tells the browser on the first line of the page what the game will ask for later, so that all of it
 * travels at once instead of each part waiting for the code that asks for it.
 */
/** Whoever is met in one of the other places only. The abbey is what a first visit needs, so nobody else is sent for before it is known where tonight is. */
const ELSEWHERE = /^(drowned|eelwife|lockman|hester)\./;
function early(): Plugin {
  return {
    name: 'candlemourn-early', apply: 'build',
    transformIndexHtml: { order: 'post', handler(html, { bundle }) {
      const code = Object.values(bundle ?? {}).filter((c) => c.type === 'chunk' && !c.isEntry && /^(main|three)$/.test(c.name)).map((c) => `./${c.fileName}`);
      const art = ['kit.glb', ...fs.readdirSync('public/assets/char').filter((f) => f.endsWith('.glb') && !ELSEWHERE.test(f)).map((f) => `char/${f}`), 'tex/albedo.ktx2', 'tex/normal.ktx2', 'tex/orm.ktx2', 'icons/atlas.json', 'icons/atlas.webp'].filter((f) => fs.existsSync(`public/assets/${f}`));
      return { html, tags: [
        ...code.map((href) => ({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href }, injectTo: 'head' as const })),
        ...art.map((f) => ({ tag: 'link', attrs: { rel: 'preload', as: 'fetch', fetchpriority: 'low', crossorigin: true, href: `./assets/${f}` }, injectTo: 'head' as const })),
        // What unpacks the textures, and the sheet of pictures: found late by themselves, one after another.
        ...['basis_transcoder.js', 'basis_transcoder.wasm'].filter((f) => fs.existsSync(`public/basis/${f}`)).map((f) => ({ tag: 'link', attrs: { rel: 'preload', as: 'fetch', fetchpriority: 'low', crossorigin: true, href: `./basis/${f}` }, injectTo: 'head' as const })),
      ] };
    } },
  };
}

export default defineConfig({
  base: './',
  worker: { format: 'es' },
  plugins: [early()],
  build: {
    target: 'es2023', chunkSizeWarningLimit: 1200,
    // three.js changes far less often than the game, so returning players keep it.
    rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three[\\/]/ }] } } },
  },
});
