// v1.1.0: Passe da Temporada 1 ("Sonho de Unicórnio"), aberto pelo botão S1 do menu. A Unicorn só sai pela trilha
// Premium paga: não tem preço na Loja, não cai em Booster e os bots não a compram. O XP de cada partida sobe o Passe e a
// série conta nas missões. Cada caso usa um armazenamento falso novo, num contexto vm (como os outros testes da conta).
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
 return {C:ctx.GoghosConta,E:ctx.GoghosEconomia,P:ctx.GoghosPlacar,store};
}
const salvo=store=>JSON.parse(store[KEY]);
const comConta=(extra={})=>{const {C}=sandbox();const a=C.nova();return {[KEY]:JSON.stringify({...a,...V,...extra})};};
const semente=s=>()=>(s=(s*16807)%2147483647)/2147483647;

(async()=>{
// ---------- Configuração do Passe ----------
{
 const {E,C}=sandbox();
 const P=E.PASSE;
 assert.equal(P.id,'s1');assert.equal(P.temporada,1);assert.equal(P.personagem,'Unicorn');assert.equal(P.nome,'Sonho de Unicórnio');
 assert.equal(P.niveis,30);assert.equal(P.xpPorNivel,80);assert.equal(P.precoPremium,2400);
 assert(Object.isFrozen(P)&&Object.isFrozen(P.premium)&&Object.isFrozen(P.premium[0]),'configuração só de leitura');
 // Toda recompensa aponta para algo que existe: cosmético do Passe, carta de apoio da coleção ou a própria Unicorn.
 const apoios=new Set(require('../js/lab/supports.js').map(c=>c.id));
 for(const trilha of ['gratis','premium'])for(const r of P[trilha]){
  assert(r.nivel>=1&&r.nivel<=P.niveis,trilha+' '+r.nivel);
  if(r.tipo==='moedas')assert(r.valor>0);
  else if(r.tipo==='cosmetico'){const c=C.COSMETICOS.find(x=>x.id===r.id);assert(c,r.id);assert.equal(c.passe,'s1');assert.equal(c.preco,null,r.id+' não é vendido');}
  else if(r.tipo==='apoio'){assert(apoios.has(r.id),r.id);assert(r.senaoMoedas>0,'carta repetida vira moedas');}
  else if(r.tipo==='personagem'){assert.equal(r.nome,'Unicorn');assert.equal(trilha,'premium');}
  else assert.fail('tipo desconhecido '+r.tipo);
 }
 // Níveis sem repetição; a trilha Premium tem os 30 níveis e a Unicorn logo no nível 1.
 for(const trilha of ['gratis','premium'])assert.equal(new Set(P[trilha].map(r=>r.nivel)).size,P[trilha].length,trilha+' sem nível repetido');
 assert.equal(P.premium.length,30);same(P.premium[0],{nivel:1,tipo:'personagem',nome:'Unicorn',senaoMoedas:1500});
 assert.equal(P.gratis.filter(r=>r.tipo==='personagem').length,0,'a trilha grátis não dá a Unicorn');
 const moedas=t=>P[t].filter(r=>r.tipo==='moedas').reduce((s,r)=>s+r.valor,0);
 assert.equal(moedas('gratis'),1600);assert.equal(moedas('premium'),4060);
 // Missões: contadores conhecidos, metas e XP positivos.
 for(const m of P.missoes){assert(['series','vitorias','ranked','mvp','destaques','personagem'].includes(m.conta),m.id);assert(m.meta>0&&m.xp>0,m.id);}
 assert.equal(new Set(P.missoes.map(m=>m.id)).size,P.missoes.length);
 // Nível pelo XP do Passe: 80 por nível, até o 30.
 same([0,79,80,159,160,2319,2320,99999].map(C.nivelPasse),[1,1,2,2,3,29,30,30]);
}

// ---------- Unicorn: só pelo Passe pago ----------
{
 const {C,E}=sandbox(comConta({coins:99999}));
 assert.equal(C.exclusivo('Unicorn'),'s1');assert.equal(C.exclusivo('Mike'),null);
 assert.equal(C.precoPersonagem('Unicorn'),null,'sem preço na Loja');
 assert.equal(E.RARIDADE_DE.Unicorn,'raro','continua Rara (lista do autor)');
 const st=C.statusPersonagem(C.perfil(),'Unicorn');
 assert.equal(st.reason,'passe');assert.equal(st.can,false);
 assert.equal((await C.comprar('Unicorn')).error,'passe','a Loja não vende a Unicorn');
 for(const pack of Object.keys(E.BOOSTERS_PERSONAGEM))assert(!C.candidatos(C.perfil(),pack).includes('Unicorn'),pack+' não sorteia a Unicorn');
 // Muitas aberturas de Booster com sementes diferentes: a Unicorn nunca sai.
 for(let s=1;s<=40;s++){
  const {C:C2}=sandbox(comConta({coins:999999}));
  const rnd=semente(s*7919);
  for(let i=0;i<6;i++){const r=await C2.abrir('basic',undefined,rnd);if(r.error)break;assert.notEqual(r.name,'Unicorn');}
 }
 // Os bots gastam as moedas sem nunca levar a Unicorn (o Passe é só de quem joga).
 const {P,C:C3}=sandbox();
 for(const prof of P.profiles.slice(0,6)){
  const a={...C3.nova(),coins:999999};
  for(let i=0;i<12;i++)P.spend(a,prof.id,semente(i*31+prof.id.length));
  assert(!a.characters.includes('Unicorn'),prof.id+' não compra a Unicorn');
  assert(a.characters.length>3,prof.id+' comprou outros personagens');
 }
}

// ---------- Conta nova e normalização ----------
{
 const {C}=sandbox();
 const T=Date.UTC(2026,11,13,10,0,0);C.definirRelogio(()=>T);
 const a=C.nova();
 // v1.6.0: o Passe guarda o início (15 dias) e as 3 missões novas da janela de 5 horas.
 const {inicio,rotativas,...resto}=a.pass;
 same(resto,{season:'s1',xp:0,premium:false,claimed:{gratis:[],premium:[]},counters:{},missions:[]});
 assert.equal(inicio,T);assert.equal(rotativas.janela,Math.floor(T/(5*3600000)));assert.equal(rotativas.ids.length,3);same(rotativas.feitas,[]);
 // Passe de outra temporada recomeça; dados estranhos são limpos sem perder o que vale.
 same(C.normalizar({...a,pass:{season:'s0',xp:900,premium:true}}).pass,a.pass,'outra temporada recomeça');
 const n=C.normalizar({...a,pass:{season:'s1',xp:'170',premium:'sim',claimed:{gratis:[1,1,'x',3],premium:null},counters:{series:4,vitorias:-2},missions:['jogar-5',7]}}).pass;
 assert.equal(n.xp,170);assert.equal(n.premium,false);same(n.claimed,{gratis:[1,3],premium:[]});
 assert.equal(n.counters.series,4);assert.equal(n.counters.vitorias,0);same(n.missions,['jogar-5']);
}

// ---------- Resgates da trilha grátis e Premium ----------
{
 const {C,store}=sandbox(comConta({coins:100}));
 let st=C.passe();
 assert.equal(st.nivel,1);assert.equal(st.premium,false);assert.equal(st.podeComprar,false);assert.equal(st.faltamMoedas,2300);
 assert.equal(st.pendentes,1,'só o nível 1 grátis');
 assert.equal((await C.resgatar(1,'premium')).error,'premium','Premium travado');
 assert.equal((await C.resgatar(3,'gratis')).error,'nivel','nível ainda não alcançado');
 assert.equal((await C.resgatar(2,'gratis')).error,'invalid','nível sem recompensa');
 assert.equal((await C.resgatar(1,'secreta')).error,'invalid');
 const r1=await C.resgatar(1,'gratis');
 assert.equal(r1.tipo,'moedas');assert.equal(r1.moedas,100);assert.equal(salvo(store).coins,200);
 assert.equal((await C.resgatar(1,'gratis')).error,'resgatado','não resgata duas vezes');
 // Sobe até o nível 9 e resgata tudo: moedas, o título Sonhador e a carta Brisa.
 await C.transacao(null,p=>{C.ganharXpPasse(p,8*80);return {ok:true};});
 st=C.passe();assert.equal(st.nivel,9);
 const tudo=await C.resgatarTudo();
 same(plain(tudo.itens).map(i=>[i.nivel,i.tipo]),[[3,'moedas'],[5,'cosmetico'],[7,'moedas'],[9,'apoio']]);
 assert.equal(tudo.moedas,220);
 const p=salvo(store);
 assert(p.cosmetics.owned.includes('titulo-sonhador'));assert(p.ownedSupports.includes('brisa'));
 same(p.pass.claimed.gratis,[1,3,5,7,9]);
 assert.equal((await C.resgatarTudo()).error,'nada');
 assert(p.history.some(h=>h.tipo==='passe'&&/nível 5/.test(h.texto)),'histórico do Passe');
 // O cosmético do Passe pode ser equipado, mas não comprado.
 assert.equal(C.statusCosmetico(C.perfil(),'moldura-nuvem').reason,'passe');
 assert.equal((await C.equiparVisual('titulo-sonhador')).id,'titulo-sonhador');assert.equal(salvo(store).cosmetics.equipped.titulo,'titulo-sonhador');
}

// ---------- Compra do Premium: Unicorn chega na hora, retroativo e idempotente ----------
{
 const {C,store}=sandbox(comConta({coins:2500}));
 await C.transacao(null,p=>{C.ganharXpPasse(p,4*80);return {ok:true};}); // nível 5
 const compra=await C.comprarPremium('pedido-1');
 assert.equal(compra.price,2400);assert.equal(compra.premium,true);
 same(plain(compra.exclusivos).map(e=>[e.tipo,e.nome,e.nivel]),[['personagem','Unicorn',1]]);
 let p=salvo(store);
 assert.equal(p.coins,100);assert(p.characters.includes('Unicorn'),'Unicorn na coleção');assert.equal(p.pass.premium,true);
 same(p.pass.claimed.premium,[1]);
 assert.equal((await C.comprarPremium('pedido-1')).error,'repetido','pedido repetido não cobra de novo');
 assert.equal((await C.comprarPremium('pedido-2')).error,'owned');
 assert.equal(C.statusPersonagem(C.perfil(),'Unicorn').reason,'owned');
 // Os níveis já alcançados da trilha Premium ficam liberados para resgatar.
 const st=C.passe();
 same(st.recompensas.filter(r=>r.trilha==='premium'&&r.pode).map(r=>r.nivel),[2,3,4,5]);
 const tudo=await C.resgatarTudo();
 assert(tudo.itens.some(i=>i.tipo==='apoio'&&i.id==='sortudo'));
 p=salvo(store);
 assert(p.ownedSupports.includes('sortudo'));
 assert(p.history.some(h=>h.tipo==='compra'&&/Passe Premium/.test(h.texto)));
 // Sem moedas suficientes, não compra.
 const {C:C2}=sandbox(comConta({coins:2399}));
 same(plain(await C2.comprarPremium()),{error:'coins',missing:1});
}

// ---------- Recompensa repetida vira moedas ----------
{
 const {C,store}=sandbox(comConta({coins:2400}));
 await C.transacao(null,p=>{p.characters.push('Unicorn');p.ownedSupports.push('brisa');C.ganharXpPasse(p,8*80);return {ok:true};});
 const compra=await C.comprarPremium();
 same(plain(compra.exclusivos).map(e=>[e.nome,e.repetido,e.moedas]),[['Unicorn',true,1500]],'Unicorn repetida vira 1.500 moedas');
 const r=await C.resgatar(9,'gratis');
 assert.equal(r.repetido,true);assert.equal(r.moedas,150);
 assert.equal(salvo(store).coins,1500+150);
}

// ---------- Partidas: XP do Passe e missões ----------
{
 const {C,store}=sandbox(comConta());
 const jogador={venceu:true,nome:'Unicorn',destaque:'mvp',recompensas:{moedas:20,xp:90,trofeus:30}};
 const r=await C.registrarPartida('serie-1',jogador,'ranked');
 assert.equal(r.niveisPasse,1,'90 XP sobe um nível');
 let p=salvo(store);
 assert.equal(p.pass.xp,90);
 same(p.pass.counters,{series:1,vitorias:1,ranked:1,mvp:1,destaques:1,personagem:1});
 assert.equal((await C.registrarPartida('serie-1',jogador,'ranked')).error,'repetido','a série conta uma vez');
 await C.registrarPartida('serie-2',{venceu:false,nome:'Mike',destaque:'svp',recompensas:{moedas:5,xp:40,trofeus:-2}},'casual');
 p=salvo(store);
 same(p.pass.counters,{series:2,vitorias:1,ranked:1,mvp:1,destaques:2,personagem:1});
 assert.equal(p.pass.xp,130);
 let st=C.passe();
 const m=Object.fromEntries(st.missoes.map(x=>[x.id,x]));
 assert.equal(m['destaque-1'].pode,true);assert.equal(m['jogar-5'].progresso,2);assert.equal(m['jogar-5'].pode,false);
 assert.equal(st.missoes.filter(x=>x.pode).length,1);
 // v1.6.0: as 3 missões novas do Passe (janela de 5 horas) também contam as séries jogadas nela.
 assert.equal(st.missoesPendentes,1+st.rotativas.missoes.filter(x=>x.pode).length);
 assert.equal((await C.resgatarMissao('jogar-5')).error,'incompleta');
 assert.equal((await C.resgatarMissao('nada')).error,'invalid');
 const ok=await C.resgatarMissao('destaque-1');
 assert.equal(ok.xp,60);assert.equal(ok.nivel,3);
 assert.equal((await C.resgatarMissao('destaque-1')).error,'resgatado');
 assert.equal(salvo(store).pass.xp,190);
 // Sem recompensas, nada muda.
 assert.equal(await C.registrarPartida('serie-3',{venceu:true}),null);
}

// ---------- Telas: Passe no menu, Loja, DECK e seleção ----------
{
 const index=read('index.html'),menu=read('js/ui/cosmos_menu.js'),passe=read('js/ui/passe.js');
 for(const f of ['css/passe.css','js/ui/passe.js','css/menu-v110.css'])assert(index.includes(f+'?v='),'index carrega '+f);
 assert(menu.includes('cosmos-passe')&&menu.includes('GoghosPasse'),'botão S1 abre o Passe');
 assert(/abrir\s*[:(]/.test(passe)&&passe.includes('root.GoghosPasse'),'tela do Passe');
 assert(passe.includes('comprarPremium')&&passe.includes('resgatarTudo')&&passe.includes('resgatarMissao'),'a tela usa a conta central');
 assert(read('js/ui/loja.js').includes("GoghosPasse"),'a Loja leva ao Passe');
 assert(read('js/ui/deck.js').includes('abrirPasse'),'o DECK leva ao Passe');
 assert(read('js/selecao/tela.js').includes('exclusiva do Passe S1'),'a seleção avisa que é do Passe');
 assert(!/new Audio\(|\.mp3|\.wav|\.ogg/.test(passe),'sons sintetizados');
 // O menu repaginado é só do computador: fora da media query do computador, os elementos novos ficam escondidos.
 const css=read('css/menu-v110.css'),media='@media (min-width:900px) and (orientation:landscape) and (hover:hover) and (pointer:fine){';
 const fora=css.slice(0,css.indexOf(media));
 assert(css.includes(media),'regras do computador');
 for(const c of ['cosmos-passe','cosmos-personagens','cosmos-trophies','cosmos-dock','cosmos-panel-deco','cosmos-divider-arco','cosmos-alerta','cosmos-profile-avatar','cosmos-profile-name','cosmos-profile-level','cosmos-profile-xp'])
  assert(new RegExp('\\.'+c+'[,{]').test(fora)&&/\{display:none\}/.test(fora),'celular sem '+c);
 assert.equal((fora.match(/\{[^}]*\}/g)||[]).length,1,'fora do computador só a regra que esconde');
 assert.match(menu,/has\('cosmos-deck'\)\?\[globalThis\.GoghosDeck,s\.pc\?\{aba:'apoios'\}:\{\}\]/,'Deck no celular abre como antes');
 for(const art of ['assets/selecao-v098/unicorn.webp','assets/menu-v036/character-0.webp'])assert(passe.includes(art)&&fs.existsSync(path.join(__dirname,'..',art)),art);
}
console.log('ok passe: Temporada 1 com 30 níveis, Unicorn só no Premium pago (fora da Loja, dos Boosters e dos bots), resgates, missões e XP das partidas');
})().catch(e=>{console.error(e);process.exit(1);});
