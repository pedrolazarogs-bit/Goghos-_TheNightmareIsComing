// v1.0.0: Ranking local (contas dos bots) e Boosters de apoio pela conta central. Antes (v0.99.13) os bots tinham um
// retrospecto inventado e a loja de apoios guardava a coleção sozinha; agora cada bot tem uma conta salva com troféus,
// moedas, vitórias e derrotas, personagens, apoios e histórico, e começa como uma conta nova (as mesmas regras de quem
// joga, js/ui/conta.js). A loja de apoios cobra pela conta (trava e número do pedido) com os preços de js/ui/economia.js.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
// Os módulos rodam num contexto vm: compara pelo conteúdo (arrays e objetos de outro realm).
const plain=v=>JSON.parse(JSON.stringify(v)),same=(a,b,m)=>assert.deepEqual(plain(a),plain(b),m);
const MODULOS=['js/lab/characters.js','js/lab/supports.js','js/penxy/profiles.js','js/ui/economia.js','js/ui/conta.js','js/ui/placar.js','js/ui/pacotes-modelo.js'];
const CODIGO=MODULOS.map(f=>[f,read(f)]);
function carregar(ctx){ctx.globalThis=ctx;ctx.window=ctx;vm.createContext(ctx);for(const [f,src] of CODIGO)vm.runInContext(src,ctx,{filename:f});return ctx;}
function sandbox(initial={}){
 const store={...initial};
 const localStorage={getItem:k=>Object.hasOwn(store,k)?store[k]:null,setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];}};
 const ctx=carregar({localStorage,console});
 return {P:ctx.GoghosPlacar,B:ctx.GoghosPacotes,C:ctx.GoghosConta,E:ctx.GoghosEconomia,store,ctx};
}
const perfil=store=>JSON.parse(store['goghos.sanctuary.v1']);
const comMoedas=(store,coins)=>{store['goghos.sanctuary.v1']=JSON.stringify({...perfil(store),coins});};
// Sorteio determinístico para os testes.
const semente=s=>()=>(s=(s*16807)%2147483647)/2147483647;

(async()=>{
// ---------- Placar e contas dos bots ----------
{
 const {P,C,E,store}=sandbox();
 assert.equal(P.profiles.length,20,'20 bots com nome');
 assert.equal(new Set(P.profiles.map(p=>p.id)).size,20);
 for(const p of P.profiles)assert(fs.existsSync(path.join(__dirname,'..',p.avatar)),p.name+': avatar existe');
 assert(fs.existsSync(path.join(__dirname,'..',P.PLAYER_AVATAR)));
 // Nenhum apelido fixo no código: sem apelido salvo, "Jogador" (ou "Jogador 1"/"Jogador 2" com duas pessoas).
 assert.equal(P.playerName(),'Jogador');assert.equal(P.playerName(1,true),'Jogador 1');assert.equal(P.playerName(2),'Jogador 2');
 // Apelido: limpa tags e controles, corta em 16 letras e vale só para o Jogador 1.
 assert.equal(P.setNickname('  <b>Mestre\u0007  das   Cartas</b> '),'bMestre das Cart');
 assert.equal(P.playerName(),'bMestre das Cart');assert.equal(P.playerName(2,true),'Jogador 2');
 assert.equal(P.setNickname(''),'');assert.equal(P.playerName(1,true),'Jogador 1');assert(!('goghos.apelido.v1' in store));
 // Reset único: todo bot começa como conta nova (0 troféus, 0 moedas, 0 partidas, os 3 personagens e os 2 apoios iniciais).
 for(const p of P.profiles){
  const a=P.botAccount(p.id);
  same([a.trophies,a.coins,a.matches,a.wins,a.losses],[0,0,0,0,0],p.id);
  same(a.characters,['Mike','Stally','Elish'],p.id);same(a.ownedSupports,['bandeide','na-moleira'],p.id);
  assert.equal(P.botSkill(p.id),0.2,'nível de jogo inicial');
  same(P.collectionOf(p.id),{characters:['Mike','Stally','Elish'],supports:['bandeide','na-moleira'],deck:['bandeide','na-moleira'],skill:0.2,ultras:[]}); // v1.8.0: cartas ULTRA usáveis do bot
 }
 const bots=JSON.parse(store['goghos.bots.v1']);
 same([bots.dataVersion,bots.reset],[E.DADOS.versao,E.DADOS.reset],'versão dos dados gravada: o reset não se repete');
 // Tiers do ranking: faixas crescentes com os ícones da tela de estatísticas.
 same(P.TIERS.map(t=>t.id),['F','D','C','B','A','S','SS','SSS']);
 for(const t of P.TIERS)assert(fs.existsSync(path.join(__dirname,'..',t.icon)),t.icon);
 assert.equal(P.tierOf(0).id,'F');assert.equal(P.tierOf(119).id,'F');assert.equal(P.tierOf(120).id,'D');assert.equal(P.tierOf(5000).id,'SSS');
 assert.equal(P.nextTier(130).id,'C');assert.equal(P.nextTier(2400),null);
 // Sorteio de bots: um por vaga, sem repetir, respeitando os já atribuídos.
 const seats=['red-0','red-1','red-2','red-3','blue-1','blue-2','blue-3'];
 const drawn=P.draw(seats,()=>0.5,{'red-0':'capuz-rosa'});
 assert.equal(drawn['red-0'],'capuz-rosa');assert.equal(new Set(Object.values(drawn)).size,seats.length);
 // Classificação: jogador + 20 bots, posições 1..21; todos empatados em 0 no começo.
 const table=P.standings();
 assert.equal(table.length,21);same(table.map(r=>r.rank),Array.from({length:21},(_,i)=>i+1));
 assert(table.every(r=>r.trophies===0&&r.winRate===null&&!r.ranked));
 const me=table.find(r=>r.id==='player');assert(me.human);same(me.characters,['Mike','Stally','Elish']);
 // A série conta uma vez só (mesmo botMatch). O bot que jogou recebe o próprio resultado; os outros jogam uma série de fundo.
 const bot=P.profiles[0].id,outro=P.profiles[1].id;
 const summary={botMatch:'serie-1',fila:'casual',jogadores:[{venceu:true,recompensas:{trofeus:30,moedas:60,xp:90}}],bots:[{botId:bot,venceu:false,recompensas:{trofeus:-25,moedas:20,xp:5}}]};
 assert.equal(await P.register(summary),true);assert.equal(await P.register(summary),false,'a mesma série não conta duas vezes');
 const a=P.botAccount(bot);
 same([a.trophies,a.losses,a.wins,a.matches],[0,1,0,1],'troféus nunca ficam negativos');
 assert(a.coins>=0&&a.coins<=300,'v1.1.1: a série não dá moedas; o bot só ganha as das missões (até 3 de 100; pode ter gastado)');
 assert.equal(P.botAccount(outro).matches,1,'série de fundo dos bots que não jogaram');
 // O placar não mexe na conta de quem joga: ela é somada pela tela de estatísticas (conta.registrarPartida).
 same([C.perfil().trophies,C.perfil().wins],[0,0]);
 assert.equal(await P.register({botMatch:'',jogadores:[]}),false,'resumo sem série não conta');
 // Troféus de quem joga vêm da conta (o mesmo saldo do menu).
 store['goghos.sanctuary.v1']=JSON.stringify({...perfil(store),trophies:640});
 assert.equal(P.standings().find(r=>r.id==='player').trophies,640);
}
// Progressão simulada: os bots jogam, ganham moedas e gastam como uma pessoa (personagens e Boosters), sempre sem saldo
// negativo, sem repetir item e sem perder os iniciais. A dificuldade vem só da experiência (nível de jogo), nunca de atributos.
{
 const {P,C,E}=sandbox(),rnd=semente(11);
 for(let i=0;i<60;i++){
  const ids=P.profiles.slice(0,3).map(p=>p.id);
  assert(P.commit({botMatch:'s'+i,fila:'casual',jogadores:[{venceu:i%2===0}],bots:ids.map((id,k)=>({botId:id,venceu:(i+k)%2===1,desempenho:40+k*10}))},rnd));
 }
 let compraram=0,ranked=0;
 for(const p of P.profiles){
  const a=P.botAccount(p.id);
  assert(a.coins>=0,p.id+': saldo nunca negativo');
  assert.equal(new Set(a.characters).size,a.characters.length,p.id+': sem personagem repetido');
  assert.equal(new Set(a.ownedSupports).size,a.ownedSupports.length,p.id+': sem apoio repetido');
  for(const n of E.INICIAL.personagens)assert(a.characters.includes(n),p.id+': inicial '+n);
  for(const id of E.INICIAL.apoios)assert(a.ownedSupports.includes(id),p.id+': apoio inicial '+id);
  assert(a.characters.every(n=>C.COLECAO.includes(n)),p.id+': só personagens da coleção');
  assert.equal(a.matches,a.wins+a.losses);assert(a.matches>=60);
  const s=P.botSkill(p.id);assert(s>=0.2&&s<=1);
  if(a.characters.length>3||a.ownedSupports.length>2)compraram++;
  if(C.statusRanked(a).ok)ranked++;
  assert(a.history.length<=E.BOTS.historico,'histórico limitado');
 }
 assert(compraram>=15,'a maioria dos bots já comprou algo: '+compraram);
 // Ranked: o sorteio pega primeiro os bots que cumprem os requisitos e têm troféus perto dos de quem joga.
 const escolhidos=Object.values(P.draw(['red-0','red-1','red-2','red-3'],()=>0,{},{fila:'ranked',trofeus:1800}));
 const ok=escolhidos.filter(id=>C.statusRanked(P.botAccount(id)).ok).length;
 assert.equal(ok,Math.min(4,ranked),'bots elegíveis primeiro no Ranked');
}
// Dados antigos (sem a versão nova): os bots voltam ao começo uma vez só.
{
 const velho={'goghos.bots.v1':JSON.stringify({bots:{'capuz-rosa':{trophies:2000,coins:5000,characters:['Sam']}},matches:['x']})};
 const {P,store}=sandbox(velho);
 same([P.botAccount('capuz-rosa').trophies,P.botAccount('capuz-rosa').coins],[0,0]);
 const salvo=JSON.parse(store['goghos.bots.v1']);salvo.bots['capuz-rosa']={...salvo.bots['capuz-rosa'],trophies:900};store['goghos.bots.v1']=JSON.stringify(salvo);
 const {P:P2}=sandbox(store);assert.equal(P2.botAccount('capuz-rosa').trophies,900,'o reset não se repete');
}
// Armazenamento bloqueado: o placar segue na memória, sem quebrar a tela.
{
 const ctx=carregar({localStorage:{getItem:()=>{throw new Error('bloqueado');},setItem:()=>{throw new Error('bloqueado');},removeItem:()=>{}},console});
 const P=ctx.GoghosPlacar;
 assert.equal(P.playerName(),'Jogador');assert.equal(P.standings().length,21);
 assert.equal(await P.register({botMatch:'x',jogadores:[{venceu:true}],bots:[]}),true);
}
console.log('PASS placar: 20 bots com conta própria (reset único), progressão simulada sem saldo negativo, Ranked com bots elegíveis e série contada uma vez.');

// ---------- Coleção e Boosters de apoio ----------
{
 const {B,store}=sandbox();
 same(B.starters,['bandeide','na-moleira']);
 assert.equal(B.PACKS.apoio.price,300);assert.equal(B.PACKS.brilhante.price,800);assert.equal(B.PACKS.brilhante.min,'epico');
 for(const c of B.catalog){assert(fs.existsSync(path.join(__dirname,'..',c.card)),c.id+': arte da carta');assert(c.rarity in B.rarities);}
 let v=B.view();
 assert.equal(v.coins,0);assert(v.free);assert.equal(v.pending,null);
 same(v.unlocked.map(c=>c.id),['bandeide','na-moleira']);
 assert.equal(v.unlocked.length+v.locked.length,B.catalog.length);
 // Chances: somam 100%. O Brilhante só traz Épica ou Lendária. v1.0.1: o primeiro (grátis) sempre traz carta nova, então
 // as chances dele se dividem só entre as raridades com carta bloqueada (v1.6.0: 27:10:3); os outros seguem a tabela fixa.
 const sum=list=>list.reduce((a,o)=>a+o.chance,0);
 const gratis=Object.fromEntries(B.odds('apoio').map(o=>[o.rarity,o.chance]));
 assert.equal(gratis.comum,0);assert(Math.abs(gratis.lendario-3/40)<1e-9,'Lendária no grátis: 3/40');
 same(B.odds('brilhante').filter(o=>o.chance).map(o=>[o.rarity,o.chance,o.repeat]),[['epico',0.9,false],['lendario',0.1,false]]);
 assert(Math.abs(sum(B.odds('apoio'))-1)<1e-9);assert(Math.abs(sum(B.odds('brilhante'))-1)<1e-9);
 assert(B.odds('brilhante').every(o=>['epico','lendario'].includes(o.rarity)||o.chance===0));
 assert(B.pool('brilhante').every(c=>['epico','lendario'].includes(c.rarity)));
 // O primeiro Booster de Apoio é grátis; o Brilhante sempre custa 800 (v1.6.0).
 assert.equal(B.cost('apoio'),0);assert.equal(B.cost('brilhante'),800);
 same(B.status('brilhante'),{pack:'brilhante',can:false,reason:'coins',price:800,left:B.pool('brilhante').length,missing:800});
 const first=await B.open(()=>0,'apoio');
 assert.equal(first.spent,0);assert(B.catalog.some(c=>c.id===first.card.id));
 v=B.view();assert(!v.free);assert.equal(v.coins,0);assert.equal(v.pending.id,first.card.id);
 // Carta pendente: se a página fechar no meio da revelação, volta sem cobrar de novo.
 const again=await B.open(()=>0.99,'apoio');assert(again.resumed);assert.equal(again.card.id,first.card.id);assert.equal(B.view().coins,0);
 assert(await B.acknowledge(first.card.id));v=B.view();assert.equal(v.pending,null);
 assert(v.unlocked.some(c=>c.id===first.card.id));assert(v.fresh.includes(first.card.id),'carta nova marcada até ser vista');
 assert(await B.markSeen(first.card.id));assert(!B.view().fresh.includes(first.card.id));
 // Sem moedas, o segundo não abre (e nada é cobrado).
 same(await B.open(()=>0.5,'apoio'),{error:'coins'});assert.equal(B.view().coins,0);
 // Segundo Booster: 300 moedas (v1.6.0). Com 0.7 cai em Raro (60–87%), que ainda tem carta bloqueada: carta nova.
 comMoedas(store,350);
 const second=await B.open(()=>0.7,'apoio');assert.equal(second.spent,300);assert.equal(second.duplicate,false);await B.acknowledge(second.card.id);
 assert.equal(B.view().coins,50);assert.notEqual(second.card.id,first.card.id,'carta nova é uma ainda bloqueada');assert.equal(second.card.rarity,'raro');
 // v1.0.1: com 0.3 cai em Comum (0–60%); as duas Comuns já são da conta, então vem uma repetida, que devolve 40 moedas
 // e não muda a coleção. O mesmo número de pedido nunca cobra duas vezes (clique duplo, duas abas).
 comMoedas(store,1000);
 const antesRep=B.view().unlocked.map(c=>c.id);
 const pedido='pedido-teste-1',um=await B.open(()=>0.3,'apoio',pedido);
 assert.equal(um.duplicate,true);assert.equal(um.refund,40);assert.equal(um.card.rarity,'comum');assert(antesRep.includes(um.card.id));
 assert.equal(B.view().pending.id,um.card.id,'a repetida também espera a revelação');
 const de_novo=await B.open(()=>0.9,'apoio');assert(de_novo.resumed&&de_novo.duplicate&&de_novo.refund===40,'a revelação retomada continua repetida');
 await B.acknowledge(um.card.id);same(B.view().unlocked.map(c=>c.id),antesRep,'repetida não muda a coleção');
 assert(!B.view().fresh.includes(um.card.id),'repetida não ganha o selo de nova');
 same(await B.open(()=>0.3,'apoio',pedido),{error:'repetido'});assert.equal(B.view().coins,740);
 assert(perfil(store).history.some(h=>h.tipo==='booster'&&h.valor===-260&&/repetida/.test(h.texto||h.descricao||JSON.stringify(h))),'histórico: repetida com o valor líquido');
 // Com moedas, o Brilhante traz Épica ou Lendária.
 comMoedas(store,2000);
 if(B.pool('brilhante').length){const shiny=await B.open(()=>0,'brilhante');assert(['epico','lendario'].includes(shiny.card.rarity));assert.equal(shiny.spent,800);await B.acknowledge(shiny.card.id);}
 // Histórico da conta: cada Booster fica registrado com o valor pago.
 const hist=perfil(store).history.filter(h=>h.tipo==='booster');assert(hist.length>=4);assert(hist.some(h=>h.valor===-300));
 // Coleção completa: os Boosters avisam e não cobram.
 store['goghos.sanctuary.v1']=JSON.stringify({...perfil(store),coins:999,usedWelcomeSupportPack:true,ownedSupports:B.catalog.map(c=>c.id)});
 assert.equal(B.status('apoio').reason,'complete');same(await B.open(()=>0,'apoio'),{error:'complete'});assert.equal(B.view().coins,999);
 // Perfil corrompido não quebra a loja.
 store['goghos.sanctuary.v1']='{corrompido';assert.equal(B.view().coins,0);
}
// Sorteio por raridade: o peso da raridade é dividido entre as cartas dela (lendária continua rara).
{
 const {B}=sandbox(),counts={},rnd=semente(7),N=1500;
 for(let i=0;i<N;i++){const {B:b}=sandbox();const r=await b.open(rnd,'apoio');counts[r.card.rarity]=(counts[r.card.rarity]||0)+1;}
 const odds=Object.fromEntries(B.odds('apoio').map(o=>[o.rarity,o.chance]));
 for(const [rarity,n] of Object.entries(counts))assert(Math.abs(n/N-odds[rarity])<0.04,rarity+' perto da chance anunciada');
}
// v1.0.1 · Balanceamento: chances fixas. Mesmo com só Lendárias bloqueadas, a Lendária continua em 3% no de Apoio e 10%
// no Brilhante (v1.6.0); o resto vem repetido e devolve moedas (Comum 40, Raro 60, Épico 120).
{
 const {B,C,store}=sandbox();
 const lendarias=B.catalog.filter(c=>c.rarity==='lendario').map(c=>c.id),outras=B.catalog.filter(c=>c.rarity!=='lendario').map(c=>c.id);
 store['goghos.sanctuary.v1']=JSON.stringify({...C.nova(),coins:100000,usedWelcomeSupportPack:true,ownedSupports:outras});
 const ap=Object.fromEntries(B.odds('apoio').map(o=>[o.rarity,o]));
 same(['comum','raro','epico','lendario'].map(r=>[ap[r].chance,ap[r].repeat]),[[0.6,true],[0.27,true],[0.1,true],[0.03,false]]);
 same([ap.comum.refund,ap.raro.refund,ap.epico.refund,ap.lendario.refund],[40,60,120,200]);
 const br=Object.fromEntries(B.odds('brilhante').map(o=>[o.rarity,o.chance]));assert.equal(br.lendario,0.1);
 // Sorteio de 2000 Brilhantes (cada um numa cópia dessa conta): ~10% Lendária nova, o resto Épica repetida (+120).
 const rnd=semente(11),N=2000;let novas=0,devolvido=0;
 for(let i=0;i<N;i++){
  const p=JSON.parse(store['goghos.sanctuary.v1']);const r=B.openFor(p,'brilhante',rnd);
  if(r.duplicate){assert.equal(r.card.rarity,'epico');devolvido+=r.refund;assert.equal(p.coins,100000-800+120);}
  else{assert(lendarias.includes(r.card.id));novas++;assert(p.ownedSupports.includes(r.card.id));}
 }
 assert(Math.abs(novas/N-0.1)<0.025,'Lendária perto de 10%: '+novas/N);
 assert.equal(devolvido,(N-novas)*120);
 // Com a coleção completa, os Boosters continuam bloqueados (nada novo para tirar).
 store['goghos.sanctuary.v1']=JSON.stringify({...perfil(store),ownedSupports:B.catalog.map(c=>c.id)});
 assert.equal(B.status('apoio').reason,'complete');assert.equal(B.status('brilhante').reason,'complete');
}
console.log('PASS boosters de apoio: Bandeide e Na Moleira iniciais, primeiro grátis e sempre novo, 300/800 moedas (v1.6.0), chances fixas (Lendária 3% e 10%), repetida devolve moedas, pedido único e carta pendente.');

// ---------- Telas (estrutura e estilo do jogo) ----------
{
 const rank=read('js/ui/rank.js'),loja=read('js/ui/loja.js'),rcss=read('css/rank.css'),lcss=read('css/loja.css'),modos=read('js/selecao/modos.js'),host=read('pacotes.html'),arena=read('arena-batalha.html'),menu=read('js/ui/cosmos_menu.js');
 // Sem documento, as telas não abrem (e não quebram).
 for(const [src,name] of [[rank,'GoghosRank'],[loja,'GoghosLoja']]){const ctx={GoghosPlacar:{},GoghosPacotes:{}};ctx.globalThis=ctx;vm.runInNewContext(src,ctx);assert.equal(ctx[name].abrir(),null);assert.equal(ctx[name].aberta(),false);}
 for(const src of [rank,loja])assert(src.includes("const calmo=()=>!!prefs().reducedMotion||!!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;"),'segue a preferência de movimento reduzido');
 for(const s of ['rank-podio','rank-lista','rank-eu','rank-lapis','rank-tier','rank-coroa','rank-ficha',"setAttribute('role','dialog')","setAttribute('aria-modal','true')"])assert(rank.includes(s),'rank: '+s);
 for(const s of ['loja-abas','loja-ficha','loja-heroi','loja-vitrine','loja-chances','loja-colecao','abre-pacote','abre-carta','abre-flash','abre-confete',"setAttribute('role','dialog')","setAttribute('aria-modal','true')"])assert(loja.includes(s),'loja: '+s);
 // Fonte do jogo e movimento reduzido nas duas telas.
 for(const [css,n] of [[rcss,'rank'],[lcss,'loja']]){
  assert(css.includes("'German Beauty'"),n+': fonte do jogo');
  assert(css.includes('.'+n+'.calmo,.'+n+'.calmo *{animation:none!important;transition:none!important}'),n+': movimento reduzido desliga as animações');
  assert(!/font:[^;}]*(system-ui|Arial|Segoe)/.test(css),n+': sem fonte de sistema');
 }
 // v1.0.0: a Loja fica no menu principal (o atalho saiu da tela de modos); o Ranking continua também na tela de modos.
 assert(!modos.includes('GoghosLoja')&&!modos.includes('modos-loja'),'sem Loja na tela de modos');
 assert(modos.includes('GoghosRank'),'atalho do Ranking na tela de modos');
 assert(menu.includes('GoghosLoja')&&menu.includes('GoghosDeck')&&menu.includes('GoghosRank'),'menu abre Loja, DECK e Ranking');
 for(const f of ['js/ui/economia.js','js/ui/conta.js','js/ui/placar.js','js/ui/pacotes-modelo.js','js/ui/rank.js','js/ui/loja.js','css/rank.css','css/loja.css'])assert(arena.includes(f),'arena carrega '+f);
 assert(arena.indexOf('js/ui/economia.js')<arena.indexOf('js/ui/conta.js')&&arena.indexOf('js/ui/conta.js')<arena.indexOf('js/ui/placar.js'),'economia, conta e placar, nessa ordem');
 assert(host.includes('js/ui/loja.js')&&host.includes('css/loja.css')&&host.includes('js/ui/conta.js'));
 assert(!/href="batalha\.html"/.test(host),'pacotes.html aponta para o projeto');
 assert(!fs.existsSync(path.join(__dirname,'..','js/ui/pacotes.js'))&&!fs.existsSync(path.join(__dirname,'..','css/pacotes.css')),'a tela antiga saiu');
}
console.log('PASS telas: Ranking com pódio, lista, apelido e ficha dos bots; Loja com abas, fichas, vitrines, chances e abertura animada.');
})().catch(e=>{console.error(e);process.exit(1);});
