// v0.84.0 (modo temporário): seleção sem banimentos, direto às escolhas.
const assert=require('node:assert/strict');
const S=require('../js/selecao/modelo.js'),M=require('../js/penxy/battle.js');
const s=S.create(M.deck,{banimentos:false});
assert.equal(s.semBanimentos,true);
let t=S.current(s);
assert.equal(t.type,'pick');assert.equal(t.seat.id,'blue-0');assert.equal(t.number,1);assert.equal(t.total,8);
let n=0;while((t=S.current(s))){assert.equal(t.type,'pick');assert(S.act(s,t.seat.id,S.botChoice(s),'bot'));n++;}
assert.equal(n,8);assert.equal(s.phase,'done');
// Zeneerian e Zédia ficam banidos automaticamente e ninguém os escolhe.
assert.deepEqual(s.bans.map(b=>M.deck[b.index].name),['Zeneerian','Zédia']);
for(const b of s.bans){assert.equal(S.statusOf(s,b.index).type,'ban');assert.equal(S.statusOf(s,b.index).seat.name,'Automático');}
const l=S.lineups(s);assert.equal(l.blue.length,4);assert.equal(l.red.length,4);
assert.equal(new Set([...l.blue,...l.red]).size,8);
assert(![...l.blue,...l.red].some(i=>['Zeneerian','Zédia'].includes(M.deck[i].name)));
// Sem a opção, ninguém começa banido.
assert.deepEqual(S.create(M.deck).bans,[]);
// Com 2 jogadores também funciona; sem a opção, os banimentos continuam.
const d=S.create(M.deck,{mode:'separados',banimentos:false});assert.equal(S.current(d).type,'pick');
assert.equal(S.current(S.create(M.deck)).type,'ban');
console.log('PASS sem banimentos: oito escolhas direto, com Zeneerian e Zédia banidos automaticamente; o padrão continua com banimentos.');
