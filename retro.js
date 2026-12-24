/* A reversible alternate grade. The film, camera and page position stay live. */
(() => {
 'use strict';
 const root=document.documentElement,home=document.querySelector('.identity');
 const sequence=['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a'];
 const storageKey='icb-retro-session';
 const keys=[],status=document.createElement('button');
 status.type='button';status.className='retro-status';
 status.innerHTML='<span>198X</span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4 4 16" stroke="currentColor" stroke-width="1.7"/></svg>';
 status.title='Exit retro mode';status.setAttribute('aria-label',status.title);
 const active=()=>root.dataset.theme==='retro';
 function grade(enabled){
   if(enabled){root.dataset.theme='retro';home.after(status)}
   else{delete root.dataset.theme;status.remove()}
   try{if(enabled)sessionStorage.setItem(storageKey,'on');else sessionStorage.removeItem(storageKey)}catch{}
 }
 try{if(sessionStorage.getItem(storageKey)==='on')grade(true)}catch{}
 let busy=false,prior=0;
 async function toggle(){
   if(busy||document.querySelector('.secret-shell[open]'))return;
   const next=!active(),returnHome=document.activeElement===status;
   busy=true;keys.length=0;
   const sweep=document.createElement('div');
   sweep.className='retro-transmission';sweep.setAttribute('role','status');
   const sign=document.createElement('b'),text=document.createElement('span');
   sign.textContent=next?'198X':'ICB/';text.textContent=next?'After hours':'Back to the studio';
   sweep.append(sign,text);
   const change=()=>{
     grade(next);window.sequence?.invalidate();window.drawPortfolio?.();
     if(returnHome)home.focus({preventScroll:true});
   };
   try{
     if(matchMedia('(prefers-reduced-motion:reduce)').matches||!sweep.animate){change();return}
     root.dataset.retroTransition='signal';
     const modal=document.querySelector('dialog[open]');
     if(typeof sweep.showPopover==='function'){
       sweep.setAttribute('popover','manual');document.body.append(sweep);sweep.showPopover();
     }else (modal||document.body).append(sweep);
     const line='inset(49.75% 16% round 8px)',full='inset(0% 0% round 0px)';
     await sweep.animate([{clipPath:line,opacity:0},{clipPath:'inset(47% 0%)',opacity:1,offset:.32},{clipPath:full,opacity:1}],
       {duration:265,easing:'cubic-bezier(.55,0,.32,1)'}).finished;
     change();
     await sign.animate([{transform:'translateY(6px) scale(.96)'},{transform:'none'}],
       {duration:next?295:170,easing:'ease-out'}).finished;
     await sweep.animate([{opacity:1,transform:'scale(1)'},{opacity:0,transform:'scale(1.047)'}],
       {duration:335,easing:'cubic-bezier(.4,0,.22,1)',fill:'forwards'}).finished;
   }catch{if(active()!==next)change()}
   finally{sweep.remove();delete root.dataset.retroTransition;busy=false}
 }
 window.toggleRetro=toggle;
 status.addEventListener('click',toggle);
 document.addEventListener('keydown',event=>{
   const target=event.target;
   if(document.querySelector('.secret-shell[open]')||event.isComposing||event.ctrlKey||event.metaKey||event.altKey||
      target.isContentEditable||target.closest('input,textarea,select,[role="textbox"]')){keys.length=0;return}
   if(busy||event.repeat)return;
   const key=event.key.length===1?event.key.toLowerCase():event.key;
   const now=performance.now();if(now-prior>3200)keys.length=0;prior=now;
   keys.push(key);
   while(keys.length&&!keys.every((v,i)=>v===sequence[i]))keys.shift();
   if(keys.length>2)event.preventDefault();
   if(keys.length===sequence.length)void toggle();
 },true);
})();
