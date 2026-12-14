// v1.8.0: o Modo ULTRA do Cavaleiro só aparece com a carta Cavaleiro ULTRA na coleção de quem controla o lugar. Sem a
// carta (lista da seleção sem 'cavaleiro-ultra'), a habilidade não oferece o Modo ULTRA e a arena explica o motivo; com a
// carta, a opção volta. Escalação fixa, vez do Cavaleiro e 1 Fragmento Primordial na equipe.
// Uso: ARENA_URL=http://127.0.0.1:8301/arena-batalha.html node scripts/check-ultra-bloqueio-browser.js
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,lista}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8301/arena-batalha.html';
const shots=process.env.SHOT||'';
const LINEUP={blue:['Cavaleiro','Mike','Elish','Zuri'],red:['Sam','Fonior','Petra','Barn']};
const patch=ultras=>`
;(()=>{const m=window.GoghosBattleLab,idx=n=>m.roster.indexOf(n);
window.GoghosBattleLab={...m,start(s,now){const r=m.start(s,now,{blue:${JSON.stringify(LINEUP.blue)}.map(idx),red:${JSON.stringify(LINEUP.red)}.map(idx),player:'blue-0',ultras:${JSON.stringify(ultras)}});
 if(r&&s.phase==='active'){s.cursor=s.order.indexOf('blue-0');s.blockedTurn='';s.supports={blue:[null,null,null],red:[null,null,null]};
  for(const c of s.cards){c.status=[];if(c.name!=='Cavaleiro')c.maxHp=c.hp=c.team==='blue'?5000:4000;}
  s.fragments.blue=1;s.fragments.void=2;window.__S=s;}return r;}};})();`;
async function rodada(browser,ultras){
 const page=await browser.newPage({viewport:{width:1600,height:900}});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text());});
 await page.route(/\/js\/penxy\/battle\.js(\?|$)/,async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text())+patch(ultras)});});
 await page.goto(lista(arena));
 await page.getByRole('button',{name:'Iniciar batalha'}).click();
 await page.waitForFunction(()=>window.GoghosBattle?.snapshot().phase==='active'&&!document.querySelector('#recarga.visivel'),null,{timeout:60000});
 await page.waitForFunction(()=>!GoghosBattle.snapshot().busy,null,{timeout:30000});
 await page.waitForTimeout(400);
 const s=await page.evaluate(()=>GoghosBattle.snapshot());
 const cav=s.cards.find(c=>c.name==='Cavaleiro');
 assert.equal(s.order[s.cursor],cav.id,'vez do Cavaleiro');assert.equal(s.fragments.blue,1);
 // Toque na carta: o botão Habilidade só aparece quando há uma habilidade para usar (o Modo ULTRA, com a carta).
 await page.locator('[data-battle-card="'+cav.id+'"] .card-hit').click({force:true});
 const botao=await page.locator('.tc-ability').waitFor({timeout:2500}).then(()=>true,()=>false);
 let temOpcao=false,mensagem='';
 const option=page.getByRole('button',{name:'Modo ULTRA · gastar 1 Fragmento Primordial'});
 if(botao){
  // Com uma só escolha (o Modo ULTRA), o botão já aplica a habilidade; com mais de uma, abre o menu.
  await page.locator('.tc-ability').click();temOpcao=await option.waitFor({timeout:2000}).then(()=>true,()=>false);
  if(temOpcao)await option.first().click();
  await page.waitForFunction(()=>GoghosBattle.snapshot().cards.find(c=>c.name==='Cavaleiro').ultra,null,{timeout:30000});
 }
 else{
  // Sem o botão: a habilidade do painel do jogador (Impenetrável) explica por que o Modo ULTRA não aparece.
  await page.keyboard.press('Escape');await page.waitForTimeout(300);
  await page.locator('[data-slot="ability"]').click();await page.waitForTimeout(300);
  temOpcao=await option.count()>0;
  mensagem=(await page.locator('#battle-message').textContent()).trim();
 }
 if(shots)await page.screenshot({path:shots+'-'+(ultras['blue-0'].length?'com':'sem')+'-carta.png'});
 const depois=await page.evaluate(()=>GoghosBattle.snapshot());
 await page.close();
 return {botao,temOpcao,mensagem,fragmentos:depois.fragments.blue,ultra:!!depois.cards.find(c=>c.name==='Cavaleiro').ultra,errors};
}
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  const sem=await rodada(browser,{'blue-0':[],'blue-1':[],'blue-2':[],'blue-3':[],'red-0':[],'red-1':[],'red-2':[],'red-3':[]});
  assert.equal(sem.botao,false,'sem a carta, a carta do Cavaleiro não mostra o botão Habilidade');
  assert.equal(sem.temOpcao,false,'sem a carta, sem a opção ULTRA');
  assert.equal(sem.mensagem,'Modo ULTRA bloqueado: falta a carta Cavaleiro ULTRA (Booster ULTRA na Loja).');
  assert.deepEqual([sem.fragmentos,sem.ultra],[1,false],'nada gasto');
  assert.deepEqual(sem.errors,[]);
  const com=await rodada(browser,{'blue-0':['cavaleiro-ultra']});
  assert.equal(com.botao,true,'com a carta, a habilidade aparece');assert.deepEqual([com.ultra,com.fragmentos],[true,0],'Modo ULTRA usado com o fragmento');
  assert.deepEqual(com.errors,[]);
  console.log('PASS v1.8.0 na arena: sem a carta Cavaleiro ULTRA a habilidade não oferece o Modo ULTRA e explica o motivo (fragmento intacto); com a carta, o Modo ULTRA entra e gasta o fragmento.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
