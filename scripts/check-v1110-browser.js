// v1.11.0 no navegador: Multiplayer local (2 Jogadores Coop e VS) com todos os personagens livres, sempre Casual e amistoso
// (sem troféus, pontos, XP nem missões; os bots não recebem nada nem jogam séries de fundo).
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,lista}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8301/arena-batalha.html';
const shots=process.env.SHOT||'';
// Série curta com duas pessoas (Jogador 2 no vermelho): o vermelho fica só com um card de 1 PV e o Jogador 1 age primeiro.
const encurtar=`
;(()=>{const m=window.GoghosBattleLab,idx=n=>m.roster.indexOf(n);
const one=f=>(s,...a)=>{const ok=f(s,...a);if(ok){s.cards.forEach(c=>{if(c.team==='red')c.hp=c.slot===0?1:0;});s.order=['blue-0',...s.order.filter(i=>i!=='blue-0')];s.cursor=0;}return ok;};
window.GoghosBattleLab={...m,start:one((s,now)=>m.start(s,now,{blue:['Sam','Z-Zus','Elish','Zuri'].map(idx),red:['Mike','Endrik','Petra','DD-X'].map(idx),player:'blue-0',player2:'red-0',fila:'ranked'})),continueRound:one(m.continueRound)};})();`;
const contas=page=>page.evaluate(()=>{const p=JSON.parse(localStorage.getItem('goghos.sanctuary.v1')||'{}'),b=JSON.parse(localStorage.getItem('goghos.bots.v1')||'{}');
 return {trofeus:p.trophies||0,partidas:p.matches||0,xp:p.xp||0,pontos:p.rankedPoints||0,series:(p.series||[]).length,moedas:p.coins||0,
  bots:Object.values(b.bots||{}).map(a=>[a.trophies||0,a.matches||0]),seriesBots:(b.matches||[]).length};});

(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  // 1) Tela de modos e seleção do Coop com uma conta nova (só Mike, Stally e Elish liberados).
  {
   const page=await browser.newPage({viewport:{width:1600,height:900}});
   const errors=[];page.on('pageerror',e=>errors.push(String(e)));
   await page.addInitScript(()=>{window.GOGHOS_MODOS_FIXO=true;});   // painéis parados; sem acelerar (a tela de modos aparece)
   await page.goto(arena);
   await page.waitForFunction(()=>!document.querySelector('#recarga.visivel'),null,{timeout:20000});
   await page.locator('.sel-modo').waitFor();
   for(const modo of ['mesmo','separados']){
    const selo=page.locator('.modo[data-modo="'+modo+'"] .modo-livre');
    assert.equal(await selo.textContent(),'Todos livres · sem pontos',modo);assert(await selo.isVisible(),modo+': selo visível');
   }
   assert.equal(await page.locator('.modo[data-modo="solo"] .modo-livre').count(),0,'1 Jogador sem o selo');
   if(shots){await page.waitForTimeout(2500);await page.screenshot({path:shots+'/modos-local.png'});}
   await page.locator('.sel-modo [data-modo="mesmo"]').click();
   await page.waitForFunction(()=>GoghosSelecaoTela.snapshot()?.mode==='mesmo');
   const s=await page.evaluate(()=>GoghosSelecaoTela.snapshot());
   assert.equal(s.fila,'casual');
   assert.equal(await page.locator('.sel-pick.is-locked').count(),0,'Coop: nenhum personagem com cadeado');
   const sam=page.locator('.sel-pick[aria-label^="Sam"]');assert.equal(await sam.count(),1);
   assert.notEqual(await sam.locator('.sel-stamp').textContent(),'BLOQUEADO');
   if(shots){await page.waitForTimeout(4000);await page.screenshot({path:shots+'/selecao-coop-livre.png'});}
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   modos: selo "Todos livres · sem pontos" no Coop e no VS; Coop com conta nova: Casual e nenhum cadeado');
  }
  // 2) Comparação: no 1 Jogador a conta nova continua com 26 cadeados.
  {
   const page=await browser.newPage({viewport:{width:1600,height:900}});
   await page.addInitScript(()=>{window.GOGHOS_MODOS_FIXO=true;});   // painéis parados; sem acelerar (a tela de modos aparece)
   await page.goto(arena);
   await page.waitForFunction(()=>!document.querySelector('#recarga.visivel'),null,{timeout:20000});
   await page.locator('.sel-modo [data-modo="solo"]').click();
   await page.waitForFunction(()=>GoghosSelecaoTela.snapshot()?.mode==='solo'&&document.querySelectorAll('.sel-pick.is-locked').length>0);
   assert.equal(await page.locator('.sel-pick.is-locked').count(),26);
   await page.close();
   console.log('ok   1 Jogador: os 26 fora da coleção continuam com cadeado');
  }
  // 3) Série local até o fim: tela AMISTOSO; nada muda na conta nem nos bots.
  {
   const page=await browser.newPage({viewport:{width:1600,height:900}});
   const errors=[];page.on('pageerror',e=>errors.push(String(e)));
   await page.route(/\/js\/penxy\/battle\.js(\?|$)/,async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text())+encurtar});});
   await page.goto(lista(arena));
   await page.waitForFunction(()=>!document.querySelector('#recarga.visivel'),null,{timeout:20000});
   const antes=await contas(page);
   await page.getByRole('button',{name:'Iniciar batalha'}).click();
   let s=await page.evaluate(()=>GoghosBattle.snapshot());
   assert.equal(s.local,true);assert.equal(s.fila,'casual','pedindo Ranked, a série local é Casual');assert.equal(s.leaderboardMatch,undefined);
   assert(s.events.some(e=>/^Multiplayer local: todos os personagens liberados/.test(e.text)));
   for(let r=0;r<2;r++){
    await page.waitForFunction(()=>{const s=GoghosBattle.snapshot();return s.phase==='active'&&!s.busy&&s.order[s.cursor]==='blue-0';},null,{timeout:30000});
    await page.locator('[data-battle-card="red-0"]').click();
    try{await page.locator('.tc-atk').click({timeout:8000});}catch(e){const d=await page.evaluate(()=>{const s=GoghosBattle.snapshot();return {r:s.round,phase:s.phase,cursor:s.order[s.cursor],pid:s.playerId,humans:s.humans,red0:s.cards.find(c=>c.id==='red-0'),busy:s.busy};});if(shots)await page.screenshot({path:shots+'/falha.png'});throw new Error('sem ataque na rodada '+(r+1)+': '+JSON.stringify(d).slice(0,600));}
   }
   await page.locator('section.est[role="dialog"]').waitFor({timeout:60000});
   await page.waitForFunction(()=>GoghosEstatisticas.estado().pronto,null,{timeout:10000});
   await page.waitForTimeout(1500);   // tempo para qualquer gravação assíncrona (não deve haver nenhuma)
   const v=await page.evaluate(()=>{const t=document.querySelector('.est');return {local:t.dataset.local,premios:[...t.querySelectorAll('.est-premio')].map(p=>p.dataset.premio),
    texto:t.querySelector('.est-amistoso')?.textContent,estado:GoghosEstatisticas.estado()};});
   assert.equal(v.local,'sim');
   assert.equal(v.premios[0],'amistoso');for(const p of ['moedas','xp','trofeus','rank'])assert(!v.premios.includes(p),'sem '+p);
   assert.equal(v.texto,'AMISTOSOMultiplayer local · sem troféus, pontos, XP nem missões');
   assert.equal(v.estado.jogador.recompensas.amistosa,true);
   s=await page.evaluate(()=>GoghosBattle.snapshot());assert.equal(s.phase,'finished');
   if(shots)await page.screenshot({path:shots+'/estatisticas-amistoso.png'});
   const depois=await contas(page);
   assert.deepEqual(depois,antes,'conta e bots sem mudança: '+JSON.stringify({antes,depois}));
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   série local até o fim: tela AMISTOSO, conta igual ('+antes.trofeus+' troféus, '+antes.partidas+' partidas) e bots sem séries ('+depois.seriesBots+')');
  }
  console.log('PASS v1.11.0 no navegador: Multiplayer local livre, Casual e amistoso; 1 Jogador como antes.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
