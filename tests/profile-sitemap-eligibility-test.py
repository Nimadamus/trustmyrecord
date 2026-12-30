#!/usr/bin/env python3
"""Regression tests for AP-4 automatic sitemap restoration:
1. build_profile_pages.regen_sitemap() automatically restores a previously removed
   /u/<username>/ profile to sitemap.xml once it crosses GRADED_MIN (25 graded picks),
   without duplicating any existing URL.
2. tennis_game_files.restore_valuable_tennis_to_sitemap() keeps thin 31-word stubs
   out of sitemap.xml and automatically restores them once enriched with real content.
"""
import os
import sys
import tempfile
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))

import build_profile_pages as bpp
import tennis_game_files as tgf


class SitemapAutoRestoreTests(unittest.TestCase):
    def test_profile_auto_restores_without_duplicates(self):
        with tempfile.TemporaryDirectory() as td:
            sm = os.path.join(td, "sitemap.xml")
            with open(sm, "w", encoding="utf-8", newline="\n") as f:
                f.write(
                    '<?xml version="1.0" encoding="UTF-8"?>\n'
                    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                    '  <url><loc>https://trustmyrecord.com/</loc></url>\n'
                    '  <url><loc>https://trustmyrecord.com/u/11space/</loc></url>\n'
                    '  <!-- BEGIN_PROFILE_URLS -->\n'
                    '  <url><loc>https://trustmyrecord.com/u/BetLegend/</loc><changefreq>daily</changefreq><priority>0.6</priority></url>\n'
                    '  <!-- END_PROFILE_URLS -->\n'
                    '</urlset>\n'
                )
            orig = bpp.SITEMAP
            try:
                bpp.SITEMAP = sm
                bpp.regen_sitemap(["11space", "BetLegend", "AIGENERATED"])
                with open(sm, encoding="utf-8") as fh:
                    xml = fh.read()
            finally:
                bpp.SITEMAP = orig

            self.assertEqual(xml.count("<loc>https://trustmyrecord.com/u/AIGENERATED/</loc>"), 1)
            self.assertEqual(xml.count("<loc>https://trustmyrecord.com/u/BetLegend/</loc>"), 1)
            self.assertEqual(xml.count("<loc>https://trustmyrecord.com/u/11space/</loc>"), 1)

    def test_tennis_auto_restores_only_when_valuable(self):
        with tempfile.TemporaryDirectory() as td:
            sm = os.path.join(td, "sitemap.xml")
            with open(sm, "w", encoding="utf-8", newline="\n") as f:
                f.write(
                    '<?xml version="1.0" encoding="UTF-8"?>\n'
                    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                    '  <url><loc>https://trustmyrecord.com/tennis/</loc></url>\n'
                    '</urlset>\n'
                )
            thin_dir = os.path.join(td, "tennis", "thin-stub")
            rich_dir = os.path.join(td, "tennis", "rich-match")
            os.makedirs(thin_dir, exist_ok=True)
            os.makedirs(rich_dir, exist_ok=True)
            with open(os.path.join(thin_dir, "index.html"), "w", encoding="utf-8") as f:
                f.write(
                    '<html><head><link rel="canonical" href="https://trustmyrecord.com/tennis/thin-stub/"></head>'
                    '<body><h1>A vs B</h1><p>A plays B.</p></body></html>'
                )
            with open(os.path.join(rich_dir, "index.html"), "w", encoding="utf-8") as f:
                f.write(
                    '<html><head><link rel="canonical" href="https://trustmyrecord.com/tennis/rich-match/"></head>'
                    '<body><h1>C vs D</h1><p>' + ("analysis " * 120) + '</p></body></html>'
                )

            added = tgf.restore_valuable_tennis_to_sitemap(td)
            self.assertEqual(added, 1)
            with open(sm, encoding="utf-8") as fh:
                xml = fh.read()
            self.assertIn("<loc>https://trustmyrecord.com/tennis/rich-match/</loc>", xml)
            self.assertNotIn("<loc>https://trustmyrecord.com/tennis/thin-stub/</loc>", xml)


if __name__ == "__main__":
    unittest.main()
