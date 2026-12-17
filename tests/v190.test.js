// v1.9.0 (pedido do autor): "agora crie uma recompensa generosa para os jogadores que terminarem a temporada que
// estiverem nos pódios 1, 2 e 3".
//  · Quando a temporada do Passe termina, o Ranking congela (troféus, a mesma ordem da tela) e vira o pódio final.
//  · 1º: 15.000 moedas + Ultimate Booster grátis + título e moldura de Campeão; 2º: 10.000 + Premium Booster + Vice;
//    3º: 7.000 + Premium Booster + 3º lugar (valores de balanceamento meus, em E.PODIO).
//  · Bots no pódio recebem na hora; quem joga resgata no Ranking, uma vez. Séries depois do fim não mudam o pódio.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const MODULOS=['js/lab/characters.js','js/lab/supports.js','js/penxy/profiles.js','js/ui/economia.js','js/ui/conta.js','js/ui/placar.js','js/ui/pacotes-modelo.js'];
const CODIGO=MODULOS.map(f=>[f,read(f)]);
const DIA=864e5,KEY='goghos.sanctuary.v1',BOTS='goghos.bots.v1';
function sandbox(){
 const store={};
 const localStorage={getItem:k=>Object.hasOwn(store,k)?store[k]:null,setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];}};
 const ctx={localStorage,console};ctx.globalThis=ctx;ctx.window=ctx;vm.createContext(ctx);
 for(const [f,src] of CODIGO)vm.runInContext(src,ctx,{filename:f});
 return {P:ctx.GoghosPlacar,C:ctx.GoghosConta,E:ctx.GoghosEconomia,store};
}
const plain=v=>JSON.parse(JSON.stringify(v));
// Conta de quem joga com `trofeus` e bots com troféus por índice (o resto com 100 + i).
function cenario({trofeus,bots={}},t0){
 const s=sandbox();let t=t0;s.C.definirRelogio(()=>t);
 s.C.perfil();
 const p=JSON.parse(s.store[KEY]);p.trophies=trofeus;s.store[KEY]=JSON.stringify(p);
 const d=s.P.read();
 for(const [i,pr] of s.P.profiles.entries()){const a=s.C.normalizar(d.bots[pr.id]);a.trophies=bots[i]??100+i;d.bots[pr.id]=a;}
 s.store[BOTS]=JSON.stringify(d);
 s.avancar=ms=>{t+=ms;};
 return s;
}

(async()=>{
 const T0=Date.UTC(2026,5,1,12);
 // ---------- Economia: prêmios e cosméticos exclusivos ----------
 {
  const {E,C}=sandbox();
  assert.deepEqual(plain(E.PODIO.lugares.map(l=>[l.lugar,l.moedas,l.booster,l.cosmeticos])),[
   [1,15000,'ultimate',['titulo-campeao-s1','moldura-campeao-s1']],
   [2,10000,'premium',['titulo-vice-s1','moldura-prata-s1']],
   [3,7000,'premium',['titulo-bronze-s1','moldura-bronze-s1']]]);
  assert.equal(E.PODIO.temporada,E.PASSE.id,'o pódio é da temporada do Passe');
  assert.match(read('js/ui/economia.js'),/Valores de balanceamento meus, até o autor mandar a tabela dele/);
  const podio=E.COSMETICOS.filter(c=>c.podio);
  assert.equal(podio.length,6);
  for(const c of podio){assert.equal(c.preco,null);assert.equal(c.podio,'s1');assert.equal(C.statusCosmetico(C.nova(),c.id).reason,'podio',c.id);}
  assert.match(read('js/ui/loja.js'),/!c\.passe&&!c\.podio/,'fora da Loja');
  assert.equal(new Set(E.COSMETICOS.map(c=>c.id)).size,E.COSMETICOS.length);
 }

 // ---------- Temporada aberta: prazo e prêmios, nada fecha ----------
 {
  const s=cenario({trofeus:3000,bots:{4:3500,9:2900}},T0);
  const st=s.C.podio();
  assert.equal(st.encerrada,false);assert.equal(st.fechado,false);assert.equal(st.pode,false);
  assert.equal(st.restanteMs,15*DIA);
  assert.deepEqual(plain(st.premios.map(p=>[p.lugar,p.nome,p.moedas,p.boosterNome,p.cosmeticos.map(c=>c.tipo)])),[
   [1,'Campeão',15000,'Ultimate Booster',['titulo','moldura']],[2,'Vice-campeão',10000,'Premium Booster',['titulo','moldura']],[3,'3º lugar',7000,'Premium Booster',['titulo','moldura']]]);
  assert.equal((await s.P.fecharTemporada()).fechado,false);
  assert.equal(s.C.perfil().podium,undefined,'nada gravado antes do fim');
  s.avancar(15*DIA-1);assert.equal((await s.P.fecharTemporada()).fechado,false,'um instante antes do fim');
 }

 // ---------- Fim da temporada: pódio congelado, bots pagos, resgate de quem joga ----------
 {
  const s=cenario({trofeus:3000,bots:{4:3500,9:2900}},T0),{C,P}=s,ids=P.profiles.map(p=>p.id);
  const moedasBot=id=>P.botAccount(id).coins;
  const antes={b1:moedasBot(ids[4]),b3:moedasBot(ids[9]),b2:moedasBot(ids[0])};
  s.avancar(15*DIA);
  const r=await P.fecharTemporada(()=>.4);
  assert.equal(r.fechado,true);assert.equal(r.lugar,2);
  assert.deepEqual(plain(r.podio.map(x=>[x.lugar,x.id,x.trophies,x.human])),[[1,ids[4],3500,false],[2,'player',3000,true],[3,ids[9],2900,false]]);
  // Bots do pódio: moedas, Booster grátis (personagem novo), título e moldura; quem ficou fora não ganha nada.
  const b1=P.botAccount(ids[4]),b3=P.botAccount(ids[9]);
  assert.equal(b1.coins-antes.b1,15000);assert.equal(b3.coins-antes.b3,7000);assert.equal(moedasBot(ids[0]),antes.b2);
  assert(b1.cosmetics.owned.includes('titulo-campeao-s1')&&b1.cosmetics.owned.includes('moldura-campeao-s1'));
  assert(b3.cosmetics.owned.includes('titulo-bronze-s1')&&b3.cosmetics.owned.includes('moldura-bronze-s1'));
  assert.equal(b1.characters.length,4,'Ultimate Booster grátis: um personagem novo');
  assert(['epico','mitico','lendario','secreto'].includes(C.raridade(b1.characters[3])),'Ultimate: Épico a Secreto');
  assert.match(b1.history.at(-1).texto,/^Pódio da Temporada 1: 1º lugar \(Campeão\)\. \+15000 moedas, Ultimate Booster grátis: /);
  assert.deepEqual(plain(P.read().podios),['s1']);
  // Quem joga: pódio gravado e prêmio para resgatar.
  let st=C.podio();
  assert.equal(st.fechado,true);assert.equal(st.lugar,2);assert.equal(st.total,21);assert.equal(st.pode,true);assert.equal(st.meu.moedas,10000);
  assert.match(C.perfil().history.at(-1).texto,/você terminou em 2º lugar no Ranking — prêmio do pódio para resgatar no Ranking\./);
  // Fechar de novo não muda nada nem paga os bots outra vez.
  assert.equal((await P.fecharTemporada()).fechado,true);assert.equal(moedasBot(ids[4])-antes.b1,15000);
  // Uma série depois do fim (bots e quem joga) não muda o pódio final.
  await P.register({botMatch:'depois',fila:'casual',jogadores:[{venceu:true}],bots:[{botId:ids[0],venceu:true,recompensas:{trofeus:900,moedas:0,xp:10}}]});
  await C.registrarPartida('depois',{venceu:true,recompensas:{xp:40,trofeus:500,moedas:0,pontosRank:0}},'casual');
  assert.deepEqual(plain(C.podio().podio.map(x=>x.trophies)),[3500,3000,2900]);
  // Resgate: 10.000 moedas, Premium Booster grátis (Raro a Lendário, personagem novo), título e moldura.
  const p0=C.perfil();
  const out=await C.resgatarPodio(()=>.3);
  assert.equal(out.lugar,2);assert.equal(out.moedas,10000);assert.equal(out.boosterMoedas,0);assert.equal(out.total,10000);
  const p1=C.perfil();
  assert.equal(p1.coins-p0.coins,10000);
  assert(p1.characters.includes(out.personagem)&&!p0.characters.includes(out.personagem),'personagem novo');
  assert(['raro','epico','mitico','lendario'].includes(out.raridade),'Premium: Raro a Lendário');
  assert(p1.cosmetics.owned.includes('titulo-vice-s1')&&p1.cosmetics.owned.includes('moldura-prata-s1'));
  assert.equal(p1.cosmetics.equipped.titulo,p0.cosmetics.equipped.titulo,'equipar é escolha de quem joga');
  assert.match(p1.history.at(-1).texto,/^Pódio da Temporada 1: 2º lugar \(Vice-campeão\)\. \+10000 moedas, Premium Booster grátis: /);
  st=C.podio();assert.equal(st.resgatado,true);assert.equal(st.pode,false);assert.equal(st.premio.personagem,out.personagem);
  assert.equal((await C.resgatarPodio()).error,'resgatado','uma vez só');
  assert.equal(C.perfil().coins,p1.coins);
  // A conta normalizada mantém o pódio e o prêmio.
  assert.deepEqual(plain(C.normalizar(JSON.parse(s.store[KEY])).podium.premio),plain(out));
 }

 // ---------- Fora do pódio: vê o pódio final, sem prêmio ----------
 {
  const s=cenario({trofeus:50,bots:{1:900,2:800,3:700}},T0),{C,P}=s;
  s.avancar(16*DIA);
  const r=await P.fecharTemporada();assert.equal(r.lugar,21);
  const st=C.podio();
  assert.equal(st.fechado,true);assert.equal(st.noPodio,false);assert.equal(st.pode,false);assert.equal(st.meu,null);
  assert.deepEqual(plain(st.podio.map(x=>x.trophies)),[900,800,700]);
  assert.equal((await C.resgatarPodio()).error,'fora');
  assert.match(C.perfil().history.at(-1).texto,/você terminou em 21º lugar no Ranking\.$/);
 }

 // ---------- Campeão com a coleção do Booster completa: o preço do Booster em moedas ----------
 {
  const {C}=sandbox();
  const a=C.nova();a.characters=[...C.COLECAO];
  const out=C.entregarPodio(a,1,()=>.5);
  assert.equal(out.personagem,null);assert.equal(out.boosterMoedas,10000);assert.equal(out.total,25000);assert.equal(a.coins,25000);
  assert.match(a.history.at(-1).texto,/Ultimate Booster \(coleção completa\) em moedas/);
  assert.equal(C.entregarPodio(C.nova(),4).error,'invalid');
 }

 // ---------- Telas ----------
 {
  const rank=read('js/ui/rank.js');
  for(const t of ['rank-temporada','Prêmios do pódio','Pódio final · Temporada ','Resgatar prêmio','Equipar título e moldura','rank-degrau-premio','fecharTemporada'])assert(rank.includes(t),'rank.js: '+t);
  assert.match(read('js/ui/estatisticas.js'),/fecharTemporada\(\)\)\.catch\(\(\)=>null\)[\s\S]{0,80}registrarPartida/,'o pódio fecha antes de somar a série');
  assert.match(read('js/ui/placar.js'),/return fecharTemporada\(\)\.catch\(\(\)=>null\)\.then/,'register fecha antes dos bots');
  const menu=read('js/ui/cosmos_menu.js');
  assert(menu.includes('cosmos-ranked-alerta')&&menu.includes('fecharTemporada'),'aviso no botão Ranked');
  const deck=read('js/ui/deck.js');assert(deck.includes("c.podio?'podio'")&&deck.includes('º lugar no pódio da Temporada 1'),'DECK explica de onde vem');
  const css=read('css/rank.css');for(const c of ['.rank-temporada{','.rank-premios-lista{','.rank-revela{','.rank-degrau-premio{'])assert(css.includes(c),c);
 }

 // ---------- Versão e cache ----------
 {
  assert.match(read('js/config.js'),/version:'1\.(9\.\d+|[1-9]\d\.\d+)'/);
  assert.match(JSON.parse(read('package.json')).version,/^1\.(9\.\d+|[1-9]\d\.\d+)$/);
  for(const [html,lista] of [
   ['index.html',['js/ui/economia.js?v=1.9.0','js/ui/conta.js?v=1.9.0','js/ui/placar.js?v=1.9.0','js/ui/loja.js?v=1.10.0','js/ui/deck.js?v=1.11.0','js/ui/rank.js?v=1.9.0','css/rank.css?v=1.9.0','js/ui/cosmos_menu.js?v=1.9.0']],
   ['arena-batalha.html',['js/ui/economia.js?v=1.9.0','js/ui/conta.js?v=1.9.0','js/ui/placar.js?v=1.9.0','js/ui/estatisticas.js?v=1.11.0','js/ui/rank.js?v=1.9.0','css/rank.css?v=1.9.0','js/ui/loja.js?v=1.10.0']],
   ['pacotes.html',['js/ui/economia.js?v=1.9.0','js/ui/conta.js?v=1.9.0','js/ui/loja.js?v=1.10.0']]
  ]){const h=read(html);for(const f of lista)assert(h.includes(f),html+': '+f);}
 }
 console.log('PASS v1.9.0: pódio da temporada (1º 15.000 + Ultimate, 2º 10.000 + Premium, 3º 7.000 + Premium, títulos e molduras exclusivos), Ranking congelado no fim, bots pagos na hora, resgate único de quem joga, telas e cache.');
})().catch(e=>{console.error(e);process.exit(1);});
