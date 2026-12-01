#!/usr/bin/env node
// LEADERBOARDS_CI_20261130 (w13 round 6, D3). No network.
// The leaderboard card-layout, responsive, rank-move a11y and methodology tests must run
// from an npm script, and the regression CI workflow must run that script, so N1/N2/D1/D2
// style layout regressions cannot ship silently.
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const script = (pkg.scripts || {})['test:leaderboards'] || '';
assert.ok(script, 'D3: package.json has a test:leaderboards script');
for (const t of ['leaderboards-card-layout-test.py', 'leaderboards-responsive-test.js',
                 'leaderboards-rank-move-a11y-test.js', 'leaderboards-methodology-test.js']) {
  assert.ok(script.includes('tests/' + t), 'D3: test:leaderboards runs ' + t);
  assert.ok(fs.existsSync(path.join(root, 'tests', t)), 'D3: ' + t + ' exists');
}
const wf = fs.readFileSync(path.join(root, '.github', 'workflows', 'sportsbook-regression.yml'), 'utf8');
const job = wf.slice(wf.indexOf('\n  leaderboards-guards:'));
assert.ok(wf.includes('\n  leaderboards-guards:'), 'D3: CI has a leaderboards-guards job');
const body = job.slice(0, job.slice(1).search(/\n  [a-z][a-z0-9-]*:\n/) + 1 || undefined);
assert.match(body, /run: npm run test:leaderboards/, 'D3: CI job runs npm run test:leaderboards');
assert.match(body, /playwright install[^\n]*chromium/, 'D3: CI job installs Chromium for the layout test');
assert.ok(!/continue-on-error/.test(body), 'D3: leaderboard tests are not quarantined');
console.log('leaderboards-ci-wiring-test: OK');
