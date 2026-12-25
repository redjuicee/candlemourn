import fs from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import zlib from 'node:zlib';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { APART, filesFor, filesForAll, filesWith } from './src/engine/files.ts';
import { EVERYWHERE, fromAll, JOB_AREA, JOB_KEYS, JobId } from './src/game/data/jobs.ts';
import { AREA_KEYS, CLASS_KEYS } from './src/game/ids.ts';
import { SAVE_KEY } from './src/game/save.ts';
import { squeeze, unsqueeze } from './src/engine/squeeze.ts';
import { alike, roundingOf } from './tools/squeezed.mjs';
import { inTwo } from './tools/splitktx.mjs';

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
      // The long road lies in any place whose light is out (`jobArea`), and the dead of all places may come to it, as they do to the Wake.
      const own = all.map((l) => l.filter((f) => !everywhere.includes(f))), crowd = AREA_KEYS.map((_, a) => filesForAll(a).filter((f) => there(f) && !everywhere.includes(f))), road = AREA_KEYS.map((_, a) => (fromAll(JobId.Home, a) ? crowd : own)[a]!), art = [...everywhere, ...['icons/atlas.json', 'icons/marks.json', 'icons/marks.avif'].filter(there)];
      // From the second night on it begins in the Late House, whose four a first night leaves for later.
      const house = filesFor(0, false, true).filter((f) => there(f) && !everywhere.includes(f) && !own[0]!.includes(f));
      const where = `(q,s,w)=>{const A=${JSON.stringify(AREA_KEYS)}.indexOf(q.get('area'));if(w>0&&A>=0)return A;const n=(w>0?0:s?.job?.seed)||+q.get('seed')||0,c=q.has('still')||q.has('bench')?[]:s?.candles||[],e=${JSON.stringify(EVERYWHERE)},u=e.filter((x)=>c[x]>0),t=u.length?u:e;return n?t[(Math.imul(n>>>0,2654435761)>>>8)%t.length]:-1}`;
      const look = `(()=>{let a=0,c=0,h=[],H=${where},o=${JSON.stringify(own)};try{const q=new URLSearchParams(location.search),j=${JSON.stringify(JOB_AREA)},w=${JSON.stringify(JOB_KEYS)}.indexOf(q.get('job')),k=w>0?j[w]:${JSON.stringify(AREA_KEYS)}.indexOf(q.get('area')),s=JSON.parse(localStorage.getItem(${JSON.stringify(SAVE_KEY)})),n=q.get('class')||'';c=n?Math.max(0,${JSON.stringify(CLASS_KEYS)}.indexOf(n))||+n||0:s?.cls||0;const J=w>0?w:q.get('area')?0:s?.job?.id||0;if(J===${JobId.Wake})o=${JSON.stringify(crowd)};if(J===${JobId.Home})o=${JSON.stringify(road)};if(s&&(s.night>1||s.run?.leaf))h=${JSON.stringify(house)};a=J===${JobId.Home}?H(q,s,w):k>=0?k:!s?0:s.job?j[s.job.id]??0:s.run?.over||s.nightsDone>=s.night&&!s.repeat?-1:s.run?.area??0}catch{}for(const f of [...o[a]||[],...h,...${JSON.stringify(CLASS_KEYS.map((_, c) => filesWith(c).filter(there)))}[c]||[]]){const l=document.createElement('link');l.rel='preload';l.as='fetch';l.crossOrigin='';l.fetchPriority='low';l.href='./assets/'+f;document.head.append(l)}})()`;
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

/** Takes the pictures of engine/files.ts, APART, into two files each: what the door opens on, and the finest level, which comes behind it. In public/assets they stay whole, and while developing nothing is apart. */
function apart(): Plugin {
  let out = 'dist';
  return {
    name: 'candlemourn-apart', apply: 'build', configResolved(c) { out = c.build.outDir; },
    closeBundle() {
      for (const [end, names] of Object.entries(APART)) for (const n of names) {
        const f = `${out}/assets/${n}.ktx2`, less = `${out}/assets/${n}_${end}.ktx2`; if (!fs.existsSync(f) || fs.existsSync(less)) continue;
        const [rest, fine] = inTwo(fs.readFileSync(f)) as [Buffer, Buffer]; fs.writeFileSync(f, rest); fs.writeFileSync(less, fine);
      }
    },
  };
}

/**
 * Packs the models once more, by what can be guessed of a corner from the triangles it belongs to (src/engine/squeeze.ts), and then as the page that serves them packs text. The kits' texture
 * coordinates are whole fractions of 1/4096 (half a millimetre) first, or their last digits are noise that nothing packs. Nothing else is rounded.
 * src/engine/arrive.ts takes them apart. Whatever would not come out as it went in is left as tools/pack.mjs made it.
 */
function tighter(): Plugin {
  let out = 'dist';
  return {
    name: 'candlemourn-tighter', apply: 'build', configResolved(c) { out = c.build.outDir; },
    async closeBundle() {
      const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
      await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
      for (const f of fs.readdirSync(`${out}/assets`, { recursive: true, encoding: 'utf8' })) if (f.endsWith('.glb')) {
        const b = fs.readFileSync(`${out}/assets/${f}`); if (b[0] === 0x1f) continue;
        const doc = await io.readBinary(b); for (const e of doc.getRoot().listExtensionsUsed()) if (e.extensionName === 'EXT_meshopt_compression') e.dispose();
        const plain = await io.writeBinary(doc), { rounding } = roundingOf(plain), small = squeeze(plain, rounding), again = unsqueeze(small.slice().buffer);
        if (!alike(plain, new Uint8Array(again), rounding)) { console.warn(`${f} does not come out as it went in, and stays as it was`); fs.writeFileSync(`${out}/assets/${f}`, zlib.gzipSync(b, { level: 9 })); continue; }
        fs.writeFileSync(`${out}/assets/${f}`, zlib.gzipSync(small, { level: 9 }));
      }
    },
  };
}

export default defineConfig({
  base: './',
  worker: { format: 'es' },
  plugins: [early(), apart(), tighter()],
  build: {
    target: 'es2023', chunkSizeWarningLimit: 1200,
    // three.js changes far less often than the game, so returning players keep it.
    rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three[\\/]/ }] } } },
  },
});
