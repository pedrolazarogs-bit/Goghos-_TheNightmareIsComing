// v1.5.0 (pedido do autor): ninguém escolhe apoio na seleção. As 3 cartas do deck já começam na mão de apoios da equipe,
// descarregadas, e um "apoio inicial" que ainda chegue na escolha (lista antiga) é ignorado: nem na mão, nem armado nos bots.
// (v0.97.0 tinha o apoio inicial escolhido depois de travar o personagem.)
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const store={'goghos.sanctuary.v1':JSON.stringify({dataVersion:1,reset:'v1.0.0',ownedSupports:['papakill','escudo-volatil'],supportDeck:['bandeide','escudo-volatil','papakill']})};
globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];}};
const M=require('../js/penxy/battle.js');
const lineup={blue:[0,1,2,3],red:[4,5,7,8]};
const deck={blue:['bandeide','escudo-volatil','papakill'],red:['na-moleira','brisa']};
const start=choice=>{const s=M.create(true);assert(M.start(s,1000,{...lineup,player:'blue-2',apoiosPorEquipe:deck,...choice}),'série iniciada');return s;};

// O apoio inicial da lista antiga não entra: a mão já é o deck, descarregado, e os bots não começam com nada armado.
{
 const s=start({apoios:{'blue-2':'papakill','blue-0':'escudo-volatil','red-1':'na-moleira','red-3':'escudo-volatil'}});
 assert.deepEqual(s.supports.blue.map(x=>[x.id,x.charge,x.need]),[['bandeide',0,5],['escudo-volatil',0,7],['papakill',0,12]]);
 // v1.7.1: numa equipe só de bots cada bot tem a própria mão; sem o deck do lugar, vale o deck da equipe (o do Líder).
 assert.deepEqual(s.supports.red,[null,null,null],'a mão da equipe de bots fica vazia');
 for(const id of ['red-0','red-1','red-2','red-3'])assert.deepEqual(s.supports[id].filter(Boolean).map(x=>[x.id,x.charge]),[['na-moleira',0],['brisa',0]],'mão de '+id);
 assert.deepEqual(s.supportEffects,[],'nenhum apoio armado no começo');
 assert(!s.events.some(e=>e.type==='apoio inicial'));
 assert(s.events.some(e=>e.text==='Deck azul na mão: Bandeide (5), Escudo Volátil (7), Papakill (12). As cartas começam descarregadas e carregam 1 a cada turno corrido.'));
}
// 2 jogadores em equipes separadas: cada equipe com o próprio deck na mão.
{
 const s=start({player2:'red-2'});
 assert.deepEqual(s.supports.blue.map(x=>x.id),deck.blue);assert.deepEqual(s.supports.red.filter(Boolean).map(x=>x.id),deck.red);
 // Os bots das duas equipes têm mão própria (sem deck do lugar numa equipe com pessoa: 3 cartas sorteadas).
 for(const id of ['blue-0','blue-1','blue-3','red-0','red-1','red-3'])assert.equal(s.supports[id].filter(Boolean).length,3,'mão de '+id);
 assert.equal(s.supports['blue-2'],undefined);assert.equal(s.supports['red-2'],undefined);
}
// Deck do lugar (apoiosLiberados): cada bot leva o deck da conta dele; o jogador, o deck da equipe.
{
 const s=start({apoiosLiberados:{human:deck.blue,'blue-0':['brisa','sortudo','na-moleira'],'red-1':['papakill','bandeide']}});
 assert.deepEqual(s.supports.blue.map(x=>x.id),deck.blue);
 assert.deepEqual(s.supports['blue-0'].map(x=>x.id),['brisa','sortudo','na-moleira']);
 assert.deepEqual(s.supports['red-1'].filter(Boolean).map(x=>x.id),['papakill','bandeide']);
 assert(s.events.some(e=>/^Deck de .+ \(azul\) na mão: Brisa \(7\), Sortudo \(9\), Na Moleira \(5\)\./.test(e.text)));
}
// Sem deck (laboratório): cada equipe recebe 3 cartas que funcionam, no máximo 1 Lendária.
for(let i=0;i<20;i++){
 const s=M.create(false);assert(M.start(s,0,lineup));
 for(const team of ['blue','red']){
  const cards=s.supports[team].map(x=>M.supportCards.find(c=>c.id===x.id));
  assert.equal(cards.length,3);assert.equal(new Set(cards.map(c=>c.id)).size,3);
  assert(cards.filter(c=>c.rarity==='lendario').length<=1);assert(cards.every(c=>c.effect&&c.card));
 }
}
// Seleção: o passo do apoio inicial não abre mais e a gema da vaga some.
{
 const tela=read('js/selecao/tela.js');
 assert(tela.includes("const desafio=challenge(),picked=t.type==='pick',opensSupport=picked&&how!=='tempo'&&needsDeckStep(t.seat);"),'v1.7.0: o passo volta, agora para montar o deck');
 assert(!tela.includes('apoios[t.seat.id]=botSupport('),'os bots também não levam apoio inicial');
 assert(!tela.includes("'Apoio inicial: ':'Apoio sugerido: '"),'o painel não sugere apoio');
 assert(read('css/selecao.css').includes('.sel-gema{display:none}'));
 assert(!read('js/penxy/battle.js').includes('if(drafted)startingSupports(s,choice.apoios,now);'));
}
console.log('PASS v1.5.0: sem apoio inicial na seleção; o deck começa na mão descarregado (2 jogadores e laboratório com 3 cartas, máx. 1 Lendária).');
