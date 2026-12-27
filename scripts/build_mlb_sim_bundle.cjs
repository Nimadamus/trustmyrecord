#!/usr/bin/env node
'use strict';
/**
 * MLB_SPLIT_20261226: builds what the MLB simulator page downloads.
 *
 *   static/js/mlb-simulator.js              the source. Edit this one. Tests read this one.
 *   static/js/mlb-simulator.min.js          page code: teams, pickers, rosters, result drawing.
 *   static/js/mlb-simulator-engine.min.js   the game engine, fetched after the page has loaded.
 *
 * Nothing is chosen by hand except ENTRY below: a top level function goes in the engine
 * file when the page can only reach it through an ENTRY function. Anything the page can
 * reach on its own stays in the page file.
 *
 *   node scripts/build_mlb_sim_bundle.cjs          write both files
 *   node scripts/build_mlb_sim_bundle.cjs --check  exit 1 if they do not match the source
 *
 * Needs acorn and terser: npm install --no-save acorn@8.18.0 terser@5.51.2
 */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const acorn = require('acorn'), terser = require('terser');
const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'static/js/mlb-simulator.js');
const PAGE = path.join(ROOT, 'static/js/mlb-simulator.min.js');
const ENGINE = path.join(ROOT, 'static/js/mlb-simulator-engine.min.js');
const ENGINE_URL = '/static/js/mlb-simulator-engine.min.js';
const ENTRY = ['simulate', 'simulatePostseasonSeries'];
// Exported groups that only tests and the console use. Members may live in the engine file.
const LAZY_GROUPS = ['_engine', '_postseason'];
const VERBOSE = process.argv.includes('--verbose');
const die = (m) => { throw new Error('mlb bundle: ' + m); };

function patternNames(p, out) {
  if (!p) return out;
  if (p.type === 'Identifier') out.push(p.name);
  else if (p.type === 'ObjectPattern') p.properties.forEach((q) => patternNames(q.value || q.argument, out));
  else if (p.type === 'ArrayPattern') p.elements.forEach((q) => patternNames(q, out));
  else if (p.type === 'AssignmentPattern') patternNames(p.left, out);
  else if (p.type === 'RestElement') patternNames(p.argument, out);
  return out;
}
const kids = (n) => Object.keys(n).filter((k) => k !== 'type' && k !== 'start' && k !== 'end')
  .flatMap((k) => (Array.isArray(n[k]) ? n[k] : [n[k]]).filter((c) => c && typeof c.type === 'string').map((c) => [k, c]));
const isFn = (n) => /Function/.test(n.type);

/** Every use of a top level name inside node: {name, node, write, parent}. */
function uses(node, top) {
  const found = [];
  const locals = (fn) => {
    const s = new Set(fn.type === 'FunctionDeclaration' ? ['arguments'] : ['arguments'].concat(fn.id ? [fn.id.name] : []));
    fn.params.forEach((p) => patternNames(p, []).forEach((x) => s.add(x)));
    (function scan(n) {
      kids(n).forEach(([, c]) => {
        if (c.type === 'VariableDeclaration') {
          c.declarations.forEach((d) => patternNames(d.id, []).forEach((x) => {
            if (c.kind !== 'var' && top.has(x)) die('block scoped "' + x + '" hides a top level name');
            s.add(x);
          }));
        }
        if (c.type === 'CatchClause') patternNames(c.param, []).forEach((x) => { if (top.has(x)) die('catch name "' + x + '" hides a top level name'); });
        if (c.type === 'FunctionDeclaration') s.add(c.id.name);
        if (!isFn(c)) scan(c);
      });
    }(fn.body.type === 'BlockStatement' ? fn : { type: 'x', body: fn.body }));
    return s;
  };
  (function walk(n, key, parent, scopes) {
    if (n.type === 'Identifier') {
      if (parent && parent.type === 'MemberExpression' && key === 'property' && !parent.computed) return;
      if (parent && parent.type === 'Property' && key === 'key' && !parent.computed && !parent.shorthand) return;
      if (parent && /Labeled|Break|Continue/.test(parent.type)) return;
      if (parent && isFn(parent) && key === 'id') return;
      if (!top.has(n.name) || scopes.some((s) => s.has(n.name))) return;
      const write = (parent.type === 'AssignmentExpression' && key === 'left') || parent.type === 'UpdateExpression' ||
        (/^For(In|Of)/.test(parent.type) && key === 'left') || (parent.type === 'VariableDeclarator' && key === 'id');
      found.push({ name: n.name, node: n, write, parent, key });
      return;
    }
    const next = isFn(n) ? scopes.concat([locals(n)]) : scopes;
    kids(n).forEach(([k, c]) => walk(c, k, n, next));
  }(node, null, null, []));
  return found;
}

async function build() {
  const text = fs.readFileSync(SRC, 'utf8').replace(/\r\n/g, '\n');
  const ast = acorn.parse(text, { ecmaVersion: 2022 });
  const outer = ast.body.length === 1 && ast.body[0].expression && ast.body[0].expression.callee;
  if (!outer || !isFn(outer)) die('the source must be one wrapped function');
  const body = outer.body.body, cut = (n) => text.slice(n.start, n.end);
  const top = new Map();
  body.forEach((n) => {
    if (n.type === 'FunctionDeclaration') top.set(n.id.name, { kind: 'fn', node: n });
    if (n.type === 'VariableDeclaration') n.declarations.forEach((d) => patternNames(d.id, []).forEach((x) => {
      top.set(x, { kind: 'var', node: n, only: n.declarations.length === 1, init: d.init });
    }));
  });
  ENTRY.forEach((e) => { if (!top.has(e)) die('missing ' + e); });
  const all = body.map((n) => ({ n, uses: uses(n, top) }));
  const written = new Set();
  all.forEach(({ n, uses: u }) => u.forEach((x) => { if (x.write && !(n.type === 'VariableDeclaration' && x.parent.type === 'VariableDeclarator')) written.add(x.name); }));
  // A table can move with the functions that read it when it is plain data and never reassigned.
  const plain = (n) => !!n && (n.type === 'Literal' || (n.type === 'UnaryExpression' && plain(n.argument)) || (n.type === 'ArrayExpression' && n.elements.every(plain)) ||
    (n.type === 'ObjectExpression' && n.properties.every((p) => p.type === 'Property' && !p.computed && plain(p.value))));
  const canMove = (name) => { const t = top.get(name); return t.kind === 'fn' || (t.only && plain(t.init) && !written.has(name)); };

  // Uses that become a getter on the exported object rather than a plain read at load.
  const exportStmt = all.filter(({ n }) => /^window\.TMRMlbSimulator\s*=/.test(cut(n)))[0];
  if (!exportStmt) die('export not found');
  const lazyProps = new Set();
  const exported = exportStmt.n.expression.right;
  exported.properties.forEach((p) => {
    if (LAZY_GROUPS.includes(p.key.name)) p.value.properties.forEach((q) => { if (q.value.type === 'Identifier') lazyProps.add(q); });
    else if (p.value.type === 'Identifier' && ENTRY.includes(p.value.name)) lazyProps.add(p);
  });
  const byDecl = new Map(all.map((x) => [x.n, x]));
  const page = new Set();
  const visit = (stmt) => stmt.uses.forEach((u) => {
    if (lazyProps.has(u.parent) || ENTRY.includes(u.name) || page.has(u.name)) return;
    page.add(u.name); visit(byDecl.get(top.get(u.name).node));
  });
  all.forEach((x) => { const movable = x.n.type === 'FunctionDeclaration' || (x.n.type === 'VariableDeclaration' && x.n.declarations.every((d) => d.id.type === 'Identifier' && canMove(d.id.name))); if (!movable) visit(x); });
  const names = [...top.keys()];
  names.forEach((x) => { if (!canMove(x)) page.add(x); });
  const inEngine = new Set(names.filter((x) => !page.has(x)));
  const engineStmts = all.filter(({ n }) => (n.id && inEngine.has(n.id.name)) || (n.type === 'VariableDeclaration' && n.declarations.every((d) => inEngine.has(d.id.name))));
  const pageStmts = all.filter((x) => !engineStmts.includes(x));

  const edit = (stmts, change) => stmts.map(({ n, uses: u }) => {
    const e = u.map(change).filter(Boolean).sort((a, b) => b[0] - a[0]);
    let s = cut(n);
    e.forEach(([from, to, put]) => { s = s.slice(0, from - n.start) + put + s.slice(to - n.start); });
    return s;
  }).join('\n');
  const bare = (u, put) => u.parent.type === 'Property' && u.parent.shorthand ? [u.parent.start, u.parent.end, u.name + ': ' + put] : [u.node.start, u.node.end, put];
  const callers = {};
  let pageCode = edit(pageStmts, (u) => {
    if (!inEngine.has(u.name)) return null;
    if (lazyProps.has(u.parent)) return [u.parent.start, u.parent.end, 'get ' + u.parent.key.name + '() { return $E.' + u.name + '; }'];
    (callers[u.name] = callers[u.name] || new Set()).add(u.node.start);
    return bare(u, '$E.' + u.name);
  });
  const needed = new Set();
  const engineCode = edit(engineStmts, (u) => {
    if (inEngine.has(u.name)) return null;
    needed.add(u.name);
    return written.has(u.name) ? bare(u, '$P.' + u.name) : null;
  });
  const fixed = [...needed].filter((x) => !written.has(x)), live = [...needed].filter((x) => written.has(x));
  const id = crypto.createHash('sha256').update(text).digest('hex').slice(0, 12);
  const shared = '{' + fixed.map((x) => x + ': ' + x).concat(live.map((x) => 'get ' + x + '() { return ' + x + '; }, set ' + x + '(v) { ' + x + ' = v; }')).join(',\n') + '}';
  const opts = (extra) => Object.assign({ compress: { passes: 2 }, mangle: true, format: { comments: false } }, extra);
  const banner = (what) => '/* Built from mlb-simulator.js by scripts/build_mlb_sim_bundle.cjs. Do not edit. ' + what + ' source ' + id + ' */\n';
  // $E and $P keys are matched by name across the two files, so they stay unmangled.
  const engine = banner('engine') + (await terser.minify('window.__TMR_MLB_ENGINE = {id: "' + id + '", make: function ($P) {\n\'use strict\';\n' +
    (fixed.length ? 'var ' + fixed.map((x) => x + ' = $P.' + x).join(',') + ';\n' : '') + engineCode +
    '\nreturn {' + [...inEngine].map((x) => x + ': ' + x).join(',') + '};\n}};', opts())).code + '\n';
  const tag = crypto.createHash('sha256').update(engine).digest('hex').slice(0, 12);
  const loader = `
    var $E = {}, $L = null;
    // Saved runs record which engine played them (mlb-sim-history-record.js).
    window.TMR_MLB_ENGINE_BUILD = '${id}';
    window.TMR_MLB_ENGINE_LOADER = function () {
        if ($L) return $L;
        function missing() { var e = new Error('mlb engine file'); e.engineMissing = true; return e; }
        function fetchEngine(url) {
            return new Promise(function (resolve, reject) {
                function take() {
                    var got = window.__TMR_MLB_ENGINE;
                    if (!got || got.id !== '${id}') return false;
                    var made = got.make($share());
                    Object.keys(made).forEach(function (k) { $E[k] = made[k]; });
                    return true;
                }
                if (take()) return resolve();
                var s = document.createElement('script');
                s.src = url; s.async = true;
                s.onload = function () { if (take()) resolve(); else reject(missing()); };
                s.onerror = function () { reject(missing()); };
                (document.head || document.body).appendChild(s);
            });
        }
        $L = fetchEngine('${ENGINE_URL}?v=${tag}').catch(function () { return fetchEngine('${ENGINE_URL}?v=${tag}&r=' + Date.now()); });
        $L.catch(function () { $L = null; });
        return $L;
    };
    function $share() { return ${shared}; }
`;
  const strictEnd = pageCode.indexOf(';') + 1;
  if (!/^'use strict';/.test(pageCode)) die('strict line expected first');
  pageCode = '(function () {\n' + pageCode.slice(0, strictEnd) + loader + pageCode.slice(strictEnd) + '\n})();';
  const pageMin = banner('page') + (await terser.minify(pageCode, opts())).code + '\n';
  if (VERBOSE) {
    console.log('page names', page.size, 'engine names', inEngine.size, 'shared', needed.size, 'live', live.join());
    Object.entries(callers).forEach(([k, v]) => console.log('  page uses engine', k, 'at source lines', [...v].map((s) => text.slice(0, s).split('\n').length).join()));
  }
  return { page: pageMin, engine, id, inEngine: [...inEngine] };
}

module.exports = { build, PAGE, ENGINE };
if (require.main === module) build().then((b) => {
  const z = require('zlib'), kb = (s) => (Buffer.byteLength(s) / 1024).toFixed(0) + ' KB (' + (z.gzipSync(s).length / 1024).toFixed(0) + ' KB sent)';
  if (process.argv.includes('--check')) {
    const same = [[PAGE, b.page], [ENGINE, b.engine]].every(([f, s]) => fs.existsSync(f) && fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n') === s);
    console.log(same ? 'mlb bundle matches the source' : 'mlb bundle is STALE: run node scripts/build_mlb_sim_bundle.cjs');
    process.exit(same ? 0 : 1);
  }
  fs.writeFileSync(PAGE, b.page); fs.writeFileSync(ENGINE, b.engine);
  console.log('page', kb(b.page), 'engine', kb(b.engine), 'source', b.id);
}).catch((e) => { console.error(e.message); process.exit(1); });
