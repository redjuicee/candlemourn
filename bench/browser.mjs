// Starts Chromium and a static server for the built game. No graphics card is assumed.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { chromium } from 'playwright-core';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
export function serve(root) {
  root = path.resolve(root);
  return new Promise((ok) => { const s = http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(root, p);
    if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    const head = { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' };
    // As the public page does: text and wasm travel compressed, art as it is.
    if (/\.(html|js|css|json|svg|wasm)$/.test(f) && /gzip/.test(q.headers['accept-encoding'] ?? '')) { r.writeHead(200, { ...head, 'content-encoding': 'gzip' }); r.end(zlib.gzipSync(fs.readFileSync(f))); return; }
    r.writeHead(200, { ...head, 'content-length': fs.statSync(f).size }); fs.createReadStream(f).pipe(r);
  }); s.listen(0, '127.0.0.1', () => ok({ close: () => s.close(), url: `http://127.0.0.1:${s.address().port}/` })); });
}
/** CHROME=/path/to/chrome uses an installed browser (with its real graphics card, headed). Otherwise a bundled headless one on software rendering. */
export async function launch(webgl, extra = [], bigHeap = !process.env.CHROME) {
  // A young heap of 128 MB is never collected during a count, so growth is what was allocated. It would also hide
  // the pauses that collecting costs a player, so with a real Chrome only the counting itself asks for it.
  const common = ['--enable-precise-memory-info', '--autoplay-policy=no-user-gesture-required', `--js-flags=--expose-gc${bigHeap ? ' --min-semi-space-size=128 --max-semi-space-size=128' : ''}`, '--ignore-gpu-blocklist', '--enable-unsafe-webgpu', ...extra];
  if (process.env.CHROME) return chromium.launch({ executablePath: process.env.CHROME, headless: false, args: [...common, '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--start-fullscreen'] });
  const { default: spx } = await import('@sparticuz/chromium');
  const base = spx.args.filter((a) => !/disable-gpu|single-process|in-process-gpu|use-gl|use-angle|disable-web|webgl|vulkan/i.test(a));
  const gpu = webgl ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--enable-features=Vulkan,WebGPU', '--use-vulkan=native', '--use-angle=vulkan'];
  return chromium.launch({ executablePath: await spx.executablePath(), headless: true, args: [...base, ...common, ...gpu, '--no-sandbox'] });
}
export async function open(browser, url, w, h) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const log = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') { const t = m.text(); if (!/404|Failed to load resource|powerPreference/.test(t)) log.push(`${m.type()}: ${t.slice(0, 1500)}`); } });
  page.on('pageerror', (e) => log.push(`exception: ${e.stack ?? e}`));
  await page.goto(url, { timeout: 120000 });
  try { await page.waitForFunction(() => window.__cm?.ready || window.__cmError, null, { timeout: 240000, polling: 200 }); } catch (e) { console.error([...new Set(log)].slice(0, 20).join('\n')); throw e; }
  const err = await page.evaluate(() => window.__cmError);
  if (err) { console.error([...new Set(log)].slice(0, 20).join('\n')); throw new Error(err); }
  return { page, log };
}
/** Goes into the page before anything else: writes every pipeline, shader, texture, target and buffer that is made into `window.__made`, with `window.__scene`. */
export const SPY = () => {
  const made = (window.__made = []), log = (kind, what) => { made.push({ kind, what, at: window.__scene ?? 'loading' }); };
  const wrap = (proto, name, kind, say) => { if (!proto?.[name]) return; const f = proto[name]; proto[name] = function (...x) { log(kind, say(x, this)); return f.apply(this, x); }; };
  if (window.GPUDevice) {
    const P = GPUDevice.prototype, size = (s) => (Array.isArray(s) ? s.join('x') : `${s.width}x${s.height ?? 1}x${s.depthOrArrayLayers ?? 1}`);
    for (const n of ['createRenderPipeline', 'createRenderPipelineAsync', 'createComputePipeline', 'createComputePipelineAsync']) wrap(P, n, 'pipeline', ([d]) => d.label || 'unnamed');
    wrap(P, 'createShaderModule', 'shader', ([d]) => d.label || 'unnamed');
    wrap(P, 'createTexture', 'texture', ([d]) => `${d.label || 'unnamed'} ${size(d.size)} ${d.format}`);
    wrap(P, 'createBuffer', 'buffer', ([d]) => `${d.label || 'unnamed'} ${d.size}`);
  }
  if (window.WebGL2RenderingContext) {
    const P = WebGL2RenderingContext.prototype;
    wrap(P, 'linkProgram', 'pipeline', ([p]) => p?.name ?? 'program');
    wrap(P, 'texStorage2D', 'texture', (x) => x.slice(3).join('x')); wrap(P, 'texStorage3D', 'texture', (x) => x.slice(3).join('x'));
    wrap(P, 'createFramebuffer', 'target', () => 'framebuffer'); wrap(P, 'createRenderbuffer', 'target', () => 'renderbuffer'); wrap(P, 'createVertexArray', 'vertex array', () => 'vao');
    wrap(P, 'bufferData', 'buffer', ([, d]) => String(typeof d === 'number' ? d : d?.byteLength));
  }
};
