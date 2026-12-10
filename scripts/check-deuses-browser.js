// v0.88.0: deuses primordiais na arena — bandeja dos Fragmentos Primordiais (v0.91.0: linha inferior), 3º fragmento do monte,
// escolha do deus, invocação (5ª carta da fila), Presença do Zeneerian em área e VIVA! da Zédia.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,lista}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html';
const shots=process.env.SHOT||'';
function patch(lineup,setup=''){
 return `
;(()=>{const m=window.GoghosBattleLab,idx=n=>m.roster.indexOf(n);
window.GoghosBattleLab={...m,start(s,now){const r=m.start(s,now,{blue:${JSON.stringify(lineup.blue)}.map(idx),red:${JSON.stringify(lineup.red)}.map(idx),player:'blue-0'});
 if(r&&s.phase==='active'){for(const c of s.cards){c.status=[];}${setup}}return r;}};})();`;
}
async function open(browser,lineup,setup){
 const page=await browser.newPage({viewport:{width:1600,height:900}});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text());});
 await page.route(/\/js\/penxy\/battle\.js(\?|$)/,async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text())+patch(lineup,setup)});});
 // Espiões: registram cada chamada dos efeitos dos deuses (com as opções que a arena passou).
 await page.addInitScript(()=>{window.CHAMADAS=[];addEventListener('DOMContentLoaded',()=>{
  const spy=(key,names)=>{const E=Efeitos[key];for(const name of names){const f=E[name];E[name]=function(a,b,c){
   const o=[a,b,c].find(x=>x&&typeof x==='object'&&!(x instanceof Element)&&!Array.isArray(x))||{};
   window.CHAMADAS.push({tag:key+'.'+name,id:a?.dataset?.battleCard||'',alvos:Array.isArray(b)?b.map(x=>x?.dataset?.battleCard):null,
    n:o.n,signal:!!o.signal,fragmentos:o.fragmentos?.length,aliados:o.aliados?.map(x=>x.dataset.battleCard),liga:b===true,host:!!(E.hostDe&&a instanceof Element&&E.hostDe(a)!==a)});
   return f.apply(this,arguments);};}};
  spy('zeneerian',['fragmento','invocar','presenca','aura']);spy('zedia',['invocar','viva','proteger','aura']);
 });});
 await page.goto(lista(arena));
 await page.getByRole('button',{name:'Iniciar batalha'}).click();
 await page.waitForFunction(()=>window.GoghosBattle?.snapshot().phase==='active'&&!document.querySelector('#recarga.visivel'));
 await page.waitForTimeout(500);
 return {page,errors};
}
const snap=page=>page.evaluate(()=>GoghosBattle.snapshot());
const calls=(page,tag)=>page.evaluate(t=>window.CHAMADAS.filter(c=>c.tag===t),tag);
const dialogKind=page=>page.evaluate(()=>{const d=document.getElementById('battle-dialog');return d.open?d.dataset.kind:'';});
const trayLabel=page=>page.evaluate(()=>document.querySelector('#fragment-tray .fragment-group[data-team="blue"] b')?.textContent);
const slotsOn=page=>page.evaluate(()=>document.querySelectorAll('#fragment-tray .fragment-group[data-team="blue"] .fragment-slot.on').length);
// Passa as vezes do jogador (os bots jogam) até a condição valer.
async function passUntil(page,cond,limit=240000){
 const end=Date.now()+limit;
 while(Date.now()<end){
  if(await page.evaluate(cond))return true;
  const st=await page.evaluate(()=>({s:GoghosBattle.snapshot(),open:document.getElementById('battle-dialog').open}));
  if(st.s.order[st.s.cursor]==='blue-0'&&!st.s.busy&&!st.open)await page.locator('#pass-turn').click({timeout:2000}).catch(()=>{});
  await page.waitForTimeout(300);
 }
 const ok=await page.evaluate(cond);
 if(!ok)console.error('passUntil esgotado:',JSON.stringify(await page.evaluate(()=>{const s=GoghosBattle.snapshot(),d=document.getElementById('battle-dialog');
  return {kind:d.open?d.dataset.kind:'',title:d.open?document.getElementById('dialog-title').textContent:'',cur:s.order[s.cursor],busy:s.busy,phase:s.phase,ev:s.events.slice(0,8).map(e=>e.text)};})));
 return ok;
}
async function summon(page,name){
 await page.waitForFunction(()=>{const d=document.getElementById('battle-dialog');return d.open&&d.dataset.kind==='god';},null,{timeout:20000});
 const options=await page.evaluate(()=>[...document.querySelectorAll('.god-option b')].map(b=>b.textContent));
 assert.deepEqual(options,['Zeneerian','Zédia'],'a escolha mostra os dois deuses');
 assert.equal(await page.evaluate(()=>document.getElementById('dialog-close').hidden),true,'a escolha não pode ser fechada sem invocar');
 await page.keyboard.press('Escape');await page.waitForTimeout(200);
 assert.equal(await dialogKind(page),'god','Esc não descarta a escolha');
 const box=await page.locator('#battle-dialog').boundingBox();
 assert(box.x>300&&box.x+box.width<1300,'escolha centralizada na tela');
 if(shots)await page.screenshot({path:shots+'/deuses-escolha.png'});
 await page.getByRole('button',{name:'Invocar '+name}).click();
 await page.waitForFunction(()=>document.querySelector('[data-battle-card="blue-4"]'),null,{timeout:10000});
}
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  // 1) Zeneerian: o 3º fragmento sai do monte, abre a escolha e o deus entra como 5ª carta da fila.
  {
   const {page,errors}=await open(browser,{blue:['Elish','Zuri','Mike','Unicorn'],red:['Z-Zus','Endrik','Sam','Chama']},
    "s.montePesos={comum:0,raro:0,epico:0,lendario:0,primordial:1};s.fragments={void:1,blue:2,red:0,last:null};for(const c of s.cards){if(c.team==='blue'){c.maxHp=c.hp=5000;}else{c.maxHp=c.hp=Math.max(c.hp,900);}}");
   assert.equal(await trayLabel(page),'Fragmentos 2/3 · 2/5');assert.equal(await slotsOn(page),2,'linha inferior com 2 fragmentos');
   assert.equal(await page.evaluate(()=>document.querySelectorAll('#fragment-tray .fragment-group[data-team="blue"] .fragment-slot').length),5,'linha inferior com 5 espaços');
   const tray=await page.locator('#fragment-tray').boundingBox();
   assert(tray.y>650&&tray.x>450&&tray.x+tray.width<1150,'bandeja no meio, embaixo da tela');
   assert(await passUntil(page,()=>{const d=document.getElementById('battle-dialog');return d.open&&d.dataset.kind==='god';}),'3º fragmento → escolha do deus');
   const fragment=await calls(page,'zeneerian.fragmento');
   assert(fragment.some(c=>c.n===3&&c.signal),'efeito do 3º fragmento na carta da bandeja');
   assert.equal(await slotsOn(page),3);
   const s0=await snap(page);
   assert(s0.events.some(e=>/Fragmento Primordial 3\/3 para a equipe azul: a carta mais rara do monte/.test(e.text)));
   await summon(page,'Zeneerian');
   await page.waitForFunction(()=>window.CHAMADAS.some(c=>c.tag==='zeneerian.invocar'),null,{timeout:10000});
   const inv=(await calls(page,'zeneerian.invocar'))[0];
   assert.equal(inv.id,'blue-4');assert.equal(inv.fragmentos,3,'os 3 fragmentos da bandeja voam para a invocação');assert(inv.signal);
   if(shots){await page.waitForTimeout(2200);await page.screenshot({path:shots+'/deuses-zeneerian-invocacao.png'});}
   await page.waitForFunction(()=>!GoghosBattle.snapshot().busy,null,{timeout:30000});
   assert.equal(await page.locator('[data-battle-card="blue-4"]').getAttribute('data-depth'),'4','5ª posição da fila');
   assert.equal(await trayLabel(page),'Zeneerian em campo · 0/5');
   await page.waitForFunction(()=>window.CHAMADAS.some(c=>c.tag==='zeneerian.aura'&&c.id==='blue-4'),null,{timeout:5000});
   const z=(await snap(page)).cards.find(c=>c.id==='blue-4');
   assert.deepEqual([z.name,z.maxHp,z.atk,z.speed,z.controller],['Zeneerian',999,100,7,'bot'],'números da carta impressa');
   // Presença (v0.99.3): a cada turno corrido, sem esperar a vez dele, o pulso atinge os 4 oponentes de uma vez.
   assert(await passUntil(page,()=>window.CHAMADAS.some(c=>c.tag==='zeneerian.presenca')),'Zeneerian usa a Presença');
   const pres=(await calls(page,'zeneerian.presenca'))[0];
   assert.equal(pres.id,'blue-4');assert.deepEqual([...pres.alvos].sort(),['red-0','red-1','red-2','red-3'],'todos os oponentes vivos');
   await page.waitForFunction(()=>GoghosBattle.snapshot().events.some(e=>/Zeneerian · Presença \(turno corrido(, crítico)?\) →/.test(e.text)),null,{timeout:20000});
   if(shots)await page.screenshot({path:shots+'/deuses-presenca.png'});
   assert.deepEqual(errors,[],'sem erros no console (Zeneerian)');
   await page.close();
  }
  // 2) Zédia: com os 3 fragmentos, a escolha abre já na vez do jogador; aliados (exceto Sarck) ganham a auréola e o VIVA! segura 1 PV.
  {
   const {page,errors}=await open(browser,{blue:['Elish','Zuri','Sarck','Unicorn'],red:['Z-Zus','Endrik','Eletric','Nully']},
    // Aliados com 1 PV: o primeiro golpe dos bots vermelhos já seria fatal (ninguém age antes da escolha do deus).
    // v0.99.13: a IA da v0.99.12 mira primeiro a Zédia (imortal); o Eletric atinge todos e garante o golpe fatal num aliado.
    "s.fragments={void:0,blue:3,red:0,last:null};s.godChoice={team:'blue'};for(const c of s.cards){if(c.team==='red'){c.maxHp=c.hp=Math.max(c.hp,900);}else if(c.skill!=='scare'){c.hp=1;}}");
   assert.equal(await trayLabel(page),'Fragmentos 3/3 · 3/5');
   await summon(page,'Zédia');
   await page.waitForFunction(()=>window.CHAMADAS.some(c=>c.tag==='zedia.invocar'),null,{timeout:10000});
   const inv=(await calls(page,'zedia.invocar'))[0];
   const sarck=(await snap(page)).cards.find(c=>c.name==='Sarck').id;
   assert.equal(inv.id,'blue-4');assert(!inv.aliados.includes(sarck)&&inv.aliados.length===3,'a bênção vai para os aliados, exceto Sarck');
   await page.waitForFunction(()=>!GoghosBattle.snapshot().busy,null,{timeout:30000});
   assert.equal(await page.locator('[data-battle-card="blue-4"]').getAttribute('data-depth'),'4');
   // A invocação já abençoa os aliados por dentro do efeito; a arena mantém a auréola enquanto a Zédia vive.
   const protegidos=()=>[...document.querySelectorAll('[data-battle-card]')].filter(el=>Efeitos.zedia.protegido(el)).map(el=>el.dataset.battleCard);
   await page.waitForFunction(protegidos,null,{timeout:8000,polling:200}).catch(()=>{});
   await page.waitForFunction(f=>new Function('return ('+f+')()')().length===3,protegidos.toString(),{timeout:8000,polling:200});
   const prot=new Set(await page.evaluate(f=>new Function('return ('+f+')()')(),protegidos.toString()));
   assert(!prot.has(sarck)&&!prot.has('blue-4')&&prot.size===3,'auréola nos aliados, exceto Sarck');
   const zd=(await snap(page)).cards.find(c=>c.id==='blue-4');
   assert.deepEqual([zd.name,zd.maxHp,zd.atk,zd.speed],['Zédia',999,null,null],'números da carta impressa');
   assert(!(await snap(page)).order.includes('blue-4'),'sem velocidade, a Zédia não age');
   assert((await snap(page)).events.some(e=>/Zédia foi invocada pela equipe azul/.test(e.text)));
   if(shots)await page.screenshot({path:shots+'/deuses-zedia.png'});
   // VIVA!: aliados com 1 PV não caem enquanto a Zédia vive.
   assert(await passUntil(page,()=>window.CHAMADAS.some(c=>c.tag==='zedia.viva')),'VIVA! quando um aliado levaria dano fatal');
   const viva=(await calls(page,'zedia.viva'))[0];
   assert.equal(viva.id,'blue-4');
   const s=await snap(page);
   assert(s.cards.filter(c=>c.team==='blue'&&!c.god&&c.skill!=='scare').every(c=>c.hp>=1),'nenhum aliado protegido caiu');
   assert(s.events.some(e=>/salvou/.test(e.text)));
   assert.deepEqual(errors,[],'sem erros no console (Zédia)');
   await page.close();
  }
  console.log('PASS check-deuses-browser: linha inferior com os fragmentos, 3º fragmento do monte, escolha centralizada e obrigatória, Zeneerian e Zédia como 5ª carta, Presença nos 4 oponentes, auréola e VIVA! da Zédia.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
