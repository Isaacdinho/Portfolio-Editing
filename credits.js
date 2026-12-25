/* The face of the slate doubles as a scroll-linked confidence monitor. */
(() => {
 const $=s=>document.querySelector(s), seq=window.sequence;
 const {set,ramp,clamp,mix,ease,cap}=seq;
 const board=$('.slate'), rig=$('.rig'), side=$('.slate-wrap'), exp=$('.experience');
 const bio=$('.about'), grade=$('.grade-control');
 const rows=[...document.querySelectorAll('.experience-row')];
 const monitor=document.createElement('span');
 monitor.className='monitor';
 const frames=rows.map((row,i)=>{
   const frame=document.createElement('span'),img=new Image(),caption=document.createElement('span');
   const index=document.createElement('b');
   frame.className='take-frame';
   img.fetchPriority='low';img.loading='lazy';
   img.src=row.querySelector('img')?.src || 'assets/logos/tbpc-stacked-white.png';
   img.alt='';img.decoding='async';
   index.textContent=String(i+1).padStart(2,'0');
   caption.append(index,row.querySelector('.credit-title').textContent);
   frame.append(img,caption);monitor.append(frame);
   return frame;
 });
 $('.board').append(monitor);
 function origin(el){
   let x=el.offsetWidth*.5,y=el.offsetHeight*.5;
   while(el){x+=el.offsetLeft;y+=el.offsetTop;el=el.offsetParent}
   return [x,y];
 }
 let w,h,mobile,sx,sy,rx,ry,stageY,top,stop,points,barH,turnStart,turnEnd,bioTop,end,hover=-1,active=-1,prev;
 let current=0,tween=0,from=0,started=0,boardWidth=0;
 function highlight(index){
   if(!seq.active||index===hover)return;
   hover=index;
   from=current;started=performance.now();
   if(!tween)tween=requestAnimationFrame(blend);
 }
 function blend(){
   prev=null;
   update(scrollY);
   if(started)tween=requestAnimationFrame(blend);
   else tween=0;
 }
 function cancel(){
   hover=-1;started=0;
   if(tween)cancelAnimationFrame(tween);
   tween=0;
 }
 const px=x=>x.toFixed(2)+'px',deg=x=>x.toFixed(3)+'deg';
 function measure(){
   cancel();w=seq.width;h=innerHeight;mobile=matchMedia('(max-width:800px)').matches;boardWidth=board.offsetWidth;
   [sx,sy]=origin(side);[rx,ry]=origin(rig);
   top=origin(exp)[1]-exp.offsetHeight*.5;
   barH=$('#experience .section-heading').offsetHeight;
   stop=origin($('.contact'))[1]-$('.contact').offsetHeight*.5;
   bioTop=origin(bio)[1]-bio.offsetHeight*.5;
   // Keep the slider in view while the print is held. Its rest position
   // and the moment it turns depend on the actual height of the biography.
   stageY=mobile?66+barH*.5-8:Math.max(h*.39,Math.min(h*.54,ry-bioTop-30,h*.93-origin(grade)[1]+ry));
   turnStart=Math.max(bioTop+114,top-h*.83);
   turnEnd=Math.max(turnStart+Math.min(210,h*.42),top-h*.17);
   end=document.documentElement.scrollHeight-h;
   points=rows.map(r=>origin(r)[1]);
   prev=null;update(scrollY);
 }
 function preview(id,phase,light=0){
   if(id!==active){
     if(active>=0)rows[active].classList.remove('active-credit');
     if(id>=0)rows[id].classList.add('active-credit');
     active=id;
   }
   for(let i=0;i<rows.length;i++){
     const weight=light*(1-ramp(0,1,Math.abs(i-phase)));
     set(rows[i],'--reading',weight);
   }
   if(id<0)return;
   frames.forEach((el,i)=>{
     const distance=i-phase;
     if(Math.abs(distance)>1.015){el.hidden=true;el.style.display='none';return}
     el.hidden=false;el.style.display='flex';
     el.style.transform='translateY('+ (distance*100).toFixed(2)+'%)';
   });
 }
 function update(scroll){
   if(!seq.active){cancel();if(grade.inert)grade.inert=false;window.gradePrint(0);return}
   if(prev===scroll)return;
   if(prev!==null&&scroll<bioTop-h&&prev<bioTop-h&&!started)return;
   prev=scroll;
   const slot=stageY+scroll;
   const rotation=mobile?1:ease(turnStart,turnEnd,scroll);
   window.gradePrint(ramp(bioTop-16,mobile?ry-64:turnStart+(turnEnd-turnStart)*.134,scroll));
   const phase=mobile?ramp(top-h,top-66,scroll):rotation;
   const show=mobile?scroll>top-h-60:rotation>=.5;
   set(side,'--slate-view',show?'visible':'hidden');
   set(rig,'--print-view',mobile||rotation<.5?'visible':'hidden');
   set(rig,"--turn-visibility",mobile?1:1-ramp(.12,.475,rotation));
   set(rig,'--turn',deg(-180*Math.min(.5,rotation)*(mobile?0:1)));
   set(bio,'--hold',px(mobile?0:Math.max(0,slot-ry)*ramp(ry-stageY-25,ry-stageY+115,scroll)));
   const control=mobile?1:1-ramp(0,.25,rotation);
   set(bio,'--control',control);
   if(grade.inert!==(control<.1))grade.inert=control<.1;
   if(!show){if(started)cancel();preview(-1,0);return}
   // Normal desktop flow locks the slate beside the credits until the
   // physical contact location catches up. A compact phone version stays
   // next to the Credits label, then glides to the centre above the email.
   const settle=mobile?ramp(stop-66-barH-160,stop-70,scroll):ramp(stop-h*.95,stop-h*.17,scroll);
   const freeY=mobile?Math.max(top+38+barH/2-8,slot):slot;
   const target=mobile?mix(freeY,sy,settle):cap(freeY,sy,Math.min(95,h*.1));
   const horizontal=mobile?mix(w*.748,sx,settle):mix(rx,sx,ease(.5,1,rotation));
   const size=mobile?mix(Math.min(w*.32,barH*.78)/boardWidth,1,settle):mix(Math.min(1.055,h*.67/boardWidth),1,settle);
   const lift=target-sy;
   set(side,'--slate-x',px(horizontal-sx));set(side,'--slate-y',px(lift));
   set(side,'--slate-size',size);
   const scan=scroll+(mobile?Math.max(stageY+barH*.68,h*.414):Math.min(stageY,points[0]-top+54));
   let pos=0;
   for(let i=1;i<points.length;i++){
     const d=points[i]-points[i-1],mid=(points[i]+points[i-1])*.5;
     pos+=ease(mid-d*.36,mid+d*.36,scan);
   }
   if(hover>=0)pos=hover;
   if(started){
     const at=clamp((performance.now()-started)/(215+Math.min(3,Math.abs(pos-from))*45));
     pos=mix(from,pos,ease(0,1,at));
     if(at>=1)started=0;
   }
   current=pos;
   const light=ramp(points[0]-h*.28,points[0]-h*.065,scan)*(1-ramp(points.at(-1)+56,points.at(-1)+h*.39,scan))*(1-ramp(end-h*.24,end-20,scroll));
   const tilt=pos/(points.length-1);
   preview(light>.01?Math.round(pos):-1,pos,light);
   set(side,'--monitor',light);
   // Both faces turn at the same angular speed when they meet edge-on.
   const open=mobile?phase:clamp(2*rotation-1);
   set(board,'--raise',(6*open).toFixed(3)+'%');
   set(board,'--yaw',deg(mix(90,mix(17-tilt*19,21,settle),open)));
   set(board,'--pitch',deg(mix(-5,mix(4,8,settle),open)));
   set(board,'--roll',deg(mix(-3,mix(3-tilt*5,8,settle),open)));
   set(board,'--clap',deg(-mix(2,10,open)-3*settle+7*Math.pow(Math.sin(Math.PI*pos),4)));
 }
 rows.forEach((row,i)=>{
   const select=()=>highlight(i);
   const clear=()=>highlight(-1);
   row.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&hover!==i&&!document.documentElement.classList.contains('travelling'))select()});
   row.addEventListener('pointerleave',clear);
   row.addEventListener('focusin',select);row.addEventListener('focusout',clear);
 });
 addEventListener('scroll',()=>{if(hover>=0||started){cancel();prev=null;}},{passive:true});
 window.creditRoll={measure,update};
})();
