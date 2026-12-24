import {shell,el,button,avatar,action,icon,reduced} from './secret-ui.js?v=40';
import {questions,reactions} from './quiz-data.js?v=40';
export function open(onClose){
 const ui=shell('How well do you know Isaac?',onClose,'quiz-shell');
 const wrap=el('section','quiz-wrap'),intro=el('div','quiz-intro'),picture=el('div','quiz-picture');
 const image=el('img');image.src=avatar;image.alt='Pixel-art Isaac';
 picture.append(image,icon('spark'));
 intro.append(picture,el('h1','','How well do you know Isaac?'));
 const quiz=el('div','quiz-main');
 const bar=el('div','quiz-meta'),number=el('span'),points=el('span'),track=el('div','quiz-track'),content=el('div','quiz-content');
 bar.append(number,points);
 track.setAttribute('aria-hidden','true');
 const n=questions.length,notes=questions.map(()=>el('i'));
 track.append(...notes);
 quiz.append(bar,track,content);wrap.append(intro,quiz);ui.body.append(wrap);
 let index=0,score=0,buttons=[],timer=0,started=false,waiting=false,round=0;
 const bestKey='icb-quiz-best';
 function setProgress(){
   number.textContent=index<n?'Question '+(index+1)+' of '+n:'Final cut';
   points.textContent=score+' correct';
   if(index<n)notes[index].className='asking';
 }
 function next(){
   if(!waiting)return;
   waiting=false;index++;
   if(index===n)result();else render();
 }
 function render(){
   setProgress();
   const [prompt,correct,others]=questions[index];
   const heading=el('h2','',prompt),choices=el('div','quiz-answers'),bottom=el('div','quiz-response');
   const feedback=el('span','secret-live');
   heading.tabIndex=-1;feedback.setAttribute('role','status');
   const forward=action(index===n-1?'See score':'Next question',next);
   forward.hidden=true;
   bottom.append(feedback,forward);
   const options=[correct,...others];
   for(let i=options.length-1;i>0;i--){
     const j=Math.floor(Math.random()*(i+1));
     [options[i],options[j]]=[options[j],options[i]];
   }
   buttons=options.map((option,i)=>{
     const b=button('',()=>{
       if(waiting)return;
       waiting=true;
       const won=option===correct;
       if(won)score++;
       buttons.forEach((item,j)=>{
         item.disabled=true;
         if(options[j]===correct){item.classList.add('correct');item.firstChild.replaceChildren(icon('tick'))}
         else if(i===j){item.classList.add('wrong');item.firstChild.replaceChildren(icon('close'))}
       });
       setProgress();notes[index].className=won?'hit':'miss';
       feedback.textContent=won?'That’s right.':'The answer is '+correct+'.';
       forward.hidden=false;forward.focus({preventScroll:true});
       if(bottom.getBoundingClientRect().bottom>innerHeight-14)
         bottom.scrollIntoView({block:'nearest',behavior:reduced()?'instant':'smooth'});
     },'quiz-answer');
     b.append(el('span','option-key',String.fromCharCode(65+i)),el('span','',option));
     b.setAttribute('aria-label',option);b.setAttribute('aria-keyshortcuts',String.fromCharCode(65+i));
     return b;
   });
   choices.append(...buttons);
   content.replaceChildren(heading,choices,bottom);
   if(!reduced())content.animate([{opacity:0,transform:'translateY(9px)'},{opacity:1,transform:'none'}],{duration:300,easing:'ease-out'});
   if(index>0){
     heading.focus({preventScroll:true});
     if(ui.d.scrollTop>0)ui.d.scrollTo({top:0,behavior:'instant'});
   }
 }
 async function bonus(){
   if(started||ui.signal.aborted||score!==n)return;
   started=true;clearTimeout(timer);
   const request=round;
   try{
     const {startBoss}=await import('./boss.js?v=40');
     if(ui.signal.aborted||round!==request)return;
     if(!reduced())await wrap.animate([{opacity:1},{opacity:0,transform:'perspective(1000px) translateZ(55px)'}],{duration:270,fill:'both'}).finished;
     if(ui.signal.aborted||round!==request)return;
     wrap.remove();ui.d.classList.add('boss-mode');ui.d.scrollTop=0;startBoss(ui);
   }catch{
     if(!ui.signal.aborted){
       started=false;wrap.getAnimations().forEach(a=>a.cancel());ui.body.append(wrap);
       content.append(el('p','secret-muted','The bonus round couldn’t load. Try again.'));
     }
   }
 }
 function result(){
   buttons=[];setProgress();
   let best=score;
   try{best=Math.max(score,Math.min(n,Number(localStorage.getItem(bestKey))||0));localStorage.setItem(bestKey,best)}catch{}
   const replay=action('Try again',()=>{
     clearTimeout(timer);round++;index=score=0;started=waiting=false;
     wrap.getAnimations().forEach(a=>a.cancel());notes.forEach(i=>i.className='');render();buttons[0].focus({preventScroll:true});
   },'again',score===n?'':'primary');
   const scoreBox=el('div','quiz-score display',score+' / '+n);
   const actions=el('div','secret-actions');
   if(score===n)actions.append(action('Play bonus round',bonus,'spark'));
   actions.append(replay);
   content.replaceChildren(scoreBox,el('h2','',reactions[score]),el('p','secret-muted','Best score on this device · '+best+' of '+n),actions);
   ui.d.scrollTop=0;actions.firstChild.focus({preventScroll:true});
   if(score===n&&!reduced())timer=setTimeout(bonus,2100);
 }
 ui.cleanup.push(()=>clearTimeout(timer));
 ui.d.addEventListener('keydown',e=>{
   if(!buttons.length||e.repeat||e.metaKey||e.altKey||e.ctrlKey)return;
   const i='abcd'.indexOf(e.key.toLowerCase());
   if(i>=0&&!waiting){e.preventDefault();buttons[i].click()}
 },{signal:ui.signal});
 render();
}
