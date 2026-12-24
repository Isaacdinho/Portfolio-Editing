// Components shared by the optional After Hours experiences.
export const avatar='assets/images/isaac-pixel.png';
export const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
export function el(tag,cls='',text){
  const n=document.createElement(tag);
  n.className=cls;
  if(text!==undefined)n.textContent=text;
  return n;
}
export function button(text,fn,cls=''){
  const b=el('button',cls,text);
  b.type='button';b.addEventListener('click',fn);
  return b;
}
const paths={
  close:'M6 6l12 12M18 6 6 18',arrow:'M4 12h16m-7-7 7 7-7 7',tick:'M4 12l5 5L20 6',
  play:'M7 4l13 8-13 8z',pause:'M8 5v14M16 5v14',again:'M4 11a8 8 0 1 1 1 5M4 5v6h6',
  film:'M3 4h18v16H3zM7 4v16M17 4v16M3 8h4m10 0h4M3 12h18M3 16h4m10 0h4',
  chess:'M5 17c0-4 5-4 6-8l-6 3-2-3 6-5 1-2 4 3c5 3 4 8 5 12zM6 20h13M9 7h.3',
  disk:'M4 3h12l4 4v14H4zM8 3v6h7V3M8 21v-8h8v8',
  ball:'M12 2a10 10 0 1 0 .01 0M12 8l4 3-1.5 5h-5L8 11zM12 2v6M8 11 2 9m14 2 6-2M9 16l-3 4m9-4 3 4',
  quiz:'M9 9a3.15 3.15 0 1 1 5 2.4c-1.5.8-2 1.45-2 2.65M12 17h.01M12 2a10 10 0 1 0 .01 0',
  map:'M3 6 9 3l6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  tv:'M3 6h18v13H3zM8 2l4 4 4-4M5 21h14m-3-11v.5m0 4v.5',
  spark:'M12 2c1 7 3 9 10 10-7 1-9 3-10 10-1-7-3-9-10-10 7-1 9-3 10-10Z',
  back:'M20 12H4m7-7-7 7 7 7',expand:'M3 9V4h6m6 0h6v5m0 6v5h-6m-6 0H3v-5',
  next:'M6 5l10 7-10 7zM19 5v14',previous:'M18 5 8 12l10 7zM5 5v14',
  edit:'M4 6h6v5H4zM13 6h7v5h-7zM4 15h16M7 19h11M12 3v18'
};
export function icon(name){
  const n=document.createElementNS('http://www.w3.org/2000/svg','svg');
  n.setAttribute('viewBox','0 0 24 24');n.setAttribute('aria-hidden','true');
  n.innerHTML='<path d="'+paths[name]+'" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"/>';
  return n;
}
export function action(text,fn,kind='arrow',cls='primary'){
  const b=button(text,fn,cls);b.append(icon(kind));return b;
}
export function shell(title,onClose,extra=''){
  const focus=document.activeElement,y=scrollY,root=document.documentElement;
  const overflow=root.style.overflow,controller=new AbortController();
  const cleanup=[],d=el('dialog','secret-shell '+extra);
  d.setAttribute('aria-label',title);
  const header=el('header','secret-header'),word=el('div','secret-wordmark');
  const logo=document.querySelector('.identity svg').cloneNode(true);
  logo.setAttribute('aria-hidden','true');
  word.append(logo,el('span','','After Hours'));
  const count=el('div','secret-tally');
  const progress=()=>{
    const saved=window.secrets.unlocked();
    const meter=el('div','tally-strip');
    meter.setAttribute('aria-hidden','true');
    for(let i=0;i<window.secrets.total();i++)meter.append(el('i',i<saved.length?'on':''));
    count.replaceChildren(meter,el('span','',saved.length+' of '+window.secrets.total()+' found'));
  };
  progress();
  window.addEventListener('icb-discovery',progress,{signal:controller.signal});
  const end=action('Back to portfolio',()=>close(),'close','secret-exit');
  end.setAttribute('aria-label','Back to portfolio');
  header.append(word,count,end);
  const body=el('div','secret-body');
  d.append(header,body);
  document.body.append(d);
  root.style.overflow='hidden';
  d.showModal();end.focus({preventScroll:true});
  const videos=[...document.querySelectorAll('video')].filter(v=>!v.paused);
  videos.forEach(v=>v.pause());
  let leaving=false,done;
  function close(){
    if(leaving)return done;
    leaving=true;controller.abort();
    for(const fn of cleanup)try{fn()}catch(err){console.warn('Could not release game state',err)}
    const finish=()=>{
      d.close();d.remove();root.style.overflow=overflow;
      if(Math.abs(scrollY-y)>.5)window.scrollTo({top:y,behavior:'instant'});
      focus?.focus({preventScroll:true});
      videos.forEach(v=>v.play().catch(()=>{}));
      onClose?.();
    };
    if(reduced()){finish();return Promise.resolve()}
    d.classList.add('leaving');d.inert=true;
    return done=d.animate([{opacity:1},{opacity:0,transform:'translateY(9px) scale(.989)'}],
      {duration:188,easing:'cubic-bezier(.48,0,.55,1)',fill:'forwards'}).finished.then(finish,finish);
  }
  d.addEventListener('cancel',e=>{e.preventDefault();close()});
  return {d,body,close,cleanup,header,signal:controller.signal};
}
