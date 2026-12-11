// PERIOD_LABELS_20261210: every period wager must show its period (pick 14133 showed "Vikings -1.5" for a 2nd Half spread).
const assert = require('assert'); const fs = require('fs'); const vm = require('vm');
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname + '/../static/js/tmr-market-labels.js', 'utf8'), ctx);
const L = ctx.window.TMR_MARKET_LABELS;
const s = (t, m, k) => L.withSegment(t, m, k, { short: true }), f = (t, m, k) => L.withSegment(t, m, k);
assert.strictEqual(s('Vikings -1.5', 'second_half_spreads', 'americanfootball_nfl'), '2H Vikings -1.5');
assert.strictEqual(f('Vikings -1.5', 'second_half_spreads', 'americanfootball_nfl'), 'Vikings -1.5 (2nd Half)');
assert.strictEqual(s('Lakers -2', 'first_half_spreads', 'basketball_nba'), '1H Lakers -2');
assert.strictEqual(s('Yankees ML', 'f5_h2h', 'baseball_mlb'), 'F5 Yankees ML');
assert.strictEqual(s('Over 1.5', 'period_1_totals', 'icehockey_nhl'), 'P1 Over 1.5');
assert.strictEqual(s('Chiefs -3', 'period_1_spreads', 'americanfootball_nfl'), 'Q1 Chiefs -3');
assert.strictEqual(s('Lakers 1H -2', 'first_half_spreads', 'basketball_nba'), 'Lakers 1H -2');
for (const m of ['spreads', 'h2h', 'totals', 'h2h_3_way', 'player_receptions']) assert.strictEqual(s('X -1', m, 'americanfootball_nfl'), 'X -1');
console.log('market-segment-label-test: OK');
