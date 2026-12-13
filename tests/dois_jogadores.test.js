// v0.81.0: modo de 2 jogadores locais na mesma tela — mesmo time ou times separados, com bots nos outros lugares.
const assert=require('node:assert/strict');
const S=require('../js/selecao/modelo.js'),M=require('../js/penxy/battle.js'),IA=require('../js/penxy/ia.js');
const idx=n=>M.roster.indexOf(n);
// Seleção: o Jogador 2 entra em blue-1 (mesmo time) ou red-2 (times separados); os outros seis lugares são bots.
{const deck=M.deck;
 for(const [mode,second] of [['solo',null],['mesmo','blue-1'],['separados','red-2']]){
  const s=S.create(deck,{mode});
  const people=s.seats.filter(x=>x.controller==='player');
  assert.equal(people.length,second?2:1,mode+': pessoas');assert.equal(s.seats.filter(x=>x.controller==='bot').length,second?6:7);
  let guard=0;while(S.current(s)&&guard++<40)assert(S.act(s,S.current(s).seat.id,S.botChoice(s)));
  const r=S.lineups(s);assert.equal(r.player,'blue-2');assert.equal(r.player2,second||undefined);
  if(second)assert.deepEqual(people.map(x=>[x.id,x.name]).sort(),[['blue-2','Jogador 1'],[second,'Jogador 2']].sort());
  else assert.equal(people[0].name,'Jogador');
 }
 // Pela ordem da seleção, o Jogador 2 também bane e escolhe na própria vez.
 assert(S.ORDER.some(o=>o.seat==='red-2'&&o.type==='pick')&&S.ORDER.some(o=>o.seat==='blue-1'&&o.type==='ban'));}
function battle(blue,red,player2){
 const s=M.create();assert(M.start(s,0,{blue:blue.map(idx),red:red.map(idx),player:'blue-0',player2}));for(const c of s.cards)c.status=[];return s;
}
// Validação: o Jogador 2 precisa de um lugar diferente do Jogador 1.
{const s=M.create();assert.equal(M.start(s,0,{blue:[0,1,2,3],red:[4,5,6,7],player:'blue-0',player2:'blue-0'}),false);
 const t=M.create();assert.equal(M.start(t,0,{blue:[0,1,2,3],red:[4,5,6,7],player:'blue-0',player2:'green-1'}),false);}
// Mesmo time: as duas cartas são de pessoas; na vez de cada uma, ela é o personagem ativo; os bots seguem bots.
{const s=battle(['Endrik','Sam','Elish','Zuri'],['Petra','Cavaleiro','DD-X','Unicorn'],'blue-1');
 assert.deepEqual(s.humans,['blue-0','blue-1']);
 assert.deepEqual(s.cards.filter(c=>c.controller==='player').map(c=>c.id),['blue-0','blue-1']);
 assert.equal(s.cards.filter(c=>c.controller==='bot').length,6);
 let seen=new Set(),guard=0;
 while(seen.size<2&&guard++<20){const c=M.current(s);if(c.controller==='player'){assert.equal(s.playerId,c.id,'Assento ativo = pessoa da vez');seen.add(c.id);}M.pass(s,10+guard);}
 assert.equal(seen.size,2,'As duas pessoas jogam');assert.equal(M.seatNumber(s,'blue-1'),2);assert.equal(M.handTeam(s),'blue');
 assert(s.events.some(e=>/Dois jogadores: Jogador 1 com Endrik e Jogador 2 com Sam/.test(e.text)));}
// Times separados: na vez de um bot vermelho, o assento ativo é o Jogador 2 (mão vermelha); na de um azul, o Jogador 1.
{const s=battle(['Endrik','Sam','Elish','Zuri'],['Petra','Cavaleiro','DD-X','Unicorn'],'red-2');
 for(let i=0;i<10;i++){const c=M.current(s);assert.equal(s.playerId,c.team==='red'?'red-2':'blue-0');assert.equal(M.handTeam(s),c.team);M.pass(s,10+i);}
 // Cada equipe com uma pessoa ganha a própria carta do monte no reset de velocidade (v0.91.0: só apoios no sorteio, para o teste).
 // v1.3.0: a carta que já está na mão não sai de novo; as mãos começam vazias para o sorteio ter sempre o que entregar.
 s.montePesos={primordial:0};s.supports.blue=[null,null,null];s.supports.red=[null,null,null];s.deckHands=[];   // v1.5.0: sem o deck na mão, para testar o monte
 const before=s.supportRewards.length,hands=['blue','red'].map(t=>s.supports[t].filter(Boolean).length);let guard=0;const cycles=s.completedCycles,drawn=s.draws.length;
 while(s.completedCycles===cycles&&guard++<20)M.pass(s,100+guard);
 assert.deepEqual(s.draws.slice(drawn).map(d=>d.team).sort(),['blue','red'],'Uma carta do monte para cada equipe');
 const got=s.supportRewards.slice(before);assert.deepEqual(got.map(r=>r.team).sort(),['blue','red'],'Uma carta para cada equipe');
 assert.deepEqual(['blue','red'].map((t,i)=>s.supports[t].filter(Boolean).length-hands[i]),[1,1],'Cada carta vai para a mão da própria equipe');}
// 1 jogador: v0.99.12, os bots também compram do monte, então cada equipe recebe a sua carta.
// v1.0.0: a conta nova só tem Bandeide e Na Moleira no monte; sem fragmentos no sorteio, para o teste não depender da sorte.
{const s=battle(['Endrik','Sam','Elish','Zuri'],['Petra','Cavaleiro','DD-X','Unicorn']);s.montePesos={primordial:0};
 s.deckHands=[];s.supports={blue:[null,null,null],red:[null,null,null]};   // v1.5.0: sem o deck na mão, para testar o monte
 assert.deepEqual(s.humans,['blue-0']);let guard=0;const cycles=s.completedCycles;while(s.completedCycles===cycles&&guard++<20)M.pass(s,100+guard);
 assert.equal(s.supports.blue.filter(Boolean).length,1);assert(s.supports.red.filter(Boolean).length<=1);
 assert.deepEqual(s.draws.map(d=>d.team).sort(),['blue','red'],'uma carta do monte para cada equipe');}
// Série inteira nos times separados (pessoas jogando com a IA no lugar delas): termina sem erro.
{const s=battle(['Rayvilin','Dashow Only','Sheriff','Zuri'],['Chama','Endrik','Cavaleiro','Penxy'],'red-1');let now=1,guard=0;
 while(s.phase!=='finished'&&guard++<3000){now+=1000;
  if(s.phase==='round-end'){M.continueRound(s,now);continue;}
  // v0.99.12: quem joga escolhe o alvo da marca e da Assombração, e o deus quando junta os 3 fragmentos.
  const prompt=M.targetPrompt(s);if(prompt){assert(M.chooseTarget(s,prompt.source.id,prompt.targets[0].id,now));continue;}
  if(s.godChoice){const god=M.godOptions(s)[0];assert(god&&M.summonGod(s,god.key,now));continue;}
  const a=M.current(s);if(!a||M.automaticTurn(s)||s.blockedTurn){M.pass(s,now);continue;}
  const d=IA.decide(M,s,{now,samples:4,depth:4,controller:a.controller});if(!IA.apply(M,s,a.id,d,now,a.controller).result)M.pass(s,now);}
 assert.equal(s.phase,'finished');assert.deepEqual(s.humans,['blue-0','red-1']);}
console.log('PASS 2 jogadores: seleção com Jogador 1 e Jogador 2 (mesmo time ou separados), vez de cada pessoa, mão de apoios por equipe e série completa.');
