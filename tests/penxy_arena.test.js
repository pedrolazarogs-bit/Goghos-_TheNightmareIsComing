const assert=require('node:assert/strict'),model=require('../js/penxy/battle');
const M=require('./fixed-arena-matchups')(model);
// A new series draws both teams. Continuing a round must retain those exact players.
for(let choice=0;choice<model.roster.length;choice++){
 // v1.12.0: o Dabby Edy é só do Multiplayer local; numa partida de 1 Jogador ele não pode ser a escolha.
 if(model.deck[choice].multiplayerOnly){assert.equal(model.start(model.create(),0,choice),false,'Dabby Edy fora do 1 Jogador');continue;}
 const allies=new Set(),rivals=new Set();
 for(let series=0;series<10;series++){
  const match=model.create();assert(model.start(match,0,choice));
  const {blue,red}=match.lineups;
  assert.equal(blue.length,4);assert.equal(red.length,4);assert.equal(blue[0],choice);
  assert.equal(new Set([...blue,...red]).size,8);
  allies.add(blue.slice(1).sort((a,b)=>a-b).join(','));rivals.add([...red].sort((a,b)=>a-b).join(','));
  const before=match.cards.map(c=>[c.id,c.art,c.controller]);
  assert.equal(before.filter(c=>c[2]==='bot').length,7);
  assert.equal(match.cards.find(c=>c.controller==='player').art,choice);
  match.phase='round-end';assert(model.continueRound(match,1));
  assert.deepEqual(match.cards.map(c=>[c.id,c.art,c.controller]),before);
 }
 assert(allies.size>1&&rivals.size>1,'As duas equipes devem variar para '+model.roster[choice]);
}
console.log('PASS sorteio de aliados e adversários para todo o elenco, cartas únicas e equipes preservadas entre rodadas.');
const s=M.create();assert(M.start(s,0,M.roster.indexOf('Penxy')));
// v0.99.13: Draktar passou a VEL 9 e pode empatar com o Penxy; o teste começa no turno do Penxy.
s.cursor=s.order.indexOf('blue-0');
// v1.4.0: se a Penxy abriu a série, a partida fixa já deixa a escolha da Assombração aberta; aqui a entrada é direta.
s.hauntPicker=null;
const p=M.current(s),target=s.cards.find(c=>c.id==='red-2') /* v0.99.13: red-3 agora é o Oni (Daztirry), que fica com 1 de vida */,other=s.cards.find(c=>c.id==='red-1');
assert.equal(p.hp,230);assert.equal(p.atk,140);
assert(!M.enterHaunt(s,p.id,target.id,'bot',1));
assert(M.enterHaunt(s,p.id,target.id,'player',1));
// v0.99.12: a fila de velocidade continua durante a Assombração (o próximo não é mais forçado a ser o alvo).
assert.notEqual(M.next(s),p);assert.equal(target.status[0].speedDelta,-1);
s.cursor=s.order.indexOf(p.id);
assert.equal(M.attack(s,p.id,other.id,2),null);
assert(M.leaveHaunt(s,2));assert.equal(target.status.length,0);
s.cursor=s.order.indexOf(p.id);
assert(M.enterHaunt(s,p.id,target.id,'player',3));
target.hp=100;
assert(M.attack(s,p.id,target.id,4).defeated);
assert(!s.haunt);assert.equal(target.status.length,0);
assert(M.current(s).hp>0);
// Matchup with two Penxys in opposing lineups exercises a surviving duel target.
const duel=M.create(false);M.start(duel,0,{blue:[4,5,0,1],red:[5,1,3,4]});const owner=duel.cards.find(c=>c.team==='red'&&c.name==='Penxy'),rival=duel.cards.find(c=>c.team==='blue'&&c.name==='Penxy');
owner.hp=owner.maxHp=300;
duel.cursor=duel.order.indexOf(owner.id);
assert(M.enterHaunt(duel,owner.id,rival.id,'bot',1));
assert.equal(M.attack(duel,owner.id,rival.id,2,'bot').damage,140);
// v0.99.12: a fila segue normalmente; quem está fora da outra dimensão não alcança os dois duelistas.
const outsider=duel.cards.find(c=>c.team==='blue'&&c!==rival&&c.hp>0&&c.atk!==null);
duel.cursor=duel.order.indexOf(outsider.id);
assert.equal(M.attack(duel,outsider.id,owner.id,3,'bot'),null);
duel.cursor=duel.order.indexOf(rival.id);
{const random=Math.random;Math.random=()=>0.99; // o alvo assombrado fica 1 VEL mais lento: o Penxy dono esquivaria com d6=1.
try{assert.equal(M.attack(duel,rival.id,owner.id,3,'bot').damage,140);}finally{Math.random=random;}}
assert(M.leaveHaunt(duel,4));assert.equal(rival.status.length,0);
console.log('PASS Penxy: atributos, controle, alvos, duelo, saída, eliminação e retorno à fila.');

const cycle=M.create();cycle.rewardSeed=1000;
const reactive=M.create();assert(M.start(reactive,0,M.roster.indexOf('Sarck')));assert(!reactive.order.includes(reactive.playerId));
M.start(cycle,0,M.roster.indexOf('Fonior')); // v0.99.13: escalação sem Presença/Escrita Mortal, que eliminam só com passes.
// v1.5.0: o deck começa na mão (carga em deck_apoios); aqui o teste cobre a carta do monte com a mão vazia.
const semDeck=s=>{s.deckHands=[];s.supports={blue:[null,null,null],red:[null,null,null]};};semDeck(cycle);
const speeds=cycle.order.map(id=>cycle.cards.find(c=>c.id===id).speed);
assert.deepEqual(speeds,[...speeds].sort((a,b)=>b-a));
// v0.99.12: a Assombração do Penxy (e as marcas) pedem o alvo ao jogador antes de ele poder passar.
const answerPrompt=(state,now)=>{const prompt=M.targetPrompt(state);if(prompt)assert(M.chooseTarget(state,prompt.source.id,prompt.targets[0].id,now));};
const skipCycle=()=>{for(let i=0;i<8;i++){answerPrompt(cycle,cycle.turnNumber);assert(M.pass(cycle,cycle.turnNumber));}};
skipCycle();
assert.equal(cycle.completedCycles,1);
assert.equal(cycle.supports.blue.filter(Boolean).length,1);
// v0.99.13: Draktar (VEL 9) pode empatar com o Penxy; avança até a vez do jogador no novo ciclo.
while(M.current(cycle).id!==cycle.playerId){answerPrompt(cycle,cycle.turnNumber);assert(M.pass(cycle,cycle.turnNumber));}
answerPrompt(cycle,cycle.turnNumber);
const turn=cycle.turnNumber,owned=M.current(cycle);
assert.equal(owned.id,cycle.playerId);
const card=M.supportCards.find(c=>c.id===cycle.supports.blue[0].id);
const foe=cycle.cards.find(c=>c.team==='red');
if(card.effect==='heal')owned.hp-=70;
if(card.effect==='execute')foe.hp=39;
// Apoios novos da v0.99.12 que pedem um aliado ferido.
if(card.effect==='last-chance'||card.effect==='copy-life')owned.hp=90;
const recipient=M.supportTargets(cycle,0)[0];
assert(M.activateSupport(cycle,0,recipient.id,20));
assert.equal(cycle.turnNumber,turn);
assert.equal(M.current(cycle),owned);
assert(!M.activateSupport(cycle,0,recipient.id,21));
const enemy=cycle.cards.find(c=>c.team==='red'&&c.hp);
assert(M.attack(cycle,owned.id,enemy.id,22));
// Mão cheia: no 4º reset a carta sorteada não entra e continua no monte. Desde a v0.99.12 os bots
// também compram, então cada reset entrega uma carta para cada equipe (Fonior..Endrik não eliminam ninguém só passando).
const full=M.create();M.start(full,0,M.roster.indexOf('Fonior'));semDeck(full);
for(let i=0;i<32;i++){answerPrompt(full,i);assert(M.pass(full,i));}
assert.equal(full.completedCycles,4);
for(const team of ['blue','red']){
 const draws=full.draws.filter(d=>d.team===team),supportDraws=draws.filter(d=>d.type==='apoio');
 assert.equal(draws.length,4,'cada equipe compra uma carta por reset');
 // Um Fragmento Primordial raro pode sair no lugar de um apoio. v1.3.0: só saem as 3 cartas do deck e a que já está na
 // mão não entra de novo (nada entra naquele reset); a mão nunca passa de 3 nem repete carta.
 const hand=full.supports[team].filter(Boolean).map(x=>x.id);
 assert.equal(hand.length,supportDraws.filter(d=>d.placed).length);
 assert(hand.length<=3&&new Set(hand).size===hand.length,'mão sem cartas repetidas');
 assert(supportDraws.length<=3||hand.length===3||supportDraws.some(d=>!d.placed),'sobra carta só com mão cheia ou carta repetida');
}
assert.equal(M.pendingSupportReward(full),null);
// Carta sorteada que não entra: o registro diz por quê (mão cheia ou carta repetida/bloqueada no deck).
if(full.draws.some(d=>d.team==='blue'&&d.type==='apoio'&&!d.placed))assert(full.events.some(e=>/mão de apoios cheia \(3\/3\); a carta não entra e continua no monte|nenhuma carta nova neste reset/.test(e.text)));
assert(M.pass(full,33));
console.log('PASS arena: hierarquia, limite de tempo, apoio por ciclo, mão cheia e ataque após apoio.');
