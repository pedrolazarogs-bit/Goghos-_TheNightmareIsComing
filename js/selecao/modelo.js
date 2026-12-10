// Seleção antes da batalha 4×4: banimentos e escolhas do jogador e dos sete bots.
// O modelo não toca no DOM. A tela fica em js/selecao/tela.js.
(function(root){
'use strict';
const placar=typeof module!=='undefined'&&module.exports?require('../ui/placar'):root.GoghosPlacar;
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
// v0.88.0: os dois deuses (Zeneerian e Zédia) não entram na seleção. Só chegam à batalha quando um jogador junta
// os 3 Fragmentos Primordiais; na grade aparecem como DEUS, sem poder ser banidos nem escolhidos.
const GODS=Object.freeze(['Zeneerian','Zédia']);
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
 return {phase:'draft',step:0,order,mode:key,desafio:key,semBanimentos:true,seats:challengeSeats(key),names:deck.map(card=>card.name),power:deck.map(power),bans:[],picks:{'red-0':boss},history:[],
  boss:{seat:'red-0',index:boss},gods:GODS.map(name=>deck.findIndex(card=>card.name===name)).filter(i=>i>=0&&i!==boss)};
}
function create(deck,options={}){
 if(!Array.isArray(deck)||deck.length<ORDER.length)throw new Error('A seleção precisa de pelo menos '+ORDER.length+' personagens.');
 if(Object.prototype.hasOwnProperty.call(CHALLENGES,options.mode))return createChallenge(deck,options.mode);
 // options.order: 'classica' (a ordem antiga, fixa) ou uma ordem pronta; sem ela, a ordem é sorteada (options.random).
 const order=options.order==='classica'?ORDER:validOrder(options.order)?Object.freeze(options.order.map(o=>Object.freeze({type:o.type,seat:o.seat}))):drawOrder(options.random||Math.random);
 const mode=MODES[options.mode]!==undefined?options.mode:'solo';
 // Modo temporário (v0.84.0): banimentos:false começa direto nas escolhas.
 const semBanimentos=options.banimentos===false;
 const seats=seatsFor(mode),botProfiles=placar.draw(seats.filter(s=>s.controller==='bot').map(s=>s.id),options.random||Math.random);
 const namedSeats=Object.freeze(seats.map(seat=>{
  const bot=placar.profile(botProfiles[seat.id]);
  return bot?Object.freeze({...seat,name:bot.name,botId:bot.id}):seat;
 }));
 const bans=semBanimentos?AUTO_BANS.map(name=>deck.findIndex(c=>c.name===name)).filter(i=>i>=0).map(index=>({seat:AUTO_SEAT.id,index})):[];
 return {phase:'draft',step:semBanimentos?order.findIndex(o=>o.type==='pick'):0,order,mode,semBanimentos,seats:namedSeats,botProfiles,names:deck.map(c=>c.name),power:deck.map(power),bans,picks:{},history:[],
  gods:GODS.map(name=>deck.findIndex(c=>c.name===name)).filter(i=>i>=0)};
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
 const ban=s.bans.find(b=>b.index===index);
 if(ban)return {type:'ban',seat:seatIn(s,ban.seat)};
 const seat=Object.keys(s.picks).find(id=>s.picks[id]===index);
 return seat?{type:'pick',seat:seatIn(s,seat)}:null;
}
function available(s){return s.names.map((_,i)=>i).filter(i=>!statusOf(s,i));}
function act(s,seatId,index,how='jogador'){
 const turn=current(s);
 if(!turn||turn.seat.id!==seatId||!Number.isInteger(index)||index<0||index>=s.names.length||statusOf(s,index))return false;
 if(turn.type==='ban')s.bans.push({seat:seatId,index});else s.picks[seatId]=index;
 s.history.push({step:s.step,type:turn.type,seat:seatId,index,name:s.names[index],how});
 s.step++;
 if(s.step>=orderOf(s).length)s.phase='done';
 return true;
}
// Os bots preferem os personagens mais fortes, com sorteio entre os primeiros colocados.
function botChoice(s,random=Math.random){
 const turn=current(s);if(!turn)return null;
 const ranked=available(s).sort((a,b)=>s.power[b]-s.power[a]||a-b).slice(0,turn.type==='ban'?5:8);
 const weights=ranked.map((_,rank)=>ranked.length-rank),total=weights.reduce((a,b)=>a+b,0);
 let roll=random()*total;
 for(let i=0;i<ranked.length;i++){roll-=weights[i];if(roll<0)return ranked[i];}
 return ranked.at(-1)??null;
}
// Tempo esgotado: o personagem é sorteado entre os disponíveis.
function autoChoice(s,random=Math.random){
 const list=available(s);
 return list.length?list[Math.min(list.length-1,Math.floor(random()*list.length))]:null;
}
function lineups(s){
 if(s.phase!=='done')return null;
 if(challengeOf(s)){
  const blue=seatsOf(s).filter(seat=>seat.team==='blue').sort((a,b)=>a.slot-b.slot).map(seat=>s.picks[seat.id]);
  return {blue,red:[s.boss.index],player:'blue-0',humans:blue.map((_,i)=>'blue-'+i),desafio:s.desafio};
 }
 const team=name=>SEATS.filter(seat=>seat.team===name).sort((a,b)=>a.slot-b.slot).map(seat=>s.picks[seat.id]);
 const second=seatsOf(s).find(seat=>seat.human===2);
 return {blue:team('blue'),red:team('red'),botProfiles:{...s.botProfiles},player:SEATS.find(seat=>seat.controller==='player').id,...(second?{player2:second.id}:{})};
}
const api=Object.freeze({TURN_MS,TEAM_SIZE,SEATS,ORDER,MODES,CHALLENGES,isMode,challengeOf,AUTO_BANS,GODS,seatsFor,seatIn,seatById,power,drawOrder,validOrder,orderOf,position,create,current,statusOf,available,act,botChoice,autoChoice,lineups,
 playerSeat:()=>SEATS.find(seat=>seat.controller==='player')});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GoghosSelecao=api;
})(globalThis);
