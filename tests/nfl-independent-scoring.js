'use strict';
const assert = require('node:assert/strict');
const s = require('../nfl-simulator/accuracy-public.json').served;
const ids = new Set();
for (const g of s.games) {
  assert.ok(g.game_id && !ids.has(g.game_id) && g.home && g.away && g.home !== g.away);
  assert.ok(Number.isFinite(g.minutes_before_kickoff) && g.minutes_before_kickoff >= 0);
  ids.add(g.game_id);
}
assert.equal(ids.size, s.graded_games);
const pairs = s.games.filter(g => g.market_home_win_prob != null);
for (const [field, published] of [['home_win_prob',s.model_same_games],['market_home_win_prob',s.market_same_games]]) {
  let score=0, loss=0, decisions=0, hits=0;
  for (const g of pairs) {
    const p=g[field];
    assert.ok(Number.isFinite(p) && p>0 && p<1);
    const result=Math.sign(g.final.home-g.final.away);
    const y=(1+result)/2;
    score+=(y-p)**2;
    loss-=y*Math.log(p)+(1-y)*Math.log1p(-p);
    if (result && p!==.5) {
      decisions++;
      if(Math.sign(p-.5)===result) hits++;
    }
  }
  assert.equal(pairs.length,published.games);
  assert.equal(decisions,published.winner_n);
  // Public probabilities and aggregates are each rounded to four decimals.
  assert.ok(Math.abs(score/pairs.length-published.brier)<.00015);
  assert.ok(Math.abs(loss/pairs.length-published.log_loss)<.0002);
  assert.ok(Math.abs(hits/decisions-published.winner_accuracy)<.000051);
  console.log(field,pairs.length,score/pairs.length,loss/pairs.length,hits,decisions);
}
