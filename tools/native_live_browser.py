"""Opt-in isolated visible local browser. No extension, existing profile, remote port, model actions."""
from __future__ import annotations
import ctypes, importlib, importlib.metadata, site, ipaddress, os, queue, re, socket, subprocess, sys, threading, time
from urllib.parse import urlsplit
PIN="1.51.0"
CORE_PAGE="https://thakur543.github.io/CORE-AI-WEB/"
# The computer assistant only hands off fixed examples. No transcript, file,
# arbitrary URL, account or page-derived text is passed to this workspace.
EXAMPLES={
    "projects":"Open Projects",
    "code":"Open Core Code",
    "shop":"Create an e-commerce website for my mobile shop with a cart and search",
    "apex":"Teach me how to create an Apex class in Salesforce",
    "photo":"Remove the background from my photo, improve the lighting and export in 4K",
    "video":"Edit my video in 4K and mute the audio",
    "revision":"Change the background to dark blue and make the logo smaller",
}
def example(raw):
    q=" ".join(raw.casefold().strip().rstrip(".!?।").split())
    q=re.sub(r"^(?:hey )?core(?: ai)?[, ]+","",q)
    q=re.sub(r"^(?:please |(?:can|could|would) you (?:please )?|wait,? )","",q)
    for key,text in EXAMPLES.items():
        if q==text.casefold():return key
    for key,pattern in [
        ("shop",r"(?:build|create|make) (?:an? )?(?:(?:e-?commerce |mobile )?(?:website|store|shop))(?: for my mobile shop)?"),
        ("apex",r"(?:teach me how to create an apex class|learn apex|create an apex class)"),
        ("photo",r"(?:edit a photo|remove this background,? improve the lighting and export (?:it )?in 4k)"),
        ("video",r"edit (?:a|my) video in 4k and mute (?:the )?audio"),
    ]:
        if re.fullmatch(pattern,q) and (key!="shop" or "shop" in q or "store" in q or "commerce" in q):return key
    return None
SITES={"google":"https://www.google.com/","youtube":"https://www.youtube.com/","github":"https://github.com/","wikipedia":"https://www.wikipedia.org/"}
DENY=re.compile(r"(?i)password|passcode|secret|credential|token|login|sign[ -]?(in|up)|payment|credit|bank|checkout|purchase|buy|order|send|submit|publish|delete|remove|erase|reset|security|permission|download|upload|install|transfer|authorize|otp|verification|wallet|account|email|phone|address|card|captcha|subscribe")
class Rejected(ValueError):pass
def url_candidate(raw):
    raw=raw.strip()
    if raw.casefold() in SITES:return SITES[raw.casefold()]
    if len(raw)>300 or re.search(r'[^\x21-\x7e]|[\\<>"\x60]',raw):return None
    explicit=re.match(r"^https?://",raw,re.I)
    m=re.fullmatch(r"(?:https?://)?([a-z0-9.-]+)(?::(80|443))?(?:[/?#].*)?",raw,re.I)
    if not m or (not explicit and re.search(r"[/?#:]",raw)):return None
    hostname=m[1].lower();labels=hostname.split(".")
    if len(hostname)>253 or len(labels)<2 or not all(re.fullmatch(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?",x) for x in labels):return None
    if not re.fullmatch(r"[a-z]{2,63}",labels[-1]) or labels[-1] in ("local","localhost","internal","lan","home","test","invalid","onion","arpa","example","corp","intranet") or "localhost" in labels:return None
    u=raw if explicit else "https://"+raw
    try:
        p=urlsplit(u)
        if p.username or p.password or p.hostname!=hostname or p.port not in (None,80 if p.scheme=="http" else 443):return None
    except ValueError:return None
    return u
def public_url(url):
    u=url_candidate(url)
    if not u:return False
    try:
        addresses=socket.getaddrinfo(urlsplit(u).hostname,None)
        return bool(addresses) and all(ipaddress.ip_address(a[4][0]).is_global for a in addresses)
    except (OSError,ValueError):return False
def parse(text):
    raw=str(text).strip();low=raw.casefold()
    key=example(raw)
    if key:return ("core",key,None)
    if low in ("open browser","start browser","open new tab","new tab"):return ("new",None,None)
    if low in ("next tab","previous tab","close tab"):return (low.split()[0],None,None)
    if low.startswith("open "):
        body=raw[5:].strip();u=url_candidate(body)
        if u:return ("open",u,None)
        if re.search(r"[:/\.]|^www\b",body,re.I):return ("invalid",None,None)
        return None
    if low in ("scroll down","scroll up","scroll to top","scroll to bottom"):
        return ("scroll",low.split()[-1],None)
    if low.startswith("verify "):return ("verify",raw[7:].strip(),None)
    if low.startswith("wait for "):return ("wait",raw[9:].strip(),None)
    m=re.fullmatch(r"(?:hover over|move (?:the )?(?:mouse|cursor|pointer) to) (.+)",raw,re.I)
    if m:return ("hover",m[1].strip(),None)
    m=re.fullmatch(r"(?:select|choose) (.+) (?:from|in) (.+)",raw,re.I)
    if m:return ("select",m[2].strip(),m[1].strip())
    m=re.fullmatch(r"(?:change|replace) (.+) (?:to|with) (.+)",raw,re.I)
    if m:return ("revise",m[1].strip(),m[2].strip())
    if low.startswith("highlight "):return ("highlight",raw[10:].strip(),None)
    m=re.fullmatch(r"(?:go ahead and )?(?:click|tap|press|select) (?:on )?(?:the )?(.+?)(?: (?:button|icon|link|tab|option))?(?:,? please)?[.?!।]?",raw,re.I)
    if not m:
        m=re.fullmatch(r"(.+?) (?:button |बटन |బటన్ )?(?:(?:pe|par|पर|पे|మీద|పై) )?(?:click|tap|क्लिक|टैप|క్లిక్|ట్యాప్) (?:karo|kijiye|करो|करें|कीजिए|చేయి|చేయండి)[.?!।]?",raw,re.I)
    if m:
        original=m[1].strip()
        label=re.sub(r"^(?:this |that )?(?:button|tab|icon|link|option|one) (?:labelled|labeled|called|named|marked|that (?:says|reads)|with (?:the )?(?:label|text)|for) ","",original,flags=re.I)
        if len(label)>2 and (label[0],label[-1]) in {('"','"'),("“","”"),("'","'"),("‘","’")}:
            label=label[1:-1].strip()
        if not label or (label!=original and label.casefold() in {"that","it","that one","this one"}):return None
        return ("click",label,None)
    m=re.fullmatch(r"type (.+) into (.+)",raw,re.I)
    if m:return ("type",m[2].strip(),m[1])
    return None
def consent(message):
    if os.name!="nt":return False
    box=ctypes.WinDLL("user32").MessageBoxW
    return box(None,message,"CORE Live · dedicated browser",0x4|0x100|0x40000|0x40)==6
def ensure_dependency(approve,cancel):
    try:
        if importlib.metadata.version("playwright")==PIN:return True
    except importlib.metadata.PackageNotFoundError:pass
    if cancel.is_set() or not approve("Install free, pinned Playwright "+PIN+" once for CORE Live browser commands? Uses installed Chrome/Edge; no browser download, extension or existing profile."):return False
    if cancel.is_set():return False
    p=subprocess.Popen([sys.executable,"-m","pip","install","--user","playwright=="+PIN],shell=False,creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
    deadline=time.monotonic()+180
    while p.poll() is None:
        if cancel.wait(.2) or time.monotonic()>deadline:
            p.terminate();return False
    if p.returncode:return False
    importlib.invalidate_caches()
    if site.ENABLE_USER_SITE:site.addsitedir(site.getusersitepackages())
    return importlib.metadata.version("playwright")==PIN
# Fixed inspection code; never evaluate dictated text or webpage/model instructions.
INSPECT="""e=>{const r=e.getBoundingClientRect(),form=e.closest('form'),meta=[e.tagName,e.type,e.name,e.id,e.getAttribute('autocomplete'),e.getAttribute('aria-label'),e.getAttribute('title'),e.getAttribute('placeholder'),e.getAttribute('href'),e.getAttribute('role')].filter(Boolean).join(' ');return {meta,tag:e.tagName,type:e.type||'',form:!!form,empty:'value'in e?e.value==='':false,readOnly:!!e.readOnly,visible:!!(r.width&&r.height&&r.top>=0&&r.left>=0&&r.bottom<=innerHeight&&r.right<=innerWidth&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))),rect:[r.x,r.y,r.width,r.height],selection:e.tagName==='SELECT'?[e.multiple,e.selectedIndex,...Array.from(e.options,o=>[o.label,o.value,o.matches(':disabled'),o.hidden])]:null,expanded:e.getAttribute('aria-expanded'),editable:e.isContentEditable}}"""
class Browser:
    """Single owner thread. Playwright control flows through its local process pipe."""
    def __init__(self,approve=consent,validator=public_url,channel=None,headless=False,dependency=ensure_dependency):
        self.approve=approve;self.validator=validator;self.channel=channel;self.headless=headless;self.dependency=dependency
        self.auto_click=False
        self.requests=queue.Queue();self.closed=threading.Event();self.worker=threading.Thread(target=self.loop,daemon=True);self.worker.start()
    def perform(self,command,cancel):
        if self.closed.is_set():raise Rejected("Browser session ended")
        result=queue.Queue(maxsize=1);self.requests.put((command,cancel,result))
        while not cancel.is_set():
            try:ok,value=result.get(timeout=.1);break
            except queue.Empty:continue
        else:raise Rejected("Stopped")
        if not ok:raise Rejected(value)
        return value
    def close(self):
        self.closed.set();self.requests.put(None)
        self.worker.join(timeout=10)
    def live(self,c):return not self.closed.is_set() and not c.is_set()
    def checked(self,c):
        if not self.live(c):raise Rejected("Stopped")
    def loop(self):
        self.pw=self.browser=self.context=self.page=None;self.current_cancel=None
        try:
            while not self.closed.is_set():
                job=self.requests.get()
                if job is None:break
                cmd,c,out=job
                try:out.put((True,self.action(cmd,c)))
                except Rejected as e:out.put((False,str(e)))
                except Exception:out.put((False,"Browser action unavailable or outcome unverified; check dedicated browser manually."))
        finally:
            for obj in (self.context,self.browser):
                if obj:
                    try:obj.close()
                    except Exception:pass
            if self.pw:
                try:self.pw.stop()
                except Exception:pass
    def start(self,c):
        if self.context:return
        self.checked(c)
        if not self.approve("Open a dedicated CORE Live browser window? It uses a fresh temporary profile, not your personal Chrome/Edge cookies. Stop or the 5-minute timeout closes this temporary browser; save work elsewhere. Each page click/type is reviewed."):raise Rejected("Browser permission declined")
        self.checked(c)
        if not self.dependency(self.approve,c):raise Rejected("Playwright not installed or install declined; browser unavailable")
        self.checked(c)
        from playwright.sync_api import sync_playwright
        self.pw=sync_playwright().start()
        for channel in ([self.channel] if self.channel else ["chrome","msedge"]):
            try:self.browser=self.pw.chromium.launch(channel=channel,headless=self.headless,chromium_sandbox=True,timeout=15000);break
            except Exception:continue
        if not self.browser:raise Rejected("Installed Chrome or Edge not available")
        self.context=self.browser.new_context(accept_downloads=False,service_workers="block")
        self.context.set_default_timeout(3500);self.context.set_default_navigation_timeout(10000)
        def route(r):
            # Gate all document navigations (including redirects) against public URL/DNS.
            try:
                if self.closed.is_set() or (self.current_cancel is not None and self.current_cancel.is_set()):r.abort();return
                if r.request.resource_type=="document" and not self.validator(r.request.url):r.abort();return
                r.continue_()
            except Exception:
                try:r.abort()
                except Exception:pass
        self.context.route("**/*",route)
        self.page=self.context.new_page()
    def safe_page(self):
        if not self.page or self.page.is_closed() or self.page not in self.context.pages:raise Rejected("Selected tab closed; open a new tab")
        if self.page.evaluate("document.visibilityState")!='visible':raise Rejected("Select the dedicated tab with next/previous tab first")
        if not self.validator(self.page.url) or DENY.search(urlsplit(self.page.url).path):raise Rejected("Restricted or sensitive page; manual only")
        return self.page
    def prepare_core(self,key,c):
        if key not in EXAMPLES:raise Rejected("Unsupported CORE plan")
        # One temporary guest page in the dedicated browser. Reuse it for
        # follow-ups only if it is still the same, selected, unedited document.
        page=getattr(self,"core_page",None)
        reuse=page is not None and not page.is_closed()
        if key=="revision" and not reuse:raise Rejected("Build the shop in this CORE Live session first.")
        if reuse and (self.page is not page or page.url!=CORE_PAGE):
            raise Rejected("Select the original guest tab first.")
        before=list(self.context.pages)
        if not self.approve("Run this command in the official CORE AI guest workspace?\n"+
              CORE_PAGE+"\n"+EXAMPLES[key]+"\nThe temporary tab closes when Live stops. Use the regular web app for downloads."):
            raise Rejected("Declined")
        self.checked(c)
        if before!=list(self.context.pages):raise Rejected("Tab list changed during review")
        if not reuse:
            if not self.validator(CORE_PAGE):raise Rejected("Workspace unavailable")
            page=self.context.new_page();self.page=page
            page.goto(CORE_PAGE,wait_until="domcontentloaded",timeout=20000)
            self.checked(c)
            if page.url!=CORE_PAGE:raise Rejected("Unexpected workspace location")
            guest=page.locator('#accountDialog[open] button[data-account=guest]')
            guest.wait_for(state='visible',timeout=6000)
            self.checked(c)
            if page.url!=CORE_PAGE or guest.inner_text()!="Use as guest":raise Rejected("Guest workspace unavailable")
            guest.click()
            self.checked(c)
            if page.url!=CORE_PAGE:raise Rejected("Workspace changed")
            # Open a quiet Live session. The header launcher would start a second microphone.
            page.keyboard.press("Control+Shift+Space")
            page.locator("#coreLiveDialog[open]").wait_for(timeout=3000)
            self.core_page=page
            self.core_doc=page.locator("#coreLiveDialog").element_handle()
            self.core_last=None
        self.checked(c)
        if self.page is not page or page.url!=CORE_PAGE or self.safe_page() is not page:
            raise Rejected("Workspace changed")
        # Never fill the editor or click a generic Run control. Keep a handle to
        # the completed plan so we cannot replace a manual task or a new session.
        result=self.core_doc.evaluate_handle("""async(dialog,parts)=>{
          const [previous,next,revision,origin]=parts;
          const field=document.getElementById('coreLiveTask');
          const ready=()=>location.href===origin&&dialog.isConnected&&dialog.open&&!document.hidden&&
            !document.getElementById('accountDialog').open&&!window.CoreProfile?.view()?.profile&&
            document.getElementById('coreLiveDetails').hidden&&!field.value&&!field.disabled&&!field.readOnly;
          if(!ready()||dialog.dataset.sessionState!=='ready'||!window.CoreLiveGuide?.direct||
             !window.CoreLiveWorkflows||dialog.dataset.planning!==(previous?'done':undefined)||
             (previous&&previous!==document.querySelector('#liveSteps li:last-child'))||
             (revision&&!previous))return null;
          const action=window.CoreLiveWorkflows.classify(next);
          const workspace=next==='Open Projects'||next==='Open Core Code';
          if(!workspace&&!['site','revision','apex','media'].includes(action?.kind))return null;
          const result=await window.CoreLiveGuide.direct(next);
          if(!ready()||!result?.ok||dialog.dataset.planning!=='done'||
             document.querySelectorAll('#liveSteps li[data-state="done"]').length!==(workspace?1:2))
             return null;
          return document.querySelector('#liveSteps li:last-child');
        }""",[self.core_last,EXAMPLES[key],key=="revision",CORE_PAGE])
        self.checked(c)
        if result.as_element() is None or page.url!=CORE_PAGE:
            result.dispose()
            raise Rejected("Check the existing guest task. Completion was not verified.")
        if self.core_last is not None:self.core_last.dispose()
        self.core_last=result.as_element()
        return "Verified in Core Code." if key!="projects" else "Projects opened and verified."
    def action(self,cmd,c):
        kind,label,literal=cmd;self.current_cancel=c
        if self.context is None and kind not in ('open','new','invalid','core'):raise Rejected('Say Open browser or a public website first')
        if kind=="invalid":raise Rejected("Use an exact public website address")
        if kind=="open" and not self.validator(label):raise Rejected("Public website DNS/address required")
        fresh=self.context is None;self.start(c);self.checked(c)
        if kind=="core":return self.prepare_core(label,c)
        pages=list(self.context.pages)
        if kind=="open":
            self.checked(c);p=self.page if fresh else self.context.new_page();self.page=p
            p.goto(label,wait_until="domcontentloaded");self.checked(c)
            if not self.validator(p.url):raise Rejected("Destination not verified")
            p.bring_to_front();return "Opened "+urlsplit(p.url).hostname+" in dedicated browser."
        if kind=="new":
            if not fresh:self.page=self.context.new_page()
            self.page.bring_to_front();return "New dedicated browser tab opened."
        if kind in ("next","previous"):
            if self.page not in pages or len(pages)<2:raise Rejected("Need at least two dedicated browser tabs")
            target=pages[(pages.index(self.page)+(1 if kind=="next" else -1))%len(pages)]
            self.checked(c);target.bring_to_front();self.page=target
            if target.evaluate("document.visibilityState")!='visible':raise Rejected("Tab activation unverified")
            return "Selected "+kind+" tab in dedicated browser."
        if kind=="close":
            p=self.page
            if p not in pages or len(pages)<2:raise Rejected("Last dedicated tab stays open; Stop closes browser")
            before=p.url
            if not self.approve("Close this dedicated tab? Save any unsaved work first.\n"+before[:300]):raise Rejected("Declined")
            self.checked(c)
            if p.is_closed() or p.url!=before or self.page is not p or list(self.context.pages)!=pages:raise Rejected("Tab changed; nothing closed")
            p.close(run_before_unload=False)
            if not p.is_closed():raise Rejected("Closure unverified")
            self.page=self.context.pages[-1];self.page.bring_to_front();return "Selected tab closed and verified."
        if kind=="scroll":
            if label not in ("up","down","top","bottom"):raise Rejected("Unsupported direction")
            p=self.safe_page();before=p.url
            signature="() => [scrollY, innerHeight, document.scrollingElement.scrollHeight, performance.timeOrigin]"
            snapshot=p.evaluate(signature)
            if not self.approve("Scroll "+label+" on "+urlsplit(before).hostname+" in the dedicated browser?"):raise Rejected("Declined")
            self.checked(c)
            if self.safe_page() is not p or p.url!=before or list(self.context.pages)!=pages or p.evaluate(signature)!=snapshot:
                raise Rejected("Page moved during review. Nothing executed.")
            self.checked(c)
            # No dictated strings are evaluated. Scroll only this visible document.
            p.evaluate("""d=>{const top=d==='top'?0:d==='bottom'?document.scrollingElement.scrollHeight:
              scrollY+innerHeight*.74*(d==='down'?1:-1);window.scrollTo({top,behavior:'instant'})}""",label)
            self.checked(c)
            if self.safe_page() is not p or p.url!=before:raise Rejected("Page changed. Check the result.")
            after=p.evaluate(signature)
            if after[3]!=snapshot[3] or (after[0]-snapshot[0])*(1 if label in ("down","bottom") else -1)<=0:
                raise Rejected("Scroll not verified. Check whether the edge was reached.")
            return "Browser scroll verified."
        if kind not in ("click","type","highlight","hover","select","revise","verify","wait"):
            raise Rejected("Unsupported browser action")
        if not label or len(label)>100 or DENY.search(label):raise Rejected("Sensitive or unsupported target")
        if kind in ("type","revise","select") and (not literal or len(literal)>350 or DENY.search(literal) or any(ord(x)<32 for x in literal)):raise Rejected("Sensitive or unsupported literal")
        p=self.safe_page();before=p.url
        if kind in ("verify","wait"):
            until=time.monotonic()+(12 if kind=="wait" else 0)
            while True:
                self.checked(c)
                if self.safe_page() is not p or p.url!=before or list(self.context.pages)!=pages:
                    raise Rejected("Page changed during verification")
                hits=p.get_by_text(label,exact=True)
                if hits.count()==1 and hits.first.is_visible() and hits.first.evaluate(INSPECT)["visible"]:
                    self.checked(c)
                    return "Unique text verified in the browser viewport."
                if time.monotonic()>=until:raise Rejected("Text missing, hidden or ambiguous. Check the tab.")
                p.wait_for_timeout(200)
        roles=["combobox"] if kind=="select" else ["textbox"] if kind in ("type","revise") else ["button","link","tab"]
        def candidates():
            out=[]
            for role in roles:
                loc=p.get_by_role(role,name=label,exact=True)
                count=loc.count()
                if count>20:raise Rejected("Too many possible targets")
                for i in range(count):
                    x=loc.nth(i)
                    if x.is_visible() and x.is_enabled():out.append((role,x))
            if len(out)!=1:raise Rejected("Need one unique visible accessible target")
            return out[0]
        role,loc=candidates();handle=loc.element_handle();meta=handle.evaluate(INSPECT)
        def safe(m):
            if not m["visible"] or m["form"] or m["editable"] or DENY.search(m["meta"]):return False
            if kind=="select":
                choices=m["selection"]
                if m["tag"]!="SELECT" or not choices or choices[0] or len(choices)>102:return False
                match=[x for x in choices[2:] if x[0]==literal]
                return len(match)==1 and not any(match[0][2:]) and not DENY.search(match[0][1])
            if kind in ("type","revise"):
                if m["tag"] not in ("INPUT","TEXTAREA") or m["type"] not in ("text","textarea","") or m["readOnly"]:return False
                if kind=="type":return m["empty"]
                # Corrections only replace the exact last value Live wrote on this page.
                record=getattr(self,"last_write",None)
                return bool(record and record[0] is p and record[1]==before and record[2]==label
                    and handle.evaluate("(e,old)=>e===old",record[3]) and handle.input_value()==record[4])
            return role=="tab" or (m["tag"]=="BUTTON" and m["type"]=="button") or (m["tag"]=="A" and role=="link")
        if not safe(meta):raise Rejected("Target is not a safe supported page control")
        if role=="link":
            href=handle.get_attribute("href")
            from urllib.parse import urljoin
            if not href or not self.validator(urljoin(before,href)):raise Rejected("Link destination not public")
        summary=f"{kind.title()} {label} on {urlsplit(before).hostname}?"
        if literal:summary+="\nExact literal: "+literal
        direct=(self.auto_click and kind=="click" and role=="button"
                and re.fullmatch(r"(?:details|menu|help|contents|overview|expand|collapse|show more|show less|previous|next|next page|previous page|back|preview|open menu|close menu|show details|hide details)",label,re.I)
                and not re.search(r"confirm|allow|accept|grant|publish|save|agree|order|purchase|send|remove|continue|subscribe|pay|share|post|process|cart|cancel|erase|reset",meta["meta"],re.I)
                and handle.evaluate("e=>document.hasFocus()&&!e.form&&!e.closest('dialog,[role=dialog],[inert],[aria-disabled=true]')"))
        if not direct and not self.approve(summary+"\nWebsite effects can vary."):raise Rejected("Declined")
        self.checked(c)
        if p.is_closed() or p.url!=before or self.page is not p or list(self.context.pages)!=pages or p.evaluate("document.visibilityState")!='visible':raise Rejected("Page changed; nothing executed")
        newrole,newloc=candidates();newhandle=newloc.element_handle()
        if newrole!=role or not handle.evaluate("(e,other)=>e===other",newhandle) or newhandle.evaluate(INSPECT)!=meta or not safe(meta):raise Rejected("Control changed; nothing executed")
        self.checked(c)
        if kind=="highlight":
            handle.evaluate("""e=>e.animate([{outline:'4px solid #10e7e7',outlineOffset:'3px'},
                {outline:'5px solid #ae99ff',outlineOffset:'5px'}],
                {duration:850,iterations:4,direction:'alternate'}).playState""")
            return "Highlighted the visible control. No click."
        if kind=="hover":
            proof=handle.evaluate_handle("""e=>{
              const c=new AbortController(), proof={hit:false,controller:c};
              e.addEventListener('pointermove',ev=>{if(ev.isTrusted)proof.hit=true},{signal:c.signal});
              return proof;
            }""")
            try:
                self.checked(c)
                handle.hover(timeout=2000)
                self.checked(c)
                if not handle.evaluate("(e,proof)=>e.isConnected&&(proof.hit||e.matches(':hover'))",proof):
                    raise Rejected("Hover not verified")
            finally:
                try:proof.evaluate("p=>p.controller.abort()");proof.dispose()
                except Exception:pass
            return "Browser pointer position verified."
        if kind=="select":
            handle.select_option(label=literal,timeout=2000)
            self.checked(c)
            if self.safe_page() is not p or p.url!=before or not handle.evaluate(
                "(e,option)=>e.isConnected&&e.selectedOptions.length===1&&e.selectedOptions[0].label===option",literal):
                raise Rejected("Selection not verified. Check manually.")
            return "Browser selection verified."
        if kind in ("type","revise"):
            previous_value=self.last_write[4] if kind=="revise" else ""
            self.last_write=None
            # Recheck and set in one DOM turn so edits during consent cannot be lost.
            result=handle.evaluate("""(e,args)=>{
                if(!e.isConnected||e.value!==args.old||e.readOnly||e.disabled||e.closest('form'))return false;
                const proto=e.tagName==='INPUT'?HTMLInputElement.prototype:HTMLTextAreaElement.prototype;
                Object.getOwnPropertyDescriptor(proto,'value').set.call(e,args.value);
                e.dispatchEvent(new Event('input',{bubbles:true}));
                e.dispatchEvent(new Event('change',{bubbles:true}));
                return e.isConnected&&e.value===args.value;
            }""",{"old":"" if kind=="type" else previous_value,"value":literal})
            self.checked(c)
            if not result or self.safe_page() is not p or p.url!=before or handle.input_value()!=literal:raise Rejected("Literal result unverified")
            self.last_write=(p,before,label,handle,literal)
            return "Literal text inserted and verified."
        # Read-only local page-state digest; no values, content or hashes leave this process.
        import hashlib
        def digest():return hashlib.sha256(p.locator("body").inner_text(timeout=2000).encode()).digest()
        old=digest()
        # Only an explicitly selected element may receive a click. The arrow
        # is visual feedback, never a source of raw input coordinates.
        pointed=handle.evaluate("""async e=>{
          const r=e.getBoundingClientRect(),mark=document.createElement('div');
          mark.dataset.coreArrow="";mark.setAttribute('aria-hidden','true');
          const x=r.left+r.width/2,y=r.top+r.height/2;
          mark.style.cssText='all:initial;position:fixed;top:0;left:0;pointer-events:none;z-index:2147483647;width:21px;height:28px;background:#18edbb;clip-path:polygon(0 0,98% 61%,57% 61%,82% 92%,60% 100%,36% 66%,5% 96%)';
          let abort=false;const take=()=>{abort=true};
          const events=['pointermove','pointerdown','keydown','wheel','visibilitychange'];
          events.forEach(k=>document.addEventListener(k,take,true));
          document.documentElement.append(mark);
          try{
            const move=mark.animate([{transform:'translate('+innerWidth*.52+'px,'+innerHeight*.65+'px)'},
              {transform:'translate('+x+'px,'+y+'px)'}],{duration:370,easing:'ease-out',fill:'forwards'});
            await Promise.race([move.finished,new Promise(done=>setTimeout(done,800))]);
            return !abort&&move.playState==='finished'&&e.isConnected&&document.visibilityState==='visible';
          }finally{events.forEach(k=>document.removeEventListener(k,take,true));mark.remove()}
        }""")
        self.checked(c)
        if not pointed or p.url!=before or self.page is not p or list(self.context.pages)!=pages:
            raise Rejected("Page or input changed before click")
        lastrole,last=candidates()
        if lastrole!=role or not handle.evaluate("(e,other)=>e===other",last.element_handle()) or handle.evaluate(INSPECT)!=meta:
            raise Rejected("Control changed before click")
        if direct and not handle.evaluate("e=>document.hasFocus()&&!e.form&&!e.closest('dialog,[role=dialog],[inert],[aria-disabled=true]')"):
            raise Rejected("Page focus or control changed")
        self.checked(c)
        handle.click(timeout=900)
        self.checked(c)
        if p.url!=before or len(self.context.pages)!=len(pages):return "Click dispatched; browser navigation observed."
        for _ in range(8):
            try:
                if digest()!=old or handle.evaluate(INSPECT)!=meta:return "Click dispatched; visible page change observed."
            except Exception:return "Click dispatched; target changed."
            p.wait_for_timeout(100)
        return "Click dispatched; outcome not verified. Check browser."
