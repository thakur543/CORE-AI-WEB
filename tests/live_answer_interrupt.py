"""Real Live DOM, a delayed answer and simulated on-device recognition events."""
from playwright.sync_api import expect
from live_direct import SPEECH


def exercise(browser, playwright, url):
    for mobile in (False, True):
        ctx = browser.new_context(service_workers="block", **(playwright.devices["Pixel 7"] if mobile else {}))
        page = ctx.new_page()
        errors, outbound = [], []
        page.on("pageerror", lambda e: errors.append(str(e)))

        def intercept(route):
            if route.request.url.startswith(url) and route.request.method == "GET":
                return route.continue_()
            outbound.append(route.request.url)
            route.abort()

        page.route("**/*", intercept)
        page.goto(url)
        page.get_by_role("button", name="Use as guest", exact=True).click()
        page.evaluate(SPEECH)
        page.evaluate("""()=>{
          const service=window.CoreLiveAnswers;
          window.CoreLiveAnswers={reply(args){
            if(args.raw==='Explain the water cycle'){
              window.oldSignal=args.signal;
              return new Promise(resolve=>{window.finishOld=()=>resolve({text:'stale reply'})});
            }
            if(!args.isolated)throw Error('Corrections must stay local');
            return service.reply(args);
          }};
          window.liveAutoLookup.checked=true;
        }""")
        page.keyboard.press("Control+Shift+Space")
        # Start the hands-free bar in place, keeping the device surface predictable.
        page.evaluate("""()=>{
          Object.defineProperty(window,'documentPictureInPicture',{value:undefined,configurable:true});
          liveStart.click();
        }""")

        def delay():
            page.wait_for_function("()=>!mic.stopped&&!mic.continuous")
            page.evaluate("()=>say('Explain the water cycle')")
            page.wait_for_function("()=>mic.continuous&&!mic.stopped&&window.finishOld!==undefined")

        delay()
        page.evaluate("""()=>{say('Actually',false);finishOld()}""")
        assert page.evaluate("oldSignal.aborted && liveAnswer.hidden && !replies.length"), page.evaluate("[oldSignal.aborted,liveAnswer.hidden,replies]")
        page.evaluate("()=>say('Actually, what is 47 plus 28?')")
        expect(page.locator("#liveAnswer")).to_have_text("75")
        assert page.evaluate("replies.length===1&&replies[0]==='75'")
        delay()
        page.evaluate("""()=>{say('Instead open YouTube');finishOld()}""")
        expect(page.locator("#coreLiveActionMessage")).to_contain_text("fresh command")
        assert page.evaluate("!attempts && !editorsOpened && oldSignal.aborted && liveAnswer.hidden")
        delay()
        page.evaluate("""()=>{say('ఆపండి');finishOld()}""")
        assert page.evaluate("oldSignal.aborted && !liveAnswer.textContent && !liveTalk.checked")
        page.wait_for_timeout(700)
        assert page.evaluate("replies.length===1 && !attempts && !editorsOpened && coreLiveDialog.dataset.sessionState==='ready'")
        assert not outbound and not errors, (outbound, errors)
        print('PASS', 'mobile' if mobile else 'desktop', 'interrupt, final-only local answer, no action, Telugu Stop', flush=True)
        ctx.close()
