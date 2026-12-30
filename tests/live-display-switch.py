"""Exercise the real DOM checks on local fixtures. Extension permission and
speech routing run separately in core-live-browser-extension.py."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
worker = (ROOT/'core-live-extension/worker.js').read_text()
app = (ROOT/'core-live-app.js').read_text()
names = ['dark mode','night mode','high contrast','large text','reduce motion',
         'compact view','line numbers','word wrap','gridlines']
with sync_playwright() as pw:
    opts = dict(headless=True, args=['--no-sandbox','--disable-dev-shm-usage'])
    if os.getenv('CHROMIUM_PATH'):
        opts['executable_path'] = os.environ['CHROMIUM_PATH']
    browser = pw.chromium.launch(**opts)
    page = browser.new_page(reduced_motion='reduce')
    page.route('**/*',lambda r:r.fulfill(body='<html><body><main></main></body></html>',content_type='text/html'))
    page.goto('https://fixture.invalid/')
    page.evaluate('() => {window.pageOp = '+worker[worker.index('async function pageOp('):worker.index('async function active(')]+'}')
    parse = app[app.index('  function displayCommand('):app.index('  function routeClick(')]
    normalize = app[app.index('  const normalizeUtterance='):].splitlines()[0]
    page.evaluate('() => {'+normalize+'\n'+parse+'\nwindow.parse=displayCommand}')
    def op(mode,**data):
        return page.evaluate('args=>pageOp(...args)',[mode,data])
    def prepare(cmd='findDisplay',name='dark mode',token='first'):
        return op('prepare',op=cmd,label=name,id='first' if cmd=='findDisplay' else 'second',
                  replaces=token,direct=True,kind='click')
    def show(name='dark mode'):
        point=prepare(name=name)
        assert point.get('id'),point
        assert op('point',id=point['id'],only=True)=={'ready':True}
        assert page.locator('[data-core-live-hint]').count()==1
        assert page.evaluate('hits')==0
        return point
    def setup(name='dark mode',pressed=False):
        page.evaluate("""([name,pressed])=>{
          window.hits=0;
          const main=document.querySelector('main');
          document.querySelectorAll("form").forEach(f=>f.remove());
          main.replaceChildren();
          const btn=document.createElement('button');btn.type='button';btn.textContent=name;
          const attr=pressed?'aria-pressed':'aria-checked';
          if(!pressed)btn.setAttribute('role','switch');
          btn.setAttribute(attr,'false');
          main.appendChild(btn);
          btn.addEventListener('click',()=>{
            ++hits;
            if(!window.noEffect)setTimeout(()=>btn.setAttribute(attr,'true'),55);
          });
          window.btn=btn;
        }""",[name,pressed])
    for i,name in enumerate(names):
        setup(name,i%2==1)
        for question in [f'Where do I turn on {name}?',f'Where is the {name} switch?',f'Show me the {name} toggle',
                         f'{name} kahan hai',f'{name} कहाँ है',f'{name} ఎక్కడ ఉంది']:
            assert page.evaluate('q=>parse(q)',question)==['findDisplay',name],question
        assert show(name)['enabled'] is False
        action=prepare('displayOn',name)
        assert op('point',id=action['id'],only=False)=={'ready':True}
        assert op('execute',id=action['id'],direct=True)=={'verified':True}
        assert page.evaluate('hits')==1
        assert prepare('displayOn',name)=={'code':'staleDisplay'}
    for command in ['Turn it on then send','Turn it on if safe','Turn it on and turn it off',
                    'Do not switch it on','Not dark mode','Where is payment?', 'Where is my account?',
                    'Please enable it tomorrow','Sure','Click that','Enable notifications','Yes']:
        assert page.evaluate('q=>parse(q)',command) is None,command
    for cmd,opname in [('Can you turn it on for me?', 'displayOn'),('Switch that off','displayOff'),
                       ('इसे ऑन करो','displayOn'),('దాన్ని ఆఫ్ చేయి','displayOff'),('Ise on karo','displayOn')]:
        assert page.evaluate('q=>parse(q)',cmd)==[opname],cmd
    setup()
    show()
    assert prepare('displayOff')=={'code':'alreadyOff'}
    assert page.evaluate('hits')==0
    setup()
    show()
    assert 'error' in prepare('repeatTarget')
    assert page.evaluate('hits')==0
    for mutate in ['btn.disabled=true','btn.hidden=true','btn.style.opacity="0"','btn.style.margin="20px"',
          'btn.replaceWith(btn.cloneNode(true))','btn.after(btn.cloneNode(true))','btn.textContent="Large text"',
          'btn.setAttribute("aria-checked","true")','btn.setAttribute("aria-checked","mixed")',
          'btn.setAttribute("aria-pressed","true")','btn.setAttribute("aria-label","Pay")',
          'btn.setAttribute("data-action","delete")','btn.setAttribute("type","submit")',
          'btn.setAttribute("form","redirect")','btn.setAttribute("aria-haspopup","true")',
          'btn.setAttribute("onclick","return false")','btn.setAttribute("popovertarget","t")',
          'document.body.appendChild(document.createElement("form")).appendChild(btn)',
          'window.dispatchEvent(new Event("pointermove"))','window.dispatchEvent(new Event("blur"))',
          'window.dispatchEvent(new Event("keydown"))','window.dispatchEvent(new Event("wheel"))',
          'window.__coreLiveHints.expires=0','btn.remove()']:
        setup()
        show()
        page.evaluate('()=>{'+mutate+'}')
        assert prepare('displayOn')=={'code':'staleDisplay'},mutate
        assert page.evaluate('hits')==0
    for forbidden in ['Buy','Send','High contrast and pay','Large text (submit)','Location','Notifications','Password']:
        setup(forbidden)
        assert prepare(name=forbidden)=={'code':'missingDisplay'}
    setup()
    show()
    assert prepare('displayOn',token='different')=={'code':'staleDisplay'}
    setup()
    show()
    action=prepare('displayOn')
    assert op('point',id=action['id'],only=False)=={'ready':True}
    page.evaluate('btn.style.transform="translateX(10px)"')
    assert 'error' in op('execute',id=action['id'],direct=True)
    assert page.evaluate('hits')==0
    setup()
    show()
    page.evaluate('window.noEffect=true')
    action=prepare('displayOn')
    assert op('point',id=action['id'],only=False)=={'ready':True}
    assert op('execute',id=action['id'],direct=True)=={'unverified':True}
    assert page.evaluate('hits')==1
    print('PASS nine display settings, 54 questions, missing state, interrupted, ambiguous and moved switches, one-use follow-ups and no effect')
    browser.close()
