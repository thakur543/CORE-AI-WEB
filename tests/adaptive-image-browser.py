"""Smoke test the real chat and Live controls without user profiles or external data."""
import os,threading,functools,json
from live_direct import SPEECH
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
real=os.getenv('CORE_IMAGE_REAL')=='1'
server=ThreadingHTTPServer(('127.0.0.1',8812 if real else 0),functools.partial(Quiet,directory=root))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as p:
    b=p.chromium.launch(headless=True,executable_path=os.getenv('CHROMIUM_PATH') or None,args=['--disable-dev-shm-usage','--disable-gpu'])
    for mobile in ([False] if real else [False,True]):
        page=b.new_page(viewport={'width':390 if mobile else 1440,'height':860 if mobile else 960})
        local=[];errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('request',lambda req: local.append(req.post_data) if req.method=='POST' and req.url.startswith('http://127.0.0.1:7860/') else None)
        page.route('https://**/*',lambda route:route.abort())
        page.set_default_timeout(180000 if real else 24000)
        # No hardware or browser speech permission prompts during typed checks.
        page.add_init_script("Object.defineProperty(window,'documentPictureInPicture',{value:undefined,configurable:true});window.SpeechRecognition=window.webkitSpeechRecognition=undefined;")
        page.goto(base,wait_until='domcontentloaded')
        page.get_by_role('button',name='Use as guest').click()
        def change(section):
            if not page.locator(section).is_visible() and page.locator('#navOpen').is_visible():page.locator('#navOpen').click()
            page.locator(section).click()
        def settings():
            if mobile:
                page.locator('#navOpen').click()
                page.locator('#navProfile').click()
                page.locator('#profileSettings').click()
            else:page.locator('.top-actions [data-page=settings]').click()
            expect(page.locator('#page-settings')).to_be_visible()
        settings()
        toggle=page.locator('#adaptToggle')
        expect(toggle).to_have_attribute('aria-pressed','false')
        toggle.click();expect(toggle).to_have_attribute('aria-pressed','true')
        if real:page.locator('#imageLocal').click()
        assert page.locator('#imageLocal').get_attribute('aria-pressed')==str(real).lower()
        if mobile:page.locator('#navOpen').click()
        page.locator('#navNew').click()
        q='Draw a square paper poster of a lighthouse at night on a cliff' if real else 'Draw a square forest at night'
        page.locator('#promptInput').fill(q);page.locator('#sendButton').click()
        def checkpic(selector,kind):
            pic=page.locator(selector+' .image-result img').last
            try:pic.wait_for(state='visible')
            except Exception:
                print('Image status',page.locator(selector).last.inner_text()[:320],errors,flush=True);raise
            pic.evaluate('(img)=>img.decode()')
            print('Image',kind,pic.get_attribute('alt'),pic.evaluate('(img)=>[img.naturalWidth,img.naturalHeight]'),flush=True)
            assert (pic.get_attribute('alt')=='Generated image')==real
            assert pic.evaluate('(img)=>img.naturalWidth===img.naturalHeight')
            return pic
        checkpic('.turn.assistant','chat')
        page.wait_for_function("CoreProfile.adaptation().steps===1")
        def live(text):
            page.locator('#coreLiveTask').fill(text)
            page.locator('#coreLiveAsk').click()
        change('#startLiveNow')
        page.locator('#coreLiveTaskToggle').click()
        live('Draw a square poster of a castle at night' if real else 'Create a square image of mountains at night')
        checkpic('#livePicture','Live')
        page.wait_for_function("CoreProfile.adaptation().steps===2")
        prefs=page.evaluate('CoreProfile.adaptation()')
        assert prefs['frame']['count']==2 and prefs['light']['count']==2
        assert 'forest' not in json.dumps(prefs).lower()
        if real:
            assert len(local)==2 and 'castle' in json.loads(local[-1])['prompt'] and 'lighthouse' not in local[-1]
            prev=page.locator('#livePicture img').get_attribute('src')
            live('Make it winter with falling snow')
            page.wait_for_function("prev=>document.querySelector('#livePicture img[src]')?.src && document.querySelector('#livePicture img').src!==prev",arg=prev)
            checkpic('#livePicture','revision')
            assert len(local)==3 and 'falling snow' in json.loads(local[-1])['prompt']
            assert json.loads(local[-1])['seed']==json.loads(local[-2])['seed']
        else:
            assert not local
            live('Draw a city skyline')
            checkpic('#livePicture','learned defaults')
            assert 'at night' in page.locator('#livePicture img').first.get_attribute('alt')
            assert page.evaluate('CoreProfile.adaptation().steps')==2
            assert page.locator('#coreLiveClose').is_visible()
            box=page.locator('#livePicture').bounding_box()
            assert box['x']>=0 and box['x']+box['width']<=page.viewport_size['width']+1,box
            page.locator('#livePicture').get_by_text('Learn this look',exact=True).click()
            page.wait_for_function("CoreProfile.adaptation().steps===3")
            live('Calculate 18 plus 41')
            expect(page.locator('#livePicture')).to_be_hidden()
            expect(page.locator('#coreLiveReply')).to_contain_text('59')
        page.locator('#coreLiveClose').click()
        expect(page.locator('#livePicture img')).to_have_count(0)
        settings()
        page.locator('#adaptUndo').click()
        count=1 if real else 2
        page.wait_for_function('n=>CoreProfile.adaptation().steps===n',arg=count)
        toggle.click();expect(toggle).to_have_attribute('aria-pressed','false')
        page.locator('#adaptReset').click();page.wait_for_function("CoreProfile.adaptation().steps===0")
        if not real:
            # Synthetic encrypted profiles in a new throwaway context. No real data.
            page.evaluate("""async()=>{
              const p=CoreProfile,key='test password used for QA only';
              await p.open('Demo A',key,'create');
              await p.adaptation('enable');
              await CoreAdapt.observe({light:'Day'},p.current());
              await CoreAdapt.observe({light:'Day'},p.current());
              await p.logout();
              await p.open('Demo B',key,'create');
              if(p.adaptation().steps||p.adaptation().enabled)throw Error('profile leak');
              await p.logout();await p.open('Demo A',key,'unlock');
              if(p.adaptation().steps!==2)throw Error('saved profile lost');
              await p.configure('recall',false);
              if(p.adaptation().enabled)throw Error('pause ignored');
              await p.logout();
              if(p.adaptation().enabled)throw Error('guest leak');
            }""")
            assert not local
        assert not errors,errors
        print('PASS', 'real generator' if real else 'built-in', 'mobile' if mobile else 'desktop','Assistant and Live, learning and reset',flush=True)
        page.close()
    if not real:
        page=b.new_page(viewport={'width':1500,'height':940})
        page.route('https://**/*',lambda route:route.abort())
        page.set_default_timeout(14000)
        page.add_init_script("""Object.defineProperty(window,'documentPictureInPicture',{configurable:true,value:{
          async requestWindow(){
            const frame=document.createElement('iframe');document.body.append(frame);
            const win=this.window=frame.contentWindow;
            win.close=()=>frame.remove();return win;
          }
        }});""")
        page.goto(base,wait_until='domcontentloaded')
        page.get_by_role('button',name='Use as guest').click()
        page.evaluate(SPEECH)
        page.locator('#startLiveNow').click()
        page.wait_for_function("started===1&&CoreLiveSession.floating()")
        page.evaluate("say('Draw an ocean at sunset',false)")
        expect(page.locator('#livePicture img')).to_have_count(0)
        page.evaluate("say('Draw an ocean at sunset')")
        page.wait_for_function("documentPictureInPicture.window.document.querySelector('#livePicture img')?.naturalWidth>0")
        assert page.evaluate('!editorsOpened && coreLiveDetails.hidden && !CoreProfile.adaptation().steps')
        page.evaluate("documentPictureInPicture.window.document.querySelector('#livePicture button').click()")
        expect(page.locator('#livePicture img')).to_be_visible()
        page.locator('#coreLiveClose').click()
        expect(page.locator('#livePicture img')).to_have_count(0)
        print('PASS final speech only, floating preview, return and cleanup with synthetic speech and floating window')
        page.close()
    b.close()
server.shutdown()
