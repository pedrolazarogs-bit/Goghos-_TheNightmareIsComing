// v0.87.0: Hipnose do Barn na arena — hipnotizar (cut-in e espirais), dano fixo a cada vez do Barn e fim da hipnose.
// v0.99.12: o Barn passou a 240 PV, 160 de ataque e VEL 4; a hipnose causa os 160 do ataque impresso.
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
  const H=Efeitos.hipnose,wrap=(name,f)=>function(a,b,o){if(name==='libertar')o=b;window.CHAMADAS.push({tag:name,o:{dano:o&&o.dano,signal:!!(o&&o.signal),barn:!!(o&&o.barn)},host:!!(a&&H.hostDe&&H.hostDe(a)!==a)});return f.apply(this,arguments);};
  const novo=wrap('hipnose',H);for(const k of Object.keys(H))novo[k]=H[k];novo.dano=wrap('dano',H.dano);novo.libertar=wrap('libertar',H.libertar);Efeitos.hipnose=novo;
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
async function ability(page,id,name){await page.locator('[data-battle-card="'+id+'"] .card-hit').click({force:true});await page.locator('.tc-ability').click();
 const option=page.getByRole('button',{name});if(await option.waitFor({timeout:1500}).then(()=>true,()=>false))await option.first().click();}
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 const barnTurn=page=>page.waitForFunction(()=>{const s=GoghosBattle.snapshot();return s.phase==='active'&&!s.busy&&s.order[s.cursor]==='blue-0'&&!s.busy;},null,{timeout:180000,polling:200});
 try{
  const {page,errors}=await open(browser,{blue:['Barn','Elish','Zuri','Mike'],red:['Endrik','DD-X','Petra','Eletric']},"s.cards.forEach(c=>{if(c.team==='blue'){c.maxHp=c.hp=5000;}else{c.maxHp=c.hp=Math.max(c.hp,600);}});");
  // 1) Hipnotizar: o efeito roda com os ganchos da arena e deixa os estados presos à arte da carta.
  await ability(page,'red-0',/Hipnotizar Endrik/);
  await page.waitForFunction(()=>window.CHAMADAS.some(c=>c.tag==='hipnose'),null,{timeout:10000});
  await page.waitForTimeout(700);
  if(shots)await page.screenshot({path:shots+'/barn-hipnose.png'});
  await page.waitForFunction(()=>GoghosBattle.snapshot().cards.find(c=>c.id==='red-0').status.some(e=>e.type==='hypnosis'),null,{timeout:30000});
  await page.waitForFunction(()=>document.querySelector('[data-battle-card="red-0"] .card-fx-host canvas')&&Efeitos.hipnose.hipnotizado(document.querySelector('[data-battle-card="red-0"]')),null,{timeout:30000});
  const c1=(await calls(page)).find(c=>c.tag==='hipnose');assert(c1.o.signal&&c1.host,'ganchos da arena e camada da arte');
  if(shots){await page.waitForTimeout(800);const r=await page.locator('[data-battle-card="red-0"]').boundingBox();await page.screenshot({path:shots+'/barn-hipnotizado.png',clip:{x:r.x-60,y:r.y-90,width:r.width+120,height:r.height+130}});}
  const hp0=card(await snap(page),'red-0').hp;
  console.log('ok   Hipnose: Endrik hipnotizado com o efeito preso à arte da carta');
  // 2) Na próxima vez do Barn: 160 de dano fixo no hipnotizado, com o efeito de dano.
  await page.waitForFunction(()=>window.CHAMADAS.some(c=>c.tag==='dano'),null,{timeout:180000,polling:200});
  await page.waitForTimeout(500);
  if(shots)await page.screenshot({path:shots+'/barn-dano.png'});
  await barnTurn(page);
  const d=(await calls(page)).find(c=>c.tag==='dano');assert.equal(d.o.dano,160,'o efeito mostra 160');
  assert(card(await snap(page),'red-0').hp<=hp0-160,'a vida cai pelo menos os 160 fixos (aliados também atacam)');
  assert((await snap(page)).events.some(e=>/Barn · Endrik hipnotizado sofre 160 de dano/.test(e.text)));
  console.log('ok   Vez do Barn: −160 no hipnotizado com o efeito de dano');
  // 3) Desfazer: o alvo acorda e os estados somem.
  await ability(page,'blue-0',/Encerrar/);
  await page.waitForFunction(()=>window.CHAMADAS.some(c=>c.tag==='libertar'),null,{timeout:10000});
  await page.waitForFunction(()=>!GoghosBattle.snapshot().cards.find(c=>c.id==='red-0').status.some(e=>e.type==='hypnosis'),null,{timeout:30000});
  await page.waitForFunction(()=>!Efeitos.hipnose.hipnotizado(document.querySelector('[data-battle-card="red-0"]'))&&!Efeitos.hipnose.alvo(document.querySelector('[data-battle-card="blue-0"]')),null,{timeout:30000});
  assert.equal((await calls(page)).find(c=>c.tag==='libertar').o.barn,true);
  assert.deepEqual(errors,[]);await page.close();
  console.log('ok   Fim da hipnose: Endrik acorda e os estados somem');
  console.log('PASS Barn na arena: Hipnose, dano fixo de 160 a cada vez do Barn e fim da hipnose, sem erros.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
