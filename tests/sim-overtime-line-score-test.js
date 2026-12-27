'use strict';
/* An overtime game keeps its line score when only one team scored in overtime. */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../static/js/tmr-sim-broadcast.js'), 'utf8').replace(/\r\n/g, '\n');
const body = src.match(/  function gameCols\([\s\S]*?\n  }\n/)[0];
const make = (sport) => new Function('SPORT', body + 'return gameCols;')(sport);
const row = (c, side) => c.map((x) => x[side]).join(' ');

let c = make('nfl')({ away: [7, 10, 3, 7, 3], home: [7, 7, 3, 10] }, { away: 30, home: 27, ot: true });
assert.strictEqual(row(c, 'h'), '1 2 3 4 OT T');
assert.strictEqual(row(c, 'away'), '7 10 3 7 3 30');
assert.strictEqual(row(c, 'home'), '7 7 3 10 0 27');

c = make('nfl')({ away: [7, 3, 3, 7], home: [7, 3, 3, 7] }, { away: 20, home: 20, ot: true });
assert.strictEqual(row(c, 'h'), '1 2 3 4 OT T', 'a scoreless overtime still shows');

c = make('nfl')({ away: [7, 3, 3, 7], home: [0, 3, 3, 7] }, { away: 20, home: 13, ot: false });
assert.strictEqual(row(c, 'h'), '1 2 3 4 T');

c = make('nhl')({ away: [0, 1, 0, 1], home: [0, 1, 0] }, { away: 2, home: 1 });
assert.strictEqual(row(c, 'h'), '1 2 3 OT T');
assert.strictEqual(row(c, 'home'), '0 1 0 0 1');

c = make('nba')({ away: [25, 25, 25, 25, 10, 9], home: [25, 25, 25, 25, 10, 5] }, { away: 119, home: 115, ot: true });
assert.strictEqual(row(c, 'h'), '1 2 3 4 OT1 OT2 T');
console.log('sim-overtime-line-score: PASS');
