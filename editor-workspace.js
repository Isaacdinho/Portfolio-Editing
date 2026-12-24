import {shell as createShell,el,button,icon,reduced} from './secret-ui.js?v=40';

// A little edit of the portfolio itself. Only the monitor is graded. None of
// these controls modify source media or the colours on the main website.
export function openEditor(onClose){
 const ui=createShell('Isaac portfolio editing workspace',onClose,'editor-shell');
 const {d:shell,body,signal}=ui;
 const {projects,showreel}=window.portfolio;
 const pages=[
  ['about','About','Behind the edit','My background, tools and approach to editing.'],
  ['experience','Experience','Credits','Recent work, roles and production credits.'],
  ['contact','Contact','Let’s work together.','Get in touch about a film, music video or commercial.']
 ];
 const items=[
  {id:'showreel',title:'Showreel',role:'Video Editor',type:'Selected work',thumbnail:'assets/images/showreel-poster.jpg',video:showreel,description:'A selection of my cuts across short films, music and advertising.'},
  ...projects,...pages.map(([id,title,heading,description])=>({id,title,heading,description,section:id,type:'Portfolio page'}))
 ];
 const effect=items.map(()=>({Exposure:100,Contrast:100,Colour:100,Zoom:100}));
 const step=12,duration=items.length*step,rate=25;
 let index=-1,time=0,playing=false,watching=false,last=0,frame=0,tab=0,visual,source,reading=-1;
 const two=n=>String(n).padStart(2,'0');
 const mins=s=>two(Math.floor(s/60))+':'+two(Math.floor(s%60));
 const label=(n,s)=>{n.title=s;n.setAttribute('aria-label',s);return n};
 function tool(name,description,fn,cls=''){
   const b=button('',fn,cls);b.append(icon(name));return label(b,description);
 }
 function thumbnail(p){
   if(!p.thumbnail)return icon('edit');
   const img=el('img');img.src=p.thumbnail;img.alt='';img.draggable=false;return img;
 }
 function panel(cls){
   const n=el('section','ed-panel ed-'+cls);body.append(n);return n;
 }
 const bin=panel('bin'),program=panel('program'),properties=panel('properties'),timeline=panel('timeline');
 const binTop=el('div','ed-band'),count=el('span','ed-count');
 binTop.append(icon('film'),el('h2','','Media bin'),count);
 const search=label(el('input','ed-search'),'Search project media');
 search.placeholder='Search footage and pages';search.type='search';
 const binList=el('div','ed-bin-list'),empty=el('p','ed-empty','No matching media');
 const media=items.map((p,i)=>{
   const b=label(button('',()=>seek(i*step),'ed-bin-item'),'Select '+p.title+' media');
   const txt=el('span');txt.append(el('b','',p.title),el('small','',p.type));
   b.dataset.index=i;b.append(thumbnail(p),txt);binList.append(b);return b;
 });
 function filter(){
   const q=search.value.toLowerCase().trim();let shown=0;
   media.forEach((b,i)=>{
     const p=items[i];b.hidden=![p.title,p.type,p.client,p.heading].join(' ').toLowerCase().includes(q);
     if(!b.hidden)shown++;
   });
   count.textContent=shown+' / '+items.length;empty.hidden=!!shown;
 }
 search.addEventListener('input',filter);filter();binList.append(empty);bin.append(binTop,search,binList);

 const top=el('div','ed-band'),programTitle=el('h2','ed-program-title');
 const zoom=tool('expand','Expand program monitor',()=>{
   const expanded=body.classList.toggle('ed-wide');
   label(zoom,expanded?'Restore editing workspace':'Expand program monitor');
   zoom.setAttribute('aria-pressed',expanded);zoom.replaceChildren(icon(expanded?'back':'expand'));
   shell.scrollTop=0;reveal();
 },'ed-expand');
 top.append(el('span','ed-live'),'Program',programTitle,zoom);
 const monitor=el('div','ed-monitor'),transport=el('div','ed-transport');
 const counter=el('span','ed-time'),play=label(button('',()=>setPlaying(!playing),'ed-play'),'Play portfolio preview sequence');
 play.append(icon('play'),icon('pause'));
 const prev=tool('previous','Previous portfolio clip',()=>seek((index-1)*step));
 const next=tool('next','Next portfolio clip',()=>seek(index===items.length-1?0:(index+1)*step));
 const watch=button('',watchFilm,'ed-watch');
 transport.append(counter,prev,play,next,watch);program.append(top,monitor,transport);
 const tabs=el('div','ed-tabs'),details=el('div','ed-inspector');
 const tabButtons=['Source','Grade','Pages'].map((name,i)=>{
   const b=label(button(name,()=>{tab=i;renderDetails()}),name+' panel');tabs.append(b);return b;
 });
 properties.append(tabs,details);
 const head=el('div','ed-band'),hint=el('span','ed-hint','Space to play  ·  ← → to scrub');
 head.append(icon('edit'),el('h2','','The cutting room'),el('span','ed-runtime',mins(duration)+'  ·  25 fps'),hint);
 const rail=el('div','ed-track-area'),track=el('div','ed-track'),
       ruler=label(el('input','ed-ruler'),'Scrub portfolio sequence'),
       ticks=el('div','ed-ticks'),clips=el('div','ed-clips'),
       playhead=el('div','ed-playhead'),wave=el('canvas','ed-waveform');
 wave.width=2000;wave.height=64;wave.setAttribute('aria-hidden','true');
 wave.title='Jump to this point in the sequence';
 wave.addEventListener('click',event=>{
   const bounds=wave.getBoundingClientRect();
   seek((event.clientX-bounds.left)/bounds.width*duration,true,false);
 });
 const ctx=wave.getContext('2d');
 if(ctx){
   ctx.fillStyle='#72d1d1';
   for(let x=0;x<wave.width;x+=4){
     const h=3+(8+7*Math.sin(x/42)+6*Math.cos(x/11))*(1+.43*Math.cos(x*x*.122));
     ctx.fillRect(x,32-h,2,2*h);
   }
 }
 ruler.type='range';ruler.min='0';ruler.max=String(duration-1/rate);ruler.step=String(1/rate);ruler.value='0';
 ruler.addEventListener('input',()=>seek(+ruler.value,true,false));
 ruler.addEventListener('pointerdown',()=>setPlaying(false));
 const cuts=items.map((p,i)=>{
   ticks.append(el('span','',mins(i*step)));
   const b=label(button('',()=>seek(i*step),'ed-clip'),'Select '+p.title+' timeline clip');
   b.dataset.clip=i;b.append(thumbnail(p),el('span','',p.title));clips.append(b);return b;
 });
 track.style.setProperty('--clips',items.length);track.append(ticks,ruler,clips,wave,playhead);rail.append(track);
 timeline.append(head,rail);
 function grade(){
   if(!visual)return;
   const {Exposure,Contrast,Colour,Zoom}=effect[index];
   visual.style.filter=`brightness(${Exposure}%) contrast(${Contrast}%) saturate(${Colour}%)`;
   visual.style.setProperty('--crop',Zoom/100);
 }
 function renderDetails(){
   const p=items[index];details.replaceChildren();details.scrollTop=0;
   tabButtons.forEach((b,i)=>b.setAttribute('aria-pressed',i===tab));
   if(tab===1){
     const intro=el('div','ed-grade-top');
     const reset=button('Reset',()=>{
       for(const name in effect[index])effect[index][name]=100;
       grade();renderDetails();details.querySelector('button').focus({preventScroll:true});
     },'ed-reset');
     intro.append(el('h3','','Colour grade'),reset);details.append(intro);
     if(watching){details.append(el('p','','Return to the preview to adjust this shot.'),button('Show preview',()=>renderClip(index)));return}
     for(const [name,min,max] of [['Exposure',55,155],['Contrast',50,160],['Colour',0,190],['Zoom',100,160]]){
       const line=el('label','ed-level',name),out=el('span','',effect[index][name]+'%');
       const input=el('input');input.type='range';input.min=min;input.max=max;input.value=effect[index][name];input.setAttribute('aria-label',name);
       input.addEventListener('input',()=>{effect[index][name]=Number(input.value);out.textContent=input.value+'%';grade()});
       line.append(out,input);details.append(line);
     }
     details.append(el('p','ed-caption','Changes apply to this preview until you close the workspace.'));return;
   }
   if(tab===2){
     details.append(el('h3','','Portfolio pages'),el('p','','Jump to a title card in the sequence.'));
     pages.forEach(([id,title])=>{
       const b=button(title,()=>seek(items.findIndex(s=>s.section===id)*step),'ed-jump');
       b.append(icon('next'));details.append(b);
     });return;
   }
   details.append(el('span','ed-type',[p.type,p.date].filter(Boolean).join('  ·  ')),el('h3','ed-source-title',p.title),el('p','',p.description));
   if(p.role)details.append(el('h4','','Role'),el('p','',p.role));
   if(p.client)details.append(el('h4','','Studio or client'),el('p','',p.client));
   if(p.recognition)for(const award of p.recognition)details.append(el('p','ed-award','✦  '+award));
   if(p.thumbnail)details.append(button('Grade this shot',()=>{tab=1;renderDetails();tabButtons[1].focus({preventScroll:true})},'ed-adjust'));
 }
 function clear(){
   if(source){source.pause();source.removeAttribute('src');source.load();source=null}
   visual=null;monitor.replaceChildren();
 }
 function renderClip(i){
   index=i;watching=false;clear();
   const p=items[i];programTitle.textContent=p.title;
   watch.textContent=p.section?'Open page':p.channel?'Visit channel':p.video?.embed===false?'From 13:18':'Watch full';
   watch.append(icon('arrow'));label(watch,watch.textContent+' · '+p.title);
   const layer=el('div','ed-shot');
   if(p.thumbnail){layer.append(thumbnail(p))}
   else{
     const title=el('div','ed-section-card');
     title.append(el('p','',p.title),el('h3','display',p.heading));layer.append(title);
   }
   const frame=el('div','ed-picture');frame.append(layer);visual=layer;monitor.append(frame);
   grade();
   media.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
   cuts.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
   prev.disabled=!i;renderDetails();reveal();
 }
 function reveal(){
   const cut=cuts[index];if(!cut||!rail.clientWidth)return;
   const left=cut.offsetLeft,end=left+cut.clientWidth;
   if(left<rail.scrollLeft||end>rail.scrollLeft+rail.clientWidth)
     rail.scrollTo({left:Math.max(0,left-50),behavior:reduced()?'instant':'smooth'});
 }
 function syncMovie(){
   if(index!==0||watching||!visual)return;
   if(!source){
     // Load the local preview only on a deliberate play or scrub.
     const v=el('video');v.muted=true;v.playsInline=true;v.preload='auto';
     v.poster=items[0].thumbnail;v.setAttribute('aria-label','Showreel preview');
     v.addEventListener('loadedmetadata',()=>{if(source===v)syncMovie()},{once:true});
     v.addEventListener('error',()=>v.remove(),{once:true});
     v.src='assets/videos/showreel-preview.mp4';visual.append(v);source=v;
   }
   if(Number.isFinite(source.duration)){
     const speed=source.duration/step;source.playbackRate=speed;
     if(Math.abs(source.currentTime-time*speed)>.025)source.currentTime=Math.min(time*speed,source.duration-.045);
   }
   if(playing)source.play().catch(()=>{});else source.pause();
 }
 function seek(value,manual=true,follow=true){
   time=Math.max(0,Math.min(duration-1/rate,value));
   const n=Math.floor(time/step);
   if(n!==index||watching)renderClip(n);
   if(manual&&(time||source||playing))syncMovie();
   const frame=Math.floor(time*rate+.00001);
   if(reading===frame&&!manual)return;
   reading=frame;ruler.value=String(time);playhead.style.left=100*time/duration+'%';
   if(visual&&!reduced())visual.style.setProperty('--push',1+.048*(time/step-index));
   counter.textContent=mins(time)+':'+two(frame%rate);
   ruler.setAttribute('aria-valuetext',items[index].title+', '+mins(time));
   if(follow&&!manual&&rail.clientWidth<track.clientWidth){
     const x=track.clientWidth*time/duration;
     if(x>rail.scrollLeft+rail.clientWidth-5||x<rail.scrollLeft-5)rail.scrollLeft=Math.max(0,x-28);
   }
 }
 function setPlaying(value){
   if(playing===value)return;
   playing=value;shell.classList.toggle('ed-playing',value);
   const title=value?'Pause portfolio preview sequence':'Play portfolio preview sequence';
   play.title=title;play.setAttribute('aria-label',title);
   if(value){
     if(watching)renderClip(index);
     syncMovie();last=performance.now();frame=requestAnimationFrame(tick);
   }else{cancelAnimationFrame(frame);source?.pause()}
 }
 function tick(now){
   if(!playing)return;
   const delta=Math.max(0,Math.min(.1,(now-last)/1000));last=now;
   if(time+delta>=duration){setPlaying(false);seek(0);return}
   seek(time+delta,false);frame=requestAnimationFrame(tick);
 }
 async function watchFilm(){
   setPlaying(false);const p=items[index];
   if(watching){renderClip(index);return}
   if(p.section){await ui.close();window.moveToSection(document.getElementById(p.section));return}
   if(p.channel||p.video?.embed===false||location.protocol==='file:'){
     window.open(p.channel||p.video.src,'_blank','noopener,noreferrer');return;
   }
   clear();watching=true;watch.textContent='Preview';watch.prepend(icon('back'));label(watch,'Return to preview');
   window.createPlayer(monitor,p.video,p.title,true);renderDetails();
 }
 shell.addEventListener('keydown',e=>{
   if(e.ctrlKey||e.metaKey||e.altKey||e.target.closest('input,select,textarea,a,video,[contenteditable]'))return;
   const key=e.key.toLowerCase();
   if(e.code==='Space'&&e.target.closest('button')&&e.target.matches(':focus-visible'))return;
   if(![' ','arrowleft','arrowright','j','k','l'].includes(key))return;
   e.preventDefault();
   if(key===' '){if(!e.repeat)setPlaying(!playing)}
   else if(key==='l'||key==='k')setPlaying(key==='l');
   else {setPlaying(false);seek(time+(key==='j'?-3:key==='arrowright'?1:-1)*(e.shiftKey?1/rate:1))}
 },{signal});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)setPlaying(false)},{signal});
 ui.cleanup.push(()=>{setPlaying(false);clear()});
 seek(0);
 // Put keyboard shortcuts on the monitor, while preserving Space on buttons.
 monitor.tabIndex=0;monitor.setAttribute('aria-label','Program monitor. Space to play, arrow keys to scrub.');
 monitor.focus({preventScroll:true});return ui;
}
