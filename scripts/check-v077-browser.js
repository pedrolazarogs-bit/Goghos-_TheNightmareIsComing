// v0.77.0 na arena: rodada nova sem cartas sobrepostas nem pálidas, e escolha de mana do Mago a partir de 1.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,lista}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html';
function patch(lineup,extra=''){return `
;(()=>{const m=window.GoghosBattleLab,idx=n=>m.roster.indexOf(n);window.GoghosBattleLab={...m,start(s,now){const r=m.start(s,now,{blue:${JSON.stringify(lineup.blue)}.map(idx),red:${JSON.stringify(lineup.red)}.map(idx),player:'blue-0'});if(r){for(const c of s.cards)c.status=[];${extra}}return r;}};})();`;}
async function open(browser,lineup,extra){
 const page=await browser.newPage({viewport:{width:1600,height:900}});const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.route(/\/js\/penxy\/battle\.js(\?|$)/,async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text())+patch(lineup,extra)});});
 await page.goto(lista(arena));await page.getByRole('button',{name:'Iniciar batalha'}).click();
 await page.waitForFunction(()=>window.GoghosBattle?.snapshot().phase==='active'&&!document.querySelector('#recarga.visivel'));
 return {page,errors};
}
const layout=page=>page.evaluate(()=>[...document.querySelectorAll('[data-battle-card]')].map(b=>{const cs=getComputedStyle(b);return {id:b.dataset.battleCard,depth:b.dataset.depth??null,dead:b.classList.contains('dead'),visible:cs.display!=='none'&&cs.visibility!=='hidden',filter:b.style.filter,opacity:cs.opacity,held:b.getAnimations({subtree:true}).filter(a=>a.playState==='finished'&&!(a instanceof CSSAnimation)&&!(a instanceof CSSTransition)).length,team:b.closest('.team').classList.contains('red')?'red':'blue'};}));
function noOverlap(cards,label){for(const team of ['blue','red']){const d=cards.filter(c=>c.team===team&&c.visible).map(c=>c.depth);assert(d.every(x=>x!==null),label+': carta visível sem lugar');assert.equal(new Set(d).size,d.length,label+': duas cartas no mesmo lugar ('+team+': '+d.join(',')+')');}}
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  // Rodada 1 rápida (vermelha com 1 PV, todos bots), com a morte clara que segura o último quadro numa carta vermelha.
  const {page,errors}=await open(browser,{blue:['Endrik','Sam','Elish','Zuri'],red:['Petra','Cavaleiro','DD-X','Unicorn']},"for(const c of s.cards)if(c.team==='red')c.hp=1;s.cards.find(c=>c.id==='blue-0').controller='bot';");
  await page.evaluate(()=>{const b=document.querySelector('[data-battle-card="red-3"]');b.animate([{filter:'brightness(1) saturate(1)'},{filter:'brightness(2) saturate(0)'}],{duration:50,fill:'forwards'});b.style.filter='brightness(2) saturate(0)';});
  // Durante a rodada 1, cartas caídas não dividem lugar com as que avançam.
  await page.waitForFunction(()=>GoghosBattle.snapshot().cards.filter(c=>c.team==='red'&&!c.hp).length>=2,null,{timeout:90000,polling:100});
  await page.waitForFunction(()=>!GoghosBattle.snapshot().busy,null,{timeout:30000});
  noOverlap(await layout(page),'Rodada 1');
  const deadDepths=(await layout(page)).filter(c=>c.dead&&c.team==='red').map(c=>c.depth);
  assert(deadDepths.every(d=>d===null),'Carta caída sai da fila: '+deadDepths);
  // Rodada 2: todos de volta, lugares únicos, nenhuma carta clara ou com animação parada.
  await page.waitForFunction(()=>GoghosBattle.snapshot().round===2&&GoghosBattle.snapshot().phase==='active',null,{timeout:120000,polling:100});
  await page.waitForTimeout(150);
  const r2=await layout(page);noOverlap(r2,'Rodada 2');
  for(const c of r2){assert.equal(c.filter,'',c.id+' sem filtro claro');assert.equal(c.held,0,c.id+' sem animação parada');assert(c.visible,c.id+' de volta');}
  assert.deepEqual(r2.filter(c=>c.team==='red').map(c=>c.depth).sort(),['0','1','2','3']);
  assert.deepEqual(errors,[]);await page.close();
  // Mago: 1 de mana ataca direto; com 3, a escolha vai de 1 a 3 (+10% por mana adicional).
  const m=await open(browser,{blue:['Chama','Elish','Zuri','Unicorn'],red:['Petra','Cavaleiro','DD-X','Sam']},"s.cursor=s.order.indexOf('blue-0');");
  await m.page.waitForFunction(()=>!GoghosBattle.snapshot().busy,null,{timeout:20000});
  await m.page.locator('[data-battle-card="red-0"] .card-hit').click({force:true});await m.page.locator('.tc-atk').click();
  await m.page.locator('#battle-dialog[open]').waitFor();
  assert.deepEqual(await m.page.locator('#dialog-actions button').allTextContents(),['1 mana','2 mana · +10%','3 mana · +20%']);
  assert.match(await m.page.locator('#battle-dialog p').first().textContent(),/O ataque gasta 1 de mana; cada mana adicional acrescenta 10%/);
  await m.page.locator('#dialog-actions button').first().click();
  await m.page.waitForFunction(()=>GoghosBattle.snapshot().events.some(e=>/gastou 1 de mana/.test(e.text)),null,{timeout:20000});
  assert.deepEqual(m.errors,[]);await m.page.close();
  console.log('PASS v0.77.0 na arena: cartas caídas fora da fila, rodada nova sem sobreposição nem cartas claras, mana do Mago de 1 a 3.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
