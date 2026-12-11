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
// ---------- Batalha: só o deck, 1 vez por rodada, Lendária 1 vez por partida ----------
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
 // Usar uma carta: bloqueada até o fim da rodada; na rodada nova volta. A Lendária fica bloqueada até o fim da partida.
 {
  const s=nova({'blue-0':'bandeide'});
  assert.equal(s.supports.blue[0].id,'bandeide','apoio inicial do deck na mão');
  assert.equal(M.monte(s,'blue').find(c=>c.id==='bandeide').blocked,'A carta já está na mão de apoios.','não vem outra cópia enquanto está na mão');
  const me=vez(s);me.hp=100;
  assert(M.activateSupport(s,0,me.id,2000),'Bandeide usada');
  same(plain(s.supportUses.blue),{round:['bandeide'],match:[]});
  assert.equal(M.supportBlocked(s,'blue','bandeide'),'Esta carta já foi usada nesta rodada: volta na próxima.');
  s.supports.blue[1]={id:'bandeide',instanceId:'copia',status:'ready',targetId:null};vez(s);
  assert.equal(M.supportReason(s,1,me.id),'Esta carta já foi usada nesta rodada: volta na próxima.','a mesma carta não vale 2 vezes na rodada');
  assert.equal(M.activateSupport(s,1,me.id,2100),null);
  s.supports.blue[1]=null;
  const rival=s.cards.find(c=>c.team==='red'&&c.hp);rival.hp=30;
  s.supports.blue[2]={id:'papakill',instanceId:'lenda',status:'ready',targetId:null};vez(s);
  assert.equal(M.supportReason(s,2,rival.id),'');
  assert(M.activateSupport(s,2,rival.id,2200),'Papakill (Lendária) usada');
  same(plain(s.supportUses.blue),{round:['bandeide','papakill'],match:['papakill']});
  // Rodada nova: a Bandeide volta; a Lendária, não.
  s.phase='round-end';assert(M.continueRound(s,3000));
  same(plain(s.supportUses.blue),{round:[],match:['papakill']});
  assert.equal(M.supportBlocked(s,'blue','bandeide'),'');
  assert.equal(M.supportBlocked(s,'blue','papakill'),'Carta Lendária: só pode ser usada 1 vez por partida.');
  s.supports.blue[2]={id:'papakill',instanceId:'lenda2',status:'ready',targetId:null};const me2=vez(s);
  const alvo=s.cards.find(c=>c.team==='red'&&c.hp);alvo.hp=30;
  assert.equal(M.supportReason(s,2,alvo.id),'Carta Lendária: só pode ser usada 1 vez por partida.');
  assert.equal(M.activateSupport(s,2,alvo.id,3100),null);
  void me2;
 }
 // Carta bloqueada que sai no sorteio: a equipe não recebe nada naquele reset (a chance dos Fragmentos não muda).
 {
  const s=nova();
  const antes=M.monteChances(s,'blue').filter(c=>c.type==='fragmento').reduce((n,c)=>n+c.chance,0);
  M.supportUses(s,'blue').round.push('bandeide','escudo-volatil');M.supportUses(s,'blue').match.push('papakill');
  const depois=M.monteChances(s,'blue').filter(c=>c.type==='fragmento').reduce((n,c)=>n+c.chance,0);
  assert(Math.abs(antes-depois)<1e-12,'mesma chance de Fragmento com cartas bloqueadas');
  s.montePesos={primordial:0};
  for(let i=0;i<6;i++)M.drawCycleCards(s,4000+i);
  same(s.supports.blue,[null,null,null],'nada entra: as 3 do deck estão bloqueadas');
  assert(s.events.some(e=>/Papakill \(Lendário\): Carta Lendária: só pode ser usada 1 vez por partida; nenhuma carta nova neste reset\./.test(e.text))||
   s.events.some(e=>/nenhuma carta nova neste reset/.test(e.text)),'o registro explica');
  // Na rodada nova, as não Lendárias voltam a sair.
  s.phase='round-end';M.continueRound(s,5000);
  for(let i=0;i<12&&!s.supports.blue.some(Boolean);i++)M.drawCycleCards(s,6000+i);
  const ids=s.supports.blue.filter(Boolean).map(x=>x.id);
  assert(ids.length&&ids.every(id=>id!=='papakill'),'volta a sair carta do deck, nunca a Lendária usada: '+ids);
 }
 // A IA usa o mesmo motivo (supportReason): carta bloqueada nunca é escolhida.
 assert(read('js/penxy/ia.js').includes('if(M.supportReason(s,index,target.id,actor))continue;'));
}
// ---------- Seleção, DECK e textos ----------
{
 const tela=read('js/selecao/tela.js'),deckJs=read('js/ui/deck.js'),css=read('css/deck.css');
 assert(tela.includes("pools[team]=members.some(seat=>seat.controller==='player')?[...own]:[...(lider?seatsSupports[lider.id]:own)];"),'equipe de bots: o deck do Líder');
 assert(tela.includes("seatsSupports[seat.id]=col?.deck||col?.supports||own;"),'cada bot com o próprio deck');
 for(const s of ['Seu deck','Máx. 1 Lendária','Trocar esta carta','Pôr no deck','Cancelar troca','C.trocarApoio(entra,sai)','No deck','Fora do deck'])assert(deckJs.includes(s),'DECK: '+s);
 assert(!/Tirar do monte|Pôr no monte|No monte/.test(deckJs),'o monte saiu do DECK');
 for(const s of ['.deck-meu{','.deck-meu-carta','.deck-selo-deck','@keyframes deck-alvo'])assert(css.includes(s),'CSS: '+s);
 assert(read('js/ui/recarregamento.js').includes('Só as 3 cartas de apoio do seu deck saem na partida: cada uma 1 vez por rodada; a Lendária, 1 vez por partida.'));
 assert(read('js/penxy/interface.js').includes("' · Lendária: 1 vez por partida':' · 1 vez por rodada'"),'mão de apoios diz a regra');
}
console.log('PASS deck de apoios: 3 cartas escolhidas no DECK (máx. 1 Lendária), contas antigas e bots, só o deck na partida, 1 vez por rodada, Lendária 1 vez por partida.');
})().catch(e=>{console.error(e);process.exit(1);});
