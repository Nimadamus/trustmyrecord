'use strict';
/* W-12 (Around the Web hub weight): measures what the hub HTML costs a client before any layout.
   jsdom has no layout engine and no paint, so "layout cost" here is the work that feeds layout:
   HTML bytes, parse + inline script time, CSS bytes parsed into the CSSOM, DOM node count after the
   first render, and bytes fetched before rows appear. Lighthouse is not run from this harness.

   usage: node tests/lib/atw-hub-weight-harness.js <dir holding index.html [+ atw-board.json]> [runs]
   NODE_PATH must reach jsdom (e.g. C:\Users\BL\_tmrperf\node_modules). */
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

function median(a) { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; }

async function once(dir) {
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const fetched = [];
  const vc = new VirtualConsole();
  const t0 = process.hrtime.bigint();
  const dom = new JSDOM(html, {
    url: 'https://trustmyrecord.com/around-the-web/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) {
      w.fetch = function (u) {
        const p = String(u).split('?')[0].replace(/^https:\/\/trustmyrecord\.com/, '');
        const name = p.replace(/^\/around-the-web\//, '');
        const f = path.join(dir, name);
        if (!/^[\w.-]+$/.test(name) || !fs.existsSync(f)) { fetched.push([p, 0]); return Promise.resolve({ ok: false, status: 404, json: () => Promise.reject(new Error('404')), text: () => Promise.resolve('') }); }
        const body = fs.readFileSync(f, 'utf8');
        fetched.push([p, Buffer.byteLength(body)]);
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(JSON.parse(body)), text: () => Promise.resolve(body) });
      };
      w.scrollTo = function () {};
    },
  });
  const t1 = process.hrtime.bigint();
  const doc = dom.window.document;
  const rows = () => doc.getElementById('awRows');
  let tries = 0;
  while (!(rows() && rows().children.length) && tries++ < 400) await new Promise((r) => setTimeout(r, 5));
  const t2 = process.hrtime.bigint();
  let css = 0;
  for (const s of doc.querySelectorAll('style')) css += Buffer.byteLength(s.textContent);
  const out = {
    parseMs: Number(t1 - t0) / 1e6, firstRowsMs: Number(t2 - t0) / 1e6,
    rows: rows() ? rows().children.length : 0, nodes: doc.getElementsByTagName('*').length,
    inlineStyleBytes: css, dataUris: (html.match(/data:image\//g) || []).length,
    fetched, links: [...doc.querySelectorAll('a[href]')].length,
  };
  dom.window.close();
  return out;
}

async function measure(dir, runs = 5) {
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const r = [];
  for (let i = 0; i < runs; i++) r.push(await once(dir));
  const initial = (() => { const d = new JSDOM(html); const n = d.window.document.querySelectorAll('a[href]').length; d.window.close(); return n; })();
  return {
    htmlBytes: Buffer.byteLength(html), inlineAtwData: html.includes('__ATW_DATA = '),
    parseMsMedian: +median(r.map((x) => x.parseMs)).toFixed(1), firstRowsMsMedian: +median(r.map((x) => x.firstRowsMs)).toFixed(1),
    rows: r[0].rows, nodes: r[0].nodes, inlineStyleBytes: r[0].inlineStyleBytes, dataUris: r[0].dataUris,
    fetched: r[0].fetched, initialHtmlLinks: initial, runs,
  };
}

module.exports = { measure };

if (require.main === module) {
  measure(process.argv[2], Number(process.argv[3] || 5)).then((m) => console.log(JSON.stringify(m, null, 1)), (e) => { console.error(e); process.exit(1); });
}
