"""Windows-independent desk action checks in a real browser with no external connections."""
import os,sys,threading
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tools"))
from core_live_overlay import steps_for,observed
from native_live_browser import Browser,Rejected,parse

assert steps_for('Open browser then open Notepad then write Blue whale')==['Open browser','open Notepad','write Blue whale']
assert steps_for('Open calculator phir open notepad')==['Open calculator','open notepad']
assert steps_for('Open browser then click Delete account')==[]
assert steps_for('Open browser then run a script')==[]
assert steps_for('Open browser then '+('open Notepad then '*6)+'open Projects')==[]
assert steps_for('Single question') is None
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
