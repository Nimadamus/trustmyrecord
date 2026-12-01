/**
 * CONSENSUS_LEDGER_20261130 (W-09/W-22) -- /consensus/ publishes the live T-60 consensus
 * snapshot ledger from /api/consensus/ledger, labelled "not proven", with sample sizes and a
 * methodology section. SEO freeze: title, canonical and robots stay exactly as they were.
 * Fails on the page before 20261130, which was static and fetched no data.
 *
 *   node tests/consensus-ledger-page-test.js
 * Headless desktop + 390px check: tests/consensus-ledger-headless.cjs (needs a local API).
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'consensus', 'index.html'), 'utf8');
const jsPath = path.join(root, 'static', 'js', 'consensus-ledger.js');
const js = fs.existsSync(jsPath) ? fs.readFileSync(jsPath, 'utf8') : '';

let failed = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS  ' + name); } catch (e) { failed++; console.log('  FAIL  ' + name + '\n        ' + e.message); }
}

check('SEO freeze: title, canonical and robots unchanged', () => {
  assert.ok(html.includes('<title>Consensus Picks | Compare Verified Sports Picks | TrustMyRecord</title>'));
  assert.ok(html.includes('<link rel="canonical" href="https://trustmyrecord.com/consensus/">'));
  assert.ok(!/<meta[^>]+name="robots"[^>]+noindex/i.test(html));
  assert.strictEqual((html.match(/<h1[\s>]/g) || []).length, 1, 'one H1');
});

check('page has the ledger section and loads the ledger script', () => {
  assert.ok(/id="consensus-ledger"/.test(html), 'no #consensus-ledger section');
  assert.ok(/data-ledger-body/.test(html) && /data-ledger-live/.test(html));
  assert.ok(/<script[^>]+src="\/static\/js\/consensus-ledger\.js[^"]*"/.test(html), 'script not loaded');
  assert.ok(js.length > 0, 'static/js/consensus-ledger.js missing');
});

check('script fetches the public ledger API and resolves the site API base', () => {
  assert.ok(js.includes("'/consensus/ledger?limit=20'"), 'ledger fetch missing');
  assert.ok(js.includes('/consensus/ledger/export?as_of='), 'export link missing');
  assert.ok(js.includes('CONFIG.api.baseUrl') && js.includes('https://api.trustmyrecord.com/api'));
  assert.ok(!/external-picks\/consensus/.test(js), 'must not read the empty external_picks consensus');
});

check('"Not proven" label, n, ROI and 95% CI are rendered from the response', () => {
  assert.ok(/Not proven/.test(js));
  assert.ok(/n = /.test(js) && /95% CI/.test(js) && /roi_ci95_pct/.test(js));
  assert.ok(/majority_last30d/.test(js), 'last 30 days split missing');
  assert.ok(/by_league/.test(js) && /by_market/.test(js) && /snapshot_hash/.test(js) && /digest/.test(js));
});

check('esc() escapes API text before it reaches innerHTML', () => {
  const m = js.match(/function esc\(v\) \{[\s\S]*?\n  \}/);
  assert.ok(m, 'esc() missing');
  const esc = new Function(m[0] + '; return esc;')();
  assert.strictEqual(esc('<img src=x onerror="a">&\''),'&lt;img src=x onerror=&quot;a&quot;&gt;&amp;&#39;');
  assert.ok(/esc\(r\.game\)|esc\(\(r\.league/.test(js), 'team names not escaped');
});

check('methodology covers T-60 freeze, insert only, grading, -110 and why it is not proven', () => {
  const m = html.slice(html.indexOf('id="consensus-methodology"'));
  assert.ok(html.includes('id="consensus-methodology"'));
  for (const w of ['T-60 freeze', 'Insert only', 'Grading', '-110', 'SHA-256', 'Not proven', '95% confidence interval']) assert.ok(m.includes(w), 'missing: ' + w);
});

check('an unavailable API hides the live module silently (no internal disclaimer)', () => {
  assert.ok(/live\.hidden = true/.test(js));
  assert.ok(!/could not be loaded|database|try again/i.test(js));
});

console.log('consensus-ledger-page-test: ' + (failed ? failed + ' failed' : 'all passed'));
process.exit(failed ? 1 : 0);
