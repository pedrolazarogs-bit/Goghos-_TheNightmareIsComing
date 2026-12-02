// v0.82.0: confere na arena o cenário Caverna do Trono — cena montada, animações rodando, piso de lava e movimento reduzido.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {lista}=require('./lib/selecao');
const base=process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html';
const comMapa=m=>{const u=new URL(base);u.searchParams.set('mapa',m);return u.href;};
const arena=comMapa('caverna');
(async()=>{
 const browser=await chromium.launch();
 try{
  const page=await browser.newPage({viewport:{width:1600,height:900}});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text());});
  await page.goto(lista(arena));
  await page.getByRole('button',{name:'Iniciar batalha'}).click();
  await page.waitForFunction(()=>window.GoghosBattle?.snapshot().phase==='active'&&!document.querySelector('#recarga.visivel'));
  const info=await page.evaluate(()=>{
   const sky=document.querySelector('.sky'),svg=sky.querySelector('svg.cv-scene'),r=svg.getBoundingClientRect(),s=sky.getBoundingClientRect();
   const anims=document.getAnimations().map(a=>a.animationName).filter(Boolean);
   return {classe:document.body.classList.contains('cenario-caverna'),cobre:r.width>=s.width-1&&r.height>=s.height-1,
    anims:[...new Set(anims)],floor:getComputedStyle(document.querySelector('.floor')).backgroundImage,
    floorAnim:getComputedStyle(document.querySelector('.floor')).animationName,
    sparkles:getComputedStyle(document.querySelector('.sparkles')).display,brasas:svg.querySelectorAll('.cv-ember').length};
  });
  assert(info.classe,'body.cenario-caverna');
  assert(info.cobre,'a cena cobre toda a faixa do céu');
  for(const a of ['cv-flow','cv-ember','cv-drip','cv-rim','cv-glow','cv-floor-glow','floor-run'])assert(info.anims.includes(a),'animação '+a);
  assert(info.floor.includes('rgb(255, 106, 42)')&&info.floorAnim==='floor-run','piso de lava correndo');
  assert.equal(info.sparkles,'none');
  assert.equal(info.brasas,46);
  // A cascata realmente se move entre dois instantes.
  const pos=()=>page.evaluate(()=>getComputedStyle(document.querySelector('.cv-flow')).transform);
  const a=await pos();await page.waitForTimeout(300);const b=await pos();
  assert.notEqual(a,b,'cascata em movimento');
  // Movimento reduzido: tudo parado.
  const red=await browser.newPage({viewport:{width:1600,height:900},reducedMotion:'reduce'});
  await red.goto(lista(arena));
  await red.waitForSelector('.sky svg.cv-scene',{state:'attached'});
  const parado=await red.evaluate(()=>['.cv-flow','.cv-ember','.floor'].map(s=>getComputedStyle(document.querySelector(s)).animationName));
  assert.deepEqual(parado,['none','none','none']);
  // Mapa de Cristais: sem a caverna, com o fundo e o piso originais.
  const cr=await browser.newPage({viewport:{width:1600,height:900}});
  cr.on('pageerror',e=>errors.push(String(e)));
  await cr.goto(lista(comMapa('cristais')));
  await cr.getByRole('button',{name:'Iniciar batalha'}).click();
  await cr.waitForFunction(()=>window.GoghosBattle?.snapshot().phase==='active');
  const c=await cr.evaluate(()=>({mapa:document.body.dataset.mapa,classe:document.body.classList.contains('cenario-caverna'),
   sky:getComputedStyle(document.querySelector('.sky')).backgroundImage,cena:document.querySelector('.cv-scene')}));
  assert.equal(c.mapa,'cristais');assert(!c.classe&&c.cena===null&&c.sky.includes('cristais.webp'));
  // Sem "?mapa=", cada série sorteia: com o sorteio forçado, os dois mapas aparecem.
  const so=await browser.newPage({viewport:{width:1600,height:900}});
  so.on('pageerror',e=>errors.push(String(e)));
  await so.goto(lista(base));
  const sorteados=await so.evaluate(()=>[0.1,0.9,0.4,0.6].map(v=>GoghosMapas.sortear(()=>v)));
  assert.deepEqual(sorteados,['cristais','caverna','cristais','caverna']);
  const vistos=new Set(await so.evaluate(()=>Array.from({length:40},()=>GoghosMapas.sortear())));
  assert.equal(vistos.size,2,'sorteio real produz os dois mapas');
  // A série começa sorteando o mapa.
  await so.evaluate(()=>{window.SORTEIOS=0;const f=GoghosMapas.sortear;window.GoghosMapas={...GoghosMapas,sortear(r){SORTEIOS++;return f(r);}};});
  await so.getByRole('button',{name:'Iniciar batalha'}).click();
  await so.waitForFunction(()=>window.GoghosBattle?.snapshot().phase==='active');
  assert.equal(await so.evaluate(()=>SORTEIOS),1,'beginSeries sorteia o mapa');
  assert.deepEqual(errors,[]);
  console.log('PASS cenário: mapa sorteado a cada série (Cristais ou Caverna); Caverna do Trono montada, cascata, brasas, gotas e piso de lava animados; movimento reduzido congela; sem erros.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
