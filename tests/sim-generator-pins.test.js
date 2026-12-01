'use strict';
// MEMBER_FIX2_20261201: the sim page generators must compute asset pins at build time,
// never carry hand typed ?v= stamps or hashed DS file names that go stale.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const GENERATORS = ['scripts/build_sim_matchup_pages.js', 'scripts/build_sim_team_pages.js'];

for (const rel of GENERATORS) {
  test(rel + ' has no hard coded pins for repinned assets', () => {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const stale = src.match(/tmr-(linkhub|analytics|sim-arena)\.(css|js)\?v=[0-9a-f]{12}|tmr-ds(-nav)?\.[0-9a-f]{12}\.(css|js)/g) || [];
    assert.deepStrictEqual(stale, []);
    assert.ok(src.includes("require('./sim-pins.js')"), 'uses scripts/sim-pins.js');
    assert.ok(!src.includes("createHash('md5')"), 'pins use sha256 like version_static_refs');
  });
}

test('sim-pins matches version_static_refs and ds-assets.json', () => {
  const PINS = require(path.join(ROOT, 'scripts', 'sim-pins.js'));
  for (const rel of ['static/css/tmr-linkhub.css', 'static/js/tmr-linkhub.js', 'static/js/tmr-analytics.js', 'static/css/tmr-sim-arena.css']) {
    const tag = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, rel))).digest('hex').slice(0, 12);
    assert.strictEqual(PINS.pinned(rel), '/' + rel + '?v=' + tag);
  }
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'static', 'ds-assets.json'), 'utf8'));
  assert.strictEqual(PINS.dsAsset('static/css/tmr-ds.css'), m['static/css/tmr-ds.css']);
  assert.strictEqual(PINS.dsAsset('static/js/tmr-ds-nav.js'), m['static/js/tmr-ds-nav.js']);
  assert.ok(fs.existsSync(path.join(ROOT, PINS.dsAsset('static/js/tmr-ds-nav.js').slice(1))));
});
