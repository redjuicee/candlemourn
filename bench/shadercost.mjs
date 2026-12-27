/**
 * What a shader's text asks for at the most, per pixel: readings of textures and sums, with loops multiplied by how often they go round and helpers by how often they are called.
 * `loops`: how often those go round whose end is a uniform, by the name of what counts them.
 * Every branch counts as taken, so it is an upper line and not what a pixel really pays. Works on WGSL and GLSL as three.js writes them.
 */
const READ = /\b(textureSample\w*|textureLoad|textureGather\w*|texture|textureLod|textureGrad|texelFetch|textureOffset|textureProj)\s*\(/g;
const SUM = /[^\w)\]]*[-+*/][^/=]|\b(?:mix|smoothstep|clamp|max|min|dot|cross|sqrt|sin|cos|pow|exp|exp2|log2|fract|floor|abs|normalize|length|dpdx|dpdy|dFdx|dFdy|select|step|inverseSqrt|inversesqrt)\s*\(/g;
const plain = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '').replace(/->/g, '');
/** Where the brace that opens at `i` shuts. */
const shuts = (s, i, a = '{', b = '}') => { let d = 0; for (let k = i; k < s.length; k++) { if (s[k] === a) d++; else if (s[k] === b && --d === 0) return k; } return s.length; };
export function shaderCost(text, loops = {}, entry = /\bfn\s+main\s*\(|\bvoid\s+main\s*\(/) {
  const src = plain(text), consts = new Map(); for (const m of src.matchAll(/\bconst\s+(?:\w+\s+)?(\w+)\s*(?::\s*\w+)?\s*=\s*([\d.]+)/g)) consts.set(m[1], +m[2]);
  const bodies = new Map(); let main = '';
  for (const m of src.matchAll(/\bfn\s+(\w+)\s*\(|^[ \t]*(?:\w+)\s+(\w+)\s*\(([^;{}]*)\)\s*\{/gm)) { const name = m[1] ?? m[2], open = src.indexOf('{', src.indexOf('(', m.index)); if (/^(if|for|while|else|switch|return)$/.test(name)) continue; const body = src.slice(open + 1, shuts(src, open)); if (name === 'main') main = body; else bodies.set(name, body); }
  if (!main) { const m = entry.exec(src); if (m) { const o = src.indexOf('{', m.index); main = src.slice(o + 1, shuts(src, o)); } }
  const known = new Map(), say = [], cost = (body) => {
    // Loops first: each is weighed by itself and taken out.
    let reads = 0, sums = 0, rest = '', i = 0; const loop = /\b(?:for|while)\s*\(/g; let m;
    while ((loop.lastIndex = i, m = loop.exec(body))) {
      rest += body.slice(i, m.index); const p = body.indexOf('(', m.index), q = shuts(body, p, '(', ')'), head = body.slice(p + 1, q), o = body.indexOf('{', q), e = shuts(body, o), inner = cost(body.slice(o + 1, e));
      const up = /[<>]=?\s*(?:[iu]32\s*\(\s*|int\s*\(\s*|uint\s*\(\s*)?([\w.]+)/.exec(head.split(';')[1] ?? head), from = /=\s*(?:[iu]32\s*\(\s*|int\s*\(\s*)?([\d.]+)/.exec(head.split(';')[0] ?? ''), end = up ? (/^[\d.]/.test(up[1]) ? parseFloat(up[1]) : consts.get(up[1]) ?? loops[/^\s*(?:var\s+|int\s+|uint\s+)?(\w+)/.exec(head)?.[1]]) : undefined;
      let n = end === undefined ? 8 : Math.max(1, Math.abs(end - (from ? +from[1] : 0))); if (end === undefined) say.push(up ? up[1] : 'a loop');
      reads += inner.reads * n; sums += inner.sums * n; i = e + 1;
    }
    rest += body.slice(i); reads += (rest.match(READ) ?? []).length; sums += (rest.match(SUM) ?? []).length;
    for (const [name] of bodies) { const calls = (rest.match(new RegExp(`\\b${name}\\s*\\(`, 'g')) ?? []).length; if (!calls) continue; if (!known.has(name)) { known.set(name, { reads: 0, sums: 0 }); known.set(name, cost(bodies.get(name))); } const c = known.get(name); reads += c.reads * calls; sums += c.sums * calls; }
    return { reads, sums };
  };
  return { ...cost(main), /** Loops that end at a number the text does not know; counted as eight. */ open: [...new Set(say)] };
}
