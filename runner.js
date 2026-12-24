import {shell,el,button,action,icon,reduced} from './secret-ui.js?v=40';
import {createRun,stepRun,hazards,WIDTH,FLOOR,DURATION} from './runner-engine.js?v=40';

// The skyline is painted once. Three planes slide past at different depths.
function harbour(width){
  const layer=()=>{const c=document.createElement('canvas');c.width=width;c.height=350;return c};
  const sky=layer(),distant=layer(),near=layer();
  let seed=183;
  const random=()=>(seed=seed*16807%2147483647)/2147483647;
  const pen=sky.getContext('2d'),fill=pen.createLinearGradient(0,0,0,270);
  for(const [at,color] of [[0,'#0c1235'],[.42,'#39379e'],[.74,'#9763ca'],[1,'#ed96c4']])fill.addColorStop(at,color);
  pen.fillStyle=fill;pen.fillRect(0,0,width,350);
  const mx=width*.68,my=89;
  const halo=pen.createRadialGradient(mx,my,32,mx,my,148);
  halo.addColorStop(0,'#cfd8ff5c');halo.addColorStop(1,'#a2b8ff00');
  pen.fillStyle=halo;pen.fillRect(0,0,width,260);
  for(let i=0;i<180;i++){
    pen.fillStyle='rgba(218,227,255,'+(random()*.72+.24)+')';
    const x=Math.floor(random()*width),y=Math.floor(random()*173);
    pen.fillRect(x,y,1.65,1.65);
    if(i%23===0){pen.fillRect(x-2,y,6,1);pen.fillRect(x,y-2,1,6)}
  }
  pen.fillStyle='#e3e4ff';pen.beginPath();pen.arc(mx,my,36,0,Math.PI*2);pen.fill();
  pen.fillStyle='#a9b0ff54';
  for(let i=0;i<8;i++)pen.fillRect(mx+random()*33-21,my+random()*36-22,random()*8+3,4);
  for(let i=0;i<48;i++){
    pen.fillStyle=i%3?'#eebafa2d':'#aeb3ff30';
    pen.fillRect(random()*width,104+random()*100,random()*95+12,1+random()*4);
  }
  const water=pen.createLinearGradient(0,218,0,292);
  water.addColorStop(0,'#6a5eb2');water.addColorStop(1,'#111e54');
  pen.fillStyle=water;pen.fillRect(0,218,width,80);
  for(let i=0;i<245;i++){
    pen.fillStyle=i%3?'#beb7ff30':'#2027696a';
    pen.fillRect(random()*width,220+random()*65,4+random()*51,1+random()*2);
  }
  for(let i=0;i<65;i++){
    pen.fillStyle='#ffe3f683';pen.fillRect(mx-45+random()*55,220+random()*45,8+random()*47,1);
  }
  for(const [canvas,deep] of [[distant,true],[near,false]]){
    const c=canvas.getContext('2d');
    for(let x=-2;x<width;){
      const w=Math.floor(11+random()*(deep?32:49)),h=Math.floor(13+random()*(deep?64:38));
      const y=218-h;
      c.fillStyle=deep?'#4d4684':'#232555';c.fillRect(x,y,w,h);
      c.fillRect(x+w*.28,y-6,w*.4,7);
      if(random()>.66){c.fillRect(x+w*.4,y-22,2,18);c.fillStyle='#ffabbf';c.fillRect(x+w*.4,y-23,2,3)}
      c.fillStyle=deep?'#9b90cd':'#e8c4ff';
      for(let u=x+5;u<x+w-3;u+=8)for(let j=y+6;j<216;j+=9)if(random()>.54)c.fillRect(u,j,3,3);
      x+=w-1;
    }
    if(!deep){
      c.fillStyle='#171d46';c.fillRect(0,215,width,7);
      for(let i=0;i<48;i++){
        const x=random()*width;
        c.fillStyle=i%2?'#ffdae288':'#74eaff8f';c.fillRect(x,217,4,3);
        for(let j=0;j<7;j++)c.fillRect(x+random()*9-4,224+random()*24,6,1);
      }
    }
  }
  const c=near.getContext('2d');
  // Curved sail and twin masts on the harbour.
  c.save();c.translate(Math.floor(width*.40),219);
  function sail(color,w,fn){
    c.beginPath();fn();c.strokeStyle=color;c.lineWidth=w;c.stroke();
  }
  sail('#222052',9,()=>{c.moveTo(-10,0);c.lineTo(0,-145);c.lineTo(9,0);c.moveTo(-14,-129);c.quadraticCurveTo(82,-90,-5,-1)});
  sail('#d2ccff',3,()=>{c.moveTo(-12,0);c.lineTo(0,-157);c.lineTo(7,0);c.moveTo(-14,-129);c.quadraticCurveTo(77,-90,-5,-1)});
  for(let k=0;k<4;k++)sail('#aea1ff',1.5,()=>{c.moveTo(-4,-109+k*24);c.lineTo(24,-95+k*14);c.lineTo(0,-83+k*24)});
  for(let k=0;k<3;k++){c.fillStyle='#e3e0ff';c.fillRect(-15-k,-125+k*7,30+k*5,4)}
  c.fillStyle='#ff7bb7';c.fillRect(-1,-160,3,5);
  c.restore();
  return [sky,distant,near];
}

function paint(canvas){
  const w=canvas.width/2,c=canvas.getContext('2d'),[sky,far,near]=harbour(w);
  c.scale(2,2);c.imageSmoothingEnabled=false;
  const reducedScene=reduced();
  function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
  const type=(text,x,y,size,col='#fff')=>{
    c.fillStyle=col;c.font='620 '+size+'px Outfit, sans-serif';c.textAlign='center';c.fillText(text,x,y);
  };
  function disk(s){
    const h=s.duck?24:54,x=130,y=FLOOR-s.y-h;
    const k=Math.sin(s.distance/15),feet=s.y||s.duck?0:Math.round(k*5);
    c.save();c.translate(x+22,y+h/2);if(!reducedScene)c.rotate(s.y?Math.max(-.31,Math.min(.29,-s.velocity*.00059)):s.duck?-.08:.045);
    c.translate(-22,-h/2);c.scale(1,h/54);
    rect(-3,0,50,45,'#101b4a');
    rect(0,2,44,42,s.invulnerable?'#fbadd5':'#a4b6ff');rect(3,4,38,37,'#7793ff');
    rect(7,1,28,17,'#111f55');rect(21,2,12,14,'#cddeff');rect(25,3,5,12,'#5372ab');
    rect(5,22,34,18,'#eaefff');rect(21,26,4,8,'#111b43');rect(31,26,4,8,'#111b43');
    rect(18,35,17,2,'#eab1c9');rect(0,41,44,3,'#4859b2');
    rect(8+feet,44,7,9,'#ada2ff');rect(28-feet,44,7,9,'#ada2ff');
    rect(7+feet,50,14,4,'#eaf7ff');rect(27-feet,50,14,4,'#eaf7ff');c.restore();
  }
  return (s,paused=false)=>{
    const d=reducedScene?0:s.distance;
    c.drawImage(sky,0,0);
    for(const [image,r] of [[far,.032],[near,.114]]){
      const offset=-Math.round(d*r)%w;
      c.drawImage(image,offset,0);c.drawImage(image,offset+w,0);
    }
    rect(0,268,w,4,'#252753');
    for(let x=-Math.round(d*.47)%110;x<w;x+=110)rect(x,268,6,24,'#202152');
    rect(0,FLOOR,w,58,'#0c1437');rect(0,FLOOR,w,3,'#b8bcff');rect(0,FLOOR+4,w,9,'#363587');
    for(let x=-Math.round(d)%57;x<w;x+=57){
      rect(x,FLOOR+17,33,15,'#1d2a56');rect(x,FLOOR+18,33,3,'#5b61ae');
      rect(x+6,FLOOR+41,24,2,'#697cd5');
    }
    rect(123,FLOOR-1,53,4,'#090d2caa');
    if(s.y>0)for(let i=1;i<=4;i++)rect(130-12*i,FLOOR-s.y-18-4*i,9,3,'#bdc8ff99');
    disk(s);
    for(const o of s.obstacles){
      const h=hazards[o.type],x=Math.round(o.x),y=FLOOR-h.height-h.offset;
      if(x>w+5)continue;
      c.globalAlpha=o.hit?.3:1;
      rect(x,y,h.width,h.height,h.color);rect(x+3,y+3,h.width-6,h.height-6,'#191438');
      const mid=x+h.width*.5,sync=o.type==='sync';
      type(sync?'Audio sync':o.type==='codec'?'Codec':'Render',mid,y+(sync?24:20),15,h.color);
      if(!sync)type(o.type==='codec'?'missing':'error',mid,y+39,15,h.color);
      rect(mid-43,y-36,86,28,'#0d112eed');type(sync?'↓ Duck':'↑ Jump',mid,y-16,18);
      c.globalAlpha=1;
    }
    if(s.flash&&!reducedScene)rect(0,0,w,350,'#ee6a9733');
    if(paused){rect(0,0,w,350,'#0b112dbb');type('Export paused',w/2,183,32)}
  };
}

export function open(onClose){
  const ui=shell('Export Run',onClose,'runner-shell'),{signal}=ui;
  const card=el('section','encoder-window');
  const title=el('header','encoder-title'),name=el('div');
  name.append(el('p','secret-kicker','Media encoder'),el('h1','','Export run'));
  const file=el('div','encoder-file'),fileInfo=el('div');
  fileInfo.append(el('strong','','After hours.mp4'),el('span','','H.264 · 1080p'));
  file.append(icon('film'),fileInfo);
  title.append(name,file);
  const hud=el('div','runner-hud'),progress=el('progress'),pct=el('strong','','0%'),hearts=el('span','hearts');
  progress.max=100;progress.value=0;progress.setAttribute('aria-label','Export progress');
  hud.append(el('span','','Export'),progress,pct,hearts);
  const screen=el('div','runner-screen'),canvas=el('canvas','runner-canvas');
  canvas.width=(matchMedia('(max-width:680px)').matches?640:WIDTH)*2;canvas.height=700;
  canvas.tabIndex=0;canvas.setAttribute('aria-label','Export run. Jump over errors and duck under audio warnings.');
  screen.append(canvas);
  const bottom=el('div','encoder-content'),actions=el('div','secret-actions');
  const desc=el('div','runner-description'),status=el('p','secret-live'),details=el('p','secret-muted');
  status.setAttribute('role','status');desc.append(status,details);bottom.append(desc,actions);
  const touch=el('div','runner-touch');
  const phone=matchMedia('(pointer:coarse),(max-width:760px)').matches;
  const jumpPad=button('↑  Jump',()=>{}),duckPad=button('↓  Hold to duck',()=>{});
  touch.append(jumpPad,duckPad);touch.hidden=true;
  card.append(title,hud,screen,touch,bottom);ui.body.append(card);
  const draw=paint(canvas),store='icb-export-best';
  let state=createRun(),running=false,paused=false,jump=false,duck=false,last=0,frame=0,best=0;
  try{best=Math.max(0,Math.min(100,Number(localStorage.getItem(store))||0))}catch{}
  const keys=new Set();
  const start=action('Start export',begin,'play');
  const pause=button('Pause',()=>toggle(!paused)),restart=action('Restart',begin,'again','');
  function updateHud(){
    const percent=Math.floor(state.time/DURATION*100);
    progress.value=percent;pct.textContent=percent+'%';
    hearts.textContent='♥'.repeat(state.lives)+'♡'.repeat(3-state.lives);
    hearts.setAttribute('aria-label',state.lives+' lives remaining');
  }
  function instructions(){
    details.textContent=phone?'Tap Jump or hold Duck when the warning appears.':'Space or ↑ to jump  ·  Hold ↓ to duck  ·  P to pause';
  }
  function begin(){
    if(signal.aborted)return;
    cancelAnimationFrame(frame);
    state=createRun();running=true;paused=jump=duck=false;keys.clear();last=performance.now();
    status.textContent='Jump over errors. Duck under audio warnings.';
    instructions();pause.textContent='Pause';actions.replaceChildren(pause,restart);actions.classList.remove('encoder-intro');
    card.classList.add('encoding');touch.hidden=!phone;updateHud();canvas.focus({preventScroll:true});
    if(touch.getBoundingClientRect().bottom>innerHeight)touch.scrollIntoView({block:'nearest'});
    frame=requestAnimationFrame(tick);
  }
  function toggle(value){
    if(!running||value===paused||signal.aborted)return;
    paused=value;jump=duck=false;keys.clear();
    pause.textContent=paused?'Resume':'Pause';
    if(paused){cancelAnimationFrame(frame);draw(state,true)}
    else{last=performance.now();canvas.focus({preventScroll:true});frame=requestAnimationFrame(tick)}
  }
  function tick(now){
    if(!running||paused||signal.aborted)return;
    const lives=state.lives;
    const percent=Math.floor(state.time/DURATION*100);
    stepRun(state,(now-last)/1000,{jump,duck:duck||keys.has('ArrowDown')||keys.has('s')});
    last=now;jump=false;
    if(state.lives!==lives)status.textContent='Render fault. '+state.lives+(state.lives===1?' life':' lives')+' left.';
    if(lives!==state.lives||Math.floor(state.time/DURATION*100)!==percent)updateHud();
    draw(state);
    if(state.status!=='running'){finish();return}
    frame=requestAnimationFrame(tick);
  }
  function finish(){
    running=false;keys.clear();touch.hidden=true;card.classList.remove('encoding');
    const won=state.status==='complete';
    best=Math.max(best,Math.floor(state.time/DURATION*100));try{localStorage.setItem(store,String(best))}catch{}
    status.textContent=won?'Export complete. You made it through the night!':'The export stopped at '+pct.textContent;
    details.textContent='Personal best on this device · '+best+'%';
    const retry=action(won?'Run again':'Try again',begin,'again');actions.replaceChildren(retry);retry.focus({preventScroll:true});
  }
  jumpPad.addEventListener('pointerdown',e=>{e.preventDefault();if(!paused)jump=true});
  jumpPad.addEventListener('click',e=>{if(e.detail===0&&!paused)jump=true});
  duckPad.addEventListener('pointerdown',e=>{e.preventDefault();duckPad.setPointerCapture(e.pointerId);if(!paused)duck=true});
  for(const name of ['pointerup','pointercancel','lostpointercapture','blur'])duckPad.addEventListener(name,()=>duck=false);
  duckPad.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();duck=true}});
  duckPad.addEventListener('keyup',()=>duck=false);
  ui.d.addEventListener('keydown',e=>{
    if(!running)return;
    if(e.key.toLowerCase()==='p'&&!e.repeat){e.preventDefault();toggle(!paused);return}
    if(paused||e.target.closest('button,input'))return;
    if([' ','ArrowUp','w'].includes(e.key)){e.preventDefault();if(!e.repeat)jump=true}
    if(['ArrowDown','s'].includes(e.key)){e.preventDefault();keys.add(e.key)}
  },{signal});
  window.addEventListener('keyup',e=>keys.delete(e.key),{signal});
  window.addEventListener('blur',()=>toggle(true),{signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)toggle(true)},{signal});
  ui.cleanup.push(()=>{running=false;cancelAnimationFrame(frame)});
  actions.classList.add('encoder-intro');actions.append(start);
  status.textContent='One floppy disk. Three lives. Finish the export.';
  details.textContent='Jump over render errors and duck under audio warnings.'+(best?' Best run · '+best+'%':'');
  updateHud();draw(state);
}
