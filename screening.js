/* Match the clicked frame to the player. Leave native dialog focus, Escape
   and the media element itself under the browser's control. */
(() => {
  'use strict';
  const dialog=document.getElementById('project-dialog');
  const media=()=>dialog.querySelector('.detail-media');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let source=null,thumbnail='',opening,exiting=false;
  const enabled=()=>!reduced.matches;
  const center=r=>[r.x+r.width/2,r.y+r.height/2];
  function locate(trigger){
    if(!trigger)return null;
    const card=trigger.querySelector('.project-media');
    if(card)return card;
    if(trigger.closest('.feature'))return document.querySelector('.feature');
    if(trigger.matches('.experience-row'))return document.querySelector('.monitor');
    return null;
  }
  function pose(){
    const from=source?.getBoundingClientRect();
    if(!from?.width||from.bottom<=0||from.top>=innerHeight||getComputedStyle(source).visibility==='hidden')return;
    const to=media().getBoundingClientRect(),room=dialog.getBoundingClientRect();
    const [ax,ay]=center(from),[bx,by]=center(to);
    const zoom=Math.max(from.width/to.width,from.height/to.height);
    const tilt=(ax/innerWidth-.5)*-26;
    const translate='translate3d('+(ax-bx)+'px,'+(ay-by)+'px,0)';
    const crop='inset('+(to.top-room.top)+'px '+(room.right-to.right)+'px '+(room.bottom-to.bottom)+'px '+(to.left-room.left)+'px round 6px)';
    const cropped={transform:translate+' perspective(1400px) rotateY('+tilt+'deg) scale('+zoom+')',clipPath:crop};
    const open={transform:'translate3d(0,0,0) perspective(1400px) rotateY(0deg) scale(1)',clipPath:'inset(0px 0px 0px 0px round 12px)'};
    dialog.style.transformOrigin=(bx-room.left)+'px '+(by-room.top)+'px';
    return {cropped,open};
  }
  function still(){
    const img=new Image();
    img.className='exposure';img.alt='';img.src=thumbnail;
    media().append(img);
    return img;
  }
  function show(trigger,poster){
    source=null;exiting=false;
    opening?.cancel();
    dialog.removeAttribute('data-match');
    if(!enabled())return;
    const next=trigger?.classList.contains('next-project');
    if(next){
      document.getElementById('project-detail').animate([
        {transform:'perspective(1300px) translateY(38px) rotateX(-12deg)',opacity:.1},
        {transform:'none',opacity:1}
      ],{duration:485,easing:'cubic-bezier(.22,.74,.24,1)'});
      return;
    }
    source=locate(trigger);
    if(!source)return;
    thumbnail=poster;
    dialog.dataset.match='in';
    dialog.classList.toggle('from-feature',source.classList.contains('feature'));
    const view=pose();
    if(!view){source=null;delete dialog.dataset.match;return}
    const print=still();
    opening=dialog.animate([view.cropped,view.open],{duration:604,easing:'cubic-bezier(.26,.64,.19,1)'});
    const fade=print.animate([{opacity:1},{opacity:0}],{duration:265,delay:373,fill:'forwards'});
    fade.onfinish=()=>print.remove();
  }
  // A closing press can arrive while a panel is still opening. Reverse
  // the live move from its current pose, without seeking to its end frame.
  const returning=new WeakSet();
  function settle(panel,a){
    returning.add(panel);
    const release=()=>{
      if(panel.open)panel.close();
      returning.delete(panel);a.cancel();delete panel.dataset.leaving;
    };
    a.finished.then(release,release);
  }
  function close(panel=dialog){
    if(!panel.open||returning.has(panel)||exiting&&panel===dialog)return;
    if(!enabled()||!panel.animate){panel.close();return}
    panel.dataset.leaving='';
    if(panel===dialog){
      media()?.querySelector('video')?.pause();
      if(source&&opening?.playState==='running'){
        exiting=true;
        media().replaceChildren();still();
        dialog.dataset.match='out';
        opening.playbackRate=-1.28;
        opening.play();settle(dialog,opening);return;
      }
      if(source&&dialog.scrollTop<80){
        const view=pose();
        if(view){
          exiting=true;media().replaceChildren();still();
          dialog.dataset.match='out';
          const folded=dialog.animate([view.open,view.cropped],{duration:398,easing:'cubic-bezier(.45,.03,.23,1)',fill:'both'});
          settle(dialog,folded);return;
        }
      }
    }
    const intro=panel.getAnimations().find(a=>a.animationName==='screen-in'&&a.playState==='running');
    if(intro){intro.playbackRate=-1.5;intro.play();settle(panel,intro);return}
    const leave=panel.animate([
      {transform:'perspective(1400px) translate3d(0,0,0) rotateX(0deg)',opacity:1},
      {transform:'perspective(1400px) translate3d(0,12px,-80px) rotateX(4deg)',opacity:0}
    ],{duration:214,easing:'cubic-bezier(.32,.02,.47,1)',fill:'forwards'});
    settle(panel,leave);
  }
  dialog.addEventListener('close',()=>{
    opening?.cancel();opening=null;
    dialog.style.removeProperty('transform-origin');
    dialog.classList.remove('from-feature');
    delete dialog.dataset.match;source=null;exiting=false;
  });
  window.screening={show,close};
})();
