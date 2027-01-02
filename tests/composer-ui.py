"""Actual desktop/mobile UI. Google authorization/API traffic is synthetic and intercepted;
no real account, personal data, or external request is used in this test."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
import hashlib,threading,tempfile,os,json,base64
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
oauth="""window.google={accounts:{oauth2:{hasGrantedAllScopes:()=>true,initTokenClient:opts=>({requestAccessToken(){setTimeout(()=>opts.callback({access_token:'mock-read-only-token',expires_in:3600,scope:opts.scope}),500)}})}}};"""
def geometry(page,selector):
 # All values are CSS pixels. Compare the actual composer and viewport rather
 # than only checking that the floating menu remains visible.
 return page.evaluate('''sel=>{const button=document.querySelector(sel),bar=button.closest('#composerCard,.inline-composer'),r=bar.getBoundingClientRect(),b=button.getBoundingClientRect(),messages=document.querySelector('#messages');
 return [r.x,r.y,r.width,r.height,b.x,b.y,scrollX,scrollY,document.documentElement.scrollHeight,messages.scrollTop,messages.clientHeight]}''',selector)
def unchanged(before,after):
 assert max(abs(a-b) for a,b in zip(before,after))<=1,(before,after)
def check_menu(page,selector):
 button=page.locator(selector);button.scroll_into_view_if_needed()
 before=geometry(page,selector)
 button.click();menu=page.locator('#composerAddMenu');expect(menu).to_be_visible()
 unchanged(before,geometry(page,selector))
 assert menu.locator('[data-attach-kind] strong').all_text_contents()==['Image','Video','Folder','Document']
 assert page.locator(selector).get_attribute('aria-expanded')=='true'
 assert page.evaluate("""()=>{const b=document.querySelector('#composerAddMenu').getBoundingClientRect();return b.left>=0&&b.top>=0&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1}""")
 # With enough space above, the menu is scrollable without covering the +.
 assert page.evaluate('''sel=>{const a=document.querySelector(sel).getBoundingClientRect(),m=document.querySelector('#composerAddMenu').getBoundingClientRect();return a.top<138||m.bottom<=a.top-7}''',selector)
 return menu
def stable_cycle(page,selector):
 button=page.locator(selector);button.scroll_into_view_if_needed()
 before=geometry(page,selector)
 buddy=page.locator('#coreBuddy')
 buddy_enabled=page.evaluate('CoreProfile.buddy().enabled')
 if buddy_enabled:
  expect(buddy).to_be_visible();h=buddy.evaluate('e=>e.getBoundingClientRect().height')
 menu=check_menu(page,selector)
 if buddy_enabled:
  expect(buddy).to_be_hidden()
  assert abs(buddy.evaluate('e=>e.getBoundingClientRect().height')-h)<=1
 page.keyboard.press('Escape');expect(menu).to_be_hidden()
 unchanged(before,geometry(page,selector));expect(button).to_be_focused()
 menu=check_menu(page,selector)
 button.click();expect(menu).to_be_hidden()
 unchanged(before,geometry(page,selector))
def remove_file(page):
 page.locator('#attachmentList [data-remove-attachment]:visible').first.click()
def composer_bottom(page):
 assert page.locator('.quick-card').count()==0
 assert page.locator('#agentModeButton,#agentModeMenu').count()==0
 assert page.locator('#composerCard [data-mode]').count()==0
 assert page.evaluate("""()=>{const h=document.querySelector('.hero-row').getBoundingClientRect(),c=document.querySelector('#composerCard').getBoundingClientRect();return c.top>=h.bottom&&c.bottom<=innerHeight+2&&c.bottom>=innerHeight-155}"""),page.locator('#composerCard').bounding_box()
 assert page.locator('.right-column,.pulse-card,.workspace-extras,.composer-top').count()==0
 expect(page.locator('#promptInput')).to_have_attribute('placeholder','Work with CORE AI…')
 assert page.evaluate("""()=>{const el=document.querySelector('#composerCard'),c=el.getBoundingClientRect(),l=document.querySelector('.command-layout').getBoundingClientRect();return Math.abs((c.left+c.right-l.left-l.right)/2)<2&&c.width<=Math.min(l.width,780)+1&&(innerWidth<1051||c.width<l.width*.9)&&c.height<=(innerWidth<=380?115:80)&&parseFloat(getComputedStyle(el).borderRadius)>=31}"""),page.locator('#composerCard').bounding_box()
 assert page.evaluate("""()=>{const a=document.querySelector('.neural-art'),b=a.getBoundingClientRect(),l=document.querySelector('.command-layout').getBoundingClientRect(),h=getComputedStyle(document.querySelector('.hero-row h1')),copy=getComputedStyle(document.querySelector('.hero-copy')),eye=getComputedStyle(document.querySelector('.hero-row .eyebrow'));return parseFloat(h.fontSize)>=(innerWidth>1050?54:36)&&parseFloat(copy.fontSize)>=14&&parseFloat(eye.fontSize)>=10&&(innerWidth>760?(b.right>=l.right-24&&b.width>=200):(getComputedStyle(a).display==='none'||Math.abs((b.left+b.right-l.left-l.right)/2)<2))}""")
 # Long drafts grow without widening the composer, then collapse when cleared.
 start=page.locator('#composerCard').bounding_box()['height']
 page.locator('#promptInput').fill('First line\nSecond line\nThird line')
 assert page.locator('#composerCard').bounding_box()['height']>start
 page.locator('#promptInput').fill('')
 assert abs(page.locator('#composerCard').bounding_box()['height']-start)<2
 assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
def connect(page,kind):
 card=page.locator('#services .connection-card').filter(has=page.get_by_role('heading',name=kind,exact=True))
 card.locator('summary').click()
 card.locator('input[aria-label$="web client ID"]').fill('1234567890-abcdefghijk.apps.googleusercontent.com')
 with page.expect_popup() as popup:
  card.get_by_role('button',name='Continue with Google').click()
 auth=popup.value;auth.locator('#authorize').click()
 expect(card.get_by_role('status')).to_contain_text('Connected',timeout=15000)
try:
 with tempfile.TemporaryDirectory() as td,sync_playwright() as p:
  folder=Path(td)/'sample-folder';folder.mkdir()
  (folder/'one.txt').write_text('Sample one')
  (folder/'two.md').write_text('Sample two')
  (folder/'.env').write_text('NOT_FOR_MODEL')
  (folder/'credentials.json').write_text('NOT_FOR_MODEL')
  (folder/'binary.bin').write_bytes(b'\0\1')
  b=p.chromium.launch(headless=True,args=['--no-sandbox','--disable-dev-shm-usage'],**({'executable_path':os.environ['CHROMIUM_PATH']} if os.environ.get('CHROMIUM_PATH') else {}))
  for device in ['desktop','mobile']:
   calls=[];unexpected=[];errors=[]
   ctx=b.new_context(**({'viewport':{'width':1280,'height':720}} if device=='desktop' else p.devices['Pixel 7']),service_workers='block')
   def route(r):
    u=r.request.url
    if u.startswith(origin+'/'):return r.continue_()
    if u=='https://accounts.google.com/gsi/client':return r.fulfill(status=200,content_type='application/javascript',body=oauth)
    if u.startswith('https://gmail.googleapis.com/gmail/v1/users/me/messages') or u.startswith('https://www.googleapis.com/calendar/v3/calendars/primary/events'):
     if r.request.method=='OPTIONS':return r.fulfill(status=204,headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization','Access-Control-Allow-Methods':'GET, OPTIONS'})
     assert r.request.method=='GET'
     assert r.request.headers.get('authorization')=='Bearer mock-read-only-token'
     calls.append(u)
     body={'messages':[{'id':'mock-message'}]} if '/messages?' in u else {'payload':{'headers':[{'name':'Subject','value':'Mock subject'},{'name':'From','value':'Fixture sender'},{'name':'Date','value':'2027-01-01'}]}} if '/messages/' in u else {'items':[{'summary':'Mock meeting','start':{'date':'2027-01-02'}}]}
     return r.fulfill(status=200,headers={'Access-Control-Allow-Origin':origin,'Content-Type':'application/json'},body=json.dumps(body))
    unexpected.append(u);return r.abort()
   ctx.route('**/*',route)
   page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.goto(origin+'/')
   page.get_by_role('button',name='Use as guest',exact=True).click()
   composer_bottom(page)
   # Regression: showing + previously removed the enabled buddy's flex row,
   # producing a 142–158px desktop jump, or scrolling the phone viewport.
   stable_cycle(page,'#attachButton')
   page.evaluate("CoreProfile.buddy({enabled:true,kind:'ghost',name:'Fixture buddy'})")
   expect(page.locator('#coreBuddy')).to_be_visible()
   original=page.viewport_size
   sizes=[(1280,720),(1024,600),(1440,900)] if device=='desktop' else [(390,844),(360,640),(390,450)]
   for width,height in sizes:
    page.set_viewport_size({'width':width,'height':height})
    stable_cycle(page,'#attachButton')
   page.set_viewport_size(original)
   page.locator('#promptInput').fill('A draft that should stay in place')
   stable_cycle(page,'#attachButton')
   expect(page.locator('#promptInput')).to_have_value('A draft that should stay in place')
   page.locator('#promptInput').fill('')
   page.evaluate("CoreProfile.buddy({enabled:false,kind:'ghost',name:'Fixture buddy'})")
   expect(page.locator('#coreBuddy')).to_be_hidden()
   assert page.locator('#composerCard .composer-footnote,#composerCard .web-notice').count()==0
   menu=check_menu(page,'#attachButton')
   expect(menu).to_contain_text('No connected plugins')
   expect(menu.locator('.composer-menu-notice')).to_contain_text('Photos and video stay local')
   page.keyboard.press('Escape');expect(menu).to_be_hidden()
   assert page.locator('#attachButton').evaluate('(el)=>document.activeElement===el')
   if os.environ.get('CORE_UI_CAPTURE'):page.screenshot(path=os.environ['CORE_UI_CAPTURE']+f'/{device}-composer.png')
   menu=check_menu(page,'#attachButton')
   if os.environ.get('CORE_UI_CAPTURE'):page.screenshot(path=os.environ['CORE_UI_CAPTURE']+f'/{device}-menu.png')
   with page.expect_file_chooser() as pick:menu.locator('[data-attach-kind=document]').click()
   assert pick.value.is_multiple();assert '.txt' in page.locator('#attachmentInput').get_attribute('accept')
   pick.value.set_files({'name':'note.txt','mimeType':'text/plain','buffer':b'Note for this message'})
   expect(page.locator('#attachmentList')).to_contain_text('note.txt');remove_file(page)
   menu=check_menu(page,'#attachButton')
   with page.expect_file_chooser() as pick:menu.locator('[data-attach-kind=image]').click()
   assert not pick.value.is_multiple();assert '.png' in page.locator('#attachmentInput').get_attribute('accept')
   pick.value.set_files({'name':'pixel.png','mimeType':'image/png','buffer':base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/RZkAAAAASUVORK5CYII=')})
   expect(page.locator('#attachmentList')).to_contain_text('pixel.png');remove_file(page)
   menu=check_menu(page,'#attachButton')
   with page.expect_file_chooser() as pick:menu.locator('[data-attach-kind=video]').click()
   assert '.mp4' in page.locator('#attachmentInput').get_attribute('accept')
   pick.value.set_files({'name':'clip.mp4','mimeType':'video/mp4','buffer':b'fixture no decoding required'})
   expect(page.locator('#attachmentList')).to_contain_text('clip.mp4');remove_file(page)
   menu=check_menu(page,'#attachButton')
   with page.expect_file_chooser() as pick:menu.locator('[data-attach-kind=folder]').click()
   pick.value.set_files(str(folder))
   expect(page.locator('#attachmentList .attachment-chip')).to_have_count(2)
   expect(page.locator('#attachmentList')).to_contain_text('one.txt')
   expect(page.locator('#attachmentList')).to_contain_text('two.md')
   assert 'credentials' not in page.locator('#attachmentList').inner_text()
   remove_file(page);remove_file(page)
   menu=check_menu(page,'#attachButton');menu.locator('#composerManagePlugins').click()
   expect(page.locator('#services')).to_be_visible()
   connect(page,'Gmail');connect(page,'Google Calendar')
   assert calls==[]
   # Return directly via New chat; two connected services must appear.
   if device=='mobile':page.locator('#navOpen').click()
   page.locator('#navNew').click()
   menu=check_menu(page,'#attachButton')
   expect(menu.locator('[data-plugin-key=gmail]')).to_be_visible()
   expect(menu.locator('[data-plugin-key=calendar]')).to_be_visible()
   menu.locator('[data-plugin-key=gmail]').click();expect(page.locator('#promptPluginSlot')).to_contain_text('Gmail')
   assert not calls
   page.locator('#promptInput').fill('Show my unread emails');page.locator('#sendButton').click()
   expect(page.locator('#messages .connection-results')).to_contain_text('Mock subject',timeout=15000)
   assert 'is%3Aunread' in calls[0] and len(calls)==2
   assert page.evaluate('CoreProfile.view().turns.length')==0
   expect(page.locator('#chatPluginSlot')).to_be_empty()
   # Same geometry guarantee in an ongoing conversation, with and without Buddy.
   stable_cycle(page,'#followupAttachButton')
   page.evaluate("CoreProfile.buddy({enabled:true,kind:'ghost',name:'Fixture buddy'})")
   expect(page.locator('#coreBuddy')).to_be_visible()
   for width,height in sizes:
    page.set_viewport_size({'width':width,'height':height})
    stable_cycle(page,'#followupAttachButton')
   page.set_viewport_size(original)
   menu=check_menu(page,'#followupAttachButton');menu.locator('[data-plugin-key=calendar]').click()
   page.locator('#followupInput').fill('What is my next meeting?');page.locator('#followupSend').click()
   expect(page.locator('#messages .connection-results').last).to_contain_text('Mock meeting',timeout=15000)
   assert len(calls)==3
   menu=check_menu(page,'#followupAttachButton');menu.locator('[data-plugin-key=calendar]').click()
   page.locator('#followupInput').fill('Delete my calendar events');page.locator('#followupSend').click()
   expect(page.locator('#messages .message.assistant').last).to_contain_text('read-only')
   assert len(calls)==3
   # A connected plugin can never receive an attachment; disconnect removes menu entry.
   menu=check_menu(page,'#followupAttachButton');menu.locator('[data-plugin-key=gmail]').click()
   page.evaluate('CoreConnections.reset()')
   expect(page.locator('#chatPluginSlot')).to_contain_text('reconnect needed')
   page.locator('#followupInput').fill('Show emails');page.locator('#followupSend').click()
   expect(page.locator('#messages .message.assistant').last).to_contain_text('not connected anymore')
   assert len(calls)==3
   menu=check_menu(page,'#followupAttachButton');expect(menu).to_contain_text('No connected plugins')
   page.keyboard.press('Escape')
   page.locator('#followupInput').fill('25 + 37');page.locator('#followupSend').click()
   expect(page.locator('#messages .message.assistant').last).to_contain_text('62',timeout=30000)
   assert not errors,errors
   assert not unexpected,unexpected
   print(f'PASS {device}: stable composer with/without Buddy, six viewport checks, actual typed file pickers, directory filter, private selected Gmail/calendar fixtures, disconnect, read-only and general chat',flush=True)
   ctx.close()
  b.close()
finally:server.shutdown();server.server_close()
