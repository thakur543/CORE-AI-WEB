// Generate a portable document from the constrained brief in site-plan.js.
(() => {
  'use strict';
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const labels={work:'Work',services:'Services',features:'Features',products:'Shop',menu:'Menu',pricing:'Pricing',gallery:'Gallery',about:'About',faq:'FAQ',contact:'Contact',reviews:'Reviews',skills:'Skills',newsletter:'Newsletter',posts:'Journal',schedule:'Schedule',team:'Team',classes:'Classes',courses:'Courses',trips:'Journeys'};
  const fallback={
    pricing:[['Starter','For an individual project.',499],['Plus','More room to grow.',999],['Team','For a shared workspace.',1999]],
    services:[['Discover','Define the goals behind your project.'],['Design','Turn the brief into a working prototype.'],['Launch','Review the results and plan your next step.']],
    features:[['Simple setup','Start from a clear, guided workflow.'],['Flexible options','Choose the features you need.'],['Personal support','Talk to a member of the team.']],
    reviews:[['Sample review','“They took the time to understand exactly what I needed.”'],['Sample review','“I appreciated the attention to detail.”'],['Sample review','“Everything was easy to follow, from the first step to the last.”']],
    products:[['Original','Signature edition.',899],['Classic','A clean and simple finish.',1199],['Limited','A special edition.',1599]],
    menu:[['House special','Made to order.',250],['Seasonal plate','A changing selection.',320],['Dessert','Something sweet.',180]],
    posts:[['In the studio','A look at the work before it reaches the public. Each new project begins with a sketch and an open question.'],['Field notes','A collection of the little details that inspired this season’s work.']],
    team:[['Creative','Design and direction.'],['Operations','Day-to-day coordination.'],['Support','Here to help you get started.']],
    schedule:[['Morning','Welcome and introductions.'],['Afternoon','Main session and demonstrations.'],['Evening','Meet the team.']],
    work:[['Identity','Brand and design.'],['Spaces','An exploration of light.'],['Objects','A collection of small details.']]
  };
  const mainLink={work:'Explore work',menu:'See the menu',products:'Shop collection',gallery:'View gallery',services:'View services',features:'Explore features',trips:'Explore journeys',classes:'Find a class',posts:'Read stories',schedule:'See schedule',courses:'Browse courses',contact:'Get in touch'};
  const memo={
    cafe:'Our mornings begin with a grinder, a warm cup and a conversation. Whether you have five minutes or a whole afternoon, there’s a seat here for you.',
    bakery:'The first dough is mixed before sunrise. A long rest brings out the flavour, and small batches keep the shelves fresh throughout the day.',
    food:'We build our menu around the ingredients we love to cook. Come as you are, share a few plates and stay for dessert.',
    developer:'I work across the stack, from database queries to small interface details. I care about accessible interactions, readable code and tests that catch real mistakes.',
    portfolio:'I work with teams and individuals to give each project its own visual voice. My process begins with a conversation, a sketchbook and plenty of questions.',
    travel:'Our routes leave time for the unexpected. We plan the essential details and give you space to explore the places that catch your eye.',
    studio:'We’re a small team of designers and makers. We start with a conversation, sketch a few directions and test the strongest idea where people will actually use it.'
  };
  const pluralPrice=id=>['menu','products','pricing'].includes(id);
  function form(plan,short) {
    const id=short?'newsletter':'contact';
    return `<form id="${id}-form" data-subject="${short?'Newsletter request':'Website enquiry'}">
      ${short?'':'<label>Name<input name="Name" autocomplete="name" maxlength="80" required></label>'}
      <label>Email<input type="email" name="Email" autocomplete="email" maxlength="160" placeholder="you@example.com" required></label>
      ${short?'':'<label>Message<textarea name="Message" rows="3" maxlength="1000" required></textarea></label>'}
      <small>${plan.email?'Prepare a draft, then send it in your email app.':'Local draft only. You can copy the text after review.'}</small>
      <button class="pill" type="button">${short?'Draft subscription request':'Prepare message'} <span>↗</span></button>
      <output aria-live="polite"></output>
      ${plan.email?`<a hidden data-mail="${esc(plan.email)}">Open email app ↗</a>`:''}
    </form>`;
  }
  const picture=s=>typeof s==='string'&&s.length<=300000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/=]+$/.test(s);
  function inventory(rows){
    if(!Array.isArray(rows)||rows.length>60)return false;
    let size=0;
    for(const r of rows){
      if(!Array.isArray(r)||r.length<3||r.length>4)return false;
      const [name,desc,amount,photo]=r;
      if(typeof name!=='string'||!name.trim()||name.length>140||typeof desc!=='string'||desc.length>500||
        !Number.isFinite(amount)||amount<0.01||amount>999999999||photo&&!picture(photo))return false;
      size+=photo?.length||0;
    }
    return size<=4000000;
  }
  function editor(plan,items){
    const stock=items.map(([n,d,v,img],i)=>[n,d||'',Number(v)||[499,799,1099][i%3],img||'']);
    if(!inventory(stock))throw Error('Check the product details and photo sizes.');
    const art=[0,1,2].map(i=>`<template id="stock-art-${i}">${window.SiteArt(plan.kind,'stock'+i,i)}</template>`).join('');
    return `<div class="stock-tools">
      <button class="pill" type="button" id="add-product">+ Add product</button>
      <button type="button" id="save-store" hidden>Save HTML copy</button>
      <span id="catalog-status" role="status">Local catalogue · Changes are visible only in your copy.</span>
    </div>
    <dialog id="product-editor" aria-labelledby="product-heading">
      <div class="row"><h3 id="product-heading">Add product</h3><button id="cancel-product">Cancel</button></div>
      <label>Product name<input id="product-name" required maxlength="140" placeholder="Model and storage"></label>
      <label>Price (${esc(plan.currency)})<input id="product-price" type="number" min="0.01" max="999999999" step="0.01" required inputmode="decimal"></label>
      <label>Details<textarea id="product-details" rows="2" maxlength="500"></textarea></label>
      <label>Product photo<input id="product-photo" type="file" accept="image/jpeg,image/png,image/webp"></label>
      <small>Optional · JPG, PNG or WebP up to 8 MB. Large photos are resized locally.</small>
      <label id="clear-label" hidden><input type="checkbox" id="clear-photo"> Remove existing photo</label>
      <p id="product-warning" role="alert"></p>
      <div class="row"><button class="pill" id="save-product">Save product</button><button id="delete-product" hidden>Delete</button></div>
    </dialog>
    ${art}<div id="catalog-grid" class="grid" data-currency="${esc(plan.currency)}" data-stock="${esc(JSON.stringify(stock))}"></div>`;
  }
  function section(plan,id,index) {
    const primary=plan.main===id, name=esc(plan.name);
    const title=primary?esc(plan.heading):({contact:'Get in touch',faq:'Common questions',reviews:'What people say',about:'About '+name,newsletter:'Stay in touch',team:'Our team',posts:'From the journal',products:'Shop the collection'}[id]||labels[id]);
    const items=plan.custom[id]||(primary?plan.items:fallback[id]||plan.items);
    const action=['menu','products'].includes(id)&&plan.cart;
    const isSearch=plan.search && (id===plan.sections.find(x=>!['about','faq','contact','newsletter','gallery','skills'].includes(x)));
    let body='',layout='';
    if(id==='about'){
      layout='split';
      body=`<div class="body-copy"><p>${esc(plan.about||memo[plan.kind]||'The idea behind '+plan.name+' is simple. Give people a clear way to explore their options and help them find what fits. We welcome questions, feedback and new collaborations.')}</p>
        ${plan.sections.includes('contact')?'<a class="text-link" href="#contact">Start a conversation ↗</a>':''}</div>`;
    }else if(id==='faq'){
      layout='split';
      const entries=plan.questions||[['Where should I start?', 'Begin with the '+(labels[plan.sections[0]]||'home')+' section, then explore the rest of the page.'],
        [action||plan.cart?'Does the cart take payment?':'Can I ask about a custom request?',plan.cart?'This cart lets you compare items and calculate your subtotal. You can discuss an order directly with the team.':'Yes. Share the details, timing and any constraints so we can review the options.'],
        ['How can I get in touch?',plan.email?'Email '+plan.email+'.':plan.sections.includes('contact')?'Use the contact section to put together your message.':'Contact the team directly for more information.']];
      body='<div>'+entries.map(([q,a])=>`<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n')+'</div>';
    }else if(id==='contact'||id==='newsletter'){
      layout='split';
      body=form(plan,id==='newsletter');
    }else if(id==='skills'){
      body=`<div class="skills">${(plan.skills||['HTML','CSS','JavaScript','Python','Git']).map(s=>`<span>${esc(s)}</span>`).join('')}</div>`;
    }else if(id==='gallery'){
      const kinds=['travel','photo','blog'].includes(plan.kind)?['travel','travel','photo']:['cafe','bakery','food'].includes(plan.kind)?[plan.kind,'bakery','cafe']:[plan.kind,'travel','developer'];
      body=`<div class="grid gallery">${kinds.map((k,i)=>`<figure class="image v${i}">${window.SiteArt(k,'gallery'+i,i+1)}</figure>`).join('')}</div>`;
    }else{
      const pictures=['work','products','trips'].includes(id);
      const cards=items.map(([n,d,v],i)=>{
        const price=Number(v)||[499,799,1099][i%3];
        const tag=pluralPrice(id)?`<strong>${plan.currency}${price.toLocaleString('en-IN')}</strong>`:'';
        const illustration=id==='products'&&!['gold','phones','goods','clothing','shoes','books'].includes(plan.kind)?'store':id==='work'?['developer','travel','studio'][i%3]:plan.kind;
        const image=pictures?`<div class="image v${i%3}">${window.SiteArt(illustration,id+i,i%3)}</div>`:'';
        const article=id==='posts'?`<details><summary>Read story</summary><p>${esc(d)}</p></details>`:d?`<p>${esc(d)}</p>`:'';
        return `<article ${isSearch?'data-filter':''}>${image}<div class="item">
          ${pictures?'':`<span class="number">${String(i+1).padStart(2,'0')} /</span>`}
          <div class="row"><h3>${esc(n)}</h3>${tag}</div>${article}
          ${action?`<button type="button" data-product="${esc(n)}" data-price="${price}">Add to cart +</button>`:''}
          ${id==='pricing'&&plan.sections.includes('contact')?'<a class="text-link" href="#contact">Ask about this plan ↗</a>':''}
        </div></article>`;
      });
      body=(isSearch?`<label class="finder">Search<input id="search" type="search" placeholder="Search ${labels[id].toLowerCase()}…"></label><span id="search-status" role="status"></span>`:'')+
        (id==='products'&&plan.editor?editor(plan,items):`<div class="grid ${id==='menu'||id==='posts'?'list':''}">${cards.join('\n')}</div>`);
    }
    return `<section id="${id}" class="${layout}">
    <div class="heading"><div class="cap"><i></i> ${String(index+1).padStart(2,'0')} / ${labels[id]}</div><h2>${title}</h2>
      ${id==='contact' && plan.email?`<a href="mailto:${esc(plan.email)}" class="text-link">${esc(plan.email)} ↗</a>`:''}
    </div>
    ${body}
  </section>`;
  }
  async function build(p) {
    if(!/^#[0-9a-f]{6}$/.test(p.accent)||!p.sections.every(id=>Object.hasOwn(labels,id)))throw Error('Invalid theme or section.');
    if(!['₹','$','£','€'].includes(p.currency)||!['gold','phones','goods','studio','portfolio','developer','photo','cafe','bakery','food','store','books','shoes','clothing','app','travel','fitness','education','blog','event','business'].includes(p.kind))throw Error('Invalid store settings.');
    const source=window.SiteActions;
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(source));
    const hash=btoa(String.fromCharCode(...new Uint8Array(bytes)));
    const colors=p.accent.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4));
    const fg=colors[0]*.2126+colors[1]*.7152+colors[2]*.0722>.179?'#090909':'#fff';
    const nav=p.sections.map(id=>`<a href="#${id}">${labels[id]}</a>`).join('\n      ');
    const first=p.sections[0];
    const headline=p.headline==='Hello, I’m'?p.headline+' '+p.name+'.':p.headline;
    const heading=esc(headline).replace(/(\S+[.!?])$/, '<em>$1</em>');
    const basket=p.cart?`<dialog id="basket" data-currency="${p.currency}" aria-labelledby="basket-title">
    <div class="row"><h2 id="basket-title">Your cart</h2><button id="close-cart">Close</button></div>
    <ul id="basket-items"></ul><p id="basket-total" role="status"></p><small>Local preview · No payment or order will be placed.</small>
  </dialog><span id="added" role="status" class="sr"></span>`:'';
    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${esc(p.description)}">
  <title>${esc(p.name)} — ${esc(p.label)}</title>
  <style>
:root { --accent: ${p.accent}; --on-accent: ${fg}; --display: ${p.serif?"Georgia,'Times New Roman',serif":"Arial,Helvetica,sans-serif"}; --weight: ${p.serif?400:700}; }
${window.SiteStyles}
${p.navy?'body.dark{--bg:#091d38;--paper:#112d50;--text:#f5f9ff;--dim:#ccdbed}':''}
${p.smallLogo?'.logo svg{width:22px;height:22px}.logo{font-size:16px}':''}
  </style>
</head>
<body id="top" class="${p.dark?'dark ':''}${p.center?'center ':''}${p.sections.length>5?'many ':''}${headline.length>46?'long':''}">
  <header>
    <a class="logo" href="#top"><svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true"><rect width="40" height="40" rx="11" fill="var(--accent)"/><path d="M20 6V34M6 20H34M10 10L30 30M10 30L30 10" stroke="var(--on-accent)" stroke-width="4"/></svg>${esc(p.name)}</a>
    <nav aria-label="Main" id="navigation">${nav||'<a href="#top">Home</a>'}</nav>
    <div class="tools">
      ${p.switcher?`<button id="theme-button" aria-pressed="${p.dark}">${p.dark?'Light':'Dark'}</button>`:''}
      ${p.cart?'<button id="cart-button">Cart (<span id="basket-count">0</span>)</button>':''}
      <button type="button" id="menu-button" aria-expanded="false" aria-controls="navigation">Menu</button>
    </div>
  </header>
  <main>
    <div class="hero">
      <div class="intro">
        <div class="cap"><i></i> ${esc(p.label)}</div>
        <h1>${heading}</h1>
        <p>${esc(p.description)}</p>
        ${first?`<a class="pill" href="#${first}">${esc(p.cta||mainLink[first]||'Explore '+labels[first])} <span>↘</span></a>`:''}
        ${p.editor?'<a class="text-link edit-fast" href="#products">Manage products ↘</a>':''}
      </div>
      <figure class="image visual">${window.SiteArt(p.kind,'hero')}</figure>
    </div>
    ${p.sections.map((id,i)=>section(p,id,i)).join('\n    ')}
  </main>
  <footer><strong>© ${esc(p.name)}</strong><a href="#top">Back to top ↑</a></footer>
  ${basket}
  <script>${source}</script>
</body>
</html>
`;
  }
  window.SiteBuild=Object.freeze({build,labels,inventory});
})();
