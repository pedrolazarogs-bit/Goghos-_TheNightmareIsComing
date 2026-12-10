const assert=require('node:assert/strict');
const S=require('../js/selecao/modelo.js');
const M=require('../js/penxy/battle.js');

// Ordem clássica: oito banimentos alternados (Líderes primeiro) e oito escolhas em serpente.
assert.equal(S.ORDER.length,16);
assert.deepEqual(S.ORDER.slice(0,8).map(o=>o.type),Array(8).fill('ban'));
assert.deepEqual(S.ORDER.slice(8).map(o=>o.type),Array(8).fill('pick'));
assert.deepEqual(S.ORDER.slice(0,2).map(o=>o.seat),['red-0','blue-0']);
assert.deepEqual(S.ORDER.slice(8).map(o=>S.seatById(o.seat).team),['blue','red','red','blue','blue','red','red','blue']);
for(const seat of S.SEATS){
 assert.equal(S.ORDER.filter(o=>o.seat===seat.id&&o.type==='ban').length,1,seat.name+' bane uma vez');
 assert.equal(S.ORDER.filter(o=>o.seat===seat.id&&o.type==='pick').length,1,seat.name+' escolhe uma vez');
}
assert.deepEqual(S.SEATS.filter(s=>s.leader).map(s=>s.id),['red-0','blue-0']);
assert.deepEqual(S.SEATS.filter(s=>s.controller==='player').map(s=>s.id),['blue-2']);
assert.equal(S.SEATS.filter(s=>s.controller==='bot').length,7);
assert.deepEqual(S.SEATS.filter(s=>s.controller==='bot').map(s=>s.name),['Bot1','Bot2','Bot3','Bot4','Bot5','Bot6','Bot7']);
assert.equal(S.TURN_MS,30000);

// v0.93.0: a ordem é sorteada a cada seleção. A ordem clássica (acima) só vale quando pedida.
{
 const c=S.create(M.deck,{order:'classica'});
 assert.deepEqual(c.order,S.ORDER);
 // Sorteio com semente (mulberry32), para o teste dar sempre o mesmo resultado.
 const seq=k=>{let a=k>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let x=Math.imul(a^(a>>>15),1|a);x=(x+Math.imul(x^(x>>>7),61|x))^x;return ((x^(x>>>14))>>>0)/4294967296;};};
 const first={},last={},where={};
 for(let k=1;k<=4000;k++){
  const s=S.create(M.deck,{random:seq(k)});
  assert(S.validOrder(s.order),'cada lugar bane e escolhe uma vez, banimentos antes das escolhas');
  const picks=s.order.filter(o=>o.type==='pick').map(o=>S.seatById(o.seat).team),bans=s.order.filter(o=>o.type==='ban').map(o=>S.seatById(o.seat).team);
  const F=picks[0],O=F==='blue'?'red':'blue';
  assert.deepEqual(picks,[F,O,O,F,F,O,O,F],'serpente 1-2-2-2-1');
  assert.deepEqual(bans,[O,F,O,F,O,F,O,F],'banimentos alternados: quem bane por último escolhe primeiro');
  // Dentro de cada equipe, a ordem de banir é a mesma de escolher.
  for(const team of ['blue','red'])assert.deepEqual(s.order.filter(o=>o.type==='ban'&&S.seatById(o.seat).team===team).map(o=>o.seat),s.order.filter(o=>o.type==='pick'&&S.seatById(o.seat).team===team).map(o=>o.seat));
  const p=S.position(s,'blue-2');where[p]=(where[p]||0)+1;
  first[s.order[8].seat]=(first[s.order[8].seat]||0)+1;last[s.order[15].seat]=(last[s.order[15].seat]||0)+1;
  assert.equal(S.current(s).seat.id,s.order[0].seat,'a seleção segue a ordem sorteada');
 }
 // O jogador (blue-2) escolhe em qualquer posição, inclusive primeiro e último, com chances parecidas (~1/8).
 assert.deepEqual(Object.keys(where).map(Number).sort((a,b)=>a-b),[1,2,3,4,5,6,7,8]);
 for(const n of Object.values(where))assert(Math.abs(n/4000-1/8)<0.025,'posição do jogador perto de 1/8: '+JSON.stringify(where));
 assert(first['blue-2']>300&&last['blue-2']>300,'o jogador às vezes escolhe primeiro e às vezes por último');
 assert.equal(Object.keys(first).length,8,'qualquer lugar pode escolher primeiro');
 // Ordem pronta (dos testes) é usada como veio; uma ordem inválida é trocada por um sorteio.
 const pronta=S.drawOrder(seq(7));
 assert.deepEqual(S.create(M.deck,{order:pronta}).order,pronta);
 assert(S.validOrder(S.create(M.deck,{order:[{type:'ban',seat:'blue-2'}]}).order));
 assert.equal(S.validOrder(S.ORDER.slice(1)),false);
 // A posição do jogador segue a ordem: com blue-2 por último, só escolhe na 8ª vez.
 const ultimo=S.ORDER.map(o=>o.type==='pick'&&o.seat==='blue-2'?{...o,seat:'blue-3'}:o.type==='pick'&&o.seat==='blue-3'?{...o,seat:'blue-2'}:o);
 const u=S.create(M.deck,{order:ultimo,banimentos:false});
 assert.equal(S.position(u,'blue-2'),8);
 let vez=0;while(S.current(u)&&S.current(u).seat.id!=='blue-2'){assert(S.act(u,S.current(u).seat.id,S.botChoice(u),'bot'));vez++;}
 assert.equal(vez,7,'o jogador escolhe por último');assert.equal(S.current(u).number,8);
}

// Validação das ações (na ordem clássica).
const s=S.create(M.deck,{order:'classica'});
assert.equal(S.available(s).length,M.deck.length-2,'os dois deuses ficam fora da seleção (v0.88.0)');
assert.equal(S.current(s).seat.id,'red-0');
assert.equal(S.act(s,'blue-0',0),false,'Só o lugar da vez age');
assert.equal(S.act(s,'red-0',-1),false);
assert.equal(S.act(s,'red-0',1.5),false);
assert.equal(S.act(s,'red-0',M.deck.length),false);
const strongest=S.botChoice(s,()=>0);
assert.equal(strongest,S.available(s).sort((a,b)=>s.power[b]-s.power[a]||a-b)[0],'Os bots começam pelos personagens mais fortes');
assert.notEqual(M.deck[strongest].name,'Zeneerian','deuses fora da seleção');
assert(S.act(s,'red-0',strongest,'bot'));
assert.deepEqual(S.statusOf(s,strongest),{type:'ban',seat:S.seatIn(s,'red-0')}); // v0.99.12: os bots têm apelidos sorteados (placar).
assert(!S.available(s).includes(strongest));
assert.equal(S.act(s,'blue-0',strongest),false,'Banido não volta a ficar disponível');
assert.equal(S.current(s).number,2);

// Seleção completa: sorteios de bots e de tempo esgotado só usam personagens disponíveis.
for(let run=0;run<50;run++){
 const draft=S.create(M.deck);
 while(S.current(draft)){
  const turn=S.current(draft),choice=run%2?S.botChoice(draft):S.autoChoice(draft);
  assert(S.available(draft).includes(choice));
  assert(S.act(draft,turn.seat.id,choice,run%2?'bot':'tempo'));
 }
 assert.equal(draft.phase,'done');
 assert.equal(S.current(draft),null);
 assert.equal(S.botChoice(draft),null);
 const result=S.lineups(draft);
 assert.equal(result.player,'blue-2');
 const all=[...result.blue,...result.red];
 assert.equal(new Set(all).size,8);
 for(const ban of draft.bans)assert(!all.includes(ban.index),'Banido não entra em campo');
 assert.equal(new Set([...all,...draft.bans.map(b=>b.index)]).size,16);
 assert.equal(JSON.stringify(JSON.parse(JSON.stringify(draft))),JSON.stringify(draft));

 // A arena recebe exatamente as equipes escolhidas e o lugar do jogador.
 const battle=M.create();
 assert(M.start(battle,0,{...result,draft:{bans:draft.bans.map(b=>({seat:b.seat,name:draft.names[b.index],index:b.index}))}}));
 assert.equal(battle.playerId,'blue-2');
 assert.deepEqual(battle.lineups,{blue:result.blue,red:result.red});
 assert.equal(battle.cards.find(c=>c.id==='blue-2').controller,'player');
 assert.equal(battle.cards.filter(c=>c.controller==='bot').length,7);
 for(const seat of S.SEATS)assert.equal(battle.cards.find(c=>c.id===seat.id).art,draft.picks[seat.id]);
 assert(battle.events.some(e=>e.type==='seleção'&&e.text.startsWith('Banidos: ')));
}

// Equipes inválidas são recusadas sem alterar a arena.
const base={blue:[0,1,3,4],red:[5,9,11,12],player:'blue-2'};
for(const invalid of [{...base,player:'red-1'},{...base,player:'blue-4'},{...base,red:[0,9,11,12]},{...base,blue:[0,1,3]}]){
 const battle=M.create(),before=JSON.stringify(battle);
 assert.equal(M.start(battle,0,invalid),false);
 assert.equal(JSON.stringify(battle),before);
}
// A lista antiga continua aceitando o índice do personagem.
const legacy=M.create();assert(M.start(legacy,0,M.roster.indexOf('Sam')));assert.equal(legacy.playerId,'blue-0');assert.equal(legacy.draft,undefined);
console.log('PASS seleção: banimentos, escolhas, bots, tempo esgotado e equipes entregues à arena.');
