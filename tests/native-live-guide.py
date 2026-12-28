"""Windows-independent desk action checks in a real browser with no external connections."""
import os,sys,threading
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tools"))
from core_live_overlay import steps_for,observed,local_phrase
assert local_phrase("CORE, please open Notepad.")=="open Notepad"
assert local_phrase("Hey CORE, follow my screen!")=="follow my screen"
assert local_phrase("Write This is CORE.")=="Write This is CORE."
from native_live_browser import Browser,Rejected,parse

assert steps_for('Open browser then open Notepad then write Blue whale')==['Open browser','open Notepad','write Blue whale']
assert steps_for('Open calculator phir open notepad')==['Open calculator','open notepad']
assert steps_for('Open browser then click Delete account')==[]
assert steps_for('Open browser then run a script')==[]
assert steps_for('Open browser then '+('open Notepad then '*6)+'open Projects')==[]
assert steps_for('Single question') is None
assert steps_for('browser kholo phir neeche jao')==['open browser','scroll down']
assert steps_for('ब्राउज़र खोलो फिर ऊपर जाओ')==['open browser','scroll up']
assert steps_for('బ్రౌజర్ తెరువు తర్వాత పైకి వెళ్ళు')==['open browser','scroll up']
assert steps_for('open Notepad then write browser kholo')==['open Notepad','write browser kholo']
assert not observed('Open Notepad','Notepad launch requested successfully.',None)
assert not observed('Click Example','Click dispatched; outcome not verified. Check browser.',None)
assert observed('Open Notepad','Notepad launch requested successfully.',object())
assert observed('scroll up','Browser scroll verified.',None)

with sync_playwright() as pw:
    args={'executable_path':os.environ['CORE_CHROMIUM']} if os.getenv('CORE_CHROMIUM') else {}
    b=pw.chromium.launch(headless=True,**args)
    ctx=b.new_context(service_workers='block');pg=ctx.new_page()
    ctx.route('**/*',lambda route:route.fulfill(status=200,content_type='text/html',
        body="""<!doctype html><button type="button" onclick="document.title='clicked'">Example</button>
        <button type="button">Delete account</button><div style="height:3500px"></div>"""))
    pg.goto('https://example.com/')
    class Fixture(Browser):
        def __init__(self):
            self.context=ctx;self.page=pg;self.closed=threading.Event()
            self.validator=lambda url:url=='https://example.com/'
            self.approve=lambda msg:True
    live=Fixture()
    flag=threading.Event()
    def do(text):return live.action(parse(text),flag)
    def reject(text,want):
        try:do(text)
        except Rejected as error:
            assert want in str(error),error
            return
        raise AssertionError('Should have stopped')
    assert 'Highlighted' in do('highlight Example')
    assert pg.title()=='' and pg.locator('button').first.evaluate("e=>e.getAnimations().length>0")
    reject('highlight Delete account','Sensitive')
    assert 'verified' in do('scroll down') and pg.evaluate('scrollY')>0
    assert 'verified' in do('scroll to top') and pg.evaluate('scrollY')==0
    reject('scroll up','edge')
    live.approve=lambda msg:False
    reject('scroll down','Declined')
    live.approve=lambda msg:(pg.evaluate('scrollTo(0,100)'),True)[-1]
    reject('scroll down','moved')
    assert pg.evaluate('scrollY')==100
    live.approve=lambda msg:(flag.set(),True)[-1]
    reject('scroll down','Stopped')
    assert pg.evaluate('scrollY')==100
    b.close()
print("PASS native plan guard, real visible highlighting, verified scroll, stale, denied and cancelled action checks")

with sync_playwright() as pw:
    b=pw.chromium.launch(headless=True,**args)
    ctx=b.new_context(service_workers='block');pg=ctx.new_page()
    ctx.route('**/*',lambda r:r.fulfill(content_type="text/html",body="""
    <button type=button>Explore</button>
    <label>Theme<select><option>Mint</option><option>Blue</option></select></label>
    <textarea aria-label="Scratch Notes"></textarea><span>Ready</span>"""))
    pg.goto('https://example.com/')
    live=Fixture();flag=threading.Event()
    for text in ('move cursor to Explore','select Blue from Theme','type Original into Scratch Notes',
                 'change Scratch Notes to Corrected','verify Ready'):
        assert observed(text,do(text),None),text
    assert pg.locator("select").input_value()=="Blue"
    assert pg.locator("textarea").input_value()=="Corrected"
    live.approve=lambda msg:(pg.locator("textarea").fill("My edit"),True)[-1]
    reject('change Scratch Notes to Wrong','changed')
    assert pg.locator("textarea").input_value()=="My edit"
    live.approve=lambda msg:(pg.locator("option").first.evaluate("e=>e.disabled=true"),True)[-1]
    reject('select Mint from Theme','changed')
    assert pg.locator("select").input_value()=="Blue"
    b.close()
print("PASS pointer, selection, own-write correction, manual edit and changed option protections")

# Exercise the actual web app bundle with local files at the expected public
# origin. Unrecognized tasks and unrelated pages cannot replace a guest draft.
from native_live_browser import CORE_PAGE,EXAMPLES
from urllib.parse import urlsplit
base=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    b=pw.chromium.launch(headless=True,**args)
    ctx=b.new_context(service_workers="block");pg=ctx.new_page()
    calls=[]
    def asset(route):
        url=route.request.url
        if not url.startswith(CORE_PAGE) or route.request.method!="GET":
            calls.append(url);return route.abort()
        relative=urlsplit(url).path.removeprefix('/CORE-AI-WEB/') or 'index.html'
        path=(base/relative).resolve()
        if not path.is_relative_to(base) or not path.is_file():return route.abort()
        return route.fulfill(path=path)
    ctx.route("**/*",asset)
    live=Fixture();flag=threading.Event()
    live.validator=lambda url:url==CORE_PAGE
    live.approve=lambda prompt:False
    reject('Build a shop','Declined')
    assert len(ctx.pages)==1 and not steps_for("build a shop then click Start plan")
    assert parse("Create a shop and publish it") is None
    live.approve=lambda prompt:True
    assert 'Projects opened and verified' in do('Hey CORE, please open projects.')
    page=live.page
    assert page.url==CORE_PAGE and page.locator('#page-projects').is_visible()
    assert page.locator("#coreLiveDetails").is_hidden()
    assert 'Verified in Core Code' in do('CORE, create an e-commerce website for my mobile shop.')
    assert page.locator("#taskList button").count()==1
    assert page.locator("#coreLiveTask").input_value()=="" and page.locator("#coreLiveTask").is_hidden()
    assert 'Verified in Core Code' in do('Wait, change the background to dark blue and make the logo smaller.')
    assert page.locator("#coreLiveTask").input_value()==""
    assert page.locator("#taskList button").count()==2
    assert "--bg:#091d38" in page.locator(".task-output:visible .site-code code").text_content()
    page.locator("#coreLiveTaskToggle").click()
    page.locator("#coreLiveTask").fill("My manual edit")
    page.locator("#coreLiveTaskToggle").click()
    reject("Learn Apex","existing guest task")
    assert page.locator("#coreLiveTask").input_value()=="My manual edit"
    assert not calls,calls
    b.close()
print("PASS Windows guest handoff, decline, direct Projects, checked shop and revision, no task box, manual takeover")
