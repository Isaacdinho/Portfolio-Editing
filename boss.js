import {el,button,avatar} from './secret-ui.js?v=40';

// A perfect quiz opens this bonus round. Simulation coordinates stay at
// 720 × 480 regardless of monitor size or the visitor’s input method.
export function startBoss(ui){
 const wrap=el('section','boss-wrap'),copy=el('div','boss-copy'),stage=el('div','boss-stage');
 const hud=el('div','boss-hud'),health=el('progress'),lives=el('span','boss-lives','♥ ♥ ♥ ♥ ♥');
 health.setAttribute('aria-label','Isaac health');health.max=180;health.value=180;
 lives.setAttribute('aria-label','5 lives remaining');
 hud.append(el('span','','Isaac'),health,lives);
 const canvas=el('canvas','boss-canvas');canvas.width=720;canvas.height=480;canvas.tabIndex=0;
 canvas.setAttribute('aria-label','Isaac boss battle. Move with the arrow keys or WASD and hold Space to fire. On touchscreens, drag to move and shoot.');
 const status=el('p','secret-live','You know too much.');
 status.setAttribute('role','status');
 const controls=el('div','secret-actions');
 const start=button('Start fight',reset,'primary'),pause=button('Pause',togglePause,'boss-pause');
 pause.hidden=true;controls.append(start,pause);
 copy.append(el('p','secret-kicker','Perfect score  /  Bonus round'),el('h1','','8-bit Isaac'),status,
   el('p','boss-key secret-muted','Move with WASD or the arrows. Hold Space to shoot and dodge the pink pixels.'),
   el('p','boss-finger secret-muted','Drag anywhere on the screen to fly and fire. Dodge the pink pixels.'),controls);
 stage.append(hud,canvas);wrap.append(copy,stage);ui.body.append(wrap);
 const ctx=canvas.getContext('2d'),img=new Image(),keys=new Set();
 let x=360,y=405,bx=360,hp=180,life=5,bullets=[],shots=[],t=0,last=0,frame=0,playing=false,paused=false,
     shotTime=0,attackTime=0,invulnerable=0,flash=0,closed=false,pointer=null;
 function reset(){
   x=bx=360;y=405;hp=180;life=5;bullets=[];shots=[];t=last=shotTime=attackTime=invulnerable=flash=0;
   playing=true;paused=false;keys.clear();pointer=null;pause.textContent='Pause';pause.hidden=false;start.textContent='Restart';
   status.textContent='Isaac is protecting the final cut.';health.value=hp;showLives();canvas.focus({preventScroll:true});schedule();
 }
 function showLives(){
   const remaining=Math.max(0,life);
   lives.textContent=('♥ '.repeat(remaining))+'♡ '.repeat(5-remaining);
   lives.setAttribute('aria-label',remaining+' lives remaining');
 }
 function togglePause(){
   if(!playing)return;
   paused=!paused;pause.textContent=paused?'Resume':'Pause';keys.clear();pointer=null;
   if(!paused){last=0;canvas.focus({preventScroll:true})}
   schedule();
 }
 function end(won){
   playing=false;keys.clear();pointer=null;pause.hidden=true;
   status.textContent=won?'ISAAC DEFEATED. You made the final cut.':'RENDER FAILED. Isaac wins this round.';
   start.textContent=won?'Rematch':'Try again';start.focus({preventScroll:true});
 }
 function down(e){
   if(!playing||e.metaKey||e.ctrlKey||e.altKey)return;
   if(e.key.toLowerCase()==='p'&&!e.repeat){e.preventDefault();togglePause();return}
   const k=e.key.length===1?e.key.toLowerCase():e.key;
   if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' ','w','a','s','d'].includes(k)&&!e.target.closest('button')){
     e.preventDefault();keys.add(k);
   }
 }
 const up=e=>keys.delete(e.key.length===1?e.key.toLowerCase():e.key);
 const blur=()=>{keys.clear();pointer=null;if(playing&&!paused)togglePause()};
 const visibility=()=>{if(document.hidden)blur()};
 window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',blur);
 document.addEventListener('visibilitychange',visibility);
 function aim(event){
   if(!pointer||pointer.id!==event.pointerId)return;
   const r=canvas.getBoundingClientRect();
   pointer.x=(event.clientX-r.left)*720/r.width;
   pointer.y=(event.clientY-r.top)*480/r.height-(event.pointerType==='touch'?52:0);
 }
 canvas.addEventListener('pointerdown',e=>{
   if(!playing||paused||e.button!==0||pointer)return;
   e.preventDefault();canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);pointer={id:e.pointerId};aim(e);
 });
 canvas.addEventListener('pointermove',aim);
 for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{if(pointer?.id===e.pointerId)pointer=null});
 function update(dt){
   t+=dt;invulnerable=Math.max(0,invulnerable-dt);flash=Math.max(0,flash-dt);
   const dx=pointer?pointer.x-x:(keys.has('ArrowRight')||keys.has('d')?1:0)-(keys.has('ArrowLeft')||keys.has('a')?1:0);
   const dy=pointer?pointer.y-y:(keys.has('ArrowDown')||keys.has('s')?1:0)-(keys.has('ArrowUp')||keys.has('w')?1:0);
   const speed=Math.min(1,260*dt/(Math.hypot(dx,dy)||1));
   x=Math.max(14,Math.min(706,x+dx*speed));y=Math.max(175,Math.min(462,y+dy*speed));bx=360+Math.sin(t*.85)*225;
   shotTime-=dt;attackTime-=dt;
   if((keys.has(' ')||pointer)&&shotTime<=0){shots.push({x,y:y-14});shotTime=.23}
   if(attackTime<=0){
     const rage=hp<90,a=Math.atan2(y-110,x-bx);
     for(let i=-1;i<=1;i++)bullets.push({x:bx,y:115,vx:Math.cos(a+i*.25)*(rage?150:115),vy:Math.sin(a+i*.25)*(rage?150:115)});
     if(rage)for(let i=0;i<7;i++)bullets.push({x:bx,y:110,vx:Math.cos(i*Math.PI/6)*125,vy:Math.sin(i*Math.PI/6)*125});
     attackTime=rage?1.15:1.55;
   }
   shots=shots.filter(s=>{s.y-=420*dt;if(Math.abs(s.x-bx)<43&&s.y<125&&s.y>40){hp=Math.max(0,hp-4);flash=.07;return false}return s.y>-10});
   bullets=bullets.filter(b=>{
     b.x+=b.vx*dt;b.y+=b.vy*dt;
     if(Math.hypot(b.x-x,b.y-y)<11&&!invulnerable){life--;showLives();invulnerable=2.4;return false}
     return b.y<500&&b.x>-20&&b.x<740;
   });
   if(health.value!==hp){health.value=hp;if(hp<90)status.textContent='Final phase. Watch the crossfire.'}
   if(hp<=0)end(true);else if(life<=0)end(false);
 }
 function rect(color,a,b,w,h){ctx.fillStyle=color;ctx.fillRect(Math.round(a),Math.round(b),w,h)}
 function line(color,a,b,c,d){
   ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.stroke();
 }
 function draw(){
   ctx.imageSmoothingEnabled=false;
   rect('#090d27',0,0,720,480);
   // Deep space, a ringed planet, and scan lines on the distant horizon.
   for(let i=0;i<14;i++)rect('rgba(96,66,189,'+((i/14)**2*.42)+')',0,24*i,720,24);
   for(let i=1;i<128;i++){
     const sx=(i*i*197+17*i)%720,sy=(i*31+t*(8+i%7))%325;
     rect(i%5?'#7e80c4':'#ece7ff',sx,sy,2,2);
     if(i%17===0){rect('#bbbeff',sx-2,sy,6,2);rect('#bbbfff',sx,sy-2,2,6)}
   }
   for(let j=-13;j<=13;j++){
     const w=3*Math.round(Math.sqrt(169-j*j));
     rect(j<-7?'#6861af':j<4?'#4c488e':'#353661',602-w,123+j*3,2*w,3);
   }
   for(let j=-17;j<=17;j++)rect('#9393d7aa',603+4*j,128-j*1.66,5,3);
   for(let j=0;j<12;j++)rect('#908af440',0,335+j*3,720,1);
   for(let i=-12;i<=12;i++)line('#343166',360+i*26,335,360+i*107,480);
   for(let i=0;i<8;i++)line('#3e3976',0,335+150*((i+t*.9)%8/8)**2,720,335+150*((i+t*.9)%8/8)**2);
   // Hover rig, hull and thrusters. The player and incoming fire use
   // different silhouettes as well as colours.
   const hue=hp<90?'#ff83aa':'#aca2ff',sx=Math.round(bx);
   if(hp>0){
     rect('#4c478a',sx-65,102,130,13);rect('#a7a7ee',sx-56,115,112,4);
     for(let i of [-1,1]){
       rect('#342e70',sx+i*62-9,86,18,24);rect(hue,sx+i*62-6,92,12,11);
       rect('#95c2ff',sx+i*49-4,120,8,8+Math.round(6*Math.sin(t*18)));
     }
     rect('#212350',sx-46,27,92,86);rect(hue,sx-46,25,92,4);
     rect(hue,sx-46,27,4,85);rect(hue,sx+42,27,4,85);
     if(img.complete&&img.naturalWidth)ctx.drawImage(img,sx-42,29,84,84);
     if(flash)rect('#ffffff38',sx-42,29,84,84);
     for(let i=-3;i<=3;i++)rect('#fafaff',sx+i*14-3,114,6,4);
   }
   if(life>0){
     rect('#58aaff',x-6,y+9,12,9);rect('#a1f6ff',x-3,y+10,6,9+Math.round(4*Math.cos(25*t)));
     ctx.fillStyle=invulnerable?'#e4c3fc':'#96d9f1';ctx.fillRect(x-12,y-8,24,16);
     rect('#eaefff',x-5,y-16,10,19);rect('#555ac8',x-3,y-8,6,10);
     for(let i of [-1,1]){
       rect('#697bdb',x+i*13-4,y,8,11);rect('#ecf4ff',x+i*16-2,y-4,4,15);
       if(invulnerable)rect('#87efff',x+21*i-1,y-11,3,21);
     }
   }
   for(const s of shots){rect('#86faff',s.x-2,s.y,4,12);rect('#86faff64',s.x-4,s.y+4,8,12)}
   for(const b of bullets){
     rect('#f565a555',b.x-7,b.y-7,14,14);rect('#ef78a8',b.x-4,b.y-4,8,8);rect('#fff1fd',b.x-2,b.y-2,4,4);
   }
   if(!playing||paused){
     ctx.textAlign='center';ctx.font='700 61px "Barlow Condensed", sans-serif';
     ctx.fillStyle='#f5f6ff';ctx.fillText(paused?'PAUSED':hp<=0?'ISAAC DEFEATED':life<=0?'RENDER FAILED':'FINAL BOSS',360,244);
     ctx.fillStyle='#c4c0ff';ctx.font='500 20px Outfit, sans-serif';
     ctx.fillText(paused?'Resume when ready':hp<=0?'The final cut is yours':life<=0?'Isaac takes this round':'Five lives  /  One final cut',360,281);
   }
 }
 function schedule(){if(!closed&&!frame)frame=requestAnimationFrame(tick)}
 function tick(now){
   frame=0;if(closed)return;
   const dt=last?Math.min((now-last)/1000,.035):1/60;last=now;
   if(playing&&!paused)update(dt);
   draw();if(playing&&!paused)schedule();
 }
 img.onload=schedule;img.src=avatar;schedule();start.focus({preventScroll:true});
 ui.cleanup.push(()=>{
   closed=true;img.onload=null;cancelAnimationFrame(frame);keys.clear();
   window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',blur);
   document.removeEventListener('visibilitychange',visibility);
 });
}
