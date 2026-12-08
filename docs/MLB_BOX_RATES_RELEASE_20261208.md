# MLB box score release, December 2026

What changes: for games between two current clubs the plate appearance engine reads player
rates, starter length, platoon effects and an expected total from a daily table
(`static/data/mlb-rates.json`, built by `scripts/build_mlb_rates.cjs` through
`.github/workflows/mlb-rates-daily.yml`). The winner formula is unchanged. Without the table,
or with a historical club, the engine plays its previous game: same scores, with the two play log
fixes under "Play by play". No sportsbook price is read.

**This is not a proven improvement in winner prediction.** On 3,786 regular season games
(April 2, 2025 to September 27, 2026, retrospective replay) the new engine called 56.8% of winners, the previous
engine 56.4%: +0.42 points, 95% interval -0.43 to +1.26. 2026 alone was better (56.1% against
54.7%), 2025 alone was lower (57.6% against 58.2%). Binned calibration error over both seasons
was worse (.0201 against .0165). Total runs error was not proven better (3.54 against 3.56)
and the closing total was closer (3.48). 2025 and 2026 had been looked at with other settings
before this replay, so games played after release are the final judge.

## What did improve (613 games, April 2, 2025 to September 26, 2026, mean absolute error)

| | previous | new |
|---|---|---|
| team runs | 2.516 | 2.478 |
| team hits | 2.729 | 2.680 |
| team home runs | .894 | .871 |
| batter total bases | 1.385 | 1.368 |
| starter outs | 2.805 | 2.698 |
| starter strikeouts | 1.800 | 1.762 |
| starter pitches | 10.23 | 9.61 |

Batter strikeouts and starter home runs allowed were not proven better.

## Realism gate, 12,000 games: one failed run, one passed run

`tests/mlb-simulator-realism-aggregate.js` allows zero invalid games. The first run on the new engine
**failed**. It
had **one**: "mixed #3503 Kansas City Royals at 2001 Seattle Mariners: home runs exceed hits by 7"
(home team runs; the limit is 6). The rule was not relaxed. The other aggregate checks passed
with only that assertion skipped in a scratch copy. That game has a historical club, which does
not use the new table: with seed and clock fixed, 100 of 100 historical club games, #3503's
index included, were identical on the old and new engine (checked before the two play log fixes below, which change no score). The full gate was not run on the old engine alone.

A fresh full run on the release engine (December 8, 2026, same table and settings, unseeded, rule unchanged)
**passed**: 12,000 games in 24 parts, 0 invalid, 8.94 runs a game against 9.04 expected, highest team
score 24, highest combined score 32. A pass does not remove the first failure: that kind of game is rare
and can come up again.

In games between current clubs, runs above hits by 7 or more came up in about 4 of 147,120 simulated team games,
1 before. Real games: 0 of 9,892 team games in the comparison set.

## Regression: extreme relief outings

Relievers with 3 outs or fewer who allow 5 or more hits:

| | share of such outings |
|---|---|
| real seasons 2022 to 2026 | .47% to .65% |
| previous engine | 80 of 125,636 (.064%) |
| new engine, research build | 35 of 123,746 (.028%) |
| new engine, release build | 38 of 138,918 (.027%) |

The release build was run on the same 613 matchups, 40 games each, with the December 2026 table. The previous engine already had far too few; the new one has fewer still. Bullpen realism is
queued after the lineup projection and injury data. See `mlb-simulator-bullpen-realism.md`.

## Winter games

A starter's length depends on days of rest. Out of season every starter has had a long layoff, so his
expected outing is about one out shorter than in season.

## Play by play

On the table path the wording follows what the engine decided: a force out names the base and
carries `result.force`, a runner doubled off comes on a ball in the air, a sacrifice fly goes to
the outfield. Games without the table keep the previous wording.

Every game, with or without the table: runners still on base when a walk off run scores stay in the
play log and count as left on base. In 3,000 simulated games without the table the home club's left
on base count changed in 16.

Also every game: on a home run or triple the runner from third now scores
first, then second, then first. The previous order could name the wrong losing pitcher. In 3,000
simulated games on the table that changed the losing pitcher in 17 and, on walk off triples, the
runner credited with the run in 1 and a pitcher's earned runs in 1. In 3,000 without the table the
counts were 18, 2 and 1. No score changed.

## Replaying an archived run

A game depends on the rate table and, through the starters' days of rest, on the day it was played.
The archive keeps both dates with the other model inputs (`__rateTable`, `__rateDay`). It now
also keeps the other inputs a replay needs and did not have: recent bullpen work, last season's
player and club lines (only the numbers the engine reads) and the postseason setting. Runs archived
before this release are not changed and may still not replay.

## Turning it off

Revert the release commit. Saved predictions and past simulation records are not touched by
the release or by a revert.
