// v0.83.0: efeitos do Chama v3 na arena — Fire Ball (cut-in com o rosto do Chama), revide Esquentadinho, queimadura na carta e pausa.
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
  const f=Efeitos.bolaDeFogo;Efeitos.bolaDeFogo=function(a,b,o){const img=o&&o.imagem;
   window.CHAMADAS.push({tag:o&&o.tipo==='revide'?'revide':'fireball',img:img?{src:img.src,ok:img.complete&&img.naturalWidth>0}:null,o:{queimar:o.queimar,acumular:o.acumular,arteOrigem:!!o.arteOrigem,signal:!!o.signal,pausado:typeof o.pausado}});
   return f.apply(this,arguments);};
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
async function attack(page,id){await page.locator('[data-battle-card="'+id+'"] .card-hit').click({force:true});await page.locator('.tc-atk').click();
 // Mago (Chama): escolhe 1 de mana no diálogo do ataque.
 const mana=page.getByRole('button',{name:/^1 mana$/i});
 if(await mana.waitFor({timeout:1500}).then(()=>true,()=>false))await mana.click();}
// A habilidade abre pelo alvo: toque na carta do alvo → Habilidade → opção (com uma só opção, ela já acontece).
async function ability(page,id,name){await page.locator('[data-battle-card="'+id+'"] .card-hit').click({force:true});await page.locator('.tc-ability').click();
 const option=page.getByRole('button',{name});if(await option.count().catch(()=>0))await option.first().click().catch(()=>{});}
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 const fxCanvas=page=>page.evaluate(()=>[...document.body.children].filter(e=>e.tagName==='CANVAS'&&e.style.zIndex==='99999').length);
 const red4=['Petra','Endrik','DD-X','Eletric'],destroyers="s.cards.forEach(c=>{if(c.team==='red'){c.role='Destroyer';}});";
 try{
  // 1) Fire Ball: cut-in com a arte do Chama já carregada, dano real e queimadura de 6 turnos na carta do alvo.
  {
   const {page,errors}=await open(browser,{blue:['Chama','Elish','Zuri','Mike'],red:red4},destroyers);
   const before=card(await snap(page),'red-0').hp;
   await attack(page,'red-0');
   await page.waitForFunction(()=>window.CHAMADAS.some(c=>c.tag==='fireball'),null,{timeout:10000});
   await page.waitForTimeout(450);
   if(shots)await page.screenshot({path:shots+'/chama-cutin.png'});
   await page.waitForFunction(b=>GoghosBattle.snapshot().cards.find(c=>c.id==='red-0').hp<b,before,{timeout:30000});
   await page.waitForFunction(()=>document.querySelector('[data-battle-card="red-0"] .card-fx-burn canvas'),null,{timeout:30000});
   if(shots){await page.waitForTimeout(1500);await page.screenshot({path:shots+'/chama-queimando.png'});
    const r=await page.locator('[data-battle-card="red-0"]').boundingBox();await page.screenshot({path:shots+'/chama-queimando-zoom.png',clip:{x:r.x-60,y:r.y-90,width:r.width+120,height:r.height+120}});}
   // A camada do fogo cobre exatamente a moldura pintada da carta.
   const caixa=await page.evaluate(()=>{const b=document.querySelector('[data-battle-card="red-0"]'),q=b.querySelector('.card-fx-burn').getBoundingClientRect(),f=GoghosCardShape.bounds(b);return [q.left-f.x,q.top-f.y,q.width-f.w,q.height-f.h].map(v=>Math.abs(v));});
   assert(caixa.every(v=>v<2),'fogo alinhado à moldura: '+caixa);
   const c=(await calls(page)).find(c=>c.tag==='fireball'),dealt=before-card(await snap(page),'red-0').hp;
   assert(c.img&&c.img.ok&&/chama\.webp$/.test(c.img.src),'cut-in com a arte do Chama carregada');
   assert.equal(c.o.queimar,6);assert(c.o.arteOrigem&&c.o.signal&&c.o.pausado==='function','ganchos da arena');
   const burn=card(await snap(page),'red-0').status.find(e=>e.type==='burn');
   assert(burn&&burn.turns>=5,'queimadura no motor');
   await page.waitForFunction(()=>document.querySelector('[data-battle-card="red-0"] .card-fx-burn text')?.textContent>='5',null,{timeout:10000});
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   Fire Ball: cut-in com o rosto do Chama, −'+dealt+' e queimadura de 6 turnos na carta');
  }
  // 2) Revide Esquentadinho: atacar o Chama queima o agressor por 3 turnos.
  {
   const {page,errors}=await open(browser,{blue:['Elish','DD-X','Zuri','Mike'],red:['Chama','Endrik','Petra','Eletric']},destroyers);
   await attack(page,'red-0');
   await page.waitForFunction(()=>window.CHAMADAS.some(c=>c.tag==='revide'),null,{timeout:30000});
   await page.waitForTimeout(500);
   if(shots)await page.screenshot({path:shots+'/chama-revide.png'});
   await page.waitForFunction(()=>document.querySelector('[data-battle-card="blue-0"] .card-fx-burn canvas'),null,{timeout:30000});
   const c=(await calls(page)).find(c=>c.tag==='revide');assert.equal(c.o.queimar,3);
   const burn=card(await snap(page),'blue-0').status.find(e=>e.type==='burn');
   assert(burn&&burn.turns>=2,'agressor queimando');
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   Esquentadinho: jato no agressor e queimadura de 3 turnos');
  }
  // 3) Pausa congela a Fire Ball no meio; ao continuar, ela termina e o dano entra.
  {
   const {page,errors}=await open(browser,{blue:['Chama','Elish','Zuri','Mike'],red:red4},destroyers);
   const before=card(await snap(page),'red-0').hp;
   await attack(page,'red-0');
   await page.waitForFunction(()=>window.CHAMADAS.some(c=>c.tag==='fireball'));
   await page.waitForTimeout(150);
   await page.evaluate(()=>document.getElementById('pause').click());
   await page.waitForTimeout(3500);
   assert.equal(await fxCanvas(page),1,'golpe congelado na pausa');
   assert.equal(card(await snap(page),'red-0').hp,before,'sem dano durante a pausa');
   await page.evaluate(()=>document.getElementById('pause').click());
   await page.evaluate(()=>document.querySelector('dialog[open] button.primary')?.click());
   await page.waitForFunction(b=>GoghosBattle.snapshot().cards.find(c=>c.id==='red-0').hp<b,before,{timeout:30000});
   await page.waitForFunction(()=>![...document.body.children].some(e=>e.tagName==='CANVAS'&&e.style.zIndex==='99999'),null,{timeout:30000});
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   Pausa congela a Fire Ball e ela termina ao continuar');
  }
  console.log('PASS Chama v3 na arena: Fire Ball com cut-in, Esquentadinho, queimadura e pausa.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
