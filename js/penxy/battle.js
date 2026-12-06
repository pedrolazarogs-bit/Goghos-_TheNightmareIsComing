// Desktop 4×4 battle model.
(function(root){
'use strict';
const rules=typeof module!=='undefined'&&module.exports?require('../lab/battle'):root.GoghosBattleLab;
const buildDeck=typeof module!=='undefined'&&module.exports?require('./profiles'):root.GoghosProfileDeck;
const deck=buildDeck(rules.characters),roster=deck.map(c=>c.name),speed=deck.map(c=>c.speed);
const SUPPORT_LIMIT=3,SUPPORT_INTERVAL=3;
// v0.88.0 · Deuses primordiais (referência do autor): Zeneerian e Zédia não entram na seleção. Há só 3 Fragmentos
// Primordiais na série inteira; eles saem do monte de cartas (v0.91.0), como a carta mais rara. Quem junta os 3 escolhe qual
// deus invocar, e o deus entra na equipe dele. Se o deus cair, os 3 fragmentos voltam ao monte.
const GODS=Object.freeze({zeneerian:roster.indexOf('Zeneerian'),zedia:roster.indexOf('Zédia')});
const GOD_ARTS=Object.freeze(Object.values(GODS).filter(i=>i>=0));
const FRAGMENTS=3;
// v0.91.0 · Monte de cartas (pedido do autor). O monte não aparece na partida: é a lista com todas as cartas que o jogador
// pode ganhar (cartas de apoio, de habilidade especial, de itens e os 3 Fragmentos Primordiais). A cada reset da
// contagem de velocidade (a fila chega ao último e volta ao mais rápido), cada equipe com jogador ganha uma carta do
// monte, sorteada pela raridade: quanto mais rara, mais difícil; o Fragmento Primordial é a mais rara de todas.
// Mão de apoios: até 3 cartas. Linha inferior (itens, habilidades especiais e fragmentos, juntos): até 5. Sem vaga na
// mão daquela carta, ela simplesmente não entra (sem pergunta nem troca) e continua no monte.
// Por enquanto o monte só tem as cartas de apoio que já funcionam e os fragmentos (ainda não há itens nem habilidades especiais).
const RARITIES=Object.freeze([
 {id:'comum',name:'Comum',color:'Azul',weight:16},
 {id:'raro',name:'Raro',color:'Verde',weight:8},
 {id:'epico',name:'Épico',color:'Roxa',weight:6},
 {id:'lendario',name:'Lendário',color:'Holográfica',weight:4},
 {id:'primordial',name:'Primordial',color:'Fragmento',weight:1}
]);
const ROW_LIMIT=5;
const FRAGMENT_CARD=Object.freeze({type:'fragmento',id:'fragmento',name:'Fragmento Primordial',rarity:'primordial'});
const opposite=team=>team==='blue'?'red':'blue';
function record(s,type,text,now){s.events.unshift({index:++s.sequence,type,text,ms:elapsed(s,now)});s.events.length=Math.min(s.events.length,1000);}
function elapsed(s,now){return s.startedAt===null?0:Math.max(0,(s.endedAt??now)-s.startedAt);}
// v0.90.0 · Estatísticas da série para a tela de fim de partida, por carta (o id da carta é o mesmo em todas as rodadas):
// dano causado e sofrido, abates, cura, ataques, habilidades, vezes passadas por escolha e quedas.
function stat(s,c){
 if(!c?.id)return null;if(!s.stats)s.stats={};
 return s.stats[c.id]||(s.stats[c.id]={damage:0,taken:0,kills:0,falls:0,healing:0,attacks:0,skills:0,passes:0});
}
function current(s){return s.cards.find(c=>c.id===s.order[s.cursor])||null;}
function next(s){if(s.phase!=='active')return null;
 if(s.haunt){const {owner,target}=s.haunt;return s.cards.find(c=>c.id===(current(s).id===owner?target:owner));}
 const living=s.order.filter(id=>s.cards.find(c=>c.id===id).hp>0);
 const id=living.find(id=>id!==current(s).id&&!s.speedActed.includes(id))||living[0];
 return s.cards.find(c=>c.id===id)||null;
}
const SUPPORT_TRIBUTE=0.07;
const SOUL_ATTACK=5;
// v0.77.0: paralisado ou imobilizado (pedra, sono, atordoamento, hipnose: perde a vez) não usa tributos de classe
// (cura do Suporte, mana do Mago, esquiva do Assassin, Parry do Fighter) nem mantém habilidades ativas
// (proteção do Z-Zus, guitarra do Jonh, hipnose do Barn).
const IMMOBILE=Object.freeze(['stone','sleep','stun','hypnosis']);
function immobile(c){return !!c?.status?.some(e=>IMMOBILE.includes(e.type));}
function advance(s,now){
 const actor=current(s);
 tickEffects(s,now);
 presencePulse(s,now);
 if(settleRound(s,now))return;
 if(++s.classTributeTurns%2===0){
  for(const c of living(s)){
   if(immobile(c))continue;
   if(c.role==='Mago')c.mana=Math.min(3,c.mana+1);
   if(c.role==='Suporte'&&c.hp<c.maxHp){
    const before=c.hp;
    // Tributo de Suporte (v0.76.0): 7% da própria vida máxima a cada dois turnos corridos (antes 15%).
    heal(s,c,Math.round(c.maxHp*SUPPORT_TRIBUTE),c);
    record(s,'cura',c.name+' recuperou '+(c.hp-before)+' PV pelo tributo de Suporte.',now);
   }
  }
 }
 s.turnNumber++;
 if(s.haunt){
  if(!s.speedActed.includes(actor.id))s.speedActed.push(actor.id);
  s.cursor=s.order.indexOf(next(s).id);
 }else{
  sortQueue(s,actor.id);
  const cycles=s.completedCycles;
  rules.advance(s,now);
  if(s.completedCycles>cycles)drawCycleCards(s,now);
 }
 beginTurn(s,now);
}
// O monte agora: as cartas de apoio que funcionam (sempre há cópias) e os Fragmentos Primordiais que estão no vazio
// (só 3 na série; com o deus em campo eles estão fundidos nele e não voltam ao monte até ele cair).
function monte(s){
 const cards=rules.supportCards.filter(c=>c.effect&&c.card&&c.rarity).map(c=>({type:'apoio',id:c.id,name:c.name,rarity:c.rarity}));
 const f=s.fragments,free=f&&!s.god&&!s.godChoice?Math.max(0,f.void):0;
 for(let i=0;i<free;i++)cards.push({...FRAGMENT_CARD});
 return cards;
}
function rarityWeight(s,rarity){const w=s.montePesos?.[rarity]??RARITIES.find(r=>r.id===rarity)?.weight;return Number.isFinite(w)&&w>0?w:0;}
// Chance de cada carta sair no próximo sorteio (soma 1).
function monteChances(s){
 const cards=monte(s),total=cards.reduce((n,c)=>n+rarityWeight(s,c.rarity),0);
 return cards.map(c=>({...c,chance:total?rarityWeight(s,c.rarity)/total:0}));
}
function drawCard(s){
 const cards=monte(s),total=cards.reduce((n,c)=>n+rarityWeight(s,c.rarity),0);
 if(!(total>0))return null;
 s.rewardSeed=(Math.imul(1664525,s.rewardSeed>>>0)+1013904223)>>>0;
 let x=s.rewardSeed/4294967296*total;
 for(const c of cards){x-=rarityWeight(s,c.rarity);if(x<0)return c;}
 return cards.at(-1);
}
// Linha inferior da equipe: os fragmentos e, quando existirem, os itens e as habilidades especiais (s.row).
function bottomRow(s,team){
 const n=s.fragments?.[team]||0;
 return [...Array.from({length:n},()=>({...FRAGMENT_CARD})),...(s.row?.[team]||[])];
}
// v0.92.0: apoios ativos (armados) num personagem — Na Moleira (+50 no próximo ataque) e Escudo Volátil (bloqueia 80 no
// próximo ataque recebido) — para a identificação na carta. Um por efeito, como no jogo (não acumulam).
function activeSupports(s,cardId){
 const seen=new Set();
 return [...Object.values(s.supports||{}).flat(),...(s.supportEffects||[])]
  .filter(slot=>slot?.status==='armed'&&slot.targetId===cardId)
  .map(slot=>rules.supportCards.find(c=>c.id===slot.id))
  .filter(c=>c&&!seen.has(c.effect)&&seen.add(c.effect));
}
function freeSupportSlot(s,team){return s.supports[team].findIndex(slot=>!slot||slot.status==='spent');}
function drawCycleCards(s,now){
 const teams=rules.humanTeams(s);
 for(const team of teams){
  const label=teams.length>1?(team==='blue'?' (Azul)':' (Vermelho)'):'';
  const card=drawCard(s);if(!card)continue;
  const rarity=RARITIES.find(r=>r.id===card.rarity)?.name||'';
  const draw={uid:(s.drawSequence=(s.drawSequence||0)+1),team,type:card.type,id:card.id,name:card.name,rarity:card.rarity,round:s.round,cycle:s.speedCycle-1,placed:false};
  if(card.type==='apoio'){
   if(freeSupportSlot(s,team)>=0){
    const reward={uid:++s.rewardSequence,id:card.id,team,round:s.round,cycle:s.speedCycle-1,seen:false,claimed:false,discarded:false,rarity:card.rarity};
    s.supportRewards.push(reward);
    record(s,'apoio recebido',card.name+' ('+rarity+')'+label+': carta do monte recebida no reset da contagem de velocidade.',now);
    draw.placed=rules.claimSupportReward(s,reward.uid,now);
   }else record(s,'monte',card.name+' ('+rarity+')'+label+': mão de apoios cheia ('+SUPPORT_LIMIT+'/'+SUPPORT_LIMIT+'); a carta não entra e continua no monte.',now);
  }else if(card.type==='fragmento'){
   if(bottomRow(s,team).length<ROW_LIMIT){
    const f=s.fragments;
    f.void--;f[team]++;f.last={team,count:f[team],sequence:s.sequence+1};draw.placed=true;
    record(s,'fragmento','Fragmento Primordial '+f[team]+'/'+FRAGMENTS+' para a equipe '+(team==='blue'?'azul':'vermelha')+': a carta mais rara do monte.',now);
    if(f[team]>=FRAGMENTS){s.godChoice={team};record(s,'fragmento','Os 3 Fragmentos Primordiais estão juntos: escolha qual deus invocar.',now);}
   }else record(s,'monte','Fragmento Primordial'+label+': linha inferior cheia ('+ROW_LIMIT+'/'+ROW_LIMIT+'); a carta não entra e continua no monte.',now);
  }
  (s.draws||(s.draws=[])).push(draw);s.revision++;
 }
}
function godOptions(s){return s.godChoice?Object.entries(GODS).filter(([,art])=>art>=0).map(([key,art])=>({key,art,name:deck[art].name})):[];}
// O jogador que juntou os fragmentos escolhe o deus; ele entra na equipe como um quinto personagem (bot) e age pela velocidade.
function summonGod(s,key,now){
 const choice=s.godChoice,art=GODS[key];
 if(!choice||!(art>=0)||!Number.isFinite(now)||s.phase!=='active')return null;
 const team=choice.team,id=team+'-4';
 s.fragments[team]=0;s.godChoice=null;
 s.god={team,art,key,id};
 s.cards=s.cards.filter(c=>c.id!==id);
 const god=makeCard(s,team,4,art);
 s.cards.push(god);
 const keep=current(s)?.id;sortQueue(s,keep);
 s.revision++;record(s,'deus',god.name+(key==='zedia'?' foi invocada':' foi invocado')+' pela equipe '+(team==='blue'?'azul':'vermelha')+' com os 3 Fragmentos Primordiais.',now);
 return {id,team,key,name:god.name};
}
function pass(s,now){
 if(s.phase!=='active'||s.paused||rules.pendingSupportReward(s)||s.godChoice||!Number.isFinite(now))return false;
 if(automaticTurn(s)&&current(s).skill==='immune'){
  const actor=current(s);
  record(s,'vez',actor.name+' não precisa da vez: a Presença atinge a cada turno corrido.',now);
  s.last=actor.id;
  if(!settleRound(s,now))advance(s,now);
  s.revision++;return true;
 }
 if(automaticTurn(s)){
  const actor=current(s),target=markedTarget(s,actor);
  if(target){
   stat(s,actor).skills++;
   target.status=target.status.filter(e=>e.type!==actor.skill||e.source!==actor.id);
   hit(s,actor,target,target.hp,now,{execution:true,stoneExecution:actor.skill==='stone',bookExecution:actor.skill==='book'});
   s.last=actor.id;
  }
  if(!settleRound(s,now)){
   if(actor.hp){
    const mark=assignMark(s,actor,now,target);
    if(mark)moveCollectors.get(s)?.marks.push(mark);
   }
   advance(s,now);
  }
  s.revision++;return true;
 }
 if(!s.blockedTurn)stat(s,current(s)).passes++;
 record(s,s.blockedTurn?'controle':'tempo',current(s).name+' passou a vez'+(s.blockedTurn?' · '+s.blockedTurn:'')+'.',now);
 advance(s,now);s.revision++;return true;
}
function sortQueue(s,keep){
 const first=s.round%2?'blue':'red';
 const sorted=s.cards.filter(c=>c.speed!==null).sort((a,b)=>effectiveSpeed(b)-effectiveSpeed(a)||
   Number(a.team!==first)-Number(b.team!==first)||a.slot-b.slot);
 for(const hunter of sorted.filter(c=>c.hp&&c.skill==='hunt'&&c.link)){
  const target=sorted.findIndex(c=>c.id===hunter.link&&c.hp);
  const from=sorted.indexOf(hunter);
  if(target>=0&&target<from){sorted.splice(from,1);sorted.splice(target,0,hunter);}
 }
 s.order=sorted.map(c=>c.id);s.cursor=Math.max(0,s.order.indexOf(keep));
}
function assignMark(s,source,now,previous){
 if(source.skill!=='hunt'&&living(s).some(t=>t.status.some(e=>e.source===source.id&&e.type===source.skill)))return null;
 const candidates=living(s).filter(t=>t.team!==source.team&&t.skill!=='immune'&&participant(s,t)&&visibleTo(source,t)&&
  (source.skill!=='stone'||!t.status.some(e=>e.type==='stone')));
 if(!candidates.length)return null;
 const pool=previous&&candidates.length>1?candidates.filter(t=>t!==previous):candidates;
 const target=pool[Math.floor(Math.random()*pool.length)];
 const mark={type:source.skill,source:source.id,target:target.id};
 if(source.skill==='hunt')source.link=target.id;
 else if(source.skill==='book')setStatus(target,'book',source.id,'Escrita Mortal');
 else{
  mark.dado=roll(s,source,now);
  if(mark.dado<=3)setStatus(target,'stone',source.id,'Petrificado');
 }
 const label=mark.dado>3?' · resistiu':'';
 record(s,'habilidade',source.name+' · '+deck[source.art].title+' → '+target.name+label,now);
 return mark;
}
// Perfil da forma em campo: o WOHS (segunda forma do Dashow Only) tem carta e atributos próprios.
function profileOf(c){const p=c&&deck[c.art];return c?.secondForm&&p?.secondForm?{...p,...p.secondForm}:p;}
// Campos que pertencem a cada forma; a forma que sai leva os dela (inclusive bônus) para a reserva.
const FORM_KEYS=['name','role','maxHp','baseAtk','hits','atk','speed','starDamage','starSpeed'];
// Dashow Only ⇄ WOHS: cada forma tem a própria carta, vida e atributos; a que sai descansa na reserva.
function swapForm(c){
 const leaving=Object.fromEntries(FORM_KEYS.map(k=>[k,c[k]])),incoming=c.reserveForm,outgoing=c.hp;
 c.hp=c.reserveHp??outgoing;
 c.reserveHp=outgoing;
 if(incoming){for(const k of FORM_KEYS){if(incoming[k]===undefined)delete c[k];else c[k]=incoming[k];}c.reserveForm=leaving;}
 c.secondForm=!c.secondForm;
}
function setupRound(s,now,nextRound=false){
 // v0.99.4: no desafio, a vida do chefe passa de uma rodada para a outra (pelo menos 1 PV, se ele caiu num empate).
 const kept=nextRound&&CHALLENGES[s.desafio]?.keepBossHp?challengeBoss(s)?.hp:undefined;
 s.classTributeTurns=0;
 s.celestialUsed=[];
 s.zuriUsed=[];
 s.haunt=null;
 s.cards=['blue','red'].flatMap(team=>s.lineups[team].map((art,i)=>makeCard(s,team,i,art)));
 // O deus invocado continua na equipe nas rodadas seguintes (restaurado como os outros) até cair.
 if(s.god)s.cards.push(makeCard(s,s.god.team,4,s.god.art));
 if(kept!==undefined){const boss=challengeBoss(s);if(boss)boss.hp=Math.max(1,Math.min(boss.maxHp,kept));}
 s.openingMarks=s.cards.filter(c=>['hunt','stone','book'].includes(c.skill)).map(c=>assignMark(s,c,now)).filter(Boolean);
 sortQueue(s);s.lastStrike=[];s.blockedTurn='';s.draw=false;
 s.speedActed=[];s.speedCycle=1;s.turnNumber++;s.cursor=0;s.last=null;s.roundWinner=null;s.phase='active';s.paused=false;s.revision++;
}
function makeCard(s,team,i,art){
 const c=deck[art],id=team+'-'+i;
 const baseAtk=c.baseAtk??(c.skill==='sharpen'?120:null);
 const f=c.skill==='switch'&&c.secondForm;
 return {id,team,slot:i,art,name:c.name,role:c.role,skill:c.skill,speed:c.speed,hp:c.maxHp,maxHp:c.maxHp,
  ...(c.role==='Mago'?{mana:3}:{}),baseAtk,hits:c.hits,atk:baseAtk===null?null:baseAtk*c.hits,status:[],souls:0,
  // A segunda forma começa na reserva com a vida cheia da própria carta.
  ...(f?{reserveHp:f.maxHp,reserveForm:{name:f.name,role:f.role,maxHp:f.maxHp,baseAtk:f.baseAtk,hits:f.hits,atk:f.baseAtk*f.hits,speed:f.speed}}:{}),
  ...(GOD_ARTS.includes(art)?{god:true}:{}),
  controller:s.singlePlayer?(rules.humans(s).includes(id)?'player':'bot'):null};
}
function create(singlePlayer=true){const seed=Math.floor(Math.random()*4294967296);return {...rules.create({seed,cycleRewards:false}),singlePlayer,turnNumber:0,haunt:null,celestialUsed:[],zuriUsed:[],
 // v0.91.0: as cartas chegam do monte (drawCycleCards), não mais do sorteio de apoios do laboratório.
 fragments:{void:FRAGMENTS,blue:0,red:0,last:null},god:null,godChoice:null,draws:[],drawSequence:0,row:{blue:[],red:[]}};}
// v0.97.0: apoio inicial escolhido na seleção (choice.apoios: lugar → apoio). Quem joga recebe a carta pronta na mão
// de apoios da sua equipe; o apoio de cada bot (Na Moleira ou Escudo Volátil, que agem sozinhos) já entra armado no
// próprio personagem. Só os apoios que funcionam e têm carta valem; o resto é ignorado.
const STARTING_EFFECTS=Object.freeze(['heal','boost','guard','execute']);
const BOT_STARTING_EFFECTS=Object.freeze(['boost','guard']);
function startingSupportCard(id){return rules.supportCards.find(c=>c.id===id&&c.card&&STARTING_EFFECTS.includes(c.effect))||null;}
function startingSupports(s,apoios,now){
 if(!apoios||typeof apoios!=='object'||Array.isArray(apoios))return [];
 const given=[];
 for(const id of ['blue','red'].flatMap(team=>[0,1,2,3,4].map(i=>team+'-'+i))){
  const card=startingSupportCard(apoios[id]),c=byId(s,id);
  if(!card||!c)continue;
  const team=c.team,human=rules.humans(s).includes(id),who=human&&rules.humans(s).length>1?'Jogador '+(rules.humans(s).indexOf(id)+1)+' ('+c.name+')':c.name;
  if(human){
   const slot=freeSupportSlot(s,team);
   if(slot<0)continue;
   s.supports[team][slot]={id:card.id,instanceId:'inicial-'+id,status:'ready',targetId:null,starting:true};
   record(s,'apoio inicial',card.name+': escolhido por '+who+' na seleção, já está na mão de apoios'+(rules.humanTeams(s).length>1?' da equipe '+(team==='blue'?'azul':'vermelha'):'')+'.',now);
  }else if(BOT_STARTING_EFFECTS.includes(card.effect)){
   s.supportEffects.push({id:card.id,instanceId:'inicial-'+id,status:'armed',targetId:id,starting:true});
   record(s,'apoio inicial',c.name+' (bot) começa com '+card.name+' armado: '+(card.effect==='boost'?'+50 de dano no próximo ataque.':'bloqueia até 80 no próximo ataque recebido.'),now);
  }else continue;
  given.push({seat:id,id:card.id});
 }
 if(given.length)s.revision++;
 return given;
}
// v0.99.2 · Desafio Zeneerian (modo temporário): quem joga escolhe 5 personagens e controla os 5 na equipe azul; a equipe
// vermelha é só Zeneerian, com os valores da carta do autor (999 PV, Presence 100 em todos os oponentes, VEL 7). Sem
// Fragmentos Primordiais no monte: nenhum deus é invocado durante o desafio.
// v0.99.4 · Regra do autor para o desafio: quem joga fecha a série com 1 vitória sobre Zeneerian, e ele precisa de 3.
// Zeneerian não recupera vida na troca de rodada: volta com a vida com que terminou a rodada anterior.
const CHALLENGES=Object.freeze({zeneerian:Object.freeze({boss:GODS.zeneerian,size:5,wins:Object.freeze({blue:1,red:3}),keepBossHp:true})});
const SERIES_WINS=3;
function winsNeeded(s,team){return CHALLENGES[s?.desafio]?.wins?.[team]??SERIES_WINS;}
function challengeBoss(s){const c=CHALLENGES[s?.desafio];return c?s.cards.find(x=>x.team==='red'&&x.art===c.boss)||null:null;}
function challengeLineups(choice){
 const c=CHALLENGES[choice.desafio];
 if(!c||!(c.boss>=0))return null;
 const ok=n=>Number.isInteger(n)&&n>=0&&n<roster.length&&!GOD_ARTS.includes(n);
 if(!Array.isArray(choice.blue)||choice.blue.length!==c.size||new Set(choice.blue).size!==c.size||!choice.blue.every(ok))return null;
 if(!Array.isArray(choice.red)||choice.red.length!==1||choice.red[0]!==c.boss)return null;
 if(choice.player!=='blue-0')return null;
 return {blue:[...choice.blue],red:[c.boss]};
}
function start(s,now,choice){
 if(s.phase!=='ready'||!Number.isFinite(now))return false;
 let lineups=choice||s.lineups,draft=null;
 // Equipes vindas da tela de seleção: o jogador ocupa o lugar escolhido na equipe azul.
 const drafted=s.singlePlayer&&!!choice&&typeof choice==='object'&&!Array.isArray(choice)&&typeof choice.player==='string';
 const challenge=drafted&&choice.desafio!==undefined&&choice.desafio!==null;
 if(challenge){
  lineups=challengeLineups(choice);draft=choice.draft||null;
  if(!lineups)return false;
 }else if(drafted){
  // v0.81.0: player2 (opcional) é o segundo jogador local, na mesma equipe ou na adversária.
  if(choice.player2!==undefined&&choice.player2!==null&&(!/^(blue|red)-[0-3]$/.test(choice.player2)||choice.player2===choice.player))return false;
  if(!/^blue-[0-3]$/.test(choice.player)||!Array.isArray(choice.blue)||!Array.isArray(choice.red)||new Set([...choice.blue,...choice.red]).size!==8)return false;
  lineups={blue:choice.blue,red:choice.red};draft=choice.draft||null;
 }else if(s.singlePlayer){
  if(!Number.isInteger(choice)||choice<0||choice>=roster.length)return false;
  const pool=roster.map((_,index)=>index).filter(index=>index!==choice&&!GOD_ARTS.includes(index));
  const bots=Array.from({length:7},()=>{
   const index=Math.floor(Math.random()*pool.length);
   return pool.splice(index,1)[0];
  });
  lineups={blue:[choice,...bots.slice(0,3)],red:bots.slice(3)};
  s.playerId='blue-0';
 }
 const size=challenge?{blue:CHALLENGES[choice.desafio].size,red:1}:{blue:4,red:4};
 for(const team of ['blue','red'])if(!Array.isArray(lineups[team])||lineups[team].length!==size[team]||new Set(lineups[team]).size!==size[team]||lineups[team].some(n=>!Number.isInteger(n)||n<0||n>=roster.length))return false;
 if(challenge){
  // Os 5 personagens azuis são de quem joga: o painel acompanha o personagem da vez (seatFor).
  s.desafio=choice.desafio;s.playerId='blue-0';s.humans=lineups.blue.map((_,i)=>'blue-'+i);s.draft=draft?JSON.parse(JSON.stringify(draft)):null;
  s.fragments={void:0,blue:0,red:0,last:null};
 }else if(drafted){s.playerId=choice.player;s.humans=choice.player2?[choice.player,choice.player2]:[choice.player];s.draft=draft?JSON.parse(JSON.stringify(draft)):null;}
 else s.humans=s.playerId?[s.playerId]:[];
 s.lineups={blue:[...lineups.blue],red:[...lineups.red]};s.startedAt=now;setupRound(s,now);beginTurn(s,now);
 if(s.draft?.bans?.length)record(s,'seleção','Banidos: '+s.draft.bans.map(b=>b.name).join(', ')+'.',now);
 record(s,'início',(challenge?'Série iniciada: os azuis vencem com '+winsNeeded(s,'blue')+' vitória e '+deck[lineups.red[0]].name+' precisa de '+winsNeeded(s,'red')+'. '+deck[lineups.red[0]].name+' não recupera vida entre as rodadas.':'Série iniciada: vence quem alcançar '+SERIES_WINS+' pontos.')+(challenge?' Desafio: '+s.lineups.blue.map(i=>deck[i].name).join(', ')+' contra '+deck[lineups.red[0]].name+'.':s.humans.length>1?' Dois jogadores: '+s.humans.map((id,i)=>'Jogador '+(i+1)+' com '+byId(s,id).name).join(' e ')+'.':''),now);
 if(drafted)startingSupports(s,choice.apoios,now);
 return true;
}
function participant(s,c){return !!c&&(!s.haunt||[s.haunt.owner,s.haunt.target].includes(c.id));}
function markedTarget(s,c){
 return living(s).find(t=>participant(s,t)&&t.status.some(e=>e.source===c.id&&e.type===c.skill));
}
function automaticTurn(s){
 const c=current(s);
 // v0.99.3: o Zeneerian não age na própria vez (a Presença atinge a cada turno corrido), então a vez dele passa sozinha.
 return !!(s.phase==='active'&&!s.blockedTurn&&c?.hp&&(c.skill==='book'||c.skill==='immune'||c.skill==='stone'&&markedTarget(s,c)));
}
function canAct(s,actor,id,controller){
 return s.phase==='active'&&!s.paused&&!rules.pendingSupportReward(s)&&!s.godChoice&&actor&&actor.id===id&&actor.hp>0&&
  !s.blockedTurn&&!automaticTurn(s)&&(!s.singlePlayer||actor.controller===controller);
}
function effectiveSpeed(c){return c.speed===null?null:Math.min(9,c.speed+(c.starSpeed||0))+(c.status.find(e=>e.type==='slow')?.speedDelta||0);}
function visibleTo(actor,target){return target.skill!=='aim'||actor.skill==='immune'||effectiveSpeed(actor)<=effectiveSpeed(target);}
function attackCandidate(s,actorId,targetId,controller){
 const actor=current(s),target=byId(s,targetId);
 if(!canAct(s,actor,actorId,controller)||!target?.hp||target.team===actor.team||!participant(s,target))return null;
 if(actor.link&&['hypnosis','guitar'].includes(actor.skill))return null;
 // Linx has no printed base attack, but his sharpen skill is itself the attack. The Sheriff's Magnum is a d6 execution.
 if(actor.atk===null&&actor.skill!=='sharpen'&&actor.skill!=='duel')return null;
 // v0.77.0: o Mago só ataca com pelo menos 1 de mana (o ataque gasta essa mana).
 if(actor.role==='Mago'&&!(actor.mana>=1))return null;
 return target;
}
function attackTarget(s,actorId,targetId,controller){
 const target=attackCandidate(s,actorId,targetId,controller);
 return target&&visibleTo(current(s),target)?target:null;
}
function hauntTarget(s,actorId,targetId,controller){
 const target=attackTarget(s,actorId,targetId,controller);
 return !s.haunt&&current(s)?.name==='Penxy'&&target&&target.skill!=='immune'&&target.speed!==null?target:null;
}
function enterHaunt(s,actorId,targetId,controller,now){
 const actor=current(s),target=hauntTarget(s,actorId,targetId,controller);
 if(!target)return false;
 s.haunt={owner:actor.id,target:target.id};
 target.status.push({type:'slow',name:'Assombração',value:'−1 VEL',speedDelta:-1});s.revision++;
 record(s,'habilidade',actor.name+' levou '+target.name+' à mente (−1 VEL).',now);
 return true;
}
function leaveHaunt(s,now){
 if(!s.haunt)return false;
 const target=s.cards.find(c=>c.id===s.haunt.target);
 target.status=target.status.filter(status=>status.name!=='Assombração');
 s.haunt=null;s.revision++;record(s,'habilidade','Fim da Assombração.',now);
 return true;
}
const byId=(s,id)=>s.cards.find(c=>c.id===id);
const living=s=>s.cards.filter(c=>c.hp>0);
const die=()=>1+Math.floor(Math.random()*6);
function roll(s,c,now,n=die()){record(s,'dado',c.name+' tirou '+n+' no d6.',now);return n;}
function setStatus(c,type,source,name,turns,value){
 if(type==='burn'){
  const existing=c.status.find(e=>e.type===type&&e.source===source);
  if(existing){
   existing.segments||=[{turns:existing.turns,value:existing.value,firstAttack:!!existing.firstAttack}];
   existing.segments.push({turns,value,firstAttack:false});
   existing.turns+=turns;
   return existing;
  }
  const status={type,source,name,turns,value,segments:[{turns,value,firstAttack:false}]};
  c.status.push(status);
  return status;
 }
 c.status=c.status.filter(e=>e.type!==type||e.source!==source);
 const status={type,source,name,turns,value};
 c.status.push(status);
 return status;
}
function allyWith(s,c,skill){return living(s).find(a=>a!==c&&a.team===c.team&&a.skill===skill);}
function attackPower(s,c){
 const base=rules.attackPower(s,c);
 return base===null?null:base+(c.starDamage||0)+(c.skill==='oni'&&c.lease?30:0);
}
function wearLevel(hp){return hp>=180?1:hp>=100?2:3;}
function updateWear(c){
 if(c.skill==='wear'){const level=wearLevel(c.hp);c.speed=[7,4,2][level-1];c.atk=[300,190,70][level-1];}
}
function recordHeal(s,c,value,source){
 if(value>0)moveCollectors.get(s)?.heals.push({target:c.id,value,source:source?.id});
 if(value>0&&source)stat(s,source).healing+=value;
}
function heal(s,c,n,source){
 if(!c.hp)return;
 const before=c.hp;
 c.hp=Math.min(c.maxHp,c.hp+n);
 updateWear(c);
 recordHeal(s,c,c.hp-before,source);
}
function settleRound(s,now){
 if(s.phase!=='active')return true;
 const blue=living(s).some(c=>c.team==='blue'),red=living(s).some(c=>c.team==='red');
 if(blue&&red&&living(s).some(c=>c.speed!==null))return false;
 s.draw=blue===red;s.roundWinner=s.draw?null:(blue?'blue':'red');
 s.phase='round-end';
 if(s.haunt)leaveHaunt(s,now);
 if(s.draw){record(s,'empate','Rodada empatada.',now);return true;}
 const team=s.roundWinner;s.score[team]++;record(s,'ponto','Ponto para '+team+'.',now);
 if(s.score[team]>=winsNeeded(s,team)){s.winner=team;s.endedAt=now;s.phase='finished';record(s,'fim','Série encerrada.',now);}
 return true;
}
function survivesFatal(s,c){
 // A fatal hit must defeat Sarck before Jumpscare can react.
 return c.skill!=='immune'&&c.skill!=='scare'&&(c.lease||allyWith(s,c,'immortal')||c.skill==='oni');
}
function eliminate(s,victim,source,now,expiry=false,fromDamage=false){
 if(!victim.hp)return;
 // Zédia (v0.88.0): imune a eliminação instantânea (Jumpscare, Devorador, Duelista...). Só cai por dano.
 if(victim.skill==='immortal'&&!fromDamage&&!expiry&&source!==victim){zediaImmune(s,victim,source,now);return;}
 if(!expiry&&survivesFatal(s,victim)){
  const zedia=allyWith(s,victim,'immortal');
  // VIVA!: o aliado ia ser eliminado e a Zédia não deixa (fica com 1 PV).
  if(zedia)moveCollectors.get(s)?.defenses.push({kind:'viva',source:zedia.id,target:victim.id,from:source?.id||null,damage:victim.hp});
  if(zedia)record(s,'VIVA',zedia.name+' salvou '+victim.name+': fica com 1 PV.',now);
  if(!victim.lease&&!zedia)victim.lease=s.turnNumber+(victim.skill==='oni'?4:2);
  victim.hp=1;return;
 }
 // v0.79.0: quando uma forma do Dashow Only cai e a outra tem vida na reserva, a outra assume o lugar e a troca acaba.
 if(victim.skill==='switch'&&!victim.switchLost&&victim.reserveHp>0){
  const fallen=victim.name;
  swapForm(victim);
  victim.switchLost=true;delete victim.reserveHp;delete victim.reserveForm;
  victim.status=victim.status.filter(e=>!['burn','stone','sleep','stun','hypnosis','book','guitar'].includes(e.type));
  moveCollectors.get(s)?.formFalls?.push({id:victim.id,fallen,entered:victim.name});
  record(s,'forma',fallen+' caiu: '+victim.name+' assume o lugar e perde a troca de forma.',now);
  return;
 }
 if(expiry&&victim.skill==='oni')moveCollectors.get(s)?.oniDeaths.push(victim.id);
 victim.hp=0;victim.link=null;
 stat(s,victim).falls++;if(source&&source!==victim&&source.team!==victim.team)stat(s,source).kills++;
 if(s.haunt&&participant(s,victim))leaveHaunt(s,now);
 for(const c of living(s)){
  if(c.link===victim.id){
   const prey=c.skill==='hunt'&&living(s).find(t=>t.team!==c.team&&t.skill!=='immune'&&participant(s,t)&&visibleTo(c,t));
   c.link=prey?.id||null;
   if(prey)record(s,'caça',c.name+' marcou '+prey.name+' como nova presa.',now);
  }
  if(c.skill==='soul'){
   const life=40, attack=SOUL_ATTACK;   // v0.78.0: +5 de ataque por alma (antes +15)
   c.souls++;
   c.maxHp+=life;
   c.atk+=attack;
   heal(s,c,life,c);
   moveCollectors.get(s)?.soulsGained.push({id:c.id,eliminatedId:victim.id,total:c.souls,life,attack});
  }
  c.status=c.status.filter(e=>!(e.source===victim.id&&['stone','guitar','hypnosis','book'].includes(e.type)));
 }
 record(s,'eliminação',victim.name+' foi eliminado.',now);
 // O deus caiu: os 3 Fragmentos Primordiais voltam ao monte e podem ser sorteados de novo.
 if(victim.god&&s.god?.id===victim.id){
  s.god=null;s.fragments={void:FRAGMENTS,blue:0,red:0,last:null};
  moveCollectors.get(s)?.godFalls?.push({id:victim.id,name:victim.name});
  record(s,'fragmento',victim.name+' caiu: os 3 Fragmentos Primordiais voltam ao monte.',now);
 }
 // Devorador (Endrik): o tubarão vai atrás de quem o derrotou; com 1 ou 2 no d6, devora. v0.99.6: a arena recebe o dado e
 // quem caiu para mostrar o efeito do autor (o dado 3D com o mesmo número e a bocarra fechando sobre o oponente).
 if(victim.skill==='shark'&&source?.hp&&source.team!==victim.team&&source.skill!=='immune'){
  const face=roll(s,victim,now),devoured=face<=2;
  moveCollectors.get(s)?.sharks.push({endrik:victim.id,killer:source.id,face,devoured});
  if(devoured)eliminate(s,source,victim,now);
 }
}
function zediaImmune(s,victim,source,now){
 moveCollectors.get(s)?.defenses.push({kind:'zediaImmune',source:source?.id||null,target:victim.id});
 record(s,'Imune',victim.name+' é imune a eliminação instantânea'+(source?' ('+source.name+')':'')+'.',now);
}
// Capture resolved recipients only for the action being presented, including area and end-of-turn damage.
const moveCollectors=new WeakMap();
function resolveHits(s,action){
 const move={defenses:[],marks:[],hits:[],heals:[],soulsGained:[],oniDeaths:[],formFalls:[],godFalls:[],presence:[],sharks:[]};moveCollectors.set(s,move);
 try{return {result:action(),...move};}finally{moveCollectors.delete(s);}
}
function recipient(s,target){
 return (target.skill!=='immune'&&living(s).find(c=>c.skill==='protect'&&c.link===target.id&&participant(s,c)&&!immobile(c)))||target;
}
const KATANA_STEP=50;
function katanaDamage(face){return KATANA_STEP*face;}
// Roll before playback so the katana animation and the impact share one result.
function prepareKatana(s,actor,target){
 if(actor.skill!=='katana'||target.skill==='immune')return null;
 const face=die(),victim=recipient(s,target);
 return {face,recipient:victim.id,brutal:face===6&&!survivesFatal(s,victim)};
}
function finishStrike(s,recipients,now){
 for(const id of recipients){
  const c=byId(s,id);
  if(c.skill==='book'&&c.hp){
   const event=[...(moveCollectors.get(s)?.hits||[])].reverse().find(hit=>hit.recipient===id);
   if(s.lastStrike.includes(id)){if(event)event.bookBackfire=true;eliminate(s,c,c,now);}
   else if(event)event.bookWarn=true;
  }
 }
 s.lastStrike=[...recipients];
}
function hit(s,source,target,amount,now,{basic=false,execution=false,react=true,burn=false,hypnosis=false,presence=false,stoneExecution=false,bookExecution=false,strike,followUp=false}={}){
 if(!target.hp)return 0;
 // Presença do Zeneerian (I'm God): ignora as habilidades dos outros, então não há proteção do Z-Zus nem Retaguarda.
 const victim=presence?target:recipient(s,target);
 if(execution&&victim.skill==='immortal'){zediaImmune(s,victim,source,now);return 0;}
 if(!presence&&victim.skill==='rearguard'&&source?.role==='Assassin'&&(basic||execution)){
  moveCollectors.get(s)?.defenses.push({kind:'rearguard',source:source.id,target:victim.id,damage:amount});
  record(s,'Retaguarda',victim.name+' anulou o ataque de '+source.name+'.',now);
  return 0;
 }
 const before=victim.hp;
 // A hipnose do Barn é dano fixo: não sofre redução de dano.
 const reduction=hypnosis||presence||victim.skill==='armor'&&!basic?0:profileOf(victim).damageReduction||0;
 let damage=execution?before:Math.max(0,amount);
 if(basic){
  const strike={...source,atk:amount+(followUp?0:source.starDamage||0)+(source.skill==='oni'&&source.lease?30:0)};
  damage=rules.resolveDamage(s,strike,reduction?{...victim,hp:Infinity}:victim).damage;
 }
 const incoming=damage;
 if(!execution&&reduction)damage=Math.round(damage*(100-Math.round(reduction*100))/100);
 if(damage>=before)eliminate(s,victim,source,now,false,!execution);
 else victim.hp-=damage;
 const lost=before-victim.hp;
 if(lost>0){stat(s,victim).taken+=lost;if(source&&source.team!==victim.team)stat(s,source).damage+=lost;}
 if(damage>0)strike?.add(victim.id);
 const event={target:target.id,recipient:victim.id,damage:lost,source:source?.id,burn};
 if(hypnosis)event.hypnosis=true;
 if(presence)event.presence=true;
 if(victim.skill==='oni'&&damage>=before&&victim.hp===1&&victim.lease)event.oniBlocked=true;
 if(stoneExecution)event.stoneExecution=true;
 if(bookExecution)event.bookExecution=true;
 if(victim.skill==='armor'&&incoming>damage)event.armorBlocked=incoming-damage;
 moveCollectors.get(s)?.hits.push(event);
 updateWear(victim);
 if(react&&damage>0&&source?.team!==victim.team&&source?.hp&&source.skill!=='immune'){
  if(victim.skill==='scare'&&lost>0&&victim.hp){event.reaction='jumpscare';eliminate(s,source,victim,now);event.shattered=!source.hp;}
  if(victim.skill==='fire'&&basic){
   event.reaction='revide';setStatus(source,'burn',victim.id,'Queimadura',3,35).start=s.turnNumber;
  }
 }
 return before-victim.hp;
}
function tickEffects(s,now){
 for(const c of living(s)){
  if(c.reserveHp!==undefined)c.reserveHp=Math.min(c.reserveForm?.maxHp??c.maxHp,c.reserveHp+15);
  for(const e of [...c.status]){
   if(!c.hp)break;
   if(e.start!==s.turnNumber&&(e.type==='guitar'&&!immobile(byId(s,e.source))||e.type==='burn')){
    const segment=e.type==='burn'?(e.segments?.[0]||e):e;
    const strike=segment.firstAttack?new Set():null;
    hit(s,byId(s,e.source),c,segment.value,now,{burn:e.type==='burn',basic:!!segment.firstAttack,strike});
    if(strike)finishStrike(s,strike,now);
    segment.firstAttack=false;e.firstAttack=false;
    if(e.type==='burn'&&e.segments?.length){
     if(--segment.turns<=0)e.segments.shift();
     if(e.segments.length)e.value=e.segments[0].value;
    }
   }
   if(Number.isInteger(e.turns)&&e.start!==s.turnNumber&&--e.turns===0)c.status=c.status.filter(x=>x!==e);
  }
  if(c.hp&&c.lease&&s.turnNumber>=c.lease){delete c.lease;if(!allyWith(s,c,'immortal'))eliminate(s,c,null,now,true);}
 }
}
// Modo de 2 jogadores: o assento ativo (s.playerId) é a pessoa da vez; na vez de um bot, a pessoa da equipe dele
// (com as duas na mesma equipe, fica a última que jogou). A mão de apoios mostrada é a da equipe do assento ativo.
function seatFor(s,c){
 const people=rules.humans(s);if(people.length<2||!c)return;
 if(people.includes(c.id)){s.playerId=c.id;return;}
 const mates=people.filter(id=>id.startsWith(c.team+'-'));if(mates.length===1)s.playerId=mates[0];
}
function seatNumber(s,id){const i=rules.humans(s).indexOf(id);return i<0?0:i+1;}
function beginTurn(s,now){
 let c=current(s);s.blockedTurn='';seatFor(s,c);
 if(settleRound(s,now))return;
 if(!c.hp){advance(s,now);return;}
 const sleep=c.status.find(e=>e.type==='sleep');
 if(sleep&&roll(s,c,now)<=2)c.status=c.status.filter(e=>e!==sleep);
 const blocked=c.status.find(e=>IMMOBILE.includes(e.type)&&!(e.type==='hypnosis'&&immobile(byId(s,e.source))));
 if(blocked){s.blockedTurn=blocked.name;record(s,'controle',c.name+' · '+blocked.name,now);return;}
 hypnosisDamage(s,c,now);
}
// Hipnose do Barn (v0.87.0, referência do autor): no começo de cada vez do Barn, o oponente hipnotizado
// sofre dano fixo igual ao ataque impresso dele (120 · Hypnosis). Barn imobilizado não mantém a hipnose ativa.
function hypnosisDamage(s,c,now){
 if(c.skill!=='hypnosis'||!c.link||!c.hp||immobile(c))return;
 const t=byId(s,c.link);
 if(!t?.hp||!t.status.some(e=>e.type==='hypnosis'&&e.source===c.id))return;
 const dealt=hit(s,c,t,c.baseAtk,now,{react:false,hypnosis:true});
 record(s,'hipnose',c.name+' · '+t.name+' hipnotizado sofre '+dealt+' de dano.',now);
 if(!t.hp)settleRound(s,now);
}
// Afiação 5 do Linix (v0.78.0: 35% → 45% da vida máxima do alvo).
const sharpenFraction=0.45;
const DESTROYER_TRIBUTE=Object.freeze({faces:2,bonus:15});
function prepareCombo(actor,target){
 if(actor.skill!=='combo'||target.skill==='immune')return null;
 const faces=[],seen=new Set();
 while(true){
  const face=die();faces.push(face);
  if(seen.has(face))return faces;
  seen.add(face);
 }
}
function airNeighbors(s,actor,target){
 const line=living(s).filter(c=>c.team===target.team&&participant(s,c)).sort((a,b)=>a.slot-b.slot);
 return [line.filter(c=>c.slot<target.slot).at(-1),line.find(c=>c.slot>target.slot)]
  .filter(c=>c&&c.skill!=='immune'&&visibleTo(actor,c));
}
// v0.99.3: o Zeneerian também tem o Parry (o escudo 5.5 da carta): no d6, de 1 a 5 bloqueia.
function fighterParries(s,actor,target,now){
 const defender=recipient(s,target),limit=Number(profileOf(defender).cardBadge);
 if(actor.role==='Destroyer'||defender.role!=='Fighter'&&defender.skill!=='immune'||!limit||immobile(defender))return false;
 const face=roll(s,defender,now);
 if(face>limit)return false;
 moveCollectors.get(s)?.defenses.push({kind:'parry',source:actor.id,target:defender.id});
 record(s,'parry',defender.name+' bloqueou o ataque de '+actor.name+' com Parry ('+face+' de 1–'+limit+').',now);
 return true;
}
function assassinDodges(s,actor,target,now){
 const defender=recipient(s,target);
 // O Sheriff usa o Duelista no lugar da esquiva do Assassin.
 if(defender.skill==='duel'||defender.role!=='Assassin'||actor.role==='Mago'||actor.speed===null||defender.speed===null||immobile(defender))return false;
 const gap=effectiveSpeed(defender)-effectiveSpeed(actor);
 if(gap<=0)return false;
 const face=gap<6?roll(s,defender,now):null;
 if(face!==null&&face>gap)return false;
 record(s,'esquiva',defender.name+' esquivou de '+actor.name+' · vantagem de '+gap+' VEL'+(face===null?' (automática).':' (d6: '+face+').'),now);
 moveCollectors.get(s)?.defenses.push({kind:'dodge',source:actor.id,target:defender.id,face,gap});
 return true;
}
// Sheriff (v0.72.0): os dados são rolados antes da animação, para o efeito mostrar a mesma face que decide a regra.
function prepareMagnum(actor){return actor?.skill==='duel'?{face:die()}:null;}
function prepareDuel(actor,target){return target?.skill==='duel'&&actor&&actor.skill!=='immune'&&actor.team!==target.team?{face:die()}:null;}
// Duelista: quem ataca o Sheriff (ataque básico, Chute ou Cardume) rola o d6. Com 4, 5 ou 6 o Sheriff saca primeiro
// e elimina o atacante, e o ataque não acontece; com 1, 2 ou 3 o ataque segue normalmente.
function duelDraw(s,actor,target,now,planned){
 if(target?.skill!=='duel'||!actor||actor.skill==='immune'||actor.team===target.team)return null;
 const face=roll(s,actor,now,planned?.face),drawn=face>=4;
 moveCollectors.get(s)?.defenses.push({kind:'duel',source:actor.id,target:target.id,face,drawn});
 if(drawn){record(s,'Duelista',target.name+' sacou primeiro: '+actor.name+' tirou '+face+'.',now);eliminate(s,actor,target,now);}
 else record(s,'Duelista',actor.name+' tirou '+face+' e acertou o Sheriff.',now);
 return {dado:face,drawn,eliminou:drawn&&!actor.hp};
}
function attack(s,actorId,targetId,now,controller='player',katana,combo,stoneRoll,mana=0,magnum=null,duel=null){
 const actor=current(s),target=attackTarget(s,actorId,targetId,controller);
 if(!target||!Number.isFinite(now))return null;
 // Mago: o ataque gasta 1 de mana; cada mana adicional dá +10% (2 de mana = +10%, 3 = +20%).
 if(actor.role==='Mago'&&mana<1)mana=1;
 if(!Number.isInteger(mana)||mana<0||mana>(actor.mana??0))return null;
 const bonus=actor.role==='Mago'?mana-1:mana;
 if(mana){actor.mana-=mana;record(s,'mana',actor.name+' gastou '+mana+' de mana'+(bonus?' (+'+bonus*10+'%)':'')+'.',now);}
 const drawn=duelDraw(s,actor,target,now,duel);
 if(drawn?.drawn){
  s.last=actor.id;s.revision++;
  record(s,'ataque',actor.name+' → '+target.name+' · Duelista.',now);
  if(!settleRound(s,now))advance(s,now);
  return {actor:actor.id,target:target.id,damage:0,dodged:false,parried:false,defeated:false,duel:{dado:drawn.dado,eliminou:drawn.eliminou},attackerDefeated:!actor.hp,roundWinner:s.roundWinner,winner:s.winner};
 }
 // Presença (Zeneerian, v0.88.0): o ataque atinge todos os oponentes de uma vez, sem esquiva e sem Parry.
 if(actor.skill==='immune')return presenceAttack(s,actor,target,now);
 const neighbors=actor.skill==='air'?airNeighbors(s,actor,target):[];
 const before=target.hp,strike=new Set();
 const dodged=assassinDodges(s,actor,target,now);
 const parried=fighterParries(s,actor,target,now);
 const missed=dodged||parried;
 let total=actor.skill==='zuri'?90:actor.atk;
 if(bonus)total=Math.round(total*(10+bonus)/10);
 const immune=target.skill==='immune';
 if(!missed&&actor.skill==='combo'){
  total=actor.baseAtk;
  if(!immune){
   const faces=combo||prepareCombo(actor,target);
   for(const face of faces)roll(s,actor,now,face);
   const hits=faces.length-1;
   total*=hits;record(s,'combo',hits+' de 6 golpes.',now);
  }
 }
 let execute=false,magnumShot=null;
 // I Magnum: 1, 2 ou 3 elimina o alvo na hora; 4, 5 ou 6 erra.
 if(!missed&&actor.skill==='duel'){
  const face=roll(s,actor,now,magnum?.face);
  magnumShot={dado:face,eliminou:false};
  if(face<=3&&!immune){total=target.hp;execute=true;}
  else total=0;
 }
 if(!missed&&!immune&&actor.skill==='katana'){
  // v0.99.5 · Corte Preciso pela referência do autor (efeitos do Nully): de 1 a 5, 50 × o dado (50 a 250); com 6, executa.
  const n=roll(s,actor,now,katana?.face);execute=n===6;total=execute?target.hp:katanaDamage(n);
 }
 if(!immune&&actor.skill==='sharpen')total=Math.round(target.maxHp*sharpenFraction);
 const hunted=actor.skill==='hunt'&&!immune&&actor.link===target.id;
 if(hunted)total=deck[actor.art].huntDamage;
 // Tributo dos Destroyers (v0.78.0): ao atacar, rola um d6; com 1 ou 2, o golpe causa +15 de dano.
 let fury=null;
 if(!missed&&!immune&&!execute&&actor.role==='Destroyer'&&total>0){
  const face=roll(s,actor,now);fury={dado:face,bonus:face<=DESTROYER_TRIBUTE.faces?DESTROYER_TRIBUTE.bonus:0};
  if(fury.bonus){total+=fury.bonus;record(s,'tributo',actor.name+' tirou '+face+': +'+fury.bonus+' de dano pelo tributo de Destroyer.',now);}
 }
 if(!missed&&actor.skill==='fire'&&!immune){
  const burnStatus=setStatus(target,'burn',actor.id,'Queimadura',6,Math.round(actor.baseAtk*(10+bonus)/10));
  burnStatus.start=s.turnNumber;
  if(burnStatus.segments?.length)burnStatus.segments.at(-1).firstAttack=true;
  else burnStatus.firstAttack=true;
 }
 else if(!dodged&&actor.skill==='hunt'&&!hunted){
  const first=Math.ceil(total/2);
  if(!parried)hit(s,actor,target,first,now,{basic:true,strike});
  if(actor.hp&&target.hp&&!fighterParries(s,actor,target,now))hit(s,actor,target,total-first,now,{basic:true,strike,followUp:true});
 }
 else if(!missed&&total>0)hit(s,actor,target,total,now,{basic:!execute,execution:execute,strike});
 let rayvilin=null;
 if(!missed&&actor.skill==='stone'&&actor.hp&&!immune&&target.hp&&!target.status.some(e=>e.type==='stone')&&!living(s).some(c=>c.status.some(e=>e.type==='stone'&&e.source===actor.id))){
  const face=roll(s,actor,now,stoneRoll);
  rayvilin={dado:face,petrificado:face<=3};
  if(rayvilin.petrificado)setStatus(target,'stone',actor.id,'Petrificado');
 }
 if(actor.skill==='air'){
  for(const other of neighbors)if(!assassinDodges(s,actor,other,now)&&!fighterParries(s,actor,other,now))hit(s,actor,other,deck[actor.art].areaDamage,now,{basic:true,strike});
 }else if(actor.skill==='electric'){
  const line=living(s).filter(c=>c.team===target.team&&participant(s,c)).sort((a,b)=>a.slot-b.slot);
  for(const other of line)if(other!==target&&other.skill!=='immune'&&visibleTo(actor,other)&&!assassinDodges(s,actor,other,now)&&!fighterParries(s,actor,other,now))hit(s,actor,other,actor.atk,now,{basic:true,strike});
 }
 const fireball=!missed&&actor.skill==='fire'&&!immune;
 if(!fireball)finishStrike(s,strike,now);
 s.last=actor.id;s.revision++;
 const damage=Math.max(0,before-target.hp);
 if(magnumShot)magnumShot.eliminou=!target.hp;
 const outcome=magnumShot&&!magnumShot.eliminou&&!dodged&&!parried?'Magnum '+(magnumShot.dado>=4?'errou':'sem efeito')+' ('+magnumShot.dado+').':parried&&!damage?'Parry.':dodged?'Esquiva.':fireball?'Queimadura: 6 pulsos de '+Math.round(actor.baseAtk*(10+bonus)/10)+'.':damage+' PV.';
 record(s,'ataque',actor.name+' → '+target.name+' · '+outcome,now);
 if(!settleRound(s,now))advance(s,now);
 return {actor:actor.id,target:target.id,damage,dodged,parried:parried&&!damage,defeated:!target.hp,rayvilin,magnum:magnumShot,fury,roundWinner:s.roundWinner,winner:s.winner};
}
const PRESENCE_IGNORES=Object.freeze(['scare','fire','rearguard','armor','duel','protect','shark']);
// v0.99.3 · Zeneerian, pela carta do autor: a Presença é o próprio ataque e não depende da vez dele. A cada turno corrido
// (cada vez que a fila avança), todos os oponentes vivos sofrem o ataque (100), sem esquiva e sem Parry. Tributos da carta:
// Parry (escudo 5.5, em fighterParries), esquiva de Assassin (espiral, em assassinDodges) e ataque crítico (coração na mira,
// o tributo de Destroyer: com 1 ou 2 no d6, o pulso causa +15 em cada oponente).
function presencePulse(s,now){
 for(const god of living(s).filter(c=>c.skill==='immune'&&participant(s,c)&&!immobile(c))){
  const foes=living(s).filter(c=>c.team!==god.team&&participant(s,c)).sort((a,b)=>a.slot-b.slot);
  let total=attackPower(s,god);
  if(!foes.length||!(total>0))continue;
  const face=roll(s,god,now),critical={dado:face,bonus:face<=DESTROYER_TRIBUTE.faces?DESTROYER_TRIBUTE.bonus:0};
  if(critical.bonus){total+=critical.bonus;record(s,'tributo',god.name+' tirou '+face+': ataque crítico, +'+critical.bonus+' em cada oponente.',now);}
  const strike=new Set(),dealt=[];
  for(const foe of foes){
   if(!foe.hp)continue;
   const lost=hit(s,god,foe,total,now,{presence:true,strike});dealt.push({id:foe.id,damage:lost,defeated:!foe.hp});
   if(PRESENCE_IGNORES.includes(foe.skill)&&(foe.skill!=='shark'||!foe.hp)&&(foe.skill!=='protect'||foe.link))
    moveCollectors.get(s)?.defenses.push({kind:'ignored',source:foe.id,target:god.id,name:deck[foe.art].title});
  }
  // Um apoio de reforço armado no Zeneerian vale para o próximo pulso inteiro e é gasto uma vez.
  const boost=[...Object.values(s.supports).flat(),...s.supportEffects].find(slot=>slot?.status==='armed'&&slot.targetId===god.id&&rules.supportCards.find(c=>c.id===slot.id)?.effect==='boost');
  if(boost){boost.status='spent';s.supportEffects=s.supportEffects.filter(e=>e.status==='armed');}
  finishStrike(s,strike,now);
  stat(s,god).skills++;
  moveCollectors.get(s)?.presence.push({source:god.id,damage:total,critical,dealt});
  record(s,'ataque',god.name+' · Presença (turno corrido'+(critical.bonus?', crítico':'')+') → '+dealt.map(d=>byId(s,d.id).name+' '+d.damage).join(', ')+' PV.',now);
 }
}
function presenceAttack(s,actor,target,now){
 const foes=living(s).filter(c=>c.team!==actor.team&&participant(s,c)).sort((a,b)=>(a.id===target.id?-1:0)-(b.id===target.id?-1:0)||a.slot-b.slot);
 const strike=new Set(),total=attackPower(s,actor),before=target.hp,dealt=[];
 for(const foe of foes){
  if(!foe.hp)continue;
  const lost=hit(s,actor,foe,total,now,{presence:true,strike});dealt.push({id:foe.id,damage:lost,defeated:!foe.hp});
  // I'm God: as habilidades que reagiriam ao golpe (ou o protegeriam) são ignoradas.
  if(PRESENCE_IGNORES.includes(foe.skill)&&(foe.skill!=='shark'||!foe.hp)&&(foe.skill!=='protect'||foe.link))
   moveCollectors.get(s)?.defenses.push({kind:'ignored',source:foe.id,target:actor.id,name:deck[foe.art].title});
 }
 // Um apoio de reforço armado no Zeneerian vale para a Presença inteira e é gasto uma vez.
 const boost=[...Object.values(s.supports).flat(),...s.supportEffects].find(slot=>slot?.status==='armed'&&slot.targetId===actor.id&&rules.supportCards.find(c=>c.id===slot.id)?.effect==='boost');
 if(boost){boost.status='spent';s.supportEffects=s.supportEffects.filter(e=>e.status==='armed');}
 finishStrike(s,strike,now);
 s.last=actor.id;s.revision++;
 record(s,'ataque',actor.name+' · Presença → '+dealt.map(d=>byId(s,d.id).name+' '+d.damage).join(', ')+' PV.',now);
 if(!settleRound(s,now))advance(s,now);
 return {actor:actor.id,target:target.id,damage:Math.max(0,before-target.hp),dodged:false,parried:false,defeated:!target.hp,presence:dealt,roundWinner:s.roundWinner,winner:s.winner};
}
function options(s,c,controller){
 if(!canAct(s,current(s),c?.id,controller))return [];
 const out=[],available=living(s).filter(t=>participant(s,t)),foes=available.filter(t=>t.team!==c.team&&t.skill!=='immune'&&visibleTo(c,t));
 const add=(action,t,label)=>out.push({action,target:t.id,label});
 for(const t of available.filter(t=>!(c.skill==='hypnosis'&&c.link)&&t.id!==c.id&&t.status.some(e=>e.type==='stone'&&(t.team===c.team||byId(s,e.source)?.team===c.team&&e.source!==c.id))))add('rescue',t,'Libertar '+t.name);
 const self=(action,label)=>add(action,c,label);
 if(c.skill==='celestial'&&!s.celestialUsed.includes(c.id))for(const t of available.filter(t=>t.team===c.team&&t!==c&&t.skill!=='immune'))add('celestial',t,'Estrela Celeste em '+t.name);
 if(c.skill==='zuri'&&!s.zuriUsed.includes(c.id)&&available.some(t=>t.team===c.team&&t.id!==c.id&&t.hp<t.maxHp))self('zuriHeal','Cura Vitalícia · restaurar aliados');
 if(c.skill==='protect'&&!c.link)for(const t of available.filter(t=>t.team===c.team&&t!==c&&t.skill!=='immune'))add('protect',t,'Proteger '+t.name);
 if(c.skill==='switch'&&!c.switchLost)self('switch',c.secondForm?'Voltar à primeira forma':'Ativar Player 2');
 if(c.link&&['hypnosis','guitar'].includes(c.skill))self('release',c.skill==='guitar'?'Recuperar guitarra':'Encerrar '+deck[c.art].title);
 // v0.91.0: Elish (“Def ou Atk?”) ataca um oponente ou cura um aliado ferido — nunca cura o oponente.
 if(c.skill==='heal')for(const t of available.filter(t=>t.team===c.team&&t.id!==c.id&&t.hp<t.maxHp))add('heal',t,'Curar '+t.name);
 const labels={sleep:'Adormecer',guitar:'Cravar guitarra em',hypnosis:'Hipnotizar',kick:'Voadora em',fish:'Cardume em'};
 if(labels[c.skill]&&!(c.link&&['book','guitar','stone'].includes(c.skill)))for(const t of foes.filter(t=>t.id!==c.link))add(c.skill,t,labels[c.skill]+' '+t.name);
 return out;
}
function unlink(s,c){
 for(const t of s.cards)t.status=t.status.filter(e=>!(e.source===c.id&&['hypnosis','guitar'].includes(e.type)));
 c.link=null;
}
function useSkill(s,id,action,targetId,now,controller='player',plannedRoll,duel=null){
 const c=current(s);
 if(c?.id!==id||!Number.isFinite(now)||!options(s,c,controller).some(o=>o.action===action&&o.target===targetId))return false;
 const t=byId(s,targetId);
 let note=null;
 switch(action){
 case 'rescue': if(roll(s,c,now,plannedRoll)<=3)t.status=t.status.filter(e=>e.type!=='stone');break;
 case 'celestial':
  s.celestialUsed.push(c.id);
  t.maxHp+=90;heal(s,t,90);
  if(t.atk!==null)t.starDamage=(t.starDamage||0)+35;
  if(t.speed!==null&&effectiveSpeed(t)<9)t.starSpeed=(t.starSpeed||0)+1;
  setStatus(t,'celestial',id,'Estrela Celeste');break;
 case 'zuriHeal':
  if(s.zuriUsed.includes(c.id))return false;
  s.zuriUsed.push(c.id);
  for(const ally of living(s).filter(ally=>ally.team===c.team&&ally.id!==c.id))heal(s,ally,ally.maxHp,c);
  break;
 case 'heal': heal(s,t,c.baseAtk,c);break;
 case 'switch': {
  const from=c.name;swapForm(c);
  note=from+' → '+c.name;
  break;
 }
 case 'release': unlink(s,c);break;
 case 'protect': c.link=t.id;break;
 case 'sleep': setStatus(t,'sleep',id,'Dormindo');break;
 case 'hypnosis': unlink(s,c);c.link=t.id;setStatus(t,'hypnosis',id,'Hipnotizado');break;
 case 'guitar': c.link=t.id;setStatus(t,'guitar',id,'Guitarra',null,40);break;
 case 'kick': case 'fish': {
  const strike=new Set();
  if(duelDraw(s,c,t,now,duel)?.drawn)break;
  if(assassinDodges(s,c,t,now)||fighterParries(s,c,t,now)){finishStrike(s,strike,now);break;}
  hit(s,c,t,c.atk+(action==='kick'?40:0),now,{basic:true,strike});
  finishStrike(s,strike,now);
  if(action==='kick'&&t.hp&&roll(s,c,now)<=2){
   setStatus(t,'stun',id,'Atordoado',2);t.status.at(-1).start=s.turnNumber;
  }
  break;
 }
 default:return false;
 }
 s.revision++;record(s,'habilidade',note?deck[c.art].title+' · '+note:c.name+' · '+(action==='rescue'?'Libertar aliado':deck[c.art].title)+' · '+t.name,now);
 if(!settleRound(s,now))advance(s,now);return true;
}
function supportTurnReason(s){
 const owner=rules.player(s),actor=current(s);
 if(!owner||!actor?.hp||actor.team!==owner.team)return 'Aguarde seu turno ou o de um aliado.';
 const remaining=SUPPORT_INTERVAL-(s.turnNumber-(s.lastSupportTurn??-Infinity));
 if(remaining>0)return 'Aguarde '+remaining+' '+(remaining===1?'turno corrido':'turnos corridos')+' para usar outro apoio.';
 return '';
}
function supportReason(s,i,id){
 if(id&&!participant(s,byId(s,id)))return 'O alvo está fora do duelo.';
 return rules.supportReason(s,i,id,supportTurnReason);
}
function activateSupport(s,i,id,now){
 if(supportReason(s,i,id))return null;
 const activationTurn=s.turnNumber;
 const result=rules.activateSupport(s,i,id,now,(target,owner,result)=>{
  if(target.skill==='immune'){result.damage=0;result.defeated=false;}
  else{result.damage=hit(s,owner,target,target.hp,now,{execution:true});result.defeated=!target.hp;}
  settleRound(s,now);result.roundWinner=s.roundWinner;result.winner=s.winner;
 },supportTurnReason);
 if(result){
  s.lastSupportTurn=activationTurn;
  const target=byId(s,id);
  recordHeal(s,target,result.healed);
  updateWear(target);if(!current(s)?.hp&&s.phase==='active')advance(s,now);
 }
 return result;
}
function continueRound(s,now){
 if(s.phase!=='round-end')return false;
 s.round++;setupRound(s,now,true);beginTurn(s,now);
 const boss=challengeBoss(s);
 record(s,'rodada','Rodada '+s.round+' iniciada. '+(boss?'Os azuis voltam restaurados; '+boss.name+' continua com '+boss.hp+'/'+boss.maxHp+' PV (não recupera vida entre as rodadas).':'Equipes restauradas.'),now);
 return true;
}
function pause(s,value,now){if(s.phase!=='active')return false;s.paused=!!value;s.revision++;record(s,'pausa',value?'Ações pausadas; cronômetro continua.':'Ações retomadas.',now);return true;}
// Ataques e habilidades contam só quando a ação vale (a vez de quem agiu).
function counted(fn,key){return function(s,...args){const actor=current(s),result=fn(s,...args);if(result&&actor)stat(s,actor)[key]++;return result;};}
const api=Object.freeze({...rules,GODS,FRAGMENTS,CHALLENGES,SERIES_WINS,winsNeeded,challengeBoss,katanaDamage,RARITIES,ROW_LIMIT,STARTING_EFFECTS,BOT_STARTING_EFFECTS,startingSupportCard,monte,monteChances,drawCard,bottomRow,activeSupports,godOptions,summonGod,seatNumber,deck,roster,speed,profile:profileOf,SUPPORT_TRIBUTE,DESTROYER_TRIBUTE,SOUL_ATTACK,effectiveSpeed,hauntTarget,prepareKatana,prepareCombo,prepareMagnum,prepareDuel,sharpenFraction,wearLevel,resolveHits,automaticTurn,airNeighbors,attackPower,activateSupport,supportReason,options,pass,SUPPORT_LIMIT,create,start,current,next,attackCandidate,attackTarget,enterHaunt,leaveHaunt,attack:counted(attack,'attacks'),useSkill:counted(useSkill,'skills'),stats:s=>s.stats||{},continueRound,pause,elapsed,opposite});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GoghosBattleLab=api;
})(globalThis);
