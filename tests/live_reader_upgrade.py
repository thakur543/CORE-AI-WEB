"""Exercise both pinned cores and an optional upgrade in one offline browser profile."""

from playwright.sync_api import expect

FAST = "tesseract-core-simd-lstm.wasm.js"
PORTABLE = "tesseract-core-lstm.wasm.js"


def check_upgrade(browser, base, route, media):
    context = browser.new_context(service_workers="block")
    downloaded, errors = [], []
    corrupt = False

    def only_packs(r):
        if r.request.url.startswith("https://cdn.jsdelivr.net/npm/"):
            assert r.request.method == "GET"
            downloaded.append(r.request.url.split("/")[-1])
            if corrupt and downloaded[-1] == FAST:
                # Correct length but wrong hash. The old reader must keep working.
                return r.fulfill(
                    body=bytes(3938657),
                    content_type="application/octet-stream",
                    headers={"Access-Control-Allow-Origin": "*"},
                )
        return route(r)

    context.route("**/*", only_packs)
    context.on("page", lambda tab: tab.on("pageerror", lambda e: errors.append(str(e))))
    old = context.new_page()
    old.add_init_script("WebAssembly.validate=()=>false")
    old.goto(base)
    assert not old.evaluate("CoreReader.ready()")
    old.evaluate("CoreReader.install(new AbortController().signal)")
    assert downloaded == ["worker.min.js", PORTABLE, "eng.traineddata.gz"], downloaded
    assert old.evaluate("CoreReader.availability()") == {
        "ready": True,
        "upgrade": False,
    }
    downloaded.clear()
    page = context.new_page()
    page.set_default_timeout(15000)
    page.goto(base)
    page.get_by_role("button", name="Use as guest", exact=True).click()
    page.evaluate(media)
    page.keyboard.press("Control+Shift+Space")

    def el(key):
        return page.locator("#" + key)

    el("coreLiveScreenMode").click()
    el("coreLiveShare").click()
    expect(el("liveStartWatch")).to_be_visible()
    expect(el("liveGetReader")).to_have_text("Get faster reader · 4 MB")
    assert not downloaded
    corrupt = True
    el("liveGetReader").click()
    expect(el("liveWatchState")).to_contain_text("Update interrupted")
    assert downloaded == [FAST]
    assert page.evaluate("CoreReader.availability()") == {
        "ready": True,
        "upgrade": True,
    }
    downloaded.clear()
    el("liveStartWatch").click()
    expect(el("liveWatchLines")).to_contain_text("Draft ready", timeout=30000)
    expect(el("liveGetReader")).to_be_hidden()
    el("liveEndWatch").click()
    expect(el("liveGetReader")).to_be_visible()
    assert not downloaded
    corrupt = False
    el("liveGetReader").click()
    expect(el("liveGetReader")).to_be_hidden(timeout=30000)
    expect(el("liveStartWatch")).to_be_visible()
    assert downloaded == [FAST]
    downloaded.clear()
    assert page.evaluate("CoreReader.availability()") == {
        "ready": True,
        "upgrade": False,
    }
    assert old.evaluate("CoreReader.ready()")
    # Check the actual file opened in each tab after a successful upgrade.
    for tab, expected in ((page, FAST), (old, PORTABLE)):
        opened = tab.evaluate("""async()=>{
          const match=Cache.prototype.match, files=[];
          Cache.prototype.match=function(url,...options){
            files.push(String(url).split('/').pop());
            return match.call(this,url,...options);
          };
          const ctrl=new AbortController();
          try{await CoreReader.open(ctrl.signal);return files;}
          finally{ctrl.abort();Cache.prototype.match=match;}
        }""")
        assert opened == ["worker.min.js", expected, "eng.traineddata.gz"], opened
    el("liveStartWatch").click()
    expect(el("liveWatchLines")).to_contain_text("Draft ready", timeout=30000)
    page.evaluate("problems()")
    expect(el("liveWatchLines")).to_contain_text("division by zero", timeout=30000)
    el("coreLiveFreeze").click()
    expect(el("liveRemovePack")).to_be_visible()
    expect(el("liveInstallReader")).to_be_hidden()
    el("liveRemovePack").click()
    expect(el("liveInstallReader")).to_be_visible()
    assert not page.evaluate("CoreReader.ready()") and not old.evaluate(
        "CoreReader.ready()"
    )
    assert not downloaded and not errors, (downloaded, errors)
    el("liveInstallReader").click()
    expect(el("liveRead")).to_be_visible(timeout=30000)
    assert downloaded == ["worker.min.js", FAST, "eng.traineddata.gz"], downloaded
    assert not old.evaluate("CoreReader.ready()")
    assert page.evaluate("CoreReader.ready()")
    assert not errors, errors
    downloaded.clear()
    el("liveRead").click()
    expect(el("liveLineList")).to_contain_text("division by zero", timeout=30000)

    def ask(q, word):
        el("coreLiveTask").fill(q)
        el("coreLiveAsk").click()
        expect(el("coreLiveReply")).to_contain_text(word)

    def pin(ordinal):
        el("coreLiveScreenMode").click()
        page.locator("#liveLineList button").nth(ordinal).click()
        el("liveUseLine").click()

    ask("How do I fix this error?", "more than one error")
    pin(1)
    # A final speech event should use the pinned line, even though a different
    # supported error appears higher on the same screenshot.
    el("coreLiveQuickVoice").click()
    page.wait_for_function("coreLiveDialog.dataset.sessionState==='listening'")
    page.evaluate("say('Explain this error')")
    expect(el("coreLiveReply")).to_contain_text("denominator")
    assert el("coreLiveReply").text_content().count("Test 6 divided") == 1
    assert "not callable" not in el("coreLiveReply").text_content()
    page.locator('button[data-follow="detail"]').click()
    expect(el("coreLiveReply")).to_contain_text("finite quotient")
    pin(0)
    ask("What is wrong here?", "not callable")
    ask("Next step", "typeof fn")
    el("liveUnpin").click()
    ask("Why did this fail?", "more than one error")
    assert not downloaded and not errors and page.evaluate("!opens")
    el("coreLiveClose").click()
    assert page.evaluate("!livePinned.textContent&&!liveLineList.textContent")
    print(
        "PASS ambiguity, explicit selection, final voice diagnostic, follow-up, changed and removed pin"
    )
    context.close()
    print(
        "PASS standard and accelerated OCR, partial update failure, digest, offline reuse, removal and fresh install"
    )
