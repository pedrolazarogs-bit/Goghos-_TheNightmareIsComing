// v0.76.0: o Tributo dos Suportes recupera 7% da própria vida máxima a cada dois turnos corridos.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const M=require('../js/penxy/battle.js');
const idx=n=>M.roster.indexOf(n);
assert.equal(M.SUPPORT_TRIBUTE,0.07);
const s=M.create(false);assert(M.start(s,0,{blue:['Zuri','Elish','Unicorn','Sam'].map(idx),red:['Petra','Endrik','Cavaleiro','DD-X'].map(idx)}));
const supports=s.cards.filter(c=>c.role==='Suporte'),others=s.cards.filter(c=>c.role!=='Suporte');
assert.deepEqual(supports.map(c=>c.name).sort(),['Elish','Unicorn','Zuri']);
for(const c of s.cards)c.hp=Math.min(c.hp,100);
// Turno ímpar: nada; turno par: +7% da vida máxima de cada Suporte vivo (arredondado), sem passar do máximo.
s.classTributeTurns=0;let before=s.cards.map(c=>c.hp);M.pass(s,10);
assert.deepEqual(s.cards.map(c=>c.hp),before,'Só a cada dois turnos');
before=s.cards.map(c=>c.hp);M.pass(s,20);
for(const c of supports)assert.equal(c.hp,before[s.cards.indexOf(c)]+Math.round(c.maxHp*0.07),c.name+' recupera 7%');
for(const c of others)assert.equal(c.hp,before[s.cards.indexOf(c)],c.name+' não é Suporte');
assert.deepEqual(s.events.filter(e=>e.type==='cura').slice(0,3).map(e=>Number(/recuperou (\d+)/.exec(e.text)[1])).sort((a,b)=>a-b),supports.map(c=>Math.round(c.maxHp*0.07)).sort((a,b)=>a-b));
const zuri=s.cards.find(c=>c.name==='Zuri');zuri.hp=zuri.maxHp-5;s.classTributeTurns=1;M.pass(s,30);assert.equal(zuri.hp,zuri.maxHp,'Não passa da vida máxima');
// A ficha da carta mostrava o valor da regra. v0.99.3: a caixa de descrição ao clicar na carta saiu do jogo (pedido do autor);
// a regra continua no motor, e o texto antigo de 15% não volta.
const ui=fs.readFileSync(path.join(__dirname,'../js/penxy/interface.js'),'utf8');
assert(!ui.includes('Recupera 15%')&&!ui.includes("$('card-info')"));
console.log('PASS Tributo de Suporte: 7% da vida máxima a cada dois turnos, só Suportes, sem passar do máximo.');
