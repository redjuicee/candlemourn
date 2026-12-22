// Finds shader maths that is undefined for some input. Test browsers return something harmless for
// these; real graphics cards return NaN, which then spreads through bloom until the screen is black.
import { bare, code, excused, walk } from './source.mjs';

/** Always positive, or never zero, wherever they come from. */
const POSITIVE_CALLS = new Set(['exp', 'exp2', 'cosh']);
const NONNEG_CALLS = new Set(['abs', 'length', 'saturate', 'fract', 'sqrt', 'exp', 'exp2', 'smoothstep', 'step', 'distance', 'lengthSq', 'luminance', 'viewportCoordinate']);
/** Unit vectors by construction. */
const UNIT = new Set(['normalWorld', 'normalView', 'normalLocal', 'normalGeometry', 'normalWorldGeometry', 'normalViewGeometry', 'positionViewDirection', 'positionWorldDirection', 'cameraPosition', 'transformedNormalView']);
const PASS = new Set(['toVar', 'toConst', 'toVarying', 'toFloat', 'toInt', 'toUint', 'label', 'setName']);
const WRAP = new Set(['float', 'int', 'uint', 'vec2', 'vec3', 'vec4', 'varying', 'vertexStage']);

/** Works out what is known about a shader expression: its lowest value, and whether it can be zero. */
function facts(n, env, depth = 0) {
  const none = { min: -Infinity, max: Infinity };
  n = bare(n);
  if (!n || depth > 12) return none;
  const go = (m) => facts(m, env, depth + 1);
  if (n.type === 'Literal' && typeof n.value === 'number') return { min: n.value, max: n.value };
  if (n.type === 'UnaryExpression' && n.operator === '-') { const a = go(n.argument); return { min: -a.max, max: -a.min }; }
  if (n.type === 'BinaryExpression') {
    const a = go(n.left), b = go(n.right);
    if (n.operator === '+') return { min: a.min + b.min, max: a.max + b.max };
    if (n.operator === '-') return { min: a.min - b.max, max: a.max - b.min };
    if (n.operator === '*' && a.min >= 0 && b.min >= 0) return { min: a.min * b.min, max: times(a.max, b.max) };
    if (n.operator === '/' && a.min >= 0 && b.min > 0) return { min: a.min / b.max || 0, max: a.max / b.min };
    return none;
  }
  if (n.type === 'Identifier') {
    if (n.name === 'EPSILON') return { min: 1e-6, max: 1e-6 };
    if (n.name === 'PI' || n.name === 'TAU') return { min: 3, max: 7 };
    const d = env.get(n.name);
    return d ? go(d) : none;
  }
  if (n.type === 'MemberExpression') {
    const p = n.property.name, o = bare(n.object);
    if (o.type === 'Identifier' && o.name === 'Math' && p === 'PI') return { min: 3, max: 4 };
    if (/^[xyzwrgba]{1,4}$/.test(p)) return go(n.object);
    if (p === 'px') return { min: 1, max: Infinity }; // The size of a render target in pixels; engine/pipeline.ts keeps it at 1 or more.
    return none;
  }
  if (n.type !== 'CallExpression') return none;
  const c = bare(n.callee);
  let name, args;
  if (c.type === 'Identifier') { name = c.name; args = n.arguments; } else if (c.type === 'MemberExpression') { name = c.property.name; args = [c.object, ...n.arguments]; } else return none;
  if (PASS.has(name)) return go(args[0]);
  if (WRAP.has(name)) return args.length ? args.map(go).reduce((a, b) => ({ min: Math.min(a.min, b.min), max: Math.max(a.max, b.max) })) : { min: 0, max: 0 };
  if (name === 'max' && args.length > 1) { const f = args.map(go); return { min: Math.max(...f.map((x) => x.min)), max: Math.max(...f.map((x) => x.max)) }; }
  if (name === 'min' && args.length > 1) { const f = args.map(go); return { min: Math.min(...f.map((x) => x.min)), max: Math.min(...f.map((x) => x.max)) }; }
  if (name === 'clamp') { const lo = args[1] ? go(args[1]) : { min: 0 }, hi = args[2] ? go(args[2]) : { max: 1 }; return { min: lo.min, max: hi.max }; }
  if (name === 'add') { const f = args.map(go); return { min: f.reduce((s, x) => s + x.min, 0), max: f.reduce((s, x) => s + x.max, 0) }; }
  if (name === 'sub' && args.length === 2) { const a = go(args[0]), b = go(args[1]); return { min: a.min - b.max, max: a.max - b.min }; }
  if (name === 'mul') {
    if (args.length === 2 && code(env.src, bare(args[0])) === code(env.src, bare(args[1]))) return { min: 0, max: Infinity };
    const f = args.map(go);
    return f.every((x) => x.min >= 0) ? { min: f.reduce((s, x) => s * x.min, 1), max: f.reduce((s, x) => times(s, x.max), 1) } : none;
  }
  if (name === 'div' && args.length === 2) { const a = go(args[0]), b = go(args[1]); return a.min >= 0 && b.min > 0 ? { min: b.max === Infinity ? 0 : a.min / b.max, max: a.max / b.min } : none; }
  if (name === 'dot' && args.length === 2 && code(env.src, bare(args[0])) === code(env.src, bare(args[1]))) return { min: 0, max: Infinity };
  if (name === 'oneMinus') { const a = go(args[0]); return { min: 1 - a.max, max: 1 - a.min }; }
  if (name === 'negate') { const a = go(args[0]); return { min: -a.max, max: -a.min }; }
  if ((name === 'mix' || name === 'select') && args.length === 3) { const a = go(args[name === 'mix' ? 0 : 1]), b = go(args[name === 'mix' ? 1 : 2]); return { min: Math.min(a.min, b.min), max: Math.max(a.max, b.max) }; }
  if (name === 'pow' || name === 'pow2' || name === 'pow3' || name === 'pow4') { const a = go(args[0]); return a.min >= 0 ? { min: a.min > 0 && name === 'pow2' ? a.min ** 2 : 0, max: Infinity } : name === 'pow2' || name === 'pow4' ? { min: 0, max: Infinity } : none; }
  if (name === 'sin' || name === 'cos') return { min: -1, max: 1 };
  if (name === 'saturate' || name === 'smoothstep' || name === 'step' || name === 'fract') return { min: 0, max: 1 };
  if (name === 'sqrt') { const a = go(args[0]); return { min: a.min > 0 ? Math.sqrt(a.min) : 0, max: Infinity }; }
  if (POSITIVE_CALLS.has(name)) return { min: 1e-30, max: Infinity };
  if (NONNEG_CALLS.has(name)) return { min: 0, max: Infinity };
  if (name === 'uniform' && args.length) { const a = go(args[0]); return a.min === a.max ? { min: a.min > 0 ? 1e-9 : -Infinity, max: Infinity, soft: true } : none; }
  return none;
}
const times = (a, b) => (a === 0 || b === 0 ? 0 : a * b);

/** Whether a vector can have no length: false for unit vectors and vectors with a fixed non-zero part. */
function canBeZero(n, env, depth = 0) {
  n = bare(n);
  if (!n || depth > 12) return true;
  if (n.type === 'Identifier') { if (UNIT.has(n.name)) return false; const d = env.get(n.name); return d ? canBeZero(d, env, depth + 1) : true; }
  if (n.type === 'MemberExpression') { return n.property.name && /^[xyzrgb]{3}$/.test(n.property.name) ? canBeZero(n.object, env, depth + 1) : true; }
  if (n.type !== 'CallExpression') return true;
  const c = bare(n.callee), method = c.type === 'MemberExpression', name = method ? c.property.name : c.name, args = method ? [c.object, ...n.arguments] : n.arguments;
  if (PASS.has(name) || name === 'normalize' || name === 'negate') return canBeZero(args[0], env, depth + 1) && name !== 'normalize';
  if (/^vec[234]$/.test(name)) return !args.some((a) => { const f = facts(a, env); return f.min > 0 || f.max < 0; });
  if (name === 'transformDirection' || name === 'reflect') return canBeZero(args[name === 'reflect' ? 0 : 0], env, depth + 1);
  return true;
}

/** Lexical lookup of `const x = <expr>` from the place a name is used. `let` and reassigned names are unknown. */
function envAt(src, node) {
  const get = (name) => {
    for (let p = node; p; p = p.parent) {
      const body = p.type === 'BlockStatement' || p.type === 'Program' ? p.body : null;
      if (p.params?.some((a) => (a.name ?? a.left?.name) === name)) return null;
      if (!body) continue;
      for (const st of body) {
        const d = st.type === 'ExportNamedDeclaration' ? st.declaration : st;
        if (d?.type === 'VariableDeclaration' && d.kind === 'const') for (const v of d.declarations) if (v.id.type === 'Identifier' && v.id.name === name) return assigned(src, name) ? null : v.init;
      }
    }
    return null;
  };
  return { src, get };
}
/** A `.toVar()` that is later written with assign() no longer equals its first value. */
function assigned(src, name) {
  src.assignedNames ??= new Set([...src.text.matchAll(/\b([A-Za-z_$][\w$]*)(?:\.[xyzwrgba]{1,4})?\.(?:\w*[aA]ssign)\(/g)].map((m) => m[1]));
  return src.assignedNames.has(name);
}

export function scanShader(src) {
  const out = [];
  const tsl = new Set();
  let shader = false;
  walk(src.ast, (n) => { // The engine hands TSL on through its own tsl.ts, with looser types, so that counts as well.
    if (n.type === 'ImportDeclaration' && (n.source.value === 'three/tsl' || /(^|\/)tsl(\.ts)?$/.test(n.source.value))) { shader = true; for (const s of n.specifiers) tsl.add(s.local.name); } });
  const raw = /\b(wgslFn|glslFn)\b/.test(src.text);
  if (!shader && !raw) return out;
  const add = (n, what) => { const line = src.lineOf(n.start); if (!excused(src, line, 'shader-ok')) out.push({ file: src.file, line, what, code: code(src, n).slice(0, 160) }); };
  walk(src.ast, (n) => {
    if (n.type !== 'CallExpression') return true;
    const c = bare(n.callee);
    let name, args;
    if (c.type === 'Identifier') {
      if (c.name === 'wgslFn' || c.name === 'glslFn') { add(n, 'hand-written shader text, which this check cannot read'); return true; }
      if (!tsl.has(c.name)) return true;
      name = c.name; args = n.arguments;
    } else if (c.type === 'MemberExpression' && !c.computed) {
      const o = bare(c.object);
      if ((o.type === 'Identifier' && o.name === 'Math') || o.type === 'NewExpression') return true; // Plain JavaScript.
      name = c.property.name; args = [c.object, ...n.arguments];
    } else return true;
    const env = envAt(src, n), f = (a) => facts(a, env);
    switch (name) {
      case 'normalize': if (args.length === 1 && canBeZero(args[0], env)) add(n, 'normalize of a vector that may be zero'); break;
      case 'pow': if (args.length === 2 && f(args[0]).min < 0) add(n, 'pow of a base that may be negative'); break;
      case 'sqrt': if (args.length === 1 && f(args[0]).min < 0) add(n, 'sqrt of a value that may be negative'); break;
      case 'log': case 'log2': case 'inverseSqrt': if (args.length === 1 && !(f(args[0]).min > 0)) add(n, `${name} of a value that may be zero or less`); break;
      case 'acos': case 'asin': { const x = args.length === 1 ? f(args[0]) : null; if (x && (x.min < -1 || x.max > 1)) add(n, `${name} of a value that may leave -1..1`); break; }
      case 'reciprocal': if (args.length === 1 && !nonzero(f(args[0]))) add(n, 'one over a value that may be zero'); break;
      case 'div': case 'mod': case 'divAssign': for (const a of args.slice(1)) if (!nonzero(f(a))) { add(n, `${name === 'mod' ? 'mod' : 'division'} by a value that may be zero`); break; } break;
      case 'smoothstep': {
        // args are (low, high, x) as a function, and x.smoothstep(low, high) as a method.
        const [lo, hi] = c.type === 'MemberExpression' ? [args[1], args[2]] : [args[0], args[1]];
        if (lo && hi) { const a = f(lo), b = f(hi); if (a.min === a.max && b.min === b.max && a.min >= b.min) add(n, 'smoothstep with its edges the wrong way round, which is undefined'); }
        break;
      }
    }
    return true;
  });
  return out;
}
const nonzero = (f) => f.min > 0 || f.max < 0;
