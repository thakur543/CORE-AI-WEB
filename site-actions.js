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

  const grid=one("#catalog-grid");
  let samplePhoto;
  if(grid){
    const stock=JSON.parse(grid.dataset.stock);
    const selfContained=parent===window;
    const exportSource=selfContained?document.documentElement.cloneNode(true):null;
    const dialog=one("#product-editor"),name=one("#product-name"),price=one("#product-price"),detail=one("#product-details");
    const photo=one("#product-photo"),clear=one("#clear-photo"),save=one("#save-product"),del=one("#delete-product");
    const status=one("#catalog-status"),warning=one("#product-warning");
    let editing=-1,session=0;
    function node(tag,text,cls){
      const e=document.createElement(tag);e.textContent=text||"";if(cls)e.className=cls;return e;
    }
    function edit(i=-1){
      session++;editing=i;
      const row=stock[i]||["","","",""];
      name.value=row[0];detail.value=row[1];price.value=row[2];
      photo.value="";warning.textContent="";clear.checked=false;
      one("#clear-label").hidden=!row[3];save.disabled=del.disabled=false;
      del.hidden=i<0;del.textContent="Delete";
      one("#product-heading").textContent=i<0?"Add product":"Edit product";
      dialog.showModal();name.focus();
    }
    function draw(){
      grid.replaceChildren();
      for(const [i,row] of stock.entries()){
        const tile=node("article"),frame=node("div","","image v"+(i%3)),body=node("div","","item");
        const head=node("div","","row");
        if(search)tile.setAttribute("data-filter","");
        if(row[3]){
          const img=node("img");img.alt=row[0];img.src=row[3];frame.append(img);
        }else{
          const art=one("#stock-art-"+(i%3)).content.cloneNode(true);
          // Every repeated SVG needs a unique set of gradient and clip IDs.
          const prefix="stock"+(i%3),unique="inventory"+i+"-";
          for(const part of art.querySelectorAll("[id],[fill],[clip-path],[stroke]")){
            for(const key of ["id","fill","clip-path","stroke"]){
              const value=part.getAttribute(key);
              if(value?.includes(prefix))part.setAttribute(key,value.replaceAll(prefix,unique));
            }
          }
          frame.append(art);
        }
        head.append(node("h3",row[0]),node("strong",grid.dataset.currency+row[2].toLocaleString("en-IN",{maximumFractionDigits:2})));
        body.append(head,node("p",row[1]));
        if(one("#basket")){
          const cart=node("button","Add to cart +");cart.dataset.product=row[0];cart.dataset.price=String(row[2]);body.append(cart);
        }
        const change=node("button","Edit product");
        change.setAttribute("aria-label","Edit product "+row[0]);change.onclick=()=>edit(i);
        body.append(change);tile.append(frame,body);grid.append(tile);
      }
      if(!stock.length)grid.append(node("p","No products yet. Add your first item."));
    }
    function commit(text){
      grid.dataset.stock=JSON.stringify(stock);draw();
      if(search){search.value="";search.dispatchEvent(new Event("input"));}
      document.dispatchEvent(new Event("stock-update"));
      dialog.close();
      status.textContent=text+(selfContained?" Use Save HTML copy to keep these changes.":"");
      if(!selfContained&&location.href==="about:srcdoc"&&!window.name.startsWith("core-site-check-"))
        parent.postMessage({type:"core-site-inventory",rows:stock},"*");
    }
    async function compress(file){
      if(!file||!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>8388608)
        throw Error("Choose a JPG, PNG or WebP file up to 8 MB.");
      const image=await createImageBitmap(file);
      try{
        const scale=Math.min(1,800/Math.max(image.width,image.height));
        const canvas=document.createElement("canvas");
        canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
        const g=canvas.getContext("2d");g.fillStyle="#ffffff";g.fillRect(0,0,canvas.width,canvas.height);
        g.drawImage(image,0,0,canvas.width,canvas.height);
        for(const quality of [.83,.66,.46]){
          const jpeg=canvas.toDataURL("image/jpeg",quality);
          if(jpeg.length<=300000&&jpeg.startsWith("data:image/jpeg;base64,"))return jpeg;
        }
        throw Error("Choose a smaller product photo.");
      }finally{image.close();}
    }
    samplePhoto=compress;
    one("#add-product").onclick=()=>edit();
    one("#cancel-product").onclick=()=>dialog.close();
    save.onclick=async()=>{
      if(!name.reportValidity()||!price.reportValidity())return;
      if(!name.value.trim()){warning.textContent="Enter a product name.";return;}
      if(editing<0&&stock.length>=60){warning.textContent="This single page fits 60 products.";return;}
      const id=session;
      save.disabled=del.disabled=true;
      try{
        const jpeg=photo.files[0]?await compress(photo.files[0]):clear.checked?"":stock[editing]?.[3]||"";
        if(!dialog.open||session!==id)return;
        if(stock.reduce((n,r,i)=>n+(i===editing?0:r[3].length),jpeg.length)>4000000)throw Error("Photo storage is full for this copy. Use smaller images.");
        const row=[name.value.trim(),detail.value.trim(),price.valueAsNumber,jpeg];
        if(editing<0)stock.push(row);else stock[editing]=row;
        commit("Product saved.");
      }catch(error){warning.textContent=error.message||"Cannot read this photo.";}
      finally{if(id===session)save.disabled=del.disabled=false;}
    };
    del.onclick=()=>{
      if(editing<0)return;
      if(del.textContent==="Delete"){del.textContent="Confirm delete";return;}
      stock.splice(editing,1);commit("Product removed.");
    };
    if(selfContained){
      const exportButton=one("#save-store");exportButton.hidden=false;
      exportButton.onclick=()=>{
        exportSource.querySelector("#catalog-grid").dataset.stock=JSON.stringify(stock);
        const data=new Blob(["<!doctype html>\n",exportSource.outerHTML],{type:"text/html;charset=utf-8"});
        const link=document.createElement("a");link.download="store.html";link.href=URL.createObjectURL(data);
        link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000);
      };
    }
    draw();
  }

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
    document.addEventListener("stock-update",()=>{counts.clear();refresh();});
    document.addEventListener("click", event => {
      const button=event.target.closest("[data-product]");
      if(!button)return;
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
      if(grid){
        const size=all("#catalog-grid article").length;
        one("#add-product").click();
        const popup=one("#product-editor"),name=one("#product-name"),price=one("#product-price");
        price.value="-1";check("required product and positive price",popup.open&&!name.checkValidity()&&!price.checkValidity());
        one("#cancel-product").click();
        if(size<60){
          one("#add-product").click();name.value="Display phone";price.value="17500";one("#save-product").click();
          check("add product",!popup.open&&all("#catalog-grid article").length===size+1&&grid.textContent.includes("Display phone"));
          one("#catalog-grid article:last-child button:last-child").click();
          price.value="18250";one("#save-product").click();
          check("edit price",JSON.parse(grid.dataset.stock).at(-1)[2]===18250);
          const canvas=document.createElement("canvas");canvas.width=16;canvas.height=16;
          const fixture=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));
          const encoded=await samplePhoto(fixture);
          check("local photo conversion",encoded.startsWith("data:image/jpeg;base64,")&&encoded.length<300000);
          const updatedIds=all("[id]").map(el=>el.id);
          check("unique IDs after edits",new Set(updatedIds).size===updatedIds.length);
          if(typeof DataTransfer==="function"&&grid.dataset.stock.length<3900000){
            one("#catalog-grid article:last-child button:last-child").click();
            const files=new DataTransfer();
            files.items.add(new File([fixture],"example.png",{type:"image/png"}));
            one("#product-photo").files=files.files;
            await one("#save-product").onclick();
            const preview=one("#catalog-grid article:last-child img");
            check("attach product photo",!popup.open&&preview&&preview.src.startsWith("data:image/jpeg;base64,"));
          }
          if(size){
            one("#catalog-grid article:last-child button:last-child").click();
            one("#delete-product").click();one("#delete-product").click();
            check("delete product",all("#catalog-grid article").length===size);
          }
        }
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

