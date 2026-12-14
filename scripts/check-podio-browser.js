// v1.9.0: pódio da temporada no navegador. Com a temporada aberta, o Ranking mostra o prazo, a etiqueta do prêmio em cada
// degrau e o painel dos prêmios. Quando a temporada termina (o Passe tem 15 dias), o Ranking congela: o menu ganha o aviso
// no botão Ranked, o painel do pódio final abre sozinho, quem ficou no pódio resgata o prêmio (moedas, Booster grátis,
// título e moldura) e o bot do pódio recebe o dele na hora.
// Uso: ARENA_URL=http://127.0.0.1:8301/arena-batalha.html [SHOTS=/caminho/prefixo] node scripts/check-podio-browser.js
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8301/arena-batalha.html';
const shots=process.env.SHOTS||'';
const DIA=864e5;

(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1920,height:1080}});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.addInitScript(()=>{try{if(!sessionStorage.getItem('limpo')){localStorage.clear();sessionStorage.setItem('limpo','1');}}catch{}});
  await page.goto(new URL('index.html?menu=1',arena).href);
  await page.locator('[data-act="shell-start"]:enabled').waitFor({timeout:30000});
  await page.click('[data-act="shell-start"]');
  await page.waitForFunction(()=>GOGHOS.IntroPresenter.getDebugState().phase==='title-ready',null,{timeout:30000});
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>!GOGHOS.IntroPresenter.isActive(),null,{timeout:15000});
  await page.locator('button.cosmos-ranked').waitFor();
  assert.equal(await page.locator('.cosmos-ranked-alerta').isHidden(),true,'sem prêmio, sem aviso');

  // ---------- Temporada aberta: prazo, etiquetas e prêmios ----------
  await page.click('button.cosmos-ranked');
  const rank=page.locator('.rank[role=dialog]');await rank.waitFor();
  const botao=page.locator('.rank-temporada');await botao.waitFor();
  assert.equal(await botao.getAttribute('data-estado'),'aberta');
  assert.match(await botao.textContent(),/Temporada 1 · termina em 1[45]d/);
  assert.match(await botao.textContent(),/Prêmios do pódio/);
  assert.equal(await page.locator('.rank-degrau-premio').count(),3,'etiqueta do prêmio em cada degrau');
  assert.match(await page.locator('.rank-degrau[data-lugar="1"] .rank-degrau-premio').textContent(),/15 mil.*Ultimate/);
  await page.waitForTimeout(2200);
  if(shots)await page.screenshot({path:shots+'-ranking.png'});
  await botao.click();
  const painel=page.locator('.rank-premios');await painel.waitFor();
  assert.equal(await page.locator('#rank-premios-titulo').textContent(),'Prêmios do pódio · Temporada 1');
  assert.deepEqual(await page.locator('.rank-premio').evaluateAll(l=>l.map(e=>e.dataset.lugar)),['2','1','3'],'na ordem do pódio');
  const textos=await page.locator('.rank-premio').allTextContents();
  assert.match(textos[1],/Campeão.*15\.000.*Ultimate Booster grátis.*Campeão · Temporada 1.*Moldura do Campeão/);
  assert.match(textos[0],/Vice-campeão.*10\.000.*Premium Booster grátis.*Moldura de Prata/);
  assert.match(textos[2],/3º lugar.*7\.000.*Premium Booster grátis.*Moldura de Bronze/);
  assert.equal(await page.locator('.rank-premio-resgatar').count(),0,'nada para resgatar antes do fim');
  await page.waitForTimeout(900);
  if(shots)await page.screenshot({path:shots+'-premios.png'});
  await page.keyboard.press('Escape');await painel.waitFor({state:'detached'});
  await page.keyboard.press('Escape');await rank.waitFor({state:'detached'});

  // ---------- Fim da temporada: o jogador em 2º, um bot em 1º e outro em 3º ----------
  const bots=await page.evaluate(({DIA})=>{
   const C=GoghosConta,P=GoghosPlacar,p=C.perfil();
   p.trophies=3000;p.pass.inicio-=16*DIA;localStorage.setItem(C.KEY,JSON.stringify(p));
   const d=P.read(),ids=P.profiles.map(x=>x.id);
   for(const [i,id] of ids.entries()){const a=C.normalizar(d.bots[id]);a.trophies=i===4?3500:i===9?2900:200+i;d.bots[id]=a;}
   localStorage.setItem('goghos.bots.v1',JSON.stringify(d));
   return {primeiro:ids[4],terceiro:ids[9],moedas:C.normalizar(d.bots[ids[4]]).coins};
  },{DIA});
  const antes=await page.evaluate(()=>GoghosConta.perfil().coins);
  await page.evaluate(()=>GoghosPlacar.fecharTemporada());
  await page.locator('.cosmos-ranked-alerta').waitFor({state:'visible'});
  if(shots)await page.screenshot({path:shots+'-aviso.png',clip:{x:760,y:220,width:480,height:340}});
  const st=await page.evaluate(()=>GoghosConta.podio());
  assert.equal(st.fechado,true);assert.equal(st.lugar,2);assert.equal(st.pode,true);
  assert.deepEqual(st.podio.map(r=>[r.lugar,r.human,r.trophies]),[[1,false,3500],[2,true,3000],[3,false,2900]]);
  // O bot do 1º lugar já recebeu: 15.000 moedas (ou mais, com o Booster em moedas), título e moldura de Campeão.
  const b1=await page.evaluate(id=>{const a=GoghosPlacar.botAccount(id);return {coins:a.coins,cos:a.cosmetics.owned,hist:a.history.at(-1).texto};},bots.primeiro);
  assert(b1.coins>=bots.moedas+15000,'bot campeão recebe as moedas');
  assert(b1.cos.includes('titulo-campeao-s1')&&b1.cos.includes('moldura-campeao-s1'));
  assert.match(b1.hist,/Pódio da Temporada 1: 1º lugar \(Campeão\)/);
  // Uma série depois do fim não muda o pódio final.
  await page.evaluate(()=>GoghosPlacar.register({botMatch:'depois-do-fim',fila:'casual',jogadores:[{venceu:false}],bots:[]}));
  assert.equal(await page.evaluate(()=>GoghosConta.podio().podio[0].trophies),3500);

  await page.click('button.cosmos-ranked');await rank.waitFor();
  await painel.waitFor({timeout:5000});
  assert.equal(await page.locator('#rank-premios-titulo').textContent(),'Pódio final · Temporada 1');
  assert.equal(await page.locator('.rank-temporada').getAttribute('data-estado'),'resgatar');
  assert.equal(await page.locator('.rank-degrau-premio').count(),0,'temporada encerrada: sem etiquetas');
  const meu=page.locator('.rank-premio.meu');
  assert.equal(await meu.getAttribute('data-lugar'),'2');
  assert.match(await meu.textContent(),/VOCÊ/);
  assert.equal(await page.locator('.rank-premio-quem').count(),3,'quem ficou em cada lugar');
  await page.waitForTimeout(900);
  if(shots)await page.screenshot({path:shots+'-final.png'});
  await page.click('.rank-premio-resgatar');
  const revela=page.locator('.rank-revela');await revela.waitFor();
  assert.equal(await page.locator('#rank-revela-titulo').textContent(),'Vice-campeão!');
  const prem=await page.evaluate(()=>GoghosConta.podio().premio);
  assert.equal(prem.moedas,10000);
  const depois=await page.evaluate(()=>GoghosConta.perfil());
  assert.equal(depois.coins-antes,prem.total,'moedas somadas');
  assert(prem.personagem?depois.characters.includes(prem.personagem):prem.boosterMoedas===4500,'Booster grátis entregue');
  assert(depois.cosmetics.owned.includes('titulo-vice-s1')&&depois.cosmetics.owned.includes('moldura-prata-s1'));
  await page.waitForFunction(()=>[...document.querySelectorAll('.rank-revela img')].every(i=>i.complete&&i.naturalWidth>0));
  await page.waitForTimeout(1800);
  if(shots)await page.screenshot({path:shots+'-revela.png'});
  await page.click('.rank-revela-equipar');
  await page.waitForFunction(()=>GoghosConta.perfil().cosmetics.equipped.titulo==='titulo-vice-s1'&&GoghosConta.perfil().cosmetics.equipped.moldura==='moldura-prata-s1');
  await page.click('.rank-revela-ok');await revela.waitFor({state:'detached'});
  assert.equal(await page.locator('.rank-temporada').getAttribute('data-estado'),'final');
  assert.match(await page.locator('.rank-temporada').textContent(),/Prêmio do 2º lugar resgatado/);
  // Não dá para resgatar duas vezes.
  assert.equal((await page.evaluate(()=>GoghosConta.resgatarPodio())).error,'resgatado');
  await page.keyboard.press('Escape');await rank.waitFor({state:'detached'});
  await page.locator('.cosmos-ranked-alerta').waitFor({state:'hidden'});
  assert.equal((await page.locator('.cosmos-profile>strong').textContent()).trim(),'Vice-campeão · Temporada 1','título no perfil do menu');
  if(shots)await page.screenshot({path:shots+'-menu.png'});

  // ---------- DECK e Loja: os cosméticos do pódio não estão à venda ----------
  await page.click('button.cosmos-shop');
  await page.locator('.loja').first().waitFor();
  const cosmLoja=await page.evaluate(()=>GoghosConta.COSMETICOS.filter(c=>c.podio).map(c=>c.id));
  assert.equal(cosmLoja.length,6);
  await page.locator('[role=tab]').filter({hasText:'Cosméticos'}).first().click();
  for(const id of cosmLoja)assert.equal(await page.locator('.cosm-item[data-id="'+id+'"]').count(),0,'fora da Loja: '+id);
  assert.deepEqual(errors,[]);
  console.log('PASS v1.9.0 no navegador: prazo e prêmios do pódio no Ranking, pódio final congelado, aviso no menu, resgate com revelação (2º lugar: 10.000 moedas, Premium Booster grátis, título e moldura), bot campeão pago na hora e cosméticos fora da Loja.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
