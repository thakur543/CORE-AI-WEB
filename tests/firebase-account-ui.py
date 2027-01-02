"""Exercise verified account UI with a deterministic Firebase SDK fixture only.
No real identities, email delivery, or cloud data are created by CI."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import functools, threading, os, json
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)+'/'
password='fixture-online-password-12'
vault='fixture-local-vault-phrase-12'
email='alpha@example.test'
sdk_app="export function initializeApp(config,name){return {config,name}}"
sdk_auth="""
export function getAuth(app){return {app}}
export const inMemoryPersistence={};
export async function setPersistence(){}
export async function signOut(){}
export class GoogleAuthProvider{}
const user=(email,emailVerified=true)=>({user:{email,emailVerified,uid:email.split('@')[0]+'-fixture-id'}});
export async function signInWithEmailAndPassword(a,email,p){
 if(email==='disabled@example.test')throw {code:'auth/user-disabled'};
 if(p!=='fixture-online-password-12')throw {code:'auth/invalid-credential'};
 return user(email,email!=='unverified@example.test');
}
export async function createUserWithEmailAndPassword(a,e,p){return user(e,false)}
export async function sendEmailVerification(){}
export async function sendPasswordResetEmail(){}
export async function verifyBeforeUpdateEmail(u,email){window.fixtureEmailChange={uid:u.uid,email};}
export async function signInWithPopup(){return user('alpha@example.test')}
"""
def routes(ctx):
    ctx.route('https://www.gstatic.com/firebasejs/**',lambda route: route.fulfill(
        body=sdk_app if route.request.url.endswith('firebase-app.js') else sdk_auth,
        content_type='application/javascript',headers={'Access-Control-Allow-Origin':'*'}))
def open_online(p):
    p.goto(url)
    p.get_by_role('button',name='Sign in or register with an online account').click()
    expect(p.get_by_role('heading',name='Sign in on any device')).to_be_visible()
def sign_online(p,ident=email,secret=password):
    p.locator('#onlineEmail').fill(ident)
    p.locator('#onlinePass').fill(secret)
    p.locator('#accountDialog button[type=submit]').click()
def vault_unlock(p,create=True,secret=vault):
    expect(p.get_by_role('heading',name='Identity verified')).to_be_visible()
    p.locator('#accountPass').fill(secret)
    if create:p.locator('#accountRepeat').fill(secret)
    p.locator('#accountDialog button[type=submit]').click()
    p.get_by_role('button',name='Allow device storage').click()
    expect(p.locator('#accountDialog')).to_be_hidden(timeout=30000)
def logout(p):
    p.evaluate('CoreProfile.logout()')
    expect(p.get_by_role('heading',name='Sign in to CORE AI',exact=True)).to_be_visible()
def facts(p):return p.evaluate('CoreProfile.view().facts.map(x=>x.value)')
def restore(p,backup,secret=vault):
    p.get_by_role('button',name='Restore encrypted backup').click()
    p.locator('#accountPass').fill(secret)
    p.locator('#accountFile').set_input_files({'name':'backup.json','mimeType':'application/json','buffer':json.dumps(backup).encode()})
    p.locator('#accountDialog button[type=submit]').click()
    p.get_by_role('button',name='Allow device storage').click()
    expect(p.locator('#accountDialog')).to_be_hidden(timeout=30000)
def context(browser,mobile=False):
    c=browser.new_context(service_workers='block',viewport={'width':390,'height':844} if mobile else {'width':1280,'height':900})
    routes(c);return c
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch(headless=True,executable_path=os.getenv('CHROMIUM_PATH') or None,args=['--no-sandbox','--disable-dev-shm-usage'])
    c=context(b);p=c.new_page();open_online(p)
    sign_online(p,'disabled@example.test')
    expect(p.locator('.acc-status')).to_contain_text('restricted')
    sign_online(p,email,'wrong-password-123')
    expect(p.locator('.acc-status')).to_contain_text('Incorrect')
    sign_online(p,'unverified@example.test')
    expect(p.locator('.acc-status')).to_contain_text('Verification email sent')
    sign_online(p);vault_unlock(p)
    p.locator('#navProfile').click();p.locator('#profileEdit').click()
    expect(p.locator('#identityAddress')).to_have_text(email)
    p.locator('#identityChange summary').click()
    p.locator('#identityCurrent').fill('beta@example.test')
    p.locator('#identityPassword').fill(password)
    p.locator('#identityNew').fill('changed@example.test')
    p.locator('#identitySubmit').click()
    expect(p.locator('#identityStatus')).to_contain_text('same verified account')
    assert p.evaluate('window.fixtureEmailChange===undefined')
    p.locator('#identityCurrent').fill(email)
    p.locator('#identityPassword').fill(password)
    p.locator('#identitySubmit').click()
    expect(p.locator('#identityStatus')).to_contain_text('Verification email sent')
    assert p.evaluate('window.fixtureEmailChange.uid')=='alpha-fixture-id'
    assert p.evaluate('CoreProfile.personal().signInEmail')==email
    expect(p.locator('#identityPassword')).to_have_value('')
    p.evaluate("CoreProfile.fact('project','private-fixture-only')")
    assert 'private-fixture-only' in facts(p)
    backup=p.evaluate('CoreProfile.backup()')
    logout(p);p.get_by_role('button',name='Sign in or register with an online account').click()
    sign_online(p);vault_unlock(p,False)
    assert 'private-fixture-only' in facts(p)
    # Another device gets the same verified UID, but no local records until transfer.
    m=context(b,True);q=m.new_page();open_online(q)
    q.get_by_role('button',name='Continue with Google').click()
    expect(q.get_by_role('heading',name='Identity verified')).to_be_visible()
    expect(q.locator('#accountRepeat')).to_be_visible()
    restore(q,backup);assert 'private-fixture-only' in facts(q)
    logout(q);q.get_by_role('button',name='Sign in or register with an online account').click()
    sign_online(q,'beta@example.test');vault_unlock(q)
    assert not facts(q)
    # Explicit migration from an encrypted, same-email legacy local account.
    z=context(b);r=z.new_page();r.goto(url)
    r.get_by_role('button',name='Create a local account',exact=True).click()
    r.locator('#accountKey').fill(email);r.locator('#accountPass').fill(vault);r.locator('#accountRepeat').fill(vault)
    r.locator('#accountDialog button[type=submit]').click()
    r.get_by_role('button',name='Allow device storage').click()
    expect(r.locator('#accountDialog')).to_be_hidden(timeout=30000)
    r.evaluate("CoreProfile.fact('project','legacy-private-fixture')")
    old=r.evaluate('CoreProfile.backup()');logout(r)
    r.get_by_role('button',name='Sign in or register with an online account').click()
    sign_online(r);restore(r,old)
    assert 'legacy-private-fixture' in facts(r)
    new=r.evaluate('CoreProfile.backup()');assert new['id']!=old['id']
    logout(r);r.locator('#accountKey').fill(email);r.locator('#accountPass').fill(vault)
    r.locator('#accountDialog button[type=submit]').click()
    r.get_by_role('button',name='Allow device storage').click()
    expect(r.locator('#accountDialog')).to_be_hidden(timeout=30000)
    assert 'legacy-private-fixture' in facts(r)
    print('PASS: online account UI; disabled/wrong/unverified handling; same UID across devices, local-only data, explicit backup restore, account isolation and legacy migration (SDK fixture).')
    b.close()
finally:server.shutdown()
