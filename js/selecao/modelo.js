// Seleção antes da batalha 4×4: banimentos e escolhas do jogador e dos sete bots.
// O modelo não toca no DOM. A tela fica em js/selecao/tela.js.
(function(root){
'use strict';
const TURN_MS=15000;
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
// Todos banem um personagem, alternando as equipes e começando pelos Líderes.
// As escolhas seguem a ordem em serpente 1-2-2-2-1: a equipe que bane por último escolhe primeiro.
const ORDER=Object.freeze([
 ...['red-0','blue-0','red-1','blue-1','red-2','blue-2','red-3','blue-3'].map(seat=>Object.freeze({type:'ban',seat})),
 ...['blue-0','red-0','red-1','blue-1','blue-2','red-2','red-3','blue-3'].map(seat=>Object.freeze({type:'pick',seat}))
]);
const seatById=id=>SEATS.find(seat=>seat.id===id)||null;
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
function seatsFor(mode='solo'){
 const second=MODES[mode]??null;
 return Object.freeze(SEATS.map(seat=>seat.controller==='player'?Object.freeze({...seat,name:second?'Jogador 1':'Jogador',human:1}):
  seat.id===second?Object.freeze({...seat,name:'Jogador 2',controller:'player',human:2}):seat));
}
const seatsOf=s=>s?.seats||SEATS;
const seatIn=(s,id)=>id===AUTO_SEAT.id?AUTO_SEAT:seatsOf(s).find(seat=>seat.id===id)||null;
// Força impressa usada só para orientar os bots: vida, dano total e velocidade.
function power(c){
 const atk=c.baseAtk===null||c.baseAtk===undefined?120:c.baseAtk*(c.hits||1);
 return Math.round((c.maxHp||300)/4+atk+(c.speed??4)*20);
}
function create(deck,options={}){
 if(!Array.isArray(deck)||deck.length<ORDER.length)throw new Error('A seleção precisa de pelo menos '+ORDER.length+' personagens.');
 const mode=MODES[options.mode]!==undefined?options.mode:'solo';
 // Modo temporário (v0.84.0): banimentos:false começa direto nas escolhas.
 const semBanimentos=options.banimentos===false;
 const bans=semBanimentos?AUTO_BANS.map(name=>deck.findIndex(c=>c.name===name)).filter(i=>i>=0).map(index=>({seat:AUTO_SEAT.id,index})):[];
 return {phase:'draft',step:semBanimentos?ORDER.findIndex(o=>o.type==='pick'):0,mode,semBanimentos,seats:seatsFor(mode),names:deck.map(c=>c.name),power:deck.map(power),bans,picks:{},history:[],
  gods:GODS.map(name=>deck.findIndex(c=>c.name===name)).filter(i=>i>=0)};
}
function current(s){
 if(s.phase!=='draft')return null;
 const entry=ORDER[s.step];
 return {...entry,index:s.step,seat:seatIn(s,entry.seat),number:ORDER.slice(0,s.step+1).filter(o=>o.type===entry.type).length,total:ORDER.filter(o=>o.type===entry.type).length};
}
function statusOf(s,index){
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
 if(s.step>=ORDER.length)s.phase='done';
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
 const team=name=>SEATS.filter(seat=>seat.team===name).sort((a,b)=>a.slot-b.slot).map(seat=>s.picks[seat.id]);
 const second=seatsOf(s).find(seat=>seat.human===2);
 return {blue:team('blue'),red:team('red'),player:SEATS.find(seat=>seat.controller==='player').id,...(second?{player2:second.id}:{})};
}
const api=Object.freeze({TURN_MS,TEAM_SIZE,SEATS,ORDER,MODES,AUTO_BANS,GODS,seatsFor,seatIn,seatById,power,create,current,statusOf,available,act,botChoice,autoChoice,lineups,
 playerSeat:()=>SEATS.find(seat=>seat.controller==='player')});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GoghosSelecao=api;
})(globalThis);
