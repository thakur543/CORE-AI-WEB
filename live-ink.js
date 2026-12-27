// An ephemeral layer inside the CORE AI page. No screen, clipboard or filesystem access.
(() => {
  'use strict';
  const $=id=>document.getElementById(id),layer=$('liveSheet'),paper=$('livePaper'),ring=$('livePointer');
  const ctx=paper.getContext('2d'),back=$('liveStepBack'),clean=$('liveClean');
  const controls=new Map(Object.entries({
    'run task':'#taskRun','new chat':'#navNew','search':'#navFind','universal search':'#navFind','core code':'[data-page=code]',
    'projects':'[data-page=projects]','plugins':'[data-page=plugins]','more':'#navMore','recent chats':'[data-page=sessions]',
    'menu':'#navOpen','send':'#sendButton,#followupSend','settings':'.top-actions [data-page=settings]',
    'account':'#navProfile','screen':'#coreLiveScreenMode','microphone':'#coreLiveQuickVoice',
    'mic':'#coreLiveQuickVoice','stop':'#coreLiveClose'
  }));
  let strokes=[],active=null,timer=null;
  const known=name=>controls.has(name);
  function clearPoint(){clearTimeout(timer);ring.hidden=true;}
  function point(name){
    clearPoint();
    if(!known(name)||!$('coreLiveDialog').open)return {ok:false,text:'Choose a CORE AI control.'};
    const target=[...document.querySelectorAll(controls.get(name))].find(el=>{
      if(!el.getClientRects().length)return false;
      const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
      return x>0&&x<innerWidth&&y>0&&y<innerHeight&&el.contains(document.elementFromPoint(x,y));
    });
    if(!target)return {ok:false,text:'The control is out of view. Show the menu or move the Live panel, then retry.'};
    const locate=()=>{
      const r=target.getBoundingClientRect();
      Object.assign(ring.style,{left:r.left-4+'px',top:r.top-4+'px',width:r.width+8+'px',height:r.height+8+'px'});
    };
    locate();ring.hidden=false;
    requestAnimationFrame(()=>{if(!ring.hidden)locate();});
    timer=setTimeout(clearPoint,5000);
    return {ok:true,text:'Look for the mint outline. It disappears in five seconds.'};
  }
  function draw(){
    ctx.clearRect(0,0,paper.width,paper.height);
    window.CoreLiveSight.draw(ctx,active?[...strokes,active]:strokes);
    back.disabled=clean.disabled=!strokes.length;
  }
  function close(){
    active=null;strokes=[];layer.hidden=true;paper.width=paper.height=0;
    $('liveBrush').value='pen';$('livePaint').value='#75ffdd';
  }
  function start(){
    if(!$('coreLiveDialog').open||document.hidden)return;
    close();clearPoint();
    paper.width=innerWidth;paper.height=innerHeight;layer.hidden=false;draw();$('liveFinished').focus();
  }
  paper.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary||strokes.length>=80)return;
    e.preventDefault();paper.setPointerCapture(e.pointerId);
    active={id:e.pointerId,type:$('liveBrush').value,color:$('livePaint').value,points:[{x:e.clientX,y:e.clientY}]};
  };
  paper.onpointermove=e=>{
    if(!active||active.id!==e.pointerId)return;
    const path=active.points;
    path[active.type==='pen'?Math.min(1500,path.length):1]={x:e.clientX,y:e.clientY};draw();
  };
  paper.onpointerup=e=>{
    if(active?.id===e.pointerId){strokes.push(active);active=null;draw();}
  };
  paper.onpointercancel=paper.onlostpointercapture=()=>{active=null;draw();};
  clean.onclick=()=>{strokes=[];draw();};back.onclick=()=>{strokes.pop();draw();};
  $('liveFinished').onclick=()=>{close();$('coreLiveTaskToggle').focus();};
  window.addEventListener('resize',()=>{close();clearPoint();});
  document.addEventListener('scroll',e=>{
    if(!$('coreLiveDialog').contains(e.target))clearPoint();
  },true);
  window.CoreLiveInk=Object.freeze({start,close,point,known,clearPoint});
})();
