# MLB projected lineup (staged 2026-12-09, not deployed)

When MLB has not posted a club's lineup, the engine now tries a model nine before the carried-forward last game.
Hierarchy: posted/confirmed today, then this projected nine, then last game's nine, then the usual-usage table, then roster order.
The projected nine goes through the same active roster and injured list checks as any carried-forward lineup (a man who is out is replaced).

Evidence (walk-forward, frozen config, measured before this work; production model is refit on all 2021-2026 rows):
- Right of nine (hitters right out of the nine picked): 2025 6.858 to 7.717, 2026 6.830 to 7.740 versus last-game lineup.
- Batting place error: 2025 .612 to .575, 2026 .676 to .631.

Injuries: the model reads each man's roster-move state (placed on IL, optioned, activated, recalled) through the day before the game.
Bullpen is separate: see the bullpen notes in sim_mission_1206/CURRENT_STATE.md.

Parts: scripts/build_mlb_projected_lineups.js (builder), scripts/lib/* (JS port, bit identical to python on 6,206 sampled 2025 rows),
scripts/data/mlb-lineup-model.json (trees), scripts/mlb_lineup_hist_state.json (cached box starts), workflow mlb-projected-lineups.yml (staged).
Refit: run sim_mission_1206/mlb/lineup/prod/export.py at the start of each season and monthly, copy model.json here.
Engine tests: tests/mlb-projected-lineup-test.js, tests/mlb-projected-lineup-builder-test.js.
