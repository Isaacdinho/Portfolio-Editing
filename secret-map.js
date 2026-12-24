import {shell,el,button,icon,action} from './secret-ui.js?v=40';

// Discoveries stay private to this browser. Only found activities can be replayed.
const clues=[
 ['editor','edit','The cutting room','A signature at the top can open a whole editing suite.','Tap the initials five times in quick succession.'],
 ['chess','chess','Your move','There’s a second Isaac behind the photograph.','Tap the portrait in About three times. You play White.'],
 ['quiz','quiz','The small print','Who really owns the last line on the page?','Try the copyright symbol at the bottom. Eight right answers unlock a bonus round.'],
 ['runner','disk','The long night','Even the little counter at the end has a job to finish.','Tap the number of secrets you’ve found to start an export.'],
 ['penalty','ball','Under the lights','The third chapter is home to a very different kind of shoot.','Tap the number beside Experience twice. You get five kicks.'],
 ['retro','tv','The old signal','An arcade code changes the whole screen.','Up twice, down twice, left and right twice, then B and A. Use the controls below or type it on the site.']
];
export function open(onClose){
 const ui=shell('After Hours clue map',onClose,'map-shell');
 const wrap=el('section','secret-map'),summary=el('div','map-summary'),trail=el('div','map-trail');
 const found=window.secrets.unlocked(),complete=clues.slice(0,5).every(([id])=>found.includes(id));
 summary.append(el('p','secret-kicker','After Hours'),el('h1','','The clue map'),
   el('p','secret-muted',complete?'You found all six secrets, including this map. Play them again or look for the two bonuses.':'This map counts as a discovery. Find the other five in the portfolio, then come back to replay them.'),
   action('Back to the hunt',ui.close,'arrow'));
 wrap.append(summary,trail);ui.body.append(wrap);
 let active=null;
 function toggleNote(card,hint,b){
   if(active&&active.card!==card){active.hint.hidden=true;active.b.setAttribute('aria-expanded','false')}
   hint.hidden=!hint.hidden;b.setAttribute('aria-expanded',String(!hint.hidden));
   active=hint.hidden?null:{card,hint,b};
   if(!hint.hidden&&card.getBoundingClientRect().bottom>innerHeight-12)card.scrollIntoView({block:'nearest'});
 }
 for(const [id,glyph,title,question,clue] of clues){
   const won=found.includes(id),card=el('article','map-note'+(won?' found':''));
   const stamp=el('div','map-stamp');stamp.append(icon(glyph));
   const info=el('div','map-info'),name=el('h2','',title);
   if(won){const check=icon('tick');check.setAttribute('class','map-tick');name.append(check)}
   info.append(name,el('p','secret-muted',won?replayName(id):question));
   const hint=el('div','map-hint');hint.hidden=true;hint.id='clue-'+id;hint.append(el('p','',clue));
   const open=action(won?'Replay':'Hint',async()=>{
     if(won){await ui.close();window.secrets.open(id)}
     else toggleNote(card,hint,open);
   },won?'play':'arrow','map-open');
   open.setAttribute('aria-label',(won?'Replay ':'Hint for ')+title);
   if(!won){open.setAttribute('aria-controls',hint.id);open.setAttribute('aria-expanded','false')}
   if(id==='retro'){
     name.append(el('small','','Bonus'));
     const pad=el('div','signal-pad'),feedback=el('span','');
     feedback.setAttribute('role','status');
     const code=['↑','↑','↓','↓','←','→','←','→','B','A'];let moves=[];
     for(const [key,label] of [['↑','Up'],['↓','Down'],['←','Left'],['→','Right'],['B','B'],['A','A']]){
       const control=button(key,async()=>{
         moves.push(key);
         while(moves.length&&!moves.every((v,i)=>v===code[i]))moves.shift();
         feedback.textContent=moves.length?moves.join(' '):'Try again';
         if(moves.length===code.length){pad.inert=true;await ui.close();window.toggleRetro?.()}
       });
       control.setAttribute('aria-label',label);pad.append(control);
     }
     hint.append(pad,feedback);
   }
   card.append(stamp,info,open,hint);trail.append(card);
 }
 function replayName(id){
   return {editor:'Explore the editing timeline.',chess:'Play a ten-minute game against Isaac.',quiz:'Get all eight right for the bonus round.',runner:'Keep the export running.',penalty:'Beat Isaac at Fratton Park.'}[id];
 }
}
