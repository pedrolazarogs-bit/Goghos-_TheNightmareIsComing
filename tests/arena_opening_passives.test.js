const assert = require('node:assert/strict');
const M = require('../js/penxy/battle');

function withRandom(value, action) {
 const original = Math.random;
 Math.random = () => value;
 try { return action(); } finally { Math.random = original; }
}
function start(blue, red, value) {
 const team = names => names.map(name => M.roster.indexOf(name));
 const s = M.create(false);
 withRandom(value, () => assert(M.start(s, 0, {blue: team(blue), red: team(red)})));
 return s;
}
// v0.99.3: a Presença do Zeneerian atinge a cada turno corrido. Aqui ele só está para as marcas pularem o deus, então fica
// atordoado (sem pulsos e sem vez) para o teste medir apenas as marcas de entrada.
function calm(s) {
 for (const c of s.cards) if (c.skill === 'immune') c.status.push({type: 'stun', name: 'Teste: sem Presença'});
 return s;
}
function untilActor(s, actor) {
 for (let i = 0; M.current(s) !== actor && i < 24; i++) assert(M.pass(s, i + 1));
 assert.equal(M.current(s), actor);
}
const rivals = ['Zeneerian', 'Elish', 'Sam', 'Unicorn'];
for (const skill of ['hunt', 'stone', 'book']) {
 const name = {hunt:'Draktar', stone:'Rayvilin', book:'Vaglar'}[skill];
 const team = [name, 'Mike', 'Jonh', 'Nully'];
 for (const side of ['blue', 'red']) {
  const s = calm(start(side === 'blue' ? team : rivals, side === 'red' ? team : rivals, 0));
  const source = s.cards.find(c => c.skill === skill);
  s.singlePlayer = true;
  s.playerId = 'blue-0';
  for (const card of s.cards) card.controller = card.id === s.playerId ? 'player' : 'bot';
  const target = s.cards.find(c => c.team !== side && c.name === 'Elish');
  assert.equal(s.openingMarks.length, 1);
  assert.equal(s.openingMarks[0].target, target.id);
  assert(s.cards.every(c => c.hp === c.maxHp));
  untilActor(s, source);
  const turn = s.turnNumber;
  assert(!M.useSkill(s, source.id, skill, target.id, 40, source.controller));
  if (skill === 'hunt') {
   assert.equal(source.link, target.id);
   assert.equal(M.attack(s, source.id, target.id, 40, source.controller).damage, 240);
  } else {
   assert(M.automaticTurn(s));
   const move = withRandom(0, () => M.resolveHits(s, () => M.pass(s, 40)));
   assert.equal(move.hits.length, 1);
   assert.equal(target.hp, 0);
   assert.equal(move.marks.length, 1);
   const next = s.cards.find(c => c.id === move.marks[0].target);
   assert(next.hp && next !== target && next.status.some(e => e.source === source.id && e.type === skill));
   assert.equal(move.hits[0].target, target.id);
   assert(!M.attack(s, source.id, next.id, 41, source.controller));
  }
  assert.equal(s.turnNumber, turn + 1);
  s.phase = 'round-end';
  withRandom(0.99, () => assert(M.continueRound(s, 42)));
  calm(s);
  const opening = s.openingMarks[0];
  assert.notEqual(opening.target, target.id);
  if (skill === 'stone') {
   assert.equal(opening.dado, 6);
   assert(s.cards.every(c => !c.status.some(e => e.type === 'stone')));
   const ray = s.cards.find(c => c.skill === 'stone'), victim = s.cards.find(c => c.id === opening.target);
   untilActor(s, ray);
   const result = M.attack(s, ray.id, victim.id, 43, ray.controller, null, null, 2);
   assert.equal(result.damage, 110);   // v0.78.0: Oxtail 130 → 110
   assert(victim.hp && victim.status.some(e => e.type === 'stone'));
  }
 }
}
// Even if Vaglar leads the initiative, the opening mark precedes the first execution.
const opening = start(['Vaglar', 'Sam', 'Z-Zus', 'Cavaleiro'], ['Sam', 'Daztirry', 'Cavaleiro', 'Z-Zus'], 0);
assert.equal(M.current(opening).name, 'Vaglar');
assert.equal(opening.cards[4].hp, opening.cards[4].maxHp);
assert.equal(opening.cards[4].status[0].type, 'book');
const firstTurn = M.resolveHits(opening, () => M.pass(opening, 1));
assert.equal(opening.cards[4].hp, 0);
assert.equal(firstTurn.marks.length, 1);
assert.equal(firstTurn.hits.length, 1);
console.log('PASS: marcas de entrada, sorteio nas duas equipes e na rodada seguinte, resistência à pedra, execução e nova marca sem ataque extra.');
