// Rayvilin, a Górgona (v0.73.0): Oxtail e Estátua pela interface, mármore no contorno real da carta,
// libertação, e promessas que terminam mesmo quando a ação é cancelada.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,lista}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html';
const shots=process.env.SHOT||'';
const lineup={blue:['Rayvilin','Sheriff','Elish','Zuri'],red:['Petra','Cavaleiro','DD-X','Sam']};
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1600,height:900}});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text());});
  // Rayvilin começa e nenhuma marca de entrada petrifica alguém antes do teste.
  await page.route(/\/js\/penxy\/battle\.js(\?|$)/,async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text())+`
;(()=>{const m=window.GoghosBattleLab,idx=n=>m.roster.indexOf(n);window.GoghosBattleLab={...m,start(s,now){const r=m.start(s,now,{blue:${JSON.stringify(lineup.blue)}.map(idx),red:${JSON.stringify(lineup.red)}.map(idx),player:'blue-0'});
 if(r&&s.phase==='active'){for(const c of s.cards)c.status=c.status.filter(e=>e.type!=='stone');s.cursor=s.order.indexOf('blue-0');}return r;}};})();`});});
  await page.goto(lista(arena));
  await page.getByRole('button',{name:'Iniciar batalha'}).click();
  await page.waitForFunction(()=>window.GoghosBattle?.snapshot().phase==='active'&&!document.querySelector('#recarga.visivel'));
  await page.waitForFunction(()=>!GoghosBattle.snapshot().busy,null,{timeout:20000});
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(()=>GoghosBattle.snapshot().order[GoghosBattle.snapshot().cursor]),'blue-0','Rayvilin começa');
  // O dado das Moiras sai 2: o alvo vira estátua.
  await page.evaluate(()=>{Efeitos.estatua.rolar=()=>({dado:2,petrificado:true});});
  await page.locator('[data-battle-card="red-0"] .card-hit').click({force:true});
  await page.locator('.tc-atk').click();
  await page.waitForTimeout(700);
  assert(await page.evaluate(()=>[...document.querySelectorAll('body>canvas')].some(c=>c.style.zIndex==='99999')),'Oxtail em cena');
  if(shots)await page.screenshot({path:shots+'/rayvilin-oxtail.png'});
  await page.waitForFunction(()=>Efeitos.estatua.petrificado(document.querySelector('[data-battle-card="red-0"]')),null,{timeout:20000});
  await page.waitForFunction(()=>!GoghosBattle.snapshot().busy,null,{timeout:20000});
  const s=await page.evaluate(()=>GoghosBattle.snapshot());
  assert(s.cards.find(c=>c.id==='red-0').status.some(e=>e.type==='stone'),'Petra petrificada no jogo');
  // O mármore segue a arte: dentro da moldura há pedra; nas margens transparentes do botão, não.
  const marble=await page.evaluate(()=>{
   const card=document.querySelector('[data-battle-card="red-0"]'),cv=[...card.querySelectorAll('canvas')].find(c=>c.style.zIndex==='3');
   if(!cv)return null;
   const r=card.getBoundingClientRect(),q=cv.getBoundingClientRect(),f=GoghosCardShape.bounds(card),g=cv.getContext('2d');
   const at=(x,y)=>g.getImageData(Math.round((x-q.left)*cv.width/q.width),Math.round((y-q.top)*cv.height/q.height),1,1).data[3];
   return {center:at(f.x+f.w/2,f.y+f.h*.45),corner:at(r.left+r.width*.04,r.top+r.height*.05),badge:!!card.querySelector('div svg')};
  });
  assert(marble,'Tela da estátua dentro da carta');
  assert(marble.center>200,'Mármore cobre a carta');
  assert.equal(marble.corner,0,'Fora do contorno da arte não há mármore (não é um retângulo)');
  assert(marble.badge,'Medalhão da Górgona na carta petrificada');
  if(shots)await page.screenshot({path:shots+'/rayvilin-estatua.png'});
  // Execução pelo jogo: os aliados não conseguem quebrar (dado 5) e, na vez da Rayvilin, o açoite despedaça a estátua.
  await page.evaluate(()=>{Efeitos.estatua.rolar=()=>({dado:5,petrificado:false});});
  await page.waitForFunction(()=>GoghosBattle.snapshot().cards.find(c=>c.id==='red-0').hp===0,null,{timeout:120000,polling:200});
  await page.waitForFunction(()=>!GoghosBattle.snapshot().busy,null,{timeout:20000});
  const gone=await page.evaluate(()=>{const card=document.querySelector('[data-battle-card="red-0"]');return {hidden:card.style.visibility==='hidden'||getComputedStyle(card).display==='none',statue:Efeitos.estatua.petrificado(card),events:GoghosBattle.snapshot().events.slice(0,6).map(e=>e.text)};});
  assert(gone.hidden,'A carta executada sai de cena');
  assert.equal(gone.statue,false,'A estátua não fica sobrando');
  // Pausa a partida: daqui em diante só os efeitos rodam, sem ataques dos bots ao mesmo tempo.
  await page.locator('summary').click();await page.locator('#pause').click();
  await page.waitForFunction(()=>GoghosBattle.snapshot().paused&&!GoghosBattle.snapshot().busy,null,{timeout:20000});
  // Libertação (só o efeito): rachaduras douradas, o mármore voa e a carta volta.
  const freed=await page.evaluate(async()=>{
   const card=document.querySelector('[data-battle-card="red-1"]'),ray=document.querySelector('[data-battle-card="blue-0"]');
   await Efeitos.estatua(ray,card,{dado:1,som:false,titulo:false});
   const was=Efeitos.estatua.petrificado(card),ok=await Efeitos.estatua.quebrar(card,{som:false});
   return {was,ok,now:Efeitos.estatua.petrificado(card)};
  });
  assert.deepEqual(freed,{was:true,ok:true,now:false});
  // Execução cancelada antes do golpe: a promessa termina e não prende o turno.
  const ended=await page.evaluate(async()=>{
   const card=document.querySelector('[data-battle-card="red-2"]'),ray=document.querySelector('[data-battle-card="blue-0"]');
   await Efeitos.estatua(ray,card,{dado:1,som:false,titulo:false});
   const ctl=new AbortController();setTimeout(()=>ctl.abort(),250);
   const t0=performance.now();await Efeitos.estatua.executar(ray,card,{signal:ctl.signal,som:false});
   const took=performance.now()-t0,left=[...document.querySelectorAll('body>canvas')].filter(c=>c.style.zIndex==='99999').length;
   Efeitos.estatua.remover(card);
   return {took,left};
  });
  assert(ended.took<2000,'Execução cancelada termina ('+Math.round(ended.took)+' ms)');
  assert.equal(ended.left,0,'Nenhuma camada de efeito sobra');
  assert.deepEqual(errors,[]);
  console.log('PASS Rayvilin: Oxtail e Estátua pela interface, mármore no contorno da arte, execução pelo jogo, libertação e execução cancelada sem travar.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
