import {Chess} from './vendor/chess.js';
import {shell,el,button,avatar,action,reduced} from './secret-ui.js?v=40';

const names={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
const shapes={
  p:'<path d="M11 23C11 17 15 17 15 14A5.4 5.4 0 1 1 21 14C21 17 25 17 25 23Z"/>',
  r:'<path d="M9 11V4H13V8H16V4H20V8H23V4H27V11L24 14 25 24H11L12 14Z"/><path d="M12 14H24"/>',
  b:'<circle cx="18" cy="4" r="1.8"/><path d="M18 6C6 15 11 17 14 20L12 24H24L22 20C26 16 29 15 18 6Z"/><path d="M21.7 9 17 15M14 20H22"/>',
  n:'<path d="M10 24Q9 21 14 18Q18 16 17 12L10 17Q6 16 6 13L12 6 11 3 17 5C26 5 26 16 27 24Z"/><path d="M15 8.5 14.4 9M17 5Q24 9 23 19"/>',
  q:'<path d="M6 9L12 15 12 7 18 15 24 7 24 15 30 9 24 23H12Z"/><circle cx="6" cy="8" r="1.7"/><circle cx="12" cy="6" r="1.7"/><circle cx="24" cy="6" r="1.7"/><circle cx="30" cy="8" r="1.7"/><path d="M11 20H25"/>',
  k:'<path d="M18 2V10M15 5H21"/><path d="M18 11C9 3 4 12 10 17L13 24H23L26 17C32 12 27 3 18 11Z"/><path d="M18 11V18M11 19Q18 17 25 19"/>'
};
function pieceArt(side,type){
 const n=document.createElementNS('http://www.w3.org/2000/svg','svg');
 n.setAttribute('viewBox','0 0 36 36');n.setAttribute('aria-hidden','true');
 n.setAttribute('class','chess-piece '+(side==='w'?'white':'black'));
 n.innerHTML='<g stroke-linecap="round" stroke-linejoin="round">'+shapes[type]+'<path d="M11 23H25L27 26V28H9V26Z"/><path d="M8 28H28L29 31H7Z"/></g>';
 return n;
}

export function open(onClose){
 const ui=shell('Chess against Isaac',onClose,'chess-shell');
 const {signal}=ui;
 const game=new Chess(),layout=el('section','chess-layout');
 const left=el('div','chess-play'),right=el('div','chess-panel');
 const board=el('div','chess-board');
 board.setAttribute('role','group');board.setAttribute('aria-label','Chess board. Move with arrow keys, then press Enter to select a square.');
 const header=el('div','player-row'),footer=el('div','player-row');
 const photo=el('img','pixel-avatar');photo.src=avatar;photo.alt='';
 const blackClock=el('span','clock'),whiteClock=el('span','clock');
 header.append(photo,el('strong','','Isaac'),el('span','side-name','Black'),blackClock);
 footer.append(pieceArt('w','k'),el('strong','','You'),el('span','side-name','White'),whiteClock);
 left.append(header,board,footer);
 const status=el('p','secret-live','Your move.'),promotion=el('div','promotion');
 status.setAttribute('role','status');
 const log=el('ol','chess-history');
 log.setAttribute('aria-label','Move history');
 const captures=el('div','captures'),options=el('div','secret-actions');
 const restart=action('New game',reset,'again','');
 const resign=button('Resign',()=>{
   if(ended)return;
   if(!resign.classList.contains('confirm')){
     resign.classList.add('confirm');resign.textContent='Confirm resignation';
     confirmation=setTimeout(disarm,3000);return;
   }
   finish('You resigned. Isaac wins.');render();
 });
 const undo=button('Undo',undoPair);
 options.append(restart,undo,resign);
 right.append(el('p','secret-kicker','Ten-minute chess'),el('h1','','Play Isaac'),el('p','secret-muted','Play White against Isaac’s bot. Tap a piece to see its moves or drag it to a square.'),status,promotion,captures,log,options);
 layout.append(left,right);ui.body.append(layout);
 let worker,selected=null,pending=null,lastMove=null,ended=false,thinking=false,job=0;
 let drag=null,skipClick=false,confirmation,waiting,clock=[600,600],last=performance.now(),started=false;
 let cursor=52;
 const cells=[],timeHistory=[];
 function disarm(){clearTimeout(confirmation);resign.classList.remove('confirm');resign.textContent='Resign'}
 function stopBot(){job++;clearTimeout(waiting);worker?.terminate();worker=null;thinking=false}
 function reply(move,id){
   if(signal.aborted||ended||job!==id||!thinking||game.turn()!=='b')return;
   updateClock();if(ended)return;
   const legal=game.moves();
   thinking=false;
   lastMove=game.move(legal.includes(move)?move:legal[0]);
   last=performance.now();checkResult();render(lastMove);
 }
 function botMove(){
   thinking=true;
   const id=++job;
   waiting=setTimeout(()=>{
     if(signal.aborted||job!==id||ended)return;
     try{
       if(!worker){
         worker=new Worker(new URL('./chess-ai.js?v=40',import.meta.url),{type:'module'});
         worker.onmessage=e=>reply(e.data.move,e.data.id);
         worker.onerror=()=>{worker?.terminate();worker=null;reply(null,job)};
       }
       worker.postMessage({id,fen:game.fen()});
     }catch{reply(null,id)}
   },340+Math.random()*210);
 }
 function finish(text){
   stopBot();disarm();ended=true;pending=selected=null;
   promotion.replaceChildren();status.textContent=text;
 }
 function checkResult(){
   if(game.isCheckmate())finish(game.turn()==='w'?'Checkmate. Isaac wins.':'Checkmate. You win!');
   else if(game.isDraw())finish(game.isStalemate()?'Draw by stalemate.':game.isThreefoldRepetition()?'Draw by repetition.':game.isInsufficientMaterial()?'Draw by insufficient material.':'Draw by the fifty-move rule.');
   else status.textContent=(game.isCheck()?'Check. ':'')+(game.turn()==='w'?'Your move.':'Isaac is thinking…');
 }
 const files='abcdefgh';
 const toIndex=s=>(8-Number(s[1]))*8+files.indexOf(s[0]);
 for(let i=0;i<64;i++){
   const rank=8-Math.floor(i/8),file=files[i%8],sq=file+rank;
   const b=button('',()=>{if(!skipClick)pick(sq)},'square');
   b.dataset.square=sq;b.tabIndex=i===cursor?0:-1;
   if((rank+i%8)%2)b.classList.add('dark');
   if(rank===1)b.dataset.file=file;
   if(i%8===0)b.dataset.rank=rank;
   cells.push(b);board.append(b);
 }
 function focusSquare(i,focus){
   cells[cursor].tabIndex=-1;cursor=i;cells[cursor].tabIndex=0;
   if(focus)cells[cursor].focus({preventScroll:true});
 }
 board.addEventListener('keydown',e=>{
   const dir={ArrowLeft:-1,ArrowRight:1,ArrowUp:-8,ArrowDown:8}[e.key];
   if(!dir)return;
   e.preventDefault();
   if((dir===1&&cursor%8===7)||(dir===-1&&cursor%8===0))return;
   focusSquare(Math.min(63,Math.max(0,cursor+dir)),true);
 });
 function render(animated){
   const legal=selected&&!ended?game.moves({square:selected,verbose:true}):[];
   const check=game.isCheck();
   for(const b of cells){
     const sq=b.dataset.square,p=game.get(sq),valid=legal.some(m=>m.to===sq);
     b.classList.toggle('selected',sq===selected);
     b.classList.toggle('last',!!lastMove&&[lastMove.from,lastMove.to].includes(sq));
     b.classList.toggle('legal',valid);
     b.classList.toggle('capture',valid&&!!p);
     b.classList.toggle('check',p?.type==='k'&&p.color===game.turn()&&check);
     b.setAttribute('aria-pressed',String(sq===selected));
     b.setAttribute('aria-label',sq+(p?' '+(p.color==='w'?'White ':'Black ')+names[p.type]:' empty')+(valid?', legal move':''));
     const tag=p?p.color+p.type:'';
     if(b.dataset.piece===tag)continue;
     b.dataset.piece=tag;b.replaceChildren();
     if(!p)continue;
     const svg=pieceArt(p.color,p.type);b.append(svg);
     if(animated?.to===sq&&!reduced()){
       const from=cells[toIndex(animated.from)];
       svg.animate([{transform:'translate('+(from.offsetLeft-b.offsetLeft)+'px,'+(from.offsetTop-b.offsetTop)+'px)'},{transform:'none'}],
         {duration:230,easing:'cubic-bezier(.25,.75,.24,1)'});
     }
   }
   const moves=game.history({verbose:true});
   captures.replaceChildren(el('span','','Captured'));
   const pieces=el('div');
   for(const move of moves)if(move.captured)pieces.append(pieceArt(move.color==='w'?'b':'w',move.captured));
   if(!pieces.childElementCount)pieces.textContent='—';
   captures.append(pieces);
   log.replaceChildren();
   if(!moves.length)log.append(el('li','empty','Moves will appear here.'));
   for(let i=0;i<moves.length;i+=2){
     const row=el('li');
     row.append(el('span','',i/2+1+'.'),el('strong','',moves[i].san),el('strong','',moves[i+1]?.san||''));
     log.append(row);
   }
   log.scrollTop=log.scrollHeight;
   undo.disabled=!moves.length||!!pending;
   resign.disabled=ended;header.classList.toggle('active',!ended&&game.turn()==='b');footer.classList.toggle('active',!ended&&game.turn()==='w');
 }
 function pick(square,dropped=false){
   if(ended||thinking||pending||game.turn()!=='w')return;
   disarm();focusSquare(toIndex(square),false);
   if(selected){
     const move=game.moves({square:selected,verbose:true}).find(m=>m.to===square);
     if(move){
       if(move.promotion){
         pending={from:selected,to:square};undo.disabled=true;
         promotion.replaceChildren(el('span','','Promote to'));
         for(const type of ['q','r','b','n']){
           const choice=button('',()=>{
             const next={...pending,promotion:type};
             pending=null;promotion.replaceChildren();play(next,false);
             focusSquare(toIndex(next.to),true);
           });
           choice.setAttribute('aria-label','Promote to '+names[type]);choice.append(pieceArt('w',type));promotion.append(choice);
         }
         promotion.querySelector('button').focus();return;
       }
       play({from:selected,to:square},dropped);return;
     }
   }
   selected=selected!==square&&game.get(square)?.color==='w'?square:null;render();
 }
 function play(move,dropped){
   updateClock();if(ended)return;
   timeHistory.push([...clock]);
   lastMove=game.move(move);selected=null;started=true;last=performance.now();
   checkResult();render(dropped?null:lastMove);
   if(!ended)botMove();
 }

 board.addEventListener('pointerdown',e=>{
   const b=e.target.closest('[data-square]');
   if(!b||!e.isPrimary||e.button!==0||game.get(b.dataset.square)?.color!=='w'||thinking||ended||pending)return;
   drag={b,id:e.pointerId,from:b.dataset.square,x:e.clientX,y:e.clientY};
 });
 function cancelDrag(){
   if(!drag)return;
   drag.ghost?.remove();drag.b.classList.remove('dragging');drag.hover?.classList.remove('target');drag=null;
 }
 window.addEventListener('pointermove',e=>{
   if(!drag||e.pointerId!==drag.id||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7&&!drag.ghost)return;
   if(!drag.ghost){
     selected=drag.from;render();drag.b.classList.add('dragging');
     const ghost=drag.b.querySelector('svg').cloneNode(true);
     ghost.classList.add('piece-ghost');ghost.style.width=drag.b.offsetWidth*.94+'px';
     ui.d.append(ghost);drag.ghost=ghost;
   }
   drag.ghost.style.left=e.clientX+'px';drag.ghost.style.top=e.clientY+'px';
   const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('.square');
   if(target!==drag.hover){drag.hover?.classList.remove('target');drag.hover=target;target?.classList.add('target')}
 },{signal,passive:true});
 window.addEventListener('pointerup',e=>{
   if(!drag||drag.id!==e.pointerId)return;
   const moved=!!drag.ghost;
   cancelDrag();
   if(!moved)return;
   skipClick=true;setTimeout(()=>skipClick=false,0);
   const square=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-square]')?.dataset.square;
   if(square)pick(square,true);else render();
 },{signal});
 window.addEventListener('pointercancel',cancelDrag,{signal});
 window.addEventListener('blur',cancelDrag,{signal});
 function undoPair(){
   if(!timeHistory.length||pending)return;
   stopBot();cancelDrag();disarm();
   if(game.turn()==='w')game.undo();
   game.undo();clock=timeHistory.pop();selected=null;ended=false;
   lastMove=game.history({verbose:true}).at(-1)||null;
   last=performance.now();started=!!lastMove;checkResult();updateClock();render();
 }
 function reset(){
   stopBot();cancelDrag();disarm();game.reset();timeHistory.length=0;
   selected=pending=lastMove=null;ended=started=false;clock=[600,600];last=performance.now();
   promotion.replaceChildren();checkResult();focusSquare(52,false);render();updateClock();
 }
 function updateClock(){
   const now=performance.now();
   if(started&&!ended&&!document.hidden){
     const i=game.turn()==='w'?0:1;
     clock[i]=Math.max(0,clock[i]-(now-last)/1000);
     if(!clock[i]){
       const other=i===0?'b':'w';
       const canMate=game.board().flat().some(p=>p&&p.color===other&&p.type!=='k');
       finish(!canMate?'Draw on time. The opponent has only a king.':i===0?'Time’s up. Isaac wins.':'Isaac ran out of time. You win!');
       cancelDrag();render();
     }
   }
   last=now;
   const fmt=t=>[Math.floor(Math.ceil(t)/60),Math.ceil(t)%60].map(v=>String(v).padStart(2,'0')).join(':');
   [whiteClock,blackClock].forEach((c,i)=>{const value=fmt(clock[i]);if(c.textContent!==value)c.textContent=value});
 }
 const interval=setInterval(updateClock,200);
 document.addEventListener('visibilitychange',()=>{last=performance.now()},{signal});
 ui.cleanup.push(()=>{stopBot();cancelDrag();disarm();clearInterval(interval)});
 render();updateClock();
}
