'use strict';
// Shared with the hidden editing workspace. Use external links as the fallback
// for local files, where the YouTube player can't receive a valid site referrer.
function createPlayer(container, video, title, autoplay=false) {
  if (!video) return;
  const url = new URL(video.src, location.href);
  if (video.type === 'mp4') {
    const v = document.createElement('video');
    v.controls = v.playsInline = true;
    v.autoplay = autoplay;
    v.src = url.href;
    v.setAttribute('aria-label',title);
    if(video.poster) v.poster=video.poster;
    container.appendChild(v);
    return;
  }
  let embed;
  if (video.type === 'youtube' && /^(?:www\.)?(youtube\.com|youtube-nocookie\.com|youtu\.be)$/.test(url.hostname)) {
    const id = url.searchParams.get('v') || url.pathname.split('/').pop();
    if (/^[\w-]{11}$/.test(id)) {
      embed = new URL('https://www.youtube-nocookie.com/embed/'+id);
      const start = url.searchParams.get('t') || url.searchParams.get('start') || '';
      const parts = start.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
      const seconds = /^\d+$/.test(start) ? Number(start) : parts ? (Number(parts[1]||0)*3600+Number(parts[2]||0)*60+Number(parts[3]||0)) : 0;
      if(seconds) embed.searchParams.set('start',seconds);
      if(/^https?:$/.test(location.protocol)) embed.searchParams.set('origin',location.origin);
      embed.searchParams.set('playsinline','1');
      embed.searchParams.set('rel','0');
    }
  } else if(video.type === 'vimeo' && /^(?:www\.|player\.)?vimeo.com$/.test(url.hostname)){
    const id = url.pathname.split('/').find(s=>/^\d+$/.test(s));
    if (id) {
      embed = new URL('https://player.vimeo.com/video/'+id);
      const hash = url.searchParams.get('h') || url.pathname.split(id+'/')[1];
      if(hash) embed.searchParams.set('h', hash);
    }
  }
  if(!embed || location.protocol==='file:' || video.embed===false){
    if(url.protocol!=='https:') return;
    const link = document.createElement('a');
    link.className='underline'; link.target='_blank'; link.rel='noopener noreferrer';
    link.href=url.href; link.textContent='Watch '+title+' ↗'; container.append(link);
    return;
  }
  if(autoplay) embed.searchParams.set('autoplay','1');
  const player = document.createElement('iframe');
  player.title=title;
  player.referrerPolicy='strict-origin-when-cross-origin';
  player.allow='autoplay; fullscreen; encrypted-media; picture-in-picture';
  player.src=embed.href;
  container.append(player);
}

(() => {
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const data = window.portfolio;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(pointer:fine) and (hover:hover)');
  const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icon = id => '<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
  const pad = n => String(n).padStart(2,'0');
  const photo = $('.photo img');
  photo.alt = data.portrait.alt;

  // The portfolio grid has a different order to the chronological credits.
  const order=['ab-studios','aff-productions','red-bull','dj-ag','hillary','complete-fertility','hsdc-tournament'];
  const shots = {'aff-productions':2,'ab-studios':17,'red-bull':31};
  const edited = [...data.projects].sort((a,b)=>(order.indexOf(a.id)+1||99)-(order.indexOf(b.id)+1||99));
  const cover = p => shots[p.id] ? 'assets/frames/'+shots[p.id]+'.jpg' : p.thumbnail;
  const type = p => ({'red-bull':'Gaming','aff-productions':'Short film','hsdc-tournament':'Esports','dj-ag':'Music'}[p.id] || p.type);
  const grid = $('#projects');
  grid.innerHTML=edited.map((p,i)=>`
    <article class="project">
      <button class="project-button" type="button" data-project="${esc(p.id)}" aria-label="View ${esc(p.title)}">
        <span class="project-number caption-type">${pad(i+1)}</span>
        <span class="project-card">
          <span class="project-media"><img ${i?'data-src':'src'}="${esc(cover(p))}" alt="" decoding="async" ${i?'loading="lazy" fetchpriority="low"':'fetchpriority="high"'}></span>
          <span class="project-open">${icon(p.channel||p.video?.embed===false?'ne':'play')}</span>
        </span>
        <span class="project-caption">
          <span class="project-title">${esc(p.title)}</span>
          <span class="category">${esc(type(p))}</span>
          <span class="project-date caption-type">${esc(p.date)}</span>
          ${icon('ne')}
        </span>
      </button>
    </article>`).join('');
  const tiles=$$('.project-card');
  const layoutAnimations=new Set();
  $$('.views button').forEach(btn => btn.addEventListener('click',()=>{
    if(btn.getAttribute('aria-pressed')==='true')return;
    const animate=!motion.matches;
    const origins=animate?tiles.map(el=>el.getBoundingClientRect()):[];
    layoutAnimations.forEach(a=>a.cancel());
    layoutAnimations.clear();
    $$('.views button').forEach(b=>b.setAttribute('aria-pressed',b===btn));
    grid.classList.toggle('list',btn.dataset.view==='list');
    measurePortfolio();draw();
    window.sequence?.invalidate();
    if(!animate)return;
    const ends=tiles.map(el=>el.getBoundingClientRect());
    tiles.forEach((tile,i)=>{
      const a=origins[i],b=ends[i];
      const x=a.left+a.width/2-b.left-b.width/2;
      const y=a.top+a.height/2-b.top-b.height/2;
      const timing={duration:645,delay:i*22,fill:'backwards',easing:'cubic-bezier(.24,.68,.19,1)'};
      if(Math.min(a.top,b.top)>innerHeight+80)return;
      layoutAnimations.add(tile.animate([
        {transform:'translate3d('+x+'px,'+y+'px,0) scale('+a.width/b.width+')',transformOrigin:'center'},
        {transform:'translate3d(0,0,0) scale(1)',transformOrigin:'center'}
      ],timing));
      const label=tile.nextElementSibling;
      layoutAnimations.add(label.animate([
        {opacity:0,transform:'perspective(1000px) translate3d(0,12px,-22px) rotateX(-10deg)'},
        {opacity:1,transform:'none'}
      ],{...timing,delay:timing.delay+135,duration:413}));
    });
  }));
  // The gallery can be searched without sending any queries outside the page.
  const roster=[...data.clients].sort((a,b)=>a.name.localeCompare(b.name,'en-GB',{sensitivity:'base'}));
  const first=['Dove','Nikwax Waterproofing','Sudafed','Colgate','Tide evo','Science of Skin Solutions'];
  const brands=[...first.map(name=>roster.find(c=>c.name===name)).filter(Boolean),...roster.filter(c=>!first.includes(c.name))];
  const tile=c=>`<div class="client" role="listitem"><img loading="lazy" src="${esc(c.logo)}" alt="" decoding="async"><span>${esc(c.name)}${c.campaign?' · '+esc(c.campaign):''}</span></div>`;
  const catalog=$('#brand-dialog'),results=$('#all-brands'),filter=$('#brand-search'),notice=$('#brand-result');
  $('#clients').innerHTML=brands.map(tile).join('');
  $('.brand-open').firstChild.textContent='All '+brands.length+' brands ';
  const plain=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]+/g,'');
  function searchBrands(){
    const q=plain(filter.value);
    let count=0;
    for(const item of results.children){
      const show=plain(item.textContent).includes(q);
      item.hidden=!show;
      if(show)count++;
    }
    notice.textContent=count ? (count===roster.length?'':count+' of '+roster.length+' brands') : 'No matching brands. Try a shorter name.';
    catalog.scrollTop=0;
  }
  $('.brand-open').onclick=()=>{
    if(!results.childElementCount)results.innerHTML=roster.map(tile).join('');
    filter.value='';
    searchBrands();
    catalog.showModal();
    catalog.scrollTop=0;
    if(!fine.matches)catalog.querySelector('.close').focus({preventScroll:true});
  };
  filter.addEventListener('input',searchBrands);
  filter.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&filter.value){e.preventDefault();filter.value='';searchBrands()}
  });
  $('#brand-toggle').addEventListener('click',e=>{
    const b=e.currentTarget,open=$('#clients').classList.toggle('expanded');
    b.setAttribute('aria-expanded',open);
    b.innerHTML=(open?'Show fewer':'All '+brands.length+' brands')+' <span aria-hidden="true">'+(open?'−':'+')+'</span>';
    if(!open)b.scrollIntoView({block:'center',behavior:'instant'});
    draw();
  });
  $('#brand-toggle').firstChild.textContent='All '+brands.length+' brands ';

  const credits = [{title:'The Brand Power Company',role:'Video Editor',date:'2025 – Present'},...data.projects];
  $('#experience-list').innerHTML=credits.map((p,i)=>{
    const tag=i?'button':'div';
    return `<${tag} class="experience-row"${i?' data-project="'+esc(p.id)+'"':''}>
      <span class="experience-date caption-type">${esc(p.date || '—')}</span>
      <span class="credit-title">${esc(p.title)}</span>
      <span class="credit-role">${esc(p.role)}</span>
      ${i?icon('ne'):'<b class="live-dot" aria-label="Current role"></b>'}
      ${i?'<img class="float-frame" loading="lazy" src="'+esc(cover(p))+'" alt="">':''}
    </${tag}>`;
  }).join('');

  const detail=$('#project-detail'), dialog=$('#project-dialog');
  const local={type:'mp4',src:'assets/videos/showreel-preview.mp4',poster:'assets/images/showreel-poster.jpg'};
  const showreel={id:'showreel',title:'Showreel',type:'Isaac Callender-Barlow',role:'Video Editor',video:data.showreel};
  const external=(url,label)=>`<a class="underline" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ${icon('ne')}</a>`;
  const offline = location.protocol==='file:';
  function openProject(p,trigger){
    const reel=p===showreel;
    const idx=edited.indexOf(p), next=edited[(idx+1)%edited.length];
    const link=p.channel || (p.video?.type!=='mp4'?p.video?.src:null);
    const label=p.id==='hsdc-tournament'?'Watch from 13:18 on YouTube':p.channel?'Visit DJ AG’s channel':p.video?.type==='vimeo'?'Watch on Vimeo':reel?'Full reel on YouTube':'Watch on YouTube';
    $('#media-type').textContent=[p.type,p.date].filter(Boolean).join('   ·   ');
    detail.innerHTML=`
      <div class="detail-media"></div>
      <div class="detail-heading"><h2 id="project-title">${esc(p.title)}</h2>
        ${link?external(link,label):''}</div>
      ${reel?`<div class="switch-reel"></div>`:`
      <div class="detail-meta">
        <div><p>${esc(p.role)}</p>${p.client&&p.client!==p.title?'<p class="muted">'+esc(p.client)+'</p>':''}</div>
        <div><p>${esc(p.description)}</p>
        ${(p.recognition||[]).slice(0,1).map(s=>'<p class="recognition">'+esc(s)+'</p>').join('')}</div>
      </div>
      <button type="button" class="next-project" data-project="${esc(next.id)}">Next project <span>${esc(next.title)} ${icon('ne')}</span></button>`}`;
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
    dialog.querySelector('.close').focus({preventScroll:true});
    const media=$('.detail-media');
    if (reel) {
      const load = preview=>{
        media.replaceChildren();
        createPlayer(media,preview?local:p.video,preview?'Showreel preview':'Showreel',true);
        const row=$('.switch-reel');
        row.innerHTML=preview?'<span class="muted">11-second preview · Silent</span>':'';
        if(!offline){
          const b=document.createElement('button');
          b.className='underline';
          b.textContent=preview?'Play full showreel':'Play 11-second local preview';
          b.onclick=()=>load(!preview);row.append(b);
        }
      };
      load(offline||!navigator.onLine);
    } else if(p.channel || ((p.video?.embed===false || offline) && link)){
      media.innerHTML=`<a class="cover-link" target="_blank" rel="noopener noreferrer" href="${esc(link)}" aria-label="${esc(label)}"><img src="${esc(p.thumbnail)}" alt="${esc(p.alt)}"><span>${icon(p.channel||p.video?.embed===false?'ne':'play')}</span></a>`;
    } else createPlayer(media,p.video,p.title,true);
    if(!reel)window.screening?.show(trigger,cover(p));
  }
  document.addEventListener('click',e=>{
    const trigger=e.target.closest('[data-project]');
    if(trigger)openProject(edited.find(p=>p.id===trigger.dataset.project),trigger);
  });
  $('.showreel-open').addEventListener('click',()=>openProject(showreel));
  dialog.addEventListener('close',()=>{detail.replaceChildren()});
  $$('.overlay').forEach(d=>{
    const dismiss=()=>window.screening?window.screening.close(d):d.close();
    d.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
    d.querySelector('.close').onclick=dismiss;
    d.addEventListener('click',e=>{
      if(e.target!==d)return;
      const r=d.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss();
    });
  });

  const mast=$('.mast'),menu=$('.menu'),nav=$('#navigation');
  function menuState(on){
    nav.classList.toggle('open',on);
    menu.setAttribute('aria-expanded',on);
    if(on)nav.querySelector('a').focus({preventScroll:true});
  }
  menu.onclick=()=>menuState(!nav.classList.contains('open'));
  document.addEventListener('click',e=>{if(!e.target.closest('.menu'))menuState(false)});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){menuState(false);menu.focus()}});
  mast.addEventListener('focusout',e=>{if(!mast.contains(e.relatedTarget))menuState(false)});
  const grade=$('#grade');
  const colour=photo.cloneNode();
  colour.className='colour-pass';colour.alt='';photo.after(colour);
  // Before the pinned layout settles, even lazy gallery pictures can be
  // considered nearby. Give the first shot the network until it is drawn
  // or the visitor starts navigating. Keep direct links immediate.
  let laterTimer;
  function loadLater(){
    clearTimeout(laterTimer);
    removeEventListener('camera-ready',loadLater);
    removeEventListener('scroll',loadLater);
    for(const img of grid.querySelectorAll('img[data-src]')){
      img.src=img.dataset.src;delete img.dataset.src;
    }
    photo.src=colour.src=data.portrait.src;
  }
  if(scrollY>0||(location.hash&&location.hash!=='#top')||motion.matches)loadLater();
  else{
    addEventListener('camera-ready',loadLater,{once:true});
    addEventListener('scroll',loadLater,{once:true,passive:true});
    laterTimer=setTimeout(loadLater,3200);
  }
  const print=$('.portrait');
  let manualGrade=false;
  const paintGrade=(wipe=false)=>{
    print.classList.toggle('wipe',wipe);
    print.style.setProperty('--desat',wipe?1:1-grade.value/100);
    print.style.setProperty('--split',grade.value+'%');
    grade.style.setProperty('--value',grade.value+'%');
  };
  window.gradePrint=(v)=>{
    if(manualGrade)return;
    const position=Math.round(v*100);
    if(position===Number(grade.value))return;
    grade.value=position;
    paintGrade(position>0&&position<100);
  };
  // A manual adjustment takes precedence over the automatic colour pass.
  grade.oninput=()=>{manualGrade=true;paintGrade()};
  grade.addEventListener('pointerdown',()=>{manualGrade=true});
  grade.addEventListener('focus',()=>{manualGrade=true});
  paintGrade();

  $('#year').textContent=new Date().getFullYear();
  $('#enquire').onclick=()=>$('#contact-dialog').showModal();
  const email=$('.email').textContent;
  let messageTimer;
  $('.copy').onclick=async()=>{
    const feedback=$('#copy-result');
    try{await navigator.clipboard.writeText(email); feedback.textContent='Copied'}
    catch{
      const r=document.createRange();r.selectNodeContents($('.email'));
      const sel=window.getSelection();sel.removeAllRanges();sel.addRange(r);
      feedback.textContent='Selected';
    }
    clearTimeout(messageTimer);messageTimer=setTimeout(()=>feedback.textContent='',2400);
  };
  $('#contact-form').addEventListener('submit',e=>{
    e.preventDefault();
    const fields=new FormData(e.currentTarget);
    const body=`Name: ${fields.get('name')}\nEmail: ${fields.get('email')}\nCompany: ${fields.get('company')||'—'}\n\n${fields.get('message')}`;
    location.href='mailto:'+email+'?subject='+encodeURIComponent('Portfolio enquiry from '+fields.get('name'))+'&body='+encodeURIComponent(body);
    $('#form-status').textContent='Send the draft in your email app. If it didn’t open, email '+email+' directly.';
  });

  let take=1, clap=null;
  const slate=$('.slate'), arm=$('.upper'),code=$('.slate-code');
  slate.onclick=()=>{
    if(clap && clap.playState!=="finished")return;
    const showTake=()=>{
      take=take%99+1; $('.take').textContent=pad(take);
      code.textContent='00:00:'+pad(Math.floor(take/25))+':'+pad(take%25);
    };
    if(motion.matches){showTake();return}
    const open=getComputedStyle(arm).transform;
    clap=arm.animate([{transform:open},{transform:'translateZ(6px) rotate(0deg)',offset:.24},{transform:'translateZ(6px) rotate(-3deg)',offset:.31},{transform:'translateZ(6px) rotate(0deg)',offset:.38},{transform:'translateZ(6px) rotate(0deg)',offset:.58},{transform:open}],{duration:880,easing:'linear'});
    setTimeout(showTake,212);
    $('.slate-face').animate([{filter:'brightness(1)'},{filter:'brightness(1.45)'},{filter:'brightness(1)'}],{delay:210,duration:200});
  };
  // Both rotations are tied to the physical pointer or scroll position.
  function follow(el,surface,degrees) {
    let x=0,y=0,tx=0,ty=0,frame=0,last=0;
    function update(now){
      const f=1-Math.exp(-Math.min(48,last?now-last:16)/63);
      last=now;
      if(!fine.matches||motion.matches){x=y=tx=ty=0}
      x+=(tx-x)*f;y+=(ty-y)*f;
      const done=Math.abs(tx-x)+Math.abs(ty-y)<.0005;
      if(done){x=tx;y=ty;last=0}
      surface.style.setProperty('--ry',(x*degrees).toFixed(3)+'deg');
      surface.style.setProperty('--rx',(-y*degrees).toFixed(3)+'deg');
      surface.style.setProperty('--shine',(50+x*100).toFixed(2)+'%');
      frame=done?0:requestAnimationFrame(update);
    }
    const request=()=>{if(!frame)frame=requestAnimationFrame(update)};
    el.addEventListener('pointermove',e=>{
      if(!fine.matches||motion.matches||e.pointerType==='touch')return;
      const r=el.getBoundingClientRect();
      tx=(e.clientX-r.left)/r.width-.5;ty=(e.clientY-r.top)/r.height-.5;request();
    },{passive:true});
    el.addEventListener('pointerleave',()=>{tx=ty=0;request()});
  }
  follow(slate,slate,30);
  $$('.project-button').forEach(btn=>follow(btn,btn,13));
  $$('.experience-row').forEach(row=>follow(row,row,20));
  const projects=$$('.project');
  const items=[...projects,...$$('.rig,.slate-wrap,.client-rail')];
  const links=$$('.mast a[href^="#"]');
  const sections=$$('#work,#brands,#about,#experience,#contact');
  const position=$('.mast .position');
  const clamp=n=>Math.min(1,Math.max(0,n));
  let raf=0,metrics,activeId,lastDraw;
  // A chapter's natural position is constant between layout changes. Avoid
  // forcing style and layout between every card and every navigation update.
  function measurePortfolio(){
    const box=el=>{
      let x=0,y=0;
      for(let node=el;node;node=node.offsetParent){x+=node.offsetLeft;y+=node.offsetTop}
      return {el,x,y,w:el.offsetWidth,h:el.offsetHeight};
    };
    const vh=innerHeight;
    metrics={vh,vw:innerWidth,bar:position.clientWidth,
      range:Math.max(1,document.documentElement.scrollHeight-vh),
      chapters:sections.map(box),boxes:items.map(box)};
    lastDraw=undefined;
  }
  function draw(){
    raf=0;
    if(!metrics)measurePortfolio();
    const y=window.scrollY;
    if(lastDraw===y)return;
    lastDraw=y;
    const {vw,vh,bar,range,chapters,boxes}=metrics;
    const camera=window.sequence;
    const arc=camera?.active&&!grid.classList.contains('list');
    if(mast.classList.contains('compact')!==(y>48))mast.classList.toggle('compact',y>48);
    const fraction=clamp(y/range);
    position.style.setProperty('--page',fraction.toFixed(5));
    position.style.setProperty('--dot',Math.max(4,Math.min(bar-4,bar*fraction)).toFixed(2)+'px');
    let id='';
    for(const c of chapters)if(c.y-y<vh*.45)id=c.el.id;
    if(activeId!==id){
      activeId=id;
      for(const a of links){
        if(a.hash==='#'+id)a.setAttribute('aria-current','location');
        else a.removeAttribute('aria-current');
      }
    }
    if(camera?.active&&y<camera.handoff*.742)return;
    for(const {el,x,y:top,w,h} of boxes){
      if(!h)continue;
      const item=projects.includes(el);
      if(camera?.active&&(!arc&&item||!item&&!el.classList.contains('rig')))continue;
      const t=top-y,b=t+h;
      if(b<-110||t>vh+110)continue;
      if(arc&&item){
        const radius=Math.min(vh*.42,h*.83);
        const below=camera.ramp(vh-radius,vh+12,t);
        const above=1-camera.ramp(-h*.8,Math.min(108,vh*.12),t);
        const depth=below+above, side=(x+w*.5)/vw-.5;
        camera.set(el,'--roll-away',above-below);
        camera.set(el,'--bank',side*depth);
        camera.set(el,'--recede',depth);
        if(el!==projects[0])camera.set(el,'--caption-in',camera.ease(vh+Math.min(105,.31*h),vh-8,b));
        continue;
      }
      const enter=motion.matches?0:Math.pow(1-clamp((vh-t)/Math.min(vh*.5,h)),2);
      const center=motion.matches?0:clamp((vh-t)/(vh+h))-.5;
      if(!camera?.active)el.style.setProperty('--enter',enter.toFixed(4));
      el.style.setProperty('--center',center.toFixed(4));
    }
  }
  window.drawPortfolio=draw;
  window.measurePortfolio=()=>{measurePortfolio();draw()};
  function request(){if(!raf)raf=requestAnimationFrame(draw)}
  window.addEventListener('scroll',request,{passive:true});
  // With the camera disabled, keep a usable static layout as well.
  const refresh=()=>{if(!window.sequence){metrics=null;request()}};
  window.addEventListener('resize',refresh);
  motion.addEventListener('change',refresh);
  document.fonts.ready.then(refresh);
  addEventListener('DOMContentLoaded',refresh,{once:true});
})();
