'use strict';
const assert = require('node:assert/strict');
const { cumulative, baseName, playerFields } = require('../mlb-the-show-stat-league/show-totals');
const fixtures = require('./showWilliams.json');

function game(game_id, pitching, batting = [], pitcher_info = '') {
  return { game_id, home_tag: 'member', away_tag: 'other', my_tag: 'member', pitcher_info,
    box: { teams: [{ side: 'home', pitching, batting }] } };
}

// Historical TMR box lines. Two non-decisions have only a season record in
// the original log. Do not pass the expected player name to the aggregator.
const rows = fixtures.map(([id, view, side, name, , ip, h, r, er, bb, so, info]) => {
  const row = game(id, [{ name, ip, h, r, er, bb, so }], [], info);
  row.box.teams[0].side = side;
  row.my_tag = (view === 'mine') === (side === 'home') ? 'member' : 'other';
  return row;
});
const before = JSON.stringify(rows);
const totals = cumulative([...rows, ...rows]);
assert.equal(JSON.stringify(rows), before);
assert.equal(totals.games_with_box, 20);
for (const [side, expected] of Object.entries({
  mine: [[11,5,4,'55.0',39,23,0,73,3.76,0.71], [5,1,4,'10.1',18,16,2,7,13.94,1.94]],
  against: [[3,1,2,'14.2',10,3,1,25,1.84,0.75], [1,1,0,'7.0',1,0,3,16,0,0.57]]
})) {
  assert.deepEqual(totals[side].pitching.map(p => [p.g,p.w,p.l,p.ip,p.h,p.er,p.bb,p.so,p.era,p.whip]), expected);
}
assert.equal(totals.mine.pitching[0].name, 'Smokey Joe Williams');
assert.equal(totals.against.pitching[0].name, 'Gavin Williams');
for (const [i, row] of rows.entries()) {
  const result = cumulative([row]);
  assert.equal(result[fixtures[i][1]].pitching[0].name, fixtures[i][4]);
}
assert.equal(baseName('a-Crow-Armstrong, PH-CF'), 'Crow-Armstrong');
assert.deepEqual(playerFields({ p_idx: 433, p_inx: 526, player_id: '0' }), {});
const line = (id, ip) => ({ player_id: id, name: 'Williams', ip, er: 1, bb: 1 });
const result = cumulative([
  game(1, [line(1,'0.2'),line(2,'0.0')], [{name:'Crow-Armstrong, CF',ab:1,h:1}]),
  game(2, [line(1,'0.2')], [{name:'1-Crow-Armstrong, PR',ab:5,h:1}]),
  game(3, [line(null,'1.0')], [{name:'Jones, DH',ab:0}]),
  game(4, [line(null,'1.0')], [{name:'Jones, DH',ab:0}])
]).mine;
assert.equal(result.pitching.length, 4);
assert.equal(result.pitching[0].ip, '1.1');
assert.equal(result.pitching[0].era, 13.5);
assert.equal(result.pitching[0].whip, 1.5);
assert.equal(result.pitching[3].era, null);
assert.equal(result.pitching[3].whip, null);
assert.equal(result.batting[0].avg, .333);
assert.equal(result.batting.length, 3);
assert.equal(result.batting[1].avg, null);
console.log('Show totals regression checks passed');

// Verify the published compact lines against all twenty original appearances.
const boxes = require('../mlb-the-show-stat-league/show-boxes-20261230.json');
for (const [i, row] of rows.entries()) {
  const side = fixtures[i][2];
  const box = {teams:[{side,...boxes[row.game_id][side]}]};
  const result = cumulative([{...row,box}])[fixtures[i][1]].pitching;
  const expected = cumulative([row])[fixtures[i][1]].pitching[0];
  assert.deepEqual(result.find(p => p.name === expected.name), expected);
}
