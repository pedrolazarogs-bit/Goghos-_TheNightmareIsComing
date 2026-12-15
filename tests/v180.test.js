// v1.8.0 (pedido do autor): "Do mesmo jeito que você criou boosters dos personagens e dos apoios, cria um agora para as
// cartas ultra. Elas devem ser desbloqueadas para usar os personagens. O jogador que comprar o [booster] não precisa ter
// necessariamente o personagem para ter o ultra. Ele pode sim ganhar a carta ultra, porém fica bloqueado, porque ele não
// tem o personagem para poder usar durante a partida. E junta todos os boosters e coloca em uma loja só, porém organizado
// por scroll e também é tudo em uma página só."
//  · Booster ULTRA (4.500, valor de balanceamento meu): uma carta ULTRA que a conta ainda não tem, sem repetidas.
//  · A carta vem mesmo sem o personagem, mas fica bloqueada; o Modo ULTRA só aparece com a carta e o personagem.
//  · Os bots também compram e precisam da carta; a seleção manda a lista de cada lugar para o motor.
//  · Loja: uma aba "Boosters" com rolagem e atalhos para Personagens, Apoio e ULTRA.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const plain=v=>JSON.parse(JSON.stringify(v)),same=(a,b,m)=>assert.deepEqual(plain(a),plain(b),m);
const MODULOS=['js/lab/characters.js','js/lab/supports.js','js/penxy/profiles.js','js/ui/economia.js','js/ui/conta.js','js/ui/placar.js','js/ui/pacotes-modelo.js'];
const CODIGO=MODULOS.map(f=>[f,read(f)]);
function sandbox(initial={}){
 const store={...initial};
 const localStorage={getItem:k=>Object.hasOwn(store,k)?store[k]:null,setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];}};
 const ctx={localStorage,console};ctx.globalThis=ctx;ctx.window=ctx;vm.createContext(ctx);
 for(const [f,src] of CODIGO)vm.runInContext(src,ctx,{filename:f});
 return {P:ctx.GoghosPlacar,C:ctx.GoghosConta,E:ctx.GoghosEconomia,store};
}
const KEY='goghos.sanctuary.v1';
const perfil=store=>JSON.parse(store[KEY]);
const gravar=(store,mudar)=>{const p=perfil(store);mudar(p);store[KEY]=JSON.stringify(p);};

(async()=>{
 // ---------- Catálogo e preço ----------
 {
  const {E,C}=sandbox();
  same(E.ULTRAS.map(u=>[u.id,u.personagem,u.nome,u.arte]),[['cavaleiro-ultra','Cavaleiro','Cavaleiro ULTRA','assets/ultra-v172/cavaleiro-ultra.webp']]);
  assert(fs.existsSync(path.join(__dirname,'..',E.ULTRAS[0].arte)),'arte da carta ULTRA');
  same(E.BOOSTERS_ULTRA.ultra,{id:'ultra',nome:'Booster ULTRA',preco:4500,frase:'Uma carta ULTRA que você ainda não tem.'});
  assert.match(read('js/ui/economia.js'),/valor de balanceamento meu, igual ao do Premium Booster \(4\.500\)/);
  // Os números da carta na Loja são os do Modo ULTRA no motor (profiles.js).
  const M=require('../js/penxy/battle.js'),forma=M.deck[M.roster.indexOf('Cavaleiro')].ultraForm,u=E.ULTRAS[0];
  assert.deepEqual([u.vida,u.ataque,u.velocidade],[forma.maxHp,forma.baseAtk,forma.speed]);
  assert.deepEqual([u.vida,u.ataque,u.velocidade],[1220,100,3]);
  assert.match(u.descricao,/vida sobe 500 \(1220\), o ataque fica 100 e a velocidade 3.*a cada 200 PV perdidos, \+15 de ataque/);
  assert.equal(C.ultraDe('Cavaleiro').id,'cavaleiro-ultra');assert.equal(C.ultraDe('Mike'),null);
 }

 // ---------- Conta: compra sem o personagem (bloqueada), revelação retomada, completa, liberada com o personagem ----------
 {
  const {C,store}=sandbox();
  C.perfil();
  same(C.perfil().ultras,[]);
  assert.equal(C.statusBoosterUltra(C.perfil()).reason,'coins');
  assert.equal(C.statusBoosterUltra(C.perfil()).missing,4500);
  gravar(store,p=>{p.coins=5000;});
  const st=C.statusBoosterUltra(C.perfil());
  assert.deepEqual([st.can,st.price,st.left],[true,4500,1]);
  const pedido=C.pedido();
  const r=await C.abrirUltra(pedido);
  assert.deepEqual([r.id,r.name,r.personagem,r.usable,r.price],['cavaleiro-ultra','Cavaleiro ULTRA','Cavaleiro',false,4500]);
  let p=C.perfil();
  assert.equal(p.coins,500);same(p.ultras,['cavaleiro-ultra']);same(p.pendingUltraPack,{id:'cavaleiro-ultra',pack:'ultra'});
  assert.match(p.history.at(-1).texto,/^Booster ULTRA: Cavaleiro ULTRA \(bloqueada até liberar Cavaleiro\)\.$/);
  assert.equal(p.history.at(-1).valor,-4500);
  // O mesmo pedido não cobra duas vezes; com a revelação pendente, abrir de novo retoma sem cobrar.
  const dup=await C.abrirUltra(pedido);assert(dup.error||dup.resumed,'pedido repetido não cobra');
  const ret=await C.abrirUltra();assert.equal(ret.resumed,true);assert.equal(ret.id,'cavaleiro-ultra');
  assert.equal(C.perfil().coins,500,'retomar não cobra');
  assert.equal(C.statusBoosterUltra(C.perfil()).reason,'pending');
  // Bloqueada: na coleção, mas sem o Cavaleiro o Modo ULTRA não libera.
  same(C.statusUltra(C.perfil(),'cavaleiro-ultra'),{id:'cavaleiro-ultra',owned:true,usable:false,personagem:'Cavaleiro',hasCharacter:false,reason:'character'});
  same(C.ultrasLiberadas(),[]);
  await C.confirmarUltra('cavaleiro-ultra');
  p=C.perfil();assert.equal(p.pendingUltraPack,undefined);same(p.seenUltras,['cavaleiro-ultra']);
  // Sem repetidas: com todas as cartas, o Booster ULTRA esgota.
  gravar(store,q=>{q.coins=9000;});
  assert.equal(C.statusBoosterUltra(C.perfil()).reason,'complete');
  assert.equal((await C.abrirUltra()).error,'complete');
  assert.equal(C.perfil().coins,9000);
  // Com o Cavaleiro, a carta fica pronta.
  gravar(store,q=>{q.characters=[...q.characters,'Cavaleiro'];});
  same(C.statusUltra(C.perfil(),'cavaleiro-ultra').usable,true);
  same(C.ultrasLiberadas(),['cavaleiro-ultra']);
  // Quem já tem o Cavaleiro e compra: a carta vem pronta.
  const b=sandbox();b.C.perfil();gravar(b.store,q=>{q.coins=4500;q.characters=[...q.characters,'Cavaleiro'];});
  const r2=await b.C.abrirUltra(b.C.pedido());assert.equal(r2.usable,true);
  assert.match(b.C.perfil().history.at(-1).texto,/^Booster ULTRA: Cavaleiro ULTRA\.$/);
 }
 // Normalizar: ids desconhecidos e revelação pendente inválida somem.
 {
  const {C,store}=sandbox();C.perfil();
  gravar(store,p=>{p.ultras=['cavaleiro-ultra','nada','cavaleiro-ultra'];p.seenUltras=['nada','cavaleiro-ultra'];p.pendingUltraPack={id:'nada',pack:'ultra'};});
  const p=C.perfil();same(p.ultras,['cavaleiro-ultra']);same(p.seenUltras,['cavaleiro-ultra']);assert.equal(p.pendingUltraPack,undefined);
 }

 // ---------- Bots: compram o Booster ULTRA só com o personagem; a coleção manda só as cartas usáveis ----------
 {
  const src=read('js/ui/placar.js');
  assert.match(src,/querUltra/);assert.match(src,/C\.abrirBoosterUltra\(a,'ultra',random\)/);
  assert.match(src,/delete a\.pendingUltraPack/);
  assert.match(src,/ultras:C\.ultrasUsaveis\?C\.ultrasUsaveis\(a\):\[\]/);
  const {P}=sandbox();
  for(const bot of P.bots?.()||[]){const col=P.collectionOf(bot.id);assert(Array.isArray(col.ultras),'collectionOf com ultras');}
 }

 // ---------- Seleção: a lista de cartas ULTRA de cada lugar vai para o motor ----------
 {
  const tela=read('js/selecao/tela.js');
  assert.match(tela,/result\.ultras=/);
  assert.match(tela,/Conta\.ultrasLiberadas\?\.\(\)/);
  assert.match(tela,/collectionOf\?\.\(seat\.botId\)\?\.ultras/);
 }

 // ---------- Motor: o Modo ULTRA só com a carta (de quem controla o lugar) ----------
 {
  globalThis.localStorage??={getItem:()=>null,setItem(){},removeItem(){}};
  globalThis.window??=globalThis;
  require('../js/penxy/profiles.js');
  const M=require('../js/penxy/battle.js');
  const id=name=>{const i=M.roster.indexOf(name);assert(i>=0,name);return i;};
  assert.equal(M.ULTRA.card,'cavaleiro-ultra');
  const time={blue:['Cavaleiro','Mike','Elish','Cavaleiro'].map(id),red:['Sam','Fonior','Petra','Cavaleiro'].map(id),player:'blue-0'};
  const nova=ultras=>{const s=M.create(true);assert(M.start(s,0,{...time,...(ultras?{ultras}:{})}));for(const k of Object.keys(s.supports))s.supports[k]=[null,null,null];return s;};
  const vez=(s,cid)=>{s.cursor=s.order.indexOf(cid);s.blockedTurn='';assert.equal(M.current(s).id,cid);};
  const temUltra=(s,cid)=>{const c=s.cards.find(x=>x.id===cid);return M.options(s,c,c.controller).some(o=>o.action==='ultra');};
  // Sem a lista (laboratório, testes antigos): vale para todos.
  {
   const s=nova();vez(s,'blue-0');s.fragments.blue=1;
   assert.equal(s.ultraCards,undefined);assert.equal(M.ultraUnlocked(s,s.cards.find(c=>c.id==='blue-0')),true);
   assert(temUltra(s,'blue-0'),'opção ULTRA sem lista');assert.equal(M.ultraLock(s,s.cards.find(c=>c.id==='blue-0')),'');
  }
  // Lista sem a carta no lugar do jogador: sem a opção, useSkill recusa e a arena explica.
  {
   const s=nova({'blue-0':[],'blue-3':['cavaleiro-ultra'],'red-3':['cavaleiro-ultra'],'zzz':['cavaleiro-ultra']});
   same(s.ultraCards,{'blue-0':[],'blue-3':['cavaleiro-ultra'],'red-3':['cavaleiro-ultra']},'só lugares válidos');
   const c=s.cards.find(x=>x.id==='blue-0');vez(s,c.id);s.fragments.blue=1;s.fragments.void=2;
   assert.equal(M.ultraUnlocked(s,c),false);
   assert(!temUltra(s,c.id),'sem a carta, sem a opção ULTRA');
   assert.equal(M.useSkill(s,c.id,'ultra',c.id,5),false);
   assert.equal(c.ultra,undefined);assert.equal(s.fragments.blue,1,'nenhum fragmento gasto');
   assert.equal(M.ultraLock(s,c),'Modo ULTRA bloqueado: falta a carta Cavaleiro ULTRA (Booster ULTRA na Loja).');
   // Sem fragmento, o aviso não aparece (a regra do fragmento vem antes).
   s.fragments.blue=0;assert.equal(M.ultraLock(s,c),'');
   // O outro Cavaleiro (bot aliado com a carta): pode.
   s.fragments.blue=1;const aliado=s.cards.find(x=>x.id==='blue-3');vez(s,aliado.id);
   assert(temUltra(s,aliado.id),'bot com a carta tem a opção');
   assert(M.useSkill(s,aliado.id,'ultra',aliado.id,5,'bot'));assert.equal(aliado.ultra,true);assert.equal(aliado.maxHp,1220);
  }
  // Bot inimigo sem a carta: sem a opção.
  {
   const s=nova({'blue-0':['cavaleiro-ultra'],'red-3':[]});
   const r=s.cards.find(x=>x.id==='red-3');vez(s,r.id);s.fragments.red=1;
   assert(!temUltra(s,r.id));assert.equal(M.useSkill(s,r.id,'ultra',r.id,5,'bot'),false);
   const b=s.cards.find(x=>x.id==='blue-0');vez(s,b.id);s.fragments.blue=1;
   assert(temUltra(s,b.id),'jogador com a carta tem a opção');
  }
  // Recruta: o aliado recrutado usa as cartas de quem recrutou.
  {
   const src=read('js/penxy/battle.js');
   assert.match(src,/recruit\.recruited=true;recruit\.ultraOwner=owner\.id;/);
   const s=nova({'blue-0':['cavaleiro-ultra'],'blue-1':[]});
   const falso={id:'x',skill:'armor',team:'blue',ultraOwner:'blue-0'};
   assert.equal(M.ultraUnlocked(s,falso),true);assert.equal(M.ultraUnlocked(s,{...falso,ultraOwner:'blue-1'}),false);
  }
  // A arena mostra o motivo ao tocar na habilidade.
  const ui=read('js/penxy/interface.js');
  assert.match(ui,/M\.ultraLock\?\.\(state,c\)/);
 }

 // ---------- Loja: uma aba "Boosters" com rolagem e três seções ----------
 {
  const loja=read('js/ui/loja.js'),css=read('css/loja.css');
  assert.match(loja,/const ABAS=\[\['personagens','Personagens'\],\['boosters','Boosters'\],\['cosmeticos','Cosméticos'\]\];/);
  assert.match(loja,/const SECOES=\[\['personagens','Personagens'\],\['apoio','Apoio'\],\['ultra','ULTRA'\]\];/);
  assert.match(loja,/const ABA_ANTIGA=\{apoio:'apoio',ultra:'ultra'\};/);
  assert(!/id="loja-painel-apoio"/.test(loja),'sem painel separado de apoio');
  for(const s of ['loja-secao-personagens','loja-secao-apoio','loja-secao-ultra','loja-rolagem','loja-atalhos','loja-ultras'])assert(loja.includes(s),s);
  assert.match(loja,/comprarUltra/);assert.match(loja,/C\.abrirUltra\(C\.pedido\(\)\)/);assert.match(loja,/C\.confirmarUltra\(item\.id\)/);
  assert.match(loja,/p\.pendingUltraPack/);
  assert.match(loja,/CARTA ULTRA · BLOQUEADA \(falta o '\+item\.personagem\+'\)/);
  assert.match(loja,/bloqueada: libere o '\+st\.personagem\+' para usar/);
  assert.match(css,/\.loja-rolagem\{position:absolute;[^}]*overflow-y:auto/);
  assert.match(css,/\.pacote\[data-pack="ultra"\]/);
  // DECK: inventário com as cartas ULTRA e o Booster ULTRA esperando; o link antigo "apoio" continua válido.
  const deck=read('js/ui/deck.js');
  assert.match(deck,/\['ultras','Cartas ULTRA'/);
  assert.match(deck,/if\(p\.pendingUltraPack\)pend\.push\(\['ultra'/);
  assert.match(deck,/abrirLoja\(\{aba:'apoio'\}\)/);
 }

 // ---------- Versão e cache ----------
 {
  assert.match(read('js/config.js'),/version:'1\.(8\.\d+|9\.\d+|[1-9]\d\.\d+)'/); // v1.8.1+ mantém o Booster ULTRA
  assert.match(JSON.parse(read('package.json')).version,/^1\.(8\.\d+|9\.\d+|[1-9]\d\.\d+)$/);
  // v1.9.0: economia, conta, placar, loja e deck subiram para ?v=1.9.0 (pódio da temporada); vale 1.8.x ou mais novo.
  const chave=(h,f)=>{const m=h.match(new RegExp(f.replace(/[.?]/g,'\\$&')+'\\?v=(\\d+)\\.(\\d+)\\.\\d+'));return !!m&&(+m[1]>1||+m[1]===1&&+m[2]>=8);};
  for(const [html,lista] of [
   ['arena-batalha.html',['js/ui/economia.js','js/ui/conta.js','js/ui/placar.js','js/selecao/tela.js','js/penxy/battle.js','js/penxy/interface.js']],
   ['index.html',['js/ui/economia.js','js/ui/conta.js','js/ui/loja.js','css/loja.css','js/ui/deck.js','css/deck.css']],
   ['pacotes.html',['js/ui/economia.js','js/ui/conta.js','js/ui/loja.js','css/loja.css']]
  ]){const h=read(html);for(const f of lista)assert(chave(h,f),html+': '+f);}
 }
 console.log('PASS v1.8.0: Booster ULTRA (4.500, sem repetidas), carta bloqueada sem o personagem, Modo ULTRA só com a carta (jogador, bots e Recruta), Loja com uma página de Boosters em rolagem, DECK e cache.');
})().catch(e=>{console.error(e);process.exit(1);});
