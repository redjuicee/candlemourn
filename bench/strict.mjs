// Finds shader maths that real graphics cards may answer with NaN: normalize(0), pow of a negative,
// division by zero and so on. Runs the WebGL 2 build with those functions replaced by versions that
// return NaN, then counts bad pixels in every float target. Everything must be 0.
//   node bench/strict.mjs [--tier high] [--t 2] [--q "seed=3"]
import { launch, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; };
const STRICT = () => {
  const T = ['float', 'vec2', 'vec3', 'vec4'];
  let f = 'float _nan(){return uintBitsToFloat(0x7fc00000u);}\n';
  const any = (t, c) => (t === 'float' ? c('x', '') : [...'xyzw'].slice(0, +t.slice(-1)).map((k) => c(`x.${k}`, `.${k}`)).join('||'));
  for (const t of T) {
    if (t !== 'float') f += `${t} _normalize(${t} x){return dot(x,x)==0.0?${t}(_nan()):normalize(x);}\n`;
    f += `${t} _pow(${t} x,${t} y){return (${any(t, (v, k) => `${v}<0.0||(${v}==0.0&&y${k}<=0.0)`)})?${t}(_nan()):pow(x,y);}\n`;
    f += `${t} _sqrt(${t} x){return (${any(t, (v) => `${v}<0.0`)})?${t}(_nan()):sqrt(x);}\n${t} _inversesqrt(${t} x){return (${any(t, (v) => `${v}<=0.0`)})?${t}(_nan()):inversesqrt(x);}\n`;
    f += `${t} _log(${t} x){return (${any(t, (v) => `${v}<=0.0`)})?${t}(_nan()):log(x);}\n${t} _log2(${t} x){return (${any(t, (v) => `${v}<=0.0`)})?${t}(_nan()):log2(x);}\n`;
    f += `${t} _asin(${t} x){return (${any(t, (v) => `abs(${v})>1.0`)})?${t}(_nan()):asin(x);}\n${t} _acos(${t} x){return (${any(t, (v) => `abs(${v})>1.0`)})?${t}(_nan()):acos(x);}\n`;
    f += `${t} _smoothstep(${t} a,${t} b,${t} x){return (${any(t, (v, k) => `a${k}==b${k}`)})?${t}(_nan()):smoothstep(a,b,x);}\n`;
    if (t !== 'float') f += `${t} _smoothstep(float a,float b,${t} x){return a==b?${t}(_nan()):smoothstep(a,b,x);}\n`;
  }
  f += 'float _atan(float x){return atan(x);}\nfloat _atan(float y,float x){return (x==0.0&&y==0.0)?_nan():atan(y,x);}\n';
  for (const n of ['normalize', 'pow', 'sqrt', 'log', 'log2', 'inversesqrt', 'asin', 'acos', 'atan', 'smoothstep']) f += `#define ${n} _${n}\n`;
  const P = WebGL2RenderingContext.prototype, o = P.shaderSource;
  window.__patched = 0;
  P.shaderSource = function (s, src) {
    if (/#version 300/.test(src)) { const L = src.split('\n'); let at = 0; L.forEach((l, i) => { if (/^\s*(#version|#extension|precision)/.test(l)) at = i + 1; }); L.splice(at, 0, f); src = L.join('\n'); window.__patched++; }
    return o.call(this, s, src);
  };
};
const site = await serve(opt('dist', 'dist')), browser = await launch(true), page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('console', (m) => { if (m.type() === 'error') console.log('error:', m.text().slice(0, 600)); });
await page.addInitScript(STRICT);
await page.goto(`${site.url}?still&webgl&tier=${opt('tier', 'high')}&${opt('q', '')}`);
await page.waitForFunction(() => window.__cm?.ready || window.__cmError, null, { timeout: 240000 });
await page.evaluate((t) => window.__cm.advance(t), +opt('t', 2));
const r = await page.evaluate(async () => {
  const { pipeline: p, view } = window.__cm, out = { shaders: window.__patched };
  for (const name of ['sceneBuf', 'fxBuf', 'ao', 'aoBlur', 'fog', 'fogBlur', 'air', 'hdr', 'ways']) {
    const rt = p[name]?.rt; if (!rt || (/^ao/.test(name) && !p.list.some((q) => q.quad.name === 'ao'))) continue; // the low tier has none
    const d = await view.renderer.readRenderTargetPixelsAsync(rt, 0, 0, rt.width, rt.height); let bad = 0;
    for (let i = 0; i < d.length; i++) if (d.constructor.name === 'Uint16Array' ? (d[i] & 0x7c00) === 0x7c00 : !Number.isFinite(d[i])) bad++;
    out[name] = bad;
  }
  return out;
});
console.log(JSON.stringify(r));
await browser.close(); site.close();
const bad = Object.entries(r).some(([k, v]) => k !== 'shaders' && v > 0);
console.log(bad ? 'FAIL: undefined shader maths' : r.shaders ? 'PASS: no undefined shader maths' : 'FAIL: nothing was patched');
process.exit(bad || !r.shaders ? 1 : 0);
