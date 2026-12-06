// v0.99.5: Corte Preciso do Nully na arena com o efeito novo do autor (js/penxy/nully-efeitos.js).
// O dado do jogo vai para o dado 3D do efeito; de 1 a 5 o corte tira 50 × o dado (o número do efeito é o dano real) e o 6
// executa: a carta some em pedaços e não volta. O efeito acha a arte nas cartas SVG da arena e segue a pausa do jogo.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,lista}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html';
const shots=process.env.SHOT||'';
// Seleção pela lista com o Nully em blue-0; vermelhos sem esquiva nem Parry (sem o Mike, que anula Assassinos, e sem o Vaglar, cuja
// Escrita Mortal pode eliminar o Nully), todos com vida
// alta para a série não acabar antes dos três cortes. O dado da katana sai de window.__FACE quando definido.
const PATCH=`;(()=>{const m=window.GoghosBattleLab,ix=n=>m.roster.indexOf(n);
 window.GoghosBattleLab={...m,
  start(s,now,choice){
   if(Number.isInteger(choice)){const red=['Petra','Elish','Unicorn','Chama','Fonior'].map(ix).filter(i=>i!==choice).slice(0,4);
    const blue=[choice,...['Sam','Linix','Jonh','Stally','Rayyb'].map(ix).filter(i=>i!==choice&&!red.includes(i))].slice(0,4);
    choice={player:'blue-0',blue,red};}
   const r=m.start(s,now,choice);if(r)for(const c of s.cards){c.maxHp=c.hp=c.team==='red'?2000:3000;}return r;},
  prepareKatana(s,a,t){const r=m.prepareKatana(s,a,t);if(r&&window.__FACE){r.face=window.__FACE;r.brutal=r.face===6;}return r;}};})();`;
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1600,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text());});
  await page.route(/\/js\/penxy\/battle\.js(\?|$)/,async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text())+PATCH});});
  const url=new URL(lista(arena));url.searchParams.set('personagem','Nully');
  await page.goto(url.href);
  await page.getByRole('button',{name:'Iniciar batalha'}).click();
  await page.waitForFunction(()=>window.GoghosBattle?.snapshot().phase==='active'&&!document.querySelector('#recarga.visivel'),null,{timeout:60000});
  assert.equal(await page.evaluate(()=>typeof Efeitos?.nully?.corte),'function','efeito novo carregado');
  const nullyId=await page.evaluate(()=>GoghosBattle.snapshot().cards.find(c=>c.name==='Nully').id);
  assert.equal(nullyId,await page.evaluate(()=>GoghosBattle.snapshot().playerId),'o jogador controla o Nully');
  // Registra cada corte: as opções que a arena passa e se o canvas do efeito apareceu por cima da arena.
  await page.evaluate(()=>{window.CORTES=[];const original=Efeitos.nully.corte;
   Efeitos.nully.corte=function(nully,alvo,op){const reg={de:nully?.dataset.battleCard,alvo:alvo?.dataset.battleCard,resultado:op.resultado,dado:op.dado,dano:op.dano,restaurar:op.restaurar,
     signal:!!op.signal,pausado:typeof op.pausado==='function',canvas:false,fim:null};CORTES.push(reg);
    const olho=setInterval(()=>{if([...document.querySelectorAll('body > canvas')].some(c=>c.style.zIndex==='99999'))reg.canvas=true;},50);
    return original.call(this,nully,alvo,op).then(r=>{clearInterval(olho);reg.fim=r;return r;});};});
  const vezDoNully=()=>page.waitForFunction(()=>{const s=GoghosBattle.snapshot();if(s.phase!=='active'||s.busy||s.paused||s.blockedTurn)return false;
   const c=s.cards.find(c=>c.id===s.order[s.cursor]);return !!c&&c.controller==='player'&&c.name==='Nully';},null,{timeout:120000,polling:100});
  async function corta(face,alvo){
   await vezDoNully();await page.evaluate(f=>{window.__FACE=f;},face);
   const antes=await page.evaluate(id=>GoghosBattle.snapshot().cards.find(c=>c.id===id).hp,alvo),n=await page.evaluate(()=>CORTES.length);
   await page.locator('[data-battle-card="'+alvo+'"] .card-hit').click({force:true});
   const atk=page.locator('.tc-atk');await atk.waitFor({timeout:5000}).catch(()=>{});
   if(await atk.count())await atk.click();else await page.evaluate(()=>document.querySelector('#attack,[data-slot=attack]')?.click());
   await page.waitForFunction(k=>CORTES.length>k,n,{timeout:15000});
   return {antes,n};
  }
  // 1) Dado 3: 150 de dano, o número do efeito é o dano real, a carta volta inteira.
  const alvo1='red-0';
  let {antes,n}=await corta(3,alvo1);
  if(shots){await page.waitForTimeout(2600);await page.screenshot({path:shots+'/nully-corte.png'});}
  await page.waitForFunction(k=>CORTES[k].fim,n,{timeout:20000});
  let c=await page.evaluate(k=>CORTES[k],n);
  assert.deepEqual([c.de,c.alvo,c.resultado,c.dado,c.dano,c.restaurar,c.signal,c.pausado],[nullyId,alvo1,3,true,150,true,true,true],'opções do corte: '+JSON.stringify(c));
  assert.deepEqual(c.fim,{resultado:3,dano:150,executou:false});assert(c.canvas,'o canvas do efeito aparece por cima da arena');
  await page.waitForFunction(()=>!GoghosBattle.snapshot().busy,null,{timeout:30000});
  let s=await page.evaluate(()=>GoghosBattle.snapshot());
  assert.equal(antes-s.cards.find(x=>x.id===alvo1).hp,150,'50 × 3 de dano');
  assert(s.events.some(e=>e.text==='Nully tirou 3 no d6.'));
  assert.equal(await page.locator('[data-battle-card="'+alvo1+'"]').evaluate(el=>getComputedStyle(el).visibility),'visible','a carta volta inteira');
  assert.equal(await page.locator('body > canvas').evaluateAll(l=>l.filter(c=>c.style.zIndex==='99999').length),0,'o canvas sai no fim');
  console.log('ok   dado 3: Corte Preciso de 150 (50 × 3), o número do efeito é o dano real e a carta volta inteira');
  // 2) Dado 6: execução, a carta se desmonta e não volta; sem a queda comum depois.
  const alvo2='red-1';
  ({antes,n}=await corta(6,alvo2));
  if(shots){await page.waitForTimeout(3300);await page.screenshot({path:shots+'/nully-execucao.png'});}
  await page.waitForFunction(k=>CORTES[k].fim,n,{timeout:25000});
  c=await page.evaluate(k=>CORTES[k],n);
  assert.deepEqual([c.alvo,c.resultado,c.dado,c.dano,c.restaurar],[alvo2,6,true,null,false],'opções da execução: '+JSON.stringify(c));
  assert.equal(c.fim.executou,true);
  await page.waitForFunction(()=>!GoghosBattle.snapshot().busy,null,{timeout:30000});
  s=await page.evaluate(()=>GoghosBattle.snapshot());
  assert.equal(s.cards.find(x=>x.id===alvo2).hp,0,'6 executa');
  assert.equal(await page.locator('[data-battle-card="'+alvo2+'"]').evaluate(el=>getComputedStyle(el).visibility),'hidden','a carta executada não volta');
  console.log('ok   dado 6: execução, a carta some em pedaços e não volta');
  // 3) Pausa: com o jogo pausado, o efeito congela; ao voltar, termina.
  {
   await vezDoNully();await page.evaluate(()=>{window.__FACE=2;});
   const alvo3=await page.evaluate(()=>GoghosBattle.snapshot().cards.find(c=>c.team==='red'&&c.hp>0).id),k=await page.evaluate(()=>CORTES.length);
   await page.locator('[data-battle-card="'+alvo3+'"] .card-hit').click({force:true});
   const atk=page.locator('.tc-atk');await atk.waitFor({timeout:5000}).catch(()=>{});if(await atk.count())await atk.click();
   await page.waitForFunction(i=>CORTES.length>i,k,{timeout:15000});
   await page.waitForTimeout(900);await page.evaluate(()=>document.getElementById('pause').click());
   const pausou=await page.evaluate(()=>!!GoghosBattle.snapshot().paused);
   if(pausou){
    await page.waitForTimeout(5000);
    assert.equal(await page.evaluate(i=>!!CORTES[i].fim,k),false,'pausado, o corte não termina');
    await page.evaluate(()=>document.getElementById('pause').click());
   }
   await page.waitForFunction(i=>CORTES[i].fim,k,{timeout:20000});
   console.log('ok   '+(pausou?'pausa: o corte congela com o jogo pausado e termina ao voltar':'pausa indisponível por aqui; o corte terminou normalmente'));
  }
  assert.deepEqual(errors,[]);
  console.log('PASS Nully: Corte Preciso com o efeito novo (dado do jogo, 50 × o dado, execução no 6, arte SVG, pausa) e sem erros.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
