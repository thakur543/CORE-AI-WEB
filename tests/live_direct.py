"""Inject speech events only. Use the real DOM, local model, planner and board."""
from playwright.sync_api import expect
import json
import subprocess
from pathlib import Path

SPEECH="""()=>{
  window.started=0;window.attempts=0;window.replies=[];window.open=()=>{++attempts;return null};
  class Speech{
    static async available({processLocally}){if(!processLocally)throw Error('remote');return 'available'}
    start(){if(!this.processLocally)throw Error('remote');++started;window.mic=this;this.onstart()}
    abort(){this.stopped=true}
  }
  Speech.prototype.processLocally=false;window.SpeechRecognition=Speech;
  window.say=(transcript,final=true)=>{
    const m=window.mic;
    const event={resultIndex:0,results:[Object.assign([{transcript}],{isFinal:final})]};
    m.onresult(event);
    if(final){m.onend();m.onresult(event);m.onend()}
  };
  Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{
    getVoices:()=>[{lang:'en-IN',localService:true}],
    speak:u=>{replies.push(u.text);u.onend()},cancel:()=>{}
  }});
  window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};
  window.editorsOpened=0;
  new MutationObserver(()=>{if(!coreLiveDetails.hidden)++editorsOpened}).observe(coreLiveDetails,{attributes:true,attributeFilter:['hidden']});
}"""

def exercise(browser,p,url):
    subprocess.run(['node',str(Path(__file__).with_name('live-answers-test.cjs'))],check=True)
    for mobile in (False,True):
        ctx=browser.new_context(**(p.devices['Pixel 7'] if mobile else {}))
        page=ctx.new_page()
        errors=[];outbound=[];sources=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        def intercept(r):
            if r.request.url.startswith(url) and r.request.method=='GET':return r.continue_()
            if r.request.url=='https://api.dictionaryapi.dev/api/v2/entries/en/resilient':
                sources.append(r.request.url)
                entry={'word':'resilient','license':{'name':'CC BY-SA 3.0','url':'https://creativecommons.org/licenses/by-sa/3.0/'},'sourceUrls':['https://en.wiktionary.org/wiki/resilient'],'meanings':[{'partOfSpeech':'adjective','definitions':[{'definition':'Able to recover after a setback.'}]}]}
                return r.fulfill(status=200,content_type='application/json',body=json.dumps([entry]),headers={'Access-Control-Allow-Origin':'*'})
            outbound.append(r.request.url);r.abort()
        page.route('**/*',intercept)
        page.set_default_timeout(14000)
        page.goto(url);page.get_by_role('button',name='Use as guest',exact=True).click()
        page.evaluate(SPEECH)
        el=lambda name:page.locator('#'+name)
        click=lambda name:el(name).click()
        expect(el('startLiveNow')).to_be_visible()
        def say(words):
            page.wait_for_function("()=>coreLiveDialog.dataset.sessionState==='listening'&&!mic.stopped")
            page.evaluate('q=>say(q)',words)
        def compact():
            assert page.evaluate("!editorsOpened&&coreLiveDetails.hidden&&document.activeElement!==coreLiveTask")
            assert not errors,errors
        click('startLiveNow')
        page.wait_for_function('started===1')
        if not mobile and page.evaluate('CoreLiveSession.available()'):
            page.wait_for_function('CoreLiveSession.floating()')
            assert page.evaluate('''()=>{
               const d=documentPictureInPicture.window.document;
               return d.getElementById('liveLaunch') && d.getElementById('coreLiveQuickVoice') &&
                 d.getElementById('coreLiveClose') && !d.querySelector('input') && !d.body.innerText.includes('Native setup');
            }''')
            say('what is 23 plus 19')
            page.wait_for_function("documentPictureInPicture.window.document.querySelector('#liveAnswer').innerText==='42'")
            page.evaluate("documentPictureInPicture.window.document.getElementById('liveFloat').click()")
            page.wait_for_function('!CoreLiveSession.floating() && coreLiveDialog.open')
            print('PASS direct Start Live floats original microphone bar, speaks, answers and returns',flush=True)
        page.evaluate("say('Open YouTube',false)")
        compact()
        assert not page.evaluate('attempts')
        say('Hey CORE, please open Projects.')
        expect(el('page-projects')).to_be_visible()
        expect(el('liveAnswer')).to_contain_text('opened')
        compact()
        say('calculate twenty five plus thirty seven')
        expect(el('liveAnswer')).to_have_text('62')
        assert page.evaluate("replies.includes('62')")
        # New prompts use the same recognition event path as incoming final speech.
        for words,fragment in [
            ('what does ngl mean','not gonna lie'),('use it in a sentence','Ngl'),
            ('im so boredd rn','guessing game'),('keyboard','space bar'),
            ('I have a history exam tomorrow','history'),('actually I meant chemistry','chemistry'),
            ('can we make a plan for 20 minutes','20 minutes'),('thnks a looot','welcome'),
            ('what time is it in Tokyo','Asia/Tokyo'),('and in Sydney','Australia/Sydney'),
            ('what is the capital of Canada','Ottawa'),('what about Portugal','Lisbon'),
            ('why is Venus so hot','carbon dioxide'),('in which city is Charminar located','Hyderabad'),
            ('when did Apollo 11 land on the moon','July 1969'),('what is the capital of Mongolia','Ulaanbaatar'),
            ('who founded Google','Sergey Brin'),('why is the sky blue','scatter'),
            ('what is 18 percent of 250','45'),('convert 3 miles to kilometres','4.828'),
            ('what is Python','programming language'),('what is HTML','structure'),
            ('explain machine learning','learns patterns'),('what is HTTP','client'),
            ('what is a CPU','instructions'),('what is photosynthesis','light energy'),
            ('what is fourteen divided by zero','undefined'),('what can you do','Open Projects'),
            ('समय क्या है','Your local time'),('ఇప్పుడు సమయం ఎంత','Your local time'),
            ('what is my location','permission'),('what do you know about me','Live session'),
            ('what causes tides','Moon'),('what causes the violet atlas anomaly','Look up'),('look up my email address','Kept local'),
            ('what can you see on my screen','Tap'),('explain gravity','masses')]:
            say(words)
            expect(el('liveAnswer')).to_contain_text(fragment)
            compact()
        assert not sources and not outbound,(sources,outbound)
        assert page.evaluate("""()=>{
          const a=getComputedStyle(liveAnswer),n=getComputedStyle(coreLiveActionNotice);
          return [a,n].every(s=>s.boxShadow==='none'&&s.backgroundColor==='rgba(0, 0, 0, 0)'&&s.borderTopWidth==='0px')
            &&liveLaunch.offsetHeight<=51&&liveLaunch.offsetWidth<=286
            &&liveAnswer.getBoundingClientRect().top>=liveLaunch.getBoundingClientRect().bottom
        }""")
        page.wait_for_function("()=>coreLiveDialog.dataset.sessionState==='listening'&&!mic.stopped")
        expect(el('coreLiveActionNotice')).to_be_hidden()
        assert not el('coreLiveTitle').evaluate("e=>e.scrollWidth>e.parentElement.clientWidth+1")
        assert not el('coreLiveSessionStatus').evaluate("e=>e.scrollWidth>e.parentElement.clientWidth+1")
        shot=Path(__file__).resolve().parents[1]/'artifacts'/('core-live-answer-phone.png' if mobile else 'core-live-answer-desktop.png')
        shot.parent.mkdir(exist_ok=True)
        page.locator('.core-live-session').screenshot(path=shot,animations='disabled')
        expect(el('liveMore')).to_be_visible()
        assert el('liveAnswer').bounding_box()['height']<=61
        click('liveMore')
        expect(el('liveMore')).to_have_attribute('aria-expanded','true')
        assert el('liveAnswer').bounding_box()['height']>61
        click('liveMore')
        say('look up define resilient')
        expect(el('liveAnswer')).to_contain_text('recover after a setback')
        if el('liveMore').is_visible():click('liveMore')
        expect(el('liveAnswer').locator('a').first).to_be_visible()
        assert len(sources)==1,sources
        page.evaluate("liveAutoLookup.checked=true")
        say('what is my password')
        expect(el('liveAnswer')).to_contain_text('on your device')
        assert not outbound and len(sources)==1
        say('define resilient')
        expect(el('liveAnswer')).to_contain_text('recover after a setback')
        page.evaluate("liveAutoLookup.checked=false")
        compact()
        print('PASS spoken questions, follow-ups, fallback, private + public routes and unboxed replies',flush=True)
        expect(page.locator('button[aria-controls="coreLiveDialog"]')).to_have_count(1)
        if not mobile:click('navCollapse')
        page.evaluate('''()=>{
          window.openedPlugins=0;
          document.querySelector('#navDrawer button[data-page="plugins"]').addEventListener('click',()=>++openedPlugins);
          say('click the Plugins button',false)
        }''')
        page.wait_for_timeout(500)
        assert page.evaluate('openedPlugins===0')
        # Score the actual shipped parser separately from microphone or target behavior.
        forms=['Click {}','Select the {} tab','Could you tap on the {} button please?',
               'Press the button labeled {}.','Click the button that says {}','Tap the icon called {}',
               'Tap on the button named {}','Click on “{}” please','Click on {}, please.',
               'Please press the tab marked {}.','Tap the button labelled "{}"','Can you click the link for {}?',
               '{} button pe click karo','{} पर क्लिक करो','{} పై క్లిక్ చేయండి']
        cases=[(pattern.format(name),name.lower()) for name in ('Next page','More','Details','Zoom in','Help','Contents') for pattern in forms]
        cases+=[(text,'') for text in ('Do not click Help','What if I click More?','Tap the tab marked that',
            'Click the icon called number two','Click the button labeled Help then click Next page')]
        missed=page.evaluate('cases=>cases.filter(([words,label])=>CoreLiveGuide.clickLabel(words)!==label)',cases)
        assert not missed,missed
        print('PASS 90 supported voice phrasings and 5 non-targets',flush=True)
        transfer=[
         ['Press the tab that reads Assistant','assistant'],
         ['Please tap the option marked Recent chats.','recent chats'],
         ['Tap on the link for Documentation.','documentation'],
         ['Would you please press the icon labelled “Core Code”?','core code'],
         ['Click “Next slide”, please','next slide'],
         ['Press the icon marked Previous slide','previous slide'],
         ['Could you please select the option named Guide','guide'],
         ['Could you click on the icon for Preview?','preview'],
         ['Click the button labelled "News"','news'],
         ['Tap this button named Help','help'],
         ['Click the tab that says Projects','projects'],
         ['Press on “More options”.','more options'],
         ['Recents par tap karo','recents'],
         ['Settings బటన్ మీద ట్యాప్ చేయి','settings'],
         ['मेमोरी बटन पर क्लिक कीजिए','मेमोरी'],
         ['Please click on the one called Home','home'],
         ['Would you select the option called Table of contents','table of contents'],
         ['Select the tab named “Starred”','starred'],
         ['Please tap on Next slide','next slide'],
         ['Press the menu icon please','menu'],
         ['Go ahead and click on Back','back'],
         ['Click on the button with the text Details','details'],
         ['Can you tap on the button labeled "Show filters"?','show filters'],
         ['Please select the button that says Exit full screen','exit full screen']
        ]
        missed=page.evaluate('cases=>cases.filter(([words,label])=>CoreLiveGuide.clickLabel(words)!==label)',transfer)
        assert not missed,missed
        print('PASS 24 additional spoken label combinations',flush=True)
        for command,target in [
            ('Hey Core, tap on the Plugins button please.', 'plugins'),
            ('Click Runtime settings', 'settings'),
            ('Could you tap the button that says Projects?', 'projects'),
            ('Press the icon called “Settings” please.', 'settings'),
            ('Recents pe click karo', 'sessions'),
            ('प्रोजेक्ट्स पर क्लिक करो', 'projects'),
            ('సెట్టింగ్స్ పై క్లిక్ చేయండి', 'settings'),
            ('Press Starred', 'starred'),
            ('Click the Agent Studio icon', 'agents'),
        ]:
            say(command)
            expect(page.locator('[data-core-live-arrow]')).to_be_attached()
            expect(el('page-'+target)).to_be_visible()
            expect(page.locator('[data-core-live-arrow]')).to_have_count(0)
            expect(el('liveAnswer')).to_contain_text('Workspace opened')
            compact()
        assert page.evaluate('openedPlugins===1')
        say('click More')
        expect(el('morePanel')).to_be_visible()
        say('click Knowledge and Memory')
        expect(el('page-memory')).to_be_visible()
        say('click Plugins then delete everything')
        expect(el('liveAnswer')).to_contain_text('Unsupported')
        assert page.evaluate('openedPlugins===1')
        say('click the unknown control')
        page.wait_for_function("()=>coreLiveDialog.dataset.sessionState==='listening'&&!mic.stopped")
        expect(el('coreLiveActionNotice')).to_be_visible()
        compact()
        print('PASS one launcher, no interim click, exact named controls, hidden menus, multilingual and replay safety',flush=True)
        say('Build a mobile shop')
        expect(el('liveSteps')).to_contain_text('checks passed',timeout=30000)
        expect(el('taskList').locator('button')).to_have_count(1)
        expect(page.locator('.task-output:visible iframe')).to_have_count(1)
        compact()
        say('Wait, change the background to dark blue and make the logo smaller')
        expect(el('taskList').locator('button')).to_have_count(2)
        expect(page.locator('.task-output:visible .site-code code')).to_contain_text('--bg:#091d38')
        compact()
        say('Open Projects then delete everything')
        expect(el('page-code')).to_be_visible()
        expect(el('liveAnswer')).to_contain_text('Unsupported')
        page.evaluate("liveReview.checked=true")
        say('Open Plugins')
        expect(el('liveConfirm')).to_be_visible()
        expect(el('page-code')).to_be_visible()
        click('liveConfirm')
        expect(el('page-plugins')).to_be_visible()
        # Navigation is visible before the guard's asynchronous verification
        # finishes. Change the policy only after the reviewed step completed.
        # The dedicated guard test covers deliberate revocation mid-step.
        expect(el('liveProgress')).to_contain_text('Completed 1')
        page.evaluate("liveReview.checked=false")
        say('Open Google')
        expect(el('coreLiveOpenFallback')).to_be_visible()
        assert page.evaluate('attempts===1')
        click('liveStart')
        page.wait_for_function("coreLiveDialog.dataset.sessionState==='listening'")
        page.evaluate("mic.onerror({error:'not-allowed'})")
        expect(el('liveStartText')).to_have_text('Start Live')
        expect(el('coreLiveActionMessage')).to_contain_text('Allow microphone')
        if not mobile and page.evaluate('CoreLiveSession.available()'):
            page.wait_for_function('CoreLiveSession.floating()')
            page.evaluate("documentPictureInPicture.window.document.getElementById('liveStart').click()")
        else:click('liveStart')
        say('stop')
        count=page.evaluate('started')
        page.wait_for_timeout(800)
        assert page.evaluate('started')==count and not page.evaluate('liveAnswer.textContent')
        compact()
        page.evaluate('()=>{SpeechRecognition.available=async()=>{throw Error("no local engine")}}')
        click('liveStart')
        if not mobile and page.evaluate('CoreLiveSession.available()'):
            page.wait_for_function("CoreLiveSession.floating() && !documentPictureInPicture.window.document.getElementById('coreLiveVoiceSetup').hidden")
            page.evaluate("documentPictureInPicture.window.document.getElementById('liveFloat').click()")
        expect(el('coreLiveVoiceSetup')).to_be_visible()
        compact()
        if not mobile and el('liveFloat').is_visible():
            click('liveFloat')
            page.wait_for_function("CoreLiveSession.floating()")
            assert page.evaluate("!documentPictureInPicture.window.document.querySelector('input')")
            page.evaluate("""()=>{
               Object.defineProperty(document,'hidden',{configurable:true,value:true});
               document.dispatchEvent(new Event('visibilitychange'));
            }""")
            assert page.evaluate("CoreLiveSession.visible()&&coreLiveDialog.open")
            page.evaluate("documentPictureInPicture.window.close()")
            expect(el('coreLiveDialog')).to_be_hidden()
        assert not outbound and not errors,(outbound,errors)
        print('PASS', 'phone' if mobile else 'desktop', 'direct final, no editor, answer, shop + correction, review, stop, denial, fallback',flush=True)
        ctx.close()
