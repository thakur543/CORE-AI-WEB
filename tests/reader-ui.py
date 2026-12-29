"""Run against local copies of the pinned npm packages. No private files or remote pages."""
import functools, io, os, threading
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[1]
packs=Path(os.environ['OCR_PACKS']).resolve()
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=base))
threading.Thread(target=server.serve_forever,daemon=True).start()
site='http://127.0.0.1:'+str(server.server_port)+'/'
image=Image.new('RGB',(1000,310),'white')
draw=ImageDraw.Draw(image)
font=ImageFont.truetype('DejaVuSans.ttf',36)
for i,text in enumerate(['TypeError: undefined is not a function','ZeroDivisionError: division by zero','SAMPLE ONLY  Extra words to exclude']):
    draw.text((25,24+i*94),text,font=font,fill='black')
sample=io.BytesIO();image.save(sample,'PNG')
def static(route):
    url=route.request.url
    if url.startswith('https://cdn.jsdelivr.net/npm/'):
        sub=url.split('/npm/')[1]
        pkg,subpath=sub.split('@',1) if not sub.startswith('@') else sub[1:].split('@',1)
        version,relative=subpath.split('/',1)
        source=(packs/(pkg.replace('/','-')+'-'+version)/relative).resolve()
        assert source.is_relative_to(packs) and source.exists()
        route.fulfill(body=source.read_bytes(),content_type='application/octet-stream',headers={'Access-Control-Allow-Origin':'*'})
        return
    if url.startswith(site):return route.continue_()
    raise AssertionError('Unexpected network request')
with sync_playwright() as p:
    args={'executable_path':os.environ['CORE_CHROMIUM']} if os.getenv('CORE_CHROMIUM') else {}
    browser=p.chromium.launch(headless=True,**args)
    page=browser.new_page(service_workers='block')
    page.route('**/*',static)
    page.on('pageerror',lambda e:print('Page error:',str(e)[:160]))
    page.on('console',lambda msg:print(msg.text[:200]) if msg.type=='error' else None)
    page.goto(site)
    if os.getenv('READER_ONLY'):
        page.add_script_tag(url=site+'live-reader.js')
        result=page.evaluate("""async()=>{
          const ctrl=new AbortController();
          await CoreReader.install(ctrl.signal);
          const c=document.createElement('canvas');c.width=640;c.height=80;
          const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,640,80);
          ctx.fillStyle='black';ctx.font='32px Arial';ctx.fillText('ZeroDivisionError: division by zero',15,46);
          return await CoreReader.recognize(c,ctrl.signal);
        }""")
        print(result)
        assert 'division by zero' in result[0]['text']
    else:
        page.get_by_role('button',name='Use as guest').click()
        page.keyboard.press('Control+Shift+Space')
        page.locator('#coreLiveScreenMode').click()
        with page.expect_file_chooser() as chooser:page.locator('label[for=coreLiveFile]').click()
        chooser.value.set_files(dict(name='diagnostic.png',mimeType='image/png',buffer=sample.getvalue()))
        page.locator('#liveCrop').wait_for(state='visible')
        page.locator('#liveInstallReader').click()
        page.locator('#liveRead').wait_for(state='visible',timeout=40000)
        page.locator('#liveCrop').scroll_into_view_if_needed()
        box=page.locator('#liveCrop').bounding_box()
        page.mouse.move(box['x']+7,box['y']+5)
        page.mouse.down()
        page.mouse.move(box['x']+box['width']-3,box['y']+box['height']*.63,steps=6)
        page.mouse.up()
        hits=[]
        page.on('request',lambda r:hits.append(r.url) if r.url.startswith('https:') else None)
        page.locator('#liveRead').click()
        page.locator('#liveLineList button').first.wait_for(state='visible',timeout=35000)
        lines=page.locator('#liveLineList').inner_text()
        print(lines)
        assert 'division by zero' in lines and 'exclude' not in lines
        page.locator('#liveLineList button').last.click()
        assert page.locator('#liveLineList button').last.get_attribute('aria-pressed')=='true'
        page.locator('#liveUseLine').click()
        page.locator('#coreLiveTask').fill('How do I fix this error?')
        page.locator('#coreLiveAsk').click()
        page.get_by_text('denominator',exact=False).first.wait_for(state='visible')
        page.locator('button[data-follow=detail]').click()
        page.locator('#coreLiveReply').get_by_text('finite quotient',exact=False).wait_for(state='visible')
        assert not hits,hits
        page.locator('#coreLiveClose').click()
        assert page.locator('#liveLineList').inner_text()=='' and page.locator('#liveSelection').input_value()==''
    browser.close()
server.shutdown();server.server_close()
print('Verified local OCR.')

