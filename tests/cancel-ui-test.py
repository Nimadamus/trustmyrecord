from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
html=(root/'premium/index.html').read_text(encoding='utf8')
dialog=html[html.index('<dialog class="pro-cancel-dialog"'):]
dialog=dialog[:dialog.index('</dialog>')+9]
js=html[html.index('var cancelDialog ='):];js=js[:js.index('if (resumeEl)')]
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome')
 for width in [390,1440]:
  page=b.new_page(viewport=dict(width=width,height=844));page.set_default_timeout(2000)
  page.set_content('<button id="openCancel">Cancel</button>'+dialog)
  page.add_script_tag(content="""var cancelEl=document.querySelector('#openCancel'),ga=()=>{},API='',memberName='Pro',banner=()=>{},loadMe=async()=>{},drawAccount=()=>{},posts=[],S={authFetch:async(u,o)=>{posts.push(JSON.parse(o.body));return {ok:true,json:async()=>({ok:true})}}};"""+js)
  page.click('#openCancel')
  assert page.locator('#pcdReason option').count()==12
  if width==390:
   page.select_option('#pcdReason','other')
   page.fill('#pcdComment','Optional')
  page.click('#pcdSubmit')
  page.wait_for_function("posts.length===1 && !document.querySelector('dialog').open")
  assert page.evaluate('posts[0]')==({'reason':'other','comment':'Optional'} if width==390 else {'reason':'','comment':''})
  print('TMR dialog',width,'passed')
  page.close()
 page=b.new_page()
 def route(r):
  if 'admin.test' in r.request.url:return r.fulfill(path=root/'admin/cancel-survey/index.html')
  report={'HWD':{'days':30,'counts':{'unused':2,'skip':1},'notes':[]},'TMR':{'days':30,'counts':{'technical':1},'notes':[{'at':1234,'reason':'technical','comment':'<img src=x onerror=alert()>'}]}}
  return r.fulfill(headers={'access-control-allow-origin':'*','access-control-allow-headers':'x-admin-token'},json=report if 'exit-feedback' in r.request.url else {})
 page.route('**/*',route);page.goto('https://admin.test/')
 page.fill('#tok','fake');page.click('#load')
 page.wait_for_selector('#exits details',timeout=2500)
 t=page.locator('#exits').inner_text()
 assert t.index('Handicapper Watchdog Pro')<t.index('2 answers')<t.index('TrustMyRecord Pro')<t.index('1 answers')
 assert page.locator('#exits img').count()==0
 print('Admin product split passed')
