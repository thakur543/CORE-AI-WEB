// The only executable code in an export. This constant has no prompt substitutions.
// Keep this literal aligned with the digest calculated in integrated.py.
window.SiteActions = String.raw`(() => {
  "use strict";
  const one = selector => document.querySelector(selector);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const menu = one("#menu-button");
  const nav = one("#navigation");
  const theme = one("#theme-button");
  function toggleMenu(open) {
    nav.classList.toggle("open", open);
    menu.setAttribute("aria-expanded", String(open));
    menu.textContent = open ? "Close" : "Menu";
  }
  menu.addEventListener("click", () => toggleMenu(!nav.classList.contains("open")));
  nav.addEventListener("click", () => toggleMenu(false));
  // Fragment links in a srcdoc preview otherwise resolve against the host page.
  for (const link of all('a[href^="#"]')) link.addEventListener("click", event => {
    const target = document.getElementById(link.getAttribute("href").slice(1));
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({block: "start"});
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && nav.classList.contains("open")) {
      toggleMenu(false);
      menu.focus();
    }
  });
  if (theme) theme.addEventListener("click", () => {
    const dark = document.body.classList.toggle("dark");
    theme.setAttribute("aria-pressed", String(dark));
    theme.textContent = dark ? "Light" : "Dark";
  });

  const search = one("#search");
  if (search) search.addEventListener("input", () => {
    let matches = 0;
    for (const card of all("[data-filter]")) {
      card.hidden = !card.textContent.toLowerCase().includes(search.value.toLowerCase().trim());
      if (!card.hidden) matches++;
    }
    one("#search-status").textContent = matches ? matches + (matches === 1 ? " result" : " results") : "No matches. Try a different word.";
  });

  const bag = one("#basket");
  if (bag) {
    const counts = new Map();
    const items = one("#basket-items");
    const money = value => bag.dataset.currency + value.toLocaleString("en-IN");
    function refresh() {
      let total = 0, units = 0;
      items.replaceChildren();
      for (const [button, qty] of counts) {
        const row = document.createElement("li");
        const remove = document.createElement("button");
        const name = button.dataset.product;
        const price = qty * Number(button.dataset.price);
        remove.type = "button";
        remove.textContent = "Remove";
        remove.setAttribute("aria-label", "Remove one " + name);
        remove.onclick = () => {
          if (qty <= 1) counts.delete(button);
          else counts.set(button, qty - 1);
          refresh();
        };
        row.append(qty + " × " + name + " · " + money(price), remove);
        items.append(row);
        total += price;
        units += qty;
      }
      one("#basket-count").textContent = String(units);
      one("#basket-total").textContent = units ? "Subtotal " + money(total) : "Your cart is empty.";
    }
    for (const button of all("[data-product]")) button.addEventListener("click", () => {
      counts.set(button, (counts.get(button) || 0) + 1);
      refresh();
      one("#added").textContent = button.dataset.product + " added to cart.";
    });
    bag.addEventListener("close", () => { one("#added").textContent = ""; });
    one("#cart-button").onclick = () => bag.showModal();
    one("#close-cart").onclick = () => bag.close();
    refresh();
  }

  // A draft stays in this document. Sending is always a separate, explicit action.
  for (const form of all("form")) {
    form.addEventListener("submit", event => event.preventDefault());
    const draft = form.querySelector("button");
    form.addEventListener("keydown", event => {
      if (event.key === "Enter" && event.target.tagName === "INPUT") {
        event.preventDefault();
        draft.click();
      }
    });
    draft.addEventListener("click", () => {
      if (!form.reportValidity()) return;
      const output = form.querySelector("output");
      const fields = Array.from(form.querySelectorAll("input, textarea"));
      const body = fields.map(el => el.name + " · " + el.value.trim()).join("\n");
      output.textContent = "Draft ready. Nothing has been sent.\n" + body;
      const mail = form.querySelector("[data-mail]");
      if (mail) {
        mail.href = "mailto:" + mail.dataset.mail + "?subject=" + encodeURIComponent(form.dataset.subject) + "&body=" + encodeURIComponent(body);
        mail.hidden = false;
      }
    });
    form.addEventListener("input", () => {
      form.querySelector("output").textContent = "";
      const link = form.querySelector("[data-mail]");
      if (link) link.hidden = true;
    });
  }

  // Run only inside CORE's two isolated test frames, never in a standalone page.
  const targetWidth = /^core-site-check-(360|1280)$/.exec(window.name);
  if (parent === window || location.href !== "about:srcdoc" || !targetWidth) return;
  // The load event can precede layout of a newly inserted opaque frame.
  // Wait for the requested viewport and two stable, non-zero layout samples.
  async function waitForLayout() {
    await document.fonts.ready;
    const deadline = performance.now() + 8500;
    let previous = "";
    do {
      await new Promise(resolve => setTimeout(resolve, 40));
      const heading = one("h1");
      const size = heading && heading.getBoundingClientRect();
      const ready = Math.abs(innerWidth - Number(targetWidth[1])) <= 1 &&
        size && size.width > 0 && size.height > 0 && document.body.offsetHeight > 0;
      const sample = ready ? [innerWidth, size.width, size.height, document.body.offsetHeight].join("/") : "";
      if (sample && sample === previous) return;
      previous = sample;
    } while (performance.now() < deadline);
    throw Error("Layout unavailable");
  }
  addEventListener("load", async () => {
    try { await waitForLayout(); }
    catch {
      parent.postMessage({type:"core-site-result", width:innerWidth, error:"layout"}, "*");
      return;
    }
    const tests = [];
    function check(label, pass) { tests.push([label, Boolean(pass)]); }
    function visible(node) { return node && node.getBoundingClientRect().width > 0; }
    try {
      check("page heading", document.title && all("h1").length === 1 && visible(one("h1")));
      const ids = all("[id]").map(el => el.id);
      check("unique IDs", new Set(ids).size === ids.length);
      const links = all('a[href^="#"]');
      check("section links", links.length && links.every(a => document.getElementById(a.hash.slice(1))));
      check("accessible controls", all("input,textarea,button").every(el => el.labels?.length || el.getAttribute("aria-label") || el.textContent.trim()));
      check("page width", document.documentElement.scrollWidth <= innerWidth + 1 &&
        all("h1,h2,h3,button,header,main,section").every(el => el.scrollWidth <= el.clientWidth + 6));
      if (visible(menu)) {
        menu.click();
        const opened = visible(nav) && menu.getAttribute("aria-expanded") === "true";
        menu.click();
        check("mobile menu", opened && !visible(nav));
      } else check("desktop navigation", visible(nav));
      if (theme) {
        const was = document.body.classList.contains("dark");
        theme.click();
        check("theme switch", was !== document.body.classList.contains("dark"));
        theme.click();
      }
      const summary = one("summary");
      if (summary) {
        summary.click();
        check("expandable content", summary.parentNode.open);
        summary.click();
      }
      if (search) {
        search.value = "nomatch-" + Math.random();
        search.dispatchEvent(new Event("input"));
        const hidden = all("[data-filter]").every(item => item.hidden);
        search.value = "";
        search.dispatchEvent(new Event("input"));
        check("search and reset", hidden && all("[data-filter]").some(visible));
      }
      if (bag) {
        one("[data-product]").click();
        one("#cart-button").click();
        const added = bag.open && one("#basket-count").textContent === "1" && one("#basket-items li");
        one("#basket-items button").click();
        one("#close-cart").click();
        check("add and remove", added && !bag.open && one("#basket-count").textContent === "0");
      }
      for (const form of all("form")) {
        const rejected = !form.checkValidity();
        form.querySelectorAll("input,textarea").forEach(input => { input.value = input.type === "email" ? "check@example.test" : "Layout check"; });
        form.querySelector("button").click();
        check(form.id + " validation", rejected && form.checkValidity() && form.querySelector("output").textContent.includes("check@example.test"));
      }
      check("final layout", document.documentElement.scrollWidth <= innerWidth + 1);
    } catch { check("interactive checks", false); }
    parent.postMessage({type: "core-site-result", width: innerWidth, tests}, "*");
  }, {once: true});
})();`;

