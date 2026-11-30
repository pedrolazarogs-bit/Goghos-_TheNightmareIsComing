const assert=require('node:assert/strict'),model=require('../js/penxy/battle');
const M=require('./fixed-arena-matchups')(model);
// A new series draws both teams. Continuing a round must retain those exact players.
for(let choice=0;choice<model.roster.length;choice++){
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
const p=M.current(s),target=s.cards.find(c=>c.id==='red-3'),other=s.cards.find(c=>c.id==='red-1');
assert.equal(p.hp,230);assert.equal(p.atk,140);
assert(!M.enterHaunt(s,p.id,target.id,'bot',1));
assert(M.enterHaunt(s,p.id,target.id,'player',1));
assert.equal(M.next(s),target);assert.equal(target.status[0].speedDelta,-1);
assert.equal(M.attack(s,p.id,other.id,2),null);
assert(M.leaveHaunt(s,2));assert.equal(target.status.length,0);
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
assert.equal(M.current(duel),rival);
assert.equal(M.next(duel),owner);
assert.equal(M.attack(duel,rival.id,owner.id,3,'bot').damage,140);
assert.equal(M.current(duel),owner);
assert(M.leaveHaunt(duel,4));assert.equal(rival.status.length,0);
console.log('PASS Penxy: atributos, controle, alvos, duelo, saída, eliminação e retorno à fila.');

const cycle=M.create();cycle.rewardSeed=1000;
const reactive=M.create();assert(M.start(reactive,0,M.roster.indexOf('Sarck')));assert(!reactive.order.includes(reactive.playerId));
M.start(cycle,0,5);
const speeds=cycle.order.map(id=>cycle.cards.find(c=>c.id===id).speed);
assert.deepEqual(speeds,[...speeds].sort((a,b)=>b-a));
const skipCycle=()=>{for(let i=0;i<8;i++)assert(M.pass(cycle,cycle.turnNumber));};
skipCycle();
assert.equal(cycle.completedCycles,1);
assert.equal(cycle.supports.blue.filter(Boolean).length,1);
const turn=cycle.turnNumber,owned=M.current(cycle);
assert.equal(owned.id,cycle.playerId);
const card=M.supportCards.find(c=>c.id===cycle.supports.blue[0].id);
const foe=cycle.cards.find(c=>c.team==='red');
if(card.effect==='heal')owned.hp-=70;
if(card.effect==='execute')foe.hp=39;
const recipient=M.supportTargets(cycle,0)[0];
assert(M.activateSupport(cycle,0,recipient.id,20));
assert.equal(cycle.turnNumber,turn);
assert.equal(M.current(cycle),owned);
assert(!M.activateSupport(cycle,0,recipient.id,21));
const enemy=cycle.cards.find(c=>c.team==='red'&&c.hp);
assert(M.attack(cycle,owned.id,enemy.id,22));
const full=M.create();M.start(full,0,5);
for(let i=0;i<32;i++)assert(M.pass(full,i));
assert.equal(full.supportRewards.length,4);
assert.equal(full.supports.blue.length,3);
const pending=M.pendingSupportReward(full);
assert(pending);assert(!M.pass(full,33));
assert(M.claimSupportReward(full,pending.uid,34,1));
assert.equal(full.supports.blue[1].id,pending.id);
console.log('PASS arena: hierarquia, limite de tempo, apoio por ciclo, mão cheia e ataque após apoio.');
