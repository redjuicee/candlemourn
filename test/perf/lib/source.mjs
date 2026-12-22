// Reads and parses the game's source for the static checks. Uses the parser that ships with Vite.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseAst } from 'vite';

/** Checkout to look at. Point CM_ROOT at another worktree to check a branch without merging it. */
export const ROOT = process.env.CM_ROOT ? path.resolve(process.env.CM_ROOT) : fileURLToPath(new URL('../../..', import.meta.url));

/** All TypeScript files under a folder of the checkout, as repo-relative paths with forward slashes. */
export function list(dir = 'src') {
  const out = [];
  const walk = (d) => {
    if (!fs.existsSync(path.join(ROOT, d))) return;
    for (const f of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
      const p = `${d}/${f.name}`;
      if (f.isDirectory()) walk(p); else if (/\.(ts|js|mjs)$/.test(f.name) && !f.name.endsWith('.d.ts')) out.push(p);
    }
  };
  walk(dir);
  return out.sort();
}

/** Parses one file. Every node gets a `parent`. */
export function parse(file, text = fs.readFileSync(path.join(ROOT, file), 'utf8')) {
  const ast = parseAst(text, { lang: 'ts', astType: 'ts', sourceType: 'module' });
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) starts.push(i + 1);
  const lineOf = (pos) => { let a = 0, b = starts.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (starts[m] <= pos) a = m; else b = m - 1; } return a + 1; };
  const lines = text.split('\n');
  walk(ast, (n, parent) => { n.parent = parent; });
  return { file, text, ast, lineOf, lines };
}

const SKIP = new Set(['parent', 'type', 'start', 'end', 'range', 'loc']);
/** Visits every node, parents first. Return false from `visit` to skip a node's children. */
export function walk(node, visit, parent = null) {
  if (visit(node, parent) === false) return;
  for (const k in node) {
    if (SKIP.has(k)) continue;
    const v = node[k];
    if (Array.isArray(v)) { for (const c of v) if (c && typeof c.type === 'string') walk(c, visit, node); }
    else if (v && typeof v.type === 'string') walk(v, visit, node);
  }
}

/** Drops wrappers that do not exist at run time: `x!`, `x as T`, `(x)`, `x satisfies T`. */
export function bare(n) {
  while (n && (n.type === 'TSNonNullExpression' || n.type === 'TSAsExpression' || n.type === 'ParenthesizedExpression' || n.type === 'TSSatisfiesExpression' || n.type === 'TSTypeAssertion' || n.type === 'ChainExpression')) n = n.expression;
  return n;
}

export const code = (src, n) => src.text.slice(n.start, n.end).replace(/\s+/g, ' ');

/** `// alloc-ok: why` or `// shader-ok: why` on the line or the line above accepts a finding. The reason is required. */
export function excused(src, line, tag) {
  const re = new RegExp(`//.*\\b${tag}:\\s*\\S.{3,}`);
  return re.test(src.lines[line - 1] ?? '') || re.test(src.lines[line - 2] ?? '');
}

/** Repo-relative target of an import, or null when it is a package. */
export function resolveImport(from, spec) {
  if (!spec.startsWith('.')) return null;
  const base = path.posix.join(path.posix.dirname(from), spec.replace(/\?.*$/, ''));
  for (const p of [base, `${base}.ts`, `${base}/index.ts`]) if (fs.existsSync(path.join(ROOT, p)) && fs.statSync(path.join(ROOT, p)).isFile()) return p;
  return base;
}

/** Every module a file mentions, including `import type`, re-exports, `import()` and `new URL('./x', import.meta.url)`. */
export function importsOf(src) {
  const out = [];
  walk(src.ast, (n) => {
    if ((n.type === 'ImportDeclaration' || n.type === 'ExportNamedDeclaration' || n.type === 'ExportAllDeclaration') && n.source) {
      const typeOnly = n.importKind === 'type' || n.exportKind === 'type' || (n.type === 'ImportDeclaration' && n.specifiers.length > 0 && n.specifiers.every((s) => s.importKind === 'type'));
      out.push({ spec: n.source.value, typeOnly, line: src.lineOf(n.start) });
    } else if (n.type === 'ImportExpression' && n.source.type === 'Literal') out.push({ spec: n.source.value, typeOnly: false, line: src.lineOf(n.start) });
  });
  return out;
}

export function reviewed(name) {
  const f = new URL(`../reviewed/${name}.json`, import.meta.url);
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : [];
}
/**
 * An accepted finding names the file and the exact code, so an edit to that code brings it back for
 * another look. A function that by its nature runs once in a run (the last page, the debug text) can
 * be accepted whole by its name.
 */
export const accept = (list, f) => list.some((r) => r.file === f.file && (r.fn ? r.fn === f.fn : r.code === f.code) && r.why);
export const show = (f) => `${f.file}:${f.line}  ${f.what}: ${f.code}${f.via ? `\n      reached by ${f.via}` : ''}`;
/** Test rooms and listening pages that never ship with the game. */
export const DEV = /\/dev\/|sandbox|listen\.ts$|bake\.worker/;
