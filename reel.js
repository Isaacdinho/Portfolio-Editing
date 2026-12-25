/* The camera tracks an optical print from the commercial reel to the portrait.
   The same WebGL context is moved only when the first scene has left the frame. */
(() => {
 const $=s=>document.querySelector(s);
 const stage=$('.client-stage'), story=$('.current'), title=$('.client-heading');
 const bio=$('.about'), rig=$('.rig'), input=$('#grade'), portrait=$('#portrait');
 const seq=window.sequence;
 const {clamp,mix,ramp,set,ease,zoom,cap}=seq;
 const field={stage,active:false};
 let vw,vh,h,start,stop,ox,oy,cardW,cardH,railY,prev,beside,textLeft;
 // Give the second film the same sideways gesture as the opening strip.
 // A visitor may hold any brand in the gate, then continue straight into
 // the portrait without the strip snapping back to its old position.
 const grip=document.createElement('button'),marks=window.portfolio.reelMarks;
 const names=marks.map(id=>window.portfolio.clients.find(c=>c.logo.split('?')[0].endsWith('/'+id+'.svg'))?.name||id);
 grip.className='reel-grip';grip.type='button';grip.hidden=true;
 grip.setAttribute('aria-haspopup','dialog');grip.setAttribute('aria-keyshortcuts','ArrowLeft ArrowRight Home End');
 grip.title='Drag sideways to preview the reel or click for all brands';
 stage.append(grip);
 let manual=null,snapFrame=0,suppress=false,baseOffset=0,cardSpan=0,markLabel='';
 const limit=v=>Math.max(-marks.length,Math.min(-1,v));
 function adjusted(base){
   if(!manual)return base;
   const a=manual.start;
   if(base>a)return mix(manual.at,0,clamp((base-a)/-a));
   return mix(manual.at,-marks.length,clamp((a-base)/Math.max(.01,marks.length+a)));
 }
 function announce(){
   const name=names[marks.length+Math.round(limit(field.offset))];
   if(markLabel===name)return;
   markLabel=name;
   grip.setAttribute('aria-label',name+'. Use the arrow keys to browse the reel or press Enter for all brands.');
 }
 function put(value){
   manual={at:limit(value),start:baseOffset};field.offset=manual.at;announce();seq.paint?.();
 }
 function stopGlide(){
   if(snapFrame)cancelAnimationFrame(snapFrame);
   snapFrame=0;
 }
 function settle(to,speed=0){
   stopGlide();
   const from=field.offset,target=limit(to);
   const path=seq.glide(speed,0,from,limit);
   if(!path&&Math.abs(from-target)<.0001)return;
   const duration=path?.duration??.315;
   const start=performance.now();
   function frame(now){
     snapFrame=0;
     if(grip.hidden||!field.active||document.hidden||document.querySelector('dialog[open]'))return;
     const t=clamp((now-start)/(duration*1000));
     put(path?from+path.distance(t*duration):mix(from,target,1-(1-t)**3));
     if(t<1)snapFrame=requestAnimationFrame(frame);
   }
   snapFrame=requestAnimationFrame(frame);
 }
 const interrupt=seq.grabStrip(grip,{
   span:()=>cardSpan,
   position:()=>field.offset,
   hold(){suppress=!!snapFrame;stopGlide()},
   move(position){suppress=true;put(position)},
   release(speed,moved,lifted){
     if(!moved)return;
     suppress=true;
     if(lifted&&!grip.hidden)settle(Math.round(field.offset),speed);
   },
   stop:stopGlide
 });
 grip.addEventListener('click',e=>{
   if(!suppress||e.detail===0)document.querySelector('.brand-open').click();
   suppress=false;
 });
 grip.addEventListener('keydown',e=>{
   if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
   e.preventDefault();
   settle(e.key==='Home'?-marks.length:e.key==='End'?-1:Math.round(field.offset)+(e.key==='ArrowLeft'?-1:1));
 });
 function natural(el){
   let x=0,y=0;
   while(el){x+=el.offsetLeft;y+=el.offsetTop;el=el.offsetParent}
   return [x,y];
 }
 function measure(){
   const root=document.documentElement;
   vw=seq.width;vh=innerHeight;
   const compact=vw<681;
   h=Math.max(vh,compact?630:585);
   const life=Math.round(Math.max(h*1.62,vh*1.78));
   set(root,'--rail-height',h+'px'); set(root,'--rail-life',life+'px');
   start=natural(story)[1];stop=natural(bio)[1];
   field.start=start;field.stop=stop-seq.inset;
   const [ax,ay]=natural(rig);
   beside=matchMedia('(min-width:801px)').matches;
   textLeft=natural($('.about-text h2'))[0];
   cardW=rig.offsetWidth;cardH=rig.offsetHeight;
   ox=ax+cardW/2;oy=ay+cardH/2;
   const titleEnd=title.offsetTop+title.offsetHeight;
   railY=(titleEnd+h)*.5;
   field.height=h;prev=-1;
   cardSpan=Math.max(Math.min(vw*.31,h*.58),Math.min(234,vw*.61));
   set(grip,'--axis',railY+'px');set(grip,'--span',Math.min(h-titleEnd,cardSpan*.91)+'px');
   update(window.scrollY);
 }
 function update(scrollY,actual=scrollY){
   const on=seq.active;
   const begin=Math.max(seq.handoff,start-vh-120);
   field.active=on&&scrollY>=begin&&scrollY<stop+20;
   // Park on the same two boundary poses in either direction, keeping
   // portrait transforms out of the opening reel's scroll updates.
   if(scrollY<begin)scrollY=actual=begin;
   if(scrollY>=stop+20)scrollY=actual=stop+20;
   if(prev===scrollY)return;
   prev=scrollY;
   const t=on?clamp((scrollY-start)/(stop-start-seq.inset)):1;
   const enter=clamp((scrollY-start+vh)/vh);
   const align=ease(.259,.685,t);
   const appear=ramp(.597,.769,t);
   const release=ramp(.733,.954,t);
   const stack=ease(.856,.98,t);
   const width=zoom(Math.max(Math.min(vw*.31,h*.58),Math.min(234,vw*.61)),Math.min(vw*(vw<681?1.53:.82),h*1.12),align);
   const px=mix(vw/2,ox,release);
   const py=mix(mix(railY,h-vh*.5,align),h-vh+oy-stop+cap(stop-actual,108,44),release);
   const finalW=zoom(width,cardW,release);
   const scale=finalW*(1-166/1320)/349.725;
   const center=ramp(.07,.88,enter);
   const scrollOffset=mix(-7.08,-3.7,ramp(-vh*.70,(stop-start)*.443,scrollY-start));
   baseOffset=mix(scrollOffset,0,ramp(.222,.664,t));
   if(!on||t>=.664||scrollY<start-vh){manual=null;stopGlide()}
   field.offset=adjusted(baseOffset);
   if(grip.hidden!==(!on||t>.26))grip.hidden=!on||t>.26;
   if(!grip.hidden)announce();
   field.curve=(1-ramp(.34,.764,t))*(1.16-.18*center);
   field.spin=mix(-.208,.078,center)*(1-align)-.106*Math.sin(align*Math.PI);
   field.art=appear;
   field.open=release;
   field.hide=ease(.735,.786,t);
   field.projection=[px/vw*2-1,1-py/h*2,scale*2/vw,scale*2/h];
   field.desat=1-Number(input.value)/100;
   set(stage,'--light',1-ramp(.52,.887,t));
   set(stage,'--client-copy',1-ramp(.249,.502,t));
   title.classList.toggle('passed',on&&t>.465);
   const naturalTop=oy-actual;
   set(bio,'--left',(px-ox).toFixed(2)+'px');
   set(bio,'--lift',t<1?(py-(h-vh)-naturalTop).toFixed(2)+'px':'0px');
   set(bio,'--size',finalW/cardW);
   set(bio,'--still',ease(.705,.757,t));
   set(bio,'--stack',stack);
   set(bio,'--cut',((1-release)*27.5).toFixed(3)+'%');
   // On phones the heading sits above the print. Wait for the top edge to
   // clear the lettering. On desktop the heading unfolds beside the print.
   const besidePrint=beside?Math.max(0,px+finalW*.56+vw*.028-textLeft):0;
   set(bio,'--aside',besidePrint.toFixed(2)+'px');
   set(bio,'--cue',beside?ease(.853,.965,t):ease(.875,.978,t));
   set(bio,'--bio',ease(.865,.979,t));
   bio.classList.toggle('arrived',t>=.946||!on);
 }
 window.commercial={field,measure,update,interrupt};
})();
