/* The camera is a function of the native document position. No wheel or
   touch capture. A given scroll position has the same pose in both directions. */
(() => {
  'use strict';
  const $=s=>document.querySelector(s);
  const root=document.documentElement, reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const hero=$('.hero'),scene=$('.film-scene'),work=$('#work'),nav=$('.mast');
  const feature=$('.feature');
  const card=$('.project-card'), grid=$('#projects');
  const chapters=[work,$('.current'),$('#about'),$('#experience'),$('#contact')];
  const clamp=x=>Math.min(1,Math.max(0,x));
  const mix=(a,b,t)=>a+(b-a)*t;
  function ramp(a,b,x){const v=clamp((x-a)/(b-a));return v*v*(3-2*v)}
  // Blend cubic and quintic easing. The ends dwell just long enough for
  // the edit to read while there is still movement through the middle.
  function ease(a,b,x){
    const t=clamp((x-a)/(b-a));
    return mix(t*t*(3-2*t),t*t*t*(10+t*(-15+6*t)),.42);
  }
  function zoom(a,b,t){
    // Perceived zoom depends on the ratio of successive frame sizes.
    return mix(mix(a,b,t),a*Math.pow(b/a,t),.52);
  }
  function cap(x,limit,margin){
    if(x<=limit-margin)return x;
    if(x>=limit+margin)return limit;
    const d=limit+margin-x;
    return limit-d*d/(4*margin);
  }
  function set(el,key,v){
    const s=typeof v==='number'?String(Math.round(v*100000)/100000):v;
    if(el.style.getPropertyValue(key)!==s)el.style.setProperty(key,s);
  }
  const inert=(el,on)=>{if(el.inert!==on)el.inert=on};
  const point=(el,relative)=>{
    let x=0,y=0;
    while(el&&el!==relative){x+=el.offsetLeft;y+=el.offsetTop;el=el.offsetParent}
    return [x,y];
  };
  // Read untransformed positions once per layout. The title on the screen
  // and the caption on the print share the same baseline as the shot docks.
  const printTitle=$('.feature-title'),caption=$('.project-title');
  const welcome=$('h1'),lastName=welcome.lastElementChild,workHead=$('#work .section-heading');
  const closing=$('.contact-copy'),credits=$('#experience .section-heading');
  const clientHead=$('.client-heading');
  const copy=[...document.querySelectorAll('.client-copy,.about-text .intro,.about-text>.muted,.skills,.credentials>div')];
  const topOf=el=>point(el,null)[1];
  let titleFrom,titleTo,titleRatio,listing,headEdge,headHeight,edgeGap,cues=[],lastTypes;
  function measureType(max){
    cues=[];lastTypes=undefined;
    if(!camera.active)return;
    const centre=(el,parent)=>{
      const r=el.getBoundingClientRect(),p=parent.getBoundingClientRect();
      return [r.left-p.left,r.top-p.top+r.height/2];
    };
    // offsetLeft rounds at *each* nested grid. Take subpixel measurements
    // in a single layout pass, before reapplying the current projection.
    caption.closest('.project').classList.add('measure-print');
    printTitle.classList.add('measure-print');
    titleFrom=centre(printTitle,hero);titleTo=centre(caption,work);
    headHeight=workHead.offsetHeight;
    headEdge=point(workHead,work)[1]+headHeight;
    edgeGap=Math.min(44,(finalY-card.offsetHeight/2-headEdge)*.78);
    titleRatio=parseFloat(getComputedStyle(caption).fontSize)/parseFloat(getComputedStyle(printTitle).fontSize);
    caption.closest('.project').classList.remove('measure-print');
    printTitle.classList.remove('measure-print');
    listing=grid.classList.contains('list');
    // Use the natural positions of the two sticky chapters even on resize
    // half way through their respective shots.
    const rail=window.commercial.field.start;
    const exp=$('#experience');
    const labelTop=topOf(exp)+parseFloat(getComputedStyle(exp).paddingTop);
    const cue=(el,top,span,prop='--cue')=>{
      const end=Math.min(max-18,top-vh+span);
      cues.push({el,prop,start:end-span,end});
    };
    const span=Math.min(375,Math.max(138,vh*.34));
    cue(clientHead,rail+clientHead.offsetTop,span);
    const sticky=getComputedStyle(credits).position==='sticky';
    cue(credits,labelTop+(sticky?point(credits.firstElementChild,credits)[1]:0),span);
    cue(closing,topOf(closing),span*1.08);
    for(const el of copy){
      const y=el.matches('.client-copy')?rail+clientHead.offsetTop+point(el,clientHead)[1]:topOf(el);
      cue(el,y,Math.min(186,vh*.19),'--copy-in');
    }
  }
  function readType(y){
    if(y===lastTypes||!camera.active)return;
    if(y<camera.handoff&&lastTypes!==undefined&&lastTypes<camera.handoff)return;
    lastTypes=y;
    for(const {el,prop,start,end} of cues)set(el,prop,ease(start,end,y));
  }
  function openingType(t,dock,lead,actual,frameTop,move){
    if(!camera.active)return;
    const out=ease(.003,.222,t);
    set(welcome,'--name-out',out);
    set(feature,'--title-in',ease(.421,.546,t));
    set(feature,'--dim',ease(.37,.53,t)*(1-ramp(.75,.921,t)));
    // Scale type optically so small sizes take a little longer to settle.
    const k=zoom(1,titleRatio,move);
    const dx=(titleTo[0]-titleFrom[0])*move;
    const dy=(height-vh+dock+titleTo[1]-titleFrom[1])*move;
    set(printTitle,'--caption-x',dx.toFixed(2)+'px');
    set(printTitle,'--caption-y',dy.toFixed(2)+'px');
    set(printTitle,'--caption-scale',k);
    // A single visible title all the way down, including in Index view.
    set(printTitle,'--projecting',t<.943?1:0);
    set(caption,'--printed',t<.943?0:1);
    // Keep the full heading and view switch above the top edge of the
    // moving print, including very wide displays and landscape phones.
    const available=frameTop-edgeGap-headHeight;
    const reveal=t===1?1:ease(.777,.944,t)*ramp(34,94,available);
    const naturalEnd=duration-actual+headEdge;
    const headEnd=cap(naturalEnd-lead-24*(1-reveal),frameTop-edgeGap,4);
    set(workHead,'--head-y',reveal?(headEnd-naturalEnd).toFixed(2)+'px':'0px');
    set(workHead,'--cue',reveal);
    set(work,'--listing',listing?ease(.875,.955,t):1);
    set(work,'--lead-gap',lead.toFixed(2)+'px');
  }
  // A load animation must never repeat on a preference change or on return
  // from a bookmark. Other type cues are part of the camera path.
  function endOpening(){delete root.dataset.opening}
  lastName.addEventListener('animationend',endOpening,{once:true});
  reduced.addEventListener('change',endOpening);
  addEventListener('pagehide',endOpening,{once:true});
  let vw,vh,cx,cy,base,duration,height,finalX,finalY,finalW;
  let prev=-1, ready=false, resizing=0, requestFrame=()=>{},marks;
  const camera=window.sequence={progress:0,projection:[0,0,1,1],mask:[.09,.26,.67,.89],active:false,layout:0,
    // Settle the pin and chapter positions before the first texture arrives.
    reserve(fn){requestFrame=fn;ready=true;measure()},
    connect(fn){requestFrame=fn;fn();window.dispatchEvent(new Event('camera-ready'))},
    reset(){ready=false;requestFrame=()=>{};measure()},ramp,clamp,mix,set,cap,ease,zoom};
  function measure(){
    resizing=0;
    const active=ready && !reduced.matches;
    const prior=scrollY;
    const remap=marks&&(active!==camera.active||Math.abs(hero.clientWidth-vw)>32);
    camera.active=active;
    height=hero.offsetHeight;vw=hero.clientWidth;vh=Math.min(height,innerHeight);
    const short=vw<741||vw/vh<.81;
    const travel=Math.round(Math.max(vh*(short?1.72:2.04),height+vh*.52));
    set(root,'--height',height+'px');set(root,'--travel',travel+'px');
    root.classList.toggle('camera',active);
    const frame=scene.getBoundingClientRect(),shell=hero.getBoundingClientRect();
    base=frame.width/1120;cx=frame.x-shell.x+frame.width*.5;cy=frame.y-shell.y+frame.height*.5;
    duration=work.offsetTop;
    camera.inset=parseFloat(getComputedStyle(work).scrollMarginTop)||0;
    camera.handoff=duration-camera.inset;
    const [x,y]=point(card,work);
    finalX=x+card.offsetWidth/2;finalY=y+card.offsetHeight/2;finalW=card.offsetWidth;
    camera.mask=short?[.08,.32,.71,.94]:vw/vh>1.7?[.15,.29,.64,.85]:[.09,.26,.67,.89];
    camera.width=vw;camera.height=height;
    prev=-1;
    window.commercial?.measure();window.creditRoll?.measure();
    const max=document.documentElement.scrollHeight-innerHeight;
    measureType(max);
    const stops=[0,...chapters.map(el=>Math.min(max,el.offsetTop-camera.inset)),max];
    // If pinning changes, keep the viewer in the same chapter. Resolve the
    // links first because the last anchor can coincide with the bottom.
    if(remap&&prior>0){
      const exact=marks.findIndex(y=>Math.abs(prior-y)<3);
      const from=Math.max(0,marks.findLastIndex(y=>y<=prior));
      const amount=clamp((prior-marks[from])/Math.max(1,(marks[from+1]??prior)-marks[from]));
      const top=exact>=0?stops[exact]:mix(stops[from],stops[from+1]??max,amount);
      scrollTo({top,behavior:'instant'});
    }
    marks=stops;
    window.measurePortfolio?.();
    camera.layout++;
    project();requestFrame();
  }
  // Follow a stepped mouse wheel with a critically damped optical movement.
  // The page itself, trackpads, touch and direct seeks retain native timing.
  let lastWheel=-1000,settleBy=0,displayY=0,stamp=0,velocity=0;
  function resetMotion(){settleBy=stamp=velocity=0;camera.smoothing=false}
  camera.cancelFollow=resetMotion;
  addEventListener('wheel',e=>{
    if(!camera.active||e.ctrlKey||document.querySelector('dialog[open]'))return;
    const now=performance.now(),amount=Math.abs(e.deltaY);
    if(e.deltaMode===1||(amount>=46&&(now-lastWheel>32||amount>=94)))settleBy=now+270;
    lastWheel=now;
  },{passive:true});
  for(const key of ['pointerdown','touchstart','keydown','resize','popstate'])addEventListener(key,resetMotion,{passive:true});
  function sample(y,now){
    const field=window.commercial?.field;
    const route=y<=camera.handoff?y/camera.handoff:
      y>=field?.start&&y<=field.stop?(y-field.start)/(field.stop-field.start):1;
    camera.smoothing=false;
    if(now<settleBy&&route<.969&&camera.active&&Math.abs(y-displayY)<Math.max(vh*.51,190)){
      const dt=stamp?clamp((now-stamp)/48)*48:14;
      const gap=displayY-y;
      if(velocity*gap>0)velocity=0;
      const k=1/30;
      const e=Math.exp(-k*dt),slope=velocity+gap*k;
      const weight=(1-ramp(.816,.969,route))*(1-ramp(settleBy-66,settleBy,now));
      const follow=(gap+slope*dt)*e*weight;
      if(Math.abs(follow)>.065&&follow*gap>0){
        velocity=(velocity-slope*k*dt)*e*weight;
        y+=follow;camera.smoothing=true;
      }
    }
    if(!camera.smoothing)velocity=0;
    stamp=camera.smoothing?now:0;
    displayY=y;
    return y;
  }
  function project(now=performance.now()){
    const actual=Math.max(0,window.scrollY);
    const sy=sample(actual,now);
    window.commercial?.update(sy,actual);window.creditRoll?.update(actual);
    readType(actual);
    const t=camera.active?clamp(sy/camera.handoff):0;
    if(prev===t)return;
    prev=t;camera.progress=t;
    const depart=ease(.004,.23,t),center=ease(.01,.356,t);
    const enlarge=ramp(.145,.538,t), land=ramp(.645,.933,t);
    const featureAmount=ease(.405,.545,t)*(1-ease(.637,.737,t));
    const original=base*349.725/(1-166/1320);
    const viewCenter=height-vh/2;
    const x=mix(mix(cx,vw/2,center),finalX,land);
    const docking=cap(duration-actual,112,46);
    const y=mix(mix(cy,viewCenter,center),height-vh+docking+finalY,land);
    const mid=Math.min(vw*.65,vh*1.23);
    const opening=mix(original,Math.max(original,mid),center);
    const cover=Math.max(vw,vh*16/9)*1.018;
    const frame=zoom(zoom(opening,cover,enlarge),finalW,land);
    camera.frame=[x,y,frame];
    const scale=frame*(1-166/1320)/349.725;
    camera.projection=[x/vw*2-1,1-y/height*2,scale*2/vw,scale*2/height];
    camera.straight=ease(.078,.492,t);
    camera.wash=ramp(.29,.525,t);
    camera.drop=ease(.452,.556,t);
    camera.shade=ramp(.05,.34,t);
    camera.entry=depart;
    const end=ease(.937,.974,t);
    camera.end=end;
    set(hero,'--at-home',1-enlarge);
    set(hero,'--depart',depart);
    set(hero,'--feature',featureAmount);
    set(nav,'--nav-tone',mix(.14,.93,ramp(.69,.88,t)));
    set(work,'--gather',ease(.746,.946,t));
    set(work,'--bend-weight',ramp(.966,1,t));
    const over=t<.746||t>=1 ? 0 : Math.max(0,frame-finalW);
    set(work,'--push',(over*.53).toFixed(2)+'px');
    openingType(t,docking,cap(Math.max(0,duration-actual-docking),240,38),actual,
      y-height+vh-frame*9/32,land);
    set(work,'--handoff',ease(.934,.968,t));
    work.classList.toggle('arrived',t>.968||!camera.active);
    hero.classList.toggle('leaving',t>.14);
    inert(feature,featureAmount<.25);
  }
  camera.project=project;
  const invalidate=()=>{if(!resizing)resizing=requestAnimationFrame(measure)};
  camera.invalidate=invalidate;
  // Toolbar motion on a phone can send a resize on every scroll tick.
  // CSS uses svh. A real width change or rotation still measures immediately.
  const coarse=matchMedia('(pointer:coarse)');
  let lastWidth=innerWidth,resizeTimer=0;
  window.addEventListener('resize',()=>{
    clearTimeout(resizeTimer);
    if(coarse.matches&&innerWidth===lastWidth){
      resizeTimer=setTimeout(invalidate,160);
    }else{
      lastWidth=innerWidth;invalidate();
    }
  });
  const observer=new ResizeObserver(invalidate);
  for(const el of [hero,grid,...chapters])observer.observe(el);
  new MutationObserver(invalidate).observe(root,{attributes:true,attributeFilter:['data-theme']});
  reduced.addEventListener('change',invalidate);
  document.fonts.ready.then(invalidate);
})();

/* Reel momentum. Express distance in pictures, so reel speed follows the
   size of the picture under a finger and is independent of screen density. */
(() => {
  const seq=window.sequence;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  // Fit the last part of the stroke. Coalesced positions count, but neither
  // a direction change nor a stationary hold should inherit an older flick.
  function speed(points,now,span){
    const end=points.at(-1);
    const idle=Math.max(0,now-end.t);
    if(idle>=106||points.length<2)return 0;
    let sum=0,weight=0,extent=0,dir=0;
    for(let i=points.length-2;i>=0;i--){
      const p=points[i],ms=end.t-p.t,dx=p.x-end.x;
      if(ms>118&&weight)break;
      if(!dir&&Math.abs(dx)>=3)dir=Math.sign(dx);
      if(dir&&dx*dir<extent-3)break;
      extent=Math.max(extent,dx*dir);
      if(ms>0){
        const w=Math.exp(-ms/36);
        sum+=w*ms*dx;weight+=w*ms*ms;
      }
    }
    if(!weight||extent<4)return 0;
    const v=1000*sum/(weight*span);
    const fade=1-seq.ramp(28,106,idle);
    const gain=seq.ramp(.24,.64,Math.abs(v));
    return Math.max(-8.5,Math.min(8.5,v))*fade*gain;
  }

  // Closed-form integral of a decreasing velocity. Match the speed at
  // lift-off and arrive with exactly the intended idle speed, even at 120 Hz.
  function glide(velocity,idle=0,from=0,limit=null){
    if(reduced.matches||Math.abs(velocity)<.14)return null;
    let duration=.72+1.85*(1-Math.exp(-Math.abs(velocity)/3.4));
    let travel=(velocity-idle)*duration/4;
    if(limit){
      // Choose a real logo in the throw direction and brake sooner near
      // the ends. A small adjustment can use the normal short snap.
      const dir=Math.sign(velocity);
      let target=Math.round(from+travel);
      if((target-from)*dir<.17&&Math.abs(velocity)>1.05)
        target=dir>0?Math.floor(from+.17)+1:Math.ceil(from-.17)-1;
      travel=limit(target)-from;
      if(travel*dir<=0||Math.abs(velocity)<.68)return null;
      duration=Math.min(2.5,Math.max(.16,4*travel/velocity));
    }
    return {
      duration,
      distance(t){
        const u=Math.min(1,Math.max(0,t/duration));
        return idle*Math.max(0,t)+travel*(1-(1-u)**4);
      }
    };
  }

  function grabStrip(grip,hooks){
    let hand=null;
    const track=event=>{
      if(event.pointerId!==hand?.id)return;
      const points=hand.points;
      const sample=e=>{
        const t=e.timeStamp,x=e.clientX,prev=points.at(-1);
        if(x===prev.x)return;
        // A stationary pause followed by a fresh flick starts a new stroke.
        if(t-prev.t>120&&points.length>1)points.splice(0,points.length-1);
        points.push({t,x});
        while(points.length>2&&points[1].t<t-122)points.shift();
      };
      if(event.type==='pointermove')event.getCoalescedEvents?.().forEach(sample);
      sample(event);
      const dx=hand.x-event.clientX;
      if(!hand.moved&&Math.abs(dx)<5)return;
      if(!hand.moved&&event.pointerType==='touch'&&Math.abs(dx)<Math.abs(event.clientY-hand.y))return;
      hand.moved=true;
      const position=hand.at+dx/hand.span;
      if(position!==hand.last){hand.last=position;hooks.move(position)}
    };
    function finish(event){
      if(!hand||(event&&event.pointerId!==hand.id))return;
      const lifted=event?.type==='pointerup';
      if(lifted)track(event);
      const {id,moved,points,span}=hand;
      hand=null;
      if(grip.hasPointerCapture(id))grip.releasePointerCapture(id);
      const v=lifted&&moved&&!reduced.matches?speed(points,event.timeStamp,span):0;
      hooks.release(v,moved,lifted);
    }
    grip.addEventListener('pointerdown',e=>{
      if(hand||!e.isPrimary||e.button!==0||grip.hidden)return;
      const x=e.clientX;
      const at=hooks.position();
      hand={id:e.pointerId,x,y:e.clientY,at,last:at,span:Math.max(1,hooks.span()),moved:false,points:[{t:e.timeStamp,x}]};
      grip.setPointerCapture(e.pointerId);
      hooks.hold();
    });
    grip.addEventListener('pointermove',track);
    for(const name of ['pointerup','pointercancel','lostpointercapture'])grip.addEventListener(name,finish);
    const interrupt=()=>{finish();hooks.stop()};
    for(const name of ['blur','pagehide','resize','scroll'])window.addEventListener(name,interrupt,{passive:true});
    document.addEventListener('visibilitychange',interrupt);
    reduced.addEventListener('change',interrupt);
    return interrupt;
  }
  Object.assign(seq,{grabStrip,glide});
})();
