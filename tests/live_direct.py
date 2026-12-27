"""Inject speech events only. Use the real DOM, local model, planner and board."""
from playwright.sync_api import expect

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
    for mobile in (False,True):
        ctx=browser.new_context(**(p.devices['Pixel 7'] if mobile else {}))
        page=ctx.new_page()
        errors=[];outbound=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        def intercept(r):
            if r.request.url.startswith(url) and r.request.method=='GET':return r.continue_()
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
        page.evaluate("liveReview.checked=false")
        say('Open Google')
        expect(el('coreLiveOpenFallback')).to_be_visible()
        assert page.evaluate('attempts===1')
        click('liveStart')
        page.wait_for_function("coreLiveDialog.dataset.sessionState==='listening'")
        page.evaluate("mic.onerror({error:'not-allowed'})")
        expect(el('liveStartText')).to_have_text('Start Live')
        expect(el('coreLiveActionMessage')).to_contain_text('Allow microphone')
        click('liveStart');say('stop')
        count=page.evaluate('started')
        page.wait_for_timeout(800)
        assert page.evaluate('started')==count and not page.evaluate('liveAnswer.textContent')
        compact()
        page.evaluate('()=>{SpeechRecognition.available=async()=>{throw Error("no local engine")}}')
        click('liveStart')
        expect(el('coreLiveVoiceSetup')).to_be_visible()
        compact()
        if not mobile and el('liveFloat').is_visible():
            click('liveFloat')
            page.wait_for_function("CoreLiveSession.floating()")
            assert page.evaluate("!documentPictureInPicture.window.document.querySelector('input').getClientRects().length")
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
