// Transição entre rodadas (v0.68.0): placar, contagem 3-2-1, "LUTE!" e início automático, com pausa ao abrir uma janela.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,lista}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html';
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1600,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  // Cada rodada termina com um golpe do jogador, mantendo o placar e a passagem normais.
  await page.route(/\/js\/penxy\/battle\.js(\?|$)/,async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text())+`
;(()=>{const m=window.GoghosBattleLab,idx=n=>m.roster.indexOf(n);const one=f=>(s,...a)=>{const ok=f(s,...a);if(ok){s.cards.forEach(c=>{if(c.team==='red')c.hp=c.slot===0?1:0;});s.order=[s.playerId,...s.order.filter(i=>i!==s.playerId)];s.cursor=0;}return ok;};
window.GoghosBattleLab={...m,start:one((s,now)=>m.start(s,now,{blue:['Sam','Z-Zus','Elish','Zuri'].map(idx),red:['Cavaleiro','Endrik','Petra','DD-X'].map(idx),player:'blue-0'})),continueRound:one(m.continueRound)};})();`});});
  await page.goto(lista(arena));
  await page.getByRole('button',{name:'Iniciar batalha'}).click();
  const strike=async()=>{
   await page.waitForFunction(()=>{const s=GoghosBattle.snapshot();return s.phase==='active'&&!s.busy&&s.order[s.cursor]===s.playerId;},null,{timeout:20000});
   await page.locator('[data-battle-card="red-0"]').click();await page.locator('.tc-atk').click();
  };
  await strike();
  const layer=page.locator('#round-transition');
  await layer.waitFor({timeout:20000});
  assert.equal(await page.locator('#battle-dialog[open]').count(),0,'Sem janela pedindo para prosseguir');
  assert.equal(await layer.getAttribute('data-step'),'result');
  assert.equal(await layer.getAttribute('data-team'),'blue');
  assert.equal(await page.locator('.rt-title').textContent(),'Ponto para a equipe Azul');
  assert.equal((await page.locator('.rt-score').textContent()).replace(/\s/g,''),'1×0');
  assert.equal(await page.locator('.rt-next').textContent(),'Rodada 2');
  const seen=[];
  for(const value of ['3','2','1']){
   await page.waitForFunction(v=>document.querySelector('.rt-count')?.textContent===v,value,{timeout:5000});
   seen.push(value);
   assert.equal(await page.evaluate(()=>GoghosBattle.snapshot().phase),'round-end','A rodada só começa no fim da contagem');
  }
  // Abrir o registro pausa a contagem; ao fechar, ela continua de onde parou.
  await page.locator('summary').click();await page.locator('#history').click();
  await page.waitForTimeout(1500);
  assert.equal(await page.locator('.rt-count').textContent(),'1','Contagem parada com a janela aberta');
  assert.equal(await page.evaluate(()=>GoghosBattle.snapshot().phase),'round-end');
  await page.keyboard.press('Escape');
  if(await page.locator('#battle-dialog[open]').count())await page.locator('#dialog-close').click();
  await page.waitForFunction(()=>document.querySelector('.rt-count')?.textContent==='LUTE!',null,{timeout:5000});
  await page.waitForFunction(()=>{const s=GoghosBattle.snapshot();return s.round===2&&s.phase==='active';},null,{timeout:5000});
  await layer.waitFor({state:'detached',timeout:5000});
  assert.deepEqual(seen,['3','2','1']);
  const s=await page.evaluate(()=>GoghosBattle.snapshot());
  assert(s.cards.filter(c=>c.team==='blue').every(c=>c.hp===c.maxHp),'A equipe azul volta com vida cheia (a vermelha é encurtada pelo teste)');
  console.log('PASS rodada 1 → 2: placar, contagem 3-2-1, pausa com janela aberta, LUTE! e início automático.');
  // Reiniciar durante a contagem cancela a transição. v1.1.1: o Casual fecha com 2, então um segundo ponto azul já
  // terminaria a série; a série recomeça e a primeira rodada termina de novo para abrir outra contagem.
  const reiniciar=async()=>{
   await page.locator('summary').click();await page.locator('#restart').click();
   const confirm=page.locator('#dialog-actions').getByRole('button',{name:'Reiniciar',exact:true});
   if(await confirm.count())await confirm.click();
   await page.getByRole('button',{name:'Iniciar batalha'}).waitFor({timeout:15000});
  };
  await reiniciar();
  await page.getByRole('button',{name:'Iniciar batalha'}).click();
  await strike();
  await layer.waitFor({timeout:20000});
  await reiniciar();
  assert.equal(await layer.count(),0);
  await page.waitForTimeout(4500);
  assert.equal(await page.evaluate(()=>GoghosBattle.snapshot().phase),'ready','A contagem cancelada não inicia rodada');
  assert.deepEqual(errors,[]);
  console.log('PASS reiniciar durante a contagem cancela a transição.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
