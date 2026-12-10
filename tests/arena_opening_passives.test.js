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
  assert.equal(s.openingMarks.length, 1);
  // v0.99.12: Draktar sorteia (com 0, o primeiro rival: Elish); Vaglar mira a maior vida (sem Tanks aqui) e Rayvilin o maior ataque.
  const target = s.cards.find(c => c.id === s.openingMarks[0].target);
  assert(target && target.team !== side && target.skill !== 'immune');
  if (skill === 'hunt') assert.equal(target.name, 'Elish');
  else {
   const foes = s.cards.filter(c => c.team !== side && c.skill !== 'immune');
   const best = skill === 'book' ? Math.max(...foes.map(c => c.hp)) : Math.max(...foes.map(c => c.atk ?? 0));
   assert.equal(skill === 'book' ? target.hp : target.atk, best);
  }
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
   if (source.controller === 'player') {
    // v0.99.12: quem joga escolhe o próximo alvo da marca (pedido de alvo antes de seguir o turno).
    assert.equal(move.marks.length, 0);
    const prompt = M.targetPrompt(s);
    assert(prompt && prompt.source === source && prompt.targets.length && !prompt.targets.includes(target));
    assert(withRandom(0, () => M.chooseTarget(s, source.id, prompt.targets[0].id, 41)));
    assert.equal(M.targetPrompt(s), null);
   } else assert.equal(move.marks.length, 1);
   const next = s.cards.find(c => c.hp && c.status.some(e => e.source === source.id && e.type === skill));
   assert(next.hp && next !== target && next.status.some(e => e.source === source.id && e.type === skill));
   assert.equal(move.hits[0].target, target.id);
   assert(!M.attack(s, source.id, next.id, 42, source.controller));
  }
  assert.equal(s.turnNumber, turn + 1);
  s.phase = 'round-end';
  withRandom(0.99, () => assert(M.continueRound(s, 42)));
  calm(s);
  let opening = s.openingMarks[0];
  if (source.controller === 'player' && skill !== 'hunt') {
   // v0.99.12: a marca de entrada de quem joga também é escolhida por ele (o dado da Górgona continua valendo).
   assert.equal(opening, undefined);
   const prompt = M.targetPrompt(s);
   assert(prompt && prompt.source.id === source.id);
   const pick = prompt.targets.filter(c => c.id !== target.id).sort((a, b) => (b.atk ?? 0) - (a.atk ?? 0) || a.slot - b.slot)[0];   // o mesmo que o bot escolheria
   assert(withRandom(0.99, () => M.chooseTarget(s, source.id, pick.id, 42)));
   opening = {target: pick.id, dado: skill === 'stone' ? 6 : undefined};
  }
  // Draktar sorteia; Vaglar e Rayvilin bots miram o rival mais perigoso (v0.99.12), então só o sorteio precisa mudar de alvo.
  if (skill === 'hunt' || source.controller === 'player') assert.notEqual(opening.target, target.id);
  assert(s.cards.some(c => c.id === opening.target && c.team !== source.team && c.hp));
  if (skill === 'stone') {
   assert.equal(opening.dado, 6);
   assert(s.cards.every(c => !c.status.some(e => e.type === 'stone')));
   const ray = s.cards.find(c => c.skill === 'stone'), victim = s.cards.find(c => c.id === opening.target);
   untilActor(s, ray);
   const result = withRandom(0, () => M.attack(s, ray.id, victim.id, 43, ray.controller, null, null, 2));
   assert.equal(result.damage, 110);   // v0.78.0: Oxtail 130 → 110
   // v0.99.12: depois do Oxtail, Rayvilin escolhe quem vai tentar petrificar (quem joga escolhe; o bot, sozinho).
   if (ray.controller === 'player') {
    const prompt = M.targetPrompt(s);
    assert(prompt && prompt.kind === 'stone' && prompt.targets.some(c => c.id === victim.id));
    assert(withRandom(0, () => M.chooseTarget(s, ray.id, victim.id, 44)));
    assert(victim.hp && victim.status.some(e => e.type === 'stone'));
   }
   const stoned = s.cards.filter(c => c.hp && c.status.some(e => e.type === 'stone' && e.source === ray.id));
   assert.equal(stoned.length, 1);
   assert.notEqual(stoned[0].team, ray.team);
  }
 }
}
// Even if Vaglar leads the initiative, the opening mark precedes the first execution.
const opening = start(['Vaglar', 'Sam', 'Z-Zus', 'Cavaleiro'], ['Sam', 'Daztirry', 'Cavaleiro', 'Z-Zus'], 0);
assert.equal(M.current(opening).name, 'Vaglar');
// v0.99.13: o Vaglar bot escreve o nome de quem a execução derruba (Sam): os Tanks só perderiam 30% da vida e o Daztirry
// ficaria imortal com a Adrenalina Oni.
const written = opening.cards.find(c => c.status.some(e => e.type === 'book'));
assert.equal(written.name, 'Sam');
assert.equal(written.hp, written.maxHp);
const firstTurn = M.resolveHits(opening, () => M.pass(opening, 1));
assert.equal(written.hp, 0);
assert.equal(firstTurn.marks.length, 1);
assert.equal(firstTurn.hits.length, 1);
console.log('PASS: marcas de entrada, sorteio nas duas equipes e na rodada seguinte, resistência à pedra, execução e nova marca sem ataque extra.');
