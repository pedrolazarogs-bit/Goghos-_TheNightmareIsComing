// v0.99.13: Ranking e Loja de Boosters no navegador — atalhos na tela de modos, pódio e lista do Ranking, apelido
// editável, vitrine dos dois Boosters com chances, abertura animada do pacote grátis, carta nova na coleção e a página
// própria pacotes.html. Uso: ARENA_URL=http://127.0.0.1:8301/arena-batalha.html node scripts/check-rank-loja-browser.js
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8301/arena-batalha.html';
const shots=process.env.SHOTS||'';

(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1600,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.addInitScript(()=>{window.GOGHOS_MODOS_FIXO=true;try{localStorage.clear();}catch{}});
  await page.goto(arena);
  await page.locator('.modos').waitFor({timeout:30000});
  // Atalhos na tela de modos.
  assert.equal(await page.locator('.modos-atalho.modos-loja').count(),1);assert.equal(await page.locator('.modos-atalho.modos-rank').count(),1);
  assert.equal(await page.locator('.modos-loja span').textContent(),'Loja');assert.equal(await page.locator('.modos-rank span').textContent(),'Ranking');

  // ---------- Ranking ----------
  await page.click('.modos-rank');
  const rank=page.locator('.rank[role=dialog]');await rank.waitFor();
  assert.equal(await page.locator('#rank-titulo').textContent(),'Ranking');
  assert.equal(await page.locator('.rank-linha').count(),21,'jogador + 20 bots');
  assert.equal(await page.locator('.rank-degrau').count(),3,'pódio com os três primeiros');
  assert.equal(await page.locator('.rank-degrau[data-lugar="1"] .rank-coroa').count(),1,'coroa no 1º lugar');
  const voce=page.locator('.rank-linha.voce');
  assert.equal(await voce.count(),1);assert.match(await voce.textContent(),/Jogador.*VOCÊ/);
  assert.equal(await page.locator('.rank-eu-nome span').textContent(),'Jogador','sem apelido, "Jogador"');
  assert.match(await page.locator('.rank-barra-texto').textContent(),/^Faltam \d+ troféus para o Tier D$/);
  const imgs=await page.evaluate(()=>[...document.querySelectorAll('.rank img')].map(i=>({src:i.getAttribute('src'),ok:i.complete&&i.naturalWidth>0})));
  await page.waitForFunction(()=>[...document.querySelectorAll('.rank img')].every(i=>i.complete));
  for(const i of await page.evaluate(()=>[...document.querySelectorAll('.rank img')].map(i=>({src:i.getAttribute('src'),ok:i.naturalWidth>0}))))assert(i.ok,'imagem do Ranking: '+i.src);
  assert(imgs.length>40);
  assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('#rank-titulo')).fontFamily.includes('German Beauty')),true,'título na fonte do jogo');
  if(shots)await page.screenshot({path:shots+'-rank.png'});
  // Apelido: lápis, digitar, Enter. Vale na lista, no painel e na seleção (Jogador 1).
  await page.click('.rank-lapis');await page.keyboard.press('Control+A');await page.keyboard.type('Pedrão<b>');await page.keyboard.press('Enter');
  assert.equal(await page.locator('.rank-eu-nome span').textContent(),'Pedrãob');
  assert.match(await page.locator('.rank-linha.voce').textContent(),/Pedrãob/);
  assert.equal(await page.evaluate(()=>GoghosPlacar.playerName()),'Pedrãob');
  // Escape no campo cancela a edição sem fechar a tela.
  await page.click('.rank-lapis');await page.keyboard.type('xyz');await page.keyboard.press('Escape');
  assert.equal(await page.locator('.rank-eu-nome span').textContent(),'Pedrãob');assert.equal(await rank.count(),1);
  await page.keyboard.press('Escape');await rank.waitFor({state:'detached'});
  assert.equal(await page.locator('.modos').count(),1,'volta para a tela de modos');

  // ---------- Loja ----------
  await page.click('.modos-loja');
  const loja=page.locator('.loja[role=dialog]');await loja.waitFor();
  assert.equal(await page.locator('#loja-titulo').textContent(),'Loja de Boosters');
  assert.equal(await page.locator('.loja-vitrine').count(),2,'Booster de Apoio e Booster Brilhante');
  const apoio=page.locator('.loja-vitrine[data-pack=apoio]'),brilho=page.locator('.loja-vitrine[data-pack=brilhante]');
  assert.match(await apoio.textContent(),/grátis/i);
  assert.match(await brilho.locator('.loja-botao').textContent(),/250/);
  assert.equal(await brilho.locator('.loja-botao').isDisabled(),true,'180 moedas não pagam o Brilhante');
  assert.match(await brilho.textContent(),/Faltam 70 moedas/);
  assert.match(await page.locator('.loja-saldo').textContent(),/180/);
  assert.equal(await page.locator('.loja-contagem').first().textContent(),'3 / '+await page.evaluate(()=>GoghosPacotes.catalog.length));
  assert(await page.locator('.loja-chances').count()>=1,'chances de cada raridade');
  if(shots)await page.screenshot({path:shots+'-loja.png'});
  // Abre o pacote grátis: rasgar, revelar e guardar.
  await apoio.locator('.loja-botao').click();
  await page.locator('.abre-pacote').waitFor();
  await page.click('.abre-pacote');
  await page.locator('[data-guardar]').waitFor({state:'visible',timeout:8000});
  const ganho=await page.evaluate(()=>GoghosPacotes.view().pending?.id||null);
  assert(ganho,'a carta fica pendente até ser guardada');
  if(shots)await page.screenshot({path:shots+'-abre.png'});
  await page.click('[data-guardar]');
  await page.locator('.loja-abre').waitFor({state:'detached',timeout:10000});
  assert.equal(await page.evaluate(()=>GoghosPacotes.view().pending),null,'guardada: deixa de ser pendente');
  assert.match(await page.locator('.loja-saldo').textContent(),/180/,'o primeiro foi grátis');
  assert.equal(await page.locator('.loja-contagem').first().textContent(),'4 / '+await page.evaluate(()=>GoghosPacotes.catalog.length));
  const nova=page.locator('.colecao-carta[data-id="'+ganho+'"]');
  assert.equal(await nova.count(),1);assert.equal(await nova.locator('.colecao-nova').textContent(),'NOVA!','selo NOVA! na carta aberta');
  assert.match(await apoio.locator('.loja-botao').textContent(),/100/,'o segundo custa 100');
  await page.keyboard.press('Escape');await loja.waitFor({state:'detached'});
  // A seleção só oferece apoios desbloqueados (agora 4).
  assert.equal(await page.evaluate(()=>GoghosSelecaoTela.supportCatalog().length),4);
  assert.deepEqual(errors,[],'sem erros no console');

  // ---------- pacotes.html ----------
  const host=await browser.newPage({viewport:{width:1280,height:720}});
  const hostErrors=[];host.on('pageerror',e=>hostErrors.push(String(e)));
  await host.goto(new URL('pacotes.html',arena).href);
  await host.locator('.loja[role=dialog]').waitFor();
  assert.equal(await host.locator('.loja-vitrine').count(),2);
  assert.deepEqual(hostErrors,[]);
  console.log('PASS Ranking e Loja: atalhos, pódio, 21 linhas, apelido, dois Boosters com chances, abertura grátis, carta nova e pacotes.html.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
