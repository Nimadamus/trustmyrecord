/**
 * CONSENSUS_LEDGER_R2_20261130 (W-09/W-22 review F6) -- runs static/js/consensus-ledger.js against
 * the real /consensus/ markup in jsdom with a stubbed fetch, and checks accessibility and states:
 *   - every th has a scope and every table has a caption;
 *   - an empty ledger says so plainly (never "since -", no trailing space in the note);
 *   - a failed "Load older snapshots" shows a visible message and re-enables the button;
 *   - when the API is down the whole ledger section (heading included) is hidden.
 *
 *   JSDOM_MODULE=C:/Users/BL/_tmrperf/node_modules/jsdom node tests/consensus-ledger-dom-test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require(process.env.JSDOM_MODULE || 'jsdom');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'consensus', 'index.html'), 'utf8');
const js = fs.readFileSync(path.join(root, 'static', 'js', 'consensus-ledger.js'), 'utf8');
const section = html.match(/<section[^>]+id="consensus-ledger"[\s\S]*?<\/section>/)[0];

const blk = (o) => Object.assign({ n: 3, w: 2, l: 1, p: 0, roi_pct: 4.2, roi_ci95_pct: [-20.1, 28.5], ci_spans_zero: true, snapshots: 4, label: 'not proven' }, o || {});
const row = (id) => ({ id, frozen_at: '2026-11-29T20:00:00Z', start_at: '2026-11-29T21:00:00Z', league: 'NBA', game: 'A @ B', market: 'spread', period: 'game',
  side: 'home', is_majority: true, majority_share: 62, handicappers: 8, line: -3.5, price: -110, result: 'won', final_score: '99-104', snapshot_hash: 'a'.repeat(64) });
const full = {
  label: 'not proven', freeze_point: 'T-60', as_of: '2026-11-30T22:00:00.000Z', digest: 'd'.repeat(64), snapshots: 4, games: 2,
  first_frozen_at: '2026-11-21T23:13:00Z', last_frozen_at: '2026-11-29T20:00:00Z',
  counts: { majority: { snapshots: 4, won: 2, lost: 1, push: 0, void: 0, not_gradable: 0, pending: 1 } },
  summary: { majority_all: blk(), majority_last30d: blk(), minority_all: blk({ n: 1, w: 0, l: 1, roi_ci95_pct: null }), price_assumed_pct: 25 },
  by_league: [Object.assign({ key: 'NBA' }, blk())], by_market: [Object.assign({ key: 'spread/game' }, blk())],
  rows: [row(9), row(8)], next_before_id: 8,
};
const empty = {
  label: 'not proven', freeze_point: 'T-60', as_of: '2026-11-30T22:00:00.000Z', digest: 'e'.repeat(64), snapshots: 0, games: 0,
  first_frozen_at: null, last_frozen_at: null,
  counts: { majority: { snapshots: 0, won: 0, lost: 0, push: 0, void: 0, not_gradable: 0, pending: 0 } },
  summary: { majority_all: blk({ n: 0, w: 0, l: 0, roi_pct: null, roi_ci95_pct: null, ci_spans_zero: null, snapshots: 0 }),
    majority_last30d: blk({ n: 0, w: 0, l: 0, roi_pct: null, roi_ci95_pct: null, ci_spans_zero: null, snapshots: 0 }),
    minority_all: blk({ n: 0, w: 0, l: 0, roi_pct: null, roi_ci95_pct: null, ci_spans_zero: null, snapshots: 0 }), price_assumed_pct: null },
  by_league: [], by_market: [], rows: [], next_before_id: null,
};

const tick = () => new Promise((r) => setTimeout(r, 20));
async function page(fetchImpl) {
  const dom = new JSDOM('<!doctype html><html><body>' + section + '</body></html>', { runScripts: 'outside-only', url: 'http://127.0.0.1/consensus/' });
  const w = dom.window;
  w.CONFIG = { api: { baseUrl: 'http://127.0.0.1/api' } };
  w.fetch = fetchImpl;
  w.eval(js);
  for (let i = 0; i < 5; i++) await tick();
  return w;
}
const ok = (body) => () => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(JSON.parse(JSON.stringify(body))) });
const down = () => Promise.resolve({ ok: false, status: 503, json: () => Promise.resolve({}) });

let failed = 0;
async function check(name, fn) {
  try { await fn(); console.log('  PASS  ' + name); } catch (e) { failed++; console.log('  FAIL  ' + name + '\n        ' + e.message); }
}

(async () => {
  await check('tables: every th has a scope, every table has a caption', async () => {
    const w = await page(ok(full));
    const d = w.document;
    assert.strictEqual(d.getElementById('consensus-ledger').getAttribute('data-state'), 'ready');
    const ths = [...d.querySelectorAll('#consensus-ledger th')];
    assert.ok(ths.length >= 20, 'th count ' + ths.length);
    const bad = ths.filter((t) => !['col', 'row'].includes(t.getAttribute('scope')));
    assert.strictEqual(bad.length, 0, bad.length + ' th without scope');
    const tables = [...d.querySelectorAll('#consensus-ledger table')];
    assert.ok(tables.length >= 3);
    tables.forEach((t) => assert.ok(t.querySelector('caption') && t.querySelector('caption').textContent.trim(), 'table without caption'));
    // round 5 (D9): the league and market breakdown captions say the split is not proven
    const bd = [...d.querySelectorAll('table[data-breakdown]')];
    assert.ok(bd.length >= 2, 'breakdown tables ' + bd.length);
    bd.forEach((t) => assert.ok(/not proven/i.test(t.querySelector('caption').textContent), 'breakdown caption without not proven: ' + t.querySelector('caption').textContent));
  });

  await check('empty ledger: plain empty state, never "since -", no trailing space in the note', async () => {
    const w = await page(ok(empty));
    const d = w.document;
    const text = d.getElementById('consensus-ledger').textContent.replace(/\s+/g, ' ');
    assert.ok(!/since -/.test(text), 'shows "since -"');
    assert.ok(/No snapshots have been published yet/.test(text), 'no empty state text');
    d.querySelectorAll('.cl-note').forEach((p) => assert.strictEqual(p.textContent, p.textContent.trim(), 'note has leading/trailing space: ' + JSON.stringify(p.textContent.slice(-20))));
  });

  await check('failed "Load older snapshots" shows a visible message and re-enables the button', async () => {
    let calls = 0;
    const w = await page(() => (++calls === 1 ? ok(full)() : Promise.reject(new Error('net down'))));
    const d = w.document;
    const btn = d.querySelector('[data-more]');
    assert.ok(btn, 'no Load more button');
    btn.click();
    for (let i = 0; i < 5; i++) await tick();
    const msg = d.querySelector('[data-more-error]');
    assert.ok(msg && !msg.hidden && msg.textContent.trim().length > 10, 'no visible load-more error');
    assert.ok(/status|alert/.test(msg.getAttribute('role') || ''), 'message is not announced');
    assert.strictEqual(btn.disabled, false);
  });

  await check('full-ledger download follows next_after_id and saves every row in one file', async () => {
    const pages = { '': { rows: [row(1), row(2)], next_after_id: 2 }, 2: { rows: [row(3), row(4)], next_after_id: 4 }, 4: { rows: [row(5)], next_after_id: null } };
    const seen = [];
    const w = await page((url) => {
      if (!/\/ledger\/export/.test(url)) return ok(full)();
      const m = String(url).match(/after_id=(\d+)/); const k = m ? m[1] : '';
      seen.push(k);
      return ok(Object.assign({ label: 'not proven', freeze_point: 'T-60', as_of: full.as_of, digest: full.digest, snapshots: 5, page_size: 2 }, pages[k]))();
    });
    let saved = null;
    w.Blob = function (parts) { this.text = parts.join(''); };
    w.URL.createObjectURL = (b) => { saved = b; return 'blob:x'; };
    w.URL.revokeObjectURL = () => {};
    const link = w.document.querySelector('[data-export]');
    assert.ok(link && /full ledger/i.test(link.textContent), 'export control does not offer the full ledger');
    link.click();
    for (let i = 0; i < 10; i++) await tick();
    assert.deepStrictEqual(seen, ['', '2', '4'], 'did not walk every export page');
    assert.ok(saved, 'no file was saved');
    const out = JSON.parse(saved.text);
    assert.deepStrictEqual(out.rows.map((r) => r.id), [1, 2, 3, 4, 5]);
    assert.strictEqual(out.digest, full.digest); assert.strictEqual(out.snapshots, 5);
  });

  await check('re-review N2: a frozen-after-start row is labelled and headlines show with and without late rows', async () => {
    const late = JSON.parse(JSON.stringify(full));
    late.rows[1].frozen_after_start = true;
    late.counts.majority.frozen_after_start = 1;
    late.summary.majority_all_frozen_before_start = blk({ n: 2, w: 1, l: 1, roi_pct: -4.5 });
    late.summary.majority_last30d_frozen_before_start = blk({ n: 2, w: 1, l: 1, roi_pct: -4.5 });
    late.summary.minority_all_frozen_before_start = blk({ n: 1, w: 0, l: 1, roi_ci95_pct: null });
    const d = (await page(ok(late))).document;
    const tagged = [...d.querySelectorAll('[data-ledger-rows] tr')].filter((tr) => tr.querySelector('[data-late]'));
    assert.deepStrictEqual(tagged.map((tr) => tr.getAttribute('data-id')), ['8'], 'late row not labelled');
    assert.ok(/frozen after start/i.test(tagged[0].textContent));
    const both = d.querySelector('[data-before-start]');
    assert.ok(both, 'no headline cards without the late rows');
    assert.ok(/before start only/i.test(both.textContent) && /-4\.5%/.test(both.textContent), 'second headline row not labelled or wrong');
    assert.ok(/1 majority and 0 minority snapshots were frozen after/.test(d.getElementById('consensus-ledger').textContent));
    const clean = (await page(ok(full))).document;
    assert.ok(!clean.querySelector('[data-late]') && !clean.querySelector('[data-before-start]'), 'late UI shown with no late rows');
  });

  await check('r6 D-A1/D-A2: corrected and later run rows are marked not counted and the note gives both counts', async () => {
    const x = JSON.parse(JSON.stringify(full));
    x.rows[0].correction = 'not_majority'; x.rows[0].counted = false;
    x.rows[1].later_run = true; x.rows[1].counted = false;
    x.counts.corrected = { snapshots: 1 }; x.counts.later_run = { snapshots: 3 };
    const d = (await page(ok(x))).document;
    const tr = (id) => d.querySelector('[data-ledger-rows] tr[data-id="' + id + '"]');
    assert.ok(tr(9).querySelector('[data-corrected]') && /Corrected, not counted/.test(tr(9).textContent), 'corrected row not marked');
    assert.ok(tr(8).querySelector('[data-later-run]') && /Later run, not counted/.test(tr(8).textContent), 'later run row not marked');
    assert.ok(/Not counted in any record above: 1 corrected second majority side and 3 sides first frozen by a later run/.test(d.getElementById('consensus-ledger').textContent), 'not counted note missing');
    const clean = (await page(ok(full))).document;
    assert.ok(!clean.querySelector('[data-corrected]') && !clean.querySelector('[data-later-run]') && !/Not counted in any record/.test(clean.body.textContent), 'not counted UI shown with none');
  });

  await check('r7 D-T3: a row that is both corrected and later run (prod shape) shows both badges and is not counted', async () => {
    const x = JSON.parse(JSON.stringify(full));
    x.rows[0].correction = 'not_majority'; x.rows[0].later_run = true; x.rows[0].counted = false;
    x.counts.corrected = { snapshots: 1 }; x.counts.later_run = { snapshots: 0 };
    const d = (await page(ok(x))).document;
    const row = d.querySelector('[data-ledger-rows] tr[data-id="9"]');
    assert.ok(row.querySelector('[data-corrected]') && /Corrected, not counted/.test(row.textContent), 'corrected badge missing');
    assert.ok(row.querySelector('[data-later-run]') && /Later run, not counted/.test(row.textContent), 'later run badge missing');
    assert.ok(/1 corrected second majority side and 0 sides first frozen by a later run/.test(d.getElementById('consensus-ledger').textContent), 'note counts wrong');
  });

  await check('r7 D-U2b: a run recomputed under a newer method shows a visible notice naming both methods; a current run shows none', async () => {
    const x = JSON.parse(JSON.stringify(full));
    x.method = { code_version: 'consensus_summary_20261130r6_v2', published_code_version: 'consensus_summary_20261130r5_v2', published_digest: 'ab'.repeat(32), recomputed: true,
      notice: 'This run was first published under method consensus_summary_20261130r5_v2. It is shown as recomputed under the current method consensus_summary_20261130r6_v2, so its counts and digest differ from what was published at that time (published digest ' + 'ab'.repeat(32) + ').' };
    const d = (await page(ok(x))).document;
    const n = d.querySelector('[data-method-notice]');
    assert.ok(n && !n.hidden, 'no notice');
    assert.ok(/Recomputed/.test(n.textContent) && /r5_v2/.test(n.textContent) && /r6_v2/.test(n.textContent) && /published digest abab/.test(n.textContent), 'notice text: ' + (n && n.textContent));
    const y = JSON.parse(JSON.stringify(full)); y.method = { code_version: 'consensus_summary_20261130r6_v2', recomputed: false };
    assert.ok(!(await page(ok(y))).document.querySelector('[data-method-notice]'), 'notice on a current run');
    assert.ok(!(await page(ok(full))).document.querySelector('[data-method-notice]'), 'notice with no method field');
  });

  await check('r7 copy: methodology discloses the recompute notice and the cancelled or postponed hold', async () => {
    const m = html.match(/id="consensus-methodology"[\s\S]*?<\/ol>/)[0].replace(/\s+/g, ' ');
    assert.ok(/as long as the counting method has not changed/.test(m) && /shown recomputed under the current method, with a notice/.test(m), 'recompute not disclosed'); // D-U2b
    assert.ok(/cancelled or postponed and never played is held until 14 days after that game's start/.test(m), 'cancelled hold not disclosed'); // D-A3b
  });

  await check('round 4 D7: minority-only late snapshots still get the note and the second card row', async () => {
    const late = JSON.parse(JSON.stringify(full));
    late.rows[1].frozen_after_start = true;
    late.counts.majority.frozen_after_start = 0;
    late.counts.minority = Object.assign({}, late.counts.minority || late.counts.majority, { frozen_after_start: 2 });
    late.summary.majority_all_frozen_before_start = blk({ n: 2, w: 1, l: 1, roi_pct: -4.5 });
    late.summary.majority_last30d_frozen_before_start = blk({ n: 2, w: 1, l: 1, roi_pct: -4.5 });
    late.summary.minority_all_frozen_before_start = blk({ n: 1, w: 0, l: 1, roi_ci95_pct: null });
    const d = (await page(ok(late))).document;
    assert.ok(d.querySelector('[data-before-start]'), 'second card row hidden when only minority rows are late');
    assert.ok(/0 majority and 2 minority snapshots were frozen after/.test(d.getElementById('consensus-ledger').textContent), 'late note missing');
  });

  await check('re-review N6: CI wholly below zero says losing, spans says not proven, the note follows ci_position', async () => {
    const neg = JSON.parse(JSON.stringify(full));
    neg.summary.majority_all = blk({ roi_pct: -30, roi_ci95_pct: [-45.2, -12.1], ci_spans_zero: false, ci_position: 'below' });
    neg.summary.majority_last30d = blk({ ci_position: 'spans' });
    const cards = [...(await page(ok(neg))).document.querySelectorAll('.cl-stat')].map((c) => c.textContent);
    assert.ok(/below zero/i.test(cards[0]) && !/clears zero/i.test(cards[0]), 'below-zero CI card: ' + cards[0]);
    assert.ok(/spans zero/i.test(cards[1]), 'spans card: ' + cards[1]);
  });

  await check('re-review: methodology states the real reproducibility guarantee and the late-freeze labelling', async () => {
    const m = html.match(/id="consensus-methodology"[\s\S]*?<\/ol>/)[0].replace(/\s+/g, ' ');
    assert.ok(!/can only be written before its game starts/.test(m), 'still claims every snapshot predates its game');
    assert.ok(/Frozen after start/.test(m) && /with and without/.test(m), 'late-freeze handling not described');
    assert.ok(/names the run it comes from/.test(m) && /same rows and the same digest/.test(m), 'guarantee not stated'); // round 5 (D5): a non published as_of is redirected to the run it names
    assert.ok(/1,000 rows/.test(m) && !/5,000 rows/.test(m), 'page size wrong'); // round 4 (D2)
    assert.ok(/redirected to the newest published run/.test(m), 'as of redirect not described'); // round 5 (D5)
    assert.ok(!/rounded down/.test(m), 'old rounding copy still present'); // round 5 (D5)
    assert.ok(/kept for 3 days/.test(m) && /first run of each hour is kept/.test(m), 'retention not described'); // round 5 (D5)
    assert.ok(/marked not gradable stays held until its moved game starts, or for 14 days when no TMR game is found/.test(m), 'not gradable hold not described'); // round 5 (D2), r6 (D-A3)
    assert.ok(/marked Later run and not counted/.test(m), 'later run sides not described'); // r6 (D-A2)
    assert.ok(/marked as a correction and not counted/.test(m), 'correction not described'); // r6 (D-A1)
    assert.ok(!/two tables that reject/.test(m) && /administrator could still remove a trigger/.test(m), 'insert only overclaimed'); // round 4 (D6)
    assert.ok(!/only written before their game starts/.test(m), 'still claims every snapshot is written before its start');
    assert.ok(!/[–—]/.test(m) && !/ - /.test(m), 'dash in the methodology copy');
  });

  await check('API down: the whole ledger section (heading included) is hidden', async () => {
    const w = await page(down);
    const s = w.document.getElementById('consensus-ledger');
    assert.strictEqual(s.getAttribute('data-state'), 'error');
    assert.strictEqual(s.hidden, true, 'section still visible with its heading');
  });

  console.log('consensus-ledger-dom-test: ' + (failed ? failed + ' failed' : 'all passed'));
  process.exit(failed ? 1 : 0);
})();
