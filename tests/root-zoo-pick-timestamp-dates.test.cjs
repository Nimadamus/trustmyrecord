#!/usr/bin/env node
'use strict';
/**
 * ROOT_ZOO_PICK_TIMESTAMP_DATES_20261229
 *
 * Regression test for the Dec 28-29, 2026 Root Zoo timestamp display bug:
 * Picks locked on Dec 28 evening (2026-12-29T03:11:45Z = Dec 28, 7:11 PM PST)
 * and graded on Dec 29 afternoon (2026-12-29T21:20:38Z = Dec 29, 1:20 PM PST)
 * rendered as `Locked Dec 28, 7:11 PM · Graded 1:20 PM` (omitting `Dec 29`
 * because `clock()` omitted month/day for "today"), making lock times visually
 * appear later than grading times.
 *
 * Verifies that `pickTimes` in `root-zoo/zoo.js` always requests calendar dates
 * (`withDay = true`) on both `locked_at` and `graded_at`.
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const zooPath = path.join(__dirname, '..', 'root-zoo', 'zoo.js');
const src = fs.readFileSync(zooPath, 'utf8');

const match = src.match(/const pickTimes\s*=\s*p\s*=>[^\n;]+/);
assert.ok(match, 'pickTimes helper must exist in root-zoo/zoo.js');
const line = match[0];

assert.ok(
  line.includes('clock(p.locked_at,true)') || line.includes('clock(p.locked_at, true)'),
  `pickTimes must pass withDay=true for locked_at (got: ${line})`
);
assert.ok(
  line.includes('clock(p.graded_at,true)') || line.includes('clock(p.graded_at, true)'),
  `pickTimes must pass withDay=true for graded_at (got: ${line})`
);

// Also simulate clock(..., true) on Pick #15802 (locked Dec 28 7:11 PM PST, graded Dec 29 1:20 PM PST)
const fmt = (iso) => new Date(iso).toLocaleString('en-US', {
  timeZone: 'America/Los_Angeles',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});
const lockedStr = fmt('2026-12-29T03:11:45.243118+00:00');
const gradedStr = fmt('2026-12-29T21:20:38.850275+00:00');
assert.ok(lockedStr.includes('Dec 28'), `Expected Dec 28 in ${lockedStr}`);
assert.ok(gradedStr.includes('Dec 29'), `Expected Dec 29 in ${gradedStr}`);

console.log('root-zoo-pick-timestamp-dates.test.cjs: PASS');
