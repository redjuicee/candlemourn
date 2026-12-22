// Finds code that allocates memory in anything the simulation step or the frame can reach.
import { bare, code, excused, importsOf, list, parse, resolveImport, walk } from './source.mjs';

const METHODS = new Set(['query', 'map', 'filter', 'flatMap', 'flat', 'slice', 'concat', 'splice', 'split', 'join', 'toFixed', 'toString', 'toLocaleString', 'padStart', 'padEnd', 'repeat', 'replace', 'replaceAll', 'substring', 'toUpperCase', 'toLowerCase', 'subarray', 'entries', 'keys', 'values', 'clone', 'toArray', 'reduce', 'forEach', 'some', 'every', 'find', 'findIndex', 'sort', 'bind', 'match', 'getBoundingClientRect', 'getEntriesByType', 'querySelector', 'querySelectorAll', 'createElement', 'trim']);
/** Array helpers that only cost anything through the function handed to them, which is reported by itself. */
const ONLY_CALLBACK = new Set(['forEach', 'some', 'every', 'find', 'findIndex', 'reduce', 'sort']);
const STATIC = new Set(['Object.keys', 'Object.values', 'Object.entries', 'Object.assign', 'Object.fromEntries', 'Array.from', 'Array.of', 'JSON.stringify', 'JSON.parse', 'String.fromCharCode']);
const FN = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression']);
const ROOTS = new Set(['step', 'frame']);
const LOOPS = new Set(['requestAnimationFrame', 'setAnimationLoop']);

const isFn = (n) => n && FN.has(n.type);
const keyName = (k) => (k.type === 'Identifier' || k.type === 'PrivateIdentifier' ? k.name : k.type === 'Literal' ? String(k.value) : null);

/** Code that runs while loading or when a run starts again. It may allocate, whoever calls it. `query` is here because each call of it is reported where it is made. */
const SETUP = new Set(['constructor', 'init', 'reset', 'load', 'query']);
/** Methods of arrays, maps, elements and so on. On an object of unknown type these are taken for the built-in ones. */
const BUILTIN = new Set([...METHODS, 'get', 'set', 'has', 'add', 'delete', 'clear', 'push', 'pop', 'shift', 'fill', 'copy', 'indexOf', 'includes', 'at', 'next', 'append', 'remove', 'prepend', 'after', 'close', 'open', 'start', 'stop', 'play', 'pause', 'connect', 'disconnect', 'then', 'catch', 'toggle', 'contains', 'focus', 'click', 'call', 'apply', 'log', 'warn', 'error', 'save', 'restore', 'scale', 'rotate', 'translate', 'stroke', 'draw', 'render', 'test', 'exec', 'addEventListener', 'dispatchEvent', 'scroll', 'animate', 'cancel', 'min', 'max', 'sub', 'mul', 'div', 'dot', 'length', 'setAttribute', 'update', 'random']);

/** Indexes the functions, methods, classes, types and imports of the given parsed files. */
function index(sources) {
  const files = new Map(), byMethod = new Map(), all = [], classes = [], literals = [];
  for (const src of sources) {
    const F = { src, named: new Map(), types: new Map(), vars: new Map(), imports: new Map(), stars: [], reexports: new Map(), closure: null };
    files.set(src.file, F);
    const reg = (node, name, extra = {}) => { const f = { node, name, file: src.file, src, ...extra }; node.fn = f; all.push(f); return f; };
    walk(src.ast, (n, p) => {
      n.file = src.file;
      if (n.type === 'ImportDeclaration') {
        const target = resolveImport(src.file, n.source.value);
        for (const s of n.specifiers) F.imports.set(s.local.name, { target, name: s.type === 'ImportSpecifier' ? keyName(s.imported) : s.type === 'ImportNamespaceSpecifier' ? '*' : 'default' });
      } else if (n.type === 'ExportAllDeclaration') F.stars.push(resolveImport(src.file, n.source.value));
      else if (n.type === 'ExportNamedDeclaration' && n.source) for (const s of n.specifiers) F.reexports.set(keyName(s.exported), { target: resolveImport(src.file, n.source.value), name: keyName(s.local) });
      else if (n.type === 'ClassDeclaration' || n.type === 'TSInterfaceDeclaration' || n.type === 'TSTypeAliasDeclaration') { if (n.id) F.types.set(n.id.name, n); }
      else if (n.type === 'VariableDeclarator' && n.id.type === 'Identifier' && (p.parent.type === 'Program' || p.parent.type === 'ExportNamedDeclaration')) F.vars.set(n.id.name, n);
      if (n.type === 'ClassDeclaration' || n.type === 'ClassExpression') classes.push(n);
      if (n.type === 'ObjectExpression') literals.push(n);
      if (!isFn(n)) return;
      if (n.type === 'FunctionDeclaration' && n.id) { push(F.named, n.id.name, reg(n, n.id.name)); return; }
      let q = p; while (q && bare(q) !== q) q = q.parent;
      if (q?.type === 'VariableDeclarator' && q.id.type === 'Identifier') push(F.named, q.id.name, reg(n, q.id.name));
      else if ((q?.type === 'MethodDefinition' || q?.type === 'PropertyDefinition' || q?.type === 'Property') && keyName(q.key)) {
        const f = reg(n, keyName(q.key), { owner: q.type === 'Property' ? q.parent : q.parent.parent, method: true, ctor: q.kind === 'constructor' });
        push(byMethod, f.name, f);
      } else if (q?.type === 'AssignmentExpression' && q.left.type === 'MemberExpression' && keyName(q.left.property)) push(byMethod, keyName(q.left.property), reg(n, keyName(q.left.property), { method: true, assigned: true }));
      else reg(n, '(anonymous)', { anon: true });
    });
  }
  // Transitive imports, type imports included, bound what a call on an object of unknown type can mean.
  const direct = new Map([...files.values()].map((F) => [F.src.file, importsOf(F.src).map((i) => resolveImport(F.src.file, i.spec)).filter((t) => t && files.has(t))]));
  for (const F of files.values()) { const seen = new Set([F.src.file]), todo = [F.src.file]; while (todo.length) for (const t of direct.get(todo.pop())) if (!seen.has(t)) { seen.add(t); todo.push(t); } F.closure = seen; }
  return { files, byMethod, all, classes, literals };
}
const push = (m, k, v) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };

/** Follows a name out of a file through re-exports. `pick(F, name)` says what a file itself has under it. */
function exported(ix, file, name, pick, depth = 0) {
  const F = ix.files.get(file);
  if (!F || depth > 6) return null;
  const own = pick(F, name);
  if (own) return own;
  if (F.reexports.has(name)) { const r = F.reexports.get(name); return exported(ix, r.target, r.name, pick, depth + 1); }
  for (const s of F.stars) { const r = exported(ix, s, name, pick, depth + 1); if (r) return r; }
  const im = F.imports.get(name);
  return im?.target ? exported(ix, im.target, im.name, pick, depth + 1) : null;
}
const FUNCS = (F, n) => F.named.get(n), TYPES = (F, n) => F.types.get(n), VARS = (F, n) => F.vars.get(n);

/**
 * A small type checker, just enough to know which class or interface a method is called on. A type is
 * a list of nodes: classes, interfaces, type literals or object literals, or { array }, { funcs } and
 * OUTSIDE for things from three.js, the page or the language. An empty list means unknown.
 */
const OUTSIDE = { outside: true };
const GLOBALS = new Set(['Math', 'Object', 'Array', 'Number', 'String', 'JSON', 'document', 'window', 'navigator', 'performance', 'console', 'localStorage', 'Promise', 'Date', 'Reflect', 'Atomics']);

function fromAnnotation(ix, t, depth = 0) {
  if (!t || depth > 8) return [];
  const again = (x) => fromAnnotation(ix, x, depth + 1);
  switch (t.type) {
    case 'TSTypeAnnotation': return again(t.typeAnnotation);
    case 'TSParenthesizedType': case 'TSTypeOperator': return again(t.typeAnnotation);
    case 'TSUnionType': case 'TSIntersectionType': return t.types.filter((x) => x.type !== 'TSNullKeyword' && x.type !== 'TSUndefinedKeyword').flatMap(again);
    case 'TSArrayType': return [{ array: again(t.elementType) }];
    case 'TSTupleType': return [{ array: t.elementTypes.flatMap((x) => again(x.elementType ?? x)) }];
    case 'TSTypeLiteral': return [t];
    case 'TSFunctionType': return [{ funcs: [], callback: true, returns: () => again(t.returnType) }];
    case 'TSAnyKeyword': case 'TSUnknownKeyword': return [];
    case 'TSTypeQuery': { const n = t.exprName.name; return n ? nameType(ix, t.file, n, null, depth + 1) : []; }
    case 'TSTypeReference': {
      const name = t.typeName.type === 'Identifier' ? t.typeName.name : null, args = t.typeArguments?.params ?? t.typeParameters?.params ?? [];
      if (!name) return [OUTSIDE];
      if (['Readonly', 'Partial', 'Required', 'NonNullable', 'Promise', 'Awaited'].includes(name)) return again(args[0]);
      if (['Array', 'ReadonlyArray', 'Set', 'ReadonlySet'].includes(name)) return [{ array: again(args[0]) }];
      if (['Map', 'ReadonlyMap', 'Record', 'WeakMap'].includes(name)) return [{ array: again(args[1]) }];
      const d = exported(ix, t.file, name, TYPES);
      if (!d) return ix.files.get(t.file)?.imports.get(name)?.target === null || !ix.files.get(t.file)?.imports.has(name) ? [OUTSIDE] : [];
      return d.type === 'TSTypeAliasDeclaration' ? again(d.typeAnnotation) : [d];
    }
    default: return [OUTSIDE];
  }
}

/** The declaration a name refers to, looking outward from a node. */
function declared(from, name) {
  for (let p = from; p; p = p.parent) {
    if (isFn(p)) for (const a of p.params ?? []) { const x = a.type === 'AssignmentPattern' ? a.left : a; if (x.type === 'Identifier' && x.name === name) return { annotation: x.typeAnnotation, init: a.type === 'AssignmentPattern' ? a.right : null, param: true, fn: p, at: p.params.indexOf(a) }; if (x.type === 'ObjectPattern') { const f = x.properties.find((q) => q.value && (q.value.left ?? q.value).name === name); if (f) return { annotation: x.typeAnnotation, key: keyName(f.key), param: true }; } }
    const body = p.type === 'BlockStatement' || p.type === 'Program' ? p.body : p.type === 'SwitchCase' ? p.consequent : p.type === 'ForStatement' ? [p.init] : p.type === 'ForOfStatement' ? [p.left] : null;
    if (body) for (let d of body) {
      if (d?.type === 'ExportNamedDeclaration') d = d.declaration;
      if (d?.type !== 'VariableDeclaration') continue;
      for (const v of d.declarations) {
        if (v.id.type === 'Identifier' && v.id.name === name) return { annotation: v.id.typeAnnotation, init: v.init, each: p.type === 'ForOfStatement' ? p.right : null };
        if (v.id.type === 'ObjectPattern') { const f = v.id.properties.find((q) => q.value && (q.value.left ?? q.value).name === name); if (f) return { init: v.init, key: keyName(f.key) }; }
      }
    }
  }
  return null;
}

/** Type of a parameter without one of its own, from the interface its object literal has to fit. */
function given(ix, fn, at, depth) {
  let p = fn.parent; while (p && bare(p) !== p) p = p.parent;
  if (depth > 10 || p?.type !== 'Property' || p.parent.type !== 'ObjectExpression') return [];
  for (const t of contextual(ix, p.parent, depth + 1)) for (const m of t.body?.body ?? t.members ?? []) if (m.key && keyName(m.key) === keyName(p.key)) {
    const f = m.type === 'TSMethodSignature' ? m : m.typeAnnotation?.typeAnnotation;
    return fromAnnotation(ix, f?.params?.[at]?.typeAnnotation, depth + 1);
  }
  return [];
}

function nameType(ix, file, name, from, depth) {
  const d = from && declared(from, name);
  if (d) {
    let t = d.annotation ? fromAnnotation(ix, d.annotation, depth + 1) : d.each ? typeOf(ix, d.each, depth + 1).flatMap((x) => x.array ?? []) : d.init ? typeOf(ix, d.init, depth + 1) : d.fn ? given(ix, d.fn, d.at, depth + 1) : [];
    if (d.key) t = t.flatMap((x) => member(ix, x, d.key, depth + 1));
    return t;
  }
  const v = exported(ix, file, name, VARS);
  if (v) return v.id.typeAnnotation ? fromAnnotation(ix, v.id.typeAnnotation, depth + 1) : typeOf(ix, v.init, depth + 1);
  const fn = exported(ix, file, name, FUNCS);
  if (fn) return [{ funcs: fn, returns: () => fn.flatMap((f) => fromAnnotation(ix, f.node.returnType, depth + 1)) }];
  const F = ix.files.get(file);
  return GLOBALS.has(name) || F?.imports.get(name)?.target === null ? [OUTSIDE] : [];
}

function typeOf(ix, node, depth = 0) {
  const n = node?.type === 'AwaitExpression' ? node.argument : node;
  if (!n || depth > 10) return [];
  if (n.type === 'TSAsExpression' && n.typeAnnotation.type !== 'TSTypeReference') { const t = fromAnnotation(ix, n.typeAnnotation, depth + 1); return t.length ? t : typeOf(ix, n.expression, depth + 1); }
  if (n.type === 'TSAsExpression' && keyName(n.typeAnnotation.typeName) !== 'const') return fromAnnotation(ix, n.typeAnnotation, depth + 1);
  const e = bare(n);
  if (e !== n) return typeOf(ix, n.expression, depth + 1);
  switch (e.type) {
    case 'ThisExpression': { for (let p = e.parent; p; p = p.parent) { if (p.type === 'ClassBody') return [p.parent]; if ((p.type === 'FunctionExpression' || p.type === 'FunctionDeclaration') && p.parent.type === 'Property') return [p.parent.parent]; } return []; }
    case 'Identifier': return nameType(ix, e.file, e.name, e, depth + 1);
    case 'ObjectExpression': return [e];
    case 'ArrayExpression': return [{ array: e.elements.slice(0, 40).flatMap((x) => (x?.type === 'SpreadElement' ? [] : typeOf(ix, x, depth + 1))) }];
    case 'NewExpression': {
      const name = e.callee.type === 'Identifier' ? e.callee.name : null;
      if (name === 'Array' || name === 'Map' || name === 'Set') { const a = e.typeArguments?.params ?? []; return [{ array: fromAnnotation(ix, a[a.length - 1], depth + 1) }]; }
      const c = name && exported(ix, e.file, name, TYPES);
      return c ? [c] : [OUTSIDE];
    }
    case 'MemberExpression': {
      const o = typeOf(ix, e.object, depth + 1);
      if (e.computed) return o.flatMap((x) => (x.array ? x.array : x.outside ? [OUTSIDE] : []));
      return o.flatMap((x) => member(ix, x, keyName(e.property), depth + 1));
    }
    case 'CallExpression': {
      const c = bare(e.callee), via = c.type === 'MemberExpression' ? keyName(c.property) : null;
      if (via) { const o = typeOf(ix, c.object, depth + 1), of = o.flatMap((x) => x.array ?? []); if (of.length) return via === 'map' ? [{ array: [] }] : ['filter', 'slice', 'concat'].includes(via) ? o : of; if (o.some((x) => x.outside)) return [OUTSIDE]; }
      return typeOf(ix, e.callee, depth + 1).flatMap((x) => (x.returns ? x.returns() : x.outside ? [OUTSIDE] : []));
    }
    case 'ConditionalExpression': return [...typeOf(ix, e.consequent, depth + 1), ...typeOf(ix, e.alternate, depth + 1)];
    case 'LogicalExpression': return [...typeOf(ix, e.left, depth + 1), ...typeOf(ix, e.right, depth + 1)];
    case 'AssignmentExpression': return typeOf(ix, e.right, depth + 1);
    case 'ArrowFunctionExpression': case 'FunctionExpression': return e.fn ? [{ funcs: [e.fn], returns: () => (e.returnType ? fromAnnotation(ix, e.returnType, depth + 1) : e.body.type !== 'BlockStatement' ? typeOf(ix, e.body, depth + 1) : []) }] : [];
    case 'Literal': case 'TemplateLiteral': case 'BinaryExpression': case 'UnaryExpression': return [OUTSIDE];
    default: return [];
  }
}

/** Type of a member, `funcs` when it is a method. */
function member(ix, t, name, depth) {
  if (depth > 10) return [];
  if (t.outside || t.array || t.funcs) return [OUTSIDE];
  const fnType = (f) => ({ funcs: [f], returns: () => (f.node.returnType ? fromAnnotation(ix, f.node.returnType, depth + 1) : []) });
  if (t.type === 'ObjectExpression') {
    for (const p of t.properties) if (p.type === 'Property' && keyName(p.key) === name) return p.value.fn ? [fnType(p.value.fn)] : typeOf(ix, p.value, depth + 1);
    const c = contextual(ix, t, depth + 1).filter((x) => x !== t);
    return c.flatMap((x) => member(ix, x, name, depth + 1));
  }
  if (t.type === 'ClassDeclaration' || t.type === 'ClassExpression') {
    for (const m of t.body.body) if (m.key && keyName(m.key) === name) {
      if (m.kind === 'get') return m.value.returnType ? fromAnnotation(ix, m.value.returnType, depth + 1) : [];
      if (m.value?.fn) return [fnType(m.value.fn)];
      return m.typeAnnotation ? fromAnnotation(ix, m.typeAnnotation, depth + 1).map((x) => (x.callback ? { ...x, named: name } : x)) : typeOf(ix, m.value, depth + 1);
    }
    const up = t.superClass?.type === 'Identifier' ? exported(ix, t.file, t.superClass.name, TYPES) : null;
    return up ? member(ix, up, name, depth + 1) : t.superClass ? [OUTSIDE] : [];
  }
  const members = t.type === 'TSInterfaceDeclaration' ? t.body.body : t.type === 'TSTypeLiteral' ? t.members : [];
  for (const m of members) if (m.key && keyName(m.key) === name) {
    if (m.type === 'TSMethodSignature') return [{ funcs: implementers(ix, t, name), returns: () => fromAnnotation(ix, m.returnType, depth + 1) }];
    return fromAnnotation(ix, m.typeAnnotation, depth + 1).map((x) => (x.callback ? { ...x, funcs: implementers(ix, t, name) } : x));
  }
  for (const h of t.extends ?? []) { const up = h.expression?.name && exported(ix, t.file, h.expression.name, TYPES); if (up) { const r = member(ix, up, name, depth + 1); if (r.length) return r; } }
  return [];
}

/** What the code around an object literal says it is. */
function contextual(ix, o, depth = 0) {
  if (o.context) return o.context;
  o.context = [];
  let p = o.parent, arrays = 0;
  while (p && (bare(p) !== p || p.type === 'ArrayExpression')) { if (p.type === 'ArrayExpression') arrays++; if (p.type === 'TSSatisfiesExpression' || (p.type === 'TSAsExpression' && keyName(p.typeAnnotation.typeName ?? {}) !== 'const')) return (o.context = fromAnnotation(ix, p.typeAnnotation, depth)); p = p.parent; }
  let t = [];
  if (p?.type === 'VariableDeclarator') t = fromAnnotation(ix, p.id.typeAnnotation, depth);
  else if (p?.type === 'PropertyDefinition') t = fromAnnotation(ix, p.typeAnnotation, depth);
  else if (p?.type === 'ArrowFunctionExpression') t = fromAnnotation(ix, p.returnType, depth);
  else if (p?.type === 'ReturnStatement') { while (p && !isFn(p)) p = p.parent; t = fromAnnotation(ix, p?.returnType, depth); }
  else if (p?.type === 'Property' && p.parent.type === 'ObjectExpression') t = contextual(ix, p.parent, depth + 1).flatMap((x) => member(ix, x, keyName(p.key), depth + 1));
  else if (p?.type === 'AssignmentExpression') t = typeOf(ix, p.left, depth + 1);
  while (arrays-- > 0) t = t.flatMap((x) => x.array ?? []);
  return (o.context = t);
}

/** Every method or function that can stand behind `name` of an interface. */
function implementers(ix, iface, name) {
  const out = [], is = (t) => t === iface, key = (iface.implemented ??= new Map());
  if (key.has(name)) return key.get(name);
  key.set(name, out);
  for (const c of ix.classes) if ((c.implements ?? []).some((h) => h.expression?.name && exported(ix, c.file, h.expression.name, TYPES) === iface)) for (let k = c; k; k = k.superClass?.name ? exported(ix, k.file, k.superClass.name, TYPES) : null) for (const m of k.body.body) if (m.value?.fn && keyName(m.key) === name) out.push(m.value.fn);
  for (const o of ix.literals) for (const p of o.properties) if (p.type === 'Property' && keyName(p.key) === name && contextual(ix, o).some(is)) { if (p.value.fn) out.push(p.value.fn); else for (const x of typeOf(ix, p.value)) out.push(...(x.funcs ?? [])); }
  // Hooks that somebody sets later: `g.commands.respawn = () => ...`
  for (const f of ix.byMethod.get(name) ?? []) if (f.assigned) out.push(f);
  return out;
}

const unknown = new Map();
function targets(ix, f, call) {
  const F = ix.files.get(f.file), c = bare(call.callee);
  if (c.type === 'Identifier') {
    // A function declared inside another, a plain function, an imported one, or a parameter that holds one.
    const d = declared(call, c.name);
    if (d && !d.param && F.named.has(c.name)) return F.named.get(c.name).filter((x) => !d.init || bare(d.init) === x.node || x.node.parent === d.init);
    return exported(ix, f.file, c.name, FUNCS) ?? nameType(ix, f.file, c.name, call, 0).flatMap((x) => x.funcs ?? []);
  }
  if (c.type !== 'MemberExpression' || c.computed) return [];
  const name = keyName(c.property), obj = bare(c.object);
  if (obj.type === 'Identifier' && F.imports.get(obj.name)?.name === '*') return (F.imports.get(obj.name).target && exported(ix, F.imports.get(obj.name).target, name, FUNCS)) || [];
  const t = typeOf(ix, c.object);
  if (t.length) return t.flatMap((x) => member(ix, x, name, 0)).flatMap((x) => x.funcs ?? []);
  if (BUILTIN.has(name)) return [];
  // The type is out of reach of this little checker: any method of that name nearby may be meant.
  const near = (ix.byMethod.get(name) ?? []).filter((m) => !m.ctor && F.closure.has(m.file));
  if (near.length) unknown.set(`${f.file}: ${code(f.src, c)}`, near.length);
  return near;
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
  unknown.clear();
  const ix = index(sources), why = new Map(), todo = [];
  const root = (f, label) => { if (!why.has(f)) { why.set(f, label); todo.push(f); } };
  for (const f of ix.all) if (f.method && ROOTS.has(f.name)) root(f, `${f.file} ${f.name}()`);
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
    for (const x of own(f)) if (!excused(f.src, x.line, 'alloc-ok')) found.push({ ...x, via: why.get(f) });
    walk(f.node.body, (n) => {
      if (n !== f.node.body && isFn(n) && n.fn && !n.fn.anon) return false;
      if (n.type === 'CallExpression') for (const t of targets(ix, f, n)) if (!why.has(t) && !SETUP.has(t.name)) { why.set(t, `${why.get(f)} > ${t.name}()`); todo.push(t); }
      return true;
    });
  }
  found.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line));
  return { found, unknown: [...unknown], functions: why.size, roots: [...why.values()].filter((w) => !w.includes(' > ')) };
}
/** Pages for working on one part of the game, and code that only runs in a worker. Players never run the first, and the second has no frame to miss. */
const NOT_THE_GAME = /^src\/(fx\/dev\/|ui\/sandbox\.ts$|audio\/listen\.ts$)|(\.|\/)worker\.ts$/;
export const loadAll = () => list('src').filter((f) => !NOT_THE_GAME.test(f)).map((f) => parse(f));
