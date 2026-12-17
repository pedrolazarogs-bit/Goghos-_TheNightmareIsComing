// v1.0.0: Casual (padrão, sem banimentos) e Ranked (só os dois Líderes banem, 2 cada). O Ranked exige a conta com
// 1.200 troféus e 7 personagens (v1.2.1): a conta de teste abaixo cumpre os dois (um armazenamento falso, antes dos módulos).
const assert=require('node:assert/strict');
const store={};
globalThis.localStorage={getItem:k=>Object.hasOwn(store,k)?store[k]:null,setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];}};
const elegivel={dataVersion:1,reset:'v1.0.0',trophies:1800,characters:['Mike','Stally','Elish','Sam','Penxy','Nully','Eletric','Daztirry']};
store['goghos.sanctuary.v1']=JSON.stringify(elegivel);
const S=require('../js/selecao/modelo.js');
const M=require('../js/penxy/battle.js');
const C=require('../js/ui/conta.js');
assert(C.ranked().ok,'conta de teste elegível ao Ranked');

// Ordem clássica (base): oito banimentos alternados (Líderes primeiro) e oito escolhas em serpente.
assert.equal(S.ORDER.length,16);
assert.deepEqual(S.ORDER.slice(8).map(o=>o.type),Array(8).fill('pick'));
assert.deepEqual(S.ORDER.slice(8).map(o=>S.seatById(o.seat).team),['blue','red','red','blue','blue','red','red','blue']);
assert.deepEqual(S.SEATS.filter(s=>s.leader).map(s=>s.id),['red-0','blue-0']);
assert.deepEqual(S.SEATS.filter(s=>s.controller==='player').map(s=>s.id),['blue-2']);
assert.equal(S.SEATS.filter(s=>s.controller==='bot').length,7);
assert.deepEqual(S.SEATS.filter(s=>s.controller==='bot').map(s=>s.name),['Bot1','Bot2','Bot3','Bot4','Bot5','Bot6','Bot7']);
assert.equal(S.TURN_MS,30000);
assert.equal(S.BANS_PER_LEADER,2);
// Casual: só as oito escolhas da ordem. Ranked: 4 banimentos dos Líderes (a equipe que escolhe depois bane primeiro) e as escolhas.
{
 const casual=S.create(M.deck,{order:'classica'});
 assert.equal(casual.fila,'casual');assert(casual.semBanimentos);
 assert.deepEqual(casual.order,S.ORDER.slice(8),'Casual: as escolhas da ordem clássica, sem banimentos');
 const ranked=S.create(M.deck,{order:'classica',fila:'ranked'});
 assert.equal(ranked.fila,'ranked');assert.equal(ranked.semBanimentos,false);
 assert.equal(ranked.order.length,12);
 assert.deepEqual(ranked.order.slice(0,4),[{type:'ban',seat:'red-0'},{type:'ban',seat:'blue-0'},{type:'ban',seat:'red-0'},{type:'ban',seat:'blue-0'}]);
 assert.deepEqual(ranked.order.slice(4),S.ORDER.slice(8));
}

// v0.93.0: a ordem é sorteada a cada seleção. A ordem clássica (acima) só vale quando pedida.
{
 // Sorteio com semente (mulberry32), para o teste dar sempre o mesmo resultado.
 const seq=k=>{let a=k>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let x=Math.imul(a^(a>>>15),1|a);x=(x+Math.imul(x^(x>>>7),61|x))^x;return ((x^(x>>>14))>>>0)/4294967296;};};
 const first={},last={},where={};
 for(let k=1;k<=4000;k++){
  const fila=k%2?'casual':'ranked',s=S.create(M.deck,{random:seq(k),fila});
  assert.equal(s.fila,fila);
  const picks=s.order.filter(o=>o.type==='pick').map(o=>S.seatById(o.seat).team),bans=s.order.filter(o=>o.type==='ban');
  const F=picks[0],O=F==='blue'?'red':'blue';
  assert.equal(new Set(s.order.filter(o=>o.type==='pick').map(o=>o.seat)).size,8,'cada lugar escolhe uma vez');
  assert.deepEqual(picks,[F,O,O,F,F,O,O,F],'serpente 1-2-2-2-1');
  if(fila==='casual')assert.equal(bans.length,0,'Casual sem banimentos');
  else{
   assert(s.order.slice(0,4).every(o=>o.type==='ban'),'banimentos antes das escolhas');
   assert.deepEqual(bans.map(o=>o.seat),[O,F,O,F].map(t=>t+'-0'),'só os Líderes banem, alternando: quem bane por último escolhe primeiro');
  }
  const p=S.position(s,'blue-2');where[p]=(where[p]||0)+1;
  const ps=s.order.filter(o=>o.type==='pick');
  first[ps[0].seat]=(first[ps[0].seat]||0)+1;last[ps[7].seat]=(last[ps[7].seat]||0)+1;
  assert.equal(S.current(s).seat.id,s.order[0].seat,'a seleção segue a ordem sorteada');
 }
 // O jogador (blue-2) escolhe em qualquer posição, inclusive primeiro e último, com chances parecidas (~1/8).
 assert.deepEqual(Object.keys(where).map(Number).sort((a,b)=>a-b),[1,2,3,4,5,6,7,8]);
 for(const n of Object.values(where))assert(Math.abs(n/4000-1/8)<0.025,'posição do jogador perto de 1/8: '+JSON.stringify(where));
 assert(first['blue-2']>300&&last['blue-2']>300,'o jogador às vezes escolhe primeiro e às vezes por último');
 assert.equal(Object.keys(first).length,8,'qualquer lugar pode escolher primeiro');
 // Ordem pronta (dos testes) é usada como veio; uma ordem inválida é trocada por um sorteio.
 const pronta=S.drawOrder(seq(7));
 assert(S.validOrder(pronta));
 assert.deepEqual(S.create(M.deck,{order:pronta}).order,pronta.filter(o=>o.type==='pick'));
 assert.equal(S.create(M.deck,{order:[{type:'ban',seat:'blue-2'}]}).order.length,8);
 assert.equal(S.validOrder(S.ORDER.slice(1)),false);
 // A posição do jogador segue a ordem: com blue-2 por último, só escolhe na 8ª vez.
 const ultimo=S.ORDER.map(o=>o.type==='pick'&&o.seat==='blue-2'?{...o,seat:'blue-3'}:o.type==='pick'&&o.seat==='blue-3'?{...o,seat:'blue-2'}:o);
 const u=S.create(M.deck,{order:ultimo,banimentos:false});
 assert.equal(S.position(u,'blue-2'),8);
 let vez=0;while(S.current(u)&&S.current(u).seat.id!=='blue-2'){assert(S.act(u,S.current(u).seat.id,S.botChoice(u),'bot'));vez++;}
 assert.equal(vez,7,'o jogador escolhe por último');assert.equal(S.current(u).number,8);
}

// Validação das ações (Ranked, na ordem clássica: o Líder vermelho bane primeiro).
const s=S.create(M.deck,{order:'classica',fila:'ranked'});
// v1.12.0: o Dabby Edy (só do Multiplayer local) também fica fora da seleção nos outros modos, com o selo EM BREVE.
assert.equal(S.available(s).length,M.deck.length-2-M.deck.filter(c=>c.multiplayerOnly).length,'os dois deuses ficam fora da seleção (v0.88.0)');
assert.equal(S.current(s).seat.id,'red-0');
assert.equal(S.act(s,'blue-0',0),false,'Só o lugar da vez age');
assert.equal(S.act(s,'red-0',-1),false);
assert.equal(S.act(s,'red-0',1.5),false);
assert.equal(S.act(s,'red-0',M.deck.length),false);
const strongest=S.botChoice(s,()=>0);
assert.equal(strongest,S.available(s).sort((a,b)=>s.power[b]-s.power[a]||a-b)[0],'Os bots começam pelos personagens mais fortes');
assert.notEqual(M.deck[strongest].name,'Zeneerian','deuses fora da seleção');
assert(S.act(s,'red-0',strongest,'bot'));
assert.deepEqual(S.statusOf(s,strongest),{type:'ban',seat:S.seatIn(s,'red-0')}); // v0.99.12: os bots têm apelidos sorteados (placar).
assert(!S.available(s).includes(strongest));
assert.equal(S.act(s,'blue-0',strongest),false,'Banido não volta a ficar disponível');
assert.equal(S.current(s).seat.id,'blue-0');assert.equal(S.current(s).number,2);

// Seleção completa: sorteios de bots e de tempo esgotado só usam personagens disponíveis.
for(let run=0;run<50;run++){
 const fila=run%3?'casual':'ranked',draft=S.create(M.deck,{fila});
 assert.equal(draft.bans.length,0);
 while(S.current(draft)){
  const turn=S.current(draft),choice=run%2?S.botChoice(draft):S.autoChoice(draft);
  assert(S.available(draft).includes(choice));
  assert(S.act(draft,turn.seat.id,choice,run%2?'bot':'tempo'));
 }
 assert.equal(draft.phase,'done');
 assert.equal(S.current(draft),null);
 assert.equal(S.botChoice(draft),null);
 const result=S.lineups(draft);
 assert.equal(result.player,'blue-2');
 const all=[...result.blue,...result.red];
 assert.equal(new Set(all).size,8);
 for(const ban of draft.bans)assert(!all.includes(ban.index),'Banido não entra em campo');
 assert.equal(draft.bans.length,fila==='ranked'?4:0,'Ranked: 4 banimentos; Casual: nenhum');
 assert(draft.bans.every(b=>['red-0','blue-0'].includes(b.seat)),'só os Líderes banem');
 assert.equal(new Set([...all,...draft.bans.map(b=>b.index)]).size,fila==='ranked'?12:8,'sem banimento repetido');
 assert.equal(JSON.stringify(JSON.parse(JSON.stringify(draft))),JSON.stringify(draft));

 // A arena recebe exatamente as equipes escolhidas e o lugar do jogador.
 const battle=M.create();
 assert.equal(result.fila,fila);
 assert(M.start(battle,0,{...result,draft:{bans:draft.bans.map(b=>({seat:b.seat,name:draft.names[b.index],index:b.index}))}}));
 assert.equal(battle.playerId,'blue-2');
 assert.deepEqual(battle.lineups,{blue:result.blue,red:result.red});
 assert.equal(battle.cards.find(c=>c.id==='blue-2').controller,'player');
 assert.equal(battle.cards.filter(c=>c.controller==='bot').length,7);
 for(const seat of S.SEATS)assert.equal(battle.cards.find(c=>c.id===seat.id).art,draft.picks[seat.id]);
 assert.equal(battle.fila,fila);
 assert.equal(battle.events.some(e=>e.type==='seleção'&&e.text.startsWith('Banidos: ')),fila==='ranked');
}

// Equipes inválidas são recusadas sem alterar a arena. v1.0.0: repetir personagem vale (coleções pequenas), menos a
// Penxy (índice 5), que é única na partida.
const base={blue:[0,1,3,4],red:[5,9,11,12],player:'blue-2'};
for(const invalid of [{...base,player:'red-1'},{...base,player:'blue-4'},{...base,blue:[5,1,3,4]},{...base,blue:[0,1,3]}]){
 const battle=M.create(),before=JSON.stringify(battle);
 assert.equal(M.start(battle,0,invalid),false);
 assert.equal(JSON.stringify(battle),before);
}
{const ok=M.create();assert(M.start(ok,0,{...base,red:[0,9,11,12]}),'repetição permitida (Unicorn nas duas equipes)');}
// Ranked sem os requisitos da conta: a série não começa (conferido também na lógica, não só na tela).
store['goghos.sanctuary.v1']=JSON.stringify({...elegivel,trophies:1199});
assert.equal(C.ranked().ok,false,'1.199 troféus não bastam (precisa de 1.200)');
{const b=M.create(),before=JSON.stringify(b);assert.equal(M.start(b,0,{...base,fila:'ranked'}),false);assert.equal(JSON.stringify(b),before);
 assert.equal(S.create(M.deck,{fila:'ranked'}).fila,'casual','a seleção vira Casual sem os requisitos');
 const c=M.create();assert(M.start(c,0,{...base,fila:'casual'}));assert.equal(c.fila,'casual');}
store['goghos.sanctuary.v1']=JSON.stringify(elegivel);
// A lista antiga continua aceitando o índice do personagem.
const legacy=M.create();assert(M.start(legacy,0,M.roster.indexOf('Sam')));assert.equal(legacy.playerId,'blue-0');assert.equal(legacy.draft,undefined);
console.log('PASS seleção: Casual sem banimentos, Ranked com 4 banimentos dos Líderes, escolhas, bots, tempo esgotado e equipes entregues à arena.');

// v1.0.1 · Repetições: no Casual quem joga pode escolher um personagem já escolhido por outro lugar; os bots continuam
// preferindo personagens livres. No Ranked ninguém repete enquanto houver outra opção. Penxy nunca se repete.
{
 const deck=require('../js/penxy/battle.js').deck;
 const idx=n=>deck.findIndex(c=>c.name===n);
 for(const fila of ['casual','ranked']){
  for(let k=0;k<40;k++){
   const st=S.create(deck,{mode:'solo',fila,random:Math.random});
   // Avança bans e escolhas dos bots até a vez de quem joga.
   while(S.current(st)&&S.current(st).seat.controller!=='player'){const t=S.current(st);assert(S.act(st,t.seat.id,S.botChoice(st),'bot'));}
   const t=S.current(st);if(!t)continue;
   const picked=Object.values(st.picks),opts=S.optionsFor(st,t);
   const repeatable=picked.filter(i=>deck[i].name!=='Penxy');
   if(fila==='casual'){
    assert.equal(S.allowsRepeats(st),true);
    for(const i of repeatable)if(!st.bans.some(b=>b.index===i)&&(!st.colecoes?.[t.seat.id]||st.colecoes[t.seat.id].includes(i)))assert(opts.includes(i),'Casual: '+deck[i].name+' já escolhido continua disponível para quem joga');
    if(picked.includes(idx('Penxy')))assert(!opts.includes(idx('Penxy')),'Penxy nunca se repete');
    if(repeatable.length&&opts.some(i=>picked.includes(i))){const rep=opts.find(i=>picked.includes(i));assert(S.act(st,t.seat.id,rep),'Casual: escolher o repetido é aceito');}
   }else{
    assert.equal(S.allowsRepeats(st),false);
    const livres=opts.filter(i=>!picked.includes(i));
    if(livres.length)assert(opts.every(i=>!picked.includes(i)),'Ranked: com opção livre, nenhum repetido');
   }
  }
 }
 // Bots no Casual: preferem personagens livres (sem repetir enquanto a coleção tiver outro).
 for(let k=0;k<40;k++){
  const st=S.create(deck,{mode:'solo',fila:'casual',random:Math.random});
  while(S.current(st)){const t=S.current(st);const choice=t.seat.controller==='player'?S.autoChoice(st):S.botChoice(st);
   if(t.seat.controller==='bot'){const livres=S.availableFor(st,t.seat.id,true).filter(i=>!Object.values(st.picks).includes(i));if(livres.length)assert(!Object.values(st.picks).includes(choice),'bot no Casual prefere personagem livre');}
   assert(S.act(st,t.seat.id,choice,'bot'));}
 }
 console.log('PASS repetições: no Casual quem joga pode repetir um personagem já escolhido; no Ranked não; Penxy nunca se repete; bots preferem livres.');
}
