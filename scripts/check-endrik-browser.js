// v0.99.6: efeitos do Endrik na arena (js/penxy/endrik-efeitos.js): Metal Shark no ataque com o dano real, aura da barbatana
// na carta enquanto ele está vivo, e Devorador ao cair, com o dado do jogo no dado 3D (1 ou 2 devora quem o derrotou).
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,lista}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html';
const shots=process.env.SHOT||'';
// Seleção pela lista, com quem joga em blue-0 e na vez. Cena "ataque": o Endrik é quem joga e morde a Elish. Cena "devorador":
// o Endrik está no time vermelho com 1 PV e quem joga (Mike) o derruba; o dado do tubarão sai de window.__SHARK.
const PATCH=`;(()=>{const m=window.GoghosBattleLab,ix=n=>m.roster.indexOf(n),cena=new URLSearchParams(location.search).get('cena');
 window.GoghosBattleLab={...m,start(s,now,choice){
  if(Number.isInteger(choice)){
   const red=(cena==='ataque'?['Elish','Petra','Unicorn','Fonior']:['Endrik','Petra','Elish','Unicorn']).map(ix);
   choice={player:'blue-0',blue:[choice,...['Jonh','Stally','Rayyb','Linix'].map(ix).filter(i=>i!==choice&&!red.includes(i))].slice(0,4),red};
  }
  const r=m.start(s,now,choice);
  if(r){for(const c of s.cards){c.maxHp=c.hp=c.team==='blue'?3000:2000;if(cena!=='ataque'&&c.name==='Endrik'){c.maxHp=160;c.hp=1;}}
   s.order=[s.playerId,...s.order.filter(id=>id!==s.playerId)];s.cursor=0;}
  return r;}};})();`;
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1600,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text());});
  await page.route(/\/js\/penxy\/battle\.js(\?|$)/,async route=>{const r=await route.fetch();let body=await r.text();
   // v0.99.12: com 1 ou 2 o tubarão tenta devorar (attempt); o Tank resiste e só perde 30% da vida máxima.
   const roll='const face=roll(s,victim,now),attempt=face<=2;';assert(body.includes(roll),'regra do Devorador no motor');
   body=body.replace(roll,'const face=roll(s,victim,now,window.__SHARK||undefined),attempt=face<=2;');
   await route.fulfill({response:r,body:body+PATCH});});
  async function abre(personagem,cena,shark){
   const url=new URL(lista(arena));url.searchParams.set('personagem',personagem);url.searchParams.set('cena',cena);
   await page.goto(url.href);
   await page.evaluate(f=>{window.__SHARK=f;},shark||0);
   await page.getByRole('button',{name:'Iniciar batalha'}).click();
   await page.waitForFunction(()=>window.GoghosBattle?.snapshot().phase==='active'&&!document.querySelector('#recarga.visivel'),null,{timeout:60000});
   assert.equal(await page.evaluate(()=>typeof Efeitos?.endrik?.ataque),'function','efeito do Endrik carregado');
   await page.evaluate(()=>{window.FX_ENDRIK=[];
    for(const k of ['ataque','devorador']){const original=Efeitos.endrik[k];
     Efeitos.endrik[k]=function(end,alvo,op){const reg={k,de:end?.dataset.battleCard,alvo:alvo?.dataset.battleCard||null,dano:op.dano,resultado:op.resultado,restaurar:op.restaurar,
       signal:!!op.signal,pausado:typeof op.pausado==='function',canvas:false,fim:null};FX_ENDRIK.push(reg);
      const olho=setInterval(()=>{if([...document.querySelectorAll('body > canvas')].some(c=>c.style.zIndex==='99999'))reg.canvas=true;},50);
      return original.call(this,end,alvo,op).then(r=>{clearInterval(olho);reg.fim=r||true;return r;});};}});
   await page.waitForFunction(()=>{const s=GoghosBattle.snapshot();return !s.busy&&s.order[s.cursor]===s.playerId;},null,{timeout:30000});
  }
  const ataca=async alvo=>{await page.locator('[data-battle-card="'+alvo+'"] .card-hit').click({force:true});await page.locator('.tc-atk').click();};
  const snap=()=>page.evaluate(()=>GoghosBattle.snapshot());
  const visivel=id=>page.locator('[data-battle-card="'+id+'"]').evaluate(el=>getComputedStyle(el).display!=='none'&&getComputedStyle(el).visibility!=='hidden'&&getComputedStyle(el).opacity!=='0');

  // 1) Metal Shark: quem joga é o Endrik; a barbatana circula na carta; a mordida mostra o dano real e a Elish perde isso.
  await abre('Endrik','ataque');
  await page.waitForFunction(()=>!!document.querySelector('[data-battle-card="blue-0"] .card-fx-host canvas'),null,{timeout:10000});
  assert.equal(await page.locator('[data-battle-card="blue-0"] .card-fx-host > div svg').count(),1,'o selo do Devorador aparece na carta');
  if(shots)await page.screenshot({path:shots+'/endrik-aura.png'});
  let antes=(await snap()).cards.find(c=>c.id==='red-0').hp;
  await ataca('red-0');
  await page.waitForFunction(()=>FX_ENDRIK.length>0,null,{timeout:15000});
  if(shots){await page.waitForTimeout(1050);await page.screenshot({path:shots+'/endrik-metal-shark.png'});}
  await page.waitForFunction(()=>FX_ENDRIK[0].fim,null,{timeout:20000});
  await page.waitForFunction(()=>!GoghosBattle.snapshot().busy,null,{timeout:30000});
  let r=await page.evaluate(()=>FX_ENDRIK[0]),s=await snap();
  // 250 do Metal Shark; com o ataque crítico do Destroyer (1 ou 2 no d6), 265. O número da mordida é sempre o dano real.
  assert.deepEqual([r.k,r.de,r.alvo,r.signal,r.pausado,r.canvas],['ataque','blue-0','red-0',true,true,true],'Metal Shark: '+JSON.stringify(r));
  assert([250,265].includes(r.dano),'dano da mordida: '+r.dano);
  assert.equal(antes-s.cards.find(c=>c.id==='red-0').hp,r.dano,'a Elish perde o número mostrado');
  assert(s.events.some(e=>e.text==='Endrik → Elish · '+r.dano+' PV.'));
  assert(await page.locator('[data-battle-card="blue-0"] .card-fx-host canvas').count(),'a aura continua com o Endrik vivo');
  console.log('ok   Metal Shark: a mordida mostra o dano real ('+r.dano+') e a Elish perde isso; a barbatana e o selo ficam na carta do Endrik vivo');

  // 2) Devorador com 1: o Mike derruba o Endrik (1 PV); o tubarão devora o Mike; as duas cartas somem sem a queda comum.
  await abre('Mike','devorador',1);
  await page.waitForFunction(()=>!!document.querySelector('[data-battle-card="red-0"] .card-fx-host canvas'),null,{timeout:10000});
  await ataca('red-0');
  await page.waitForFunction(()=>FX_ENDRIK.some(x=>x.k==='devorador'),null,{timeout:20000});
  if(shots){await page.waitForTimeout(3300);await page.screenshot({path:shots+'/endrik-devorador.png'});}
  await page.waitForFunction(()=>FX_ENDRIK.find(x=>x.k==='devorador').fim,null,{timeout:25000});
  await page.waitForFunction(()=>!GoghosBattle.snapshot().busy,null,{timeout:30000});
  r=await page.evaluate(()=>FX_ENDRIK.find(x=>x.k==='devorador'));s=await snap();
  assert.deepEqual([r.de,r.alvo,r.resultado,r.restaurar,r.signal,r.pausado,r.canvas],['red-0','blue-0',1,false,true,true,true],'Devorador: '+JSON.stringify(r));
  assert.deepEqual(r.fim,{resultado:1,devorou:true});
  assert.deepEqual([s.cards.find(c=>c.id==='red-0').hp,s.cards.find(c=>c.id==='blue-0').hp],[0,0],'o Endrik cai e o Mike é devorado');
  assert(s.events.some(e=>e.text==='Endrik tirou 1 no d6.')&&s.events.some(e=>e.text==='Mike foi eliminado.'));
  assert.equal(await visivel('red-0'),false);assert.equal(await visivel('blue-0'),false);
  assert.equal(await page.locator('[data-battle-card="red-0"] .card-fx-host canvas').count(),0,'a aura sai quando o Endrik cai');
  console.log('ok   Devorador com 1: o dado 3D mostra 1, o tubarão devora o Mike e as duas cartas somem');

  // 3) Devorador com 4: o Mike escapa e continua em campo; só o Endrik some.
  await abre('Mike','devorador',4);
  await ataca('red-0');
  await page.waitForFunction(()=>FX_ENDRIK.find(x=>x.k==='devorador')?.fim,null,{timeout:30000});
  await page.waitForFunction(()=>!GoghosBattle.snapshot().busy,null,{timeout:30000});
  r=await page.evaluate(()=>FX_ENDRIK.find(x=>x.k==='devorador'));s=await snap();
  assert.deepEqual([r.resultado,r.restaurar],[4,false]);assert.deepEqual(r.fim,{resultado:4,devorou:false});
  assert.equal(s.cards.find(c=>c.id==='red-0').hp,0);assert(s.cards.find(c=>c.id==='blue-0').hp>0,'o Mike escapa');
  assert.equal(await visivel('red-0'),false);assert.equal(await visivel('blue-0'),true,'a carta do Mike continua à vista');
  console.log('ok   Devorador com 4: o Mike escapa e continua em campo; o tubarão vira sucata');

  assert.deepEqual(errors,[]);
  console.log('PASS Endrik: Metal Shark (250), aura da barbatana e Devorador (1 devora, 4 escapa) com os efeitos do autor e sem erros.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
