const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const arena = require('../js/penxy/battle');
const catalog = require('../assets/characters-v047/manifest.json');

const team = names => names.map(name => arena.roster.indexOf(name));
const state = arena.create(false);
assert(arena.start(state, 0, {
 blue: team(['Striker', 'Unicorn', 'Mike', 'Sam']),
 red: team(['Linix', 'Vaglar', 'Cavaleiro', 'Unicorn'])
}));
const striker = state.cards[0];
const profile = arena.deck[striker.art];
const listed = catalog.cards.find(card => card.id === profile.id);
for (const card of [profile, listed]) {
 assert.deepEqual([card.maxHp, card.baseAtk, card.speed, card.breath, card.attackName], [130, 250, 3, 4, 'AWM']);
 assert.equal(card.image, profile.image);
}
const context = {GoghosBattleLab: arena};
for (const script of ['../js/ui/card_values', '../js/penxy/art']) {
 vm.runInNewContext(fs.readFileSync(require.resolve(script), 'utf8'), context);
}
// v0.66.0: a carta virgem enviada pelo autor recebe os números escritos pelo jogo, sem recortes sobre a arte.
const face = vm.runInNewContext('ArenaArt', context).card(striker, true);
assert.equal(profile.face, 'assets/cartas-virgens-v066/striker.webp');
assert(face.includes(profile.face));
assert(!face.includes(profile.image), 'A carta antiga com números impressos não é usada');
assert(!/<rect[^>]*fill="#fefbeb"/.test(face), 'Sem retângulos tapando números impressos');
assert.match(face, /class="printed-speed"[^>]*>3</);
assert.match(face, /class="printed-attack">250</);
assert.match(face, /class="printed-life">130</);
assert.match(face, /class="printed-name"[^>]*>STRIKER</);
assert.match(face, /\| AWM/);

const linix = state.cards[4];
state.cursor = state.order.indexOf(linix.id);
state.blockedTurn = '';
assert.equal(arena.effectiveSpeed(linix), 3);
assert.equal(arena.attackTarget(state, linix.id, striker.id), striker);
linix.starSpeed = 1;
assert.equal(arena.effectiveSpeed(linix), 4);
assert.equal(arena.attackTarget(state, linix.id, striker.id), null);
striker.starSpeed = 1;
assert.equal(arena.attackTarget(state, linix.id, striker.id), striker);
assert.deepEqual([striker.hp, striker.maxHp], [130, 130]);
striker.hp = 0;
state.phase = 'round-end';
assert(arena.continueRound(state, 1000));
const restored = state.cards.find(card => card.id === striker.id);
assert.deepEqual([restored.hp, restored.maxHp], [130, 130]);
console.log('PASS Striker: atributos da ficha, números na carta e Na Mira com velocidade efetiva.');
