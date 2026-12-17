// v1.3.0 · Pedido do autor: as cartas de apoio são escolhidas antes, na área DECK. Quem joga escolhe 3 das que possui e,
// na partida, só elas saem; cada uma pode ser usada 1 vez por rodada; as Lendárias, 1 vez por partida; e o deck não pode
// ter 2 ou mais Lendárias. Os bots montam o deck deles com a mesma regra.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const plain=v=>JSON.parse(JSON.stringify(v)),same=(a,b,m)=>assert.deepEqual(plain(a),plain(b),m);
const MODULOS=['js/lab/characters.js','js/lab/supports.js','js/penxy/profiles.js','js/ui/economia.js','js/ui/conta.js','js/ui/placar.js','js/ui/pacotes-modelo.js'];
const CODIGO=MODULOS.map(f=>[f,read(f)]);
const KEY='goghos.sanctuary.v1',V={dataVersion:1,reset:'v1.0.0'};
function sandbox(initial={}){
 const store={...initial};
 const localStorage={getItem:k=>Object.hasOwn(store,k)?store[k]:null,setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];}};
 const ctx={localStorage,console};ctx.globalThis=ctx;ctx.window=ctx;vm.createContext(ctx);
 for(const [f,src] of CODIGO)vm.runInContext(src,ctx,{filename:f});
 return {C:ctx.GoghosConta,P:ctx.GoghosPlacar,S:ctx.GoghosSupports,store};
}
const semente=s=>()=>(s=(s*16807)%2147483647)/2147483647;
const TODAS=['bandeide','na-moleira','escudo-volatil','papakill','brisa','sortudo','uma-maozinha','ultima-chance','recruta'];

(async()=>{
// ---------- Conta: deck de 3, no máximo 1 Lendária ----------
{
 const {C,S}=sandbox();
 const lend=id=>S.find(c=>c.id===id).rarity==='lendario';
 same([C.DECK_APOIOS,C.MAX_LENDARIAS],[3,1]);
 same(C.nova().supportDeck,['bandeide','na-moleira'],'conta nova: as duas iniciais (só tem duas)');
 assert(!('supportsOff' in C.nova()),'o antigo monte saiu');
 // Conta antiga (até a v1.2.1): o deck sai do monte (a preferida primeiro, depois as mais raras; 1 Lendária só).
 const velha=C.normalizar({...V,ownedSupports:TODAS,supportsOff:['sortudo'],favoriteSupport:'bandeide'});
 same(velha.supportDeck,['bandeide','papakill','escudo-volatil'],'preferida, a Lendária mais rara, depois a Rara');
 assert.equal(velha.favoriteSupport,'bandeide');assert(!('supportsOff' in velha));
 // Toda conta normalizada tem deck válido: só cartas da coleção que funcionam, sem repetir, até 3, no máximo 1 Lendária.
 for(const deck of [['papakill','recruta','uma-maozinha'],['papakill','papakill','bandeide','na-moleira'],['mascara','trevo','bandeide'],[]]){
  const n=C.normalizar({...V,ownedSupports:[...TODAS,'mascara'],supportDeck:deck}).supportDeck;
  assert.equal(n.length,3,JSON.stringify(deck));assert.equal(new Set(n).size,3);
  assert(n.filter(lend).length<=1,'no máximo 1 Lendária: '+n);
  assert(!n.includes('mascara'),'Máscara ainda não funciona: fora do deck');
 }
 same(C.normalizar({...V,ownedSupports:TODAS,supportDeck:['papakill','recruta','bandeide']}).supportDeck,['papakill','bandeide','sortudo'],'a 2ª Lendária sai e a vaga completa');
 // Carta nova com vaga: entra sozinha no deck.
 const pequena=C.normalizar({...V,ownedSupports:[]});pequena.ownedSupports.push('sortudo');
 same(C.apoiosAtivos(pequena),['bandeide','na-moleira','sortudo']);
 // Coleção só com Lendárias além das iniciais: o deck fica com as duas iniciais + 1 Lendária.
 same(C.normalizar({...V,ownedSupports:['papakill','recruta']}).supportDeck,['papakill','bandeide','na-moleira'],'a mais rara primeiro, 1 Lendária só');
 // Troca: entra no lugar de sai; deck cheio pede quem sai; nunca 2 Lendárias.
 const a=C.normalizar({...V,ownedSupports:TODAS,supportDeck:['bandeide','escudo-volatil','papakill'],favoriteSupport:'escudo-volatil'});
 same(C.trocarApoioDeck(a,'trevo','bandeide'),{error:'locked'});
 same(C.trocarApoioDeck(a,'mascara','bandeide'),{error:'locked'},'carta sem efeito não entra');
 same(C.trocarApoioDeck(a,'bandeide','escudo-volatil'),{error:'no-deck'});
 same(C.trocarApoioDeck(a,'brisa','sortudo'),{error:'fora'});
 same(C.trocarApoioDeck(a,'brisa'),{error:'cheio'});
 same(C.trocarApoioDeck(a,'recruta','bandeide'),{error:'lendaria'},'2 Lendárias: recusado');
 same(a.supportDeck,['bandeide','escudo-volatil','papakill'],'recusa não mexe no deck');
 same(C.trocarApoioDeck(a,'recruta','papakill'),{ok:true,deck:['bandeide','escudo-volatil','recruta']},'Lendária no lugar da Lendária');
 same(C.trocarApoioDeck(a,'brisa','escudo-volatil'),{ok:true,deck:['bandeide','brisa','recruta']});
 assert.equal(a.favoriteSupport,null,'a preferida saiu do deck junto');
}
// ---------- Conta salva: troca pela API, preferida e compatibilidade ----------
{
 const {C,store}=sandbox({[KEY]:JSON.stringify({...V,ownedSupports:['brisa','sortudo','papakill','recruta']})});
 same(C.deck(),['papakill','sortudo','brisa']);same(C.ativos(),C.deck());
 same(await C.trocarApoio('bandeide','sortudo'),{ok:true,deck:['papakill','bandeide','brisa']});
 same(JSON.parse(store[KEY]).supportDeck,['papakill','bandeide','brisa'],'salvo na conta');
 same(await C.apoioFavorito('sortudo'),{error:'locked'},'fora do deck não vira preferida');
 assert((await C.apoioFavorito('papakill')).ok);
 same(await C.usarApoio('papakill',false),{error:'minimo'},'tirar sem pôr outra no lugar não vale');
 same(await C.usarApoio('na-moleira',true),{error:'cheio'},'pôr com o deck cheio pede a troca');
}
// ---------- Bots: deck de 3 com no máximo 1 Lendária, mesmo com a coleção cheia ----------
{
 const {P:P0}=sandbox(),ids=P0.profiles.slice(0,3).map(p=>p.id);
 const bots={[ids[0]]:{...V,ownedSupports:TODAS},[ids[1]]:{...V,ownedSupports:['papakill','recruta','uma-maozinha','ultima-chance']},[ids[2]]:{...V,ownedSupports:TODAS,supportDeck:['recruta','papakill','brisa']}};
 const {P,C,S}=sandbox({'goghos.bots.v1':JSON.stringify({...V,bots,matches:[]})});
 const lend=id=>S.find(c=>c.id===id).rarity==='lendario';
 same(P.collectionOf(ids[0]).deck,['papakill','sortudo','escudo-volatil'],'bot com tudo: a Lendária mais rara, depois Épica e Rara');
 same(P.collectionOf(ids[1]).deck,['papakill','bandeide','na-moleira'],'bot só com Lendárias: 1 Lendária + as iniciais');
 same(P.collectionOf(ids[2]).deck,['recruta','brisa','sortudo'],'deck salvo com 2 Lendárias: fica a primeira');
 for(const p of P.profiles){const col=P.collectionOf(p.id);assert(col.deck.length<=3&&col.deck.filter(lend).length<=1&&col.deck.every(id=>col.supports.includes(id)),p.id);}
 // Depois de séries (com compras), continua valendo.
 const rnd=semente(29);
 for(let i=0;i<30;i++)P.commit({botMatch:'d'+i,fila:'casual',jogadores:[{venceu:i%2===0}],bots:ids.map((id,k)=>({botId:id,venceu:(i+k)%2===1,desempenho:70}))},rnd);
 for(const p of P.profiles){const col=P.collectionOf(p.id);assert(col.deck.length<=3&&col.deck.filter(lend).length<=1&&col.deck.every(id=>col.supports.includes(id)),p.id+' depois das séries');}
 same(C.apoiosAtivos(C.nova()),['bandeide','na-moleira']);
}
// ---------- Batalha: o deck na mão, carga por turnos corridos, Lendária 1 vez por partida ----------
{
 const store={[KEY]:JSON.stringify({...V,ownedSupports:['papakill','escudo-volatil'],supportDeck:['bandeide','escudo-volatil','papakill']})};
 globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];}};
 const M=require('../js/penxy/battle.js');
 const deck=['bandeide','escudo-volatil','papakill'];
 const nova=(apoios={})=>{const s=M.create(true);assert(M.start(s,1000,{blue:[0,1,2,3],red:[4,5,7,8],player:'blue-0',apoiosPorEquipe:{blue:deck,red:['na-moleira','brisa']},apoiosLiberados:{human:deck},apoios}));return s;};
 const vez=s=>{const me=M.player(s);s.cursor=s.order.indexOf(me.id);s.turnNumber+=10;s.blockedTurn='';return me;};
 // O monte da equipe tem só as cartas do deck (mais os Fragmentos Primordiais).
 {
  const s=nova();
  same(M.monte(s,'blue').filter(c=>c.type==='apoio').map(c=>c.id).sort(),[...deck].sort(),'equipe azul: só o deck');
  same(M.monte(s,'red').filter(c=>c.type==='apoio').map(c=>c.id).sort(),['brisa','na-moleira'],'equipe vermelha: o deck do Líder bot');
 }
 // v1.5.0 · Carga dos apoios: o deck já começa na mão (a seleção não pede apoio inicial), descarregado. Cada turno corrido
 // carrega 1 (v1.10.1: Comum 5, Rara 7, Épica 9, Lendária 12; antes 3/5/7/10) e a carga passa de uma rodada para a outra. Usada, a carta volta a
 // carregar do zero; a Lendária vale 1 vez por partida.
 {
  const s=nova({'blue-0':'na-moleira'});
  same(plain(s.supports.blue.map(x=>[x.id,x.charge,x.need,x.status,x.deck])),[['bandeide',0,5,'ready',true],['escudo-volatil',0,7,'ready',true],['papakill',0,12,'ready',true]],'deck na mão, descarregado');
  // v1.7.1: na equipe só de bots cada bot tem a própria mão (sem o deck do lugar, o deck do Líder); a da equipe fica vazia.
  same(plain(s.supports.red),[null,null,null],'mão vermelha da equipe vazia');
  for(const id of ['red-0','red-1','red-2','red-3'])same(plain(s.supports[id].map(x=>x&&x.id).filter(Boolean).sort()),['brisa','na-moleira'],'mão de '+id+': o deck do Líder bot');
  for(const id of ['blue-1','blue-2','blue-3'])assert.equal(s.supports[id].filter(Boolean).length,3,'bot aliado '+id+' com mão própria');
  assert(!s.events.some(e=>e.type==='apoio inicial'),'o apoio vindo da seleção não entra mais');
  same(plain(M.SUPPORT_CHARGE),{comum:5,raro:7,epico:9,lendario:12});
  let me=vez(s);me.hp=100;
  assert.equal(M.supportReason(s,0,me.id),'Carregando: faltam 5 turnos corridos.');
  assert.equal(M.activateSupport(s,0,me.id,2000),null,'descarregada não sai');
  // Cinco turnos corridos carregam a Bandeide (Comum).
  for(let i=0;i<5;i++){const c=M.current(s);s.blockedTurn='';assert(M.pass(s,2010+i),'turno corrido '+(i+1)+' ('+c.name+')');}
  same(plain(s.supports.blue.map(x=>x.charge)),[5,5,5]);
  assert(s.events.some(e=>e.text==='Bandeide carregou: pronta para usar (equipe azul).'));
  me=vez(s);me.hp=100;
  assert.equal(M.supportReason(s,0,me.id),'');
  assert.equal(M.supportReason(s,1,me.id),'Carregando: faltam 2 turnos corridos.');
  assert(M.activateSupport(s,0,me.id,2100),'Bandeide usada');
  same(plain([s.supports.blue[0].status,s.supports.blue[0].charge,s.supports.blue[0].uses]),['ready',0,1],'volta descarregada');
  assert.equal(M.supportReason(s,0,me.id),'Carregando: faltam 5 turnos corridos.');
  // A carga não zera na rodada nova.
  s.supports.blue[1].charge=4;s.phase='round-end';assert(M.continueRound(s,3000));
  same(plain(s.supports.blue.map(x=>[x.id,x.charge])),[['bandeide',0],['escudo-volatil',4],['papakill',5]],'carga mantida entre as rodadas');
  // Lendária: carregada, vale 1 vez; depois fica gasta até o fim da partida.
  s.supports.blue[2].charge=12;me=vez(s);
  const rival=s.cards.find(c=>c.team==='red'&&c.hp&&c.skill!=='immune');rival.hp=30;
  assert.equal(M.supportReason(s,2,rival.id),'');
  assert(M.activateSupport(s,2,rival.id,3100),'Papakill (Lendária) usada');
  assert.equal(s.supports.blue[2].status,'spent');
  s.phase='round-end';assert(M.continueRound(s,4000));
  s.supports.blue[2].charge=12;vez(s);
  const alvo=s.cards.find(c=>c.team==='red'&&c.hp&&c.skill!=='immune');alvo.hp=30;
  assert.equal(M.supportReason(s,2,alvo.id),'Carta Lendária: só pode ser usada 1 vez por partida.');
  assert.equal(M.activateSupport(s,2,alvo.id,4100),null);
  // Reforço armado (Escudo Volátil) fica nos efeitos ativos enquanto a carta recarrega.
  s.supports.blue[1].charge=7;me=vez(s);
  assert(M.activateSupport(s,1,me.id,4200),'Escudo Volátil usado');
  assert.equal(s.supports.blue[1].charge,0);
  assert(s.supportEffects.some(e=>e.id==='escudo-volatil'&&e.status==='armed'&&e.targetId===me.id),'bloqueio armado no personagem');
  same(plain(M.activeSupports(s,me.id).map(c=>c.id)),['escudo-volatil']);
 }
 // Carta de apoio sorteada no monte: com o deck na mão, não entra nada (a chance dos Fragmentos não muda).
 {
  const s=nova();
  const hand=JSON.stringify(s.supports.blue);
  s.montePesos={primordial:0};
  for(let i=0;i<6;i++)M.drawCycleCards(s,4000+i);
  assert.equal(JSON.stringify(s.supports.blue),hand,'mão igual');
  assert(s.events.some(e=>/as cartas de apoio da equipe já estão na mão e carregam com o tempo; nenhuma carta nova neste reset\./.test(e.text)),'o registro explica');
 }
 // A IA usa o mesmo motivo (supportReason): carta bloqueada nunca é escolhida.
 assert(read('js/penxy/ia.js').includes('if(M.supportReason(s,index,target.id,actor))continue;'));
}
// ---------- Seleção, DECK e textos ----------
{
 const tela=read('js/selecao/tela.js'),deckJs=read('js/ui/deck.js'),css=read('css/deck.css');
 assert(tela.includes("pools[team]=humano?[...(decks[humano.id]||own)]:[...(lider?seatsSupports[lider.id]:own)];"),'equipe de bots: o deck do Líder (v1.7.0: a de quem joga, o deck montado na seleção)');
 assert(tela.includes("seatsSupports[seat.id]=col?.deck||col?.supports||own;"),'cada bot com o próprio deck');
 for(const s of ['Seu deck','Máx. 1 Lendária','Trocar esta carta','Pôr no deck','Cancelar troca','C.trocarApoio(entra,sai)','No deck','Fora do deck'])assert(deckJs.includes(s),'DECK: '+s);
 assert(!/Tirar do monte|Pôr no monte|No monte/.test(deckJs),'o monte saiu do DECK');
 for(const s of ['.deck-meu{','.deck-meu-carta','.deck-selo-deck','@keyframes deck-alvo'])assert(css.includes(s),'CSS: '+s);
 assert(read('js/ui/recarregamento.js').includes('As 3 cartas de apoio do seu deck começam na mão, descarregadas: Comum carrega em 5 turnos corridos, Rara em 7, Épica em 9 e Lendária em 12 (1 vez por partida).'));
 assert(read('js/penxy/interface.js').includes("' · carregando: '+slot.charge+' de '+slot.need+' turnos corridos'"),'mão de apoios mostra a carga');
}
console.log('PASS deck de apoios: 3 cartas escolhidas no DECK (máx. 1 Lendária), contas antigas e bots; na partida o deck começa na mão descarregado, carrega por turnos corridos (5/7/9/12 desde a v1.10.1) sem zerar entre rodadas, recarrega depois de usado e a Lendária vale 1 vez por partida.');
})().catch(e=>{console.error(e);process.exit(1);});
