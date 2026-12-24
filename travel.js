/* Keep the scroll bar, keyboard, touch gestures and browser history native.
   The nearby links take the camera path. For a jump across several chapters
   advance by one physical frame, rather than speeding through the entire page. */
(() => {
 const root=document.documentElement,seq=window.sequence;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const belt=document.createElement('div');
 belt.className='splice';belt.setAttribute('aria-hidden','true');
 belt.innerHTML='<span>ICB &nbsp; 35MM</span><i></i><span>▶ &nbsp; 04 A</span>';
 document.body.append(belt);
 let flight=0,transition=null,run=0;
 function clearArrival(){
   delete root.dataset.travel;
   document.querySelector('.arriving')?.classList.remove('arriving');
 }
 const stop=()=>{
   ++run;
   if(flight)cancelAnimationFrame(flight);
   flight=0;
   transition?.skipTransition();
   transition=null;
   clearArrival();
   root.classList.remove('travelling');
 };
 const yFor=target=>target.id==='top'?0:Math.min(document.documentElement.scrollHeight-innerHeight,Math.round(target.getBoundingClientRect().top+scrollY)-seq.inset);
 const seek=top=>{
   window.scrollTo({top,behavior:'instant'});
   if(seq.paint)seq.paint();else seq.project();
   window.drawPortfolio?.();
 };
 function focusSection(target){
   if(!target.hasAttribute('tabindex'))target.tabIndex=-1;
   target.focus({preventScroll:true});
 }
 function go(target) {
   stop();
   seq.cancelFollow();
   const ticket=run;
   const from=scrollY,to=yFor(target),distance=Math.abs(to-from),direction=to>from?'forward':'back';
   if(location.hash!=='#'+target.id)history.pushState(null,'','#'+target.id);
   if(reduced.matches||distance<4){
     seek(to);focusSection(target);return;
   }
   const betweenWorkAndHome=Math.max(to,from)<=document.querySelector('#work').offsetTop+150;
   if(distance>innerHeight*2.48 && !betweenWorkAndHome && document.startViewTransition) {
     root.dataset.travel=direction;
     const swap=document.startViewTransition(async()=>{
       if(ticket!==run)return;
       seek(yFor(target));
       target.classList.add('arriving');
       focusSection(target);
     });
     transition=swap;
     swap.ready.catch(()=>{});
     swap.finished.finally(()=>{if(ticket===run){transition=null;clearArrival()}});
     return;
   }
   const duration=betweenWorkAndHome?Math.max(520,Math.min(1820,1850*distance/document.querySelector('#work').offsetTop)):Math.max(490,Math.min(1530,508+460*distance/innerHeight));
   // The first click can precede the texture decode or a font swap.
   // Rebase at the current pose if the length of a scene changes in flight.
   let start,layout=seq.layout,begin=from,end=to,last=0;
   const step=now=>{
     if(ticket!==run)return;
     start??=now;
     const t=Math.min(1,(now-start)/duration);
     const ease=seq.ease(0,1,t);
     if(layout!==seq.layout){
       layout=seq.layout;
       end=yFor(target);
       begin=(scrollY-last*end)/Math.max(.000001,1-last);
     }
     seek(t===1?end:seq.mix(begin,end,ease));
     last=ease;
     if(t<1)flight=requestAnimationFrame(step);
     else {
       root.classList.remove('travelling');flight=0;focusSection(target);
     }
   };
   root.classList.add('travelling');
   flight=requestAnimationFrame(step);
 }
 window.moveToSection=go;
 document.addEventListener('click',event=>{
   const a=event.target.closest('a[href^="#"]');
   if(!a||event.defaultPrevented||event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||root.dataset.retroTransition)return;
   const target=document.getElementById(a.hash.slice(1));
   if(!target)return;
   event.preventDefault();
   go(target);
 });
 for(const name of ['wheel','touchstart','popstate','pointerdown'])addEventListener(name,()=>{if(transition||flight)stop()},{passive:true});
 // On Back and Forward let the browser restore its own scroll position.
 // If it restored a chapter bookmark, keep Tab in the matching chapter.
 addEventListener('popstate',()=>{
   const target=document.getElementById(location.hash.slice(1)||'top');
   if(!target?.matches('main section')||!document.activeElement.matches('main section'))return;
   const ticket=run;
   requestAnimationFrame(()=>{
     if(ticket===run&&Math.abs(scrollY-yFor(target))<3)focusSection(target);
   });
 });
 addEventListener('keydown',e=>{if(['ArrowDown','ArrowUp','PageDown','PageUp','Home','End',' ','Escape','Tab'].includes(e.key))stop()});
 // Native focus scrolling can land underneath the previous exposure. Keep
 // the tab order of the actual controls, even when walking back up the page.
 let tabbing=false;
 addEventListener('keydown',e=>{
   if(e.key==='Tab'){tabbing=true;root.classList.add('keyboard-nav')}
 },true);
 addEventListener('pointerdown',()=>{tabbing=false;root.classList.remove('keyboard-nav')},true);
 document.addEventListener('focusin',({target})=>{
   if(!tabbing||!seq.active||!target.matches('button,a,input,[role="button"]'))return;
   const section=target.closest('main section');
   if(!section)return;
   const inWork=section.id==='work',inBio=section.id==='about';
   const hidden=(inWork||inBio)&&!section.classList.contains('arrived');
   const portrait=inBio&&target.matches('#portrait,#grade')&&scrollY>section.offsetTop+100;
   const brands=section.classList.contains('current')&&scrollY>section.offsetTop+50;
   const opening=section.id==='top'&&!target.closest('.feature')&&seq.progress>.02;
   if(hidden||portrait||brands||opening){
     seek(yFor(section));seq.paint?.();window.drawPortfolio?.();
   }
   const r=target.getBoundingClientRect();
   if(r.top<66||r.bottom>innerHeight-6){
     target.scrollIntoView({behavior:'instant',block:'center'});
     seq.project();seq.paint?.();
   }
 });
 reduced.addEventListener('change',stop);
 window.addEventListener('pageshow',seq.invalidate);
 // A deep link can arrive before the local film textures have decoded.
 // Resolve it again once the two rails have acquired their final lengths.
 const initial=location.hash, back=performance.getEntriesByType('navigation')[0]?.type==='back_forward';
 if(initial&&!back){
   const target=document.getElementById(initial.slice(1));
   const firstVisit=new AbortController();
   if(target?.matches('main section')){
     const abort=()=>firstVisit.abort();
     for(const name of ['wheel','touchstart','keydown','pointerdown','popstate']){
       addEventListener(name,abort,{passive:true,signal:firstVisit.signal});
     }
     const align=()=>requestAnimationFrame(()=>{
       if(firstVisit.signal.aborted||location.hash!==initial||flight||transition)return;
       seek(yFor(target));
       if(seq.active&&document.readyState==='complete')abort();
     });
     for(const name of ['load','camera-ready'])addEventListener(name,align,{once:true,signal:firstVisit.signal});
   }
 }
})();
