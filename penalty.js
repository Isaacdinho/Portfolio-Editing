import {shell,el,button,action,icon,reduced} from './secret-ui.js?v=40';
import {ZONES,createMatch,shoot,score} from './penalty-engine.js?v=40';

const W=720,H=360,scale=2;
const mix=(a,b,t)=>a+(b-a)*t,clamp=v=>Math.max(0,Math.min(v,1));
const smooth=t=>t*t*(3-2*t);
function stadium(){
 const c=document.createElement('canvas');c.width=W*scale;c.height=H*scale;
 const g=c.getContext('2d');g.scale(scale,scale);
 const box=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)};
 const poly=(vertices,col)=>{
   g.fillStyle=col;g.beginPath();for(const [x,y] of vertices)g.lineTo(x,y);g.closePath();g.fill();
 };
 const sky=g.createLinearGradient(0,0,0,158);
 sky.addColorStop(0,'#090f2f');sky.addColorStop(.55,'#2d3689');sky.addColorStop(1,'#b482ca');box(0,0,W,H,sky);
 let seed=44;const rand=()=>{seed=seed*48271%2147483647;return seed/2147483647};
 for(let i=0;i<140;i++)box(rand()*W,rand()*90,1,1,'#b4c9ffad');
 for(const x of [74,646]){
   box(x-4,28,8,102,'#4a5b9b');box(x-4,28,2,102,'#869bd3');
   box(x-32,14,64,28,'#828bc8');
   for(let i=-3;i<=3;i++)for(let j=0;j<3;j++)box(x+i*9-3.5,16+j*9,7,7,'#eefaff');
   const bloom=g.createRadialGradient(x,28,16,x,28,93);bloom.addColorStop(0,'#f2faffad');bloom.addColorStop(1,'#a7dfff00');box(x-93,-65,186,186,bloom);
   poly([[x-30,42],[x+30,42],[x+85,230],[x-100,230]],'#bbe5ff0c');
 }
 // Cantilevered stand, roof trusses, backlit signs and individually seeded seats.
 poly([[0,52],[154,65],[566,65],[720,52],[720,205],[0,205]],'#111931');
 box(0,70,720,4,'#6175bd');box(0,83,720,2,'#555e9b');
 for(let x=0;x<=720;x+=32)poly([[x,74],[x+16,83],[x+32,74],[x+28,74],[x+16,80],[x+4,74]],'#8391c4');
 box(0,88,W,8,'#1a3574');
 for(let i=0;i<8;i++){
   const top=96+i*13;
   box(0,top+5,720,9,i%3===0?'#1d274d':'#202f63');
   for(let x=-6;x<W;x+=8){
     if(Math.abs(((x+62)%144)-72)<8)continue;
     const y=top+rand()*4;
     box(x,y,4,4,rand()>.42?'#b597a1':'#77798f');
     box(x-1,y+4,6,7,['#5363aa','#2657a0','#5377bb','#d2d8f4','#142954','#28488c'][Math.floor(rand()*6)]);
     if(rand()<.1)box(x-2,y-2,10,2,'#96aeff');
   }
 }
 box(0,121,W,3,'#90afe099');box(0,124,W,7,'#18294d');
 box(0,185,W,3,'#8292c0');box(0,188,W,27,'#164591');
 const sign=(text,x,y,f)=>{g.fillStyle='#f4f7ff';g.textAlign='center';g.font='700 '+f+'px "Barlow Condensed", sans-serif';g.fillText(text,x,y)};
 box(246,49,228,35,'#152547');box(249,52,222,29,'#244993');
 sign('THE FRATTON END',360,73,21);
 sign('PLAY UP POMPEY',79,207,16);sign('FRATTON PARK',640,207,16);
 for(const x of [122,595]){
   box(x,82,2,72,'#cad4ff');
   poly([[x,85],[x+31,89],[x+34,112],[x,108]],'#2463d2');
   box(x+6,92,18,3,'#deedff');box(x+6,100,18,3,'#deedff');
 }
 const lawn=g.createLinearGradient(0,215,0,H);
 lawn.addColorStop(0,'#178172');lawn.addColorStop(.24,'#17695e');lawn.addColorStop(1,'#0d393f');
 box(0,215,W,H-215,lawn);
 for(let i=-5;i<5;i+=2)poly([[360+i*71,215],[360+(i+1)*71,215],[360+(i+1)*120,360],[360+i*120,360]],'#97ebb014');
 for(let i=0;i<1510;i++)box(rand()*W,215+rand()*150,rand()*3,1,'#b6ffd319');
 box(0,265,W,2,'#d2fdfc');box(0,293,W,2,'#d2fdfc');
 poly([[75,267],[78,267],[37,294],[31,294]],'#aee2ce');poly([[642,267],[645,267],[689,294],[683,294]],'#aee2ce');
 box(350,332,20,3,'#e5ffed');
 for(const x of [74,646]){
   const spot=g.createRadialGradient(x,35,15,x,35,125);spot.addColorStop(0,'#d9eeff80');spot.addColorStop(1,'#b8cfff00');box(x-125,-90,250,250,spot);
 }
 return c;
}

function renderer(canvas){
 const c=canvas.getContext('2d'),scene=stadium();
 c.scale(scale,scale);
 const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
 const ellipse=(x,y,a,b,col)=>{c.fillStyle=col;c.beginPath();c.ellipse(x,y,a,b,0,0,Math.PI*2);c.fill()};
 function net(zone,impact){
   rect(166,108,388,158,'#08162cbc');
   const point=(x,y)=>{
     if(!zone||!impact)return [x,y];
     const z=impact*Math.exp(-((x-zone.x)**2+(y-zone.y)**2)/1600);
     return [x+(360-x)*z*.096,y+z*14];
   };
   c.lineWidth=.78;c.strokeStyle='#bccfec8c';c.beginPath();
   for(let x=168;x<=552;x+=12)for(let y=108;y<=265;y+=6){
     const [a,b]=point(x,y);if(y===108)c.moveTo(a,b);else c.lineTo(a,b);
   }
   for(let y=108;y<=265;y+=12)for(let x=168;x<=552;x+=6){
     const [a,b]=point(x,y);if(x===168)c.moveTo(a,b);else c.lineTo(a,b);
   }
   c.stroke();
   rect(161,103,398,9,'#dce8ff');rect(162,103,396,3,'#fff');
   for(const x of [161,551]){rect(x,109,8,160,'#e0eaff');rect(x+6,112,2,157,'#8497b3');rect(x,107,2,162,'#fff')}
 }
 function keeper(x,y,lean,dive){
   c.save();c.translate(x,y);c.rotate(lean);
   // A shoulder pivot and separate boots, forearms and keeper gloves.
   for(const side of [-1,1]){
     c.save();c.translate(side*7,17);c.rotate(-side*(.16+dive*.37));
     rect(-5,0,10,28,'#c3896b');rect(-5,9,10,21,'#c43351');rect(-5,10,10,3,'#fce7e0');
     rect(side<0?-11:-6,27,17,7,'#0b1030');c.restore();
     c.save();c.translate(side*14,-11);c.rotate(-side*(.68+dive*2.32));
     rect(-5,-4,10,20,'#2373ed');rect(-4,12,8,15,'#dca17d');
     rect(-6,24,12,12,'#e6edff');rect(-7,23,14,4,'#9ea9fc');c.restore();
   }
   rect(-15,-16,30,34,'#185ad9');rect(-12,-10,5,26,'#3675ea');
   rect(-14,-16,28,4,'#e4ebfb');rect(4,-9,6,6,'#fff');
   rect(-3,-4,5,15,'#f1f6ff');rect(-6,9,11,3,'#e8edfb');
   rect(-15,16,30,11,'#ecf2ff');
   rect(-12,-39,24,23,'#d49771');rect(-10,-37,20,17,'#f0b58c');
   rect(-13,-41,26,8,'#432834');rect(-9,-45,10,7,'#684339');rect(4,-44,7,7,'#583735');
   rect(-13,-33,5,8,'#603b31');rect(9,-34,4,9,'#613b35');
   rect(-6,-29,3,4,'#1c1533');rect(4,-29,3,4,'#1c1533');rect(-4,-22,8,2,'#884946');
   c.restore();
 }
 function ball(x,y,size,angle){
   c.save();c.translate(x,y);c.rotate(angle);
   ellipse(0,0,size,size,'#edf2ff');
   c.fillStyle='#182753';
   for(let i=0;i<5;i++){
     c.rotate(Math.PI*.4);c.beginPath();c.moveTo(size*.72,0);c.lineTo(size*.94,size*.33);c.lineTo(size*.94,-size*.33);c.closePath();c.fill();
   }
   ellipse(0,0,size*.37,size*.37,'#192957');c.restore();
 }
 return (anim,elapsed)=>{
   c.drawImage(scene,0,0,W,H);
   const result=anim?.result,target=result?ZONES[result.zone]:null,aim=result?ZONES[result.keeper]:null;
   const flight=clamp(elapsed/540),dive=smooth(clamp((elapsed-52)/472)),settle=smooth(clamp((elapsed-555)/310));
   const impact=result?.goal?Math.sin(Math.PI*clamp((elapsed-506)/290)):0;
   net(target,impact);
   const dir=aim?Math.sign(aim.x-360):0;
   const kx=aim?mix(360,aim.x-dir*45,dive):360;
   const ky=aim?mix(212,dir?aim.y-4:177,dive)+((dir?237:212)-(dir?aim.y-4:177))*settle:212;
   ellipse(kx,261,25+20*dive,6,'#030c2896');
   keeper(kx,ky,dir*dive*(1.26+settle*.25),dive);
   if(!target){ellipse(360,335,16,4,'#040e2388');ball(360,322,14,0);return}
   const t=1-(1-flight)**1.35;
   const x=mix(360,target.x,t)+(result.goal?(360-target.x)*.11:dir*-11)*settle;
   const y=mix(322,target.y,t)-Math.sin(t*Math.PI)*(target.y<200?35:24);
   const finalY=result.goal?255:dir?235:170;
   const by=mix(y,finalY,settle)-Math.sin(settle*Math.PI)*4;
   ellipse(x,mix(335,262,t),mix(15,7,t),3,'#040e2366');
   ball(x,by,14-7*t,flight*6+settle*3);
 };
}

export function open(onClose){
 const ui=shell('Fratton after dark — penalty shoot-out',onClose,'penalty-shell');
 const wrap=el('section','penalty-wrap'),head=el('header','penalty-heading'),title=el('div');
 const board=el('div','match-board'),scoreline=el('strong'),dots=el('div','kick-dots');
 board.append(scoreline,dots);
 title.append(el('p','secret-kicker','Channel 03 · Portsmouth'),el('h1','','Fratton after dark'));
 head.append(title,board);
 const screen=el('div','penalty-screen'),canvas=el('canvas');
 canvas.width=W*scale;canvas.height=H*scale;canvas.setAttribute('aria-label','Isaac in goal under the lights at Fratton Park');canvas.setAttribute('role','img');
 const controls=el('div','penalty-controls');controls.setAttribute('role','group');controls.setAttribute('aria-label','Choose where to shoot');
 const buttons=ZONES.map((z,i)=>{
   const b=button('',()=>kick(i),'aim-target');
   b.setAttribute('aria-label',z.name);b.setAttribute('aria-keyshortcuts',String(i+1));
   b.style.left=(z.x/W*100)+'%';b.style.top=(z.y/H*100)+'%';b.title=z.name;
   b.append(el('span','',i+1));controls.append(b);return b;
 });
 screen.append(canvas,controls);
 const footer=el('div','penalty-footer'),copy=el('div'),status=el('p','secret-live'),help=el('p','secret-muted');
 status.setAttribute('role','status');
 const next=action('Next kick',resetShot),replay=action('Play again',restart,'again');
 const goal=el('div','goal-banner');goal.setAttribute('aria-hidden','true');screen.append(goal);
 copy.append(status,help);footer.append(copy,next,replay);
 wrap.append(head,screen,footer);ui.body.append(wrap);
 const draw=renderer(canvas);
 let match=createMatch(),anim=null,raf=0,ready=false;
 function updateBoard(){
   scoreline.textContent='You  '+score(match)+'   –   '+(match.shots.length-score(match))+'  Isaac';
   dots.replaceChildren();
   for(let i=0;i<5;i++){
     const result=match.shots[i],dot=el('i',result?(result.goal?'goal':'saved'):'');
     if(result)dot.append(icon(result.goal?'tick':'close'));
     dots.append(dot);
   }
   dots.setAttribute('aria-label',match.shots.length+' of 5 penalties taken');
 }
 function resetShot(first){
   anim=null;ready=true;goal.hidden=true;next.hidden=replay.hidden=true;controls.inert=false;
   controls.classList.remove('taken');
   for(const b of buttons)b.disabled=false;
   status.textContent='Penalty '+(match.shots.length+1)+' of 5';
   help.textContent=matchMedia('(pointer:coarse)').matches?'Tap a target. Score four to win.':'Pick a target or press 1–5. Score four to win.';
   draw(null,0);
   if(first!==true)buttons[0].focus({preventScroll:true});
 }
 function kick(zone){
   if(!ready||ui.signal.aborted)return;
   ready=false;controls.inert=true;buttons.forEach(b=>b.disabled=true);controls.classList.add('taken');
   const result=shoot(match,zone);
   anim={result,start:performance.now()};
   status.textContent='Isaac dives…';help.textContent=ZONES[zone].name;
   function frame(now){
     if(ui.signal.aborted)return;
     const elapsed=reduced()?900:Math.max(0,now-anim.start);
     draw(anim,elapsed);
     if(elapsed<890){raf=requestAnimationFrame(frame);return}
     updateBoard();
     goal.textContent=result.goal?'Goal!':'Saved';goal.hidden=false;goal.classList.toggle('scored',result.goal);
     const last=match.shots.length===5;
     status.textContent=last?(score(match)>=4?'Full time. You win!':'Full time. Isaac holds the home end.'):result.goal?'Goal! You beat the keeper.':'Saved. Isaac read that one.';
     help.textContent=last?score(match)+' goals from five kicks.':(5-match.shots.length===1?'One kick left.':5-match.shots.length+' kicks left.');
     const button=last?replay:next;button.hidden=false;button.focus({preventScroll:true});
   }
   raf=requestAnimationFrame(frame);
 }
 function restart(){match=createMatch();updateBoard();resetShot()}
 ui.d.addEventListener('keydown',e=>{
   if(!e.repeat&&!e.metaKey&&!e.altKey&&!e.ctrlKey&&/^[1-5]$/.test(e.key)){e.preventDefault();kick(Number(e.key)-1)}
 },{signal:ui.signal});
 updateBoard();resetShot(true);
 ui.cleanup.push(()=>cancelAnimationFrame(raf));
}
