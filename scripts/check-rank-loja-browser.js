// v0.99.13: Ranking e Loja de Boosters no navegador. v1.0.0: a Loja, o DECK e o Ranking abrem pelo menu principal; a Loja
// tem quatro abas (Personagens, Boosters de personagens, Boosters de apoio e Cosméticos) e cobra pela conta; a tela de
// modos perdeu o atalho da Loja (o Ranking continua). Conta nova: 0 moedas, Mike, Stally e Elish, Bandeide e Na Moleira.
// v1.8.0: três abas (Personagens, Boosters, Cosméticos); a aba Boosters é uma página com rolagem e atalhos para as seções
// Personagens, Apoio e ULTRA. O Booster ULTRA dá a carta do Cavaleiro ULTRA, que fica bloqueada sem o Cavaleiro.
// Uso: ARENA_URL=http://127.0.0.1:8301/arena-batalha.html node scripts/check-rank-loja-browser.js
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8301/arena-batalha.html';
const shots=process.env.SHOTS||'';
const moedas=page=>page.evaluate(()=>GoghosConta.perfil().coins);
const darMoedas=(page,n)=>page.evaluate(n=>{const p=GoghosConta.perfil();p.coins=n;localStorage.setItem(GoghosConta.KEY,JSON.stringify(p));GoghosConta.avisar();},n);

(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1600,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.addInitScript(()=>{try{if(!sessionStorage.getItem('limpo')){localStorage.clear();sessionStorage.setItem('limpo','1');}}catch{}});
  await page.goto(new URL('index.html?menu=1',arena).href);
  await page.locator('[data-act="shell-start"]:enabled').waitFor({timeout:30000});
  await page.click('[data-act="shell-start"]');
  await page.waitForFunction(()=>GOGHOS.IntroPresenter.getDebugState().phase==='title-ready',null,{timeout:30000});
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>!GOGHOS.IntroPresenter.isActive(),null,{timeout:15000});
  await page.locator('button.cosmos-shop').waitFor();
  // Conta nova (reset único): 0 moedas no menu.
  assert.equal(await moedas(page),0);assert.deepEqual(await page.evaluate(()=>GoghosConta.perfil().characters),['Mike','Stally','Elish']);
  assert.equal((await page.locator('.cosmos-coins>b').textContent()).trim(),'0');
  for(const s of ['cosmos-shop','cosmos-deck','cosmos-ranked'])assert.equal(await page.locator('button.cosmos-shortcut.'+s).count(),1,s);

  // ---------- Ranking ----------
  await page.click('button.cosmos-ranked');
  const rank=page.locator('.rank[role=dialog]');await rank.waitFor();
  assert.equal(await page.locator('#rank-titulo').textContent(),'Ranking');
  assert.equal(await page.locator('.rank-linha').count(),21,'jogador + 20 bots');
  assert.equal(await page.locator('.rank-degrau').count(),3,'pódio com os três primeiros');
  const voce=page.locator('.rank-linha.voce');
  assert.equal(await voce.count(),1);assert.match(await voce.textContent(),/Jogador.*VOCÊ/);
  assert.match(await page.locator('.rank-barra-texto').textContent(),/^Faltam \d+ troféus para o Tier D$/);
  await page.waitForFunction(()=>[...document.querySelectorAll('.rank img')].every(i=>i.complete));
  for(const i of await page.evaluate(()=>[...document.querySelectorAll('.rank img')].map(i=>({src:i.getAttribute('src'),ok:i.naturalWidth>0}))))assert(i.ok,'imagem do Ranking: '+i.src);
  // v1.2.0: rank do Ranked em cada linha e no botão do título; o botão abre a escada dos 7 ranks.
  assert.equal(await page.locator('.rank-linha .rank-rank img').count(),21,'rank em cada linha');
  assert.equal(await page.locator('.rank-linha.voce .rank-rank img').getAttribute('src'),'assets/ranked-v120/madeira.svg','conta nova em Madeira');
  await page.click('.rank-meu-rank');
  await page.locator('.rank-escada').waitFor();
  assert.deepEqual(await page.locator('.rank-degraus li b').allTextContents(),['Madeira','Ferro','Prata','Ouro','Rubi','Daly Master 1','Daly Master 2']);
  assert.equal(await page.locator('.rank-degraus li.atual b').textContent(),'Madeira');
  assert.match(await page.locator('.rank-escada-voce').textContent(),/Faltam 150 pontos para Ferro/);
  await page.waitForFunction(()=>[...document.querySelectorAll('.rank-degraus img')].every(i=>i.complete&&i.naturalWidth>0));
  if(shots)await page.screenshot({path:shots+'-ranks.png'});
  await page.keyboard.press('Escape');await page.locator('.rank-escada').waitFor({state:'detached'});
  assert.equal(await rank.count(),1,'Esc fecha só a escada');
  // Ficha de um bot: conta própria (começa do zero, com os iniciais).
  await page.locator('.rank-linha.bot').first().click();
  await page.locator('.rank-ficha').waitFor();
  assert.match(await page.locator('.rank-ficha').textContent(),/Mike/);
  if(shots)await page.screenshot({path:shots+'-rank.png'});
  // Apelido: lápis, digitar, Enter.
  await page.keyboard.press('Escape');
  if(await page.locator('.rank-ficha').count())await page.keyboard.press('Escape');
  if(!await rank.count()){await page.click('button.cosmos-ranked');await rank.waitFor();}
  await page.click('.rank-lapis');await page.keyboard.press('Control+A');await page.keyboard.type('Mestre<b>');await page.keyboard.press('Enter');
  assert.equal(await page.locator('.rank-eu-nome span').textContent(),'Mestreb');
  assert.equal(await page.evaluate(()=>GoghosPlacar.playerName()),'Mestreb');
  await page.keyboard.press('Escape');await rank.waitFor({state:'detached'});

  // ---------- Loja: três abas (v1.8.0) ----------
  await page.click('button.cosmos-shop');
  const loja=page.locator('.loja[role=dialog]');await loja.waitFor();
  assert.equal(await page.locator('#loja-titulo').textContent(),'Loja');
  for(const aba of ['personagens','boosters','cosmeticos'])assert.equal(await page.locator('#loja-aba-'+aba).count(),1,'aba '+aba);
  assert.equal(await page.locator('#loja-aba-apoio').count(),0,'Boosters de apoio viraram uma seção da aba Boosters');
  assert.deepEqual(await page.locator('.loja-aba-botao span').allTextContents(),['Personagens','Boosters','Cosméticos']);
  // Personagens: 29 na vitrine; v1.0.1: Sam é Lendário (12.500 moedas), bloqueado e sem saldo.
  // v1.10.0: mais a ficha "Em breve" do Dabby Edy, sem preço nem compra.
  assert.equal(await page.locator('.loja-heroi:not(.em-breve)').count(),29);
  assert.equal(await page.locator('.loja-heroi.em-breve').count(),1);
  const chips=await page.locator('.loja-filtro[data-filtro-r]').evaluateAll(b=>b.map(x=>x.textContent));
  assert.deepEqual(chips,['Todas','Inicial','Raro','Épico','Mítico','Lendário','Secreto'],'filtros só com raridades que têm personagem: '+chips);
  await page.click('.loja-heroi[data-nome="Sam"]');
  const comprar=page.locator('.ficha-comprar');
  assert.equal(await page.locator('.loja-ficha .ficha-raridade').textContent(),'Lendário');
  assert.equal(await comprar.getAttribute('aria-disabled'),'true');assert.match(await comprar.textContent(),/12\.500/);
  assert.match(await page.locator('.ficha-motivo').textContent(),/Faltam 12\.500 moedas/);
  await comprar.click({force:true});assert.equal(await page.evaluate(()=>GoghosConta.possuiPersonagem('Sam')),false,'sem saldo, nada acontece');
  await page.click('.loja-heroi[data-nome="Mike"]');assert.match(await comprar.textContent(),/Personagem inicial/);
  assert.equal(await page.locator('.loja-ficha .ficha-raridade').textContent(),'Inicial');
  // v1.1.0: Unicorn é exclusiva do Passe da Temporada 1. Mesmo com moedas, a Loja não vende: o botão abre o Passe.
  await darMoedas(page,2800);
  const uni=page.locator('.loja-heroi[data-nome="Unicorn"]');
  assert(/\bdo-passe\b/.test(await uni.getAttribute('class')),'vitrine marca a Unicorn como do Passe');assert.equal((await uni.locator('.heroi-preco').textContent()).trim(),'PASSE S1');
  await uni.click();
  assert.equal(await page.locator('.loja-ficha .ficha-raridade').textContent(),'Raro');
  assert.match(await comprar.textContent(),/Ver o Passe S1/);
  assert.match(await page.locator('.ficha-motivo').textContent(),/só chega pelo Passe Premium/);
  await comprar.click();
  await page.locator('.passe[role=dialog]').waitFor();
  assert.equal(await page.evaluate(()=>GoghosConta.possuiPersonagem('Unicorn')),false,'abrir o Passe não dá a Unicorn');
  await page.click('.passe-voltar');await page.locator('.passe[role=dialog]').waitFor({state:'detached',timeout:5000});
  assert.equal(await moedas(page),2800,'nada cobrado');
  // Com moedas: compra direta do DD-X (Raro, 1.500), uma vez só, mesmo com clique duplo.
  await page.click('.loja-heroi[data-nome="DD-X"]');
  assert.equal(await page.locator('.loja-ficha .ficha-raridade').textContent(),'Raro');
  assert.equal(await comprar.getAttribute('aria-disabled'),'false');
  await comprar.dblclick();
  await page.waitForFunction(()=>GoghosConta.possuiPersonagem('DD-X'));
  await page.waitForTimeout(800);
  assert.equal(await moedas(page),1300,'1.500 cobrados uma vez');
  if(shots)await page.screenshot({path:shots+'-loja-personagens.png'});
  // Boosters de personagens: Basic 1.000, Premium 4.500, Ultimate 10.000.
  await page.click('#loja-aba-boosters');
  // v1.8.0: uma página só, com as três seções e os atalhos fixos.
  assert.deepEqual(await page.locator('#loja-painel-boosters .loja-secao').evaluateAll(s=>s.map(x=>x.dataset.secao)),['personagens','apoio','ultra']);
  assert.deepEqual(await page.locator('.loja-atalho span').allTextContents(),['Personagens','Apoio','ULTRA']);
  assert.equal(await page.locator('.loja-atalho.ativo').getAttribute('data-ir'),'personagens');
  assert(await page.evaluate(()=>{const r=document.querySelector('#loja-painel-boosters .loja-rolagem');return r.scrollHeight>r.clientHeight+400&&getComputedStyle(r).overflowY==='auto';}),'a página de Boosters rola');
  if(shots)await page.screenshot({path:shots+'-loja-boosters.png'});
  for(const [id,preco] of [['basic','1.000'],['premium','4.500'],['ultimate','10.000']]){
   const v=page.locator('.loja-vitrine[data-pack="'+id+'"]');assert.equal(await v.count(),1,id);
   assert.match(await v.locator('.loja-botao').textContent(),new RegExp(preco.replace('.','\\.')),id+': '+preco);
   assert(await v.locator('.loja-chances li').count()>=3,id+': chances');
  }
  assert.equal(await page.locator('.loja-vitrine[data-pack="premium"] .loja-botao').getAttribute('aria-disabled'),'true');
  await page.click('.loja-vitrine[data-pack="basic"] .loja-botao');
  await page.locator('.abre-pacote').waitFor();await page.click('.abre-pacote');
  await page.locator('[data-guardar]').waitFor({state:'visible',timeout:15000});
  const ganho=await page.evaluate(()=>GoghosConta.perfil().pendingCharacterPack?.name);
  assert(ganho&&!['Mike','Stally','Elish','Unicorn','DD-X'].includes(ganho),'personagem novo: '+ganho);
  assert(['raro','epico'].includes(await page.evaluate(n=>GoghosConta.raridade(n),ganho)),'Basic sem Comum na lista: Raro ou Épico');
  assert(await page.evaluate(n=>GoghosConta.possuiPersonagem(n),ganho),'na coleção desde a compra');
  if(shots)await page.screenshot({path:shots+'-loja-abre.png'});
  await page.click('[data-guardar]');
  await page.locator('.loja-abre').waitFor({state:'detached',timeout:15000});
  assert.equal(await page.evaluate(()=>GoghosConta.perfil().pendingCharacterPack||null),null);
  assert.equal(await moedas(page),300);
  // Boosters de apoio: o primeiro é grátis; depois 300; Brilhante 800 (v1.6.0).
  await page.click('.loja-atalho[data-ir="apoio"]');
  await page.waitForFunction(()=>{const r=document.querySelector('#loja-painel-boosters .loja-rolagem'),s=document.querySelector('#loja-secao-apoio');
   return document.querySelector('.loja-atalho.ativo')?.dataset.ir==='apoio'&&Math.abs(s.getBoundingClientRect().top-r.getBoundingClientRect().top)<200;},null,{timeout:5000});
  const apoio=page.locator('.loja-vitrine[data-pack=apoio]'),brilho=page.locator('.loja-vitrine[data-pack=brilhante]');
  assert.match(await apoio.locator('.loja-botao').textContent(),/grátis/i);
  assert.match(await brilho.locator('.loja-botao').textContent(),/800/);assert.match(await brilho.textContent(),/Faltam 500 moedas/);
  const total=await page.evaluate(()=>GoghosPacotes.catalog.length);
  assert.equal(await page.locator('.loja-contagem').textContent(),'2 / '+total,'Bandeide e Na Moleira');
  await apoio.locator('.loja-botao').click();
  await page.locator('.abre-pacote').waitFor();await page.click('.abre-pacote');
  await page.locator('[data-guardar]').waitFor({state:'visible',timeout:15000});
  await page.click('[data-guardar]');await page.locator('.loja-abre').waitFor({state:'detached',timeout:15000});
  assert.equal(await moedas(page),300,'grátis');assert.equal(await page.locator('.loja-contagem').textContent(),'3 / '+total);
  assert.match(await apoio.locator('.loja-botao').textContent(),/300/);
  // v1.6.0: chances fixas 60/27/10/3; as Comuns já são da conta, então a Comum aparece como repetida (+40 moedas).
  const linhas=await apoio.locator('.loja-chances li').evaluateAll(l=>l.map(x=>x.textContent));
  assert.equal(linhas[0],'60%Comumrepetida +40','Comum repetida: '+linhas);
  for(const [k,ini] of [[1,'27%Raro'],[2,'10%Épico'],[3,'3%Lendário']])assert(linhas[k].startsWith(ini),'chance fixa '+ini+': '+linhas);
  const brilhoLinhas=await brilho.locator('.loja-chances li').evaluateAll(l=>l.map(x=>x.textContent));
  assert(brilhoLinhas.length===2&&brilhoLinhas[0].startsWith('90%Épico')&&brilhoLinhas[1].startsWith('10%Lendário'),'Brilhante 90/10: '+brilhoLinhas);
  // v1.8.0 · Booster ULTRA (4.500): carta do Cavaleiro ULTRA; sem o Cavaleiro ela chega, mas fica bloqueada.
  await darMoedas(page,5000);
  await page.click('.loja-atalho[data-ir="ultra"]');
  await page.waitForFunction(()=>document.querySelector('.loja-atalho.ativo')?.dataset.ir==='ultra',null,{timeout:5000});
  const ultra=page.locator('.loja-vitrine[data-pack="ultra"]'),cartaUltra=page.locator('.ultra-item[data-id="cavaleiro-ultra"]');
  assert.match(await ultra.locator('.loja-botao').textContent(),/4\.500/);
  assert.deepEqual(await ultra.locator('.loja-chances li').allTextContents(),['100%Cavaleiro']);
  assert.match(await cartaUltra.locator('.ultra-estado').textContent(),/Bloqueada · vem no Booster ULTRA/);
  assert.deepEqual(await cartaUltra.locator('.ultra-stats b').allTextContents(),['1220','100','3'],'números da carta ULTRA');
  assert.equal(await page.locator('.ultras-contagem').textContent(),'0 / 1');
  if(shots)await page.screenshot({path:shots+'-loja-ultra.png'});
  await ultra.locator('.loja-botao').click();
  await page.locator('.abre-pacote').waitFor();await page.click('.abre-pacote');
  await page.locator('[data-guardar]').waitFor({state:'visible',timeout:15000});
  assert.match(await page.locator('.loja-abre .abre-info .nova').textContent(),/CARTA ULTRA · BLOQUEADA \(falta o Cavaleiro\)/);
  assert.equal(await page.locator('.loja-abre .abre-selo').textContent(),'ULTRA!!');
  assert.deepEqual(await page.evaluate(()=>[GoghosConta.perfil().ultras,GoghosConta.perfil().pendingUltraPack?.id]),[['cavaleiro-ultra'],'cavaleiro-ultra']);
  if(shots)await page.screenshot({path:shots+'-loja-ultra-abre.png'});
  await page.click('[data-guardar]');await page.locator('.loja-abre').waitFor({state:'detached',timeout:15000});
  assert.equal(await moedas(page),500,'4.500 cobrados');
  assert.equal(await page.evaluate(()=>GoghosConta.perfil().pendingUltraPack||null),null);
  assert(/\btravada\b/.test(await cartaUltra.getAttribute('class')),'carta na coleção, bloqueada');
  assert.match(await cartaUltra.locator('.ultra-estado').textContent(),/bloqueada: libere o Cavaleiro/);
  assert.equal(await page.locator('.ultras-contagem').textContent(),'1 / 1');
  assert.match(await ultra.locator('.loja-botao').textContent(),/Coleção completa/);
  assert.deepEqual(await page.evaluate(()=>GoghosConta.ultrasLiberadas()),[],'sem o Cavaleiro, o Modo ULTRA não libera');
  if(shots)await page.screenshot({path:shots+'-loja-ultra-travada.png'});
  // O botão "Ver Cavaleiro" leva à ficha dele na aba Personagens.
  await cartaUltra.locator('.ultra-heroi').click();
  assert.equal(await page.locator('#loja-aba-personagens').getAttribute('aria-selected'),'true');
  assert.equal(await page.locator('.loja-ficha .ficha-nome').textContent(),'Cavaleiro');
  // Com o Cavaleiro, a carta fica pronta.
  await page.evaluate(()=>{const p=GoghosConta.perfil();p.characters=[...p.characters,'Cavaleiro'];localStorage.setItem(GoghosConta.KEY,JSON.stringify(p));GoghosConta.avisar();});
  await page.click('#loja-aba-boosters');await page.click('.loja-atalho[data-ir="ultra"]');
  await page.waitForFunction(()=>document.querySelector('.ultra-item[data-id="cavaleiro-ultra"]').classList.contains('usavel'));
  assert.match(await cartaUltra.locator('.ultra-estado').textContent(),/pronta/);
  assert.deepEqual(await page.evaluate(()=>GoghosConta.ultrasLiberadas()),['cavaleiro-ultra']);
  await page.evaluate(()=>{const p=GoghosConta.perfil();p.characters=p.characters.filter(n=>n!=='Cavaleiro');localStorage.setItem(GoghosConta.KEY,JSON.stringify(p));GoghosConta.avisar();});
  // Cosméticos: preços e equipar.
  await page.click('#loja-aba-cosmeticos');
  assert(await page.locator('.cosm-item').count()>=8);
  await darMoedas(page,1000);
  const titulo=page.locator('.cosm-item[data-id="titulo-cacador"] .cosm-botao');
  assert.match(await titulo.textContent(),/900/);
  await titulo.click();await page.waitForFunction(()=>GoghosConta.perfil().cosmetics.owned.includes('titulo-cacador'));
  assert.equal(await moedas(page),100);
  if(shots)await page.screenshot({path:shots+'-loja-cosmeticos.png'});
  await page.keyboard.press('Escape');await loja.waitFor({state:'detached'});
  assert.equal((await page.locator('.cosmos-coins>b').textContent()).trim(),'100','o menu relê a conta');

  // ---------- DECK ----------
  await page.click('button.cosmos-deck');
  const deck=page.locator('.deck[role=dialog]');await deck.waitFor();
  for(const aba of ['personagens','apoios','cosmeticos','inventario'])assert.equal(await page.locator('#deck-aba-'+aba).count(),1,'aba '+aba);
  assert.equal(await page.locator('.deck-grade .loja-heroi.tem').count(),5,'Mike, Stally, Elish, DD-X e o do Booster');
  await page.click('#deck-aba-inventario');await page.waitForTimeout(300);
  assert.match(await deck.textContent(),/Ranked/);
  if(shots)await page.screenshot({path:shots+'-deck.png'});
  // v1.3.0: aba Cartas de apoio — "Seu deck" com 3 vagas; troca em dois cliques; nunca 2 Lendárias no deck.
  await page.evaluate(()=>{const p=GoghosConta.perfil();p.ownedSupports=[...new Set([...p.ownedSupports,'escudo-volatil','papakill','recruta'])];
   p.supportDeck=['bandeide','escudo-volatil','papakill'];p.favoriteSupport=null;localStorage.setItem(GoghosConta.KEY,JSON.stringify(p));GoghosConta.avisar();});
  await page.click('#deck-aba-apoios');await page.waitForTimeout(300);
  const vagas=()=>page.locator('.deck-meu-carta[data-id]').evaluateAll(b=>b.map(x=>x.dataset.id));
  assert.deepEqual(await vagas(),['bandeide','escudo-volatil','papakill'],'Seu deck: 3 vagas');
  assert.match(await page.locator('.deck-meu-conta').textContent(),/3/);
  assert.equal(await page.locator('.deck-apoios .deck-apoio.deck').count(),3,'selo DECK nas 3 cartas');
  await page.click('.deck-apoios .deck-apoio[data-id="recruta"]');
  assert.equal((await page.locator('.deck-ficha-apoio .deck-monte span').textContent()).trim(),'Pôr no deck');
  await page.click('.deck-ficha-apoio .deck-monte');
  assert.deepEqual(await page.locator('.deck-meu-carta.alvo').evaluateAll(b=>b.map(x=>x.dataset.id)),['papakill'],'Lendária só no lugar da Lendária');
  await page.click('.deck-meu-carta[data-id="bandeide"]');
  assert.match(await page.locator('.deck-motivo').textContent(),/Lendária/);
  assert.deepEqual(await page.evaluate(()=>GoghosConta.perfil().supportDeck),['bandeide','escudo-volatil','papakill'],'recusa não mexe no deck');
  await page.click('.deck-meu-carta[data-id="papakill"]');
  await page.waitForFunction(()=>GoghosConta.perfil().supportDeck.includes('recruta'));
  assert.deepEqual(await page.evaluate(()=>GoghosConta.perfil().supportDeck),['bandeide','escudo-volatil','recruta']);
  assert.deepEqual(await vagas(),['bandeide','escudo-volatil','recruta']);
  assert.match(await page.locator('.deck-motivo').textContent(),/Recruta entrou no deck no lugar de Papakill/);
  // Trocar a partir do deck: Escudo Volátil sai, Papakill não pode entrar (já há uma Lendária); Esc cancela sem fechar.
  await page.click('.deck-meu-carta[data-id="escudo-volatil"]');await page.click('.deck-ficha-apoio .deck-monte');
  assert.equal(await page.locator('.deck-apoios .deck-apoio.alvo[data-id="papakill"]').count(),0);
  await page.keyboard.press('Escape');assert.equal(await page.locator('.deck-apoios.trocando').count(),0);assert.equal(await deck.count(),1);
  if(shots){await page.waitForTimeout(1500);await page.screenshot({path:shots+'-deck-apoios.png'});}
  await page.keyboard.press('Escape');await deck.waitFor({state:'detached'});
  assert.deepEqual(errors,[],'sem erros no console (menu)');

  // ---------- Tela de modos: sem Loja, com Ranking ----------
  const modos=await browser.newPage({viewport:{width:1600,height:900}});
  const modosErr=[];modos.on('pageerror',e=>modosErr.push(String(e)));
  await modos.addInitScript(()=>{window.GOGHOS_MODOS_FIXO=true;});
  await modos.goto(arena);await modos.locator('.modos').waitFor({timeout:30000});
  assert.equal(await modos.locator('.modos-loja').count(),0,'a Loja saiu da tela de modos');
  assert.equal(await modos.locator('.modos-atalho.modos-rank').count(),1,'o Ranking continua');
  assert.deepEqual(modosErr,[]);

  // ---------- pacotes.html ----------
  const host=await browser.newPage({viewport:{width:1280,height:720}});
  const hostErrors=[];host.on('pageerror',e=>hostErrors.push(String(e)));
  await host.goto(new URL('pacotes.html',arena).href);
  await host.locator('.loja[role=dialog]').waitFor();
  assert.equal(await host.locator('[id^="loja-aba-"]').count(),3);
  // v1.8.0: o link antigo ?aba=apoio abre a aba Boosters já na seção de apoio.
  await host.goto(new URL('pacotes.html?aba=apoio',arena).href);
  await host.locator('.loja[role=dialog]').waitFor();
  assert.equal(await host.locator('#loja-aba-boosters').getAttribute('aria-selected'),'true');
  assert.equal(await host.locator('.loja-atalho.ativo').getAttribute('data-ir'),'apoio');
  assert.deepEqual(hostErrors,[]);
  console.log('PASS Ranking, Loja e DECK pelo menu: conta nova, pódio e 21 linhas, rank em cada linha e escada dos 7 ranks, apelido, 3 abas da Loja (compra direta uma vez só; Boosters numa página com rolagem: personagem, apoio grátis e ULTRA bloqueada sem o Cavaleiro; cosmético), DECK, modos sem Loja e pacotes.html.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
