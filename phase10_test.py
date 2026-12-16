from pathlib import Path
import os,re
from playwright.sync_api import sync_playwright
with sync_playwright() as w:
 b=w.chromium.launch(headless=True,executable_path=os.getenv('CHROMIUM_PATH'))
 page=b.new_page(viewport={'width':375,'height':812})
 page.route('**/*',lambda r:r.fulfill(body='<body></body>',content_type='text/html') if r.request.is_navigation_request() else r.abort())
 page.goto('https://test.invalid/')
 # Validate both default states against the same disclosure code used in CI.
 proof=Path('scripts/tools-live-browser-proof.js').read_text('utf8')
 toggle=proof[proof.index('const comparison = page.locator'):proof.index('const results = await page.locator',proof.index('const comparison = page.locator'))]
 for opened in ['', 'open']:
  page.set_content(f'<div id="resultsBody"><details class="compare-fold" {opened}><summary>Compare</summary><p>Baseline</p></details></div>')
  # Exercise the actual predicate in the page.
  predicate=toggle.split('comparison.evaluate(')[1].split(')')[0]
  summary=page.locator('summary')
  if not summary.evaluate(predicate): summary.click()
  assert page.locator('p').is_visible()
 for name in ['premium','register','pro/picks','pro/board','web-watchdog']:
  s=Path(name+'/index.html').read_text('utf8')
  for script in re.findall(r'<script(?![^>]*(?:src=|type="application))[^>]*>(.*?)</script>',s,re.S|re.I):
   page.evaluate('s=>{new Function(s)}',script)
  if name=='web-watchdog':
   assert s.count('src=watchdog_preview&amp;return_to=%2Fpro%2Fpicks%2F')==3
  if name=='premium':
   code=s[s.index('var PRO_ENTRY'):s.index('setTimeout(function () { if (!document.body.classList.contains',s.index('var PRO_ENTRY'))]
   for src in ['watchdog_preview','watchdog_board','sim_meter','leaderboards']:
    page.goto('https://test.invalid/?src='+src)
    assert page.evaluate('()=>{'+code+'return PRO_ENTRY}')==src
  if name=='register':
   page.goto('https://test.invalid/?return=%2Fnba%2F%3FsimResume%3D1')
   page.evaluate("localStorage.setItem('tmr_pro_intent',JSON.stringify({plan:'annual'}))")
   page.set_content(re.sub('<script[^>]*>.*?</script>','',s,flags=re.S))
   page.add_script_tag(content=next(x for x in re.findall('<script>(.*?)</script>',s,re.S) if 'var resumeSim' in x))
   assert 'Continue your simulation' in page.locator('#regHeading').inner_text()
  if name.startswith('pro/'):
   page.set_content('<body class="is-pro-member">'+re.search('<section id="tmrProQuickStart".*?</section>',s,re.S)[0]+'</body>')
   page.evaluate('localStorage.clear()')
   page.add_script_tag(path='static/js/tmr-pro-workspace.js')
   a=page.locator('#tmrProQuickStart [aria-live] a').last
   assert 'Verified records' in a.inner_text()
   a.click(timeout=2500)
   assert 'Simulator' in a.inner_text()
   recap=page.locator('#tmrProQuickStart [aria-live]').last
   assert 'do not sync across devices' in recap.inner_text()
   assert 'Opened from this routine on this browser: Verified records.' in recap.inner_text()
   assert page.evaluate("JSON.parse(localStorage.tmr_pro_daily_v1).steps")=={'s1':True}
   page.evaluate("document.body.classList.remove('is-pro-member')")
   assert not recap.inner_text()
   page.evaluate("document.body.classList.add('is-pro-member'); window.dispatchEvent(new Event('pageshow'))")
   assert 'Simulator' in a.inner_text()
   page.evaluate("localStorage.tmr_pro_daily_v1=JSON.stringify({date:'2000-01-01',steps:{s1:true}});window.dispatchEvent(new Event('pageshow'))")
   assert 'Verified records' in a.inner_text()
   assert 'Opened from' not in recap.inner_text()
  print(name,'OK')
 b.close()
