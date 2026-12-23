import fs from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { filesFor } from './src/engine/files.ts';
import { JOB_AREA, JOB_KEYS } from './src/game/data/jobs.ts';
import { AREA_KEYS } from './src/game/ids.ts';
import { SAVE_KEY } from './src/game/save.ts';

/**
 * Tells the browser on the first line of the page what the game will ask for later, so that all of it
 * travels at once instead of each part waiting for the code that asks for it. What every place needs stands in the page. Which place
 * it is tonight only the save knows, so one line of script looks there (or in ?area=) and asks for that place's own files. When last
 * night was finished and nothing begun yet it asks for none of them: where it goes on from there is for the game to say.
 */
function early(): Plugin {
  return {
    name: 'candlemourn-early', apply: 'build',
    transformIndexHtml: { order: 'post', handler(html, { bundle }) {
      const code = Object.values(bundle ?? {}).filter((c) => c.type === 'chunk' && !c.isEntry && /^(main|three)$/.test(c.name)).map((c) => `./${c.fileName}`);
      const there = (f: string) => fs.existsSync(`public/assets/${f}`), all = AREA_KEYS.map((_, a) => filesFor(a).filter(there)), everywhere = all[0]!.filter((f) => all.every((l) => l.includes(f)));
      const own = all.map((l) => l.filter((f) => !everywhere.includes(f))), art = [...everywhere, ...['icons/atlas.json', 'icons/atlas.webp'].filter(there)];
      const look = `(()=>{let a=0;try{const q=new URLSearchParams(location.search),j=${JSON.stringify(JOB_AREA)},w=${JSON.stringify(JOB_KEYS)}.indexOf(q.get('job')),k=w>0?j[w]:${JSON.stringify(AREA_KEYS)}.indexOf(q.get('area')),s=JSON.parse(localStorage.getItem(${JSON.stringify(SAVE_KEY)}));a=k>=0?k:!s?0:s.job?j[s.job.id]??0:s.run?.over||s.nightsDone>=s.night&&!s.repeat?-1:s.run?.area??0}catch{}for(const f of ${JSON.stringify(own)}[a]||[]){const l=document.createElement('link');l.rel='preload';l.as='fetch';l.crossOrigin='';l.fetchPriority='low';l.href='./assets/'+f;document.head.append(l)}})()`;
      // Straight after the character set, which has to stand in the first kilobyte, and before the style sheet, which would hold it up.
      return { html: html.replace('<meta charset="utf-8">', (m) => `${m}\n<script>${look}</script>`), tags: [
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
