// v1.11.1 (pedido do autor): "Arrume as cartas de apoio para cada equipe no multiplayer, porque só tem um pack de cartas de
// apoio disponível para usar."
//  · 2 Jogadores Coop (as duas pessoas na mesma equipe): cada pessoa tem a própria mão de apoios, com o deck que montou na
//    seleção. Antes as duas dividiam a mão da equipe (um pack só de 3 cartas).
//  · A mão mostrada e usada é a de quem está jogando (M.hand / M.handOwner); carga, uso e intervalo contam por mão.
//  · 2 Jogadores VS e 1 Jogador continuam com a mão da equipe; os bots continuam com a mão deles.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const memoria={};
globalThis.localStorage={getItem:k=>memoria[k]??null,setItem:(k,v)=>{memoria[k]=String(v);},removeItem:k=>{delete memoria[k];}};
const M=require('../js/penxy/battle.js');
const ids=hand=>(hand||[]).filter(Boolean).map(x=>x.id);
const J1=['bandeide','na-moleira','brisa'],J2=['sortudo','escudo-volatil','papakill'];
function partida(player2,extra={}){
 const s=M.create(true);
 assert(M.start(s,0,{blue:[0,1,2,3],red:[4,5,7,8],player:'blue-0',player2,apoiosPorEquipe:{blue:J1,red:J2},apoiosLiberados:{human:J1,'blue-0':J1,[player2]:J2},...extra}));
 return s;
}
// ---------- Coop: uma mão por pessoa ----------
{
 const s=partida('blue-1');
 assert.deepEqual(ids(s.supports['blue-0']),J1,'Jogador 1 com o deck dele');
 assert.deepEqual(ids(s.supports['blue-1']),J2,'Jogador 2 com o deck dele');
 assert.deepEqual(ids(s.supports.blue),[],'a mão da equipe fica vazia: cada pessoa tem a sua');
 for(const c of s.cards.filter(c=>c.controller==='bot'))assert.equal(ids(s.supports[c.id]).length,3,c.id+': bot com a mão dele');
 assert(s.events.some(e=>/^Deck do Jogador 1 \(/.test(e.text)),'registro do deck do Jogador 1');
 assert(s.events.some(e=>/^Deck do Jogador 2 \(/.test(e.text)),'registro do deck do Jogador 2');
 // A mão segue a pessoa da vez.
 s.playerId='blue-0';assert.equal(M.handOwner(s),'blue-0');assert.deepEqual(ids(M.hand(s)),J1);
 s.playerId='blue-1';assert.equal(M.handOwner(s),'blue-1');assert.deepEqual(ids(M.hand(s)),J2);
 // Usar uma carta do Jogador 2 não mexe na mão do Jogador 1.
 const p2=s.cards.find(c=>c.id==='blue-1');
 s.order=['blue-1',...s.order.filter(id=>id!=='blue-1')];s.cursor=0;s.playerId='blue-1';
 for(const slot of s.supports['blue-1'])slot.charge=slot.need;
 const escudo=s.supports['blue-1'].findIndex(x=>x.id==='escudo-volatil');
 const alvo=M.supportTargets(s,escudo).find(c=>!M.supportReason(s,escudo,c.id));
 assert(alvo,'o Escudo Volátil do Jogador 2 tem alvo: '+M.supportReason(s,escudo,p2.id));
 assert(M.activateSupport(s,escudo,alvo.id,10),'o Jogador 2 usa a carta dele');
 assert.equal(s.supports['blue-1'][escudo].charge,0,'a carta usada recarrega do zero');
 assert(s.supports['blue-0'].every(x=>x.charge===0&&x.uses===0),'a mão do Jogador 1 não muda');
 assert.deepEqual(Object.keys(s.supportUses),['blue-1'],'uso conta só na mão do Jogador 2');
 // Sem deck do lugar (seleção antiga), a pessoa recebe o deck da equipe na mão dela.
 const t=M.create(true);
 assert(M.start(t,0,{blue:[0,1,2,3],red:[4,5,7,8],player:'blue-0',player2:'blue-1',apoiosPorEquipe:{blue:J1,red:J2}}));
 assert.deepEqual(ids(t.supports['blue-0']),J1);assert.deepEqual(ids(t.supports['blue-1']),J1);
 console.log('ok   Coop: Jogador 1 e Jogador 2 com mãos próprias (3 cartas cada); a mão segue a pessoa da vez e o uso é separado');
}
// ---------- VS e 1 Jogador: mão da equipe, como antes ----------
{
 const s=partida('red-0');
 assert.deepEqual(ids(s.supports.blue),J1,'VS: azul com o deck dele');
 assert.deepEqual(ids(s.supports.red),J2,'VS: vermelho com o deck dele');
 assert.equal(s.supports['blue-0'],undefined);assert.equal(s.supports['red-0'],undefined);
 s.playerId='red-0';assert.equal(M.handOwner(s),'red');assert.deepEqual(ids(M.hand(s)),J2);
 s.playerId='blue-0';assert.equal(M.handOwner(s),'blue');assert.deepEqual(ids(M.hand(s)),J1);
 const solo=M.create(true);
 assert(M.start(solo,0,{blue:[0,1,2,3],red:[4,5,7,8],player:'blue-0',apoiosPorEquipe:{blue:J1,red:J2}}));
 assert.deepEqual(ids(solo.supports.blue),J1);assert.equal(solo.supports['blue-0'],undefined);
 assert.equal(M.handOwner(solo),'blue');assert.deepEqual(ids(M.hand(solo)),J1);
 console.log('ok   VS: cada equipe com a mão dela; 1 Jogador: mão da equipe como antes');
}
// ---------- Seleção e arena ----------
{
 const tela=read('js/selecao/tela.js'),arena=read('js/penxy/interface.js');
 assert.match(tela,/seat\.controller==='player'&&st\.mode!=='solo'\)seatsSupports\[seat\.id\]=\[\.\.\.\(decks\[seat\.id\]\|\|own\)\]/,'cada pessoa leva o deck dela');
 assert.match(arena,/key=M\.handOwner\?\.\(state\)\|\|team,hand=state\.supports\[key\]/,'a arena mostra a mão de quem joga');
 assert.match(arena,/'APOIOS · '\+seatLabel\(owner\.id\)\.toUpperCase\(\)/,'etiqueta com o dono da mão');
 const html=read('arena-batalha.html');
 for(const f of ['js/penxy/battle.js','js/penxy/interface.js','js/selecao/tela.js'])assert.match(html,new RegExp(f.replace(/[./]/g,'\\$&')+'\\?v=1\\.(1[1-9]|[2-9]\\d)\\.\\d+'),f+' com cache novo (1.11.1 ou mais nova)');
 console.log('ok   seleção manda o deck de cada pessoa; a arena mostra a mão e o dono dela');
}
console.log('PASS v1.11.1: cartas de apoio por pessoa no Multiplayer local Coop.');
