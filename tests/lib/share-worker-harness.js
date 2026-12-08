'use strict';
/**
 * Runs the real workers/share-meta modules in Node, with no network.
 * Only render.js (wasm and fonts) is replaced; everything else is the shipped source.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const DIR = path.join(__dirname, '..', '..', 'workers', 'share-meta');
const FILES = ['worker.js', 'predict.js', 'v1.js', 'store.js', 'snap.js', 'card.js', 'teams.js'];

/** A small HTMLRewriter: exactly the selectors the Worker uses. */
class Rewriter {
  constructor() { this.rules = []; }
  on(selector, handler) { this.rules.push({ selector, handler }); return this; }
  transform(response) {
    const rules = this.rules;
    const body = new ReadableStream({
      async start(c) {
        let html = await response.text();
        for (const { selector, handler } of rules) {
          if (selector === 'head') {
            let first = '', last = '';
            handler.element({ prepend: (s) => { first = s + first; }, append: (s) => { last += s; } });
            html = html.replace(/<head[^>]*>/, (m) => m + first).replace('</head>', () => last + '</head>');
            continue;
          }
          const re = {
            title: /<title>[\s\S]*?<\/title>\s*/gi,
            'meta[name="description"]': /<meta\s+name="description"[^>]*>\s*/gi,
            'meta[property^="og:"]': /<meta\s+property="og:[^"]*"[^>]*>\s*/gi,
            'meta[name^="twitter:"]': /<meta\s+name="twitter:[^"]*"[^>]*>\s*/gi,
            'link[rel="canonical"]': /<link\s+rel="canonical"[^>]*>\s*/gi,
          }[selector];
          if (!re) throw new Error('selector not modelled: ' + selector);
          html = html.replace(re, (m) => { let gone = false; handler.element({ remove: () => { gone = true; } }); return gone ? '' : m; });
        }
        c.enqueue(new TextEncoder().encode(html));
        c.close();
      },
    });
    return new Response(body, { status: response.status, headers: response.headers });
  }
}

/** The one table the short links use. */
function fakeD1() {
  const rows = new Map();
  return {
    rows,
    prepare: (sql) => ({
      bind: (...v) => ({
        run: async () => { if (!/^INSERT OR IGNORE INTO shares /.test(sql)) throw new Error(sql); if (!rows.has(v[0])) rows.set(v[0], { body: Array.from(v[3]) }); },
        first: async () => { if (!/^SELECT body FROM shares /.test(sql)) throw new Error(sql); return rows.get(v[0]) || null; },
      }),
    }),
  };
}

/** { worker, card, snap, drawn, setFetch }. `drawn` collects every card sent to the PNG renderer. */
async function loadShareWorker() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tmr-share-'));
  const drawn = [];
  const kept = new Map();
  let fetchImpl = async () => { throw new Error('no fetch set'); };
  try {
    fs.writeFileSync(path.join(dir, 'package.json'), '{"type":"module"}');
    FILES.forEach((f) => fs.copyFileSync(path.join(DIR, f), path.join(dir, f)));
    fs.writeFileSync(path.join(dir, 'render.js'), 'export const renderCardPng = (card) => globalThis.__drawCard(card);');
    globalThis.__drawCard = async (card) => { drawn.push(card); return { png: new Uint8Array([137, 80, 78, 71]), complete: true }; };
    globalThis.HTMLRewriter = Rewriter;
    globalThis.caches = { default: { match: async (k) => { const r = kept.get(k.url); return r && r.clone(); }, put: async (k, r) => { kept.set(k.url, r); } } };
    globalThis.fetch = (...a) => fetchImpl(...a);
    const at = (f) => import(pathToFileURL(path.join(dir, f)).href);
    const [w, card, snap] = [await at('worker.js'), await at('card.js'), await at('snap.js')];
    return { worker: w.default, card, snap, drawn, setFetch: (f) => { fetchImpl = f; } };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

module.exports = { loadShareWorker, fakeD1 };
