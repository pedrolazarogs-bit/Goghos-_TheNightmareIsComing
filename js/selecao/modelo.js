// Seleção antes da batalha 4×4: banimentos e escolhas do jogador e dos sete bots.
// O modelo não toca no DOM. A tela fica em js/selecao/tela.js.
// v1.0.0 · Casual e Ranked, coleções e banimentos dos Líderes:
//  - Casual (padrão): sem banimentos. Ranked: só os dois Líderes banem, 2 cada (4 por partida), alternando as equipes;
//    a equipe que bane por último escolhe primeiro (a mesma ideia da ordem anterior).
//  - Cada lugar escolhe só entre os personagens da própria coleção (options.colecao: lugar → nomes; sem ela, todos).
//  - Repetições (v1.0.1): no Casual, quem joga pode escolher um personagem que outro lugar já escolheu; os bots
//    continuam preferindo personagens diferentes. No Ranked ninguém repete: o bot sem opção livre na coleção joga com
//    um personagem livre de fora dela; só quem joga, se a coleção inteira já tiver sido escolhida, repete (da equipe
//    adversária e, em último caso, da própria), para a seleção não travar. No Desafio, as 5 escolhas também não se repetem. Penxy nunca se repete (a Assombração é única).
//  - Um banimento só vale se todos os lugares continuarem com pelo menos um personagem para escolher.
//  - Bots: a experiência (options.experiencia: lugar → 0,2 a 1) define a qualidade da escolha e do banimento.
(function(root){
'use strict';
const placar=typeof module!=='undefined'&&module.exports?require('../ui/placar'):root.GoghosPlacar;
const conta=()=>typeof module!=='undefined'&&module.exports?require('../ui/conta'):root.GoghosConta;
// v0.95.0: 30 s por vez, como o relógio da referência nova (antes 15 s).
const TURN_MS=30000;
const TEAM_SIZE=4;
// Cada lugar corresponde ao id da carta na arena (equipe-posição). A posição 0 é o Líder.
const SEATS=Object.freeze([
 {id:'red-0',team:'red',slot:0,name:'Bot1',leader:true,controller:'bot'},
 {id:'red-1',team:'red',slot:1,name:'Bot2',leader:false,controller:'bot'},
 {id:'red-2',team:'red',slot:2,name:'Bot3',leader:false,controller:'bot'},
 {id:'red-3',team:'red',slot:3,name:'Bot4',leader:false,controller:'bot'},
 {id:'blue-0',team:'blue',slot:0,name:'Bot5',leader:true,controller:'bot'},
 {id:'blue-1',team:'blue',slot:1,name:'Bot6',leader:false,controller:'bot'},
 {id:'blue-2',team:'blue',slot:2,name:'Jogador',leader:false,controller:'player'},
 {id:'blue-3',team:'blue',slot:3,name:'Bot7',leader:false,controller:'bot'}
].map(Object.freeze));
// Todos banem um personagem, alternando as equipes. As escolhas seguem a ordem em serpente 1-2-2-2-1:
// a equipe que bane por último escolhe primeiro. ORDER é a ordem clássica (Líderes primeiro), usada só quando pedida.
const ORDER=Object.freeze([
 ...['red-0','blue-0','red-1','blue-1','red-2','blue-2','red-3','blue-3'].map(seat=>Object.freeze({type:'ban',seat})),
 ...['blue-0','red-0','red-1','blue-1','blue-2','red-2','red-3','blue-3'].map(seat=>Object.freeze({type:'pick',seat}))
]);
const seatById=id=>SEATS.find(seat=>seat.id===id)||null;
const FILAS=Object.freeze(['casual','ranked']);
const BANS_PER_LEADER=2;
// Personagens que nunca se repetem na mesma partida (estado único no motor da batalha).
const UNIQUE=Object.freeze(['Penxy']);
// v0.93.0: a ordem é sorteada a cada seleção. Antes o jogador (blue-2) era sempre o 5º a escolher, nunca o primeiro nem o
// último. Agora sorteia qual equipe escolhe primeiro e a ordem dos quatro lugares dentro de cada equipe; o padrão em
// serpente continua (1-2-2-2-1) e a equipe que bane por último escolhe primeiro. Cada lugar (o jogador também) tem a
// mesma chance de escolher em qualquer posição, do 1º ao 8º.
const PICK_TEAMS=Object.freeze(['F','O','O','F','F','O','O','F']),BAN_TEAMS=Object.freeze(['O','F','O','F','O','F','O','F']);
function shuffled(list,random){
 const out=[...list];
 for(let i=out.length-1;i>0;i--){const j=Math.min(i,Math.floor(random()*(i+1)));[out[i],out[j]]=[out[j],out[i]];}
 return out;
}
function drawOrder(random=Math.random){
 const first=random()<0.5?'blue':'red',other=first==='blue'?'red':'blue';
 const queue={F:shuffled(SEATS.filter(seat=>seat.team===first).map(seat=>seat.id),random),O:shuffled(SEATS.filter(seat=>seat.team===other).map(seat=>seat.id),random)};
 const build=(teams,type)=>{const k={F:0,O:0};return teams.map(team=>Object.freeze({type,seat:queue[team][k[team]++]}));};
 return Object.freeze([...build(BAN_TEAMS,'ban'),...build(PICK_TEAMS,'pick')]);
}
// Uma ordem pedida (testes ou a ordem clássica) precisa ter cada lugar banindo e escolhendo uma vez, bans antes das escolhas.
function validOrder(order){
 if(!Array.isArray(order)||order.length!==ORDER.length)return false;
 const bans=order.slice(0,SEATS.length),picks=order.slice(SEATS.length);
 const once=(list,type)=>list.every(o=>o?.type===type)&&new Set(list.map(o=>o.seat)).size===SEATS.length&&list.every(o=>seatById(o.seat));
 return once(bans,'ban')&&once(picks,'pick');
}
const orderOf=s=>s?.order||ORDER;
// Ordem da fila: as escolhas da ordem sorteada (ou pedida) e, no Ranked, os 4 banimentos dos Líderes antes delas.
function queueOrder(base,fila){
 const picks=base.filter(o=>o.type==='pick');
 if(fila!=='ranked')return Object.freeze(picks);
 const first=seatById(picks[0].seat).team,other=first==='blue'?'red':'blue';
 const leader=team=>SEATS.find(seat=>seat.team===team&&seat.leader).id;
 const bans=[];
 for(let i=0;i<BANS_PER_LEADER;i++)bans.push(Object.freeze({type:'ban',seat:leader(other)}),Object.freeze({type:'ban',seat:leader(first)}));
 return Object.freeze([...bans,...picks]);
}
// v0.88.0: os dois deuses (Zeneerian e Zédia) não entram na seleção. Só chegam à batalha quando um jogador junta
// os 3 Fragmentos Primordiais; na grade aparecem como DEUS, sem poder ser banidos nem escolhidos.
const GODS=Object.freeze(['Zeneerian','Zédia']);
// v1.12.0: personagens só do Multiplayer local (Dabby Edy, multiplayerOnly no baralho da arena). Nos modos 2 Jogadores Coop e
// VS entram como os outros; no 1 Jogador e no desafio ficam na grade com o selo EM BREVE e ninguém escolhe.
const LOCAL_MODES=Object.freeze(['mesmo','separados']);
const soonOf=(deck,mode)=>LOCAL_MODES.includes(mode)?[]:deck.map((c,i)=>c.multiplayerOnly?i:-1).filter(i=>i>=0);
// Sem banimentos (temporário): com os deuses fora da seleção, nada mais fica banido automaticamente.
const AUTO_BANS=Object.freeze([]);
const AUTO_SEAT=Object.freeze({id:'auto',team:'',slot:-1,name:'Automático',leader:false,controller:'regra'});
const GOD_SEAT=Object.freeze({id:'deus',team:'',slot:-1,name:'Fragmentos Primordiais',leader:false,controller:'regra'});
// Modo de 2 jogadores (v0.81.0): o Jogador 1 fica no lugar de sempre (blue-2); o Jogador 2 entra na mesma equipe
// (blue-1) ou na adversária (red-2). Os outros lugares continuam com bots.
const MODES=Object.freeze({solo:null,mesmo:'blue-1',separados:'red-2'});
// v0.99.13: o nome de quem joga vem do apelido salvo no Ranking na hora de montar os lugares (sem apelido, "Jogador",
// ou "Jogador 1" e "Jogador 2" com duas pessoas).
function seatsFor(mode='solo'){
 const second=MODES[mode]??null;
 return Object.freeze(SEATS.map(seat=>seat.controller==='player'?Object.freeze({...seat,name:placar.playerName(1,!!second),human:1}):
  seat.id===second?Object.freeze({...seat,name:placar.playerName(2,true),controller:'player',human:2}):seat));
}
// v0.99.2 · Desafio Zeneerian (modo temporário): sem banimentos e sem bots. Quem joga escolhe os 5 personagens da equipe
// azul (blue-0 a blue-4, nessa ordem) e enfrenta Zeneerian sozinho (red-0). Zédia continua fora da seleção.
// v0.99.4: no desafio, quem joga vence a série com 1 vitória e Zeneerian precisa de 3 (as mesmas regras de battle.js).
const CHALLENGES=Object.freeze({zeneerian:Object.freeze({boss:'Zeneerian',size:5,title:'Desafio: Zeneerian',wins:Object.freeze({blue:1,red:3})})});
// v1.0.0: o Ranked vale nos modos contra bots; o VS local e o desafio são sempre Casual.
// v1.11.0: o Multiplayer local (2 Jogadores Coop e VS) é amistoso (todos livres, sem pontos): Ranked só no 1 Jogador.
const RANKED_MODES=Object.freeze(['solo']);
const isMode=mode=>Object.prototype.hasOwnProperty.call(MODES,mode)||Object.prototype.hasOwnProperty.call(CHALLENGES,mode);
const challengeOf=s=>CHALLENGES[s?.desafio]||null;
function challengeSeats(key){
 const c=CHALLENGES[key];
 return Object.freeze([
  Object.freeze({id:'red-0',team:'red',slot:0,name:c.boss,leader:true,controller:'chefe',boss:true}),
  ...Array.from({length:c.size},(_,i)=>Object.freeze({id:'blue-'+i,team:'blue',slot:i,name:placar.playerName(),leader:i===0,controller:'player',human:1}))
 ]);
}
const challengeOrder=key=>Object.freeze(Array.from({length:CHALLENGES[key].size},(_,i)=>Object.freeze({type:'pick',seat:'blue-'+i})));
const seatsOf=s=>s?.seats||SEATS;
const seatIn=(s,id)=>id===AUTO_SEAT.id?AUTO_SEAT:seatsOf(s).find(seat=>seat.id===id)||null;
// Força impressa usada só para orientar os bots: vida, dano total e velocidade.
function power(c){
 const atk=c.baseAtk===null||c.baseAtk===undefined?120:c.baseAtk*(c.hits||1);
 return Math.round((c.maxHp||300)/4+atk+(c.speed??4)*20);
}
function createChallenge(deck,key){
 const c=CHALLENGES[key],boss=deck.findIndex(card=>card.name===c.boss);
 if(boss<0)throw new Error('O desafio precisa de '+c.boss+' no baralho.');
 const order=challengeOrder(key);
 return {phase:'draft',step:0,order,mode:key,desafio:key,fila:'casual',semBanimentos:true,seats:challengeSeats(key),names:deck.map(card=>card.name),power:deck.map(power),bans:[],picks:{'red-0':boss},history:[],
  boss:{seat:'red-0',index:boss},gods:GODS.map(name=>deck.findIndex(card=>card.name===name)).filter(i=>i>=0&&i!==boss),soon:soonOf(deck,key)};
}
function create(deck,options={}){
 if(!Array.isArray(deck)||deck.length<ORDER.length)throw new Error('A seleção precisa de pelo menos '+ORDER.length+' personagens.');
 if(Object.prototype.hasOwnProperty.call(CHALLENGES,options.mode))return withCollections(createChallenge(deck,options.mode),deck,options);
 // options.order: 'classica' (a ordem antiga, fixa) ou uma ordem pronta; sem ela, a ordem é sorteada (options.random).
 const base=options.order==='classica'?ORDER:validOrder(options.order)?options.order.map(o=>Object.freeze({type:o.type,seat:o.seat})):drawOrder(options.random||Math.random);
 const mode=MODES[options.mode]!==undefined?options.mode:'solo';
 // v1.0.0: banimentos só no Ranked. options.banimentos (antigo) continua aceito: false é Casual.
 // O Ranked também é conferido aqui (lógica do jogo, além da tela): sem os requisitos da conta, a seleção é Casual.
 const fila=options.fila==='ranked'&&options.banimentos!==false&&RANKED_MODES.includes(mode)&&(conta()?.ranked?.().ok??true)?'ranked':'casual';
 const order=queueOrder(base,fila);
 const semBanimentos=fila!=='ranked';
 const seats=seatsFor(mode),trophies=Number.isFinite(options.trofeus)?options.trofeus:undefined;
 const botProfiles=placar.draw(seats.filter(s=>s.controller==='bot').map(s=>s.id),options.random||Math.random,{},{fila,trofeus:trophies});
 const namedSeats=Object.freeze(seats.map(seat=>{
  const bot=placar.profile(botProfiles[seat.id]);
  return bot?Object.freeze({...seat,name:bot.name,botId:bot.id}):seat;
 }));
 const bans=semBanimentos?AUTO_BANS.map(name=>deck.findIndex(c=>c.name===name)).filter(i=>i>=0).map(index=>({seat:AUTO_SEAT.id,index})):[];
 return withCollections({phase:'draft',step:0,order,mode,fila,semBanimentos,seats:namedSeats,botProfiles,names:deck.map(c=>c.name),power:deck.map(power),roles:deck.map(c=>c.role||''),bans,picks:{},history:[],
  gods:GODS.map(name=>deck.findIndex(c=>c.name===name)).filter(i=>i>=0),soon:soonOf(deck,mode)},deck,options);
}
// Coleção (índices do baralho) e experiência de cada lugar. Sem coleção informada, o lugar pode usar todos.
function withCollections(s,deck,options){
 s.colecoes={};s.experiencia={};
 for(const seat of s.seats){
  if(seat.boss)continue;
  const names=typeof options.colecao==='function'?options.colecao(seat):null;
  if(Array.isArray(names))s.colecoes[seat.id]=deck.map((c,i)=>names.includes(c.name)?i:-1).filter(i=>i>=0);
  const xp=typeof options.experiencia==='function'?options.experiencia(seat):null;
  s.experiencia[seat.id]=Number.isFinite(xp)?Math.min(1,Math.max(0,xp)):1;
 }
 s.roles=s.roles||deck.map(c=>c.role||'');
 return s;
}
function current(s){
 if(s.phase!=='draft')return null;
 const order=orderOf(s),entry=order[s.step];
 return {...entry,index:s.step,seat:seatIn(s,entry.seat),number:order.slice(0,s.step+1).filter(o=>o.type===entry.type).length,total:order.filter(o=>o.type===entry.type).length};
}
// Posição (1 a 8) do lugar na ordem de banimento ou de escolha desta seleção.
function position(s,seatId,type='pick'){
 const list=orderOf(s).filter(o=>o.type===type);
 const i=list.findIndex(o=>o.seat===seatId);
 return i<0?null:i+1;
}
function statusOf(s,index){
 if(s.boss?.index===index)return {type:'boss',seat:seatIn(s,s.boss.seat)};
 if(s.gods?.includes(index))return {type:'god',seat:GOD_SEAT};
 if(s.soon?.includes(index))return {type:'soon',seat:GOD_SEAT};
 const ban=s.bans.find(b=>b.index===index);
 if(ban)return {type:'ban',seat:seatIn(s,ban.seat)};
 const seat=Object.keys(s.picks).find(id=>s.picks[id]===index);
 return seat?{type:'pick',seat:seatIn(s,seat)}:null;
}
function available(s){return s.names.map((_,i)=>i).filter(i=>!statusOf(s,i));}
const blocked=(s,index)=>s.boss?.index===index||s.gods?.includes(index)||s.soon?.includes(index)||s.bans.some(b=>b.index===index);
const isUnique=(s,index)=>UNIQUE.includes(s.names[index]);
// Personagens da coleção do lugar ainda livres de banimento (e que não são deus nem chefe).
function ownedFree(s,seatId){
 const own=s.colecoes?.[seatId];
 return (own||s.names.map((_,i)=>i)).filter(i=>!blocked(s,i));
}
// O que o lugar pode escolher agora. Casual (v1.0.1): qualquer personagem da coleção, mesmo já escolhido por outro
// lugar. Ranked, Desafio e os bots (strict): sem repetir ninguém; senão, repetindo só da equipe adversária; senão, da
// própria equipe. Penxy nunca se repete.
const allowsRepeats=s=>s.fila!=='ranked'&&!s.desafio;
function availableFor(s,seatId,strict=false){
 const seat=seatIn(s,seatId);if(!seat)return [];
 const free=ownedFree(s,seatId),picked=Object.entries(s.picks);
 const takenBy=(i,filter)=>picked.some(([id,index])=>index===i&&filter(id));
 if(!strict&&allowsRepeats(s))return free.filter(i=>!(isUnique(s,i)&&takenBy(i,()=>true)));
 const team=id=>seatIn(s,id)?.team;
 // Ranked (v1.0.1): ninguém repete. Um bot cuja coleção já não tem personagem livre joga, só nesta partida, com um
 // personagem livre de fora da coleção (as contas novas dos bots têm só 3 personagens).
 const roster=s.fila==='ranked'&&seat.controller==='bot'&&!s.desafio?s.names.map((_,i)=>i).filter(i=>!blocked(s,i)&&!takenBy(i,()=>true)&&!GODS.includes(s.names[i])):[];
 const tiers=[
  free.filter(i=>!takenBy(i,()=>true)),
  roster,
  free.filter(i=>!takenBy(i,id=>team(id)===seat.team)&&!(isUnique(s,i)&&takenBy(i,()=>true))),
  free.filter(i=>!(isUnique(s,i)&&takenBy(i,()=>true)))
 ];
 return tiers.find(list=>list.length)||[];
}
// Banimentos válidos para o Líder: todos os lugares continuam com pelo menos MIN_LEFT personagens para escolher (ou com a
// coleção inteira, se ela já for menor), contando só os que podem se repetir.
const MIN_LEFT=2;
function banOptionsFor(s){
 const seats=s.seats.filter(seat=>!seat.boss);
 const left=seat=>ownedFree(s,seat.id).filter(j=>!isUnique(s,j)).length;
 const need=new Map(seats.map(seat=>[seat.id,Math.min(MIN_LEFT,left(seat))]));
 return s.names.map((_,i)=>i).filter(i=>{
  if(blocked(s,i)||statusOf(s,i))return false;
  s.bans.push({seat:'teste',index:i});
  const ok=seats.every(seat=>left(seat)>=Math.max(1,need.get(seat.id)));
  s.bans.pop();
  return ok;
 });
}
function optionsFor(s,turn=current(s)){
 if(!turn)return [];
 return turn.type==='ban'?banOptionsFor(s):availableFor(s,turn.seat.id);
}
function act(s,seatId,index,how='jogador'){
 const turn=current(s);
 if(!turn||turn.seat.id!==seatId||!Number.isInteger(index)||index<0||index>=s.names.length||!optionsFor(s,turn).includes(index))return false;
 if(turn.type==='ban')s.bans.push({seat:seatId,index});else s.picks[seatId]=index;
 s.history.push({step:s.step,type:turn.type,seat:seatId,index,name:s.names[index],how});
 s.step++;
 if(s.step>=orderOf(s).length)s.phase='done';
 return true;
}
// Pontuação de um personagem para a equipe: força impressa, classes variadas e respostas aos rivais já escolhidos.
const COUNTERS=Object.freeze({Destroyer:['Assassin'],Assassin:['Mago','Suporte'],Fighter:['Destroyer'],Tank:['Fighter'],Mago:['Tank'],Suporte:[]});
function teamPicks(s,team){return Object.entries(s.picks).filter(([id])=>seatIn(s,id)?.team===team).map(([,i])=>i);}
function pickScore(s,seat,index){
 const role=s.roles?.[index]||'',mine=teamPicks(s,seat.team).map(i=>s.roles?.[i]),rival=teamPicks(s,seat.team==='blue'?'red':'blue').map(i=>s.roles?.[i]);
 const same=mine.filter(r=>r===role).length;
 return s.power[index]+(same?-35*same:40)+25*rival.filter(r=>(COUNTERS[role]||[]).includes(r)).length-30*rival.filter(r=>(COUNTERS[r]||[]).includes(role)).length;
}
// Ameaça de um personagem para a equipe do Líder: força, quantos rivais o têm na coleção, se responde às classes que a
// equipe do Líder tem e quanto a própria equipe perderia (se só os aliados o têm, o banimento é desperdício).
function banScore(s,seat,index){
 const rivals=s.seats.filter(x=>x.team&&x.team!==seat.team&&!x.boss),allies=s.seats.filter(x=>x.team===seat.team);
 const owns=x=>!s.colecoes?.[x.id]||s.colecoes[x.id].includes(index);
 const rivalShare=rivals.filter(owns).length/Math.max(1,rivals.length),allyShare=allies.filter(owns).length/Math.max(1,allies.length);
 const role=s.roles?.[index]||'',allyRoles=allies.flatMap(x=>(s.colecoes?.[x.id]||[]).map(i=>s.roles?.[i]));
 const counter=allyRoles.filter(r=>(COUNTERS[role]||[]).includes(r)).length/Math.max(1,allyRoles.length);
 return s.power[index]*(.25+.75*rivalShare)+120*counter-.35*s.power[index]*allyShare*(1-rivalShare);
}
// Bot: com pouca experiência, escolhe entre os mais fortes no sorteio (a regra antiga); com mais experiência, pesa
// classes, respostas aos rivais e as coleções, e erra menos.
function botChoice(s,random=Math.random){
 const turn=current(s);if(!turn)return null;
 // Os bots (e a escolha automática do tempo esgotado) preferem personagens ainda livres, mesmo no Casual.
 const list=turn.type==='ban'?banOptionsFor(s):availableFor(s,turn.seat.id,true);if(!list.length)return null;
 const skill=s.experiencia?.[turn.seat.id]??1;
 const raw=[...list].sort((a,b)=>s.power[b]-s.power[a]||a-b);
 let ranked;
 if(skill<.45)ranked=raw.slice(0,turn.type==='ban'?5:8);
 else{
  const score=i=>turn.type==='ban'?banScore(s,turn.seat,i):pickScore(s,turn.seat,i);
  ranked=[...list].sort((a,b)=>score(b)-score(a)||a-b).slice(0,Math.max(1,Math.round(6-5*skill)));
 }
 const weights=ranked.map((_,rank)=>Math.pow(ranked.length-rank,1+2*skill)),total=weights.reduce((a,b)=>a+b,0);
 let roll=random()*total;
 for(let i=0;i<ranked.length;i++){roll-=weights[i];if(roll<0)return ranked[i];}
 return ranked.at(-1)??null;
}
// Tempo esgotado: o personagem é sorteado entre os que o lugar pode escolher (ou banir).
function autoChoice(s,random=Math.random){
 const turn=current(s);if(!turn)return null;
 const list=turn.type==='ban'?banOptionsFor(s):availableFor(s,turn.seat.id,true);
 return list.length?list[Math.min(list.length-1,Math.floor(random()*list.length))]:null;
}
function lineups(s){
 if(s.phase!=='done')return null;
 const skill=Object.fromEntries(Object.entries(s.experiencia||{}).filter(([id])=>seatIn(s,id)?.controller==='bot'));
 if(challengeOf(s)){
  const blue=seatsOf(s).filter(seat=>seat.team==='blue').sort((a,b)=>a.slot-b.slot).map(seat=>s.picks[seat.id]);
  return {blue,red:[s.boss.index],player:'blue-0',humans:blue.map((_,i)=>'blue-'+i),desafio:s.desafio,fila:'casual'};
 }
 const team=name=>SEATS.filter(seat=>seat.team===name).sort((a,b)=>a.slot-b.slot).map(seat=>s.picks[seat.id]);
 const second=seatsOf(s).find(seat=>seat.human===2);
 return {blue:team('blue'),red:team('red'),botProfiles:{...s.botProfiles},botSkill:skill,fila:s.fila||'casual',player:SEATS.find(seat=>seat.controller==='player').id,...(second?{player2:second.id}:{})};
}
const api=Object.freeze({TURN_MS,TEAM_SIZE,SEATS,ORDER,MODES,CHALLENGES,FILAS,UNIQUE,BANS_PER_LEADER,rankedModes:RANKED_MODES,isMode,challengeOf,AUTO_BANS,GODS,seatsFor,seatIn,seatById,power,drawOrder,validOrder,orderOf,queueOrder,position,create,current,statusOf,available,availableFor,allowsRepeats,banOptionsFor,optionsFor,act,botChoice,autoChoice,lineups,pickScore,banScore,
 playerSeat:()=>SEATS.find(seat=>seat.controller==='player')});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GoghosSelecao=api;
})(globalThis);
