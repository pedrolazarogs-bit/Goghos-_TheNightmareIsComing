// v0.84.0 (modo temporário): seleção sem banimentos, direto às escolhas.
const assert=require('node:assert/strict');
const S=require('../js/selecao/modelo.js'),M=require('../js/penxy/battle.js');
const s=S.create(M.deck,{banimentos:false,order:'classica'});
assert.equal(s.semBanimentos,true);
let t=S.current(s);
assert.equal(t.type,'pick');assert.equal(t.seat.id,'blue-0');assert.equal(t.number,1);assert.equal(t.total,8);
// v0.93.0: com a ordem sorteada, o primeiro a escolher é o 1º da ordem de escolhas.
{const r=S.create(M.deck,{banimentos:false});assert.equal(S.current(r).type,'pick');assert.equal(S.current(r).seat.id,r.order.find(o=>o.type==='pick').seat);}
let n=0;while((t=S.current(s))){assert.equal(t.type,'pick');assert(S.act(s,t.seat.id,S.botChoice(s),'bot'));n++;}
assert.equal(n,8);assert.equal(s.phase,'done');
// v0.88.0: Zeneerian e Zédia são deuses, ficam fora da seleção (só entram com os 3 fragmentos); ninguém fica banido.
assert.deepEqual(s.bans,[]);
for(const name of ['Zeneerian','Zédia'])assert.equal(S.statusOf(s,M.roster.indexOf(name)).type,'god');
const l=S.lineups(s);assert.equal(l.blue.length,4);assert.equal(l.red.length,4);
assert.equal(new Set([...l.blue,...l.red]).size,8);
assert(![...l.blue,...l.red].some(i=>['Zeneerian','Zédia'].includes(M.deck[i].name)));
// Sem a opção, ninguém começa banido.
assert.deepEqual(S.create(M.deck).bans,[]);
// Com 2 jogadores também funciona; sem a opção, os banimentos continuam.
const d=S.create(M.deck,{mode:'separados',banimentos:false});assert.equal(S.current(d).type,'pick');
assert.equal(S.current(S.create(M.deck)).type,'ban');
console.log('PASS sem banimentos: oito escolhas direto, com Zeneerian e Zédia fora da seleção (deuses); o padrão continua com banimentos.');
