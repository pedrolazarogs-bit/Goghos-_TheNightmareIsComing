const assert=require('node:assert/strict');
const S=require('../js/selecao/modelo.js');
const M=require('../js/penxy/battle.js');

// Ordem: oito banimentos alternados (Líderes primeiro) e oito escolhas em serpente.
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
assert.equal(S.TURN_MS,15000);

// Validação das ações.
const s=S.create(M.deck);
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
assert.deepEqual(S.statusOf(s,strongest),{type:'ban',seat:S.seatById('red-0')});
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
