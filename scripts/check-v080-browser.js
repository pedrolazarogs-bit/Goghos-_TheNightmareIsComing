// v0.80.0: efeitos novos na arena — Fish e Cardume do DD-X, Lazer Gun e cura da Elish (Def ou Atk?) e o Mike v0.4.0.
// Os efeitos são espionados para conferir que recebem o dano/cura reais e que a partida segue sem erros.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,lista}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html';
const shots=process.env.SHOT||'';
function patch(lineup,setup=''){
 return `
;(()=>{const m=window.GoghosBattleLab,idx=n=>m.roster.indexOf(n);
window.GoghosBattleLab={...m,start(s,now){const r=m.start(s,now,{blue:${JSON.stringify(lineup.blue)}.map(idx),red:${JSON.stringify(lineup.red)}.map(idx),player:'blue-0'});
 if(r&&s.phase==='active'){s.cursor=s.order.indexOf('blue-0');s.blockedTurn='';for(const c of s.cards){c.status=[];}${setup}}return r;}};})();`;
}
async function open(browser,lineup,setup){
 const page=await browser.newPage({viewport:{width:1600,height:900}});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text());});
 await page.route(/\/js\/penxy\/battle\.js(\?|$)/,async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text())+patch(lineup,setup)});});
 // Espiões: registram cada chamada dos efeitos novos com as opções recebidas.
 await page.addInitScript(()=>{window.CHAMADAS=[];addEventListener('DOMContentLoaded',()=>{
  const spy=(obj,key,tag)=>{const f=obj[key];obj[key]=function(a,b,o){window.CHAMADAS.push({tag,o:JSON.parse(JSON.stringify(o||{},(k,v)=>typeof v==='function'?undefined:v))});return f.apply(this,arguments);};};
  if(window.DdxFX){spy(DdxFX,'attack','fish');spy(DdxFX,'cardume','cardume');}
  if(window.Efeitos?.elysh)spy(Efeitos,'elysh','elysh');
 });});
 await page.goto(lista(arena));
 await page.getByRole('button',{name:'Iniciar batalha'}).click();
 await page.waitForFunction(()=>window.GoghosBattle?.snapshot().phase==='active'&&!document.querySelector('#recarga.visivel'));
 await page.waitForFunction(()=>!GoghosBattle.snapshot().busy,null,{timeout:30000});
 await page.waitForTimeout(500);
 return {page,errors};
}
const snap=page=>page.evaluate(()=>GoghosBattle.snapshot());
const card=(s,id)=>s.cards.find(c=>c.id===id);
const calls=page=>page.evaluate(()=>window.CHAMADAS);
// Espera a ação do jogador terminar (o bot seguinte pode começar depois; pausa a partida para conferir com calma).
async function settle(page,tag){
 await page.waitForFunction(t=>window.CHAMADAS.some(c=>c.tag===t),tag,{timeout:15000});
 await page.waitForFunction(()=>!GoghosBattle.snapshot().busy||GoghosBattle.snapshot().cursor!==GoghosBattle.snapshot().order.indexOf('blue-0'),null,{timeout:20000});
}
async function attack(page,id){await page.locator('[data-battle-card="'+id+'"] .card-hit').click({force:true});await page.locator('.tc-atk').click();}
// A habilidade abre pelo alvo: toque na carta do alvo → Habilidade → opção (com uma só opção, ela já acontece).
async function ability(page,id,name){await page.locator('[data-battle-card="'+id+'"] .card-hit').click({force:true});await page.locator('.tc-ability').click();
 const option=page.getByRole('button',{name});if(await option.count().catch(()=>0))await option.first().click().catch(()=>{});}
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  const red=['Petra','Endrik','Chama','Eletric'];
  // 1) DD-X · Fish: duas peixadas com o dano real dividido entre os golpes.
  {
   const {page,errors}=await open(browser,{blue:['DD-X','Elish','Zuri','Mike'],red},"s.cards.forEach(c=>{if(c.team==='red'){c.role='Destroyer';}});");
   const before=card(await snap(page),'red-0').hp;
   await attack(page,'red-0');
   await page.waitForTimeout(700);
   if(shots)await page.screenshot({path:shots+'/ddx-fish.png'});
   await settle(page,'fish');
   const c=(await calls(page)).find(c=>c.tag==='fish'),dealt=before-card(await snap(page),'red-0').hp;
   assert.equal(c.o.hits,2,'Duas peixadas');
   assert.equal(c.o.damages.reduce((a,b)=>a+b,0),dealt,'Os números somam o dano real ('+dealt+')');
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   DD-X · Fish: 2 golpes ('+c.o.damages.join(' + ')+' = '+dealt+')');
  }
  // 2) DD-X · Cardume: quatro peixes e o cardume, com o dano real.
  {
   const {page,errors}=await open(browser,{blue:['DD-X','Elish','Zuri','Mike'],red},"s.cards.forEach(c=>{if(c.team==='red'){c.role='Destroyer';}});const t=s.cards.find(c=>c.id==='red-1');t.maxHp=900;t.hp=900;");   // v1.10.0: alvo com vida para os 4 peixes (o Endrik tem 160 e caía no 3º)
   const before=card(await snap(page),'red-1').hp;
   await ability(page,'red-1',/Cardume em Endrik/);
   await page.waitForTimeout(1500);
   if(shots)await page.screenshot({path:shots+'/ddx-cardume.png'});
   await settle(page,'cardume');
   await page.waitForFunction(b=>GoghosBattle.snapshot().cards.find(c=>c.id==='red-1').hp<b,before,{timeout:15000});
   const c=(await calls(page)).find(c=>c.tag==='cardume'),dealt=before-card(await snap(page),'red-1').hp;
   assert.equal(c.o.hits,4,'Quatro peixes');
   assert.equal(c.o.damages.reduce((a,b)=>a+b,0),dealt,'Os números somam o dano real ('+dealt+')');
   assert((await snap(page)).events.some(e=>/Cardume/.test(e.text)),'Registro do Cardume');
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   DD-X · Cardume: 4 peixes ('+c.o.damages.join(' + ')+' = '+dealt+')');
  }
  // 3) Elish · Lazer Gun (ATK) com o dano real; 4) Def: cura com o valor recuperado.
  {
   const {page,errors}=await open(browser,{blue:['Elish','DD-X','Zuri','Mike'],red},"s.cards.forEach(c=>{if(c.team==='red'){c.role='Destroyer';}});");
   const before=card(await snap(page),'red-0').hp;
   await attack(page,'red-0');
   await page.waitForTimeout(1200);
   if(shots)await page.screenshot({path:shots+'/elysh-atk.png'});
   await settle(page,'elysh');
   await page.waitForFunction(b=>GoghosBattle.snapshot().cards.find(c=>c.id==='red-0').hp<b,before,{timeout:15000});
   const c=(await calls(page)).find(c=>c.tag==='elysh'),dealt=before-card(await snap(page),'red-0').hp;
   assert.equal(c.o.modo,'atk');assert.equal(c.o.valor,dealt,'Lazer Gun mostra o dano real');assert.equal(c.o.valor,100,'Elish tira 100');
   // O painel do jogador mostra o ataque atual: 100 (não o 80 impresso na imagem antiga).
   assert.equal(await page.locator('#inspector .stat-detail b').textContent(),'100','Painel com o ataque atual');
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   Elish · Lazer Gun: -'+dealt);
  }
  {   // v0.91.0+: a Elish cura só aliados; o alvo é o DD-X do próprio time.
   const {page,errors}=await open(browser,{blue:['Elish','DD-X','Zuri','Mike'],red},"const t=s.cards.find(c=>c.id==='blue-1');t.maxHp=Math.max(t.maxHp,300);t.hp=t.maxHp-150;");
   await ability(page,'blue-1',/Curar DD-X/);
   await page.waitForTimeout(1200);
   if(shots)await page.screenshot({path:shots+'/elysh-cura.png'});
   await settle(page,'elysh');
   const low=card(await snap(page),'blue-1').maxHp-150;
   await page.waitForFunction(l=>GoghosBattle.snapshot().cards.find(c=>c.id==='blue-1').hp>l,low,{timeout:15000});
   const c=(await calls(page)).find(c=>c.tag==='elysh'),hp=card(await snap(page),'blue-1').hp;
   assert.equal(c.o.modo,'cura');assert.equal(c.o.valor,hp-low,'A cura mostra o valor recuperado');assert.equal(c.o.valor,100,'Elish cura 100');
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   Elish · Def: +'+c.o.valor);
  }
  // 5) Mike v0.4.0: AK-47 resolve o ataque com o efeito novo, sem erros.
  {
   const {page,errors}=await open(browser,{blue:['Mike','DD-X','Zuri','Elish'],red},"s.cards.forEach(c=>{if(c.team==='red'){c.role='Destroyer';}});");
   const before=card(await snap(page),'red-0').hp;
   await attack(page,'red-0');
   await page.waitForTimeout(900);
   if(shots)await page.screenshot({path:shots+'/mike-ak47.png'});
   await page.waitForFunction(b=>GoghosBattle.snapshot().cards.find(c=>c.id==='red-0').hp<b,before,{timeout:15000});
   assert.equal(await page.evaluate(()=>GoghosFx.forName('Mike').version),'0.4.0');
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   Mike v0.4.0 · AK-47 no alvo');
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
