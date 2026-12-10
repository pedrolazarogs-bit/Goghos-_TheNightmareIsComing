// v0.84.0: seleção sem banimentos, direto às escolhas. v1.0.0: é o Casual (padrão).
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
// v1.0.0: o padrão é o Casual, sempre sem banimentos (antes o padrão tinha banimentos). Banimentos só no Ranked.
const d=S.create(M.deck,{mode:'separados',banimentos:false});assert.equal(S.current(d).type,'pick');
const padrao=S.create(M.deck);assert.equal(padrao.fila,'casual');assert.equal(S.current(padrao).type,'pick');
assert(padrao.order.every(o=>o.type==='pick'));
// Ranked pedido sem conta elegível (conta nova, em memória): continua Casual. Com 2 jogadores separados, nunca é Ranked.
assert.equal(S.create(M.deck,{fila:'ranked'}).fila,'casual');
assert.equal(S.create(M.deck,{fila:'ranked',mode:'separados'}).fila,'casual');
console.log('PASS sem banimentos: Casual (padrão) com oito escolhas direto, Zeneerian e Zédia fora da seleção (deuses); Ranked só com os requisitos.');
