// Finds code that allocates memory in anything the simulation step or the frame can reach.
import { bare, code, DEV, excused, importsOf, list, parse, resolveImport, walk } from './source.mjs';

const METHODS = new Set(['query', 'map', 'filter', 'flatMap', 'flat', 'slice', 'concat', 'splice', 'split', 'join', 'toFixed', 'toString', 'toLocaleString', 'padStart', 'padEnd', 'repeat', 'replace', 'replaceAll', 'substring', 'toUpperCase', 'toLowerCase', 'subarray', 'entries', 'keys', 'values', 'clone', 'toArray', 'reduce', 'forEach', 'some', 'every', 'find', 'findIndex', 'sort', 'bind', 'match', 'getBoundingClientRect', 'getEntriesByType', 'querySelector', 'querySelectorAll', 'createElement', 'trim']);
/** Array helpers that only cost anything through the function handed to them, which is reported by itself. */
const ONLY_CALLBACK = new Set(['forEach', 'some', 'every', 'find', 'findIndex', 'reduce', 'sort']);
const STATIC = new Set(['Object.keys', 'Object.values', 'Object.entries', 'Object.assign', 'Object.fromEntries', 'Array.from', 'Array.of', 'JSON.stringify', 'JSON.parse', 'String.fromCharCode']);
const FN = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression']);
const ROOTS = new Set(['step', 'frame']);
/** Setup by name: these run behind the loading screen, or once when a run starts. */
const SETUP = new Set(['init', 'reset', 'dispose', 'load', 'restart', 'warmUp', 'compile', 'query']);
const LOOPS = new Set(['requestAnimationFrame', 'setAnimationLoop']);

const isFn = (n) => n && FN.has(n.type);
const keyName = (k) => (k.type === 'Identifier' || k.type === 'PrivateIdentifier' ? k.name : k.type === 'Literal' ? String(k.value) : null);

/** Indexes the functions, methods, classes and imports of the given parsed files. */
function index(sources) {
  const files = new Map(), byMethod = new Map(), all = [];
  for (const src of sources) {
    const F = { src, named: new Map(), imports: new Map(), stars: [], reexports: new Map(), closure: null };
    files.set(src.file, F);
    const reg = (node, name, extra = {}) => { const f = { node, name, file: src.file, src, ...extra }; node.fn = f; all.push(f); return f; };
    walk(src.ast, (n, p) => {
      if (n.type === 'ImportDeclaration') {
        const target = resolveImport(src.file, n.source.value);
        for (const s of n.specifiers) F.imports.set(s.local.name, { target, name: s.type === 'ImportSpecifier' ? keyName(s.imported) : s.type === 'ImportNamespaceSpecifier' ? '*' : 'default' });
      } else if (n.type === 'ExportAllDeclaration') F.stars.push(resolveImport(src.file, n.source.value));
      else if (n.type === 'ExportNamedDeclaration' && n.source) for (const s of n.specifiers) F.reexports.set(keyName(s.exported), { target: resolveImport(src.file, n.source.value), name: keyName(s.local) });
      if (!isFn(n)) return;
      if (n.type === 'FunctionDeclaration' && n.id) { push(F.named, n.id.name, reg(n, n.id.name)); return; }
      let q = p; while (q && bare(q) !== q) q = q.parent;
      if (q?.type === 'VariableDeclarator' && q.id.type === 'Identifier') push(F.named, q.id.name, reg(n, q.id.name));
      else if ((q?.type === 'MethodDefinition' || q?.type === 'PropertyDefinition' || q?.type === 'Property') && keyName(q.key)) {
        const cls = q.type === 'Property' ? null : q.parent.parent, f = reg(n, keyName(q.key), { cls, method: true, ctor: q.kind === 'constructor' });
        push(byMethod, f.name, f);
      } else if (q?.type === 'AssignmentExpression' && q.left.type === 'MemberExpression' && keyName(q.left.property)) push(byMethod, keyName(q.left.property), reg(n, keyName(q.left.property), { method: true }));
      else reg(n, '(anonymous)', { anon: true });
    });
  }
  // Transitive imports, type imports included, bound which class an `object.method()` call can mean.
  const direct = new Map([...files.values()].map((F) => [F.src.file, importsOf(F.src).map((i) => resolveImport(F.src.file, i.spec)).filter((t) => t && files.has(t))]));
  for (const F of files.values()) { const seen = new Set([F.src.file]), todo = [F.src.file]; while (todo.length) for (const t of direct.get(todo.pop())) if (!seen.has(t)) { seen.add(t); todo.push(t); } F.closure = seen; }
  return { files, byMethod, all };
}
const push = (m, k, v) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };

function exported(ix, file, name, depth = 0) {
  const F = ix.files.get(file);
  if (!F || depth > 6) return [];
  if (F.named.has(name)) return F.named.get(name);
  if (F.reexports.has(name)) { const r = F.reexports.get(name); return exported(ix, r.target, r.name, depth + 1); }
  for (const s of F.stars) { const r = exported(ix, s, name, depth + 1); if (r.length) return r; }
  return [];
}

function targets(ix, f, call) {
  const F = ix.files.get(f.file), c = bare(call.callee);
  if (c.type === 'Identifier') {
    if (F.named.has(c.name)) return F.named.get(c.name);
    const im = F.imports.get(c.name);
    return im?.target ? exported(ix, im.target, im.name) : [];
  }
  if (c.type !== 'MemberExpression' || c.computed) return [];
  const name = keyName(c.property), obj = bare(c.object);
  if (obj.type === 'Identifier' && F.imports.get(obj.name)?.name === '*') return exported(ix, F.imports.get(obj.name).target, name);
  if (obj.type === 'Identifier' && F.imports.has(obj.name) && !F.imports.get(obj.name).target) return []; // a package's object
  const known = (ix.byMethod.get(name) ?? []).filter((m) => !m.ctor);
  if (obj.type === 'ThisExpression') {
    let o = f.node; while (o && o.type !== 'ClassBody') o = o.parent;
    const own = known.filter((m) => m.cls && m.cls === o?.parent);
    if (own.length) return own;
  }
  return known.filter((m) => F.closure.has(m.file));
}

/** What a function's own code allocates, without looking into what it calls. */
function own(f) {
  const out = [], { src } = f;
  const add = (n, what) => out.push({ file: f.file, line: src.lineOf(n.start), what, code: code(src, n).slice(0, 110), fn: f.name });
  const visit = (n, p) => {
    if (n !== f.node && isFn(n)) { add(n, 'function created'); return false; }
    if (n.type.startsWith('TS') && bare(n) === n) return false;
    switch (n.type) {
      case 'ThrowStatement': return false;
      case 'ArrayExpression': add(n, 'array created'); break;
      case 'ObjectExpression': add(n, 'object created'); break;
      case 'NewExpression': add(n, 'object created with new'); break;
      case 'SpreadElement': if (p.type === 'CallExpression') add(n, 'spread into a call'); break;
      case 'RestElement': if (p === f.node) add(n, 'rest parameter'); break;
      case 'ArrayPattern': add(n, 'array destructuring makes an iterator'); break;
      case 'ForOfStatement': add(n.right, 'for...of makes an iterator'); break;
      case 'ForInStatement': add(n.right, 'for...in builds a key list'); break;
      case 'TemplateLiteral': if (n.expressions.length) add(n, 'text built'); break;
      case 'BinaryExpression':
        if (n.operator === '+' && [n.left, n.right].some((s) => { const b = bare(s); return (b.type === 'Literal' && typeof b.value === 'string') || b.type === 'TemplateLiteral'; })) { add(n, 'text built'); }
        break;
      case 'CallExpression': {
        const c = bare(n.callee);
        if (c.type === 'Identifier' && c.name === 'String') add(n, 'text built');
        if (c.type !== 'MemberExpression' || c.computed) break;
        const m = keyName(c.property), full = `${code(src, c.object)}.${m}`;
        if (STATIC.has(full)) add(n, `${full}() allocates`);
        else if (METHODS.has(m) && !ONLY_CALLBACK.has(m)) add(n, `.${m}() allocates`);
        break;
      }
    }
    return true;
  };
  walk(f.node.body, visit, f.node);
  for (const p of f.node.params ?? []) walk(p, visit, f.node);
  return out;
}

/** All allocations reachable from step(), frame() and animation-loop callbacks. */
export function scanAllocations(sources) {
  const ix = index(sources), why = new Map(), todo = [];
  const root = (f, label) => { if (!why.has(f)) { why.set(f, label); todo.push(f); } };
  for (const f of ix.all) if (ROOTS.has(f.name) && f.method) root(f, `${f.file} ${f.name}()`);
  for (const F of ix.files.values()) walk(F.src.ast, (n) => {
    if (n.type !== 'CallExpression') return;
    const c = bare(n.callee), name = c.type === 'MemberExpression' ? keyName(c.property) : c.name;
    if (!LOOPS.has(name) || !n.arguments[0]) return;
    const a = bare(n.arguments[0]);
    if (isFn(a)) root(a.fn, `${F.src.file} ${name} callback`);
    else if (a.type === 'Identifier') for (const f of F.named.get(a.name) ?? []) root(f, `${F.src.file} ${a.name}() via ${name}`);
  });
  const found = [];
  while (todo.length) {
    const f = todo.pop();
    for (const x of own(f)) if (!excused(f.src, x.line, 'alloc-ok')) found.push({ ...x, fn: f.name, via: why.get(f) });
    walk(f.node.body, (n) => {
      if (n !== f.node.body && isFn(n) && n.fn && !n.fn.anon) return false;
      if (n.type === 'CallExpression') for (const t of targets(ix, f, n)) if (!why.has(t) && !SETUP.has(t.name)) { why.set(t, `${why.get(f)} > ${t.name}()`); todo.push(t); }
      return true;
    });
  }
  found.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line));
  return { found, functions: why.size, roots: [...why.values()].filter((w) => !w.includes(' > ')) };
}
export const loadAll = () => list('src').filter((f) => !DEV.test(f)).map((f) => parse(f));
