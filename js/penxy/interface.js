(function(){
'use strict';
const M=GoghosBattleLab,$=id=>document.getElementById(id),stage=$('battle-stage'),dialog=$('battle-dialog');
if(new URLSearchParams(location.search).get('from')==='menu'){
 const back=document.querySelector('.lab-back');back.href='index.html';back.innerHTML='<span class="rotulo-voltar"><span class="seta-voltar" aria-hidden="true">←</span> Menu</span>';
}
let state=M.create(),selected=null,busy=false,aiTimer=null,finishTimer=null,generation=0,dialogKind='',manualPause=false,hiddenPause=false;
let activeAction=null;
const music=GOGHOS.Soundtrack;
music.init();
const FX=window.PenxyFX, ZFX=window.ZzusFX;
const mikeFx=GoghosFx.forName('Mike'),knightFx=GoghosFx.forName('Cavaleiro'), knightIntroduced=new WeakSet();
const canvasReady=!!document.createElement('canvas').getContext('2d');
const auras=new Map(),celestialAuras=new Map(),oniAuras=new Map(),endrikAuras=new Map(),sleepHosts=new Map(),stunHosts=new Map(),ultraHosts=new Map();
const cardElement=id=>stage.querySelector('[data-battle-card="'+id+'"]');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function fullEffects(){return !reduced&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&canvasReady;}
const cloaked=new Set();
function clearCloaks(){
 for(const card of cloaked)Efeitos.naMira.remover(card);
 cloaked.clear();
}
function syncCloak(card,character){
 const wanted=M.isCloaked(state,character)&&state.phase==='active'&&fullEffects();
 if(wanted&&!cloaked.has(card)){
  cloaked.add(card);
  Efeitos.naMira.ativar(card).catch(error=>console.warn('Camuflagem do Striker',error));
 }else if(!wanted&&cloaked.delete(card))Efeitos.naMira.remover(card);
}
const huntMarks=new Map();
const johnFx=window.JohnFX,guitars=new Map();
function johnAudio(){
 const {som,volume}=ArenaCardEffects.sound();johnFx.setVolume(volume);johnFx.mute(!som);
}
function clearGuitars(){guitars.clear();johnFx?.clear();}
function syncGuitars(){
 if(!johnFx||busy)return;
 const visible=fullEffects()&&state.phase==='active';
 for(const [id,mark] of guitars){
  const owner=state.cards.find(c=>c.id===id),target=state.cards.find(c=>c.id===owner?.link);
  if(visible&&owner?.hp&&target?.hp&&target.status.some(e=>e.type==='guitar'&&e.source===id)&&mark.active&&mark.target===cardElement(target.id)&&M.sameWorld(state,owner,target)&&M.sameWorld(state,M.current(state),target))continue;
  mark.remove();guitars.delete(id);
 }
 if(!visible)return;
 for(const owner of state.cards){
  if(owner.skill!=='guitar'||!owner.hp||!owner.link||guitars.has(owner.id))continue;
  const target=state.cards.find(c=>c.id===owner.link);
  if(!target?.hp||!target.status.some(e=>e.type==='guitar'&&e.source===owner.id)||!M.sameWorld(state,owner,target)||!M.sameWorld(state,M.current(state),target))continue;
  const from=cardElement(owner.id),to=cardElement(target.id);
  if(from&&to)guitars.set(owner.id,johnFx.mark(from,to));
 }
}
async function retrieveGuitar(id){
 const mark=guitars.get(id);
 if(!mark?.active)return false;
 guitars.delete(id);
 await mark.retrieve();
 return true;
}
// Dashow Only: vida de cada forma quando ela foi para a reserva (para mostrar o que recuperou ao voltar).
const dashowRest=new Map();
// Arte da carta do WOHS (v0.74.0): a alma do Heart Attack e o fantasma da troca são recortados dela.
const wohsArt=(()=>{const face=M.deck.find(d=>d.secondForm)?.secondForm?.face;if(!face)return ()=>null;const img=new Image();img.src=face;return ()=>img.complete&&img.naturalWidth?img:null;})();
// Cópia da carta acima dela, representando a forma em reserva durante a troca (sai de cena ao fim da animação).
// Com o card do jogo (c), a cópia mostra a carta da forma que está na reserva (Dashow Only ⇄ WOHS).
function reserveCard(card,c){
 const r=card.getBoundingClientRect(),copy=card.cloneNode(true);
 if(c?.reserveForm){copy.innerHTML=ArenaArt.card({...c,...c.reserveForm,hp:c.reserveHp,secondForm:!c.secondForm,status:[]},true);delete copy.dataset.form;}
 copy.removeAttribute('data-battle-card');copy.removeAttribute('id');copy.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));
 copy.classList.remove('is-current','is-selected','tc-sel','tc-card');copy.setAttribute('aria-hidden','true');copy.tabIndex=-1;
 const top=r.top-r.height*.92>8?r.top-r.height*.92:r.top+r.height*.92;
 Object.assign(copy.style,{position:'fixed',left:r.left+'px',top:top+'px',width:r.width+'px',height:r.height+'px',margin:'0',zIndex:'60',pointerEvents:'none',transform:'none',translate:'none',filter:'brightness(.85) saturate(.8)'});
 document.body.append(copy);return copy;
}
// Ensaio (v0.72.0): simula o ataque numa cópia do estado guardando os sorteios do d6. O efeito mostra o resultado real
// (Magnum, Duelista, Heart Attack) e o ataque de verdade reutiliza os mesmos sorteios no impacto.
function rehearse(run){
 const real=Math.random,draws=[];
 let copy,result;
 try{copy=structuredClone(state);}catch(error){return null;}
 Math.random=()=>{const v=real();draws.push(v);return v;};
 try{result=run(copy);}catch(error){console.warn('Ensaio do ataque',error);return null;}
 finally{Math.random=real;}
 return {state:copy,result,replay(action){
  let i=0;Math.random=()=>i<draws.length?draws[i++]:real();
  try{return action();}finally{Math.random=real;}
 }};
}
// Dashow Only: aura clicável em volta da carta do jogador enquanto a troca de forma está disponível na vez dele.
let switchAura=null;
function stopSwitchAura(){switchAura?.handle.parar();switchAura=null;}
function syncSwitchAura(){
 const c=player(),ready=c?.skill==='switch'&&c.hp>0&&state.phase==='active'&&!state.paused&&!busy&&fullEffects()&&selectedSupport===null&&!isAutomatic()&&!!window.Efeitos?.trocaDisponivel;
 const choice=ready?playerChoices(c).find(o=>o.action==='switch'):null,card=choice&&cardElement(c.id);
 if(switchAura&&(switchAura.card!==card||switchAura.form!==c.secondForm))stopSwitchAura();
 if(!card||switchAura)return;
 const entry={card,form:c.secondForm};
 entry.handle=Efeitos.trocaDisponivel(card,{...ArenaCardEffects.sound(),entra:c.secondForm?'dashow':'wohs',onClique:event=>{
  event.preventDefault();event.stopPropagation();
  if(switchAura===entry)switchAura=null;
  const again=playerChoices(player()).find(o=>o.action==='switch');
  if(again)playChoice(player(),again);
 }});
 switchAura=entry;
}
// Som dos efeitos do Mike (v0.4.0) e do DD-X seguem as preferências de som da arena.
if(!GoghosFx.sound)GoghosFx.sound={get enabled(){return ArenaCardEffects.sound().som;},get volume(){return ArenaCardEffects.sound().volume;}};
function ddxAudio(){
 const {som,volume}=ArenaCardEffects.sound();DdxFX.setVolume(volume);DdxFX.mute(!som);
}
function seriesDamages(series,id){
 return series?.strikes.map(blow=>blow.recipient===id&&blow.damage>0?blow.damage:null);
}
function seriesLabel(series){
 return series.strikes.map(blow=>blow.parried?'Parry':blow.dodged?'Esquiva':blow.damage+' PV').join(' / ');
}
function draktarAudio(){
 const {som,volume}=ArenaCardEffects.sound();DraktarFX.setVolume(volume);DraktarFX.mute(!som);
}
function clearHunts(){
 for(const entry of huntMarks.values())entry.handle?.remove();
 huntMarks.clear();DraktarFX.clear();
}
function syncHunts(){
 for(const hunter of state.cards.filter(c=>c.skill==='hunt')){
  const old=huntMarks.get(hunter.id),wanted=hunter.hp&&state.phase==='active'&&fullEffects()?hunter.link:null;
  if(old?.id===wanted)continue;
  old?.handle?.remove();huntMarks.delete(hunter.id);
  if(!wanted)continue;
  const target=cardElement(wanted),entry={id:wanted};
  huntMarks.set(hunter.id,entry);draktarAudio();
  DraktarFX.hunt(cardElement(hunter.id),target,{from:old?.position}).then(handle=>{
   if(huntMarks.get(hunter.id)===entry)entry.handle=handle;
   else handle.remove();
  }).catch(error=>console.warn('Caça-Clisma',error));
 }
}
function resolveMove(action){
 const hunters=state.cards.filter(c=>c.hp&&c.skill==='hunt');
 const johns=state.cards.filter(c=>c.hp&&c.skill==='guitar');
 for(const mark of huntMarks.values()){
  const r=cardElement(mark.id)?.getBoundingClientRect();
  if(r?.width)mark.position={x:r.x,y:r.y,w:r.width,h:r.height};
 }
 const hero=state.cards.find(c=>c.skill==='protect'&&c.hp>0);
 const unicorn=state.cards.find(c=>c.skill==='celestial'&&c.hp>0);
 const oldLink=hero?.link;
 const move=M.resolveHits(state,action);
 move.johnDeaths=johns.filter(c=>!c.hp);
 move.johnHits=move.hits.filter(h=>h.damage>0&&johns.some(c=>c.id===h.recipient));
 move.guitarHits=move.hits.filter(h=>h.guitar);
 if(johnFx&&fullEffects())for(const c of move.johnDeaths)cardElement(c.id)?.classList.add('falling');
 move.draktarDeaths=hunters.filter(c=>!c.hp);
 move.draktarHits=move.hits.filter(h=>h.damage>0&&hunters.some(c=>c.id===h.recipient));
 if(fullEffects())for(const c of move.draktarDeaths)cardElement(c.id)?.classList.add('falling');
 if(unicorn){
  move.unicorn=unicorn;move.starHits=move.hits.filter(h=>h.recipient===unicorn.id&&h.damage>0);
  move.starFallen=unicorn.hp===0;
  if(move.starFallen&&fullEffects())cardElement(unicorn.id).classList.add('falling');
 }
 // Duelista: o atacante eliminado pelo saque continua à vista até o efeito do Sheriff terminar.
 if(fullEffects())for(const d of move.defenses)if(d.kind==='duel'&&d.drawn&&!state.cards.find(c=>c.id===d.source)?.hp)cardElement(d.source)?.classList.add('falling');
 move.reactions=move.hits.filter(hit=>hit.reaction);
 move.hypnosisHits=move.hits.filter(hit=>hit.hypnosis);
 move.oniBlocks=move.hits.filter(hit=>hit.oniBlocked);
 if(fullEffects())for(const id of move.oniDeaths)cardElement(id)?.classList.add('falling');
 // Endrik (v0.99.6): a carta dele e a de quem foi devorado continuam à vista até o Devorador terminar.
 if(fullEffects()&&window.Efeitos?.endrik)for(const x of move.sharks||[]){cardElement(x.endrik)?.classList.add('falling');if(x.devoured)cardElement(x.killer)?.classList.add('falling');}
 move.blocks=move.hits.filter(hit=>hit.armorBlocked);
 move.stoneExecutions=move.hits.filter(hit=>hit.stoneExecution);
 move.bookExecutions=move.hits.filter(hit=>hit.bookExecution);
 if(fullEffects())for(const hit of [...move.stoneExecutions,...move.bookExecutions]){
  if(!state.cards.find(c=>c.id===hit.recipient).hp)cardElement(hit.recipient)?.classList.add('falling');
 }
 // v1.12.0: quem cai pelo alfinete do Dabby continua à vista até o VODU chegar nele (presentVodu).
 if(fullEffects()&&window.Efeitos?.dabby)for(const v of move.vodu||[])if(v.defeated)cardElement(v.target)?.classList.add('falling');
 move.bookWarnings=move.hits.filter(hit=>hit.bookWarn);
 move.bookBackfires=move.hits.filter(hit=>hit.bookBackfire);
 if(fullEffects()){
  for(const hit of move.hits){
   ArenaCardEffects.pulse(hit,cardElement(hit.burn?hit.target:hit.recipient));
   if(hit.reaction){
    for(const id of [hit.recipient,hit.source]){
     if(!state.cards.find(c=>c.id===id).hp)cardElement(id).classList.add('falling');
    }
   }
  }
 }
 if(!hero)return move;
 move.hero=hero;
 move.received=move.hits.filter(h=>h.recipient===hero.id);
 move.fallen=!hero.hp;
 move.bound=hero.link&&hero.link!==oldLink;
 move.changed=move.fallen||hero.link!==oldLink||move.received.length>0;
 if(move.fallen&&fullEffects())cardElement(hero.id).classList.add('falling');
 return move;
}
// Barn (v0.87.0): os efeitos da Hipnose medem os pontos na camada sobre a arte pintada da carta.
if(window.Efeitos?.hipnose)Efeitos.hipnose.hostDe=el=>ArenaCardEffects.artHost(el);
// v0.88.0: os efeitos dos deuses também usam a camada da arte das cartas SVG.
for(const key of ['zeneerian','zedia'])if(window.Efeitos?.[key])Efeitos[key].hostDe=el=>ArenaCardEffects.artHost(el);
function effectOptions(signal){
 return {...ArenaCardEffects.sound(),signal,encerrar:()=>!fullEffects(),pausado:()=>state.paused||dialog.open||document.hidden};
}
function unicornAudio(){
 const {som,volume}=ArenaCardEffects.sound();UnicornFX.setVolume(volume);UnicornFX.mute(!som);
}
async function presentUnicorn(move,signal){
 if(!move.unicorn||!fullEffects()||signal.aborted)return;
 const card=cardElement(move.unicorn.id);
 unicornAudio();
 try{
  for(const hit of move.starHits){
   if(!await whenPlaying(signal))return;
   await UnicornFX.damage(card,hit.damage);
  }
  if(move.starFallen&&await whenPlaying(signal))await UnicornFX.death(card,{hide:false});
 }finally{if(!signal.aborted&&move.starFallen)card.classList.remove('falling');}
}
async function presentHeals(heals,signal){
 if(!heals.length||!fullEffects()||!await whenPlaying(signal))return;
 const byTarget=new Map();
 for(const heal of heals){
  const previous=byTarget.get(heal.target);
  byTarget.set(heal.target,{value:(previous?.value||0)+heal.value,source:previous?undefined:heal.source});
 }
 const options=effectOptions(signal);
 await Promise.all([...byTarget].map(([id,{value,source}])=>{
  const target=cardElement(id);
  if(!target||!state.cards.find(c=>c.id===id)?.hp)return;
  return Efeitos.cura(target,{...options,valor:value,origem:source?cardElement(source):null});
 }));
}
async function presentSouls(move,signal){
 if(!move?.soulsGained?.length||!fullEffects()||signal.aborted||!window.Efeitos?.almaTomada)return;
 for(const gain of move.soulsGained){
  const fonior=state.cards.find(card=>card.id===gain.id),source=cardElement(gain.id),fallen=gain.eliminatedId&&cardElement(gain.eliminatedId);
  if(!fonior?.hp||!source||!await whenPlaying(signal)||!fullEffects())continue;
  try{await Efeitos.almaTomada(source,fallen||{x:innerWidth/2,y:innerHeight/2},{...effectOptions(signal),cura:gain.life,dano:gain.attack,almas:gain.total,consumir:!!fallen});}
  catch(error){console.warn('Alma Tomada · Fonior',error);}
 }
}
// v1.12.0 · Dabby Edy: uma animação por par Dabby → marcado (somando os golpes do lance), depois da animação do ataque.
async function presentVodu(move,signal){
 const pairs=new Map();
 for(const v of move.vodu||[]){
  const key=v.source+'>'+v.target,p=pairs.get(key)||{...v,total:0,damage:0};
  p.total+=v.total;p.damage+=v.damage;p.defeated=p.defeated||v.defeated;if(v.from)p.from=v.from;pairs.set(key,p);
 }
 if(!pairs.size)return;
 if(move.visualDone)await Promise.race([move.visualDone,wait(4000)]);
 for(const v of pairs.values()){
  const dabby=cardElement(v.source),mark=cardElement(v.target);
  if(!dabby||!mark||!window.Efeitos?.dabby||!fullEffects()||!await whenPlaying(signal))continue;
  try{
   say('VODU · '+state.cards.find(c=>c.id===v.source)?.name+' → '+state.cards.find(c=>c.id===v.target)?.name+' −'+v.damage);
   await Efeitos.dabby.redirecionar(dabby,{...effectOptions(signal),dano:v.total,de:v.from?cardElement(v.from):null,alvo:mark});
   if(v.defeated){
    await Efeitos.dabby.soltar(mark,{...effectOptions(signal),dabby});
    if(!state.cards.find(c=>c.id===v.target)?.hp){mark.classList.add('falling');try{await FX.death(mark);}finally{mark.classList.remove('falling');}}
   }
  }catch(error){console.warn('VODU · Dabby Edy',error);}
 }
}
// A marca do alfinete acompanha o estado (rodada nova, Dabby fora, marcado caído, recarga da página).
function syncVodu(){
 const D=window.Efeitos?.dabby;if(!D)return;
 for(const c of state.cards){
  if(c.skill!=='vodu')continue;
  const el=cardElement(c.id);if(!el)continue;
  const mark=c.hp?state.cards.find(t=>t.hp&&t.status.some(e=>e.type==='vodu'&&e.source===c.id)):null,shown=D.marcado(el),want=mark?cardElement(mark.id):null;
  if(want&&shown!==want)D.marcar(el,want,{imediato:true,calmo:!fullEffects()});
  else if(!want&&shown)D.remover(shown);
 }
}
async function presentMarks(marks,signal){
 for(const mark of marks){
  if(mark.type==='hunt'||!fullEffects()||!await whenPlaying(signal))continue;
  const actor=state.cards.find(c=>c.id===mark.source),victim=state.cards.find(c=>c.id===mark.target);
  if(!actor?.hp||!victim?.hp)continue;
  if(!(mark.dado>3)&&!victim.status.some(e=>e.type===mark.type&&e.source===actor.id))continue;
  const source=cardElement(mark.source),target=cardElement(mark.target);
  if(mark.type==='stone')await Efeitos.estatua(source,target,{...effectOptions(signal),dado:mark.dado});
  else if(mark.type==='vodu'){if(window.Efeitos?.dabby)await Efeitos.dabby.vodu(source,target,effectOptions(signal));}
  else{
   const handle=await VaglarFX.curse(source,target,{persist:true});
   if(signal.aborted)handle.remove();else bookMarks.set(mark.source,handle);
  }
 }
}
async function showOpening(){
 const signal=lockAction();render();
 try{
  await presentMarks(state.openingMarks,signal);
  if(state.haunt&&fullEffects()){
   await FX.haunt.enter(cardElement(state.haunt.owner),cardElement(state.haunt.target),{signal});
   FX.haunt.setVisible(M.inHaunt(state,M.current(state)));
  }
 }
 catch(error){console.warn('Efeitos de entrada',error);}
 finally{finishAction(signal);}
}
function clearBookMarks(){
 for(const mark of bookMarks.values())mark.remove();
 bookMarks.clear();
}
const isContactDefense=defense=>defense.kind==='parry'||defense.kind==='dodge';
// Olho do personagem na arte (0,5 × 0,33 da moldura), convertido para a caixa do botão da carta: o brilho da Esquiva sai dali.
function eyeOf(card){
 const b=window.GoghosCardShape?.layoutBox(card),W=card.offsetWidth||1,H=card.offsetHeight||1;
 return b?[(b.left+b.width*.5)/W,(b.top+b.height*.33)/H]:[.5,.33];
}
// Defesa por contato (v1.0.0): enquanto o Parry ou a Esquiva tocam, a carta defendida não sofre o tremor, o recuo nem o clarão
// de dano que o efeito do atacante aplicaria — o golpe não entrou. As animações de dano já marcadas na carta são canceladas e
// as novas ficam vazias; os efeitos de defesa escrevem por setProperty e pelo Element.prototype.animate. No golpe único a
// proteção dura até o fim da animação do atacante; no fim, a carta fica como o efeito do atacante a deixaria (a limpeza
// dele), ou como estava antes do golpe.
const SHIELDED=['translate','rotate','scale','transform','filter'],shields=new Map(),dodgeRuns=new Map();
function shieldCard(card){
 let entry=shields.get(card);
 if(!entry){
  const st=card.style;
  // Sem transição durante a defesa: a carta tem transição de transform/filter e ela atrasaria cada quadro do efeito.
  entry={count:0,pending:{},base:SHIELDED.map(p=>[p,st.getPropertyValue(p),st.getPropertyPriority(p)]),transition:[st.getPropertyValue('transition'),st.getPropertyPriority('transition')]};
  st.setProperty('transition','none','important');
  for(const a of card.getAnimations?.()||[]){
   if(!(window.CSSAnimation&&a instanceof CSSAnimation)&&!(window.CSSTransition&&a instanceof CSSTransition))a.cancel();
  }
  for(const p of SHIELDED)Object.defineProperty(st,p,{configurable:true,get:()=>st.getPropertyValue(p),set:v=>{entry.pending[p]=String(v??'');}});
  Object.defineProperty(card,'animate',{configurable:true,writable:true,value:(frames,options)=>Element.prototype.animate.call(card,[],options)});
  shields.set(card,entry);
 }
 entry.count++;
 let released=false;
 return ()=>{
  if(released)return;
  released=true;
  if(--entry.count>0)return;
  shields.delete(card);
  const st=card.style;
  for(const [p,value,priority] of entry.base){
   delete st[p];
   if(p in entry.pending)st.setProperty(p,entry.pending[p]);else st.setProperty(p,value,priority);
  }
  st.setProperty('transition',...entry.transition);
  delete card.animate;
 };
}
// Parry e Esquiva tocam no instante em que o golpe chega (contato): o Fighter deflete; o Assassin some na sombra, a imagem
// que ficou é cortada ao meio e ele volta. Em golpes em sequência (rapido), cada golpe defendido tem a sua versão curta; se o
// golpe seguinte chega com a esquiva anterior ainda no ar, ela termina na hora e a nova começa no contato.
// until: a animação do ataque (golpe único); a proteção da carta só sai quando ela e a defesa terminam.
function showContactDefense(defense,signal,{label=true,rapido=false,until=null}={}){
 if(!fullEffects()||signal.aborted)return;
 const card=cardElement(defense.target),source=cardElement(defense.source);
 if(!card)return;
 let run;
 if(defense.kind==='parry'&&Efeitos.parry){
  const release=shieldCard(card);
  run=Promise.resolve(Efeitos.parry(card,source,{...effectOptions(signal),contato:true,rapido,rotulo:label?'ANULADO':false}));
  Promise.allSettled([run,until]).then(release);
  return run;
 }
 if(defense.kind==='dodge'&&Efeitos.esquiva){
  dodgeRuns.get(card)?.parar?.();
  const controle={},release=shieldCard(card);
  dodgeRuns.set(card,controle);
  run=Promise.resolve(Efeitos.esquiva(card,source,{...effectOptions(signal),contato:true,rapido,olho:eyeOf(card),rotulo:label?'ERROU':false,controle}))
   .finally(()=>{if(dodgeRuns.get(card)===controle)dodgeRuns.delete(card);});
  Promise.allSettled([run,until]).then(release);
  return run;
 }
 return FX.defense(card,source,defense.kind,{label});
}
function showSeriesDefense(series,index,actor,signal,label=true){
 const blow=series?.strikes[index];
 if(blow?.dodged||blow?.parried){
  return showContactDefense({kind:blow.dodged?'dodge':'parry',source:actor.id,target:blow.recipient},signal,{label,rapido:true});
 }
}
async function presentGuitars(move){
 if(!johnFx||!fullEffects()||!(move.guitarWeakening.length||move.guitarHits.length))return;
 johnAudio();
 await Promise.all([
  ...move.guitarWeakening.map(hit=>guitars.get(hit.source)?.weaken()),
  ...move.guitarHits.map(hit=>guitars.get(hit.source)?.tick({damage:hit.damage,number:hit.target===hit.recipient}))
 ]);
}
async function presentJohnDamage(move,signal){
 if(!johnFx||!fullEffects()||!(move.johnHits.length||move.johnDeaths.length))return;
 johnAudio();
 for(const id of new Set([...move.johnHits.map(hit=>hit.recipient),...move.johnDeaths.map(c=>c.id)])){
  const card=cardElement(id);
  if(!card||!await whenPlaying(signal))return;
  const damage=move.johnHits.filter(hit=>hit.recipient===id).reduce((sum,hit)=>sum+hit.damage,0);
  if(damage)await johnFx.damage(card,damage,{number:id!==move.ownDamageNumberTarget});
  if(move.johnDeaths.some(c=>c.id===id)&&await whenPlaying(signal)){
   card.classList.add('falling');card.style.visibility='';
   try{await johnFx.death(card,{hide:false});}
   finally{
    johnFx.restore(card);
    if(!signal.aborted){card.style.visibility='hidden';card.classList.remove('falling');}
   }
  }
 }
}
async function presentMove(move,signal){
 const contact=move.defenses.filter(d=>isContactDefense(d)&&
  !(move.contactTiming==='series'&&d.strikeIndex!==undefined)&&move.contactTiming!=='targets');
 const characterEffects=Promise.all([...contact.map(d=>showContactDefense(d,signal,{until:move.visualDone})),presentZzus(move,signal),presentUnicorn(move,signal),presentGuitars(move)]);
 try{
  for(const defense of move.defenses){
   if(isContactDefense(defense)||defense.kind==='duel')continue;
   if(!fullEffects()||!await whenPlaying(signal))break;
   const card=cardElement(defense.target),from=cardElement(defense.source);
   if(['viva','zediaImmune','ignored'].includes(defense.kind))await presentGodDefense(move,defense,signal);
   else await mikeFx.block({card,from,damage:defense.damage,attackerClass:'Assassin'});
  }
  // Zeneerian se desfaz em tinta ou o coração da Zédia se parte.
  for(const fall of move.godFalls||[]){
   if(!fullEffects()||!await whenPlaying(signal))break;
   const card=cardElement(fall.id),fx=godFx(fall.id);
   if(card&&fx){godAuras.delete(fall.id);try{await fx.derrota(card,{...effectOptions(signal),restaurar:true});}catch(error){console.warn('Derrota do deus',error);}}
  }
  // Endrik (v0.99.6): fora do ataque (queimadura, habilidades, fim de turno), o Devorador entra aqui.
  if(!move.deferSharks)await presentSharks(move,signal);
  for(const hit of move.oniBlocks||[]){
   const card=cardElement(hit.recipient),active=oniAuras.get(hit.recipient);
   if(!card||!fullEffects()||!await whenPlaying(signal))continue;
   if(active)active.aura.bloquear();
   else if(window.Efeitos?.adrenalinaOni){
    const effect=Efeitos.adrenalinaOni(card,{...effectOptions(signal),turnos:4,bonus:30,morte:false});
    effect.then(result=>{if(result?.aura&&signal.aborted)result.aura.parar();
     else if(result?.aura)oniAuras.set(hit.recipient,{aura:result.aura,turnos:4});}).catch(error=>console.warn('Adrenalina Oni',error));
    await effect;
   }
  }
  for(const id of move.oniDeaths){
   const card=cardElement(id);
   if(!card||!fullEffects()||!await whenPlaying(signal))continue;
   try{await Efeitos.morteDoDaztirry(card,{...effectOptions(signal),manter:false});}
   finally{card.classList.remove('falling');}
  }
  for(const hit of move.bookExecutions){
   const target=cardElement(hit.recipient),mark=bookMarks.get(hit.source);
   if(!target)continue;
   const fallen=!state.cards.find(c=>c.id===hit.recipient).hp;
   if(fallen&&fullEffects()&&await whenPlaying(signal))await VaglarFX.execute(hit.target===hit.recipient&&mark||target,{hide:false});
   mark?.remove();bookMarks.delete(hit.source);
   if(fallen){target.style.visibility='hidden';target.classList.remove('falling');}
  }
  for(const hit of move.bookWarnings){
   if(fullEffects()&&await whenPlaying(signal))await VaglarFX.warn(cardElement(hit.recipient));
  }
  for(const hit of move.bookBackfires){
   const target=cardElement(hit.recipient);
   if(target&&fullEffects()&&await whenPlaying(signal))await VaglarFX.backfire(target,{hide:false});
   if(target)target.style.visibility='hidden';
  }
  for(const hit of move.stoneExecutions){
   const target=cardElement(hit.target),source=cardElement(hit.source),victim=state.cards.find(c=>c.id===hit.target);
   if(!target)continue;
   if(fullEffects()&&await whenPlaying(signal)){
    if(victim?.hp)await Efeitos.estatua.quebrar(target,{...effectOptions(signal),som:true});
    else await Efeitos.estatua.executar(source,target,{...effectOptions(signal),restaurar:true});
   }else Efeitos.estatua.remover(target);
   if(!victim?.hp){target.style.visibility='hidden';target.classList.remove('falling');}
   if(hit.recipient!==hit.target)cardElement(hit.recipient)?.classList.remove('falling');
  }
  for(const hit of move.blocks){
   if(!fullEffects()||!await whenPlaying(signal))break;
   const card=cardElement(hit.recipient),from=hit.source?cardElement(hit.source):null;
   await knightFx.block({card,from,resolved:{blocked:hit.armorBlocked,taken:hit.damage}});
  }
  for(const hit of move.reactions){
   if(signal.aborted||!fullEffects())break;
   const source=cardElement(hit.recipient),target=cardElement(hit.source),options=effectOptions(signal);
   if(hit.reaction==='jumpscare')await Efeitos.jumpscare(source,target,{...options,matar:hit.shattered,restaurar:true});
   else{
    source.animate([{translate:'0 0',filter:'brightness(1.9)'},{translate:'-6px 0',filter:'brightness(1.4)',offset:0.4},{translate:'0 0',filter:'brightness(1)'}],{duration:240});
    await wait(100);
    if(!await whenPlaying(signal)||!fullEffects())break;
    const victim=state.cards.find(c=>c.id===hit.source);
    await ArenaCardEffects.fireball(source,target,victim,{...options,tipo:'revide',queimar:victim.hp?3:0});
   }
  }
 // v1.12.0 · VODU: depois do golpe, a linha leva 80% do dano do Dabby ao marcado; se ele cair, o alfinete volta.
  await presentVodu(move,signal);
 // Barn (v0.87.0): no começo da vez dele, o hipnotizado sofre o dano fixo.
  for(const entry of move.haunts||[]){
   if(!fullEffects()||!await whenPlaying(signal))break;
   if(state.haunt?.target===entry.target){
    const penxy=cardElement(entry.owner),target=cardElement(entry.target);
    if(penxy&&target){
     await FX.haunt.enter(penxy,target,{signal});
     FX.haunt.setVisible(M.inHaunt(state,M.current(state)));
    }
   }
  }
  for(const hit of move.hypnosisHits||[]){
   if(signal.aborted||!fullEffects()||!window.Efeitos?.hipnose||!await whenPlaying(signal))break;
   const barn=cardElement(hit.source),victim=cardElement(hit.recipient);
   if(barn&&victim)await Efeitos.hipnose.dano(barn,victim,{...effectOptions(signal),dano:hit.damage});
  }
  // v0.99.3: Presença do Zeneerian a cada turno corrido. O pulso vem do avanço da fila, em qualquer vez (não só na dele):
  // a onda de nanquim atinge todos os oponentes, a esquiva e o Parry deles falham, e o crítico aparece na faixa.
  for(const pulse of move.presence||[]){
   if(signal.aborted||!fullEffects()||!window.Efeitos?.zeneerian||!await whenPlaying(signal))break;
   const source=cardElement(pulse.source);
   const foes=pulse.dealt.map(d=>({c:state.cards.find(c=>c.id===d.id),el:cardElement(d.id)})).filter(f=>f.c&&f.el);
   if(!source||!foes.length)continue;
   say('Presença · turno corrido'+(pulse.critical?.bonus?' · ataque crítico (+'+pulse.critical.bonus+')':'')+' · −'+pulse.damage+' em cada oponente');
   const reacoes=foes.map(({c})=>c.status.some(e=>['stone','sleep','stun','hypnosis'].includes(e.type))?null:c.role==='Assassin'?'esquiva':c.role==='Fighter'&&M.profile(c).cardBadge?'parry':null);
   try{await Efeitos.zeneerian.presenca(source,foes.map(f=>f.el),{...effectOptions(signal),dano:pulse.damage,reacoes,cutin:false,titulo:pulse.critical?.bonus?'CRÍTICO +'+pulse.critical.bonus:false});}
   catch(error){console.warn('Presença · Zeneerian',error);}
  }
 }finally{
  await characterEffects;
  const vital=move.zuriHeal?move.heals.filter(h=>h.source===move.zuriActor&&h.target!==move.zuriActor):[];
  if(fullEffects()&&vital.length){
   await Efeitos.curaVitalicia(cardElement(move.zuriActor),vital.map(heal=>cardElement(heal.target)),{
    ...effectOptions(signal),valores:vital.map(heal=>heal.value)
   });
   await presentHeals(move.heals.filter(h=>!vital.includes(h)),signal);
  }else await presentHeals(move.heals,signal);
  if(fullEffects()&&!signal.aborted&&(move.draktarHits.length||move.draktarDeaths.length)){
   draktarAudio();
   for(const hit of move.draktarHits){
    if(!await whenPlaying(signal))break;
    await DraktarFX.damage(cardElement(hit.recipient),hit.damage);
   }
   for(const c of move.draktarDeaths){
    if(!await whenPlaying(signal))break;
    const card=cardElement(c.id);
    try{await DraktarFX.death(card,{hide:false});}finally{card.classList.remove('falling');}
   }
  }
  await presentJohnDamage(move,signal);
  await presentSouls(move,signal);
  await presentUltraGains(move,signal);
  for(const [id,mark] of bookMarks){
   if(!state.cards.some(c=>c.hp&&c.status.some(e=>e.type==='book'&&e.source===id))){
    mark.remove();bookMarks.delete(id);
   }
  }
  if(!signal.aborted){
   for(const c of state.cards){
    const card=cardElement(c.id);
    if(card&&(!c.hp||!c.status.some(e=>e.type==='stone'))&&Efeitos.estatua.petrificado(card))Efeitos.estatua.remover(card);
   }
   await presentMarks(move.marks,signal);
   if(!move.deferTurnStart&&!signal.aborted)await presentTurnStart(move,signal);
  }
  if(!signal.aborted)for(const hit of move.reactions){
   cardElement(hit.source).classList.remove('falling');
   cardElement(hit.recipient).classList.remove('falling');
  }
 }
}
function clearCelestialAuras(){
 for(const aura of celestialAuras.values())aura.remove();
 celestialAuras.clear();
}
// Barn (v0.87.0): tira os estados persistentes da Hipnose quando o motor já não tem a hipnose (fim, troca, queda, rodada nova).
function syncHypnosis(){
 const H=window.Efeitos?.hipnose;if(!H)return;
 for(const c of state.cards){
  const card=cardElement(c.id);if(!card)continue;
  const linked=c.hp&&c.skill==='hypnosis'&&c.link&&state.cards.find(t=>t.id===c.link)?.status.some(e=>e.type==='hypnosis'&&e.source===c.id);
  if(H.alvo(card)&&!linked)H.remover(card);
  if(H.hipnotizado(card)&&!(c.hp&&c.status.some(e=>e.type==='hypnosis')))H.remover(card);
 }
}
// ═══ Deuses primordiais (v0.88.0) ═══
// Bandeja dos Fragmentos Primordiais no meio, embaixo da tela; com os 3, o jogador escolhe Zeneerian ou Zédia.
const godAuras=new Map();let fragmentShown=0;
const godFx=id=>{const c=state.cards.find(x=>x.id===id);return c?.skill==='immune'?window.Efeitos?.zeneerian:c?.skill==='immortal'?window.Efeitos?.zedia:null;};
const fragmentTray=document.createElement('section');
fragmentTray.id='fragment-tray';fragmentTray.setAttribute('aria-label','Fragmentos Primordiais');
stage.append(fragmentTray);
// v0.91.0: a bandeja virou a linha inferior — até 5 cartas (itens, habilidades especiais e fragmentos, juntos). Por
// enquanto só os Fragmentos Primordiais chegam aqui, sorteados do monte a cada reset da contagem de velocidade.
const ROW_ART={fragmento:'assets/arena/fragmento.webp'};
function renderFragments(){
 const f=state.fragments;if(!f){fragmentTray.hidden=true;return;}
 const teams=M.humanTeams(state),label=t=>teams.length>1?(t==='blue'?' · Azul':' · Vermelho'):'';
 const invocationsLeft=M.remainingGods(state).length>0;
 fragmentTray.hidden=state.phase==='ready';
 if(fragmentTray.dataset.teams!==teams.join()){
  fragmentTray.dataset.teams=teams.join();fragmentTray.dataset.count=String(teams.length);
  fragmentTray.innerHTML=teams.map(t=>'<div class="fragment-group" data-team="'+t+'"><b></b><div class="fragment-slots">'+
   Array.from({length:M.ROW_LIMIT},(_,i)=>'<span class="fragment-slot" data-slot="'+i+'"><img alt="" src="assets/arena/fragmento.webp"></span>').join('')+'</div></div>').join('');
 }
 for(const group of fragmentTray.querySelectorAll('.fragment-group')){
  const t=group.dataset.team,row=M.bottomRow(state,t),n=f[t]||0,god=state.god?.team===t?state.cards.find(c=>c.id===state.god.id):null;
  // No desafio não há Fragmentos Primordiais no monte: a bandeja mostra só a linha inferior.
  group.querySelector('b').textContent=(state.desafio?'Linha inferior':god?god.name+' em campo':invocationsLeft?'Fragmentos '+n+'/'+M.FRAGMENTS:'Invocações esgotadas')+' · '+row.length+'/'+M.ROW_LIMIT+label(t);
  group.dataset.god=god?'1':'';
  group.setAttribute('aria-label','Linha inferior'+label(t)+': '+row.length+' de '+M.ROW_LIMIT+' cartas');
  group.querySelectorAll('.fragment-slot').forEach((slot,i)=>{
   const card=row[i],on=!!card,type=card?.type||'';
   if(slot.classList.contains('on')!==on||slot.dataset.type!==type){slot.classList.toggle('on',on);slot.dataset.type=type;slot.style.opacity='';slot.style.scale='';slot.style.filter='';}
   const img=slot.firstChild,src=ROW_ART[type];if(src&&img.getAttribute('src')!==src)img.src=src;
   slot.setAttribute('aria-label','Espaço '+(i+1)+(on?': '+card.name:': vazio'));
  });
 }
 fragmentTray.title=state.desafio?'Linha inferior: até '+M.ROW_LIMIT+' cartas (itens e habilidades especiais). No desafio contra Zeneerian não há Fragmentos Primordiais no monte.':
  'Linha inferior: até '+M.ROW_LIMIT+' cartas (itens, habilidades especiais e fragmentos). A cada reset da contagem de velocidade você ganha uma carta do monte; sem espaço, ela não entra. Os 3 Fragmentos Primordiais permitem invocar um deus. Cada deus pode ser invocado uma vez por série e fica em campo até cair ou terminar a rodada.'+(f.void?' No monte: '+f.void+'.':'');
 queueMicrotask(godFlow);
}
// Fragmento novo: o efeito toca na carta da bandeja; com os 3 juntos, abre a escolha do deus.
function godFlow(){
 if(busy||state.phase!=='active'||dialog.open)return;
 const last=state.fragments?.last;
 if(last&&last.sequence>fragmentShown){
  fragmentShown=last.sequence;
  const slot=fragmentTray.querySelector('.fragment-group[data-team="'+last.team+'"] .fragment-slot[data-slot="'+(last.count-1)+'"]');
  if(slot&&fullEffects()&&window.Efeitos?.zeneerian){
   const signal=lockAction();say('Fragmento Primordial '+last.count+'/'+M.FRAGMENTS+'!');
   Efeitos.zeneerian.fragmento(slot,{...effectOptions(signal),n:last.count}).catch(error=>console.warn('Fragmento',error)).finally(()=>finishAction(signal));
   return;
  }
 }
 if(state.godChoice)askGod();
}
function askGod(){
 const team=state.godChoice?.team;if(!team||dialog.open)return;
 const two=M.humanTeams(state).length>1,options=M.godOptions(state);
 const card=o=>{const p=M.deck[o.art];return '<figure class="god-option"><img alt="" src="'+(p.image||p.face)+'"><figcaption><b>'+escape(o.name)+'</b><small>'+escape(p.title)+' · '+escape(p.description)+'</small></figcaption></figure>';};
 openDialog('god','Os 3 Fragmentos Primordiais',
  '<p>'+(two?'A equipe '+teamName(team)+' juntou':'Você juntou')+' os 3 Fragmentos Primordiais. O deus escolhido luta pela equipe '+teamName(team)+' nesta rodada e só pode ser invocado uma vez por série.</p><div class="god-options">'+options.map(card).join('')+'</div>',
  options.map((o,i)=>({label:'Invocar '+o.name,primary:i===0,run:()=>summon(o.key)})));
}
async function summon(key){
 const team=state.godChoice?.team;
 const fragments=[...fragmentTray.querySelectorAll('.fragment-group[data-team="'+team+'"] .fragment-slot.on[data-type="fragmento"]')];
 closeDialog();
 const r=M.summonGod(state,key,now());
 if(!r){render();return;}
 const signal=lockAction();
 render();
 const card=cardElement(r.id),fx=godFx(r.id);
 say(r.name+(key==='zedia'?' foi invocada!':' foi invocado!'));
 try{
  if(card&&fx&&fullEffects()){
   if(key==='zeneerian')await fx.invocar(card,{...effectOptions(signal),fragmentos:fragments});
   else await fx.invocar(card,{...effectOptions(signal),aliados:state.cards.filter(c=>c.hp&&c.team===r.team&&c.id!==r.id&&c.skill!=='scare').map(c=>cardElement(c.id)).filter(Boolean)});
  }
 }catch(error){console.warn('Invocação',error);}
 finally{for(const f of fragments){f.style.opacity='';}finishAction(signal);}
}
// Auras enquanto o deus estiver em campo; os aliados da Zédia (exceto Sarck) mostram a auréola de proteção.
function syncGods(){
 const Z=window.Efeitos?.zeneerian,Zd=window.Efeitos?.zedia;if(!Z&&!Zd)return;
 const live=fullEffects()&&state.phase==='active'?state.cards.filter(c=>c.god&&c.hp):[];
 for(const [id,card] of godAuras)if(!live.some(c=>c.id===id)||cardElement(id)!==card){godFx(id)?.remover(card);Zd?.remover(card);Z?.remover(card);godAuras.delete(id);}
 for(const c of live){
  const card=cardElement(c.id);if(!card)continue;
  if(!godAuras.has(c.id)&&!busy){godAuras.set(c.id,card);(c.skill==='immune'?Z:Zd)?.aura(card,true).catch(()=>{});}
 }
 if(Zd)for(const c of state.cards){
  const card=cardElement(c.id);if(!card)continue;
  const zedia=live.find(z=>z.skill==='immortal'&&z.team===c.team);
  const want=!!zedia&&c.hp>0&&!c.god&&c.skill!=='scare';
  if(want&&!Zd.protegido(card)&&godAuras.has(zedia.id))Zd.proteger(card,true).catch(()=>{});
  else if(!want&&Zd.protegido(card))Zd.proteger(card,false);
 }
}
function clearGods(){
 for(const [id,card] of godAuras){window.Efeitos?.zeneerian?.remover(card);window.Efeitos?.zedia?.remover(card);}
 godAuras.clear();
 for(const card of stage.querySelectorAll('[data-battle-card]'))if(window.Efeitos?.zedia?.protegido(card))Efeitos.zedia.proteger(card,false,{});
}
async function presentGodDefense(move,d,signal){
 const target=cardElement(d.target),source=d.source?cardElement(d.source):null;
 try{
  if(d.kind==='viva'&&window.Efeitos?.zedia){
   const zedia=cardElement(d.source),hit=move.hits.find(h=>h.recipient===d.target);
   say('VIVA! · Zédia salvou '+state.cards.find(c=>c.id===d.target).name+' (1 PV).');
   await Efeitos.zedia.viva(zedia,target,{...effectOptions(signal),de:d.from?cardElement(d.from):null,dano:hit?.damage||undefined,vida:1});
  }else if(d.kind==='zediaImmune'&&window.Efeitos?.zedia){
   const c=d.source&&state.cards.find(x=>x.id===d.source);
   say('Zédia é imune a eliminação instantânea.');
   await Efeitos.zedia.imune(target,source,{...effectOptions(signal),nome:c?M.deck[c.art].title||c.name:'Execução'});
  }else if(d.kind==='ignored'&&window.Efeitos?.zeneerian){
   // Até duas habilidades ignoradas por golpe, para a Presença não virar uma fila longa de efeitos.
   if(move.defenses.filter(x=>x.kind==='ignored').indexOf(d)>1)return;
   say("I'M GOD · "+d.name+' ignorada.');
   await Efeitos.zeneerian.ignorar(target,source,{...effectOptions(signal),nome:String(d.name).toLocaleUpperCase('pt-BR')});
  }
 }catch(error){console.warn('Efeito dos deuses',error);}
}
function syncCelestialAuras(){
 const allies=fullEffects()&&state.phase==='active'?state.cards.filter(c=>c.hp&&c.status.some(e=>e.type==='celestial')):[];
 for(const [id,aura] of celestialAuras)if(!allies.some(c=>c.id===id)){aura.remove();celestialAuras.delete(id);}
 for(const c of allies)if(!celestialAuras.has(c.id))celestialAuras.set(c.id,UnicornFX.showAura(cardElement(c.id)));
}
// Endrik (v0.99.6): a barbatana circula na água em volta da carta enquanto o Devorador está armado (Endrik vivo). A aura fica na
// camada exatamente sobre a arte pintada (ArenaCardEffects.artHost), que tem um <img> da mesma arte.
function syncEndrikAuras(){
 const on=fullEffects()&&state.phase==='active'&&window.Efeitos?.endrik?state.cards.filter(c=>c.skill==='shark'&&c.hp>0):[];
 for(const [id,host] of endrikAuras)if(!on.some(c=>c.id===id)||!host.isConnected){Efeitos.endrik.aura(host,false);endrikAuras.delete(id);}
 for(const c of on)if(!endrikAuras.has(c.id)){
  const host=ArenaCardEffects.artHost(cardElement(c.id));
  if(host){endrikAuras.set(c.id,host);Efeitos.endrik.aura(host,true).catch(error=>console.warn('Aura do Endrik',error));}
 }
}
function clearEndrikAuras(){for(const host of endrikAuras.values())window.Efeitos?.endrik?.remover(host);endrikAuras.clear();}
// Rayyb e Stally (v1.4.0): o "Zzz" de quem dorme e as estrelinhas (com o contador) de quem está atordoado ficam na camada
// exatamente sobre a arte pintada (ArenaCardEffects.artHost). Durante uma ação, os próprios efeitos cuidam da cena; o estado
// é conferido de novo quando ela termina.
function syncSleepStun(){
 if(busy)return;
 const on=fullEffects()&&state.phase==='active',R=window.Efeitos?.rayyb,S=window.Efeitos?.stally;
 const status=(c,type)=>c?.hp?c.status.find(e=>e.type===type):null;
 if(R){
  for(const [id,host] of sleepHosts){
   const c=state.cards.find(x=>x.id===id);
   if(!host.isConnected){R.remover(host);sleepHosts.delete(id);}
   else if(!on||!status(c,'sleep')){R.dormir(host,false);sleepHosts.delete(id);}
  }
  if(on)for(const c of state.cards.filter(c=>status(c,'sleep'))){
   const host=ArenaCardEffects.artHost(cardElement(c.id));
   if(!host)continue;
   if(sleepHosts.get(c.id)!==host||!R.dormindo(host)){sleepHosts.set(c.id,host);R.dormir(host,true,ArenaCardEffects.sound()).catch(error=>console.warn('Soninho',error));}
  }
 }
 if(S){
  for(const [id,host] of stunHosts){
   const c=state.cards.find(x=>x.id===id);
   if(!host.isConnected){S.remover(host);stunHosts.delete(id);}
   else if(!on||!status(c,'stun')){if(S.turnos(host))S.stun(host,0);stunHosts.delete(id);}
  }
  if(on)for(const c of state.cards.filter(c=>status(c,'stun'))){
   const host=ArenaCardEffects.artHost(cardElement(c.id)),n=status(c,'stun').ownTurns??1;
   if(!host||n<1)continue;
   if(stunHosts.get(c.id)!==host||S.turnos(host)!==n){stunHosts.set(c.id,host);S.stun(host,n,ArenaCardEffects.sound()).catch(error=>console.warn('Stun',error));}
  }
 }
}
function clearSleepStun(){
 for(const host of sleepHosts.values())window.Efeitos?.rayyb?.remover(host);
 for(const host of stunHosts.values())window.Efeitos?.stally?.remover(host);
 sleepHosts.clear();stunHosts.clear();
}
// Começo da vez (v1.4.0): o adormecido rola o dado de acordar (1 ou 2 acorda) e o atordoado perde uma estrelinha.
// v1.7.2: Cavaleiro ULTRA ganha +15 de ataque a cada 200 PV perdidos. Depois do golpe (fim da animação do ataque), a
// espada da carta brilha, o carimbo "+15 ATK!" entra e o número do ataque conta até o valor novo.
async function presentUltraGains(move,signal){
 const gains=move?.ultraGains||[];
 if(!gains.length)return;
 if(move.visualDone)await move.visualDone;
 for(const gain of gains){
  const card=cardElement(gain.id),c=state.cards.find(x=>x.id===gain.id);
  if(c)say('ULTRA · '+c.name+' · +'+gain.gain+' de ataque ('+gain.before+' → '+gain.atk+')');
  if(!card||signal.aborted||!fullEffects()||!window.Efeitos?.cavaleiroForca||!await whenPlaying(signal))continue;
  try{await Efeitos.cavaleiroForca(card,{...effectOptions(signal),de:gain.before,para:gain.atk,ganho:gain.gain});}
  catch(error){console.warn('Força ULTRA',error);}
 }
 if(!signal.aborted)render();
}
async function presentTurnStart(move,signal){
 for(const w of move?.wakes||[]){
  if(signal.aborted||!await whenPlaying(signal))return;
  const c=state.cards.find(x=>x.id===w.id);
  say('Soninho · '+c.name+' tirou '+w.face+' no d6 · '+(w.woke?'acordou!':'continua dormindo e perde a vez.'));
  if(!fullEffects()||!window.Efeitos?.rayyb)continue;
  // Adormeceu nesta mesma ação (era o próximo da fila): o "Zzz" entra antes do dado.
  let host=sleepHosts.get(w.id);
  if(!host||!Efeitos.rayyb.dormindo(host)){
   host=ArenaCardEffects.artHost(cardElement(w.id));if(!host)continue;
   sleepHosts.set(w.id,host);await Efeitos.rayyb.dormir(host,true,ArenaCardEffects.sound());await wait(350);
  }
  try{await Efeitos.rayyb.tentarAcordar(host,{...effectOptions(signal),resultado:w.face});}
  catch(error){console.warn('Acordar',error);}
  if(w.woke)sleepHosts.delete(w.id);
 }
 for(const tick of move?.stunTicks||[]){
  if(signal.aborted||!await whenPlaying(signal))return;
  const c=state.cards.find(x=>x.id===tick.id);
  say('Atordoamento · '+c.name+(tick.left?' · faltam '+tick.left+(tick.left===1?' turno corrido.':' turnos corridos.'):' · o stun acabou.'));
  if(!fullEffects()||!window.Efeitos?.stally)continue;
  // Atordoado nesta mesma ação (era o próximo da fila): as estrelinhas entram com o valor de antes da vez perdida.
  let host=stunHosts.get(tick.id);
  if(!host||Efeitos.stally.turnos(host)!==tick.left+1){
   host=ArenaCardEffects.artHost(cardElement(tick.id));if(!host)continue;
   stunHosts.set(tick.id,host);await Efeitos.stally.stun(host,tick.left+1,ArenaCardEffects.sound());await wait(300);
  }
  try{await Efeitos.stally.passaTurno(host,ArenaCardEffects.sound());}
  catch(error){console.warn('Passar turno do stun',error);}
  if(!tick.left)stunHosts.delete(tick.id);
 }
}
// Endrik (v0.99.6): Devorador do autor. O dado do jogo vai para o dado 3D; com 1 ou 2, a bocarra fecha sobre quem o derrotou.
// Devolve os Endriks mostrados, para a queda comum não repetir a animação.
async function presentSharks(move,signal){
 const shown=[];
 for(const shark of move?.sharks||[]){
  if(!fullEffects()||!window.Efeitos?.endrik||signal.aborted||!await whenPlaying(signal))break;
  const card=cardElement(shark.endrik),killer=cardElement(shark.killer);
  if(!card)continue;
  const host=endrikAuras.get(shark.endrik);if(host){Efeitos.endrik.remover(host);endrikAuras.delete(shark.endrik);}
  const endrik=state.cards.find(c=>c.id===shark.endrik),foe=state.cards.find(c=>c.id===shark.killer);
  say('Devorador · '+endrik.name+' tirou '+shark.face+(shark.devoured?' · o tubarão devorou '+foe.name+'!':shark.attempt?' · '+foe.name+' resistiu'+(shark.damage?' e perdeu '+shark.damage+' PV.':'.'):' · '+foe.name+' escapou.'));
  try{await Efeitos.endrik.devorador(card,killer,{...effectOptions(signal),resultado:shark.face,restaurar:false,manterAlvo:!shark.devoured});shown.push(shark.endrik);}
  catch(error){console.warn('Devorador',error);}
  if(signal.aborted)break;
  card.style.visibility='hidden';card.classList.remove('falling');
  if(shark.devoured&&killer){killer.style.visibility='hidden';killer.classList.remove('falling');}
 }
 return shown;
}
function syncOniAuras(){
 for(const [id,item] of oniAuras){
  const card=state.cards.find(c=>c.id===id),remaining=card?.lease?Math.min(4,Math.max(0,card.lease-state.turnNumber+1)):0;
  if(!card?.hp||!card.lease||!fullEffects()){item.aura.parar();oniAuras.delete(id);continue;}
  if(remaining>0&&remaining!==item.turnos){item.turnos=remaining;item.aura.turno(remaining);}
 }
}
function syncKnightArmor(){
 for(const c of state.cards){
  if(!['armor','rearguard'].includes(c.skill))continue;
  const fx=c.skill==='armor'?knightFx:mikeFx;
  const card=cardElement(c.id);
  const active=state.phase==='active'&&c.hp>0&&!c.ultra;
  if(card.classList.contains('gfx-has-aura')!==active)fx.aura(card,active);
  if(active&&!knightIntroduced.has(c)){
   knightIntroduced.add(c);
   if(fullEffects())fx.ability({card,keepAura:false}).catch(error=>console.warn('Impenetrável',error));
  }
 }
}
// v1.7.0 · Modo ULTRA do Cavaleiro (efeitos do autor): a aura de nanquim e o selo ULTRA ficam na carta até o fim da rodada.
function ultraCard(id){const card=cardElement(id);if(card)ArenaCardEffects.artHost(card);return card;}
function syncUltra(){
 const U=window.Efeitos?.cavaleiro;
 if(!U||busy)return;
 const on=fullEffects()&&state.phase==='active';
 for(const [id,card] of ultraHosts){
  const c=state.cards.find(x=>x.id===id);
  if(!card.isConnected){U.remover(card);ultraHosts.delete(id);}
  else if(!on||!c?.hp||!c.ultra){U.aura(card,false);card.removeAttribute('data-ultra');ultraHosts.delete(id);}
 }
 for(const c of state.cards){
  const card=cardElement(c.id);
  if(!card)continue;
  const ultra=state.phase==='active'&&c.hp>0&&!!c.ultra;
  if(card.hasAttribute('data-ultra')!==ultra)card.toggleAttribute('data-ultra',ultra);
  if(!on||!ultra)continue;
  if(ultraHosts.get(c.id)!==card||!U.emUltra(card)){ultraCard(c.id);ultraHosts.set(c.id,card);U.aura(card,true,ArenaCardEffects.sound()).catch(error=>console.warn('Aura ULTRA',error));}
 }
}
function syncBond(){
 const hero=state.phase==='active'&&state.cards.find(c=>c.skill==='protect'&&c.hp&&c.link);
 const bond=ZFX.hero.current;
 if(!fullEffects()||!hero){
  if(bond)bond.release({silent:true});
 }else if(!bond||bond.allyEl!==cardElement(hero.link)){
  ZFX.hero.bind(cardElement(hero.id),cardElement(hero.link),{instant:true,label:'♥'});
 }
}
async function presentZzus(move,signal){
 if(!move.changed||!fullEffects()||signal.aborted)return;
 const el=cardElement(move.hero.id);
 try{
  if(move.bound)await ZFX.hero.bind(el,cardElement(move.hero.link),{label:'♥'});
  for(const hit of move.received){
   if(signal.aborted||!fullEffects())return;
   const bond=ZFX.hero.current;
   if(hit.target!==hit.recipient&&bond?.allyEl===cardElement(hit.target))await bond.protect(hit.damage);
   else await ZFX.damage(el,hit.damage);
  }
  if(move.fallen&&!signal.aborted&&fullEffects())await ZFX.death(el,{hide:false});
 }finally{
  if(!signal.aborted&&move.fallen){el.style.clipPath='';el.classList.remove('falling');}
 }
}
function syncAuras(){
 const visible=fullEffects()&&state.phase==='active'&&!state.paused&&!document.hidden;
 const ids=new Set(visible?state.cards.filter(c=>c.name==='Penxy'&&c.hp>0).map(c=>c.id):[]);
 for(const [id,aura] of auras)if(!ids.has(id)){aura.stop();auras.delete(id);}
 for(const id of ids)if(!auras.has(id)){
  const card=cardElement(id);
  if(card.dataset.auraRound!==String(state.round)){
   card.dataset.auraRound=String(state.round);FX.passive(card);
  }
  auras.set(id,FX.aura(card,{sound:false}));
 }
}
const compact=matchMedia('(pointer:fine) and (min-width:900px)').matches;
document.body.classList.toggle('compact-arena',compact);
const tip=$('arena-tip');
let tipOwner=null,dialogOwner=null;
function hideTip(){
 if(tipOwner)tipOwner.removeAttribute('aria-describedby');
 tipOwner=null;tip.hidden=true;
}
function note(owner,text){
 hideTip();
 tip.textContent=text;tip.hidden=false;tipOwner=owner;
 owner.setAttribute('aria-describedby',tip.id);
 const r=owner.getBoundingClientRect(),box=tip.getBoundingClientRect();
 tip.style.left=Math.max(8,Math.min(innerWidth-box.width-8,r.left+(r.width-box.width)/2))+'px';
 tip.style.top=(r.top>=box.height+16?r.top-box.height-8:Math.min(innerHeight-box.height-8,r.bottom+8))+'px';
}
// v0.99.3: a caixa de descrição que abria ao clicar numa carta (#card-info) saiu do jogo, a pedido do autor.
let reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
const now=()=>performance.now(),teamName=t=>t==='blue'?'Azul':'Vermelho';
const bookMarks=new Map();
const player=()=>state.cards.find(c=>c.id===state.playerId);
// Modo de 2 jogadores (v0.81.0): duas pessoas revezam na mesma tela, cada uma com o próprio personagem; os demais são bots.
// v0.99.2 · Desafio: Zeneerian: uma pessoa joga com os 5 personagens azuis (sem aviso de vez nem marcas J1/J2).
const twoPlayers=()=>!state.desafio&&(state.humans?.length||0)>1,seatOf=id=>twoPlayers()?M.seatNumber(state,id):0,seatLabel=id=>window.GoghosPlacar.playerName(seatOf(id),true);
let shownSeat=0,seatTimer=null;
// Quando a vez passa para a outra pessoa, um aviso grande mostra de quem é a vez (sem travar a partida).
function announceSeat(){
 const c=M.current(state);
 if(!twoPlayers()||state.phase!=='active'||!c||c.controller!=='player'||busy)return;
 const seat=seatOf(c.id);if(seat===shownSeat)return;
 shownSeat=seat;
 let banner=$('seat-banner');
 if(!banner){banner=document.createElement('div');banner.id='seat-banner';banner.setAttribute('role','status');stage.append(banner);}
 banner.dataset.seat=seat;banner.dataset.team=c.team;
 const quem=seatLabel(c.id);banner.innerHTML='<b>'+(/^jogador\b/i.test(quem)?'VEZ DO ':'VEZ DE ')+escape(quem.toUpperCase())+'</b><span>'+escape(c.name)+' · equipe '+teamName(c.team)+'</span>';
 banner.classList.remove('visible');void banner.offsetWidth;banner.classList.add('visible');
 clearTimeout(seatTimer);seatTimer=setTimeout(()=>banner.classList.remove('visible'),1700);
}
const alive=t=>state.cards.filter(c=>c.team===t&&c.hp>0),isAutomatic=()=>M.current(state)?.controller==='bot'||M.automaticTurn(state);
const format=ms=>{const seconds=Math.floor(ms/1000);return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');};
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function fit(){hideTip();stage.style.setProperty('--battle-scale',String(Math.min(innerWidth/1600,innerHeight/900)));CardTouch.close();}
function clearStoneEffects(){
 for(const card of stage.querySelectorAll('[data-battle-card]')) Efeitos.estatua.remover(card);
}
function clearOniAuras(){for(const item of oniAuras.values())item.aura.parar();oniAuras.clear();}
function cancelTimers(){clearGuitars();clearGods();clearEndrikAuras();clearSleepStun();window.DdxFX?.clear();stopRoundTransition();stopSwitchAura();clearCloaks();clearHunts();clearOniAuras();clearStoneEffects();clearTimeout(aiTimer);clearTimeout(finishTimer);clearTimeout(receiptTimer);receipts.blue=receipts.red=0;aiTimer=finishTimer=null;generation++;busy=false;activeAction?.abort();activeAction=null;FX.haunt.exit(true);FX.clear();ZFX.clear();clearCelestialAuras();UnicornFX.clear();Efeitos.almaTomada?.clear?.();GoghosFx.stopAll();ArenaCardEffects.clear();VaglarFX.clear();for(const mark of bookMarks.values())mark.remove();bookMarks.clear();for(const aura of auras.values())aura.stop();auras.clear();}
function say(text){
 const message=$('battle-message');if(message.textContent===text)return;
 message.textContent=text;
 // Presentation only: a short pop marks each new announcement.
 if(!reduced&&!matchMedia('(prefers-reduced-motion: reduce)').matches)message.animate([{opacity:.35,transform:'translateX(-50%) scale(.88)'},{opacity:1,transform:'translateX(-50%) scale(1)'}],{duration:280,easing:'cubic-bezier(.34,1.56,.64,1)'});
}
function closeDialog(reschedule=true){
 dialog.close();dialogKind='';
 if(compact&&dialogOwner?.isConnected)(dialogOwner.closest('#arena-menu')?.querySelector('summary')||dialogOwner).focus({preventScroll:true});
 dialogOwner=null;syncTurnClock();if(reschedule!==false)schedule();
}
function openDialog(kind,title,body,actions=[]){
 CardTouch.close();clearTimeout(aiTimer);aiTimer=null;
 hideTip();
 dialogOwner=document.activeElement;
 dialog.dataset.kind=kind;
 dialogKind=kind;$('dialog-title').textContent=title;$('dialog-body').innerHTML=body;$('dialog-actions').replaceChildren();
 $('dialog-close').hidden=kind==='setup'||kind==='result'||kind==='god'||kind==='target';
 for(const action of actions){if(compact&&kind==='info'&&action.run===closeDialog)continue;const b=document.createElement('button');b.textContent=action.label;b.className=action.primary?'primary':'';b.addEventListener('click',action.run);$('dialog-actions').append(b);}
 if(!dialog.open){
  if(compact && kind!=='setup' && kind!=='result' && kind!=='god' && kind!=='target')dialog.show();
  else dialog.showModal();
 }
 syncTurnClock();
 if(compact && kind==='info')$('dialog-close').focus({preventScroll:true});
}
function beginSeries(choice){
  if(!M.start(state,now(),choice))return false;
  window.GoghosMapas?.sortear();   // v0.82.1: cada série sorteia o mapa (Cristais ou Caverna do Trono)
  music.startArenaSeries();
  if(state.cards.some(c=>c.skill==='hunt')){draktarAudio();DraktarFX.unlock();}
  if(johnFx&&state.cards.some(c=>c.skill==='guitar')){johnAudio();johnFx.unlock();}
  window.Efeitos?.prepararSom();FX.unlock();if(state.cards.some(c=>c.skill==='celestial')){unicornAudio();UnicornFX.unlock();}if(state.cards.some(c=>c.skill==='protect'))ZFX.unlock();
  selected=state.playerId;closeDialog();showOpening();
  return true;
}
const recarga=window.GoghosRecarga;
const artOf=i=>{const c=M.deck[i];return [c.queueArt,c.image,c.face];};
// Seleção → batalha: fade para a tela de recarregamento enquanto as cartas das escolhas carregam (8, ou 5 + Zeneerian no desafio).
function startFromSelection(choice){
  if(!recarga)return beginSeries(choice);
  const chosen=[...choice.blue,...choice.red];
  return recarga.mostrar({contexto:'batalha',nomes:chosen.map(i=>M.deck[i].name)})
   .then(()=>recarga.carregar(chosen.flatMap(artOf),{minimo:1600}))
   .then(()=>{const ok=beginSeries(choice);recarga.ocultar();return ok;});
}
// Primeira tela da arena: a recarga cobre a página até as faixas da seleção estarem prontas.
function openFirstScreen(){
  if(!recarga?.ativo()){showSetup();return;}
  recarga.carregar(M.deck.map(c=>c.queueArt||c.image)).then(()=>{const fading=recarga.ocultar();showSetup(fading);});
}
function showSetup(aguardar){
  const params=new URLSearchParams(location.search),name=params.get('personagem');
  const wanted=name==='Linx'?'Linix':name;
  // A seleção com banimentos abre antes de toda série. ?selecao=lista mantém a lista antiga só para os testes de efeitos.
  if(params.get('selecao')!=='lista'&&window.GoghosSelecaoTela){
   dialog.close();dialogKind='';
   // v0.81.0: ?jogadores=2&times=mesmo|separados (ou ?jogadores=1) pula a pergunta do modo.
   // v0.99.2: ?desafio=zeneerian abre direto o desafio temporário (5 personagens contra Zeneerian).
   const players=params.get('jogadores'),modo=params.get('desafio')==='zeneerian'?'zeneerian':players==='1'?'solo':players==='2'?(params.get('times')==='separados'?'separados':'mesmo'):undefined;
   GoghosSelecaoTela.open({deck:M.deck,host:stage,requested:wanted,back:document.querySelector('.lab-back'),onStart:startFromSelection,aguardar,modo,fila:params.get('fila')==='ranked'?'ranked':'casual',banimentos:params.get('banimentos')!=='0'});
   return;
  }
  // v1.12.0: a lista do laboratório é de 1 Jogador, então o Dabby Edy (só do Multiplayer local) não aparece.
  const options=M.roster.map((name,i)=>M.deck[i].multiplayerOnly?'':'<option value="'+i+'">'+escape(name)+(M.speed[i]===null?' · reação ao dano':'')+'</option>').join('');
  openDialog('setup','Escolha seu personagem','<label class="character-pick">Seu personagem<select id="owned-character">'+options+'</select></label><p>Você joga pela equipe azul. A cada nova série, três aliados e quatro adversários são sorteados e jogam como bots.</p>',[{label:'Iniciar batalha',primary:true,run:()=>beginSeries(Number($('owned-character').value))}]);
  const requested=M.roster.indexOf(wanted);
  if(requested>=0)$('owned-character').value=String(requested);
}
// v0.77.0: limpa o visual que um efeito pode ter deixado na carta (animação parada no último quadro, filtro claro de
// morte, deslocamento). As animações do CSS (entrada, brilho da vez) continuam.
function resetCardVisual(button){
 for(const a of button.getAnimations({subtree:true}))if(!(a instanceof CSSAnimation)&&!(a instanceof CSSTransition))a.cancel();
 for(const k of ['filter','translate','rotate','scale','opacity','clipPath','zIndex','visibility'])button.style[k]='';
 button.classList.remove('falling');
}
// O estado de queda só existe durante a ação que eliminou a carta.
function settleCards(){
 for(const button of stage.querySelectorAll('[data-battle-card]')){
  const c=state.cards.find(x=>x.id===button.dataset.battleCard);
  if(!c)continue;
  if(!c.hp){
   Efeitos.estatua.remover(button);
   button.classList.remove('falling');
   continue;
  }
  for(const a of button.getAnimations({subtree:true}))if(a.playState==='finished'&&!(a instanceof CSSAnimation)&&!(a instanceof CSSTransition))a.cancel();
  if(/saturate\(0\)|brightness\(2\)/.test(button.style.filter)&&state.haunt?.target!==c.id)button.style.filter='';
 }
}
function renderTeam(team){
 const row=$('team-'+team);
 const cards=state.cards.filter(c=>c.team===team);
 // Reaproveita as cartas em campo quando chega um reforço. Um novo personagem no mesmo lugar precisa da própria arte.
 if(row.children.length!==cards.length||cards.some((c,i)=>row.children[i].dataset.battleCard!==c.id||row.children[i].dataset.art!==String(c.art))){
  const previous=new Map(Array.from(row.children,button=>[button.dataset.battleCard,button]));
  cards.forEach((c,i)=>{
   let button=previous.get(c.id);
   if(button?.dataset.art!==String(c.art)){
    button=document.createElement('button');
    button.type='button';button.className='combat-card a'+c.art;
    button.dataset.battleCard=c.id;button.dataset.art=c.art;button.dataset.controller=c.controller;
    // A área de clique segue a moldura na perspectiva.
    button.innerHTML=ArenaArt.card(c,true)+'<span class="card-hit" aria-hidden="true"></span>';
   }
   if(row.children[i]!==button)row.insertBefore(button,row.children[i]||null);
  });
  while(row.children.length>cards.length)row.lastElementChild.remove();
 }
 // Perspectiva (v0.70.0): a profundidade é a ordem entre as cartas ainda em campo; quando uma cai, as de trás avançam.
 let depth=0;
 cards.forEach((c,i)=>{
  const button=row.children[i],active=c.hp>0&&state.phase==='active'&&M.current(state)?.id===c.id;
  if(c.hp>0&&button.classList.contains('dead'))resetCardVisual(button);   // voltou na rodada nova
  if(c.hp>0||!busy)button.classList.remove('falling');
  // Carta caída sai da fila: sem profundidade, ela não divide o lugar com a carta que avançou.
  if(c.hp>0||button.classList.contains('falling'))button.dataset.depth=String(depth++);else delete button.dataset.depth;
  button.classList.toggle('is-current',active);
  button.classList.toggle('is-selected',selected===c.id);
  button.classList.toggle('dead',c.hp===0);
  if(c.hp>0&&button.style.visibility==='hidden')FX.restore(button);
  button.classList.toggle('haunt-opponent',state.haunt?.target===c.id);
  button.dataset.dimension=M.inHaunt(state,c)?'assombracao':'';
  const marks=c.hp&&state.phase==='active'?[...c.status.filter(e=>e.type==='stone'||e.type==='book'||e.type==='guitar'||e.type==='vodu').map(e=>e.name)]:[];
  if(c.hp&&state.phase==='active'&&state.cards.some(h=>h.hp&&h.skill==='hunt'&&h.link===c.id))marks.push('Presa');
  button.dataset.passiveMark=!fullEffects()?marks.join(' · '):'';
  const actives=c.hp&&state.phase==='active'?M.activeSupports(state,c.id):[];
  button.setAttribute('aria-label',c.name+(marks.length?', '+marks.join(', '):'')+(actives.length?', apoio ativo: '+actives.map(x=>x.name).join(' e '):'')+', equipe '+teamName(c.team)+', '+c.hp+' de '+c.maxHp+' PV'+(c.controller==='player'?(twoPlayers()?', '+seatLabel(c.id):', seu personagem'):c.botName?', bot '+c.botName:', bot')+(M.inHaunt(state,c)?', outra dimensão':'')+(active?', vez atual':''));
  button.disabled=!c.hp;
  // Marca J1/J2 nas cartas das duas pessoas.
  let tag=button.querySelector('.seat-tag');
  if(twoPlayers()&&c.controller==='player'){if(!tag){tag=document.createElement('span');tag.className='seat-tag';tag.setAttribute('aria-hidden','true');button.append(tag);}tag.textContent='J'+seatOf(c.id);button.dataset.human=seatOf(c.id);}
  else{tag?.remove();delete button.dataset.human;}
  // Dashow Only × WOHS: cada forma tem a própria carta (a arte troca quando a forma muda, depois da animação da troca).
  if(c.skill==='switch'){
   const form=c.secondForm?'wohs':'dashow';
   if(button.dataset.form&&button.dataset.form!==form&&!button.dataset.swapping){ArenaCardEffects.remove?.(button);button.innerHTML=ArenaArt.card(c,true)+'<span class="card-hit" aria-hidden="true"></span>';}
   if(!button.dataset.swapping){button.dataset.form=form;button.dataset.personagem=form;}
   ArenaArt.setAttackName?.(button,c.secondForm?'Heart Attack':ArenaArt.printedAttack(c));
  }
  // v1.7.2: Cavaleiro ULTRA troca para a carta ULTRA do autor (100 de ataque, velocidade 3, fôlego 0, escudo "-").
  if(c.skill==='armor'){
   const face=c.ultra&&c.hp?'ultra':'cavaleiro';
   if(button.dataset.face&&button.dataset.face!==face){window.Efeitos?.cavaleiro?.remover?.(button);ultraHosts.delete(c.id);ArenaCardEffects.remove?.(button);button.innerHTML=ArenaArt.card(c,true)+'<span class="card-hit" aria-hidden="true"></span>';}
   button.dataset.face=face;
  }
  ArenaArt.updateHealth(button,c);
  syncCloak(button,c);
  syncSupportBadges(button,c,team==='blue'?'right':'left');
  ArenaCardEffects.sync(c,button,fullEffects()&&state.phase==='active',busy);
  const manaBadge=button.querySelector('.printed-mana');if(manaBadge)manaBadge.textContent=c.mana;
  const wearSpeed=button.querySelector('.printed-speed');if(wearSpeed)wearSpeed.textContent=M.effectiveSpeed(c)??'—';
  const speedLabel=button.querySelector('.placeholder-speed');if(speedLabel)speedLabel.textContent=M.effectiveSpeed(c)+' VEL';
  const power=M.attackPower(state,c);
  ArenaArt.setAttack(button,c.skill==='sharpen'?Math.round(M.sharpenFraction*100)+'%':power===null?'—':c.hits>1&&power===c.atk?c.baseAtk+'×'+c.hits:ArenaArt.attackLabel(c,power));
 });
}
const supportById=id=>M.supportCards.find(card=>card.id===id);
// v0.92.0 · Identificação dos apoios ativos (referência do autor): enquanto um apoio estiver armado num personagem, o
// ícone da carta de apoio aparece na carta dele, como uma pedra com espessura que balança em 3D. Fica no lado que as
// cartas da frente não cobrem (equipe azul à direita, vermelha à esquerda); com dois apoios, um embaixo do outro.
// Moldura da carta dentro do host. No retrato, o desenho da carta é maior que a caixa (recortada): a moldura sai do próprio svg.
// Usa só medidas de layout (sem getBoundingClientRect), para que as animações das cartas não desloquem a moldura.
function badgeBox(host){
 const shape=window.GoghosCardShape,box=shape?.layoutBox(host),svg=host.querySelector(':scope > svg'),W=host.offsetWidth,H=host.offsetHeight;
 if(!svg||!box||!W||!H)return box;
 const sw=svg.clientWidth,sh=svg.clientHeight;
 if(!sw||!sh||Math.abs(sw-W)<1&&Math.abs(sh-H)<1)return box;
 const cs=getComputedStyle(svg),x=parseFloat(cs.left)||0,y=parseFloat(cs.top)||0;
 const vb=svg.viewBox?.baseVal,VW=vb?.width||1536,VH=vb?.height||2230,s=Math.min(sw/VW,sh/VH),F=shape.FRAME;
 const ox=x+(sw-VW*s)/2,oy=y+sh-VH*s;
 return {left:ox+F.x*s,top:oy+F.y*s,width:F.w*s,height:F.h*s};
}
function placeBadges(host,layer){
 const box=badgeBox(host),W=host.offsetWidth,H=host.offsetHeight;
 if(box?.width&&W&&H)layer.style.cssText='left:'+(box.left/W*100).toFixed(3)+'%;top:'+(box.top/H*100).toFixed(3)+'%;width:'+(box.width/W*100).toFixed(3)+'%;height:'+(box.height/H*100).toFixed(3)+'%';
}
// A carta (ou o desenho do retrato) muda de tamanho sem novo render: a camada dos ícones acompanha.
const badgeHosts=new Set();
const badgeResize=typeof ResizeObserver==='function'?new ResizeObserver(()=>{
 for(const host of badgeHosts){const layer=host.isConnected&&host.querySelector(':scope > .support-badges');if(layer)placeBadges(host,layer);else{badgeHosts.delete(host);badgeResize.unobserve(host);}}
}):null;
function syncSupportBadges(host,c,side){
 const list=c?.hp&&state.phase==='active'?M.activeSupports(state,c.id):[];
 let layer=host.querySelector(':scope > .support-badges');
 if(!list.length&&!layer)return;
 if(!layer){layer=document.createElement('span');layer.className='support-badges';layer.setAttribute('aria-hidden','true');host.append(layer);}
 layer.dataset.side=side;
 // A camada cobre a moldura da carta (em % do botão): os selos acompanham a carta quando ela muda de tamanho.
 placeBadges(host,layer);
 if(!badgeHosts.has(host)){badgeHosts.add(host);badgeResize?.observe(host);}
 const svg=host.querySelector(':scope > svg');if(svg)badgeResize?.observe(svg);
 const want=new Set(list.map(x=>x.id)),animate=fullEffects();
 for(const el of layer.querySelectorAll('.support-badge:not(.sai)'))if(!want.has(el.dataset.support)){
  // O apoio foi gasto (o escudo bloqueou, o soco saiu): a pedra brilha e some.
  if(!animate){el.remove();continue;}
  el.classList.remove('entra');el.classList.add('sai');setTimeout(()=>el.remove(),560);
 }
 list.forEach((x,i)=>{
  let el=layer.querySelector('.support-badge[data-support="'+x.id+'"]:not(.sai)');
  if(!el){
   el=document.createElement('span');el.className='support-badge'+(animate?' entra':'');el.dataset.support=x.id;el.title=x.name;
   el.innerHTML='<span class="sb-gem">'+[6,5,4,3,2,1].map(n=>'<img class="sb-lado" style="--z:'+n+'" alt="" src="'+x.icon+'">').join('')+'<img class="sb-face" alt="'+escape(x.name)+'" src="'+x.icon+'"></span>';
   el.addEventListener('animationend',e=>{if(e.animationName==='sb-entra')el.classList.remove('entra');});
   layer.append(el);
  }
  el.style.setProperty('--i',String(i));
 });
}
const receipts={blue:0,red:0};
let receiptTeam=null,receiptTimer;
function finishOffer(){
 render();schedule();
}
let selectedSupport=null;
function supportTargets(index){
 return M.supportTargets(state,index).filter(c=>!M.supportReason(state,index,c.id));
}
function useSupport(index,id){
 if(busy||!checkTime())return;
 const move=resolveMove(()=>M.activateSupport(state,index,id,now())),result=move.result;
 if(!result)return;
 selectedSupport=null;
 if(!state.haunt&&FX.haunt.active)FX.haunt.exit(true);
 syncTurnClock();
 finishMove(result.text,move);
}
function selectSupport(index){
 selectedSupport=index;
 CardTouch.close(true);
 clearTimeout(aiTimer);
 syncTurnClock();
 render();
 schedule();
}
function openSupport(index){
 const pending=M.pendingSupportReward(state);
 if(pending){if(M.claimSupportReward(state,pending.uid,now(),index))finishOffer();return;}
 if(busy||!checkTime())return;
 if(selectedSupport===index){selectSupport(null);return;}
 const slot=M.hand(state)[index],card=slot&&supportById(slot.id);
 const targets=supportTargets(index);
 if(targets.length===1){useSupport(index,targets[0].id);return;}
 if(targets.length>1){selectSupport(index);return;}
 if(selectedSupport!==null)selectSupport(null);
 note(supportSlots[index],card?(M.supportReason(state,index,M.supportTargets(state,index)[0]?.id)||card.description):'Espaço livre · você recebe um apoio ao completar a volta da fila.');
}
stage.addEventListener('click',event=>{
 if(selectedSupport===null)return;
 const target=event.target.closest('[data-battle-card]');
 if(!target)return;
 event.preventDefault();event.stopPropagation();
 if(supportTargets(selectedSupport).some(c=>c.id===target.dataset.battleCard))useSupport(selectedSupport,target.dataset.battleCard);
},true);
const supportSlots=Array.from({length:M.SUPPORT_LIMIT},(_,index)=>{
 const button=document.createElement('button'),icon=document.createElement('img'),charge=document.createElement('span');
 // v1.5.0: a carga da carta (turnos corridos que faltam) fica num selo sobre o ícone.
 charge.className='support-charge';charge.setAttribute('aria-hidden','true');
 icon.alt='';button.append(icon,charge);button.type='button';button.onclick=()=>openSupport(index);
 $('support-hand').append(button);return button;
});
$('discard-support').onclick=()=>{
 const reward=M.pendingSupportReward(state);
 if(reward&&M.discardSupportReward(state,reward.uid,now()))finishOffer();
};
// v1.7.5: com 3 personagens ou menos em campo, a carga para; a mão mostra o aviso uma vez e as cartas em carga ficam paradas.
let chargeWasFrozen=false;
function renderHand(){
 // v1.11.1: no Coop cada pessoa tem a própria mão (M.handOwner); a etiqueta mostra de quem é a mão com duas pessoas.
 const team=M.handTeam(state),key=M.handOwner?.(state)||team,hand=state.supports[key]||[],offer=$('support-offer'),pending=M.pendingSupportReward(state);
 const owner=M.player(state),etiqueta=twoPlayers()&&owner?'APOIOS · '+seatLabel(owner.id).toUpperCase():'APOIOS PRONTOS',rotulo=$('support-free').previousElementSibling;
 if(rotulo&&rotulo.textContent!==etiqueta)rotulo.textContent=etiqueta;
 const frozen=!!M.chargeFrozen?.(state);
 if(frozen&&!chargeWasFrozen&&hand.some(slot=>slot?.deck&&slot.status==='ready'&&slot.charge<slot.need))say('Só restam 3 personagens ou menos em campo: as cartas de apoio param de carregar.');
 chargeWasFrozen=frozen;
 $('support-hand').classList.toggle('support-frozen',frozen);
 if(receiptTeam!==key){receiptTeam=key;offer.hidden=true;clearTimeout(receiptTimer);}
 // v1.5.0: com o deck na mão, o contador mostra quantas cartas estão carregadas (prontas para usar).
 const charged=slot=>slot?.deck?slot.status==='ready'&&slot.charge>=slot.need:!!slot&&slot.status==='ready';
 $('support-free').textContent=hand.filter(charged).length+'/'+M.SUPPORT_LIMIT;
 supportSlots.forEach((button,index)=>{
  const slot=hand[index],card=slot&&supportById(slot.id),src=card?.icon||'assets/arena/mao-vazia.png';
  if(button.firstChild.getAttribute('src')!==src)button.firstChild.src=src;
  button.dataset.status=slot?.status||'empty';
  const charging=!!slot?.deck&&slot.status==='ready'&&slot.charge<slot.need,left=charging?slot.need-slot.charge:0;
  button.classList.toggle('support-charging',charging);
  button.classList.toggle('support-paused',charging&&frozen);
  button.style.setProperty('--carga',charging?String(slot.charge/slot.need):'1');
  const badge=button.querySelector('.support-charge');if(badge.textContent!==(charging?String(left):''))badge.textContent=charging?String(left):'';
  button.setAttribute('aria-pressed',String(selectedSupport===index));
  button.classList.toggle('support-ready',!busy&&!pending&&supportTargets(index).length>0);
  // v1.5.0: a carta carrega com os turnos corridos e recarrega depois de usada; a Lendária vale 1 vez por partida.
  button.setAttribute('aria-label',(pending?'Trocar ':'Apoio ')+(index+1)+' · '+(card?.name||'vazio')+(!card?'':slot.deck&&slot.status==='spent'?' · Lendária já usada nesta partida':charging?' · carregando: '+slot.charge+' de '+slot.need+' turnos corridos'+(frozen?' · carga parada: 3 personagens ou menos em campo':''):' · pronta'+(card.rarity==='lendario'?' · Lendária: 1 vez por partida':'')));
 });
 const targets=selectedSupport===null?[]:supportTargets(selectedSupport);
 for(const c of state.cards)cardElement(c.id)?.classList.toggle('support-target',targets.includes(c));
 const hint=$('support-target-hint');
 hint.hidden=selectedSupport===null;
 if(!hint.hidden)hint.textContent='Toque na carta destacada para usar '+supportById(hand[selectedSupport]?.id)?.name+'. Toque no apoio de novo para cancelar.';
 $('discard-support').hidden=!pending;
 const latest=state.supportRewards.findLast(r=>(r.team||'blue')===team);
 if(!latest){offer.hidden=true;receipts[team]=0;clearTimeout(receiptTimer);return;}
 if(pending){
  offer.hidden=false;offer.firstElementChild.textContent=supportById(pending.id).name+' · Mão cheia. Clique no apoio que deseja trocar.';
 }else if(latest.claimed&&receipts[team]!==latest.uid){
  receipts[team]=latest.uid;clearTimeout(receiptTimer);offer.hidden=false;
  offer.firstElementChild.textContent='+ '+supportById(latest.id).name+(latest.rarity?' · '+(M.RARITIES.find(r=>r.id===latest.rarity)?.name||''):'')+(latest.rarity==='lendario'?' · 1 vez por partida':'');
  receiptTimer=setTimeout(()=>{if(!M.pendingSupportReward(state))offer.hidden=true;},5000);
 }else if(latest.discarded)offer.hidden=true;
}
const queueSlots=['next','current','last'].map(role=>{
 const button=document.createElement('button');
 button.type='button';
 button.className='queue-card '+role;
 $('queue').append(button);
 return button;
});
function renderQueue(){
 const entries=[M.next(state),M.current(state),state.cards.find(c=>c.id===state.last)];
 const labels=['PRÓXIMO','VEZ ATUAL','ÚLTIMO ATAQUE'];
 entries.forEach((card,index)=>{
  const button=queueSlots[index];
  const key=card?.id||'';
  if(button.dataset.key===key)return;
  const previous=button.lastElementChild;
  button.dataset.key=key;
  button.disabled=!card;
  button.classList.toggle('blue',card?.team==='blue');
  button.classList.toggle('red',card?.team==='red');
  if(card)button.dataset.inspect=card.id;else delete button.dataset.inspect;
  button.setAttribute('aria-label',labels[index]+' · '+(card?card.name+' · '+teamName(card.team):'—'));
  const face=document.createElement('div');
  face.className='queue-face';
  face.setAttribute('aria-hidden','true');
  // Supplied ribbons fill the wedge; a card without one shows its own art cut to the same wedge.
  const ribbon=card&&ArenaArt.ribbon(card),wedge=card&&(card.name==='Penxy'||ArenaArt.isRibbon(ribbon));
  face.innerHTML=(ribbon&&wedge?'<img class="q-art" src="'+ribbon+'" alt="">':ribbon?queueCut(card,ribbon):card?'<img class="q-art q-empty" src="assets/icones-v066/faixa-vazia.png" alt="">':'')+'<span class="queue-chip"><small>'+labels[index]+'</small>'+(card?escape(card.name):'—')+'</span>';
  // Only a change of occupant animates. Pauses and redraws retain the same buttons.
  button.replaceChildren(face);
  if(!previous||!card||reduced||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  button.prepend(previous);
  const timing={duration:360,easing:'ease-in-out'};
  const exit=previous.animate([{opacity:1},{opacity:0,transform:'translateY(7px)'}],timing);
  exit.onfinish=()=>previous.remove();
  face.animate([{opacity:0,transform:'translateY(-7px)'},{opacity:1,transform:'none'}],timing);
 });
}
// v1.12.1: carta sem faixa na fila (Striker, Rayyb, Stally, Dabby Edy, os deuses…): antes a carta inteira, pequena, mostrava
// a moldura, os ícones e até os números impressos (Rayyb, Stally). Agora o rosto, pela mesma janela do painel do jogador,
// fica no meio da cunha (centro em 65% × 50%, janela com 52% da largura; a caixa da fila tem ~1,55 de proporção), a carta
// é recortada na área limpa da arte e a estrela da habilidade entra à esquerda, como nas faixas.
const QUEUE_CUT=Object.freeze({cx:65,cy:50,w:52,aspect:1.55});
function queueCutStyle(card,src){
 const virgem=src===M.profile(card)?.face,win=heroWindow(src,virgem),[l,t,r,b]=heroArea(src,virgem),k=QUEUE_CUT.w/win.w,pct=v=>(+v.toFixed(2))+'%';
 return 'width:'+pct(win.iw*k)+';left:'+pct(QUEUE_CUT.cx-(win.x+win.w/2)*k)+';top:'+pct(QUEUE_CUT.cy-(win.y+win.h/2)*k*QUEUE_CUT.aspect)+
  ';clip-path:inset('+pct(t/win.ih*100)+' '+pct((win.iw-r)/win.iw*100)+' '+pct((win.ih-b)/win.ih*100)+' '+pct(l/win.iw*100)+')';
}
function queueCut(card,src){
 const icon=globalThis.GoghosAbilityIcons?.forCard(M.profile(card));
 return '<span class="q-cut"><img class="q-card" src="'+src+'" style="'+queueCutStyle(card,src)+'" alt="">'+(icon?'<img class="q-estrela" src="'+icon+'" alt="">':'')+'</span>';
}
// v0.99.4: a regra da série no placar. No desafio, os azuis vencem com 1 vitória e Zeneerian precisa de 3.
const seriesRuleLabel=document.querySelector('.championship .clock small');
function seriesRule(){
 if(!seriesRuleLabel)return;
 const boss=state.desafio?M.deck[M.CHALLENGES[state.desafio].boss].name:null,blue=M.winsNeeded(state,'blue'),red=M.winsNeeded(state,'red');
 const html=boss?'VOCÊ: '+blue+'<br>'+boss.toUpperCase()+': '+red:'PRIMEIRO A '+blue+' VITÓRIAS';
 if(seriesRuleLabel.dataset.rule===html)return;
 seriesRuleLabel.dataset.rule=html;seriesRuleLabel.innerHTML=html;
 seriesRuleLabel.setAttribute('aria-label',boss?'Os azuis vencem a série com '+blue+' vitória; '+boss+' precisa de '+red+'.':'Vence a primeira equipe com '+blue+' vitórias.');
}
function render(){hideTip();queueMicrotask(syncSwitchAura);
 if(!busy)queueMicrotask(syncVodu);   // v1.12.0: alfinete do Dabby Edy na carta do marcado
 FX.haunt.setVisible(M.inHaunt(state,M.current(state)));
 document.body.dataset.phase=state.phase;document.body.dataset.desafio=state.desafio||"";
 for(const team of ['blue','red']){renderTeam(team);$('score-'+team).textContent=state.score[team];$('pips-'+team).innerHTML=Array.from({length:M.winsNeeded(state,team)},(_,i)=>'<i class="'+(i<state.score[team]?'filled':'')+'"></i>').join('');}
 seriesRule();
 renderHand();syncHunts();syncGuitars();syncCelestialAuras();syncOniAuras();syncEndrikAuras();syncSleepStun();syncKnightArmor();syncUltra();syncHypnosis();renderFragments();syncGods();
 syncTurnClock();
 $('red-alive').textContent=alive('red').length+'/'+state.cards.filter(c=>c.team==='red').length;$('blue-alive').textContent=alive('blue').length+'/'+state.cards.filter(c=>c.team==='blue').length;
 $('pass-turn').disabled=state.phase!=='active'||state.paused||busy||selectedSupport!==null||isAutomatic()||!!M.pendingSupportReward(state);
 $('round').textContent='RODADA '+state.round;$('pause').disabled=state.phase!=='active';$('pause').textContent=state.paused?'Retomar':'Pausar';document.body.classList.toggle('paused',state.paused);
 const current=M.current(state);
 renderQueue();syncAuras();
 const owner=player();
 $('owned-name').textContent=owner?.name||'—';
 const control=$('owned-name').parentElement;control.firstChild.textContent=twoPlayers()&&owner?seatLabel(owner.id).toUpperCase()+' ':'SEU PERSONAGEM ';control.dataset.seat=twoPlayers()&&owner?seatOf(owner.id):'';
 $('action-hint').textContent=state.phase==='finished'?'Série encerrada.':state.paused?'Ações pausadas. O relógio continua.':busy?'Resolvendo ataque…':state.blockedTurn?state.blockedTurn:M.automaticTurn(state)?M.deck[current.art].title+' · ação automática':isAutomatic()?'O computador está escolhendo o alvo.':current?.role==='Mago'&&!(current.mana>=1)&&current.controller==='player'?'Sem mana: o Mago precisa de 1 de mana para atacar. Use uma habilidade ou passe a vez (a mana volta a cada dois turnos).':current?.skill==='duel'?'I Magnum · clique no oponente: o Sheriff rola o d6 (1–3 elimina, 4–6 erra).':current?.atk===null?'Este personagem não tem ataque básico. Use uma habilidade disponível ou passe a vez.':current?.skill==='guitar'&&current.link?'Sharp Guitar · clique em um oponente para recuperar a guitarra e atacar.':'Clique no oponente para escolher o alvo.';
 updateInspector();CardTouch.refresh();
 $('battle-message').dataset.tone=state.phase==='active'&&current?(current.controller==='player'?'player':current.team):'';
 $('battle-message').dataset.seat=state.phase==='active'&&current?.controller==='player'&&twoPlayers()?seatOf(current.id):'';
 if(state.phase==='active')say(state.paused?'Ações pausadas.':state.blockedTurn?current.name+' · '+state.blockedTurn:busy?'Ataque em andamento…':(current.controller==='bot'?current.name+' · '+(current.botName||'bot da equipe '+teamName(current.team))+(botIntent?.id===current.id&&botIntent.revision===state.revision&&botIntent.reason?' · '+botIntent.reason:''):(twoPlayers()?seatLabel(current.id)+' · sua vez · ':'Sua vez · ')+current.name));
 announceSeat();
}
function abilityText(c){
 const p=M.deck[c.art];
 if(c.skill==='hunt'&&c.link)return p.title+' · '+p.description+' Presa atual: '+state.cards.find(t=>t.id===c.link).name+'.';
 if(p.title)return p.title+' · '+p.description;
 if(c.name==='Penxy')return 'Garra Fantasma · 140 de ataque. Assombração leva um rival à mente de Penxy. Os dois alternam ataques e o rival recebe −1 VEL até a saída. Penxy pode usar Assombração novamente assim que sair.';
 return 'Ataque impresso: '+ArenaArt.printedAttack(c)+'. As regras de ativação da habilidade ainda aguardam definição.';
}
// v0.94.0: painel do jogador refeito pela referência — arte centralizada sobre a aura da equipe, barra de vida vermelha
// inclinada com o coração, faixa preta do dano, gema de velocidade e a estrela da habilidade na ponta da barra.
// Recorte (sem fundo) quando existe. --h é a altura da arte, --r e --b afastam da borda direita e de baixo (px do palco);
// as artes cortadas na lateral encostam na borda da tela, então o corte não aparece.
const HERO_CUTOUTS=Object.freeze({
 Penxy:{src:'assets/estatisticas-v090/penxy.webp',h:290,r:56,b:104,solto:true},
 Sarck:{src:'assets/menu-v036/character-2.webp',h:370,r:6,b:-34},
 Unicorn:{src:'assets/menu-v036/character-0.webp',h:350,r:0,b:-14},
 Sam:{src:'assets/menu-v036/character-1.webp',h:340,r:0,b:18},
 Nully:{src:'assets/menu-v036/character-3.webp',h:280,r:0,b:22},
 Mike:{src:'assets/menu-v036/character-4.webp',h:360,r:0,b:-30},
 Eletric:{src:'assets/modos-v089/eletric.webp',h:320,r:0,b:30},
 Petra:{src:'assets/modos-v089/petra.webp',h:360,r:0,b:14},
 Chama:{src:'assets/modos-v089/chama.webp',h:310,r:50,b:70,solto:true}
});
// Sem recorte: a janela da arte da carta virgem (sem os números impressos). Carta antiga (1536 × 2048) para quem não tem virgem.
// v1.12.1 (revisão de enquadramento): a janela fixa (318, 198, lado 444) deixava rostos na borda e mostrava pedaços da
// moldura da carta (o losango do topo, o cristal da direita, a faixa creme e a estrela embaixo). Agora cada arte tem a
// própria janela [x, y, largura] em px da imagem, dentro da área limpa da arte (x 305–765, y 215–648 na carta virgem):
// rosto no centro, olhos perto do terço de cima quando a arte deixa, queixo sempre dentro (regra do headroom/terço
// superior de retrato). A altura segue a proporção da janela do painel (236 × 266 menos a borda de 10 px).
const HERO_CAIXA=246/216;
const HERO_PADRAO=Object.freeze({virgem:[385,215,380,960,1280],antiga:[616,344,608,1536,2048]});
const HERO_JANELAS=Object.freeze({
 'assets/arena/deuses/zeneerian-virgem.webp':[322,215,380],'assets/arena/deuses/zedia-virgem.webp':[315,215,380],
 'assets/cartas-virgens-v066/vaglar-preto.webp':[384,248,351],'assets/cartas-virgens-v066/linix.webp':[392,223,373],
 'assets/cartas-virgens-v066/draktar.webp':[340,215,380],'assets/cartas-virgens-v066/daztirry.webp':[370,215,380],
 'assets/cartas-virgens-v066/zuri.webp':[404,248,351],'assets/cartas-virgens-v066/rayvilin.webp':[414,248,351],
 'assets/cartas-virgens-v066/dashow-only.webp':[353,223,373],'assets/cartas-virgens-v066/pullys.webp':[399,236,362],
 'assets/cartas-virgens-v066/jonh.webp':[399,273,329],'assets/cartas-virgens-v066/dd-x.webp':[391,298,307],
 'assets/cartas-virgens-v066/sheriff-verde.webp':[447,286,318],'assets/cartas-virgens-v066/wohs.webp':[392,223,373],
 // Sem carta virgem: Rayyb na carta antiga (1536 × 2048) e Stally na arte da arena (609 × 1017).
 'assets/characters-v047/Original-Base77_20261024001601.png':[628,465,505,1536,2048],'assets/arena/stally.webp':[245,170,290,609,1017]
});
// Área limpa da arte [esquerda, topo, direita, base] em px da imagem: o que fica dentro da moldura, sem a coluna de ícones,
// o nome, os números impressos e a estrela. Usada para recortar a carta na fila de vez.
const HERO_AREAS=Object.freeze({virgem:[305,215,765,648],antiga:[488,344,1224,1037],
 'assets/characters-v047/Original-Base77_20261024001601.png':[300,230,1240,1040],'assets/arena/stally.webp':[170,90,545,500]});
function heroArea(src,virgem){return HERO_AREAS[src]||HERO_AREAS[virgem?'virgem':'antiga'];}
function heroWindow(src,virgem){
 const [x,y,w,iw=960,ih=1280]=HERO_JANELAS[src]||HERO_PADRAO[virgem?'virgem':'antiga'];
 return {x,y,w,h:w*HERO_CAIXA,iw,ih};
}
function heroArt(c){
 const cut=HERO_CUTOUTS[c.name];
 if(cut)return {kind:'recorte',...cut};
 const profile=M.profile(c),src=profile.face||profile.image;
 if(!src)return {kind:'vazio'};
 const win=heroWindow(src,!!profile.face);
 // Recorte da janela em % do fundo: tamanho = largura da imagem / largura da janela; posição = deslocamento / sobra.
 const pct=v=>(+v.toFixed(2))+'%';
 return {kind:'janela',src,size:pct(win.iw/win.w*100),x:pct(win.x/(win.iw-win.w)*100),y:pct(win.y/(win.ih-win.h)*100)};
}
function heroMarkup(c){
 const a=heroArt(c),name=escape(c.name);
 const sparks=Array.from({length:7},(_,i)=>'<i style="--k:'+i+'"></i>').join('');
 let figure='<strong class="hero-vazio">?</strong>';
 if(a.kind==='recorte')figure='<img class="hero-img" src="'+a.src+'" alt="'+name+'" draggable="false" style="--h:'+a.h+'px;--r:'+a.r+'px;--b:'+a.b+'px">';
 if(a.kind==='janela')figure='<span class="hero-janela" role="img" aria-label="'+name+'"><span class="hero-janela-arte" style="background-image:url(\''+a.src+'\');background-size:'+a.size+' auto;background-position:'+a.x+' '+a.y+'"></span></span>';
 return '<span class="hero-aura" aria-hidden="true"><i></i><i></i></span><span class="hero-brilhos" aria-hidden="true">'+sparks+'</span>'+
  // Três camadas, uma animação cada: entrada (hero-arte), golpe/cura (hero-corpo) e flutuação (a arte).
  '<span class="hero-arte'+(a.solto?' solto':'')+'"><span class="hero-corpo">'+figure+'</span></span><span class="hero-apoios"></span>';
}
// Golpe ou cura no personagem do jogador: um pulso curto no painel (tremida vermelha ou brilho verde).
function heroPulse(root,kind){
 if(!fullEffects())return;
 root.classList.remove('hero-dano','hero-cura');void root.offsetWidth;root.classList.add(kind);
 clearTimeout(root._heroPulse);root._heroPulse=setTimeout(()=>root.classList.remove(kind),760);
}
// O número da vida corre até o valor novo (sem animação, troca na hora).
function heroCount(el,to){
 const from=Number(el.dataset.n);el.dataset.n=to;cancelAnimationFrame(el._heroCount);
 if(!fullEffects()||!Number.isFinite(from)||from===to){el.textContent=to;return;}
 const start=performance.now(),span=Math.min(620,260+Math.abs(to-from)*1.5);
 const step=t=>{const k=Math.min(1,(t-start)/span),e=1-Math.pow(1-k,3);el.textContent=Math.round(from+(to-from)*e);if(k<1)el._heroCount=requestAnimationFrame(step);};
 el._heroCount=requestAnimationFrame(step);
}
function updateInspector(){
 const c=player(),panel=$('inspector'),portrait=$('portrait'),inspectorRoot=portrait.closest('.character-inspector')||portrait;
 const ability=document.querySelector('[data-slot=ability]');
 ability.disabled=!c;
 if(!c){
  panel.replaceChildren();portrait.replaceChildren();delete panel.dataset.owner;delete portrait.dataset.hp;
  inspectorRoot.classList.remove('is-critical','is-down','hero-dano','hero-cura');
  ability.replaceChildren();return;
 }
 if(panel.dataset.owner!==c.name){
  panel.dataset.owner=c.name;
  // v0.94.0: arte centralizada sobre a aura (recorte ou janela da carta virgem), sem os números impressos da carta.
  const hero=heroArt(c);
  portrait.className='hero-portrait';portrait.dataset.arte=hero.kind;portrait.dataset.team=c.team;
  portrait.innerHTML=heroMarkup(c);delete portrait.dataset.hp;
  inspectorRoot.dataset.team=c.team;inspectorRoot.classList.remove('hero-dano','hero-cura');
  inspectorRoot.classList.remove('hero-entra');void inspectorRoot.offsetWidth;inspectorRoot.classList.add('hero-entra');
  panel.innerHTML='<h2'+(c.name.length>9?' class="nome-longo"':'')+'>'+escape(c.name)+'</h2><div class="stat-life"><span class="damage-trail" aria-hidden="true"></span><i></i><strong></strong><small>PV</small><img src="'+('assets/player-panel-v048/heart.png')+'" alt="Vida"></div><div class="stat-def" aria-hidden="true"></div><div class="stat-speed" role="img"><b></b></div><div class="stat-detail"><b></b><img src="'+('assets/player-panel-v048/damage.png')+'" alt="Dano"><span>ATK</span></div>';
  // v0.99.3: o botão Detalhes do painel só abria a caixa de descrição da carta, que saiu do jogo; saiu junto.
  ability.innerHTML=ArenaArt.emblem(c)+'<span>HABILIDADE</span>';
  ability.setAttribute('aria-label','Habilidade de '+c.name);
  ability.querySelector('span').textContent=M.deck[c.art].title||'HABILIDADE';
 }
 if(c.skill==='celestial'){
  const used=state.celestialUsed.includes(c.id);
  ability.disabled=used;
  ability.querySelector('span').textContent=used?'ESTRELA CELESTE USADA':'ESTRELA CELESTE';
 }
 if(c.name==='Penxy'){
  const inside=state.haunt?.owner===c.id;
  ability.querySelector('span').textContent='ASSOMBRAÇÃO';
  ability.setAttribute('aria-label',inside?'Assombração ativa':'Usar Assombração');
 }
 const life=panel.querySelector('.stat-life');
 if(ArenaArt.setMeterState(life,c))life.style.setProperty('--missing-hp',(100*ArenaArt.missingFraction(c))+'%');
 heroCount(panel.querySelector('.stat-life strong'),c.hp);
 // Golpe (vida caiu) ou cura (vida subiu) no mesmo personagem: pulso no painel. Abaixo de 30%: estado crítico.
 const before=Number(portrait.dataset.hp);
 if(portrait.dataset.hp!==undefined&&before!==c.hp)heroPulse(inspectorRoot,c.hp<before?'hero-dano':'hero-cura');
 portrait.dataset.hp=c.hp;
 inspectorRoot.classList.toggle('is-critical',ArenaArt.isCritical(c));
 inspectorRoot.classList.toggle('is-down',c.hp<=0);
 panel.querySelector('.stat-detail b').textContent=c.skill==='sharpen'?Math.round(M.sharpenFraction*100)+'%':ArenaArt.attackLabel(c,M.attackPower(state,c)??'—');
 // Gema de velocidade: a velocidade atual (com bônus e lentidão); some para quem não tem velocidade.
 const speed=M.effectiveSpeed(c),gem=panel.querySelector('.stat-speed');
 gem.hidden=speed===null||speed===undefined;gem.querySelector('b').textContent=speed??'';
 gem.setAttribute('aria-label','Velocidade '+(speed??'—'));
 syncSupportBadges(portrait.querySelector('.hero-apoios'),c,'left');
 for(const el of document.querySelectorAll('[data-battle-card]'))el.classList.toggle('is-selected',el.dataset.battleCard===selected);
}
function inspect(id){
 const c=state.cards.find(c=>c.id===id);if(!c)return;
 selected=id;updateInspector();
}
function lockAction(){
 CardTouch.close();clearTimeout(aiTimer);busy=true;stopSwitchAura();syncTurnClock();
 activeAction=new AbortController();
 watchAction(activeAction);
 return activeAction.signal;
}
// Proteção (v0.81.0): se um efeito nunca terminar, a ação é liberada depois de 45 s de jogo (sem contar pausa e diálogos),
// em vez de a partida ficar presa em "Ataque em andamento…". Se o golpe ainda não tinha acontecido, a vez continua.
const ACTION_WATCHDOG_MS=45000;
function watchAction(action){
 let idle=0;
 const timer=setInterval(()=>{
  if(action.signal.aborted||activeAction!==action){clearInterval(timer);return;}
  if(state.paused||dialog.open||document.hidden)return;
  if((idle+=500)<ACTION_WATCHDOG_MS)return;
  clearInterval(timer);console.warn('Efeito sem fim: ação liberada pela proteção da arena.');
  action.abort();FX.clear();window.DdxFX?.clear();clearGuitars();
  activeAction=null;busy=false;selected=state.playerId;settleCards();render();syncBond();
  if(state.phase==='round-end'||state.phase==='finished')showResult();else schedule();
 },500);
}
function finishAction(signal){
 if(signal.aborted)return;
 activeAction=null;busy=false;selected=state.playerId;settleCards();render();syncBond();
 if(state.phase==='round-end'||state.phase==='finished')showResult();else schedule();
}
async function whenPlaying(signal){
 while(!signal.aborted&&(state.paused||dialog.open||document.hidden))await wait(60);
 return !signal.aborted;
}
async function changeHaunt(actor,target,controller){
 if(!checkTime()||busy||state.paused||dialog.open||state.phase!=='active'||actor!==M.current(state)||actor.controller!==controller)return;
 if(!M.enterHaunt(state,actor.id,target?.id,controller,now()))return;
 const signal=lockAction();
 render();say('Assombração · '+target.name+' entrou em outra dimensão com Penxy.');
 try{if(fullEffects())await FX.haunt.enter(cardElement(actor.id),cardElement(target.id),{signal});}
 finally{finishAction(signal);}
}
function perform(targetId,controller='player',mana){
 if(!checkTime()||busy||state.paused||dialog.open||state.phase!=='active')return false;
 const actor=M.current(state),victim=M.attackCandidate(state,actor?.id,targetId,controller);
 if(!victim)return false;
 // Mago (v0.77.0): o ataque gasta 1 de mana; cada mana adicional acrescenta 10%. Com só 1 de mana, ataca direto.
 if(actor.role==='Mago'&&mana===undefined&&controller==='player'&&actor.mana>1&&M.attackTarget(state,actor.id,targetId,controller)){
  openDialog('mana','Mana do ataque','<p>'+actor.name+' · '+actor.mana+'/3 de mana. O ataque gasta 1 de mana; cada mana adicional acrescenta 10%.</p>',
   Array.from({length:actor.mana},(_,i)=>({label:(i+1)+' mana'+(i?' · +'+(10*i)+'%':''),run:()=>{closeDialog();perform(targetId,controller,i+1);}})));
  return true;
 }
 mana??=controller==='bot'?(actor.mana??0):actor.role==='Mago'?1:0;
 const target=cardElement(targetId),source=cardElement(actor.id),signal=lockAction();
 const visuals=fullEffects(),wasHaunted=!!state.haunt;
 const blocked=!M.attackTarget(state,actor.id,targetId,controller);
 async function aimFeedback(){
  if(!visuals)return;
  try{
   await Efeitos.naMira(target,source,{...effectOptions(signal),velAtacante:M.effectiveSpeed(actor),velStriker:M.effectiveSpeed(victim),forcar:blocked?'bloquear':'revelar'});
  }catch(error){console.warn('Na Mira',error);}
 }
 if(blocked){
  aimFeedback().finally(()=>{
   if(signal.aborted)return;
   finishAction(signal);
   say('Sem alvo · '+actor.name+' é rápido demais para perceber Striker.');
  });
  return true;
 }
 const katana=M.prepareKatana(state,actor,victim),combo=M.prepareCombo(actor,victim,state);
 const rayvilinRoll=undefined;
 // Sheriff (v0.72.0): os dados do I Magnum e do Duelista saem antes da animação; o ensaio diz quem cai de fato.
 const magnum=M.prepareMagnum(actor,state),duel=M.prepareDuel(actor,victim,state),heart=actor.skill==='switch'&&!!actor.secondForm;
 const plan=magnum||duel||actor.skill==='armor'&&actor.ultra||['switch','stone','fish','heal','katana','shark','combo','fire','kick','sleep','vodu'].includes(actor.skill)?rehearse(copy=>M.attack(copy,actor.id,targetId,now(),controller,katana,combo,rayvilinRoll,mana,magnum,duel)):null;
 const planned=plan?.result||null,landed=!planned||planned.damage>0;
 const ownNumber=(johnFx&&actor.skill==='guitar')||['immune','combo','celestial','air','oni','hunt','aim','duel','switch','stone','fish','heal','katana','shark'].includes(actor.skill)||(actor.skill==='sharpen'&&victim.skill!=='immune')||
  (actor.skill==='kick'&&!!window.Efeitos?.stally)||(actor.skill==='sleep'&&!!window.Efeitos?.rayyb)||(actor.skill==='armor'&&!!actor.ultra&&!!window.Efeitos?.cavaleiro)||(actor.skill==='vodu'&&!!window.Efeitos?.dabby);
 let result=null,finalMove=null,damageFx=Promise.resolve(),sheriffShot=null,nullyExecution=false,contactTiming;
 const contactEffects=[];
 // Fim da animação do ataque: a carta que defendeu um golpe único fica protegida da reação de dano até aqui.
 let visualDone;
 const attackVisual=new Promise(resolve=>{visualDone=resolve;});
 target.classList.remove('tc-hit');
 function impact(){
  if(result||signal.aborted)return;
  const strike=()=>M.attack(state,actor.id,targetId,now(),controller,katana,combo,rayvilinRoll,mana,magnum,duel);
  const move=finalMove=resolveMove(()=>plan?plan.replay(strike):strike());
  move.deferSharks=true;   // v0.99.6: o Devorador do Endrik entra depois da animação do golpe (resolveAttack)
  move.deferTurnStart=true;   // v1.4.0: o dado de acordar e a estrelinha do stun entram depois da queda (resolveAttack)
  move.contactTiming=contactTiming;
  move.visualDone=attackVisual;
  if(ownNumber)move.ownDamageNumberTarget=targetId;
  result=move.result;
  if(!result)return;
   if(result.defeated)target.classList.add('falling');
  render();
  const transferred=move.received?.find(h=>h.target===targetId&&h.recipient!==targetId);
  const special=transferred||victim.skill==='protect';
  const effects=[presentMove(move,signal)];
  if(visuals&&!move.blocks.some(hit=>hit.recipient===targetId)&&!special&&!ownNumber&&!['celestial','hunt'].includes(victim.skill)&&!(johnFx&&victim.skill==='guitar')&&result.damage>0&&actor.skill!=='protect'&&!move.reactions.some(hit=>hit.reaction==='revide'&&hit.recipient===targetId))effects.push(victim.skill==='book'?VaglarFX.damage(target,result.damage):victim.skill==='fish'&&window.Efeitos?.ddx?Efeitos.ddx.dano(target,result.damage,effectOptions(signal)):FX.damage(target,result.damage,{sound:actor.name!=='Penxy'}));   // v1.10.0: o DD-X leva o golpe como gelatina
  damageFx=Promise.all(effects);
  const formFall=move.formFalls?.[0];
  say(result.presence?'Presença · '+result.presence.map(d=>state.cards.find(c=>c.id===d.id).name+' −'+d.damage).join(' · '):formFall?formFall.fallen+' caiu · '+formFall.entered+' assume o lugar e perde a troca.':result.duel?'Duelista · '+actor.name+' tirou '+result.duel.dado+(result.duel.eliminou?' e '+victim.name+' sacou primeiro: '+actor.name+' eliminado!':' · resistiu ao saque do '+victim.name+(result.duel.damage?' e perdeu '+result.duel.damage+' PV.':'.')):
      result.series?victim.name+' · '+seriesLabel(result.series):move.defenses.some(d=>d.kind==='rearguard')?'Retaguarda · ataque anulado!':move.postures?.length?'Postura quebrada · '+state.cards.find(c=>c.id===move.postures[0].target).name+' fez '+M.PARRY_STREAK+' Parry seguidos e sofre o golpe!':result.parried?'Parry · '+victim.name+' bloqueou o ataque!':result.dodged?victim.name+' esquivou!':
      result.magnum?'I Magnum · '+actor.name+' tirou '+result.magnum.dado+(result.magnum.eliminou?' · '+victim.name+' eliminado!':result.magnum.dado>=4?' · o tiro passou raspando.':result.damage?' · '+victim.name+' perdeu '+result.damage+' PV.':' · sem efeito.'):
      result.rayvilin?'Oxtail · '+actor.name+' tirou '+result.rayvilin.dado+' no d6 · '+(result.rayvilin.petrificado?'alvo petrificado':'alvo resistiu'):
      transferred?'Meu Herói · Z-Zus recebeu '+transferred.damage+' de dano por '+victim.name:
      actor.skill==='fire'&&victim.skill!=='immune'?'Fire Ball · '+victim.name+' em chamas':(result.fury?.bonus?'Fúria (+'+result.fury.bonus+') · ':'')+(result.defeated?'Eliminado! ':'')+'−'+result.damage+' PV em '+victim.name);
  return special||victim.skill==='celestial'?undefined:result.damage;
 }
 function showTargetContact(id){
  impact();
  for(const defense of finalMove?.defenses||[]){
   if(defense.aimedAt===id&&isContactDefense(defense))contactEffects.push(showContactDefense(defense,signal,{rapido:true,until:attackVisual}));
  }
  const hit=finalMove?.hits.find(h=>h.target===id&&h.source===actor.id&&!h.burn);
  return hit?.recipient===id?hit.damage:0;
 }
 async function resolveAttack(){
  try{
   if(M.isCloaked(state,victim)){
    await aimFeedback();
    if(!await whenPlaying(signal))return;
   }
   if(duel&&visuals&&window.Efeitos?.duelista){
    // Duelista: quem ataca o Sheriff rola o d6. Com 4–6 o Sheriff saca primeiro e o ataque não acontece.
    say('Duelista · '+actor.name+' rola o d6 contra o '+victim.name+'.');
    const drawn=duel.face>=4;
    const shown=await Efeitos.duelista(target,source,{...effectOptions(signal),dado:duel.face,eliminado:!!planned?.attackerDefeated,
     onImpacto:()=>{if(drawn&&!result){if(planned?.attackerDefeated)source.classList.add('falling');impact();}}});
    if(drawn&&!result&&await whenPlaying(signal))impact();
    if(!result?.attackerDefeated)shown?.restaurar?.();
    if(!drawn&&!await whenPlaying(signal))return;
   }
   if(result?.duel){
    // O saque do Sheriff já resolveu o ataque.
   }else if(visuals&&actor.skill==='rearguard'){
    await mikeFx.attack({source,target,onImpact:()=>{if(!state.paused&&!dialog.open&&!document.hidden)impact();}});
   }else if(visuals&&actor.skill==='aim'){
    say('AWM · Striker → '+victim.name);
    await Efeitos.awm(source,target,{...effectOptions(signal),dano:M.attackPower(state,actor),onImpacto:impact});
   }else if(visuals&&actor.skill==='hunt'){
    draktarAudio();
    const hunted=actor.link===targetId&&victim.skill!=='immune';
    if(!hunted)contactTiming='series';
    const options={damage:hunted?M.deck[actor.art].huntDamage:actor.baseAtk,hits:actor.hits,beforeImpact:()=>whenPlaying(signal),onImpact:index=>{
     impact();
     if(!hunted){
      contactEffects.push(showSeriesDefense(result?.series,index,actor,signal));
      const blow=result?.series?.strikes[index];
      if(blow)return blow.recipient===targetId?blow.damage:0;
      return null;
     }
     const hit=finalMove?.hits.find(h=>h.source===actor.id&&h.target===targetId&&!h.burn);
     return hit?.recipient===targetId&&hit.damage>0?hit.damage:null;
    }};
    if(hunted)await DraktarFX.strike(source,target,options);
    else await DraktarFX.attack(source,target,options);
   }else if(visuals&&actor.skill==='switch'&&landed&&window.Efeitos?.[heart?'heartAttack':'lazerDescharge']){
    const dano=planned?.damage||M.attackPower(state,actor);
    if(heart){
     // WOHS (segunda forma): a alma arranca o coração do alvo; com o golpe fatal o monitor fica reto.
     say('Heart Attack · WOHS → '+victim.name);
     await Efeitos.heartAttack(source,target,{...effectOptions(signal),dano,fatal:!!planned?.defeated,arte:wohsArt(),onImpacto:impact});
    }else{
     say('Lazer Descharge · '+actor.name+' → '+victim.name);
     await Efeitos.lazerDescharge(source,target,{...effectOptions(signal),dano,onImpacto:impact});
    }
   }else if(visuals&&actor.skill==='duel'&&magnum&&planned&&!planned.dodged&&!planned.parried&&window.Efeitos?.magnum){
    // I Magnum: 1–3 elimina na hora, 4–6 passa raspando. A Retaguarda, a imunidade ou a proteção podem anular o tiro.
    say('I Magnum · '+actor.name+' → '+victim.name);
    sheriffShot=await Efeitos.magnum(source,target,{...effectOptions(signal),dado:magnum.face,eliminado:!!planned.magnum?.eliminou,onImpacto:impact});
    if(!result?.defeated)sheriffShot?.restaurar?.();
   }else if(visuals&&actor.skill==='oni'&&window.Efeitos?.espetoDoMedo){
    say('Espeto do Medo · Daztirry → '+victim.name);
    await Efeitos.espetoDoMedo(source,target,{...effectOptions(signal),dano:M.attackPower(state,actor),oni:!!actor.lease,onImpacto:impact});
   }else if(visuals&&actor.skill==='air'&&window.Efeitos?.ataqueAereo){
    const neighbors=M.airNeighbors(state,actor,victim).map(c=>cardElement(c.id));
    contactTiming='targets';
    await Efeitos.ataqueAereo(source,target,neighbors,{...effectOptions(signal),dano:M.attackPower(state,actor),danoArea:M.deck[actor.art].areaDamage,
     onImpacto:card=>showTargetContact(card.dataset.battleCard)});
   }else if(visuals&&actor.skill==='immune'&&window.Efeitos?.zeneerian){
    // Presença (v0.88.0): a onda de nanquim atinge todos os oponentes; esquiva e Parry falham.
    say('Presença · Zeneerian atinge todos os oponentes.');
    const foes=state.cards.filter(c=>c.hp&&c.team!==actor.team).sort((a,b)=>(b.id===targetId)-(a.id===targetId)||a.slot-b.slot);
    const reacoes=foes.map(c=>c.status.some(e=>['stone','sleep','stun','hypnosis'].includes(e.type))?null:c.role==='Assassin'?'esquiva':c.role==='Fighter'&&M.profile(c).cardBadge?'parry':null);
    let resolved=false;
    await Efeitos.zeneerian.presenca(source,foes.map(c=>cardElement(c.id)).filter(Boolean),{...effectOptions(signal),dano:M.attackPower(state,actor),reacoes,
     onImpacto:()=>{if(!resolved){resolved=true;impact();}}});
    if(!resolved)impact();
   }else if(visuals&&actor.skill==='electric'&&window.Efeitos?.trovao3000W){
    say('3000W · Eletric eletrocuta toda a equipe adversária.');
    const targets=state.cards.filter(c=>c.hp&&c.team!==actor.team&&M.sameWorld(state,actor,c)&&
      (c.id===targetId||c.skill!=='immune'&&(!M.isCloaked(state,c)||M.effectiveSpeed(actor)<=M.effectiveSpeed(c)))).map(c=>cardElement(c.id)).filter(Boolean);
    contactTiming='targets';
    await Efeitos.trovao3000W(source,targets,{...effectOptions(signal),dano:M.attackPower(state,actor),
     onImpacto:(_,card)=>showTargetContact(card.dataset.battleCard)});
   }else if(visuals&&actor.skill==='soul'&&window.Efeitos?.soul){
    say('Soul · '+actor.name+' → '+victim.name);
    await Efeitos.soul(source,target,{...effectOptions(signal),dano:M.attackPower(state,actor)+Math.round(actor.atk*Math.max(0,mana-(actor.role==='Mago'?1:0))/10),onImpacto:impact});
   }else if(visuals&&actor.skill==='zuri'&&window.Efeitos?.espadaPrimordial){
    say('Espada Primordial · Zuri → '+victim.name);
    await Efeitos.espadaPrimordial(source,target,{...effectOptions(signal),dano:actor.baseAtk,onImpacto:impact});
   }else if(visuals&&actor.skill==='stone'&&window.Efeitos?.oxtail){
    say('Oxtail · Rayvilin → '+victim.name);
    // O número do açoite é o dano real (armadura, esquiva e proteção mudam o valor); com 0, o efeito não mostra número.
    await Efeitos.oxtail(source,target,{...effectOptions(signal),dano:planned?planned.damage:actor.baseAtk,onImpacto:impact});
   }else if(visuals&&actor.skill==='armor'&&actor.ultra&&window.Efeitos?.cavaleiro){
    // v1.7.0: no Modo ULTRA, a Scalibur do autor (a espada-obelisco descendo sobre o alvo) com o dano real do ensaio.
    say('Scalibur · ULTRA · '+actor.name+' → '+victim.name);
    ultraCard(actor.id);
    await Efeitos.cavaleiro.ataque(source,target,{...effectOptions(signal),dano:planned&&planned.damage>0?planned.damage:null,onImpacto:()=>{
     if(!state.paused&&!dialog.open&&!document.hidden)impact();
    }});
   }else if(visuals&&actor.skill==='armor'){
    say('Scalibur · '+actor.name+' → '+victim.name);
    await knightFx.attack({source,target,onImpact:()=>{
     if(!state.paused&&!dialog.open&&!document.hidden)impact();
    }});
   }else if(visuals&&actor.skill==='combo'){
    const effect=combo?Efeitos.megaCombo:Efeitos.soco,series=planned?.series;
    const dados=combo&&series?combo.slice(0,series.strikes.length+(series.repeat===null?0:1)):combo;
    const golpes=combo&&series?.strikes.map(blow=>blow.dodged?'ESQUIVA':blow.parried?'PARRY':blow.recipient===targetId&&blow.damage>0?'−'+blow.damage:'');
    if(golpes)contactTiming='series';
    await effect(source,target,{...effectOptions(signal),dano:actor.baseAtk,dados,golpes,
     onGolpe:(i,_,valid)=>{if(valid&&golpes)contactEffects.push(showSeriesDefense(series,i,actor,signal,false));},
     interrompido:!!series&&series.repeat===null,onImpacto:()=>{const damage=impact();return golpes?undefined:damage;}});
   }else if(visuals&&actor.skill==='sharpen'&&victim.skill!=='immune'){
    await Efeitos.afiacao(source,target,{...effectOptions(signal),vidaTotal:victim.maxHp,pct:M.sharpenFraction,onImpacto:impact});
   }else if(visuals&&actor.skill==='celestial'){
    unicornAudio();
    await UnicornFX.stardust(source,target,{signal,beforeImpact:()=>whenPlaying(signal),onImpact:impact});
   }else if(visuals&&johnFx&&actor.skill==='guitar'){
    say('Sharp Guitar · '+actor.name+' → '+victim.name);johnAudio();johnFx.unlock();
    const held=await retrieveGuitar(actor.id);
    if(!await whenPlaying(signal))return;
    await johnFx.attack(source,target,{held,onImpact:()=>{
     if(signal.aborted||state.paused||dialog.open||document.hidden)return 0;
     impact();
     return finalMove?.hits.find(hit=>hit.source===actor.id&&hit.target===targetId&&hit.recipient===targetId&&!hit.guitar)?.damage||0;
    }});
   }else if(visuals&&actor.skill==='wear'){
    say('Lazer Descharge · Petra → '+victim.name);
    await Efeitos.laser(source,target,{...effectOptions(signal),nivel:M.wearLevel(actor.hp),onImpacto:impact});
   }else if(visuals&&actor.skill==='fire'){
    say('Fire Ball · Chama → '+victim.name);
    await ArenaCardEffects.fireball(source,target,victim,{...effectOptions(signal),
     queimar:victim.skill==='immune'||planned?.dodged||planned?.parried?0:6,onImpacto:impact});
   }else if(visuals&&actor.skill==='protect'){
    say('Pedrinha · Z-Zus → '+victim.name);
    await ZFX.pebble(source,target,{signal,beforeImpact:()=>whenPlaying(signal),onImpact:impact});
   }else if(visuals&&actor.skill==='fish'&&window.DdxFX){
    // DD-X (v0.80.0): Fish — duas peixadas, uma de cada mão, com o dano real de cada golpe.
    say('Fish · DD-X → '+victim.name);ddxAudio();
    const damages=seriesDamages(planned?.series,targetId);
    contactTiming='series';
    await DdxFX.attack(source,target,{hits:damages?.length||actor.hits,damages,onImpact:impact,
     onHit:i=>{contactEffects.push(showSeriesDefense(result?.series,i,actor,signal));}});
   }else if(visuals&&actor.skill==='heal'&&window.Efeitos?.elysh){
    // Elish (v0.80.0): “Def ou Atk?” escolhe ATK e dispara a Lazer Gun com o dano real.
    say('Lazer Gun · Elish → '+victim.name);
    const dano=planned?planned.damage:M.attackPower(state,actor);
    await Efeitos.elysh(source,target,{...effectOptions(signal),modo:'atk',valor:dano,numero:dano>0,onImpacto:impact});
   }else if(visuals&&actor.name==='Penxy'){
    say('Garra Fantasma · '+actor.name+' → '+victim.name);
    await FX.attack(source,target,{signal,beforeImpact:()=>whenPlaying(signal),onImpact:impact});
   }else if(visuals&&actor.skill==='katana'&&window.Efeitos?.nully){
    // Nully (v0.99.5): Corte Preciso do autor. O dado do jogo (katana.face) vai para o dado 3D do efeito; o ensaio diz o dano
    // real (escudos e Retaguarda incluídos), se houve esquiva ou Parry e se o alvo cai. Na execução, a carta some em pedaços.
    const missed=!!(planned&&(planned.dodged||planned.parried)),face=katana&&!missed?katana.face:null,executes=face===6;
    nullyExecution=executes&&!!planned?.defeated;
    say('Corte Preciso · '+actor.name+' → '+victim.name+(face?' · dado '+face+(executes?' · execução!':''):''));
    await Efeitos.nully.corte(source,katana?cardElement(katana.recipient)||target:target,{...effectOptions(signal),resultado:face||1,dado:!!face,
     dano:face&&!nullyExecution&&planned?.damage>0?planned.damage:null,cutin:!!face,esboco:!!face,titulo:face?true:false,inverter:actor.team==='red',
     restaurar:!nullyExecution,onImpacto:impact});
   }else if(visuals&&actor.skill==='kick'&&window.Efeitos?.stally){
    // Stally (v1.4.0): Kick do autor, corrida e combo de três chutes. O número é o dano real do ensaio e some quando o golpe não entra.
    say('Kick · '+actor.name+' → '+victim.name);
    await Efeitos.stally.chute(source,target,{...effectOptions(signal),dano:planned&&planned.damage>0?planned.damage:null,onImpacto:impact});
   }else if(visuals&&actor.skill==='sleep'&&window.Efeitos?.rayyb){
    // Rayyb (v1.4.0): Sleeping Pill do autor. A pílula estoura em gás com o dano real; o ataque comum não faz dormir.
    say('Sleeping Pill · '+actor.name+' → '+victim.name);
    await Efeitos.rayyb.ataque(source,target,{...effectOptions(signal),dano:planned&&planned.damage>0?planned.damage:null,soninho:false,onImpacto:impact});
   }else if(visuals&&actor.skill==='vodu'&&window.Efeitos?.dabby){
    // Dabby Edy (v1.12.0): 1 Pin do autor. O alfinete sai do algodão, crava e volta pela linha; o número é o dano real do ensaio.
    say('1 Pin · '+actor.name+' → '+victim.name);
    await Efeitos.dabby.ataque(source,target,{...effectOptions(signal),dano:planned&&planned.damage>0?planned.damage:null,onImpacto:impact});
   }else if(visuals&&actor.skill==='shark'&&window.Efeitos?.endrik){
    // Endrik (v0.99.6): Metal Shark do autor. O tubarão sai da carta, morde e dispara o canhão; o número da mordida é o dano
    // real do ensaio (escudos, Retaguarda, Parry e esquiva incluídos) e some quando o golpe não entra.
    say('Metal Shark · '+actor.name+' → '+victim.name);
    await Efeitos.endrik.ataque(source,target,{...effectOptions(signal),dano:planned&&planned.damage>0?planned.damage:null,onImpacto:impact});
   }else{
    if(visuals&&victim.skill==='fire'){
     const a=source.getBoundingClientRect(),b=target.getBoundingClientRect();
     const dx=b.x+b.width/2-a.x-a.width/2,dy=b.y+b.height/2-a.y-a.height/2;
     const reach=Math.max(0,Math.abs(dx)-(a.width+b.width)/2+a.width*0.12);
     const contact=(Math.sign(dx)*reach*source.offsetWidth/a.width)+'px '+(dy*source.offsetHeight/a.height)+'px';
     source.animate([{translate:'0 0'},{translate:contact,offset:0.3},{translate:contact,offset:0.5},{translate:'0 0'}],{duration:420,easing:'ease-out'});
     await wait(130);
     if(!await whenPlaying(signal))return;
    }else if(visuals){
     source.animate([{translate:'0 0'},{translate:'0 -20px',offset:.3},{translate:'0 0'}],{duration:420,easing:'ease-out'});
     await wait(126);
     if(!await whenPlaying(signal))return;
    }
    impact();
   }
  }catch(error){console.warn('Animação de ataque',error);}
  finally{visualDone();}
  try{
   if(!result&&await whenPlaying(signal)){contactTiming=undefined;impact();}
   if(!result||signal.aborted)return;
   await Promise.all([damageFx,...contactEffects]);
   if(signal.aborted)return;
   if(wasHaunted&&!state.haunt)await FX.haunt.exit();
   if(signal.aborted)return;
   const sharkShown=await presentSharks(finalMove,signal);
   if(signal.aborted)return;
   if(result.attackerDefeated){source.style.visibility='hidden';source.classList.remove('falling');}
   if(result.defeated){
    const soulTarget=finalMove?.soulsGained?.some(gain=>gain.eliminatedId===targetId);
    if(sheriffShot?.eliminou){/* o I Magnum já mostrou a eliminação (buraco de bala, carimbo e queda) */}
    else if(nullyExecution){/* a execução do Nully já desmontou a carta em pedaços (OBRA-PRIMA) */}
    else if(sharkShown.includes(targetId)){/* o Devorador do Endrik já mostrou a queda (o tubarão sai e a carta some) */}
    else if(visuals&&!soulTarget&&victim.skill==='book'&&!finalMove?.bookBackfires.some(hit=>hit.recipient===targetId))await VaglarFX.death(target,{hide:false});
    else if(visuals&&!soulTarget&&victim.skill==='fish'&&window.Efeitos?.ddx&&!finalMove?.oniDeaths.includes(targetId))await Efeitos.ddx.derrota(target,effectOptions(signal));   // v1.10.0: o disco voador vem buscar o DD-X
    else if(visuals&&!(johnFx&&victim.skill==='guitar')&&!soulTarget&&!finalMove?.oniDeaths.includes(targetId)&&!['protect','celestial','book','hunt'].includes(victim.skill))await FX.death(target);
    target.style.visibility='hidden';target.classList.remove('falling');
   }else if(!visuals)await wait(200);
   if(!signal.aborted)await presentTurnStart(finalMove,signal);
  }finally{
   if(result?.defeated&&!signal.aborted)target.style.visibility='hidden';
   if(result?.attackerDefeated&&!signal.aborted){source.style.visibility='hidden';source.classList.remove('falling');}
   finishAction(signal);
  }
 }
 resolveAttack().catch(error=>console.warn('Efeito de combate',error));
 return true;
}
function finishMove(text,move){
 if(!state.haunt&&FX.haunt.active)FX.haunt.exit(true);
 if((move?.wakes?.length||move?.stunTicks?.length||move?.ultraGains?.length||move?.haunts?.length||move?.godFalls?.length||move?.sharks?.length||move?.presence?.length||move?.hypnosisHits?.length||move?.guitarHits?.length||move?.guitarWeakening?.length||move?.johnHits?.length||move?.johnDeaths?.length||move?.defenses?.length||move?.marks.length||move?.draktarHits.length||move?.draktarDeaths.length||move?.oniDeaths.length||move?.heals.length||move?.blocks.length||move?.changed||move?.reactions.length||move?.starFallen||move?.starHits?.length||move?.soulsGained?.length||move?.stoneExecutions?.length||move?.bookExecutions?.length||move?.bookWarnings?.length||move?.bookBackfires?.length)&&fullEffects()){
  const signal=lockAction();
  render();if(text)say(text);
  presentMove(move,signal).catch(error=>console.warn('Efeito de combate',error)).finally(()=>finishAction(signal));
  return;
 }
 syncBond();
 CardTouch.close();render();if(text)say(text);
 if(state.phase==='active')schedule();else showResult();
}
async function cast(actor,choice){
 if(!checkTime()||busy)return;
 const castSkill=()=>M.useSkill(state,actor.id,choice.action,choice.target,now(),actor.controller);
 const apply=()=>resolveMove(castSkill);
 if(johnFx&&fullEffects()&&actor.skill==='guitar'&&['guitar','release'].includes(choice.action)){
  const signal=lockAction();
  let move,shown;
  const impact=()=>{
   if(move||signal.aborted)return;
   move=apply();
   render();say(choice.label);
   if(move.result)shown=presentMove(move,signal);
  };
  try{
   johnAudio();johnFx.unlock();say(choice.label);
   if(choice.action==='release')await retrieveGuitar(actor.id);
   else await johnFx.rebelde(cardElement(actor.id),cardElement(choice.target),{onImpact:mark=>{
    if(signal.aborted){mark.remove();return;}
    guitars.set(actor.id,mark);
    if(!state.paused&&!dialog.open&&!document.hidden)impact();
   }});
  }catch(error){console.warn('Rebelde · Jonh',error);}
  try{
   if(!move&&await whenPlaying(signal))impact();
   await shown;
  }finally{finishAction(signal);}
  return;
 }
 if(choice.action==='rescue'){
  const move=apply();
  if(!move.rescue)return;
  const {target,freed,message}=move.rescue,card=cardElement(target);
  const signal=lockAction();
  try{
   render();say(message);
   if(freed&&card){
    try{if(fullEffects()&&await whenPlaying(signal))await Efeitos.estatua.quebrar(card,effectOptions(signal));}
    catch(error){console.warn('Quebra da Estátua',error);}
    finally{Efeitos.estatua.remover(card);}
   }else if(!freed)await wait(850);
   if(!signal.aborted)await presentMove(move,signal);
  }catch(error){console.warn('Libertar aliado',error);}
  finally{finishAction(signal);}
  return;
 }
 // Chute e Cardume também são ataques: contra o Sheriff, o Duelista sai antes do golpe.
 const duelTarget=['kick','fish'].includes(choice.action)?state.cards.find(c=>c.id===choice.target):null;
 const duel=duelTarget?M.prepareDuel(actor,duelTarget,state):null;
 if(duel){
  const strike=()=>M.useSkill(state,actor.id,choice.action,choice.target,now(),actor.controller,undefined,duel);
  const plan=rehearse(copy=>M.useSkill(copy,actor.id,choice.action,choice.target,now(),actor.controller,undefined,duel));
  const run=()=>resolveMove(()=>plan?plan.replay(strike):strike());
  const text=()=>duel.face>=4?'Duelista · '+duelTarget.name+' sacou primeiro: '+actor.name+' tirou '+duel.face+'.':'Duelista · '+actor.name+' tirou '+duel.face+' · '+choice.label;
  if(!fullEffects()||!window.Efeitos?.duelista){const move=run();if(move.result)finishMove(text(),move);return;}
  const signal=lockAction(),drawn=duel.face>=4,dies=!!plan&&!plan.state.cards.find(c=>c.id===actor.id).hp;
  const source=cardElement(actor.id),target=cardElement(duelTarget.id);
  let move=null;
  const resolve=()=>{if(!move&&!signal.aborted){move=run();render();say(text());}};
  try{
   say('Duelista · '+actor.name+' rola o d6 contra o '+duelTarget.name+'.');
   const shown=await Efeitos.duelista(target,source,{...effectOptions(signal),dado:duel.face,eliminado:dies,onImpacto:()=>{if(drawn)resolve();}});
   if(await whenPlaying(signal))resolve();
   if(move?.result&&!state.cards.find(c=>c.id===actor.id).hp){source.style.visibility='hidden';source.classList.remove('falling');}
   else shown?.restaurar?.();
   if(move?.result&&!signal.aborted)await presentMove(move,signal);
  }catch(error){console.warn('Duelista',error);}
  finally{finishAction(signal);}
  return;
 }
 if(choice.action==='switch'&&fullEffects()&&window.Efeitos?.trocaDashow){
  const card=cardElement(actor.id),signal=lockAction(),leaving=actor.hp,toSecond=!actor.secondForm,hadReserve=actor.reserveHp!==undefined;
  let move,bench=null;
  const swap=()=>{if(!move&&!signal.aborted){move=apply();render();}};
  try{
   say(toSecond?'Player 2 · a segunda versão de Dashow entra.':'Dashow volta à primeira forma.');
   bench=reserveCard(card,actor);
   card.dataset.personagem=toSecond?'dashow':'wohs';bench.dataset.personagem=toSecond?'wohs':'dashow';
   card.dataset.swapping='1';
   const done=await Efeitos.trocaDashow(card,bench,{...effectOptions(signal),entra:toSecond?'wohs':'dashow',sub:toSecond?'ENTRA: WOHS':'ENTRA: DASHOW',arte:wohsArt(),onTroca:swap});
   done?.restaurar();
  }catch(error){console.warn('Troca de Dashow',error);}
  finally{bench?.remove();card.style.translate='';delete card.dataset.swapping;render();}
  try{
   if(!move&&await whenPlaying(signal))swap();
   if(move?.result&&!signal.aborted){
    // A forma que entrou descansou na reserva: mostra a vida que ela recuperou desde que saiu.
    const rested=dashowRest.get(actor.id),entered=state.cards.find(c=>c.id===actor.id);
    dashowRest.set(actor.id,leaving);
    const recovered=!hadReserve||rested===undefined?0:entered.hp-rested;
    if(recovered>0&&fullEffects()&&await whenPlaying(signal))
     await Efeitos.regeneracao(card,{...effectOptions(signal),hp:recovered,sub:'+'+recovered+' NA RESERVA'});
    await presentMove(move,signal);
   }
  }finally{finishAction(signal);}
  return;
 }
 if(choice.action==='ultra'){
  // v1.7.0 · Modo ULTRA (efeitos do autor): o Fragmento Primordial sai da bandeja e entra na carta, a armadura estoura e a
  // vida sobe. A regra vale no estouro (onTroca); a vez continua com o Cavaleiro.
  const card=ultraCard(actor.id),signal=lockAction(),before=actor.hp,after=Math.min(actor.maxHp+M.ULTRA.bonus,actor.hp+M.ULTRA.bonus);
  const n=state.fragments?.[actor.team]||0,fragment=n?fragmentTray.querySelector('.fragment-group[data-team="'+actor.team+'"] .fragment-slot[data-slot="'+(n-1)+'"]'):null;
  let move;
  const impact=()=>{if(!move&&!signal.aborted){move=apply();render();}};
  try{
   say('Modo ULTRA · '+actor.name+' gasta 1 Fragmento Primordial: a armadura quebra e a vida sobe.');
   if(fullEffects()&&window.Efeitos?.cavaleiro&&card)
    await Efeitos.cavaleiro.ultra(card,{...effectOptions(signal),fragmento:fragment,consumir:false,vidaAntes:before,vida:after,reducao:70,onTroca:impact});
  }catch(error){console.warn('Modo ULTRA',error);}
  try{
   if(!move&&await whenPlaying(signal))impact();
   if(move?.result&&!signal.aborted)await presentMove(move,signal);
  }finally{finishAction(signal);}
  return;
 }
 if(choice.action==='celestial'&&fullEffects()){
  const ally=state.cards.find(c=>c.id===choice.target),signal=lockAction();
  let move;
  function impact(){if(!move&&!signal.aborted){move=apply();render();}}
  try{
   unicornAudio();
   await UnicornFX.celestialStar(cardElement(actor.id),cardElement(ally.id),{
    signal,beforeImpact:()=>whenPlaying(signal),onImpact:impact,speedMax:M.effectiveSpeed(ally)===9,
    aura:false,life:0,speed:ally.speed===null?0:1,damage:ally.atk===null?0:35
   });
  }catch(error){console.warn('Animação de Estrela Celeste',error);}
  try{
   if(!move&&await whenPlaying(signal))impact();
   if(move?.result&&!signal.aborted)await presentMove(move,signal);
  }finally{finishAction(signal);}
  return;
 }
 if(choice.action==='fish'&&fullEffects()&&window.DdxFX){
  // Cardume do DD-X (v0.80.0): quatro peixes, um de cada braço, e o cardume fechando sobre o alvo.
  const victim=state.cards.find(c=>c.id===choice.target),signal=lockAction();
  const {fishHits}=M.profile(actor);
  const plan=rehearse(copy=>M.resolveHits(copy,()=>M.useSkill(copy,actor.id,'fish',choice.target,now(),actor.controller)));
  const damages=seriesDamages(plan?.result?.series[0],choice.target);
  const contactEffects=[];
  let move;
  const impact=()=>{if(!move&&!signal.aborted){move=resolveMove(()=>plan?plan.replay(castSkill):castSkill());if(move.result&&!state.cards.find(c=>c.id===choice.target).hp)cardElement(choice.target).classList.add('falling');render();if(move.series[0])say(victim.name+' · '+seriesLabel(move.series[0]));}};
  try{
   say('Cardume · DD-X → '+victim.name);ddxAudio();
   await DdxFX.cardume(cardElement(actor.id),cardElement(choice.target),{hits:damages?.length||fishHits,damages,onImpact:impact,
    onHit:i=>{if(move){move.contactTiming='series';contactEffects.push(showSeriesDefense(move.series[0],i,actor,signal));}}});
  }catch(error){console.warn('Cardume',error);}
  try{
   if(!move&&await whenPlaying(signal))impact();
   if(move?.result&&!signal.aborted)await Promise.all([presentMove(move,signal),...contactEffects]);
  }finally{finishAction(signal);}
  return;
 }
 // Barn (v0.87.0): Hipnose (a troca de alvo sai com o efeito de troca) e o fim da hipnose.
 if(['hypnosis','release'].includes(choice.action)&&actor.skill==='hypnosis'&&fullEffects()&&window.Efeitos?.hipnose){
  const signal=lockAction(),barn=cardElement(actor.id),old=actor.link,target=cardElement(choice.action==='release'?old:choice.target);
  let move;
  const impact=()=>{if(!move&&!signal.aborted){move=apply();render();}};
  try{
   if(choice.action==='hypnosis'){
    say('Hipnose · Barn → '+state.cards.find(c=>c.id===choice.target).name+(old?' (troca)':''));
    await Efeitos.hipnose(barn,target,{...effectOptions(signal),onImpacto:impact});
   }else if(target){
    impact();say('Barn desfaz a hipnose.');
    await Efeitos.hipnose.libertar(target,{...effectOptions(signal),barn});
   }
  }catch(error){console.warn('Hipnose do Barn',error);}
  try{
   if(!move&&await whenPlaying(signal))impact();
   if(move?.result&&!signal.aborted)await presentMove(move,signal);
  }finally{finishAction(signal);}
  return;
 }
 if(choice.action==='heal'&&fullEffects()&&window.Efeitos?.elysh){
  // Elish (v0.80.0): “Def ou Atk?” escolhe DEF e a cura chega ao alvo com o valor real recuperado.
  const ally=state.cards.find(c=>c.id===choice.target),signal=lockAction(),valor=Math.min(ally.maxHp-ally.hp,actor.baseAtk);
  let move;
  const impact=()=>{if(!move&&!signal.aborted){move=apply();render();}};
  try{
   say('Def · Elish cura '+ally.name+'.');
   await Efeitos.elysh(cardElement(actor.id),cardElement(ally.id),{...effectOptions(signal),modo:'cura',valor,numero:valor>0,onImpacto:impact});
  }catch(error){console.warn('Cura da Elish',error);}
  try{
   if(!move&&await whenPlaying(signal))impact();
   if(move?.result&&!signal.aborted){move.heals=move.heals.filter(h=>h.source!==actor.id);await presentMove(move,signal);}
  }finally{finishAction(signal);}
  return;
 }
 if(choice.action==='kick'&&fullEffects()&&window.Efeitos?.stally){
  // Stally (v1.4.0): Voadora do autor. O dado do jogo vai para o dado 3D (1 ou 2 acerta e atordoa por 3 turnos do alvo; 3 a 6
  // erra, sem dano e sem stun). O número é o dano real do ensaio; as estrelinhas só ficam se o alvo foi atordoado mesmo.
  const plan=rehearse(copy=>M.resolveHits(copy,()=>M.useSkill(copy,actor.id,'kick',choice.target,now(),actor.controller)));
  const kick=plan?.result?.kicks?.[0];
  if(kick){
   const victim=state.cards.find(c=>c.id===choice.target),signal=lockAction();
   let move;
   const impact=()=>{if(!move&&!signal.aborted){move=resolveMove(()=>plan.replay(castSkill));move.deferTurnStart=true;if(move.result&&!state.cards.find(c=>c.id===choice.target).hp)cardElement(choice.target)?.classList.add('falling');render();}};
   try{
    say('Voadora · '+actor.name+' → '+victim.name+' · '+kick.face+' no d6'+(kick.lands?'':' · errou'));
    await Efeitos.stally.voadora(cardElement(actor.id),cardElement(choice.target),{...effectOptions(signal),resultado:kick.face,
     dano:kick.damage>0?kick.damage:null,stun:false,selo:kick.stunned,turnos:M.KICK.turns,onImpacto:impact,onErro:impact});
   }catch(error){console.warn('Voadora',error);}
   try{
    if(!move&&await whenPlaying(signal))impact();
    if(move?.result&&!signal.aborted){
     say('Voadora · '+(kick.lands?kick.defended?victim.name+' defendeu.':(kick.damage?'−'+kick.damage+' PV em '+victim.name:victim.name+' não perdeu vida')+(kick.stunned?' · atordoado por '+M.KICK.turns+' turnos corridos':''):'errou: sem dano e sem atordoamento.'));
     await presentMove(move,signal);
     const card=cardElement(choice.target);
     if(card&&!state.cards.find(c=>c.id===choice.target).hp){
      if(fullEffects()&&await whenPlaying(signal))await FX.death(card);
      card.style.visibility='hidden';card.classList.remove('falling');
     }
     if(!signal.aborted)await presentTurnStart(move,signal);
    }
   }finally{finishAction(signal);}
   return;
  }
 }
 if(choice.action==='sleep'&&fullEffects()&&window.Efeitos?.rayyb){
  // Rayyb (v1.4.0): Soninho do autor (1 uso por rodada). A lua sobe, a areia cai e o "Zzz" fica na arte do alvo.
  const victim=state.cards.find(c=>c.id===choice.target),signal=lockAction();
  let move;
  const impact=()=>{if(!move&&!signal.aborted){move=apply();render();}};
  try{
   say('Soninho · '+actor.name+' → '+victim.name);
   await Efeitos.rayyb.soninho(cardElement(actor.id),cardElement(choice.target),{...effectOptions(signal),dormir:false,onImpacto:impact});
  }catch(error){console.warn('Soninho',error);}
  try{
   if(!move&&await whenPlaying(signal))impact();
   if(move?.result&&!signal.aborted){say('Soninho · '+victim.name+' adormeceu.');await presentMove(move,signal);}
  }finally{finishAction(signal);}
  return;
 }
 const move=apply();if(!move.result)return;
 if(choice.action==='zuriHeal'){move.zuriHeal=true;move.zuriActor=actor.id;}
 if(!state.haunt&&FX.haunt.active)FX.haunt.exit(true);
 finishMove(choice.label,move);
}
function playerChoices(c){
 if(!c||busy||dialog.open||M.current(state)!==c)return [];
 const choices=M.options(state,c,'player');
 if(c.name!=='Penxy'||state.paused||state.blockedTurn||M.pendingSupportReward(state)||state.phase!=='active')return choices;
 if(!state.haunt){
  const targets=alive(M.opposite(c.team)).filter(t=>M.hauntTarget(state,c.id,t.id,'player'));
  return targets.map(t=>({action:'enter',target:t.id,label:t.name+' · '+t.hp+' PV'})).concat(choices);
 }
 return choices;
}
function playChoice(c,choice){
 if(choice.action==='enter'){
  changeHaunt(c,state.cards.find(t=>t.id===choice.target),'player');return;
 }
 cast(c,choice);
}
function skillMenu(c,choices=playerChoices(c)){
 if(!choices.length)return;
 openDialog('ability',M.deck[c.art].title||(c.name==='Penxy'?'Assombração':'Ações'),'<p>'+escape(abilityText(c))+'</p>',
  choices.map(o=>({label:o.label,run:()=>{closeDialog();playChoice(c,o);}})));
}
// IA das batalhas (v0.75.0): o bot decide quando a vez dele começa (js/penxy/ia.js simula cada opção com as regras
// do jogo) e a intenção aparece na mensagem enquanto ele pensa; a jogada sai no fim da espera, se nada mudou.
let botIntent=null;
function planBot(){
 const actor=M.current(state);
 if(!actor||actor.controller!=='bot'||M.automaticTurn(state)||state.blockedTurn)return null;
 if(botIntent?.id===actor.id&&botIntent.revision===state.revision)return botIntent;
 // A Assombração da Penxy segue a regra própria (a mente tem trocas e saída), sem passar pela IA.
 if(actor.name==='Penxy'&&!state.haunt&&alive(M.opposite(actor.team)).some(c=>M.hauntTarget(state,actor.id,c.id,'bot')))return null;
 let decision;
 try{decision=window.GoghosIA?GoghosIA.decide(M,state,{now:now(),skill:state.botSkill?.[M.current(state)?.id]}):null;}catch(error){console.warn('IA das batalhas',error);decision=null;}
 if(!decision&&window.GoghosIA)decision=GoghosIA.classic(M,state,{now:now()});
 if(!decision)return null;
 botIntent={id:actor.id,revision:state.revision,decision,reason:decision.reason||''};
 return botIntent;
}
function schedule(){
 clearTimeout(aiTimer);aiTimer=null;
 if(state.phase!=='active'||state.paused||busy||dialog.open||selectedSupport!==null||document.hidden||M.pendingSupportReward(state))return;
 const prompt=M.targetPrompt(state);
 if(prompt&&!state.godChoice){
  const {source,targets,kind}=prompt;
  // v1.12.0: com duas pessoas, o título diz de quem é a escolha (o VODU do Dabby pode pedir fora da vez dele).
  const title=(twoPlayers()?seatLabel(source.id)+' · ':'')+(kind==='haunt'?'Assombração · escolha o oponente':kind==='vodu'?'VODU · '+source.name+' crava o alfinete em quem?':M.deck[source.art].title+' · escolha o alvo');
  openDialog('target',title,'',targets.map(target=>({label:target.name,run:()=>{
   const move=resolveMove(()=>M.chooseTarget(state,source.id,target.id,now()));
   if(move.result){closeDialog(false);finishMove(source.name+' escolheu '+target.name+'.',move);}
  }})));
  return;
 }
 if(!isAutomatic()&&!state.blockedTurn)return;
 const support=window.GoghosIA?.chooseSupport(M,state);
 const revision=state.revision,ticket=generation,intent=support?null:planBot();
 if(support)say(M.current(state).name+' · preparando '+support.card.name);
 if(intent?.reason)say(M.current(state).name+' · bot da equipe '+teamName(M.current(state).team)+' · '+intent.reason);
 aiTimer=setTimeout(()=>{
 if(ticket!==generation||revision!==state.revision||busy||state.paused||dialog.open||document.hidden)return;
 if(support){
  const bot=M.current(state),move=resolveMove(()=>M.activateSupport(state,support.index,support.target,now(),bot));
  if(move.result){finishMove(bot.name+' usou '+move.result.text,move);return;}
  schedule();return;
 }
 if(M.automaticTurn(state)){
  const actor=M.current(state),move=resolveMove(()=>M.pass(state,now()));
  if(move.result)finishMove(actor.name+' · '+M.deck[actor.art].title+(actor.skill==='immune'?' · não precisa da vez: a Presença atinge a cada turno corrido':''),move);
  return;
 }
 const plan=intent&&intent.revision===state.revision&&intent.id===M.current(state)?.id?intent.decision:null;
 botIntent=null;
 if(plan){
  const actor=M.current(state);
  if(plan.kind==='skill'){cast(actor,plan.choice);return;}
  if(plan.kind==='attack'&&perform(plan.target,'bot',plan.mana))return;
  if(plan.kind==='pass'||plan.kind==='attack'){const move=resolveMove(()=>M.pass(state,now()));if(move.result)finishMove(actor.name+' espera a próxima vez.',move);return;}
 }
 const actor=M.current(state),targets=alive(M.opposite(actor.team)).filter(c=>M.attackTarget(state,actor.id,c.id,'bot')).sort((a,b)=>a.hp-b.hp||a.slot-b.slot);
 const choices=M.options(state,actor,'bot');
 const preferAttack=targets.length&&actor.lastAiAction==='skill';
 const choice=choices.find(o=>o.action==='rescue'&&state.cards.find(t=>t.id===o.target).team===actor.team)
  ||choices.find(o=>{
   if(preferAttack&&!['kick','fish'].includes(o.action))return false;
   if(o.action==='celestial')return !state.cards.find(t=>t.id===o.target).status.some(e=>e.type==='celestial');
   if(o.action==='switch')return actor.reserveHp===undefined||actor.reserveHp>actor.hp;
   if(o.action==='ultra')return actor.hp<=actor.maxHp/2;
   if(['sleep','stone','hypnosis'].includes(o.action)&&state.cards.find(t=>t.id===o.target).status.some(e=>['sleep','stone','hypnosis','stun'].includes(e.type)))return false;
   if(o.action==='hypnosis'&&actor.releasedLastTurn)return false;
   return !['heal','release','rescue'].includes(o.action)&&!actor.link;
  })
  ||(!targets.length&&choices.find(o=>o.action==='release'));
 actor.releasedLastTurn=choice?.action==='release';
 if(choice){actor.lastAiAction='skill';cast(actor,choice);return;}
 if(!targets.length){const move=resolveMove(()=>M.pass(state,now()));if(move.result)finishMove(null,move);return;}
 const hauntTarget=targets.find(c=>M.hauntTarget(state,actor.id,c.id,'bot'));
 if(hauntTarget){
  changeHaunt(actor,hauntTarget,'bot');return;
 }
 const prey=actor.skill==='hunt'&&targets.find(t=>t.id===actor.link);
 actor.lastAiAction='attack';perform((prey||targets[0]).id,'bot');},3200);
}
// Transição entre rodadas (v0.68.0): placar da rodada e contagem regressiva, sem botão para prosseguir.
// O tempo só corre com a aba visível e sem janela aberta; a nova rodada começa no "LUTE!".
const ROUND_STEPS=Object.freeze([{key:'result',ms:1900},{key:'count',n:3,ms:900},{key:'count',n:2,ms:900},{key:'count',n:1,ms:900},{key:'go',ms:700}]);
let roundTransition=null,countdownAudio=null;
function stopRoundTransition(){const active=roundTransition;roundTransition=null;active?.stop();}
function beginNextRound(){
 dialog.close();dialogKind='';ZFX.clear();Efeitos.almaTomada.clear();clearStoneEffects();clearOniAuras();clearHunts();clearBookMarks();clearCloaks();
 M.continueRound(state,now());manualPause=hiddenPause=false;selected=state.playerId||M.current(state).id;
 // Rodada nova: todas as cartas voltam limpas e direto para o lugar (sem deslizar umas por cima das outras).
 for(const button of stage.querySelectorAll('[data-battle-card]'))resetCardVisual(button);
 stage.classList.add('snap-cards');requestAnimationFrame(()=>requestAnimationFrame(()=>stage.classList.remove('snap-cards')));
 showOpening();
}
function countdownTone(n){
 const {som,volume}=ArenaCardEffects.sound();if(!som||!volume)return;
 try{
  const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
  countdownAudio??=new C();const ac=countdownAudio;if(ac.state==='suspended')ac.resume().catch(()=>{});
  const t=ac.currentTime+.01,notes=n?[n===1?880:660]:[523,659,784,1047];
  notes.forEach((f,i)=>{const o=ac.createOscillator(),g=ac.createGain();o.type=n?'triangle':'square';o.frequency.value=f;
   const at=t+(n?0:i*.06),len=n?.16:.42;g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(.12*volume*(n?1:.45),at+.012);g.gain.exponentialRampToValueAtTime(.0001,at+len);
   o.connect(g);g.connect(ac.destination);o.start(at);o.stop(at+len+.02);});
 }catch(error){console.warn('Contagem regressiva',error);}
}
function startRoundTransition(){
 if(roundTransition&&state.phase==='round-end')return;
 stopRoundTransition();dialog.close();dialogKind='';
 const winner=state.roundWinner,next=state.round+1,layer=document.createElement('div');
 // v0.99.4: no desafio, só os azuis voltam com vida cheia; Zeneerian continua com a vida que tinha.
 function roundNote(){
  const boss=M.challengeBoss(state);
  if(!boss)return state.draw?'As equipes voltam com vida cheia.':'As duas equipes voltam com vida cheia. O cronômetro continua.';
  return 'Os cinco voltam com vida cheia; '+boss.name+' continua com '+Math.max(1,boss.hp)+' PV. '+boss.name+': '+state.score.red+' de '+M.winsNeeded(state,'red')+' vitórias.';
 }
 layer.id='round-transition';layer.className='round-transition';layer.dataset.team=state.draw?'draw':winner;
 layer.setAttribute('role','status');layer.setAttribute('aria-live','assertive');
 const title=state.draw?'Rodada empatada':'Ponto para a equipe '+teamName(winner);
 layer.innerHTML='<div class="rt-shade"></div><div class="rt-panel"><img class="rt-trophy" src="assets/menu-v036/trophy.webp" alt="">'+
  '<p class="rt-title">'+escape(title)+'</p><div class="rt-score" aria-label="Placar: azul '+state.score.blue+', vermelho '+state.score.red+'"><b class="blue">'+state.score.blue+'</b><span>×</span><b class="red">'+state.score.red+'</b></div>'+
  '<p class="rt-next">Rodada '+next+'</p><strong class="rt-count"></strong><small class="rt-note">'+escape(roundNote())+'</small></div>';
 stage.append(layer);
 const count=layer.querySelector('.rt-count');
 let index=-1,left=0,last=performance.now(),raf=0,done=false;
 function enter(i){
  index=i;const step=ROUND_STEPS[i];left=step.ms;layer.dataset.step=step.key;
  if(step.key==='result')say(title+' · '+state.score.blue+' × '+state.score.red);
  if(step.key==='count'){count.textContent=String(step.n);say('Rodada '+next+' em '+step.n+'…');countdownTone(step.n);}
  if(step.key==='go'){count.textContent='LUTE!';countdownTone(0);beginNextRound();}
  count.classList.remove('rt-pop');void count.offsetWidth;count.classList.add('rt-pop');
 }
 function finish(){
  done=true;cancelAnimationFrame(raf);if(roundTransition===control)roundTransition=null;
  layer.classList.add('rt-leaving');setTimeout(()=>layer.remove(),reduced||matchMedia('(prefers-reduced-motion: reduce)').matches?0:360);
 }
 function frame(time){
  if(done)return;
  const dt=Math.min(250,time-last);last=time;
  if(!document.hidden&&!dialog.open)left-=dt;
  if(left<=0){if(index+1<ROUND_STEPS.length)enter(index+1);else{finish();return;}}
  raf=requestAnimationFrame(frame);
 }
 const control={stop(){done=true;cancelAnimationFrame(raf);layer.remove();}};
 roundTransition=control;
 enter(0);raf=requestAnimationFrame(frame);
}
function showResult(){const finished=state.phase==='finished',winner=state.roundWinner;
 if(finished){
  music.setContext('silent',{immediate:true});
  // Com duas pessoas, a vitória é de quem está na equipe vencedora (nos times separados, só uma delas).
  const owner=twoPlayers()?M.humans(state).map(id=>state.cards.find(c=>c.id===id)).find(c=>c?.team===state.winner):player();
  let celebration=null;
  if(owner?.team===state.winner){
   celebration=new URL('vitoria.html',location.href);
   const prefs=GOGHOS.PresentationFX.getPreferences();
   celebration.search=new URLSearchParams({
    personagem:owner.name,adversario:state.score[M.opposite(owner.team)],vitorias:state.score[owner.team],
    segundos:Math.floor(M.elapsed(state,now())/1000),
    volume:prefs.muted||prefs.musicMuted?0:prefs.volume*prefs.musicVolume,
    sfx:prefs.muted||prefs.volume===0?0:1,
    reduzido:reduced?1:0
   });
  }
  // v0.90.0: a tela de estatísticas fecha toda partida (vitória ou derrota). Na vitória, Continuar leva à comemoração.
  const stats=window.GoghosEstatisticas;
  if(stats){
   CardTouch.close();if(dialog.open)closeDialog();
   const menu=document.body.dataset.menu;
   const summary=stats.resumo(state,{ms:M.elapsed(state,now()),deck:M.deck});
   void window.GoghosPlacar.register(summary);
   stats.mostrar(summary,{reduzido:reduced,
    continuar:celebration?()=>location.replace(celebration):null,jogarDeNovo:()=>restart(),menu:menu?()=>location.assign(new URL(menu,location.href)):null});
   say(owner?.team===state.winner?'Vitória! Veja as estatísticas da partida.':'Derrota. Veja as estatísticas da partida.');
   return;
  }
  if(celebration){location.replace(celebration);return;}
 }
 if(!finished){startRoundTransition();return;}
 openDialog('result',finished?'Equipe '+teamName(winner)+' vence a série!':state.draw?'Rodada empatada':'Ponto para a equipe '+teamName(winner),'<img class="match-emblem" src="'+('assets/menu-v036/trophy.webp')+'" alt=""><div class="result-score"><b>'+state.score.blue+'</b><span>×</span><b>'+state.score.red+'</b></div><p>'+ (finished?(state.desafio?(winner==='blue'?'Uma vitória sobre '+M.deck[M.CHALLENGES[state.desafio].boss].name+' fecha o desafio.':M.deck[M.CHALLENGES[state.desafio].boss].name+' conquistou '+M.winsNeeded(state,'red')+' vitórias.'):'Três vitórias conquistadas.')+' Tempo final: <b>'+format(M.elapsed(state,now()))+'</b>.':state.draw?'As equipes voltam para a próxima rodada.':state.desafio?'Os cinco voltam com vida cheia na próxima rodada; '+M.deck[M.CHALLENGES[state.desafio].boss].name+' continua com a vida que tinha.':'A equipe adversária foi eliminada. As duas equipes voltam com vida cheia na próxima rodada; o cronômetro continua.')+'</p>',[{label:finished?'Nova série':'Próxima rodada',primary:true,run:()=>{if(finished){restart();return;}beginNextRound();}},{label:'Exportar registro',run:exportState}]);say(finished?'Vitória final da equipe '+teamName(winner):'Rodada encerrada.');}
function exportState(){const data={version:'0.63.0',mode:'single-player',elapsedMs:M.elapsed(state,now()),...state};const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='goghos-batalha-0.63.0.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function restart(){
 if(!recarga){resetSeries();return;}
 music.setContext('silent',{immediate:true});cancelTimers();CardTouch.close();dialog.close();
 recarga.mostrar({contexto:'selecao'}).then(()=>{const fading=recarga.ocultar();resetSeries(fading);});
}
function resetSeries(aguardar){window.GoghosEstatisticas?.fechar();music.setContext('silent',{immediate:true});cancelTimers();CardTouch.close();dialog.close();state=M.create();shownSeat=0;selectedSupport=null;clockTurn=-1;manualPause=hiddenPause=false;selected=null;render();showSetup(aguardar);}
function setPaused(){const value=manualPause||hiddenPause;if(state.phase==='active'){M.pause(state,value,now());CardTouch.close();clearTimeout(aiTimer);render();schedule();}}
// v0.99.3: sem caixa de descrição ao tocar na carta (nem a do CardTouch): os detalhes não abrem.
CardTouch.init({inlineDetails:()=>{},selector:'[data-battle-card]',assets:'assets/card-touch-v044/',labels:{attack:'ATACAR'},getCard:el=>{const c=state.cards.find(c=>c.id===el.dataset.battleCard);return c&&{...c,ability:{name:'Habilidade de '+c.name,text:abilityText(c)}};},isAttackTurn:c=>state.phase==='active'&&!state.paused&&!busy&&!dialog.open&&!isAutomatic()&&!!M.attackCandidate(state,M.current(state)?.id,c.id,'player'),canUseAbility:c=>playerChoices(player()).some(o=>o.target===c.id),abilityLabel:()=> 'Habilidade',onAbility:c=>{
 const choices=playerChoices(player()).filter(o=>o.target===c.id);
 if(choices.length===1)playChoice(player(),choices[0]);else if(choices.length)skillMenu(player(),choices);
},onAttack:c=>perform(c.id)});
$('battle-field').addEventListener('click',e=>{const el=e.target.closest('[data-battle-card]');if(el){inspect(el.dataset.battleCard);}});
$('queue').addEventListener('click',e=>{const el=e.target.closest('[data-inspect]');if(el)inspect(el.dataset.inspect);});
document.querySelectorAll('[data-slot]').forEach(el=>el.addEventListener('click',()=>{
 const ability=el.dataset.slot==='ability',c=player();
 if(ability&&!c)return;
 if(ability&&(busy||selectedSupport!==null))return;
 // v1.8.0: com fragmento e sem a carta Cavaleiro ULTRA, a habilidade avisa por que o Modo ULTRA não aparece.
 const ultraLock=ability&&c.skill==='armor'&&c.hp&&state.phase==='active'?M.ultraLock?.(state,c):'';
 if(ultraLock)say(ultraLock);
 if(ability&&['armor','rearguard'].includes(c.skill)&&c.hp&&state.phase==='active'&&fullEffects()&&!state.paused&&!playerChoices(c).some(o=>o.action==='ultra')){
  (c.skill==='armor'?knightFx:mikeFx).ability({card:cardElement(c.id),keepAura:false}).catch(error=>console.warn('Impenetrável',error));
  return;
 }
 if(ability&&playerChoices(c).length){skillMenu(c);return;}
 const title=ability?'Habilidade de '+c.name:'Espaço de item';
 const text=ability?abilityText(c)+(ultraLock?' '+ultraLock:''):'Nenhum item equipado.';
 if(compact){note(el,title+' · '+text);return;}
 openDialog('info',title,(ability?ArenaArt.emblem(c):'')+'<p>'+escape(text)+'</p>',
  [{label:'Voltar ao campo',run:closeDialog}]);
}));
$('pass-turn').addEventListener('click',()=>{
 if(busy||selectedSupport!==null||state.phase!=='active'||isAutomatic()||!checkTime())return;
 const move=resolveMove(()=>M.pass(state,now()));
 if(move.result)finishMove('Você passou a vez.',move);
});
$('pause').addEventListener('click',()=>{manualPause=!manualPause;setPaused();});
$('restart').addEventListener('click',()=>{openDialog('confirm','Reiniciar a série?','<p>O placar, as equipes e o cronômetro desta sessão serão restaurados.</p>',[{label:'Continuar jogando',run:closeDialog},{label:'Reiniciar',primary:true,run:restart}]);});
$('motion').addEventListener('click',()=>{reduced=!reduced;FX.setReducedMotion(reduced);ZFX.setReducedMotion(reduced);if(reduced){ZFX.clear();GoghosFx.stopAll();}syncBond();render();if(reduced)FX.haunt.exit(true);document.body.classList.toggle('reduced',reduced);$('motion').setAttribute('aria-pressed',String(reduced));$('motion').textContent=reduced?'Efeitos reduzidos':'Efeitos';render();});
$('history').addEventListener('click',()=>openDialog('info','Registro da série','<ul class="dialog-log">'+state.events.map(e=>'<li><small>'+format(e.ms)+' · '+escape(e.type)+'</small>'+escape(e.text)+'</li>').join('')+'</ul>',[{label:'Voltar ao campo',run:closeDialog}]));
$('export-battle').addEventListener('click',exportState);
$('help').addEventListener('click',()=>openDialog('info','Como jogar','<p>Na sua vez, selecione um inimigo e use <b>Atacar</b>. Os outros sete personagens são bots. Se o seu personagem for eliminado, seus aliados continuam até o fim da rodada.</p><p>Casual: a primeira equipe com dois pontos vence. Ranked: três pontos.</p>',[{label:'Entendi',run:closeDialog}]));
if(compact){
 const dismissOutside=e=>{
  if(!tip.hidden&&!tipOwner?.contains(e.target))hideTip();
  if(dialog.open&&!dialog.matches(':modal')&&!dialog.contains(e.target)&&e.target!==dialogOwner)closeDialog();
 };
 document.addEventListener('pointerdown',dismissOutside,true);
 document.addEventListener('click',e=>{if(e.detail===0)dismissOutside(e);},true);
 document.addEventListener('focusin',e=>{
  if(!tip.hidden&&!tipOwner?.contains(e.target))hideTip();
 });
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
   if(dialogKind==='target')return;
   hideTip();
   if(dialog.open&&!dialog.matches(':modal')){e.preventDefault();closeDialog();}
  }
 });
}
$('dialog-close').addEventListener('click',closeDialog);dialog.addEventListener('cancel',e=>{if(dialogKind==='setup'||dialogKind==='result'||dialogKind==='god'||dialogKind==='target')e.preventDefault();});dialog.addEventListener('close',()=>{syncTurnClock();schedule();});
document.addEventListener('visibilitychange',()=>{hiddenPause=document.hidden;setPaused();});window.addEventListener('resize',fit);
const turnTimer=document.createElement('span');
turnTimer.id='turn-time';
turnTimer.setAttribute('role','timer');
let clockTurn=-1,remaining=25000,lastTick=0,ticking=false;
function syncTurnClock(){
 const t=now();
 if(clockTurn!==state.turnNumber){clockTurn=state.turnNumber;remaining=25000;}
 else if(ticking)remaining=Math.max(0,remaining-(t-lastTick));
 lastTick=t;ticking=state.phase==='active'&&!state.paused&&!busy&&!document.hidden&&!dialog.open&&selectedSupport===null&&!M.pendingSupportReward(state)&&!M.targetPrompt(state);
 const actor=state.phase==='active'&&!busy&&M.current(state);
 const card=actor?.hp?cardElement(actor.id):null;
 if(turnTimer.parentElement!==card){
  turnTimer.parentElement?.removeAttribute('aria-describedby');
  if(card){
   card.append(turnTimer);
   card.setAttribute('aria-describedby',turnTimer.id);
  }else turnTimer.remove();
 }
 if(card){
  const label=Math.ceil(remaining/1000)+' s';
  if(turnTimer.textContent!==label)turnTimer.textContent=label;
  const description='Tempo para '+actor.name+' agir: '+label;
  if(turnTimer.getAttribute('aria-label')!==description)turnTimer.setAttribute('aria-label',description);
  turnTimer.classList.toggle('urgent',remaining<=5000);
  turnTimer.style.setProperty('--turn-left',String(remaining/25000));
 }
}
function checkTime(){
 syncTurnClock();
 if(!ticking||remaining>0)return true;
 const move=resolveMove(()=>M.pass(state,now()));
 if(move.result){
  CardTouch.close();if(dialog.open)closeDialog();finishMove(null,move);
 }
 return false;
}
setInterval(()=>{$('clock').textContent=format(M.elapsed(state,now()));checkTime();},150);
const menu=$('arena-menu');
document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target))menu.open=false;});
menu.addEventListener('click',e=>{if(e.target.closest('button'))menu.open=false;});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(selectedSupport!==null)selectSupport(null);if(menu.open)menu.querySelector('summary').focus();menu.open=false;}});
window.GoghosBattle=Object.freeze({snapshot:()=>JSON.parse(JSON.stringify({...state,elapsedMs:M.elapsed(state,now()),control:'single-player',busy})),destroy(){window.GoghosSelecaoTela?.close();music.destroy();cancelTimers();CardTouch.destroy();}});
fit();document.body.classList.toggle('reduced',reduced);$('motion').setAttribute('aria-pressed',String(reduced));render();openFirstScreen();
})();
