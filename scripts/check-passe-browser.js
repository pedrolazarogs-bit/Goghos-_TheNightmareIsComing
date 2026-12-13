// v1.1.0: Passe da Temporada 1 e menu repaginado no navegador. O botão S1 abre o Passe; Personagens abre o DECK na aba de
// personagens; Deck abre o DECK nos apoios; Loja e Ranking continuam. No Passe: comprar o Premium pede confirmação (dois
// cliques), cobra uma vez, revela a Unicorn e libera a trilha Premium; "Resgatar tudo" entrega o que foi alcançado; a aba
// Missões resgata XP. v1.6.0: contagem dos 15 dias, missões de moedas por janela de 2 horas e 3 novas do Passe a cada
// 5 horas, com a tela de temporada encerrada. No celular o menu continua como na v1.0.1 (o repaginado é só do computador).
// Uso: ARENA_URL=http://127.0.0.1:8301/arena-batalha.html node scripts/check-passe-browser.js
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8301/arena-batalha.html';
const shots=process.env.SHOTS||'';
const perfil=page=>page.evaluate(()=>GoghosConta.perfil());
const mudar=(page,fn)=>page.evaluate(src=>{const p=GoghosConta.perfil();new Function('p',src)(p);localStorage.setItem(GoghosConta.KEY,JSON.stringify(p));GoghosConta.avisar();},fn);

async function abrirMenu(page){
 await page.addInitScript(()=>{try{if(!sessionStorage.getItem('limpo')){localStorage.clear();sessionStorage.setItem('limpo','1');}}catch{}});
 await page.goto(new URL('index.html?menu=1',arena).href);
 await page.locator('[data-act="shell-start"]:enabled').waitFor({timeout:30000});
 await page.click('[data-act="shell-start"]');
 await page.waitForFunction(()=>GOGHOS.IntroPresenter.getDebugState().phase==='title-ready',null,{timeout:30000});
 await page.keyboard.press('Enter');
 await page.waitForFunction(()=>!GOGHOS.IntroPresenter.isActive(),null,{timeout:15000});
}

(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  // ---------- Computador ----------
  const page=await browser.newPage({viewport:{width:1600,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await abrirMenu(page);
  const menu=page.locator('.cosmos-menu');
  // Atalhos de verdade: Passe, Personagens, Loja, Deck e Ranking (e o Play).
  const atalhos=await menu.locator('button.cosmos-shortcut').evaluateAll(b=>b.map(x=>[...x.classList].find(c=>/^cosmos-(passe|personagens|shop|deck|ranked)$/.test(c))));
  assert.deepEqual(atalhos,['cosmos-passe','cosmos-personagens','cosmos-shop','cosmos-deck','cosmos-ranked']);
  for(const s of ['.cosmos-passe','.cosmos-personagens','.cosmos-shop','.cosmos-deck','.cosmos-ranked','.cosmos-play','.cosmos-trophies','.cosmos-profile'])assert(await menu.locator(s).first().isVisible(),s+' visível');
  assert.match(await menu.locator('.cosmos-passe').innerText(),/Sonho de Unicórnio/);
  assert.match(await menu.locator('.cosmos-personagens').innerText(),/3\s*\/\s*29/);
  assert.match(await menu.locator('.cosmos-trophies').innerText(),/0[\s\S]*Iniciante/);
  if(shots)await page.screenshot({path:shots+'-menu.png'});
  // Personagens → DECK na aba de personagens; Deck → DECK nos apoios.
  for(const [botao,aba] of [['personagens','personagens'],['deck','apoios']]){
   await page.click('button.cosmos-'+botao);
   await page.locator('.loja.deck[role=dialog]').waitFor();
   assert.equal(await page.locator('#deck-aba-'+aba).getAttribute('aria-selected'),'true',botao+' abre a aba '+aba);
   await page.click('.loja.deck .loja-voltar');await page.locator('.loja.deck[role=dialog]').waitFor({state:'detached',timeout:5000});
  }
  // ---------- Passe ----------
  await page.click('button.cosmos-passe');
  const passe=page.locator('.passe[role=dialog]');await passe.waitFor();
  assert.match(await page.locator('#passe-titulo').innerText(),/Sonho de Unicórnio/i);
  assert.equal(await passe.locator('.passe-coluna').count(),30,'30 níveis');
  assert.equal(await passe.locator('button.pr[data-trilha="premium"][data-nivel="1"][data-tipo="personagem"]').count(),1,'Unicorn no nível 1 Premium');
  // Sem moedas: o Premium não é comprado.
  await passe.locator('.passe-comprar').click();await page.waitForTimeout(300);
  assert.equal((await perfil(page)).pass.premium,false);
  assert.match(await page.locator('.passe-aviso').last().innerText(),/Faltam 2\.400 moedas/);
  // Grátis nível 1: resgata 100 moedas.
  await passe.locator('button.pr[data-trilha="gratis"][data-nivel="1"]').click();
  await page.waitForFunction(()=>GoghosConta.perfil().coins===100);
  // Com moedas e XP: dois cliques compram (o primeiro só pede confirmação), uma vez só.
  await mudar(page,'p.coins=3000;p.pass.xp=4*80;');
  await page.waitForTimeout(200);
  await passe.locator('.passe-comprar').click();await page.waitForTimeout(250);
  assert.equal((await perfil(page)).pass.premium,false,'primeiro clique só confirma');
  await passe.locator('.passe-comprar').click();
  await page.locator('.passe-revela').waitFor();
  assert.match(await page.locator('#passe-revela-titulo').innerText(),/Unicorn é sua!/);
  let p=await perfil(page);
  assert.equal(p.coins,600,'2.400 cobrados uma vez');assert(p.characters.includes('Unicorn'));assert.equal(p.pass.premium,true);
  if(shots)await page.screenshot({path:shots+'-revela.png'});
  await page.click('.passe-revela-ok');await page.locator('.passe-revela').waitFor({state:'detached',timeout:5000});
  // Resgatar tudo: grátis 3 e 5, Premium 2 a 5.
  await passe.locator('.passe-tudo').click();
  await page.waitForFunction(()=>GoghosConta.perfil().pass.claimed.premium.length===5);
  p=await perfil(page);
  assert.deepEqual(p.pass.claimed.gratis,[1,3,5]);assert.deepEqual(p.pass.claimed.premium,[1,2,3,4,5]);
  assert(p.cosmetics.owned.includes('titulo-sonhador')&&p.ownedSupports.includes('sortudo'));
  if(shots)await page.screenshot({path:shots+'-trilha.png'});
  // Missões: uma série vencida com MVP completa "Seja MVP ou SVP".
  await mudar(page,"p.pass.counters={series:1,vitorias:1,mvp:1,destaques:1};");
  await page.click('#passe-aba-missoes');
  const botao=passe.locator('.passe-missoes .passe-missao-botao:not([disabled])').first();await botao.waitFor();
  const xp=(await perfil(page)).pass.xp;await botao.click();
  await page.waitForFunction(x=>GoghosConta.perfil().pass.xp===x+60,xp);
  if(shots)await page.screenshot({path:shots+'-missoes.png'});
  // v1.6.0: contagem dos 15 dias, blocos com o tempo até as próximas missões e as 3 novas do Passe (5 horas).
  assert.match(await passe.locator('.passe-prazo b').innerText(),/^Termina em (15 d 0 h|14 d 23 h)$/);
  assert.match(await passe.locator('.passe-bloco[data-bloco="moedas"] .passe-renova').innerText(),/^Novas em (\d+ h \d\d min|\d+ min)$/);
  assert.match(await passe.locator('.passe-bloco[data-bloco="rotativas"] .passe-renova').innerText(),/^Novas em (\d+ h \d\d min|\d+ min)$/);
  assert.equal(await passe.locator('.passe-moedas-missoes .passe-moeda-missao').count(),3);
  assert.equal(await passe.locator('.passe-rotativas .passe-missao').count(),3);
  // As novas também contaram a série de agora (base zerada): uma completa vira XP pelo botão dela.
  const nova=passe.locator('.passe-rotativas .passe-missao.pode .passe-missao-botao').first();
  if(await nova.count()){const x2=(await perfil(page)).pass.xp;await nova.click();await page.waitForFunction(x=>GoghosConta.perfil().pass.xp>x,x2);}
  // Tudo cabe no palco, sem um bloco por cima do outro.
  const caixas=await passe.locator('.passe-bloco,.passe-moedas-missoes,.passe-rotativas,.passe-missoes').evaluateAll(l=>l.map(e=>{const r=e.getBoundingClientRect();return [r.top,r.bottom];}));
  for(let i=1;i<caixas.length;i++)assert(caixas[i][0]>=caixas[i-1][1]-1,'blocos em ordem, sem sobrepor: '+JSON.stringify(caixas));
  assert(caixas.at(-1)[1]<=900,'as missões da temporada cabem na tela: '+caixas.at(-1)[1]);
  // Missão de moedas já paga nesta janela fica marcada.
  await mudar(page,"p.quests.active[0].progress=999999;p.quests.active[0].feita=true;");
  await passe.locator('.passe-moeda-missao.feita').first().waitFor();
  assert.match(await passe.locator('.passe-moeda-missao.feita small').first().innerText(),/Concluída/);
  if(shots)await page.screenshot({path:shots+'-missoes-v160.png'});
  // Fim dos 15 dias: "Temporada encerrada", o Premium sai de venda e as missões param.
  await mudar(page,"p.pass.inicio=Date.now()-16*86400000;");
  await page.waitForFunction(()=>/Temporada encerrada/.test(document.querySelector('.passe-prazo b')?.textContent||''));
  assert.equal(await passe.locator('.passe-rotativas .passe-missao').count(),0);
  assert(await passe.locator('.passe-missoes .passe-missao-botao:not([disabled])').count()===0,'missões da temporada sem resgate');
  if(shots)await page.screenshot({path:shots+'-encerrado.png'});
  await mudar(page,"p.pass.inicio=Date.now();");
  // Esc fecha e o menu mostra o nível novo.
  await page.keyboard.press('Escape');await passe.waitFor({state:'detached',timeout:5000});
  await page.waitForTimeout(300);
  // nível 5, ou 6 com o XP da missão nova do Passe resgatada acima (v1.6.0)
  const nivelFinal=await page.evaluate(()=>GoghosConta.passe().nivel);assert([5,6].includes(nivelFinal));
  assert.match(await menu.locator('.cosmos-passe').getAttribute('aria-label'),new RegExp('nível '+nivelFinal));
  assert.match(await menu.locator('.cosmos-personagens').innerText(),/4\s*\/\s*29/,'Unicorn conta na coleção');
  assert.deepEqual(errors,[],'sem erros no console: '+errors.join(' | '));

  // ---------- Celular (retrato e paisagem): o menu continua como na v1.0.1 ----------
  for(const [w,h] of [[390,844],[844,390]]){
   const ctx=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,hasTouch:true,isMobile:true});
   const cel=await ctx.newPage();const errosCel=[];cel.on('pageerror',e=>errosCel.push(String(e)));
   await abrirMenu(cel);
   const visiveis=await cel.locator('.cosmos-menu button').evaluateAll(b=>b.filter(x=>x.offsetParent!==null).map(x=>[...x.classList].find(c=>/^cosmos-(passe|personagens|shop|deck|ranked|play)$/.test(c))));
   assert.deepEqual(visiveis.filter(c=>c!=='cosmos-play'),['cosmos-shop','cosmos-deck','cosmos-ranked'],'celular '+w+'×'+h+': só Loja, Deck e Ranked');
   for(const s of ['.cosmos-trophies','.cosmos-dock','.cosmos-panel-deco','.cosmos-profile-name','.cosmos-profile-level'])assert.equal(await cel.locator('.cosmos-menu '+s).first().isVisible(),false,'celular sem '+s);
   assert.match(await cel.locator('.cosmos-deck>img').getAttribute('src'),/menu-v036\/deck\.webp$/,'arte do Deck de antes');
   if(shots)await cel.screenshot({path:shots+'-celular-'+w+'x'+h+'.png'});
   assert.deepEqual(errosCel,[],'celular sem erros: '+errosCel.join(' | '));
   await ctx.close();
  }
  console.log('PASS Passe S1 e menu v1.1.0: 5 atalhos (Passe, Personagens, Loja, Deck, Ranking), DECK na aba certa, Premium com confirmação e revelação da Unicorn, resgatar tudo, missão, Esc, celular igual à v1.0.1 (retrato e paisagem).');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
