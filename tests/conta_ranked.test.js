// v1.0.0: conta de quem joga (reset único, economia, compras, cosméticos, monte de apoios) e o Ranked (requisitos e
// banimentos só dos Líderes). Cada caso usa um armazenamento falso novo, num contexto vm.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const plain=v=>JSON.parse(JSON.stringify(v)),same=(a,b,m)=>assert.deepEqual(plain(a),plain(b),m);
const CODIGO=['js/lab/supports.js','js/ui/economia.js','js/ui/conta.js'].map(f=>[f,read(f)]);
function conta(initial={},extra={}){
 const store={...initial};
 const localStorage={getItem:k=>Object.hasOwn(store,k)?store[k]:null,setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];}};
 const ctx={localStorage,console,...extra};ctx.globalThis=ctx;vm.createContext(ctx);
 for(const [f,src] of CODIGO)vm.runInContext(src,ctx,{filename:f});
 return {C:ctx.GoghosConta,E:ctx.GoghosEconomia,store};
}
const KEY='goghos.sanctuary.v1',V={dataVersion:1,reset:'v1.0.0'};
const salvo=store=>JSON.parse(store[KEY]);

(async()=>{
// ---------- Economia central (tabela do autor) ----------
{
 const {E}=conta();
 same(E.PRECO_PERSONAGEM,{comum:700,raro:1500,epico:3500,mitico:6500,lendario:12500,secreto:30000});
 same(Object.values(E.BOOSTERS_PERSONAGEM).map(b=>[b.id,b.preco,b.chances]),[
  ['basic',1000,{comum:65,raro:30,epico:5}],['premium',4500,{raro:40,epico:35,mitico:20,lendario:5}],['ultimate',10000,{epico:45,mitico:30,lendario:22,secreto:3}]]);
 for(const b of Object.values(E.BOOSTERS_PERSONAGEM))assert.equal(Object.values(b.chances).reduce((a,n)=>a+n,0),100,b.id+': chances somam 100%');
 assert.equal(E.BOOSTERS_APOIO.apoio.preco,300);assert.equal(E.BOOSTERS_APOIO.brilhante.preco,800);// v1.6.0 (antes 150 e 400)
 same(E.INICIAL,{personagens:['Mike','Stally','Elish'],apoios:['bandeide','na-moleira']});
 same(E.RANKED,{trofeus:1200,personagens:7,banimentosPorLider:2});
 assert(Object.isFrozen(E.PRECO_PERSONAGEM)&&Object.isFrozen(E.RECOMPENSAS.casual.vitoria),'configuração só de leitura');
 // Todos os personagens da seleção (menos os deuses) têm raridade; os Secretos custam 30.000.
 const M=require('../js/penxy/battle.js');
 // v1.12.0: o Dabby Edy (só no Multiplayer local, Em breve na Loja) também não tem raridade.
 same(M.deck.map(c=>c.name).filter(n=>!(n in E.RARIDADE_DE)).sort(),['Dabby Edy','Zeneerian','Zédia']);
 for(const n of Object.keys(E.RARIDADE_DE))assert(M.deck.some(c=>c.name===n),n+' existe no baralho');
 for(const [n,r] of Object.entries(E.RARIDADE_DE))if(r==='secreto')assert.equal(E.PRECO_PERSONAGEM[r],30000,n);
 for(const n of E.INICIAL.personagens)assert.equal(E.RARIDADE_DE[n],'inicial',n+': raridade Inicial');
 // v1.0.1: lista de raridades do autor.
 same(Object.fromEntries(['raro','epico','mitico','lendario','secreto'].map(r=>[r,Object.keys(E.RARIDADE_DE).filter(n=>E.RARIDADE_DE[n]===r).sort()])),{
  raro:['DD-X','Eletric','Unicorn'],epico:['Jonh','Striker'],mitico:['Barn','Chama','Draktar','Endrik','Fonior','Sheriff'],
  lendario:['Cavaleiro','Dashow Only','Linix','Nully','P.ULLYS','Penxy','Petra','Rayvilin','Rayyb','Sam','Sarck','Z-Zus'],
  secreto:['Daztirry','Vaglar','Zuri']});
 assert(!Object.values(E.RARIDADE_DE).includes('comum'),'nenhum personagem Comum na lista do autor');
 assert.equal(E.PRECO_PERSONAGEM.inicial,undefined,'os Iniciais não têm preço');
 // Cosméticos: os iniciais são grátis; os outros, caros (faixa de um personagem Comum a um Mítico).
 // v1.1.0: os do Passe da Temporada 1 não têm preço (só chegam pelo Passe).
 // v1.9.0: os do pódio da Temporada 1 também não têm preço (só chegam como prêmio do 1º, 2º e 3º lugar).
 for(const c of E.COSMETICOS)assert(c.inicial?c.preco===0:c.passe?c.preco===null&&c.passe==='s1':c.podio?c.preco===null&&c.podio==='s1':c.preco>=E.PRECO_PERSONAGEM.comum,c.id);
 assert.equal(new Set(E.COSMETICOS.map(c=>c.id)).size,E.COSMETICOS.length);
}
// ---------- Reset único da v1.0.0 ----------
{
 // Perfil antigo (v0.99.13, sem a versão dos dados): progressão volta ao zero uma vez; preferências ficam.
 const antigo={coins:9000,trophies:2400,wins:50,characters:['Penxy','Sam'],ownedSupports:['papakill'],usedWelcomeSupportPack:true};
 const {C,store}=conta({[KEY]:JSON.stringify(antigo),'goghos.apelido.v1':'Mestre','goghos.prefs':'{"som":0}'});
 const p=C.perfil();
 same([p.coins,p.trophies,p.wins,p.matches,p.xp],[0,0,0,0,0],'zerado');
 same(p.characters,['Mike','Stally','Elish']);same(p.ownedSupports,['bandeide','na-moleira']);
 assert.equal(p.usedWelcomeSupportPack,false,'o primeiro Booster de Apoio volta a ser grátis');
 same([p.dataVersion,p.reset],[1,'v1.0.0']);assert(p.history.some(h=>h.tipo==='reset'));
 assert.equal(store['goghos.apelido.v1'],'Mestre');assert.equal(store['goghos.prefs'],'{"som":0}','preferências não são apagadas');
 // Não se repete: com a versão nova salva, recarregar (outro contexto) mantém a progressão.
 store[KEY]=JSON.stringify({...salvo(store),coins:321,trophies:88});
 const {C:C2}=conta(store);same([C2.perfil().coins,C2.perfil().trophies],[321,88],'o reset não se repete ao recarregar');
 assert.equal(C2.migrar(),false);
 // Conta nova (sem nada salvo) já nasce na versão atual.
 const {C:C3,store:s3}=conta();assert.equal(C3.perfil().coins,0);assert.equal(salvo(s3).dataVersion,1);
 assert(!salvo(s3).history.some(h=>h.tipo==='reset'),'conta nova não registra reset');
 // Perfil corrompido: recomeça sem quebrar.
 const {C:C4}=conta({[KEY]:'{oops'});same(C4.perfil().characters,['Mike','Stally','Elish']);
 // Armazenamento bloqueado: a conta segue na memória.
 const bloqueado={getItem:()=>{throw new Error('bloqueado');},setItem:()=>{throw new Error('bloqueado');},removeItem:()=>{}};
 const {C:C5}=conta({}, {localStorage:bloqueado});assert.equal(C5.perfil().coins,0);
 // Normalização: valores negativos, nomes inválidos e repetidos não entram; os iniciais nunca saem.
 const n=C.normalizar({coins:-50,trophies:'abc',characters:['Sam','Sam','Ninguém','Zeneerian'],ownedSupports:['papakill','papakill']});
 same([n.coins,n.trophies],[0,0]);same(n.characters,['Mike','Stally','Elish','Sam']);same(n.ownedSupports,['bandeide','na-moleira','papakill']);
}
// ---------- Personagens: compra direta, bloqueio e Boosters ----------
{
 const {C,E,store}=conta({[KEY]:JSON.stringify({...V,coins:2500})});
 assert(C.possuiPersonagem('Mike')&&!C.possuiPersonagem('Sam'),'só os iniciais começam liberados');
 same(C.statusPersonagem(C.perfil(),'Mike'),{nome:'Mike',can:false,reason:'owned',price:0});
 assert.equal(C.statusPersonagem(C.perfil(),'Zeneerian').reason,'invalid','deuses não estão à venda');
 same(C.statusPersonagem(C.perfil(),'Nully'),{nome:'Nully',can:false,reason:'coins',price:12500,missing:10000});
 // v1.1.0: a Unicorn é exclusiva do Passe Premium da Temporada 1: não tem preço nem compra direta.
 same(C.statusPersonagem(C.perfil(),'Unicorn'),{nome:'Unicorn',can:false,reason:'passe',price:0,passe:'s1'});
 assert.equal(C.precoPersonagem('Unicorn'),null);assert.equal(C.exclusivo('Unicorn'),'s1');
 same(await C.comprar('Unicorn','pedido-x'),{error:'passe',missing:undefined});assert.equal(C.perfil().coins,2500);
 const r=await C.comprar('DD-X','pedido-ddx');same(r,{name:'DD-X',rarity:'raro',price:1500});
 assert.equal(C.perfil().coins,1000);assert(C.possuiPersonagem('DD-X'));
 same(await C.comprar('DD-X','pedido-ddx'),{error:'repetido'},'o mesmo pedido nunca cobra duas vezes');
 same(await C.comprar('DD-X'),{error:'owned'});assert.equal(C.perfil().coins,1000);
 same(await C.comprar('Nully'),{error:'coins',missing:11500});assert.equal(C.perfil().coins,1000,'sem saldo: nada cobrado');
 // Basic Booster: 1.000 moedas, só personagens ainda bloqueados de Comum a Épico.
 const b=await C.abrir('basic','pedido-b',()=>0);assert.equal(b.price,1000);assert(['comum','raro','epico'].includes(b.rarity));
 assert(!E.INICIAL.personagens.includes(b.name)&&b.name!=='DD-X','não traz personagem já liberado');
 assert(!C.candidatos(C.perfil(),'basic').includes('Unicorn'),'a Unicorn (exclusiva do Passe) não sai em Booster');
 assert.equal(C.perfil().coins,0);assert(C.possuiPersonagem(b.name),'liberado já na compra');
 // Revelação pendente: abrir de novo retoma sem cobrar.
 const again=await C.abrir('basic','pedido-c',()=>0.9);assert(again.resumed);assert.equal(again.name,b.name);assert.equal(C.perfil().coins,0);
 await C.confirmar(b.name);assert.equal(C.perfil().pendingCharacterPack,undefined);
 same(await C.abrir('basic','pedido-d'),{error:'coins',missing:1000});
 // Chances: só raridades com personagem ainda bloqueado; somam 1; o Ultimate tem 3% de Secreto.
 const ch=C.chancesBooster(C.perfil(),'ultimate');assert(Math.abs(ch.reduce((a,c)=>a+c.chance,0)-1)<1e-9);
 assert.equal(ch.find(c=>c.rarity==='secreto').chance,0.03);
 // Coleção completa: os Boosters avisam e não cobram.
 store[KEY]=JSON.stringify({...salvo(store),coins:99999,characters:C.COLECAO});
 for(const pack of ['basic','premium','ultimate'])assert.equal(C.statusBooster(C.perfil(),pack).reason,'complete');
 same(await C.abrir('premium'),{error:'complete'});assert.equal(C.perfil().coins,99999);
 // Sorteio do Basic perto das chances mostradas na loja. Sem personagem Comum, os 65% do Comum se redistribuem entre
 // Raro e Épico (30:5).
 const vistas=Object.fromEntries(C.chancesBooster(C.nova(),'basic').map(c=>[c.rarity,c.chance]));
 same(vistas.comum,0);assert(Math.abs(vistas.raro-30/35)<1e-9&&Math.abs(vistas.epico-5/35)<1e-9);
 const cont={},N=4000;let x=12345;const rnd=()=>(x=(x*16807)%2147483647)/2147483647;
 for(let i=0;i<N;i++){const a=C.nova();a.coins=1000;const o=C.abrirBooster(a,'basic',rnd);cont[o.rarity]=(cont[o.rarity]||0)+1;}
 for(const [rar,ch] of Object.entries(vistas))assert(Math.abs((cont[rar]||0)/N-ch)<0.03,rar+' perto de '+ch);
}
// ---------- Cosméticos e deck de apoios ----------
{
 const {C,store}=conta({[KEY]:JSON.stringify({...V,coins:2000,ownedSupports:['escudo-volatil','papakill']})});
 assert.equal(C.equipado(C.perfil(),'titulo').id,'titulo-vigilante');
 same(await C.equiparVisual('titulo-lenda'),{error:'locked'},'cosmético bloqueado não equipa');
 same(await C.comprarVisual('titulo-cacador','c1'),{id:'titulo-cacador',price:900});
 assert.equal(C.perfil().coins,1100);same(await C.comprarVisual('titulo-cacador','c1'),{error:'repetido'});
 assert((await C.equiparVisual('titulo-cacador')).id);assert.equal(C.equipado(C.perfil(),'titulo').id,'titulo-cacador');
 await C.desequiparVisual('titulo');assert.equal(C.equipado(C.perfil(),'titulo'),null);
 same(await C.comprarVisual('moldura-prisma'),{error:'coins',missing:6400});
 // v1.3.0 · Deck de apoios: 3 cartas da coleção (conta sem deck salvo: as mais raras primeiro, no máximo 1 Lendária).
 same(C.ativos(),['papakill','escudo-volatil','bandeide']);
 same(await C.usarApoio('trevo',true),{error:'locked'});
 same(await C.trocarApoio('na-moleira'),{error:'cheio'},'deck cheio: escolha qual carta sai');
 same(await C.trocarApoio('na-moleira','papakill'),{ok:true,deck:['na-moleira','escudo-volatil','bandeide']});
 same(salvo(store).supportDeck,['na-moleira','escudo-volatil','bandeide']);assert(!('supportsOff' in salvo(store)));
 same(await C.apoioFavorito('papakill'),{error:'locked'},'carta fora do deck não vira favorita');
 assert((await C.apoioFavorito('escudo-volatil')).ok);
 assert((await C.trocarApoio('papakill','escudo-volatil')).ok);assert.equal(C.perfil().favoriteSupport,null,'a favorita sai junto');
 same(await C.usarApoio('papakill',false),{error:'minimo'},'tirar sem pôr outra no lugar não vale');
}
// ---------- Recompensas e tabela de troféus do autor (v1.1.0) ----------
{
 const {C,E}=conta({[KEY]:JSON.stringify({...V,trophies:1740})});
 // Tabela: patamar → +vitória / −derrota.
 same(E.TROFEUS.patamares.map(p=>[p.nome,p.min,p.vitoria,p.derrota]),[
  ['Iniciante',0,30,2],['Lutador',150,28,10],['Habilidoso',300,24,18],['Pro',600,18,24],['Mestre',1200,10,28],['Intocável',2400,2,30]]);
 same([E.TROFEUS.mvp,E.TROFEUS.svp,E.TROFEUS.ranked],[.15,.05,.35]);
 const pat=t=>C.patamar(t).nome;
 same([0,149,150,299,300,599,600,1199,1200,2399,2400,9000].map(pat),['Iniciante','Iniciante','Lutador','Lutador','Habilidoso','Habilidoso','Pro','Pro','Mestre','Mestre','Intocável','Intocável'],'o limite já é do patamar de cima');
 const T=(f,v,t,d)=>C.trofeusPartida(f,v,t,d);
 same([T('casual',true,0),T('casual',false,0),T('casual',true,150),T('casual',false,150),T('casual',true,300),T('casual',false,300)],[30,-2,28,-10,24,-18]);
 same([T('casual',true,600),T('casual',false,600),T('casual',true,1200),T('casual',false,1200),T('casual',true,2400),T('casual',false,2400)],[18,-24,10,-28,2,-30]);
 // MVP (melhor da equipe vencedora) +15%; SVP (melhor da derrotada) perde 5% menos; o destaque do outro resultado não vale.
 same([T('casual',true,0,'mvp'),T('casual',true,600,'mvp'),T('casual',false,600,'svp'),T('casual',false,1200,'svp')],[35,21,-23,-27]);
 same([T('casual',false,600,'mvp'),T('casual',true,600,'svp')],[-24,18]);
 // Ranked: +35% de ganho e de perda.
 same([T('ranked',true,0),T('ranked',false,0),T('ranked',true,600),T('ranked',false,600),T('ranked',true,1200,'mvp'),T('ranked',false,2400,'svp')],[41,-3,24,-32,16,-38]);
 // O XP continua pelo desempenho e os troféus vêm do patamar; v1.1.1: a série não dá moedas (só as missões aleatórias).
 same(C.recompensas('casual',true,50,{trofeus:1740}),{moedas:0,xp:48,trofeus:10,patamar:'mestre',destaque:null});
 same(C.recompensas('casual',false,50,{trofeus:1740,destaque:'svp'}),{moedas:0,xp:15,trofeus:-27,patamar:'mestre',destaque:'svp'});
 same(C.recompensas('ranked',true,50,{trofeus:1740,destaque:'mvp'}),{moedas:0,xp:48,trofeus:16,patamar:'mestre',destaque:'mvp',pontosRank:35});
 same(C.recompensas('ranked',false,0),{moedas:0,xp:5,trofeus:-3,patamar:'iniciante',destaque:null,pontosRank:-20});
 // Sem teto no Casual (a tabela já freia): 1.740 + 10 + 10 = 1.760.
 await C.registrarPartida('s1',{venceu:true,recompensas:C.recompensas('casual',true,50,{trofeus:C.perfil().trophies})},'casual');
 assert.equal(C.perfil().trophies,1750);
 await C.registrarPartida('s2',{venceu:true,recompensas:C.recompensas('casual',true,50,{trofeus:C.perfil().trophies})},'casual');
 assert.equal(C.perfil().trophies,1760,'o Casual passa de 1.751');
 await C.registrarPartida('s2',{venceu:true,recompensas:{trofeus:30,moedas:90}},'ranked');
 assert.equal(C.perfil().matches,2,'a mesma série conta uma vez só');
 await C.registrarPartida('s3',{venceu:true,recompensas:C.recompensas('ranked',true,50,{trofeus:C.perfil().trophies})},'ranked');
 assert.equal(C.perfil().trophies,1774,'Ranked no Mestre: +10 × 1,35');
 await C.registrarPartida('s4',{venceu:false,recompensas:{trofeus:-5000,moedas:0}},'ranked');
 assert.equal(C.perfil().trophies,0,'troféus nunca ficam negativos');
 same([C.perfil().wins,C.perfil().losses,C.perfil().matches],[3,1,4]);
}
console.log('PASS conta: economia do autor, reset único (uma vez, preferências preservadas), compras por pedido, Boosters, cosméticos, monte de apoios, tabela de troféus (patamares, MVP/SVP, Ranked +35%) e a Unicorn exclusiva do Passe.');

// ---------- Ranked: requisitos (v1.2.1: pelo menos 1.200 troféus E 7 personagens) ----------
{
 const {C}=conta();
 const sete=['Mike','Stally','Elish','Sam','Penxy','Nully','Eletric'];
 const st=(trophies,characters)=>C.statusRanked({trophies,characters});
 assert.equal(st(1200,sete).ok,true,'1.200 troféus e 7 personagens');
 assert.equal(st(1199,sete).ok,false,'1.199 não basta: precisa de 1.200');
 assert.equal(st(1750,sete).ok,true,'o limite antigo (acima de 1.750) saiu');
 assert.equal(st(1200,sete.slice(0,6)).ok,false,'6 personagens não bastam');
 assert.equal(st(0,C.COLECAO).ok,false,'só personagens não bastam');
 assert.equal(st(9999,['Mike','Stally','Elish']).ok,false,'só troféus não bastam');
 assert.equal(st(1200,[...sete.slice(0,6),'Zeneerian','Ninguém']).ok,false,'deus e nome inválido não contam');
 same(st(1100,sete.slice(0,4)),{ok:false,trofeus:1100,precisaTrofeus:1200,personagens:4,precisaPersonagens:7,okTrofeus:false,okPersonagens:false});
 same(st(1200,sete.slice(0,4)),{ok:false,trofeus:1200,precisaTrofeus:1200,personagens:4,precisaPersonagens:7,okTrofeus:true,okPersonagens:false});
 assert.equal(st(null,null).ok,false);assert.equal(C.ranked().ok,false,'conta nova: Ranked bloqueado');
}
// Seleção e batalha no Ranked (Node, armazenamento falso global antes dos módulos).
{
 const store={};
 globalThis.localStorage={getItem:k=>Object.hasOwn(store,k)?store[k]:null,setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];}};
 const elegivel={...V,trophies:1900,characters:['Mike','Stally','Elish','Sam','Penxy','Nully','Eletric']};
 store[KEY]=JSON.stringify(elegivel);
 const S=require('../js/selecao/modelo.js'),M=require('../js/penxy/battle.js'),Cn=require('../js/ui/conta.js');
 assert(Cn.ranked().ok);
 // Só o 1 Jogador tem Ranked (v1.11.0: o Coop virou Multiplayer local amistoso, como o VS).
 assert.equal(S.create(M.deck,{fila:'ranked',mode:'separados'}).fila,'casual');
 assert.equal(S.create(M.deck,{fila:'ranked',mode:'mesmo'}).fila,'casual','v1.11.0: Coop é Multiplayer local, amistoso e sempre Casual');
 assert.equal(S.create(M.deck,{fila:'ranked',mode:'zeneerian'}).fila,'casual','o desafio é sempre Casual');
 for(let run=0;run<60;run++){
  // Coleções pequenas (como contas novas) e Líderes com experiência variada.
  const colecao=seat=>seat.controller==='player'?elegivel.characters:run%2?['Mike','Stally','Elish','Sam','Linix']:null;
  const s=S.create(M.deck,{fila:'ranked',colecao,experiencia:()=>run%3/2});
  assert.equal(s.order.length,12);
  const seen=new Set();
  while(S.current(s)){
   const t=S.current(s);
   if(t.type==='ban'){
    assert(t.seat.leader,'só Líderes banem');assert.equal(t.seat.controller,'bot','em 1 Jogador os Líderes são bots');
    const opts=S.optionsFor(s);
    assert(opts.length>0);
    for(const b of s.bans)assert(!opts.includes(b.index),'banido não se repete');
   }
   const choice=S.botChoice(s);
   if(t.type==='ban'){assert(!seen.has(choice));seen.add(choice);}
   else{
    assert(S.availableFor(s,t.seat.id).includes(choice),'escolha válida para o lugar');
    // v1.0.1: no Ranked ninguém repete; o bot só sai da coleção quando ela não tem mais personagem livre.
    const col=s.colecoes[t.seat.id],taken=Object.values(s.picks),livre=(col||[]).filter(i=>!s.bans.some(b=>b.index===i)&&!taken.includes(i));
    assert(!taken.includes(choice),'Ranked: sem repetir');
    if(col&&livre.length)assert(col.includes(choice),t.seat.id+': com opção livre na coleção, escolhe dela');
    else if(col)assert.equal(t.seat.controller,'bot','só o bot sai da coleção');
   }
   assert(S.act(s,t.seat.id,choice,'bot'));
  }
  assert.equal(s.bans.length,4);assert.equal(new Set(s.bans.map(b=>b.index)).size,4);
  same(s.bans.map(b=>b.seat).sort(),['blue-0','blue-0','red-0','red-0'],'2 banimentos por Líder');
  assert.equal(new Set(Object.values(s.picks)).size,8,'Ranked: oito personagens diferentes');
  for(const seat of s.seats)if(s.colecoes[seat.id]&&seat.controller==='player')assert(s.colecoes[seat.id].includes(s.picks[seat.id]),seat.id+': quem joga escolhe da coleção');
  for(const b of s.bans)assert(!Object.values(s.picks).includes(b.index),'banido não entra');
  const l=S.lineups(s);assert.equal(l.fila,'ranked');
  const battle=M.create();assert(M.start(battle,0,l));assert.equal(battle.fila,'ranked');
 }
 // Ação inválida: banir de novo o mesmo personagem, banir fora da vez e o jogador banir (não é Líder).
 const s=S.create(M.deck,{fila:'ranked',order:'classica'});
 const first=S.botChoice(s,()=>0);assert(S.act(s,'red-0',first,'bot'));
 assert.equal(S.act(s,'blue-0',first),false,'não repete banimento');
 assert.equal(S.act(s,'blue-2',S.optionsFor(s)[0]),false,'o jogador não é Líder: não bane');
 // Líder bot estratégico: com experiência máxima, bane um dos personagens de maior ameaça (banScore).
 const st=S.create(M.deck,{fila:'ranked',order:'classica',experiencia:()=>1});
 const opts=S.optionsFor(st),best=Math.max(...opts.map(i=>S.banScore(st,S.seatIn(st,'red-0'),i)));
 for(let k=0;k<20;k++){const c=S.botChoice(st,()=>k/20);assert(S.banScore(st,S.seatIn(st,'red-0'),c)>=best*0.85,'banimento estratégico');}
 // Banimento que deixaria um lugar sem escolha não vale: cada lugar fica com pelo menos 2 personagens (ou a coleção
 // inteira, se já for menor). Com uma coleção de 3, só 1 deles pode cair.
 const pequena=S.create(M.deck,{fila:'ranked',order:'classica',colecao:seat=>seat.id==='red-3'?['Mike','Stally','Elish']:null});
 const idx=n=>M.deck.findIndex(c=>c.name===n);
 assert(S.optionsFor(pequena).includes(idx('Mike')));
 assert(S.act(pequena,'red-0',idx('Mike'),'bot'));
 for(const n of ['Mike','Stally','Elish'])assert(!S.optionsFor(pequena).includes(idx(n)),n+': não pode ser banido agora');
 assert.equal(S.act(pequena,'blue-0',idx('Stally'),'bot'),false);
 assert(S.optionsFor(pequena).length>10,'os outros personagens continuam podendo ser banidos');
 // Conta sem os requisitos: a batalha recusa a série Ranked.
 store[KEY]=JSON.stringify({...elegivel,characters:elegivel.characters.slice(0,6)});
 assert.equal(Cn.ranked().ok,false);
 const b=M.create();assert.equal(M.start(b,0,{blue:[0,1,3,4],red:[5,9,11,12],player:'blue-2',fila:'ranked'}),false);
 assert.equal(S.create(M.deck,{fila:'ranked'}).fila,'casual');
}
// Bots: a experiência muda só a qualidade da decisão. Vida, ataque e velocidade das cartas são os mesmos com qualquer nível.
{
 const M=require('../js/penxy/battle.js'),IA=require('../js/penxy/ia.js');
 const lineup={blue:[0,1,3,4],red:[7,9,11,12],player:'blue-2',fila:'casual'};
 const ficha=skill=>{const b=M.create();IA.withRandom(5,()=>assert(M.start(b,0,{...lineup,botSkill:Object.fromEntries(['blue-0','blue-1','blue-3','red-0','red-1','red-2','red-3'].map(id=>[id,skill]))})));return b;};
 const novato=ficha(0.2),veterano=ficha(1);
 same(novato.cards.map(c=>[c.id,c.hp,c.maxHp,c.atk,c.speed]),veterano.cards.map(c=>[c.id,c.hp,c.maxHp,c.atk,c.speed]),'mesmos atributos');
 assert.equal(novato.botSkill['red-0'],0.2);
 for(const b of [novato,veterano]){const d=IA.decide(M,b,{now:10,skill:b.botSkill[M.current(b)?.id]});assert(['attack','skill','pass'].includes(d.kind));}
}
console.log('PASS ranked: 1.200 troféus E 7 personagens (UI e lógica), 4 banimentos só dos Líderes bots, sem repetir, estratégicos e sem deixar lugar sem escolha.');
})().catch(e=>{console.error(e);process.exit(1);});
