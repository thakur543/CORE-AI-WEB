"""Exercise the actual CORE account, theme controls, navigation and chat in Chromium."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import functools, threading, os, hashlib, re
from playwright.sync_api import sync_playwright, expect

root=Path(__file__).resolve().parents[1]
from local_account_fixture import LocalAccountFixtureHandler
class Quiet(LocalAccountFixtureHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root))
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)+'/'
html=(root/'index.html').read_text()
hero=re.search(r'<div class="hero-row">.*?(?=\s*<div class="composer-card")',html,re.S).group().rstrip()
# The exact original markup includes the headline, hero copy and every art element.
assert hashlib.sha256(hero.encode()).hexdigest()=='d6cf21f8262b5d407cb138d1dfd12ee8a8eac00cce25585ddaa0eb554d0711ab'
ACCENTS=['violet','blue','emerald','rose','amber','graphite']
def settings(page,mobile=False):
    page.locator('#topSettingsButton').click()
    expect(page.locator('#page-settings')).to_be_visible()
    assert page.locator('#page-settings .appearance-settings').count()==0
    if mobile:page.locator('#navOpen').click()
    page.locator('#navProfile').click()
    display=page.locator('#navName').inner_text()
    expect(page.locator('#profileEdit')).to_have_text(display)
    assert page.locator('#profileMenu').get_by_text(display,exact=True).count()==1
    page.locator('#profileEdit').click()
    expect(page.locator('#page-profile')).to_be_visible()
    expect(page.locator('#personalProfileTitle')).to_have_text(display)
    expect(page.locator('#appearanceTitle')).to_have_text('Appearance')
def home(page,mobile=False):
    if mobile:page.locator('#navOpen').click()
    page.locator('#navNew').click()
    expect(page.locator('.hero-row')).to_be_visible()
def select(page,name,value):
    inp=page.locator(f'input[name={name}][value={value}]')
    if name=='uiAccent':
        expect(page.locator('#accentDropdown')).not_to_have_attribute('open','')
        page.locator('#accentTrigger').click()
        expect(page.locator('#accentDropdown')).to_have_attribute('open','')
        expect(page.locator('#accentDropdown .accent-option')).to_have_count(6)
        swatch=inp.locator('..').locator('.accent-swatch').evaluate('e=>getComputedStyle(e).backgroundColor')
    inp.locator('..').click()
    expect(inp).to_be_checked()
    page.wait_for_function("!document.querySelector('#appearanceReset').disabled")
    if name=='uiAccent':
        expect(page.locator('#accentDropdown')).not_to_have_attribute('open','')
        expect(page.locator('#accentSelectedSwatch')).to_have_attribute('data-swatch',value)
        expect(page.locator('#accentSelectedName')).to_have_text(value.title())
        assert page.locator('#accentSelectedSwatch').evaluate('e=>getComputedStyle(e).backgroundColor')==swatch
def sign_in(page,email,create):
    expect(page.locator('#accountDialog')).to_be_visible()
    if create:page.get_by_role('button',name='Create a local account',exact=True).click()
    page.locator('#accountKey').fill(email)
    page.locator('#accountPass').fill('synthetic appearance test passphrase')
    if create:page.locator('#accountRepeat').fill('synthetic appearance test passphrase')
    page.locator('#accountDialog button[type=submit]').click()
    expect(page.locator('#accountRemember').locator('..').locator('.core-glass-lens')).to_be_visible()
    page.get_by_role('button',name='Allow device storage',exact=True).click()
    expect(page.locator('#accountDialog')).to_be_hidden(timeout=30000)
    page.wait_for_function('CoreProfile.appearance().saved')
def mode(page,theme,accent,actual=None):
    expect(page.locator('html')).to_have_attribute('data-theme-mode',theme)
    expect(page.locator('html')).to_have_attribute('data-accent',accent)
    expect(page.locator('html')).to_have_attribute('data-theme',actual or theme)
def hero_signature(page):
    return page.locator('.hero-row').evaluate("""el=>[...el.querySelectorAll('h1,em,.eyebrow,.hero-copy,.neural-art,.neural-core,.neural-ring,.node,.orbit-label')].map(x=>{const s=getComputedStyle(x),b=x.getBoundingClientRect(),moving=x.matches('.neural-ring,.node');return [x.className,x.textContent,s.fontSize,s.color,s.backgroundColor,s.borderColor,moving?s.animationName:s.transform,s.fontFamily,moving?x.offsetWidth:Math.round(b.width),moving?x.offsetHeight:Math.round(b.height)]})""")
def mobile_alignment(page):
    # Modern and narrow Android viewports, a tall iPhone-like viewport, and
    # a short viewport like the browser with its keyboard visible.
    initial=page.viewport_size
    for width,height in [(412,753),(390,844),(360,640),(320,568),(600,900),(390,450)]:
        page.set_viewport_size({'width':width,'height':height})
        page.wait_for_function("document.querySelector('#page-command').classList.contains('active')&&!document.querySelector('#page-command').classList.contains('chat-active')")
        data=page.evaluate('''()=>{const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return {l:r.left,r:r.right,t:r.top,b:r.bottom,w:r.width,h:r.height,c:(r.left+r.right)/2}};
        const a=rect('.neural-art'),text=rect('.hero-row>div:first-child'),hero=rect('.hero-row'),bar=rect('#composerCard'),header=rect('.topbar');
        return {header,hero,text,bar,art:a,controls:['#navOpen','#startLiveNow','.runtime-indicator','#topSettingsButton'].map(rect),width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight}}''')
        assert data['scrollWidth']<=width+1,(width,height,data)
        controls=data['controls']
        assert all(c['w']>0 and c['l']>=0 and c['r']<=width+1 for c in controls),(width,height,controls)
        assert all(a['r']<=b['l']+1 for a,b in zip(controls,controls[1:])),(width,height,controls)
        assert max((c['t']+c['b'])/2 for c in controls)-min((c['t']+c['b'])/2 for c in controls)<=2,(width,height,controls)
        assert abs(data['text']['c']-width/2)<=2,(width,height,data)
        assert abs(data['bar']['c']-width/2)<=2,(width,height,data)
        assert data['hero']['b']<=data['bar']['t']+1,(width,height,data)
        assert data['text']['t']>=data['header']['b'],(width,height,data)
        if height>560:
            assert data['art']['w']>0 and abs(data['art']['c']-width/2)<=2,(width,height,data)
            assert data['art']['t']>data['text']['b'] and data['art']['b']<data['bar']['t'],(width,height,data)
            # The text+orbit block is vertically balanced in the actual
            # available hero area, rather than leaving a large lower gap.
            assert abs((data['text']['t']-data['hero']['t'])-(data['hero']['b']-data['art']['b']))<=35,(width,height,data)
        if data['scrollHeight']<=height+2:
            assert 0<=height-data['bar']['b']<=28,(width,height,data)
        if width==412 and height==753:
            assert data['scrollHeight']<=height+2,(width,height,data)
            if os.environ.get('CORE_UI_CAPTURE'):page.screenshot(path=os.environ['CORE_UI_CAPTURE']+'/mobile-balanced-home.png')
    page.set_viewport_size(initial)
    page.locator('#topSettingsButton').click()
    expect(page.locator('#page-settings')).to_be_visible()
    expect(page.locator('#topSettingsButton')).to_have_accessible_name('Settings')
    home(page,True)
    print('PASS six mobile viewport sizes: aligned header, centered hero/orbit, composer and Settings gear',flush=True)
def settings_gear(page):
    button=page.locator('#topSettingsButton')
    expect(button).to_have_accessible_name('Settings')
    expect(button).to_have_text('Settings')
    gear=button.locator('svg.settings-gear')
    expect(gear).to_be_visible()
    assert gear.evaluate("e=>getComputedStyle(e).animationName==='core-settings-gear'&&getComputedStyle(e).animationIterationCount==='infinite'&&e.getAnimations().length===1")
    before=gear.evaluate('e=>getComputedStyle(e).transform')
    page.wait_for_timeout(240)
    assert gear.evaluate('e=>getComputedStyle(e).transform')!=before
    page.emulate_media(reduced_motion='reduce')
    page.wait_for_function("getComputedStyle(document.querySelector('#topSettingsButton .settings-gear')).animationName==='none'")
    page.emulate_media(reduced_motion='no-preference')
    page.wait_for_function("getComputedStyle(document.querySelector('#topSettingsButton .settings-gear')).animationName==='core-settings-gear'")
    button.click();expect(page.locator('#page-settings')).to_be_visible()
    home(page);expect(button).to_be_visible()
    print('PASS Settings label, rotating gear, reduced motion, and navigation',flush=True)
def orbit_motion(page):
    # The CSS animations must run continuously, independently of theme or accents.
    art=page.locator('.neural-art');expect(art).to_be_visible()
    rings=page.locator('.neural-ring')
    dots=page.locator('.neural-art .node')
    expect(rings).to_have_count(3);expect(dots).to_have_count(5)
    assert rings.evaluate_all("""els=>els.every(e=>{const s=getComputedStyle(e);return s.animationName==='core-orbit-rotate'&&s.animationTimingFunction==='linear'&&s.animationIterationCount==='infinite'&&e.getAnimations().length===1})""")
    assert dots.evaluate_all("""els=>els.every(e=>{const s=getComputedStyle(e);return s.animationName==='core-node-breathe'&&s.animationIterationCount==='infinite'&&e.getAnimations().length===1})""")
    # Check actual changing transforms, not merely existence of keyframes.
    before=rings.evaluate_all("els=>els.map(e=>getComputedStyle(e).transform)")
    page.wait_for_timeout(350)
    after=rings.evaluate_all("els=>els.map(e=>getComputedStyle(e).transform)")
    assert all(a!=b for a,b in zip(before,after)),(before,after)
    # Freeze/pick representative animation phases to verify that each node dims
    # and brightens at its actual endpoints.
    assert dots.evaluate_all("""els=>els.every(e=>{const a=e.getAnimations()[0],d=a.effect.getTiming().duration,delay=a.effect.getTiming().delay;a.pause();a.currentTime=delay+2*d+1;const dim=+getComputedStyle(e).opacity;a.currentTime=delay+3*d-1;const bright=+getComputedStyle(e).opacity;a.play();return dim<=.45&&bright>=.98})""")
    # Label rectangles must clear the full swept radius, not merely the first
    # frame. Check each desktop/tablet layout and both fixed theme variants.
    for width in (1440,1280,1024,820):
        page.set_viewport_size({'width':width,'height':960})
        margins=art.evaluate("""el=>{const b=el.getBoundingClientRect(),cx=(b.left+b.right)/2,cy=(b.top+b.bottom)/2,scale=b.width/el.offsetWidth,r=Math.max(...[...el.querySelectorAll('.neural-ring')].map(x=>Math.max(x.offsetWidth,x.offsetHeight)))*scale/2;return [...el.querySelectorAll('.orbit-label')].map(x=>{const z=x.getBoundingClientRect(),dx=Math.max(z.left-cx,0,cx-z.right),dy=Math.max(z.top-cy,0,cy-z.bottom);return {label:x.textContent,gap:Math.hypot(dx,dy)-r}})}""")
        assert all(x['gap']>=4 for x in margins),(width,margins)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),width
        if width>=1280:
            assert art.bounding_box()['width']>=300
            assert page.locator('.hero-row h1').evaluate('el=>parseFloat(getComputedStyle(el).fontSize)')>=54
    page.set_viewport_size({'width':1440,'height':960})
    page.emulate_media(reduced_motion='reduce')
    # Media emulation is applied on a rendering frame. Poll the exact
    # expected computed styles instead of sampling during that transition.
    page.wait_for_function("""()=>{const r=[...document.querySelectorAll('.neural-art .neural-ring')],d=[...document.querySelectorAll('.neural-art .node')];return r.length===3&&d.length===5&&r.every(e=>getComputedStyle(e).animationName==='none')&&d.every(e=>getComputedStyle(e).animationName==='none'&&getComputedStyle(e).opacity==='1')}""",timeout=3000)
    page.emulate_media(reduced_motion='no-preference')
    page.wait_for_function("""()=>{const r=[...document.querySelectorAll('.neural-art .neural-ring')];return r.length===3&&r.every(e=>getComputedStyle(e).animationName==='core-orbit-rotate')}""",timeout=3000)
    print('PASS CORE orbit: continuous rotation, node dim/glow, label clearance at four viewport widths, reduced motion',flush=True)
def contrast(page):
    # WCAG contrast for normal text and primary actions, across all modes and accents.
    pairs=page.evaluate("""()=>{let s=getComputedStyle(document.documentElement);return ['--ui-text','--ui-sub','--ui-muted','--ui-accent'].map(k=>[s.getPropertyValue(k).trim(),s.getPropertyValue('--ui-surface').trim()]).concat([['#ffffff',s.getPropertyValue('--ui-action').trim()]])}""")
    def lum(c):
        c=tuple(int(c[i:i+2],16)/255 for i in (1,3,5))
        return sum(w*(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for w,x in zip((.2126,.7152,.0722),c))
    for a,b in pairs:
        l,h=sorted((lum(a),lum(b)));assert (h+.05)/(l+.05)>=4.5,(a,b)
def no_overflow(page):
    assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth+1'),page.evaluate('[document.documentElement.scrollWidth,innerWidth]')
def glass_controls(page,mobile=False):
    page.locator('#topSettingsButton').click()
    buddy=page.locator('#buddyEnabled')
    expect(buddy).to_be_visible()
    shell=buddy.locator('..')
    lens=shell.locator('.core-glass-lens')
    track=shell.locator('.core-glass-track')
    expect(shell).to_have_class('core-glass-switch')
    paint="""e=>{const l=e.querySelector('.core-glass-lens'),t=e.querySelector('.core-glass-track'),s=getComputedStyle(l),q=getComputedStyle(t);return [s.width,s.height,s.borderRadius,s.backgroundImage,s.boxShadow,s.backdropFilter,q.backgroundColor,q.width,q.height,q.borderRadius]}"""
    initial=buddy.is_checked()
    if initial:buddy.click();expect(buddy).not_to_be_checked();expect(buddy).to_be_enabled()
    page.wait_for_timeout(650)
    off=shell.evaluate(paint)
    assert off[:2]==['47px','34px'] and off[7:9]==['58px','26px'],off
    assert 'blur(' in off[5],off
    assert lens.evaluate("e=>new DOMMatrixReadOnly(getComputedStyle(e).transform).e")==0
    # Click the actual native checkbox. Inspect the browser's generated motion
    # frames, not merely its declared duration or final transform.
    frames=buddy.evaluate("""e=>{e.click();const a=e.parentElement.querySelector('.core-glass-lens').getAnimations()[0];return a?.effect.getKeyframes().map(k=>{const m=new DOMMatrixReadOnly(k.transform);return [m.e,m.a,m.d]})}""")
    assert len(frames)>=32,frames
    assert frames[0][0]==0 and frames[-1]==[17,1,1],frames
    assert max(f[0] for f in frames)>18 and max(f[1] for f in frames)>1.20 and min(f[1] for f in frames)<.97,frames
    expect(buddy).to_be_checked();expect(buddy).to_be_enabled()
    page.wait_for_timeout(650)
    on=shell.evaluate(paint)
    assert on[6]!=off[6],on
    assert track.evaluate("e=>getComputedStyle(e).backgroundColor") == page.evaluate("()=>{const s=document.createElement('span');s.style.backgroundColor='var(--ui-accent)';document.body.append(s);const c=getComputedStyle(s).backgroundColor;s.remove();return c}")
    assert lens.evaluate("e=>new DOMMatrixReadOnly(getComputedStyle(e).transform).e")==17
    buddy.focus();page.keyboard.press('Space')
    expect(buddy).not_to_be_checked();expect(buddy).to_be_enabled()
    page.wait_for_timeout(650)
    assert lens.evaluate("e=>new DOMMatrixReadOnly(getComputedStyle(e).transform).e")==0
    if initial:buddy.click();expect(buddy).to_be_checked();expect(buddy).to_be_enabled()
    for key in ['webToggleSettings','imageLocal']:
        button=page.locator('#'+key);wrapper=button.locator('..')
        before=button.get_attribute('aria-pressed')
        for value in ['false','true']:
            if button.get_attribute('aria-pressed')!=value:button.click()
            expect(button).to_have_attribute('aria-pressed',value)
            page.wait_for_timeout(650)
            assert wrapper.evaluate(paint)==(on if value=='true' else off),(key,value,wrapper.evaluate(paint),on if value=='true' else off)
        if button.get_attribute('aria-pressed')!=before:button.click()
        expect(button).to_have_attribute('aria-pressed',before)
    page.wait_for_timeout(650)
    adapt=page.locator('#adaptToggle')
    assert adapt.locator('..').evaluate(paint)==(on if adapt.get_attribute('aria-pressed')=='true' else off)
    page.emulate_media(reduced_motion='reduce')
    prior=buddy.is_checked()
    still=buddy.evaluate("""e=>{e.click();return e.parentElement.querySelector('.core-glass-lens').getAnimations().length}""")
    assert still==0
    expect(buddy).to_be_checked(checked=not prior);expect(buddy).to_be_enabled()
    buddy.click();expect(buddy).to_be_checked(checked=prior);expect(buddy).to_be_enabled()
    page.emulate_media(reduced_motion='no-preference')
    no_overflow(page)
    if os.environ.get('CORE_UI_CAPTURE'):
        page.locator('#webToggleSettings').scroll_into_view_if_needed()
        page.screenshot(path=os.environ['CORE_UI_CAPTURE']+('/glass-mobile.png' if mobile else '/glass-desktop.png'))
        page.locator('#buddyEnabled').scroll_into_view_if_needed()
        page.screenshot(path=os.environ['CORE_UI_CAPTURE']+('/buddy-glass-mobile.png' if mobile else '/buddy-glass-desktop.png'))
    home(page,mobile)
    print('PASS reference glass capsule, true spring keyframes, accent track, keyboard and reduced motion',flush=True)
def dynamic_glass(page):
    page.locator('#navProfile').click();page.locator('#profileMemory').click()
    recall=page.locator('input[data-setting=recall]')
    expect(recall).to_be_visible()
    original=recall.is_checked()
    # The memory panel must not replace this switch mid-spring.
    assert recall.evaluate("""e=>{window.__glassProbe=e;e.click();return e.parentElement.querySelector('.core-glass-lens').getAnimations().length===1}""")
    expect(recall).to_be_checked(checked=not original)
    page.wait_for_function(f'CoreProfile.view().settings.recall==={str(not original).lower()}')
    page.wait_for_timeout(650)
    assert recall.evaluate('e=>e===window.__glassProbe')
    assert page.locator('input[data-setting=auto]').is_disabled()==original
    recall.click();expect(recall).to_be_checked(checked=original)
    page.wait_for_function(f'CoreProfile.view().settings.recall==={str(original).lower()}')
    page.locator('#navDrawer [data-page=plugins]').click()
    plug=page.locator('input[data-toggle-plugin]').first
    expect(plug).to_be_visible()
    original=plug.is_checked()
    assert plug.evaluate("""e=>{e.click();return e.parentElement.querySelector('.core-glass-lens').getAnimations().length===1}""")
    expect(plug).to_be_checked(checked=not original)
    page.wait_for_timeout(650)
    plug.click();expect(plug).to_be_checked(checked=original)
    home(page)
    print('PASS dynamically rendered memory and plugin switches retain real spring motion',flush=True)
def set_glass_tint(page,value):
    slider=page.locator('#glassTint')
    expect(slider).to_be_visible()
    slider.fill(str(value))
    page.wait_for_function(f'CoreProfile.appearance().glass==={value}')
    expect(slider).to_be_enabled()
    expect(page.locator('html')).to_have_attribute('data-glass-tint',str(value))
    expect(slider).to_have_value(str(value))
def surface_controls(page,mobile=False):
    settings(page,mobile)
    start=page.locator('#startLiveNow');gear=page.locator('#topSettingsButton')
    shader=lambda loc:loc.evaluate("e=>[getComputedStyle(e).backgroundColor,getComputedStyle(e).backdropFilter]")
    set_glass_tint(page,0);page.wait_for_timeout(350)
    clear=shader(start);clear_gear=shader(gear)
    assert 'blur(0px)' in clear[1] and 'blur(0px)' in clear_gear[1],(clear,clear_gear)
    def transparent(color):return color=='rgba(0, 0, 0, 0)' or color.endswith('/ 0)')
    assert transparent(clear[0]) and transparent(clear_gear[0]),(clear,clear_gear)
    assert page.locator('.glass-preview-material').evaluate("e=>getComputedStyle(e).backgroundImage")=='none'
    assert transparent(shader(page.locator('.glass-preview-material'))[0])
    if os.environ.get('CORE_UI_CAPTURE'):page.screenshot(path=os.environ['CORE_UI_CAPTURE']+('/clear-mobile.png' if mobile else '/clear-desktop.png'))
    set_glass_tint(page,100);page.wait_for_timeout(350)
    tinted=shader(start);tinted_gear=shader(gear)
    assert 'blur(16px)' in tinted[1] and 'blur(16px)' in tinted_gear[1],(tinted,tinted_gear)
    assert clear[0]!=tinted[0] and clear_gear[0]!=tinted_gear[0]
    # Actual scroll-edge treatment stays visible and the navigation remains reachable.
    page.evaluate('window.scrollTo(0,document.documentElement.scrollHeight)')
    page.wait_for_function('document.querySelector(".topbar").dataset.glassScrolled==="true"')
    assert page.locator('.topbar').bounding_box()['y']>=-2
    assert page.locator('.topbar').evaluate("e=>getComputedStyle(e).position==='sticky'&&getComputedStyle(e).backdropFilter.includes('blur')")
    if os.environ.get('CORE_UI_CAPTURE'):page.screenshot(path=os.environ['CORE_UI_CAPTURE']+('/tinted-mobile.png' if mobile else '/tinted-desktop.png'))
    set_glass_tint(page,0)
    page.locator('#topSettingsButton').click()
    buddy=page.locator('#buddyEnabled');before=buddy.is_checked()
    if not before:buddy.click();expect(buddy).to_be_checked();expect(buddy).to_be_enabled()
    home(page,mobile)
    label=page.locator('#coreBuddy .core-buddy-caption');expect(label).to_be_visible()
    assert 'blur(0px)' in shader(label)[1] and transparent(shader(label)[0])
    assert transparent(shader(page.locator('#composerCard'))[0])
    if os.environ.get('CORE_UI_CAPTURE'):page.screenshot(path=os.environ['CORE_UI_CAPTURE']+('/buddy-surface-mobile.png' if mobile else '/buddy-surface-desktop.png'))
    page.locator('#topSettingsButton').click()
    if not before:buddy.click();expect(buddy).not_to_be_checked();expect(buddy).to_be_enabled()
    home(page,mobile)
    print('PASS clear/tinted slider, adaptive scroll edge, Buddy and top controls',flush=True)
def composer_icons(page,followup=False,test_motion=False):
    input_id='followupInput' if followup else 'promptInput'
    send=page.locator('#followupSend' if followup else '#sendButton')
    mic=page.locator(f'[data-voice="{input_id}"]')
    plus=page.locator('#followupAttachButton' if followup else '#attachButton')
    composer=page.locator('.inline-composer' if followup else '#composerCard')
    expect(send).to_be_visible();expect(mic).to_be_visible();expect(plus).to_be_visible()
    expect(composer.locator('.composer-footnote,.web-notice,.composer-top')).to_have_count(0)
    expect(page.locator('#'+input_id)).to_have_attribute('placeholder','Work with CORE AI…')
    expect(page.locator('#'+input_id)).to_have_accessible_name('Work with CORE AI')
    expect(send).to_have_text('↗')
    expect(send).to_have_accessible_name('Send')
    expect(mic).to_have_accessible_name('Voice and language')
    assert mic.inner_text()=='' and mic.locator('svg rect').count()==1
    for button in (plus,mic,send):
        box=button.bounding_box()
        assert box and abs(box['width']-44)<1 and abs(box['height']-44)<1,box
    assert send.evaluate("el=>getComputedStyle(el).borderRadius")=='50%'
    for bare in (plus,mic):
        assert bare.evaluate("""el=>{const s=getComputedStyle(el);return s.borderRadius==='0px'&&s.backgroundColor==='rgba(0, 0, 0, 0)'&&s.borderTopWidth==='0px'&&s.boxShadow==='none'}""")
    assert send.evaluate("""el=>getComputedStyle(el).backgroundColor===(()=>{const x=document.createElement('span');x.style.color='var(--ui-action)';el.append(x);const c=getComputedStyle(x).color;x.remove();return c})()""")
    assert mic.evaluate("el=>getComputedStyle(el,'::before').content")=='none'
    m,b=mic.bounding_box(),send.bounding_box()
    assert 0<=b['x']-m['x']-m['width']<=12 and abs(b['y']-m['y'])<=1,(m,b)
    plus.click();expect(page.locator('#composerAddMenu')).to_be_visible()
    expect(page.locator('#composerAddMenu .composer-menu-notice')).to_contain_text('Photos and video stay local')
    expect(page.locator('#composerAddMenu .web-notice')).to_contain_text('Public questions')
    page.wait_for_timeout(270)
    assert plus.locator('svg').evaluate("""el=>{const s=getComputedStyle(el);return s.transitionDuration==='0.22s'&&Math.abs(new DOMMatrix(s.transform).b)>.6}""")
    page.keyboard.press('Escape');expect(page.locator('#composerAddMenu')).to_be_hidden()
    page.wait_for_timeout(270)
    assert plus.locator('svg').evaluate("""el=>Math.abs(new DOMMatrix(getComputedStyle(el).transform).b)<.01""")
    if test_motion:
        page.emulate_media(reduced_motion='reduce')
        plus.click();expect(page.locator('#composerAddMenu')).to_be_visible()
        assert plus.locator('svg').evaluate("""el=>{const s=getComputedStyle(el);return s.transitionDuration==='0s'&&Math.abs(new DOMMatrix(s.transform).b)>.6}""")
        page.keyboard.press('Escape');expect(page.locator('#composerAddMenu')).to_be_hidden()
        page.emulate_media(reduced_motion='no-preference')
        expect(send).to_be_enabled();send.hover();page.wait_for_timeout(250)
        assert send.evaluate("el=>getComputedStyle(el).transitionDuration").startswith('0.18s')
        assert send.locator('span').evaluate("el=>getComputedStyle(el).transform")!='none'
        page.emulate_media(reduced_motion='reduce')
        assert send.evaluate("el=>getComputedStyle(el).transitionDuration")=='0s'
        assert send.locator('span').evaluate("el=>getComputedStyle(el).transform")=='none'
        page.emulate_media(reduced_motion='no-preference')
    mic.click();expect(page.locator('#voiceDialog')).to_be_visible()
    assert mic.locator('svg').evaluate("el=>getComputedStyle(el).animationName")=='core-mic-breathe'
    page.emulate_media(reduced_motion='reduce')
    assert mic.locator('svg').evaluate("el=>getComputedStyle(el).animationName")=='none'
    page.emulate_media(reduced_motion='no-preference')
    expect(page.locator('#voiceBar')).to_be_hidden()
    page.locator('#voiceClose').click();expect(page.locator('#voiceDialog')).to_be_hidden()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True,args=['--no-sandbox','--disable-dev-shm-usage'],**({'executable_path':os.environ['CHROMIUM_PATH']} if os.environ.get('CHROMIUM_PATH') else {}))
        ctx=browser.new_context(service_workers='block',color_scheme='light',viewport={'width':1440,'height':960})
        ctx.route('**/*',lambda route: route.continue_() if route.request.url.startswith(url) else route.abort())
        page=ctx.new_page();errors=[];page.on('pageerror',lambda err:errors.append(str(err)))
        page.goto(url);page.get_by_role('button',name='Use as guest',exact=True).click()
        mode(page,'dark','violet')
        expect(page.locator('html')).to_have_attribute('data-glass-tint','0')
        composer_icons(page,test_motion=True)
        orbit_motion(page)
        settings_gear(page)
        glass_controls(page)
        dynamic_glass(page)
        surface_controls(page)
        original=hero_signature(page)
        expect(page.locator('.right-column,.pulse-card,.workspace-extras')).to_have_count(0)
        expect(page.locator('#runtimeLabel')).to_be_visible()
        if os.environ.get('CORE_UI_CAPTURE'):page.screenshot(path=os.environ['CORE_UI_CAPTURE']+'/home-dark.png')
        settings(page)
        for theme in ('light','dim','dark','lights-out'):
            expected={'light':'rgb(244, 246, 249)','dim':'rgb(21, 32, 43)','dark':'rgb(10, 10, 11)','lights-out':'rgb(0, 0, 0)'}[theme]
            select(page,'uiTheme',theme)
            assert page.locator('body').evaluate('e=>getComputedStyle(e).backgroundColor')==expected
            expect(page.locator('.background-option')).to_have_count(4)
            for accent in ACCENTS:
                select(page,'uiAccent',accent);mode(page,theme,accent);contrast(page)
                page.wait_for_function("()=>{const t=document.querySelector('#webToggleSettings').parentElement.querySelector('.core-glass-track');const probe=document.createElement('span');probe.style.backgroundColor='var(--ui-accent)';document.body.append(probe);const same=getComputedStyle(t).backgroundColor===getComputedStyle(probe).backgroundColor;probe.remove();return same}")
        page.locator('#accentTrigger').focus();page.keyboard.press('Enter')
        expect(page.locator('#accentDropdown')).to_have_attribute('open','')
        page.keyboard.press('Escape');expect(page.locator('#accentDropdown')).not_to_have_attribute('open','')
        expect(page.locator('#accentTrigger')).to_be_focused()
        select(page,'uiTheme','system');mode(page,'system','graphite','light')
        page.emulate_media(color_scheme='dark');mode(page,'system','graphite','dark')
        page.emulate_media(color_scheme='light');mode(page,'system','graphite','light')
        select(page,'uiTheme','light');select(page,'uiAccent','blue')
        if os.environ.get('CORE_UI_CAPTURE'):page.screenshot(path=os.environ['CORE_UI_CAPTURE']+'/settings-light.png')
        home(page);assert hero_signature(page)==original
        composer_icons(page)
        no_overflow(page)
        if os.environ.get('CORE_UI_CAPTURE'):page.screenshot(path=os.environ['CORE_UI_CAPTURE']+'/home-light.png')
        # Existing chat, source attribution and Live control remain usable in light mode.
        page.locator('#promptInput').fill('25 + 37');page.locator('#sendButton').click()
        expect(page.locator('.message.assistant').last).to_contain_text('62',timeout=30000)
        composer_icons(page,followup=True,test_motion=True)
        page.locator('#followupInput').fill('Now subtract 5');page.locator('#followupSend').click()
        expect(page.locator('.message.assistant').last).to_contain_text('57',timeout=30000)
        if os.environ.get('CORE_UI_CAPTURE'):page.screenshot(path=os.environ['CORE_UI_CAPTURE']+'/chat-light.png')
        page.keyboard.press('Control+Shift+Space');expect(page.locator('#coreLiveDialog')).to_be_visible()
        assert page.locator('#coreLiveDialog').evaluate('el=>getComputedStyle(el).colorScheme')=='dark'
        page.locator('#coreLiveTaskToggle').click()
        page.locator('#coreLiveAdvanced > summary').click()
        page.locator('#livePersonal summary').click()
        review=page.locator('#liveReview');expect(review).to_be_visible()
        assert review.locator("..").locator(".core-glass-lens").evaluate("e=>e.offsetWidth===47")
        old_review=review.is_checked();review.click();expect(review).to_be_checked(checked=not old_review);review.click();expect(review).to_be_checked(checked=old_review)
        page.locator('#coreLiveClose').click()
        settings(page);page.locator('#appearanceReset').click();mode(page,'dark','violet');expect(page.locator('#accentSelectedName')).to_have_text('Violet')
        select(page,'uiTheme','light');select(page,'uiAccent','rose')
        page.locator('#topSettingsButton').click();page.once('dialog',lambda d:d.accept());page.locator('#settingsLogout').click()
        expect(page.locator('#accountDialog')).to_be_visible();mode(page,'dark','violet')
        sign_in(page,'appearance-one@example.test',True);mode(page,'dark','violet')
        settings(page);select(page,'uiTheme','dim');select(page,'uiAccent','emerald');set_glass_tint(page,78)
        expect(page.locator('#personalEmail')).to_have_value('appearance-one@example.test')
        page.locator('#personalName').fill('Fixture Profile')
        page.locator('#personalEmail').fill('contact@example.test')
        png=page.evaluate("""()=>{const c=document.createElement('canvas');c.width=320;c.height=200;const x=c.getContext('2d');x.fillStyle='#7654bc';x.fillRect(0,0,320,200);return c.toDataURL('image/png').split(',')[1]}""")
        import base64
        page.locator('#personalPhoto').set_input_files({'name':'fixture.png','mimeType':'image/png','buffer':base64.b64decode(png)})
        expect(page.locator('#personalAvatar img')).to_be_visible()
        page.locator('#personalSave').click()
        expect(page.locator('#personalStatus')).to_have_text('Profile saved.')
        expect(page.locator('#navName')).to_have_text('Fixture Profile')
        expect(page.locator('#personalProfileTitle')).to_have_text('Fixture Profile')
        expect(page.locator('#navAvatar img')).to_be_visible()
        assert page.evaluate("CoreProfile.personal().photo.startsWith('data:image/jpeg;base64,')")
        assert page.evaluate("CoreProfile.personal().signInEmail==='appearance-one@example.test'")
        page.reload();page.wait_for_function('CoreProfile.appearance().saved');mode(page,'dim','emerald')
        expect(page.locator('#navName')).to_have_text('Fixture Profile')
        expect(page.locator('#personalProfileTitle')).to_have_text('Fixture Profile')
        expect(page.locator('#navAvatar img')).to_be_visible()
        settings(page)
        expect(page.locator('#glassTint')).to_have_value('78')
        expect(page.locator('#personalEmail')).to_have_value('contact@example.test')
        page.locator('#personalRemove').click();page.locator('#personalSave').click()
        expect(page.locator('#personalStatus')).to_have_text('Profile saved.')
        expect(page.locator('#navAvatar img')).to_have_count(0)
        page.locator('#topSettingsButton').click();page.locator('#settingsLogout').click();expect(page.locator('#accountDialog')).to_be_visible()
        mode(page,'dark','violet')
        sign_in(page,'appearance-two@example.test',True);mode(page,'dark','violet');assert page.evaluate("CoreProfile.personal().email==='appearance-two@example.test' && !CoreProfile.personal().photo")
        settings(page);expect(page.locator('#glassTint')).to_have_value('0');select(page,'uiAccent','amber')
        page.locator('#topSettingsButton').click();page.locator('#settingsLogout').click();expect(page.locator('#accountDialog')).to_be_visible()
        sign_in(page,'appearance-one@example.test',False);mode(page,'dim','emerald');expect(page.locator('html')).to_have_attribute('data-glass-tint','78')
        assert not errors,errors
        print('PASS desktop: all 24 background/colour combinations, contrast, system changes, hero styles, chat, Live, reset and separate encrypted accounts',flush=True)
        ctx.close()
        mobile=browser.new_context(**p.devices['Pixel 7'],service_workers='block')
        page=mobile.new_page();page.goto(url)
        page.get_by_role('button',name='Use as guest',exact=True).click()
        settings(page,True);select(page,'uiTheme','lights-out');select(page,'uiAccent','blue');mode(page,'lights-out','blue')
        no_overflow(page)
        if os.environ.get('CORE_UI_CAPTURE'):page.screenshot(path=os.environ['CORE_UI_CAPTURE']+'/mobile-settings.png',full_page=True)
        glass_controls(page,True)
        surface_controls(page,True)
        home(page,True);no_overflow(page)
        mobile_alignment(page)
        composer_icons(page)
        if os.environ.get('CORE_UI_CAPTURE'):page.screenshot(path=os.environ['CORE_UI_CAPTURE']+'/mobile-home.png')
        page.locator('#promptInput').fill('25 + 37');page.locator('#sendButton').click()
        expect(page.locator('.message.assistant').last).to_contain_text('62',timeout=30000);no_overflow(page)
        composer_icons(page,followup=True)
        if os.environ.get('CORE_UI_CAPTURE'):page.locator('.inline-composer-row').screenshot(path=os.environ['CORE_UI_CAPTURE']+'/mobile-composer.png')
        print('PASS Pixel 7 viewport: profile menu settings, theme, home, chat and no horizontal overflow',flush=True)
        mobile.close();browser.close()
finally:server.shutdown()
