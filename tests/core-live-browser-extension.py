import pathlib, tempfile, threading, http.server, subprocess, json, time
from playwright.sync_api import sync_playwright, expect
ROOT=pathlib.Path(__file__).resolve().parents[1]
PAGE=b"""<!doctype html><title>CORE fixture</title><h1>Safe test page</h1>
<button type=button onclick="document.querySelector('#result').textContent='Details opened'">Details</button>
<label for=notes>Notes</label><textarea id=notes autocomplete=off></textarea>
<button type=button>Delete account</button><button hidden type=button>Show Hidden</button>
<div id=result>Waiting</div>"""
class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200);self.send_header('Content-Type','text/html');self.end_headers();self.wfile.write(PAGE)
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{server.server_port}/"
path=ROOT/'core-live-extension'
manifest=json.loads((path/'manifest.json').read_text())
assert set(manifest['permissions'])=={'activeTab','scripting','sidePanel'}
assert not manifest.get('host_permissions') and manifest['incognito']=='not_allowed'
assert manifest['content_scripts']==[{'matches':['https://thakur543.github.io/CORE-AI-WEB/*'],'js':['live.js'],'all_frames':False,'run_at':'document_idle'}]
with tempfile.TemporaryDirectory() as d,sync_playwright() as p:
    ctx=p.chromium.launch_persistent_context(d,headless=False,channel='chromium',args=[f'--disable-extensions-except={path}',f'--load-extension={path}','--no-sandbox'])
    worker=ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    extension_id=worker.url.split('/')[2]
    fixture=ctx.pages[0];fixture.goto(url)
    panel=ctx.new_page();panel.goto(f'chrome-extension://{extension_id}/panel.html')
    # A real Chrome shortcut grants activeTab; CDP page JS cannot manufacture that permission.
    fixture.bring_to_front();time.sleep(1)
    subprocess.run(['xdotool','key','alt+shift+l'],check=True);time.sleep(2)
    # Interact with extension UI in its own page via Playwright, while fixture remains selected.
    def command(text):
        panel.locator('#task').fill(text);panel.locator('#run').evaluate('(e)=>e.click()')
    def status(s): expect(panel.locator('#status')).to_contain_text(s,timeout=10000)
    panel.locator('#inspect').evaluate('(e)=>e.click()')
    status('Visible supported controls: 2'); expect(panel.locator('#inventory')).to_contain_text('click Details')
    expect(panel.locator('#inventory')).not_to_contain_text('Delete account')
    panel.locator('#capture').evaluate('(e)=>e.click()')
    expect(panel.locator('#status')).to_contain_text(__import__('re').compile('Selected tab screenshot|Failed to capture tab'),timeout=10000)
    if 'Selected tab screenshot' in panel.locator('#status').inner_text():
        assert panel.locator('#screen').get_attribute('src').startswith('data:image/png')
        print('PASS real captureVisibleTab screenshot')
    else:
        assert panel.locator('#screen').is_hidden()
        print('SKIP actual screenshot: Chromium Xvfb image readback unavailable; no image shown')
    command('click Details');expect(panel.locator('#summary')).to_contain_text('Click Details')
    panel.locator('#reject').evaluate('(e)=>e.click()');status('Cancelled');expect(fixture.locator('#result')).to_have_text('Waiting')
    command('click Details');expect(panel.locator('#summary')).to_contain_text('Click Details')
    panel.locator('#approve').evaluate('(e)=>e.click()');status('Click dispatched');expect(fixture.locator('#result')).to_have_text('Details opened')
    command('type Hello from CORE into Notes');expect(panel.locator('#summary')).to_contain_text('Literal: Hello from CORE')
    panel.locator('#approve').evaluate('(e)=>e.click()');status('Literal text inserted and verified');expect(fixture.locator('#notes')).to_have_value('Hello from CORE')
    command('click Delete account');status('Unsupported command')
    command('click Details');expect(panel.locator('#summary')).to_contain_text('Click Details')
    fixture.locator('button').first.evaluate("(e)=>e.style.marginLeft='20px'")
    panel.locator('#approve').evaluate('(e)=>e.click()');status('Control moved')
    print('PASS actual native Chromium DOM inventory, reviewed click, retained literal text, hidden/sensitive exclusion and stale target rejection')
    # Simulated final-only local speech drives the real tab API.
    panel.evaluate("""() => {class LocalSpeech {static async available(){return 'available'} start(){let one=[{transcript:'open new tab'}];one.isFinal=true;let interim=[{transcript:'open'}];interim.isFinal=false;this.onresult({resultIndex:0,results:[interim]});this.onresult({resultIndex:0,results:[one]});this.onresult({resultIndex:0,results:[one]});this.onend()} abort(){}}window.SpeechRecognition=LocalSpeech;}""")
    def tabs():
        return worker.evaluate("async()=> (await chrome.tabs.query({currentWindow:true})).map(t=>({id:t.id,active:t.active,index:t.index,status:t.status}))")
    before={t['id'] for t in tabs()}; panel.locator('#mic').evaluate('(e)=>e.click()');status('New tab opened')
    after=tabs(); ids={t['id'] for t in after};assert len(ids-before)==1,(before,after)
    new=next(iter(ids-before));assert next(t for t in after if t['active'])['id']==new
    # Both switches print the same text. Wait for each actual destination
    # instead of treating the previous status as a completion event.
    def switch_to(label,expected):
        command(label)
        end=time.monotonic()+5
        while time.monotonic()<end:
            observed=tabs()
            if any(t['active'] and t['id']==expected for t in observed):break
            time.sleep(.05)
        else:raise AssertionError((label,expected,observed))
        status('Switched tab')
    ordered=[t['id'] for t in sorted(after,key=lambda t:t['index'])]
    switch_to('previous tab',ordered[ordered.index(new)-1])
    switch_to('next tab',new)
    time.sleep(1)
    command('close tab');expect(panel.locator('#summary')).to_contain_text('Close selected')
    panel.locator('#approve').evaluate('(e)=>e.click()');status('Selected tab closed');assert new not in {t['id'] for t in tabs()}
    panel.locator('#stop').evaluate('(e)=>e.click()');status('Stopped')
    command('open new tab');status('Click CORE Live toolbar icon')
    print('PASS actual extension permission, selected-tab capture handled, visible controls, reviewed click and type, stale target, speech replay dedup, tabs and stop')
    # Serve the actual workspace under its only permitted origin. Every asset
    # is intercepted locally. Only recognition events and speech output are fake.
    from live_direct import SPEECH
    from urllib.parse import urlparse
    import mimetypes
    def serve(route):
        name=urlparse(route.request.url).path.removeprefix('/CORE-AI-WEB/') or 'index.html'
        file=(ROOT/name).resolve()
        if ROOT in file.parents and file.is_file():
            route.fulfill(path=file,content_type=mimetypes.guess_type(file)[0] or 'application/octet-stream')
        else:route.abort()
    ctx.route('https://thakur543.github.io/CORE-AI-WEB/**',serve)
    site=ctx.new_page()
    site.on('pageerror',lambda error:print('workspace script error',error,flush=True))
    def until(expr,timeout=12000):
        # requestAnimationFrame can be suspended on the background workspace tab.
        end=time.monotonic()+timeout/1000
        while time.monotonic()<end:
            if site.evaluate(expr):return
            site.wait_for_timeout(55)
        print('live',site.evaluate('''()=>[document.visibilityState,CoreLiveSession.floating(),coreLiveDialog.open,
         coreLiveDialog.dataset.sessionState,coreLiveDialog.dataset.pageControl,coreLiveActionMessage.textContent]'''),
         'fixture',fixture.evaluate('''()=>[document.visibilityState,document.hasFocus(),window.hits,window.arrows]'''),flush=True)
        raise AssertionError(expr)

    site.goto('https://thakur543.github.io/CORE-AI-WEB/')
    site.get_by_role('button',name='Use as guest',exact=True).click()
    site.evaluate(SPEECH)
    site.locator('#startLiveNow').click()
    until("CoreLiveSession.floating() && coreLiveDialog.dataset.pageControl==='ready'",timeout=14000)
    fixture.bring_to_front()
    fixture.evaluate("""()=>{
      result.textContent='Waiting';
      window.hits=0;window.arrows=0;
      const b=document.querySelector('button');
      b.addEventListener('click',()=>++window.hits);
      new MutationObserver(()=>{
        const arrow=document.querySelector('[data-core-live-arrow]');
        if(arrow&&arrow.getAnimations().length)++window.arrows
      }).observe(document.documentElement,{childList:true})
    }""")
    def speak(label):
        until("coreLiveDialog.dataset.sessionState==='listening'&&!mic.stopped",timeout=9000)
        site.evaluate('x=>say(x)',label)
        print('fixture voice',label,site.evaluate('''()=>[document.visibilityState,coreLiveDialog.dataset.pageControl,coreLiveActionMessage.textContent]'''),flush=True)
    def arm():
        fixture.bring_to_front()
        time.sleep(.5)
        subprocess.run(['xdotool','key','alt+shift+l'],check=True)
        until("coreLiveDialog.dataset.pageControl==='armed'",timeout=8500)
    assert fixture.evaluate('document.visibilityState==="visible"')
    until("CoreLiveSession.visible()&&CoreLiveSession.floating()")
    speak('click Details')
    until("coreLiveActionMessage.textContent.includes('Alt+Shift')")
    assert fixture.evaluate('hits')==0
    arm()
    speak('Please click on the Details button.')
    until("coreLiveActionMessage.textContent.includes('Clicked')")
    expect(fixture.locator('#result')).to_have_text('Details opened')
    assert fixture.evaluate('hits===1 && arrows>0 && !document.querySelector("[data-core-live-arrow]")')
    fixture.evaluate('''()=>{
      const a=document.createElement('a');a.textContent='World geography';a.href='#result';
      a.addEventListener('click',e=>{e.preventDefault();result.textContent='Section selected'});
      document.body.append(a);
      const form=document.createElement('form');
      form.innerHTML='<button type="button" onclick="++window.hits">Menu</button>';document.body.append(form);
      document.body.insertAdjacentHTML('beforeend',
        '<details id="extra"><summary>Dimensions</summary>Wide</details>'+
        '<div role="tablist"><button id="basketball" type="button" role="tab" aria-selected="false" aria-controls="rules">Game rules</button></div>'+
        '<section id="rules" role="tabpanel" aria-labelledby="basketball" hidden>Team size</section>'+
        '<button type="button" onclick="++window.hits">Unrelated</button>');
      document.getElementById('basketball').addEventListener('click',e=>{
        document.getElementById('rules').hidden=false;
        e.currentTarget.setAttribute('aria-selected','true');
      });
    }''')
    time.sleep(1)
    fixture.evaluate('''()=>{
      document.body.insertAdjacentHTML('beforeend',
        '<span id="tripLabel">Travel dates</span><div id="trip" role="button" aria-labelledby="tripLabel" aria-expanded="false" aria-controls="schedule"><svg width="20" height="20"></svg></div>'+
        '<section id="schedule" hidden>Saturday</section><div style="height:2300px"></div>');
      document.querySelector('#trip').addEventListener('click',e=>{
        document.querySelector('#schedule').hidden=false;
        e.currentTarget.setAttribute('aria-expanded','true');
      });
    }''')
    speak('Point to the Travel dates icon')
    until("coreLiveActionMessage.textContent.includes('Highlighted')")
    expect(fixture.locator('#schedule')).to_be_hidden()
    expect(fixture.locator('[data-core-live-hint]')).to_have_count(1)
    time.sleep(1)
    speak('click that')
    expect(fixture.locator('#schedule')).to_be_visible()
    expect(fixture.locator('[data-core-live-hint]')).to_have_count(0)
    time.sleep(1)
    speak('scroll down')
    until("coreLiveActionMessage.textContent.includes('Page moved')")
    assert fixture.evaluate('scrollY>0')
    time.sleep(1)
    speak('scroll to the top')
    until("coreLiveActionMessage.textContent.includes('Page moved')")
    assert fixture.evaluate('scrollY===0')
    time.sleep(1)
    speak('show numbers')
    until("coreLiveActionMessage.textContent.includes('15 seconds')")
    expect(fixture.locator('[data-core-live-hint="2"]')).to_be_visible()
    time.sleep(1)
    speak('Click number two')
    until("coreLiveActionMessage.textContent.includes('Clicked')")
    expect(fixture.locator('#result')).to_have_text('Section selected')
    assert fixture.evaluate('hits===1')
    time.sleep(1)
    speak('Show numbers')
    until("coreLiveActionMessage.textContent.includes('15 seconds')")
    fixture.evaluate("document.querySelector('button').style.marginLeft='10px'")
    time.sleep(1)
    speak('click number one')
    until("coreLiveActionMessage.textContent.includes('single visible')")
    assert fixture.evaluate('hits===1')
    print('PASS point then activate, icon disclosure, numbered choice, stale number and selected-tab scroll',flush=True)
    time.sleep(1)
    speak('click World geography')
    until("coreLiveActionMessage.textContent.includes('Clicked')")
    expect(fixture.locator('#result')).to_have_text('Section selected')
    time.sleep(1)
    speak('Click Dimensions')
    expect(fixture.locator('#extra')).to_have_attribute('open','')
    time.sleep(1)
    speak('Click Game rules tab')
    expect(fixture.locator('#rules')).to_be_visible()
    time.sleep(1)
    # Explicit postconditions on an already-open summary, an asynchronously
    # loaded panel and a tab which only becomes visible after the first action.
    fixture.evaluate("""()=>{
      window.ops=[];
      const surface=document.createElement('section');
      surface.innerHTML='<button id="charts" type="button" aria-controls="figures" aria-expanded="false">Chart options</button>'+
        '<div hidden id="figures"><div role="tablist"><button id="year" type="button" role="tab" aria-controls="chart" aria-selected="false">Yearly</button></div>'+
        '<div id="chart" role="tabpanel" aria-labelledby="year" hidden>Results</div></div>'+
        '<button type="button" id="nochange" aria-expanded="false" aria-controls="helpview">Footnotes</button>'+
        '<div id="helpview" hidden>Reference</div>';
      document.body.prepend(surface);
      charts.addEventListener('click',()=>{
        ops.push('charts');
        setTimeout(()=>{figures.hidden=!figures.hidden;charts.setAttribute('aria-expanded',String(!figures.hidden))},340);
      });
      year.addEventListener('click',()=>{
        ops.push('year');chart.hidden=false;year.setAttribute('aria-selected','true');
      });
      nochange.addEventListener('click',()=>{ops.push('noise');result.textContent='Unrelated update'});
      extra.querySelector('summary').addEventListener('click',()=>ops.push('summary'));
    }""")
    assert site.evaluate("coreLiveDialog.dataset.pageActions==='4'")
    def verify_command(command,expected,ops):
        time.sleep(1)
        speak(command)
        until("coreLiveActionMessage.textContent.includes("+json.dumps(expected)+")")
        assert fixture.evaluate('ops')==ops,(command,fixture.evaluate('ops'))
    actions=['charts','year']
    verify_command('Expand Chart options then select the Yearly tab then verify Yearly is selected then expand Dimensions',
                   'Verified all 4 steps',actions)
    expect(fixture.locator('#chart')).to_be_visible()
    verify_command('Is Chart options expanded?', 'It’s expanded',actions)
    verify_command('Select the Yearly tab then expand Chart options','Verified all 2 steps',actions)
    verify_command('Collapse Dimensions then expand Payment options','review',actions)
    verify_command('Collapse Dimensions then click Delete account', 'up to four',actions)
    verify_command('Check that Chart options is collapsed then collapse Dimensions','0 of 2 verified',actions)
    actions+=['noise']
    verify_command('Expand Footnotes then collapse Dimensions','couldn’t verify',actions)
    assert fixture.evaluate('extra.open')
    verify_command('Collapse Dimensions then verify Dimensions is collapsed','Verified all 2 steps',actions+['summary'])
    assert not fixture.evaluate('extra.open')
    print('PASS actual 4-step voice plan with delayed update, selected state, no duplicate toggle, unsafe suffix, failed verification and no retry',flush=True)
    time.sleep(1)
    speak('Expand Footnotes then expand Dimensions')
    fixture.wait_for_selector('[data-core-live-arrow]',state='attached')
    until("!!window.mic && !mic.stopped && mic.continuous")
    site.evaluate("say('wait',false)")
    site.evaluate("say('wait')")
    fixture.wait_for_timeout(950)
    assert not fixture.evaluate('extra.open')
    assert fixture.evaluate('ops')==actions+['summary']
    assert not site.evaluate('window.editorsOpened')
    print('PASS speech interruption with no replay or task editor',flush=True)
    # Resume after pausing. Replace the remaining step while a prior click is waiting
    # for evidence. The unrelated change must never trigger the queued expansion.
    site.evaluate("documentPictureInPicture.window.document.getElementById('liveStart').click()")
    time.sleep(1)
    speak('Expand Footnotes then expand Dimensions')
    fixture.wait_for_function("ops.filter(x=>x==='noise').length===2")
    until("!!window.mic && !mic.stopped && mic.continuous")
    fixture.wait_for_timeout(590)
    site.evaluate("say('actually collapse',false)")
    site.evaluate("say('Actually, collapse Chart options instead')")
    until("coreLiveActionMessage.textContent.includes('Verified the requested state')")
    assert fixture.evaluate("figures.hidden&&!extra.open&&ops.join(',')==='charts,year,noise,summary,noise,charts'")
    print('PASS final voice correction replaced only the remaining selected-tab work',flush=True)
    # A named destination can require revealing its parent first. An outside
    # tab with exactly the same name must never become an alternative.
    assert site.evaluate("coreLiveDialog.dataset.pageNested==='1'")
    fixture.evaluate("""()=>{
      window.ops=[];
      const outside=document.createElement('div');
      outside.id='elsewhere';
      outside.innerHTML='<div role="tablist"><button type="button" id="otherTab" role="tab" aria-controls="otherPane" aria-selected="false">Yearly</button></div>'+
          '<div role="tabpanel" id="otherPane" aria-labelledby="otherTab" hidden>Other</div>';
      document.body.prepend(outside);
      otherTab.addEventListener('click',()=>ops.push('outside'));
      year.setAttribute('aria-selected','false');chart.hidden=true;
    }""")
    start=time.monotonic()
    verify_command('Show me the Yearly tab in the Chart options panel','Verified all 2 steps',['charts','year'])
    print('SCOPED opening and selection after harness delay (seconds)',round(time.monotonic()-start-1,3),flush=True)
    assert fixture.evaluate("!figures.hidden&&!chart.hidden&&otherPane.hidden")
    fixture.evaluate('window.ops=[]')
    verify_command('In the Chart options section, select Yearly tab','Verified all 2 steps',[])
    verify_command('Chart options panel mein Yearly tab kholo','Verified all 2 steps',[])
    # This target is visible only outside the named section.
    fixture.evaluate("otherTab.innerText='Monthly'")
    verify_command('Select Monthly tab under Chart options panel','single visible',[])
    fixture.evaluate("""()=>{
      const duplicate=year.cloneNode(true);duplicate.id='duplicate';
      year.after(duplicate)
    }""")
    verify_command('Take me to Yearly tab in Chart options panel','single visible',[])
    fixture.evaluate("""()=>{
      document.getElementById('duplicate').remove();
      chart.setAttribute('aria-labelledby','year');
      elsewhere.append(chart);
    }""")
    verify_command('Switch to the Yearly tab inside the Chart options section','single visible',[])
    fixture.evaluate("""()=>{
      figures.append(chart);chart.hidden=true;year.setAttribute('aria-selected','false');
      charts.innerText='Course filters';year.innerText='Archive';otherTab.innerText='Archive';
    }""")
    verify_command('Course filters ప్యానెల్ లో Archive ట్యాబ్ తెరువు','Verified all 2 steps',['year'])
    verify_command('Course filters पैनल में Archive टैब दिखाओ','Verified all 2 steps',['year'])
    # Change the parent while the arrow is moving to the originally safe child.
    fixture.evaluate("""()=>{
      chart.hidden=true;year.setAttribute('aria-selected','false');
    }""")
    time.sleep(1)
    speak('Show Archive tab in Course filters panel')
    fixture.wait_for_selector('[data-core-live-arrow]',state='attached')
    fixture.evaluate("charts.replaceWith(charts.cloneNode(true))")
    until("coreLiveActionMessage.textContent.includes('Interrupted')")
    assert fixture.evaluate("ops.join(',')==='year' && chart.hidden")
    verify_command('Show payment tab in Course filters panel','review',['year'])
    verify_command('Show it tab in Course filters panel','up to four',['year'])
    verify_command('Show Archive tab in Course filters panel then click Details','up to four',['year'])
    fixture.evaluate("elsewhere.remove()")
    print('PASS scoped parent discovery, identical labels, reuse, missing and external content, substitution, sensitive commands and multilingual requests',flush=True)
    fixture.evaluate("document.getElementById('charts').parentElement.remove()")
    # A settings question can only point. The next completed voice turn
    # must request an explicit state for the same real switch.
    assert site.evaluate("coreLiveDialog.dataset.pageDisplay==='1'")
    fixture.evaluate("""()=>{
       window.ops=[];
       const box=document.createElement('section');box.id='choices';
       box.innerHTML='<button type="button" id="shade" role="switch" aria-checked="false">Dark mode</button>'+
         '<button type="button" id="lines" aria-pressed="true">Line numbers</button>'+
         '<button type="button" id="small" aria-pressed="mixed">Compact view</button>';
       document.body.prepend(box);
       box.addEventListener('click',e=>{
         const button=e.target,attr=button.id==='shade'?'aria-checked':'aria-pressed';
         ops.push(button.id);
         setTimeout(()=>button.setAttribute(attr,String(button.getAttribute(attr)!=='true')),160);
       })
    }""")
    verify_command('Turn it on','First ask',[])
    verify_command('Where do I turn on dark mode?', 'It’s off',[])
    expect(fixture.locator('[data-core-live-hint]')).to_have_count(1)
    verify_command('Can you turn it on for me?', 'now reports on',['shade'])
    assert fixture.evaluate("shade.getAttribute('aria-checked')==='true'")
    verify_command('Turn it off', 'First ask',['shade'])
    verify_command('Dark mode कहाँ है', 'It’s on',['shade'])
    verify_command('इसे ऑन करो', 'Already on',['shade'])
    verify_command('Line numbers ఎక్కడ ఉంది', 'It’s on',['shade'])
    verify_command('దాన్ని ఆఫ్ చేయి', 'now reports off',['shade','lines'])
    verify_command('Show me the compact view toggle', 'one visible display',['shade','lines'])
    verify_command('Where is the dark mode switch?', 'It’s on',['shade','lines'])
    fixture.evaluate("shade.replaceWith(shade.cloneNode(true))")
    verify_command('Switch it off', 'lost that switch',['shade','lines'])
    verify_command('Dark mode kahan hai', 'It’s on',['shade','lines'])
    fixture.evaluate("shade.after(shade.cloneNode(true))")
    verify_command('Ise off karo', 'lost that switch',['shade','lines'])
    verify_command('Where is dark mode?', 'one visible display',['shade','lines'])
    fixture.evaluate("choices.querySelector('button').remove()")
    verify_command('Show me dark mode', 'It’s on',['shade','lines'])
    fixture.keyboard.press('Escape')
    verify_command('Turn it off', 'lost that switch',['shade','lines'])
    verify_command('Where is dark mode?', 'It’s on',['shade','lines'])
    time.sleep(1)
    speak('Turn it off')
    fixture.wait_for_selector('[data-core-live-arrow]',state='attached')
    fixture.evaluate("shade.setAttribute('aria-checked','false')")
    until("coreLiveActionMessage.textContent.includes('Interrupted')")
    assert fixture.evaluate("ops.join(',')==='shade,lines'")
    fixture.evaluate("choices.remove()")
    print('PASS guided switch state, multilingual follow-up, no-op, expiry after use, identity, duplicate, takeover and changed state',flush=True)
    time.sleep(1)
    speak('Click Unrelated')
    until("coreLiveActionMessage.textContent.includes('single visible')")
    assert fixture.evaluate('hits===1')
    print('PASS exact named disclosure and linked tab, unknown button refused',flush=True)
    time.sleep(1)
    speak('click Menu')
    until("coreLiveActionMessage.textContent.includes('single visible')")
    assert fixture.evaluate('hits===1')
    speak('click Delete account')
    until("coreLiveActionMessage.textContent.includes('review')")
    # Both labels must be in view, even with the tall scroll fixture above.
    fixture.evaluate("""()=>{
       const b=document.querySelector('button'),copy=b.cloneNode(true);
       copy.id='duplicate';b.after(copy);
    }""")
    expect(fixture.get_by_role("button",name="Details",exact=True)).to_have_count(2)
    expect(fixture.locator('#duplicate')).to_be_in_viewport()
    expect(fixture.locator('button').first).to_be_in_viewport()
    speak('click details')
    until("coreLiveActionMessage.textContent.includes('single visible')")
    fixture.evaluate("document.querySelector('#duplicate').remove()")
    assert fixture.evaluate('hits===1')
    time.sleep(1)
    speak('tap details')
    fixture.wait_for_selector('[data-core-live-arrow]',state='attached')
    fixture.locator('button').first.evaluate("e=>e.style.marginLeft='40px'")
    until("coreLiveActionMessage.textContent.includes('Interrupted')")
    assert fixture.evaluate('hits===1')
    time.sleep(1)
    speak('click Details')
    fixture.wait_for_selector('[data-core-live-arrow]',state='attached')
    fixture.keyboard.press('Escape')
    until("coreLiveActionMessage.textContent.includes('Interrupted')")
    assert fixture.evaluate('hits===1')
    time.sleep(1)
    speak('click Details')
    fixture.wait_for_selector('[data-core-live-arrow]',state='attached')
    site.evaluate("documentPictureInPicture.window.document.getElementById('coreLiveClose').click()")
    fixture.wait_for_timeout(800)
    print('after stop',fixture.evaluate('''()=>[hits,!!document.querySelector('[data-core-live-arrow]')]'''),flush=True)
    assert fixture.evaluate('hits===1 && !document.querySelector("[data-core-live-arrow]")')
    assert site.evaluate("!coreLiveDialog.open && !CoreLiveSession.floating()")
    print("PASS real selected tab, floating microphone, animated direct click, duplicate speech, ambiguous/sensitive, move, Escape and Stop")
    ctx.close()
server.shutdown()
