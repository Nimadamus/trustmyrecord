#!/usr/bin/env python3
"""Unit tests for duplicate final-score title disambiguation in scripts/motd_finals.py."""
import datetime as dt
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import motd_finals as mf


def test_unique_final_keeps_clean_title():
    f = {"away": "Braves", "home": "Marlins", "away_score": 3, "home_score": 0}
    start = dt.datetime(2026, 8, 15, 23, 10, tzinfo=dt.timezone.utc)
    assert mf.final_line(f, start=start, disambiguate=False) == "Braves vs. Marlins Final Score: 3-0"


def test_colliding_final_appends_game_date():
    finals = {
        "brewers-cubs-big-bats-meet-big-arms": {"away": "Brewers", "home": "Cubs", "away_score": 3, "home_score": 17},
        "brewers-cubs-two-aces-on-deck": {"away": "Brewers", "home": "Cubs", "away_score": 3, "home_score": 17},
        "unique-game": {"away": "Braves", "home": "Marlins", "away_score": 3, "home_score": 0},
    }
    collisions = mf.colliding_final_keys(finals)
    assert "Brewers vs. Cubs Final Score: 3-17" in collisions
    assert "Braves vs. Marlins Final Score: 3-0" not in collisions

    d1 = dt.datetime(2026, 6, 12, 18, 20, tzinfo=dt.timezone.utc)
    d2 = dt.datetime(2026, 8, 19, 18, 20, tzinfo=dt.timezone.utc)
    t1 = mf.final_line(finals["brewers-cubs-big-bats-meet-big-arms"], start=d1, disambiguate=True)
    t2 = mf.final_line(finals["brewers-cubs-two-aces-on-deck"], start=d2, disambiguate=True)
    assert t1 == "Brewers vs. Cubs Final Score: 3-17 (Jun 12, 2026)", t1
    assert t2 == "Brewers vs. Cubs Final Score: 3-17 (Aug 19, 2026)", t2
    assert t1 != t2

    html_in = '<head><title>Old</title></head><body><h1 class="ed-title">Old</h1></body>'
    html_out = mf.apply(html_in, finals["brewers-cubs-big-bats-meet-big-arms"], start=d1, disambiguate=True)
    assert "<title>Brewers vs. Cubs Final Score: 3-17 (Jun 12, 2026)</title>" in html_out
    assert '<h1 class="ed-title">Brewers vs. Cubs Final Score: 3-17 (Jun 12, 2026)</h1>' in html_out


if __name__ == "__main__":
    test_unique_final_keeps_clean_title()
    test_colliding_final_appends_game_date()
    print("ALL MOTD FINALS UNIQUE TITLE TESTS PASSED")
