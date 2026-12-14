// v1.7.0 (pedido do autor): depois de travar o personagem, quem joga monta o deck de apoio da partida. As 3 cartas do deck
// da conta já vêm marcadas ("Do deck", número da ordem e "NO DECK"); dá para trocar uma, duas ou as três por outras da
// coleção, no máximo 1 Lendária (a nova troca a antiga). O deck montado vai para a mão da batalha e o Recruta só traz
// personagens liberados na conta. O tempo esgotado completa com as cartas do deck da conta.
// Uso: ARENA_URL=http://127.0.0.1:8301/arena-batalha.html node scripts/check-deck-selecao-browser.js
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,acelerarSelecao,concluirSelecao}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8301/arena-batalha.html';
const shots=process.env.SHOT||'';
const CONTA={dataVersion:1,reset:'v1.0.0',ownedSupports:['escudo-volatil','papakill','brisa','sortudo','recruta'],supportDeck:['bandeide','escudo-volatil','papakill']};
async function open(browser,ritmo){
 const page=await browser.newPage({viewport:{width:1600,height:900}});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text());});
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
 await acelerarSelecao(page,ritmo);
 await page.addInitScript(p=>{try{if(!localStorage.getItem('goghos.sanctuary.v1'))localStorage.setItem('goghos.sanctuary.v1',JSON.stringify(p));}catch{}},CONTA);
 await page.goto(arena);
 await page.locator('#selecao').waitFor();
 await page.locator('#recarga').waitFor({state:'detached',timeout:20000});
 const modo=page.locator('.sel-modo [data-modo="solo"]');
 if(await modo.count()&&await modo.isVisible())await modo.click();
 return {page,errors};
}
// O clique do Playwright rola o palco (overflow hidden); o element.click() não.
const clicar=(page,sel)=>page.evaluate(sel=>document.querySelector(sel).click(),sel);
const snap=page=>page.evaluate(()=>window.GoghosSelecaoTela.snapshot());
// Escolhe o primeiro personagem livre na vez do jogador e espera o passo do deck abrir.
async function pickUntilDeck(page){
 for(;;){
  const t=await page.waitForFunction(()=>{const s=window.GoghosSelecaoTela?.snapshot();if(s?.apoio)return {apoio:true};if(!s||!s.turn)return {done:true};return s.turn.seat.controller==='player'?{step:s.step}:false;},null,{timeout:60000,polling:50}).then(h=>h.jsonValue());
  if(t.apoio)return;
  assert(!t.done,'o passo do deck abriu antes do fim');
  await page.locator('.sel-pick.is-selectable').first().click();
  await clicar(page,'#sel-confirm');
  await page.waitForFunction(step=>{const s=window.GoghosSelecaoTela?.snapshot();return !!s?.apoio||!s?.turn||s.step>step;},t.step);
 }
}
(async()=>{
 const browser=await chromium.launch({executablePath});
 try{
  {
   const {page,errors}=await open(browser,{pensar:40,apoio:60000});
   await pickUntilDeck(page);
   let s=await snap(page);
   assert.deepEqual(s.apoio.inicial,['bandeide','escudo-volatil','papakill'],'as 3 do deck vêm marcadas');
   assert.deepEqual(s.apoio.picked,s.apoio.inicial);assert.equal(s.apoio.limite,3);
   const painel=page.locator('#sel-apoios');
   await painel.waitFor({state:'visible'});
   const visiveis=await page.locator('.sel-apoio:not([hidden])').evaluateAll(l=>l.map(b=>b.dataset.apoio));
   assert.deepEqual(visiveis.sort(),['bandeide','brisa','escudo-volatil','na-moleira','papakill','recruta','sortudo'],'a coleção inteira');
   assert.deepEqual(await page.locator('.sel-apoio.is-hint').evaluateAll(l=>l.map(b=>b.dataset.apoio)),['bandeide','escudo-volatil','papakill'],'"Do deck"');
   assert.deepEqual(await page.locator('.sel-apoio.is-selected .sel-apoio-ordem').allTextContents(),['1','2','3']);
   assert.equal((await page.locator('#sel-confirm').textContent()).trim(),'Confirmar deck');
   assert.equal(await page.locator('#sel-title').textContent(),'SEU DECK DE APOIO!');
   assert.match(await page.locator('#sel-phase').textContent(),/^CARTAS DE APOIO 3\/3 · clique para tirar ou pôr$/);
   await page.waitForTimeout(900);
   if(shots)await page.screenshot({path:shots+'-deck-1.png'});
   // Com 3 marcadas, outra carta não entra: o Líder avisa.
   await clicar(page,'.sel-apoio[data-apoio="sortudo"]');
   s=await snap(page);assert.deepEqual(s.apoio.picked,['bandeide','escudo-volatil','papakill']);
   assert.match(await page.locator('#sel-say').textContent(),/O deck já tem 3 cartas: clique numa marcada para tirar\./);
   // Tira uma: falta 1 carta e o botão fica desligado.
   await clicar(page,'.sel-apoio[data-apoio="bandeide"]');
   assert.equal((await page.locator('#sel-confirm').textContent()).trim(),'Falta 1 carta');assert(await page.locator('#sel-confirm').isDisabled());
   // Lendária nova com outra Lendária no deck: troca as duas.
   await clicar(page,'.sel-apoio[data-apoio="recruta"]');
   s=await snap(page);assert.deepEqual(s.apoio.picked,['escudo-volatil','recruta']);
   assert.match(await page.locator('#sel-say').textContent(),/Só 1 Lendária no deck: Papakill saiu e Recruta entrou\./i);
   await clicar(page,'.sel-apoio[data-apoio="sortudo"]');
   s=await snap(page);assert.deepEqual(s.apoio.picked,['escudo-volatil','recruta','sortudo']);
   assert.equal((await page.locator('#sel-confirm').textContent()).trim(),'Confirmar deck');
   if(shots)await page.screenshot({path:shots+'-deck-2.png'});
   // Nada sai da tela de 1600 × 900.
   const fora=await page.evaluate(()=>[...document.querySelectorAll('.sel-apoio:not([hidden]),#sel-confirm,#sel-apoios h3')].filter(e=>{const r=e.getBoundingClientRect();return r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight;}).length);
   assert.equal(fora,0,'o passo cabe na tela');
   await clicar(page,'#sel-confirm');
   await page.waitForFunction(()=>!window.GoghosSelecaoTela.snapshot()?.apoio);
   s=await snap(page);
   const assento=Object.keys(s.decks)[0];assert.deepEqual(s.decks[assento],['escudo-volatil','recruta','sortudo'],'deck da partida');
   await page.locator('#sel-apoios').waitFor({state:'hidden',timeout:3000});
   // O deck montado vai para a mão da batalha; a conta continua com o deck dela.
   await concluirSelecao(page,{});
   const b=await page.evaluate(()=>{const s=GoghosBattle.snapshot();return {mao:s.supports.blue.map(x=>x&&x.id),recrutaveis:s.recruitPools};});
   assert.deepEqual(b.mao,['escudo-volatil','recruta','sortudo'],'mão azul = deck montado');
   assert(Array.isArray(b.recrutaveis?.blue)&&b.recrutaveis.blue.length>=3,'o Recruta conhece os personagens liberados da conta');
   const conta=await page.evaluate(()=>GoghosConta.perfil().supportDeck);
   assert.deepEqual(conta,['bandeide','escudo-volatil','papakill'],'o deck da conta não muda');
   assert.deepEqual(errors,[],'sem erros: '+errors.join(' | '));
   await page.close();
  }
  {
   // Tempo esgotado: completa com as cartas do deck da conta.
   const {page,errors}=await open(browser,{pensar:40,apoio:2500});
   await pickUntilDeck(page);
   await clicar(page,'.sel-apoio[data-apoio="papakill"]');await clicar(page,'.sel-apoio[data-apoio="escudo-volatil"]');
   await clicar(page,'.sel-apoio[data-apoio="brisa"]');
   await page.waitForFunction(()=>!window.GoghosSelecaoTela.snapshot()?.apoio,null,{timeout:10000});
   const s=await snap(page);
   assert.deepEqual(Object.values(s.decks)[0],['bandeide','brisa','escudo-volatil'],'tempo esgotado: completa com as do deck');
   assert.match(await page.locator('#sel-say').textContent(),/Tempo esgotado! Seu deck de apoio: Bandeide, Brisa, Escudo Volátil\./);
   assert.deepEqual(errors,[],'sem erros: '+errors.join(' | '));
   await page.close();
  }
  console.log('PASS deck de apoio na seleção (v1.7.0): 3 do deck marcadas, troca de 1 a 3 cartas, 1 Lendária, tempo esgotado, mão da batalha e Recruta com a coleção.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});
