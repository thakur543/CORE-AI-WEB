// The chat never inserts a generated page into the workspace's own DOM.
(() => {
  'use strict';
  const widths=[360,1280];
  const make=(tag,cls,text)=>{
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text)el.textContent=text;
    return el;
  };
  function control(label,action,cls=''){
    const el=make('button','site-control '+cls,label);
    el.type='button';
    el.addEventListener('click',action);
    return el;
  }
  function isolated(html,title){
    const f=make('iframe');
    f.setAttribute('sandbox','allow-scripts');
    f.referrerPolicy='no-referrer';
    f.title=title;
    f.srcdoc=html;
    return f;
  }
  function inspect(html,plan){
    const doc=new DOMParser().parseFromString(html,'text/html');
    if(!doc.doctype || !doc.title || !doc.querySelector('meta[name=viewport]') ||
       !doc.querySelector('style') || doc.scripts.length!==1 || doc.scripts[0].textContent!==window.SiteActions ||
       doc.querySelector('iframe,object,embed,base,link,[src],[srcset],[action],meta[http-equiv=refresh i]') ||
       [...doc.querySelectorAll('*')].some(el=>el.getAttributeNames().some(n=>/^on/i.test(n))) ||
       [...doc.querySelectorAll('[href]')].some(a=>!/^#[-a-z]+$|^mailto:[a-z0-9._+-]+@[a-z0-9.-]+$/i.test(a.getAttribute('href'))) ||
       plan.sections.some(id=>!doc.querySelector('section#'+id)) ||
       doc.querySelector('.logo')?.textContent!==plan.name)
       throw Error('The generated markup did not pass the source check. Try a simpler name and section list.');
  }
  function atWidth(html,width,signal){
    return new Promise((resolve,reject)=>{
      const frame=isolated(html,'Website checks');
      frame.name='core-site-check-'+width;
      frame.width=String(width);
      frame.height='840';
      frame.className='site-test';
      frame.setAttribute('aria-hidden','true');
      frame.tabIndex=-1;
      frame.style.width=width+'px';
      function finish(error,tests){
        clearTimeout(timer);
        window.removeEventListener('message',receive);
        signal.removeEventListener('abort',abort);
        frame.remove();
        if(error)reject(Error(error));else resolve({width,tests});
      }
      function abort(){finish('The website check was cancelled.');}
      function receive(event){
        const data=event.data;
        if(event.source!==frame.contentWindow||event.origin!=='null'||data?.type!=='core-site-result')return;
        if(data.error==='layout'){finish('The browser did not lay out the '+width+' px preview in time.');return;}
        if(!Number.isFinite(data.width)||Math.abs(data.width-width)>1||!Array.isArray(data.tests)||data.tests.length<7||
          data.tests.some(row=>!Array.isArray(row)||typeof row[0]!=='string'||typeof row[1]!=='boolean')){
          finish('Incomplete browser check at '+width+' px.');return;
        }
        const missed=data.tests.filter(row=>!row[1]).map(row=>row[0]);
        finish(missed.length?'Check failed at '+width+' px for '+missed.join(', ')+'.':null,data.tests);
      }
      const timer=setTimeout(()=>finish('The '+width+' px check timed out. Allow sandboxed frames and try again.'),12000);
      if(signal.aborted){abort();return;}
      signal.addEventListener('abort',abort,{once:true});
      window.addEventListener('message',receive);
      document.body.append(frame);
      // Size the outer frame before the child document begins its checks.
      frame.getBoundingClientRect();
    });
  }
  function download(html){
    const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
    const a=make('a');
    a.href=url;
    a.download='index.html';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),10000);
  }
  function preview(html,plan,expanded=false,changed){
    const area=make('div','site-stage'+(expanded?' full':''));
    const frame=isolated(html,plan.name+(expanded?' expanded preview':' website preview'));
    let override=null;
    const resize=()=>{
      const w=area.clientWidth,h=area.clientHeight;
      if(!w||!h)return;
      const phone=override??(w<550);
      change.textContent=phone?'Desktop':'Phone';
      change.setAttribute('aria-pressed',String(phone));
      const width=phone?Math.max(320,Math.min(390,w)):Math.max(1120,w);
      const scale=Math.min(1,w/width);
      frame.style.width=width+'px';
      frame.style.height=Math.ceil(h/scale)+'px';
      frame.style.transform='scale('+scale+')';
      frame.style.left=Math.max(0,(w-width*scale)/2)+'px';
    };
    const change=control('Phone',()=>{
      override=!(override??(area.clientWidth<550));
      resize();
    });
    change.setAttribute('aria-pressed','false');
    const watcher=new ResizeObserver(resize);
    watcher.observe(area);
    area.append(frame);
    const receive=event=>{
      if(!changed||event.source!==frame.contentWindow||event.origin!=='null'||event.data?.type!=='core-site-inventory')return;
      if(window.SiteBuild.inventory(event.data.rows))changed(event.data.rows,expanded);
    };
    if(plan.editor)window.addEventListener('message',receive);
    return {area,change,reload:doc=>{frame.srcdoc=doc;},dispose:()=>{
      watcher.disconnect();window.removeEventListener('message',receive);
    }};
  }
  function expand(source,plan,changed){
    const dialog=make('dialog','site-dialog');
    dialog.setAttribute('aria-label',plan.name+' website');
    const bar=make('div','site-toolbar');
    const v=preview(source(),plan,true,changed);
    bar.append(make('strong','site-name',plan.name),v.change,
      control('Download HTML',()=>download(source()),'main'),control('Close',()=>dialog.close()));
    dialog.append(bar,v.area);
    dialog.addEventListener('close',()=>{v.dispose();dialog.remove();},{once:true});
    document.body.append(dialog);
    dialog.showModal();
  }
  function card(el,html,plan,checks,toast,save,current){
    const box=make('div','site-card');
    const status=make('div','site-status');
    const count=checks.reduce((n,r)=>n+r.tests.length,1);
    status.append(make('span','site-kind','SITE BUILDER  /  VERSION '+plan.revision),make('span','site-success','✓ '+count+' checks passed'));
    const title=make('div','site-title');
    const heading=make('div');
    heading.append(make('strong','site-name',plan.name),make('div','site-file','index.html  ·  HTML, CSS & JavaScript'));
    title.append(heading,control('Download HTML',()=>download(html),'main'));
    const tools=make('div','site-toolbar');
    const code=make('pre','site-code'),content=make('code');
    content.textContent=html;
    code.hidden=true;
    code.tabIndex=0;
    code.append(content);
    let version=0;
    const changed=async(rows,expanded)=>{
      if(!current())return;
      const id=++version;
      const next={...plan,custom:{...plan.custom,products:rows}};
      try{
        const write=save?.(plan,next);
        plan=next;
        const fresh=await window.SiteBuild.build(next);
        inspect(fresh,next);
        if(current()&&version===id){
          html=fresh;content.textContent=html;
          if(expanded)v.reload(html);
          box.querySelector('.site-kind').textContent='SITE BUILDER  /  EDITED';
          box.querySelector('.site-success').textContent='Original checks passed · Source rechecked';
        }
        await write;
      }catch{if(current())toast('Could not keep these changes. Download your latest HTML before leaving.');}
    };
    const v=preview(html,plan,false,changed);
    const copy=control('Copy code',async()=>{
      try{await navigator.clipboard.writeText(html);toast('HTML copied.');}
      catch{
        const range=document.createRange();
        range.selectNodeContents(content);
        const selection=window.getSelection();
        selection.removeAllRanges();selection.addRange(range);
        toast('Source selected. Press Ctrl+C to copy.');
      }
    });
    const open=control('Expand ↗',()=>expand(()=>html,plan,changed));
    function toggle(showCode){
      view.setAttribute('aria-pressed',String(!showCode));
      source.setAttribute('aria-pressed',String(showCode));
      copy.hidden=code.hidden=!showCode;
      open.hidden=v.change.hidden=v.area.hidden=showCode;
    }
    const view=control('Preview',()=>toggle(false),'tab');
    const source=control('View code',()=>toggle(true),'tab');
    toggle(false);
    tools.append(view,source,make('span','site-space'),copy,v.change,open);
    const report=make('details','site-report');
    report.append(make('summary','','View checks · 360 px and 1280 px'));
    report.append(make('p','','Source · Expected sections, scripts and links verified.'));
    for(const r of checks)report.append(make('p','',r.width+' px · '+r.tests.map(x=>x[0]).join(', ')+'.'));
    const note=make('div','site-note');
    const info=[plan.editor?'Manage products inside the preview. Your downloaded HTML includes the catalogue and product photos. This local editor is for a prototype. Publishing it requires separate access controls.':'Unspecified text and images use sample content.'];
    if(plan.cart)info.push('Cart totals are local. No checkout is connected.');
    if(plan.sections.some(id=>['contact','newsletter'].includes(id)))info.push('Forms create drafts only.');
    note.textContent=info.concat(plan.notes).join(' ');
    box.append(status,title,tools,v.area,code,report,note);
    const extras=[plan.editor&&'product editing with photos and prices',plan.cart&&'cart totals',plan.switcher&&'theme switch',plan.search&&'search',plan.email&&'contact address'].filter(Boolean);
    const summary=(plan.revision===1?'I built ':'I updated ')+plan.name+(plan.kind==='gold'?' as a gold store':plan.kind==='phones'?' as a mobile phone store':'')+' with '+plan.sections.map(k=>window.SiteBuild.labels[k]).join(', ')+'.'+(extras.length?' Included '+extras.join(', ')+'.':'');
    el.replaceChildren(make('p','',summary),box,make('div','site-hint',plan.editor?'Select Manage products, then + Add product. To change a listing, select Edit product.':'Try “Make it dark blue, add pricing and an FAQ” or “Rename it to River Studio”.'));
    el.classList.add('site-reply');
    return {summary,dispose:v.dispose};
  }
  function session(){
  let last=null;
  let controller=null;
  const cards=[];
  function reset(){
    last=null;
    controller?.abort();
    for(const dispose of cards.splice(0))dispose();
    document.querySelectorAll('dialog.site-dialog').forEach(d=>d.close());
  }
  function request(text,intent){return window.SitePlan.parse(text,last,intent);}
  async function create(el,plan,toast,current,onEdit){
    const job=controller=new AbortController();
    try{
      el.textContent='Writing the page, styles and interactions…';
      const html=await window.SiteBuild.build(plan);
      if(!current()||job.signal.aborted)return '';
      inspect(html,plan);
      el.textContent='Checking the page at phone and desktop widths…';
      const checks=await Promise.all(widths.map(w=>atWidth(html,w,job.signal)));
      if(!current()||job.signal.aborted)return '';
      const ready=card(el,html,plan,checks,toast,(previous,next)=>{
        if(last===previous)last=next;
        return onEdit?.(next);
      },current);
      last=plan;
      cards.push(ready.dispose);
      return ready.summary;
    }catch(error){
      job.abort();
      if(!current())return '';
      const message='I couldn’t verify this website. '+error.message+' Send the brief again to retry.';
      el.textContent=message;
      el.classList.add('error');
      return message;
    }finally{if(controller===job)controller=null;}
  }
  return Object.freeze({request,create,reset,previous:()=>last});
  }
  window.CoreSites=Object.freeze({...session(),session});
})();
