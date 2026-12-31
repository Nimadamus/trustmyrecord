"""Offline publisher integration tests. All pushes target a disposable local bare repo."""
import hashlib
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
import publish_checked as guard


def write(name, data):
    p = Path(name)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(data, encoding="utf-8")


def commit():
    guard.git('add', '-A')
    guard.git('commit', '-qm', 'generated [skip ci]')
    return guard.git('rev-parse', 'HEAD').decode().strip()


class Publisher(unittest.TestCase):
    def setUp(self):
        ref = patch.dict(os.environ, {'GITHUB_REF':'refs/heads/main'})
        ref.start()
        self.addCleanup(ref.stop)
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.addCleanup(os.chdir, Path.cwd())
        os.chdir(temp.name)
        guard.git('init', '--bare', '-q', 'remote.git')
        guard.git('init', '-q', '-b', 'main', 'fixture')
        os.chdir('fixture')
        guard.git('remote', 'add', 'origin', str(Path('../remote.git').resolve()))
        for k, v in [('user.name','fixture'), ('user.email','qa@example.invalid'),
                     ('core.autocrlf','false'), ('commit.gpgsign','false')]:
            guard.git('config', k, v)
        write('premium/index.html','<a href="/premium/">Buy</a> /static/js/tmr-session.js?v=abc')
        write('static/js/tmr-session.js','current')
        write('static/js/tmr-ds-nav.js',"/*FMENU nhl*/ ['/nhl/before/', 'NHL']")
        write('login/index.html','Sign in')
        write('pro/board/index.html','Board')
        write('index.html','<a href="/premium/">Pro</a> daily')
        self.base = commit()
        guard.git('push','-q','origin','HEAD:main')

    def test_allowed_bake_and_replay(self):
        write('sitemap.xml','ok')
        write('u/a/index.html','profile')
        write('index.html','<a href="/premium/">Pro</a> updated')
        head = commit()
        guard.publish('data')
        guard.publish('data')
        self.assertEqual(guard.git('rev-parse','origin/main').decode().strip(),head)

    def test_wrong_branch(self):
        with patch.dict(os.environ, {'GITHUB_REF':'refs/heads/unapproved'}), self.assertRaises(ValueError):
            guard.publish('data')

    def test_stale_or_multiple_commits(self):
        write('sitemap.xml','one')
        commit()
        write('sitemap.xml','two')
        commit()
        with self.assertRaises(ValueError):
            guard.publish('data')

    def test_hidden_edit_rename_and_delete(self):
        for i in range(350):
            write(f'data/{i}','x')
        Path('pro/board/index.html').rename('moved')
        with self.assertRaises(ValueError):
            guard.validate(self.base,commit(),'data')
        self.assertEqual(guard.git('rev-parse','origin/main').decode().strip(), self.base)

    def test_content_and_mode(self):
        for path in ['premium/index.html','static/js/tmr-session.js','login/index.html',
                     'static/js/backend-api.js','register/index.html','account/index.html',
                     'activation/index.html','pro/board/index.html','index.html',
                     '.github/workflows/public-pro-journey.yml','scripts/publish_checked.py']:
            write(path,'replaced')
            head = commit()
            for mode in ['assets','data','features']:
                with self.subTest(path=path,mode=mode), self.assertRaises(ValueError):
                    guard.validate(self.base,head,mode)
            self.base=head

    def test_assets(self):
        digest=hashlib.sha256(b'current').hexdigest()[:12]
        p='premium/index.html'
        write(p,Path(p).read_text().replace('abc',digest))
        build=f'static/js/tmr-session.{digest}.js'
        write(build,'current')
        head=commit()
        guard.validate(self.base,head,'assets')
        write(p,Path(p).read_text().replace('Buy','Removed'))
        with self.assertRaises(ValueError):
            guard.validate(head,commit(),'assets')
        before=guard.git('rev-parse','HEAD').decode().strip()
        write(build,'stale')
        with self.assertRaises(ValueError):
            guard.validate(before,commit(),'assets')

    def test_menu(self):
        p='static/js/tmr-ds-nav.js'
        write(p,"/*FMENU nhl*/ ['/nhl/after/', 'NHL']")
        head=commit()
        guard.validate(self.base,head,'features')
        write(p,"/*FMENU nhl*/ ['/nhl/new/', 'NHL']; disableCheckout()")
        with self.assertRaises(ValueError):
            guard.validate(head,commit(),'features')

    def test_publishers_wired(self):
        paths=list((ROOT/'.github/workflows').glob('*.yml'))
        guarded=set()
        for path in paths:
            s=path.read_text(encoding='utf-8')
            if 'scripts/publish_checked.py ' in s:
                guarded.add(path.stem)
            if path.stem!='indexnow':
                self.assertNotRegex(s,r'(?m)^\s*(?:if )?git push\b')
        self.assertTrue(set('league-sim-bake matchup-finals matchup-of-the-day mlb-matchup-pages mlb-projected-lineups mlb-rates-daily mlb-rotation-weekly-refresh nhl-featured-game prerender-directory-refresh rotation-samples sport-handicapping-hubs static-asset-versions'.split()) <= guarded)
        nhl=(ROOT/'.github/workflows/nhl-featured-game.yml').read_text(encoding='utf-8')
        self.assertLess(nhl.index('inject_theme_boot.py --check'), nhl.index('scripts/publish_checked.py'))


if __name__=='__main__':
    unittest.main(verbosity=2)
