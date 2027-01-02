"""Real browser persistent-profile lifecycle and menu, using synthetic accounts only."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import functools,tempfile,threading,os
from playwright.sync_api import sync_playwright,expect

ROOT=Path(__file__).resolve().parents[1]
from local_account_fixture import LocalAccountFixtureHandler
class Quiet(LocalAccountFixtureHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)+'/'
A='old@example.test'; AP='fixture-old-passphrase-123'
B='new@example.test'; BP='fixture-new-passphrase-456'
AF='migration-private-fixture'; BF='second-account-only-fixture'

def seed_v1(page):
    # Real pre-upgrade DB and authenticated ciphertext using the original schema/KDF.
    page.goto(url+'tests/no-account-fixture-page')
    page.evaluate("""async ({email,passphrase,fact})=>{
        const enc=new TextEncoder(),b64=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
        const id=b64(await crypto.subtle.digest('SHA-256',enc.encode('CORE AI account 1 email:'+email)));
        const salt=crypto.getRandomValues(new Uint8Array(16));
        const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt,hash:'SHA-256',iterations:600000},
            await crypto.subtle.importKey('raw',enc.encode(passphrase),'PBKDF2',false,['deriveKey']),
            {name:'AES-GCM',length:256},false,['encrypt','decrypt']);
        const r={schema:'core-ai-vault/1',id,salt:b64(salt),revision:crypto.randomUUID(),iv:b64(crypto.getRandomValues(new Uint8Array(12)))};
        const state={format:1,settings:{recall:true,auto:false,history:true},
          facts:[{id:crypto.randomUUID(),label:'project',value:fact,category:'work',updated:Date.now(),expires:0}],lessons:[],turns:[]};
        r.cipher=b64(await crypto.subtle.encrypt({name:'AES-GCM',iv:Uint8Array.from(atob(r.iv),c=>c.charCodeAt(0)),
          additionalData:enc.encode(JSON.stringify([r.schema,r.id,r.salt,r.revision]))},key,enc.encode(JSON.stringify(state))));
        await new Promise((ok,fail)=>{
          const request=indexedDB.open('core-ai-profiles-v1',1);
          request.onupgradeneeded=()=>request.result.createObjectStore('profiles',{keyPath:'id'});
          request.onsuccess=()=>{const db=request.result,tx=db.transaction('profiles','readwrite');tx.objectStore('profiles').add(r);tx.oncomplete=()=>{db.close();ok()};tx.onerror=fail;};request.onerror=fail;
        });
    }""",dict(email=A,passphrase=AP,fact=AF))

def sign_in(page,email,passphrase,create=False,remember=True,wrong=False):
    expect(page.get_by_role('heading',name='Sign in to CORE AI',exact=True)).to_be_visible()
    if create:
        page.get_by_role('button',name='Create a local account',exact=True).click()
    page.locator('#accountKey').fill(email)
    page.locator('#accountPass').fill(passphrase)
    if create:page.locator('#accountRepeat').fill(passphrase)
    page.locator('#accountDialog button[type=submit]').click()
    expect(page.locator('#accountRemember')).to_be_visible()
    assert page.locator('#accountRemember').is_checked()
    if not remember:page.locator('#accountRemember').uncheck()
    page.get_by_role('button',name='Allow device storage',exact=True).click()
    if wrong:
        expect(page.locator('.acc-status')).to_contain_text('Cannot unlock')
        assert not page.evaluate('CoreProfile.view().profile')
        page.get_by_role('button',name='Go back',exact=True).click()
        return
    expect(page.locator('#accountDialog')).to_be_hidden(timeout=30000)
    assert page.evaluate('CoreProfile.view().persistent')==remember

def facts(page):
    return page.evaluate('CoreProfile.view().facts.map(f=>f.value)')

def row_state(page):
    return page.evaluate("""async ()=>{
        const db=await new Promise((ok,fail)=>{const r=indexedDB.open('core-ai-profiles-v1',2);r.onsuccess=()=>ok(r.result);r.onerror=fail;});
        const row=await new Promise((ok,fail)=>{const r=db.transaction('sessions').objectStore('sessions').get('active');r.onsuccess=()=>ok(r.result);r.onerror=fail;});
        db.close();if(!row)return null;
        let exported=false;try{await crypto.subtle.exportKey('raw',row.key);exported=true}catch{}
        return {version:2,extractable:row.key.extractable,type:row.key.type,algorithm:row.key.algorithm.name,exported,
          fields:Object.keys(row).sort(),cipher:row.cipher,stored:JSON.stringify(row),
          webStorage:JSON.stringify({...localStorage,...sessionStorage})};
    }""")

def corrupt(page,key):
    page.evaluate("""async key=>{
      const db=await new Promise((ok,fail)=>{const r=indexedDB.open('core-ai-profiles-v1',2);r.onsuccess=()=>ok(r.result);r.onerror=fail;});
      await new Promise((ok,fail)=>{const tx=db.transaction('sessions','readwrite'),s=tx.objectStore('sessions'),r=s.get('active');
        r.onsuccess=()=>{const row=r.result;row[key]=(row[key][0]==='A'?'B':'A')+row[key].slice(1);s.put(row);};
        tx.oncomplete=ok;tx.onabort=fail;});db.close();
    }""",key)

def expect_revoked(page):
    expect(page.get_by_role('heading',name='Sign in to CORE AI',exact=True)).to_be_visible(timeout=15000)
    assert not page.evaluate('CoreProfile.view().profile')
    assert not facts(page)

def logout(page):
    expect(page.locator('#profileMenu')).to_be_hidden()
    page.locator('#navProfile').click()
    expect(page.locator('#profileMenu')).to_be_visible()
    expect(page.get_by_role('menuitem',name='Log out',exact=True)).to_be_visible()
    page.get_by_role('menuitem',name='Log out',exact=True).click()
    expect_revoked(page)
    page.wait_for_function("""async ()=>{
       const db=await new Promise((ok,fail)=>{const r=indexedDB.open('core-ai-profiles-v1',2);r.onsuccess=()=>ok(r.result);r.onerror=fail;});
       const row=await new Promise((ok,fail)=>{const r=db.transaction('sessions').objectStore('sessions').get('active');r.onsuccess=()=>ok(r.result);r.onerror=fail;});
       db.close();return !row;
    }""",timeout=15000)

try:
    with sync_playwright() as p:
        with tempfile.TemporaryDirectory(prefix='core-profile-browser-') as path:
            def start():
                return p.chromium.launch_persistent_context(path,headless=True,executable_path=os.getenv("CHROMIUM_PATH") or None,args=['--no-sandbox','--disable-dev-shm-usage'])
            ctx=start()
            try:
                page=ctx.pages[0]
                seed_v1(page)
                page.goto(url)
                sign_in(page,A,AP)
                assert AF in facts(page)
                row=row_state(page)
                assert row['version']==2 and row['extractable'] is False and row['exported'] is False and row['algorithm']=='AES-GCM',row
                assert row['fields']==['cipher','id','iv','key','salt','schema','sid','slot']
                for plaintext in (A,AP,AF,'O•••@example.test'):
                    assert plaintext not in row['stored'] and plaintext not in row['webStorage']
                print('PASS v1 encrypted vault migration, real sign-in, nonextractable session key and encrypted metadata',flush=True)
                page.reload()
                expect(page.locator('#accountDialog')).to_be_hidden()
                page.wait_for_function("CoreProfile.view().persistent && CoreProfile.view().profile.startsWith('O')")
                assert AF in facts(page)
                print('PASS reload restores remembered account without password',flush=True)
                # Open the older conversation, not the most recently updated
                # one, then reload: restore the exact local thread and context.
                def send_math(question,first=True,answer='62'):
                    page.locator('#promptInput' if first else '#followupInput').fill(question)
                    page.locator('#sendButton' if first else '#followupSend').click()
                    expect(page.locator('#messages .message.assistant').last).to_contain_text(answer,timeout=30000)
                    page.wait_for_function("!document.querySelector('#followupSend').disabled")
                send_math('25 + 37')
                page.locator('#navNew').click()
                send_math('14 + 9',answer='23')
                page.locator('#recentHistory .recent-chat').filter(has_text='25 + 37').click()
                expect(page.locator('#messages .message.assistant').last).to_contain_text('62')
                page.reload()
                expect(page.locator('#messages .message.assistant').last).to_contain_text('62',timeout=30000)
                assert '14 + 9' not in page.locator('#messages').inner_text()
                send_math('subtract 8',False,'54')
                page.reload()
                expect(page.locator('#messages .message.assistant').last).to_contain_text('54',timeout=30000)
                page.locator('#navNew').click();page.reload()
                expect(page.locator('#promptInput')).to_be_visible(timeout=30000)
                expect(page.locator('#chatPanel')).to_be_hidden()
                print('PASS exact saved conversation and follow-up context after refresh; New chat stays blank',flush=True)
            finally:ctx.close()
            ctx=start()
            try:
                page=ctx.pages[0]
                page.goto(url)
                page.wait_for_function("CoreProfile.view().persistent && CoreProfile.view().profile.startsWith('O')")
                expect(page.locator('#accountDialog')).to_be_hidden()
                assert AF in facts(page)
                print('PASS close and reopen persistent Chromium browser context',flush=True)
                peer=ctx.new_page();peer.goto(url)
                peer.wait_for_function("CoreProfile.view().persistent && CoreProfile.view().profile.startsWith('O')")
                assert AF in facts(peer)
                peer.evaluate("async()=>CoreProfile.fact('editor','cross-tab same-account update')")
                page.wait_for_function("CoreProfile.view().persistent && CoreProfile.view().facts.some(f=>f.value==='cross-tab same-account update')",timeout=15000)
                assert page.evaluate("CoreProfile.view().profile.startsWith('O')")
                page.locator('#navProfile').click()
                expect(page.locator('#profileMenu')).to_be_visible()
                page.keyboard.press('Escape')
                expect(page.locator('#profileMenu')).to_be_hidden()
                expect(page.locator('#navProfile')).to_be_focused()
                logout(page)
                expect_revoked(peer)
                print('PASS cross-tab same account refresh, keyboard menu and durable logout invalidating both tabs',flush=True)
            finally:ctx.close()
            ctx=start()
            try:
                page=ctx.pages[0];page.goto(url);expect_revoked(page)
                assert row_state(page) is None
                sign_in(page,A,'incorrect-fixture-passphrase',wrong=True)
                sign_in(page,B,BP,create=True)
                assert AF not in facts(page)
                page.evaluate("async()=>CoreProfile.fact('project','second-account-only-fixture')")
                print('PASS reopen after logout requires password; wrong password rejected; second account isolated',flush=True)
                corrupt(page,'cipher');page.reload();expect_revoked(page)
                assert row_state(page) is None
                sign_in(page,B,BP)
                assert BF in facts(page)
                corrupt(page,'id');page.reload();expect_revoked(page)
                assert row_state(page) is None
                print('PASS tampered cipher and profile ID fail closed; original encrypted vault still unlocks',flush=True)
                sign_in(page,A,AP)
                assert AF in facts(page) and BF not in facts(page)
                logout(page)
                sign_in(page,B,BP,remember=False)
                assert BF in facts(page) and AF not in facts(page)
                page.reload();expect_revoked(page)
                assert row_state(page) is None
                print('PASS explicit account switch and shared-device unchecked keep-sign-in',flush=True)
                page.get_by_role('button',name='Use as guest',exact=True).click()
                health=page.evaluate('async()=>await window.BrowserLM.start()')
                assert health['chat_parameters']==3856154,health
                print('PASS unchanged actual normal CORE-LM parameter count',flush=True)
            finally:ctx.close()
        browser=p.chromium.launch(headless=True,executable_path=os.getenv("CHROMIUM_PATH") or None,args=['--no-sandbox','--disable-dev-shm-usage'])
        mobile=browser.new_context(**p.devices['Pixel 7'])
        page=mobile.new_page();page.goto(url)
        page.get_by_role('button',name='Use as guest',exact=True).click()
        page.locator('#navOpen').click()
        expect(page.locator('#navName')).to_have_text('Guest')
        assert page.locator('#navName').evaluate('(el)=>el.scrollWidth<=el.clientWidth')
        expect(page.locator('#profileMenu')).to_be_hidden()
        expect(page.locator('#lockQuick')).to_be_hidden()
        expect(page.locator('#startLiveNow')).to_be_visible()
        page.locator('#navProfile').click()
        expect(page.locator('#profileMenu')).to_be_visible()
        expect(page.get_by_role('menuitem',name='End guest session',exact=True)).to_be_visible()
        page.once('dialog',lambda d:d.accept() if 'End this guest session' in d.message else d.dismiss())
        page.get_by_role('menuitem',name='End guest session',exact=True).click()
        expect_revoked(page)
        print('PASS mobile Guest label fits; exit only in account menu, explicit guest end clears session',flush=True)
        mobile.close();browser.close()
finally:
    server.shutdown();server.server_close()
