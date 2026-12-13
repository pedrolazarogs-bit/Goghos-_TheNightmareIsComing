// Perspectiva do campo e mão de apoios (v0.70.0).
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,lista}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html';
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1600,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.route(/\/js\/penxy\/battle\.js(\?|$)/,async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text())+`
;(()=>{const m=window.GoghosBattleLab,idx=n=>m.roster.indexOf(n);window.GoghosBattleLab={...m,start(s,now){const ok=m.start(s,now,{blue:['Sam','Chama','Elish','Unicorn'].map(idx),red:['Cavaleiro','Endrik','Petra','DD-X'].map(idx),player:'blue-0'});
s.cards.find(c=>c.id==='red-0').hp=1;s.order=[s.playerId,...s.order.filter(i=>i!==s.playerId)];s.cursor=0;s.supports.blue=[{id:'bandeide',instanceId:'tb',status:'ready',targetId:null,deck:true,charge:3,need:3},{id:'na-moleira',instanceId:'tn',status:'ready',targetId:null,deck:true,charge:0,need:3},null];return ok;}};})();`});});
  await page.goto(lista(arena));
  await page.getByRole('button',{name:'Iniciar batalha'}).click();
  await page.waitForFunction(()=>{const s=GoghosBattle.snapshot();return s.phase==='active'&&!s.busy;},null,{timeout:20000});
  // As cartas entram distribuídas (animação): mede só depois que tudo para.
  await page.waitForFunction(()=>[...document.querySelectorAll('[data-battle-card]')].every(b=>!b.getAnimations({subtree:true}).some(a=>a.playState==='running'&&(/^card-deal/.test(a.animationName)||['left','top','width','height'].includes(a.transitionProperty)||(a.effect?.target===b&&a.effect.getComputedTiming().endTime!==Infinity)))),null,{timeout:10000});
  const boxes=await page.evaluate(()=>Object.fromEntries([...document.querySelectorAll('[data-battle-card]')].map(b=>{const r=b.getBoundingClientRect();return [b.dataset.battleCard,{d:+b.dataset.depth,x:r.x,y:r.y,w:r.width,h:r.height,z:+getComputedStyle(b).zIndex}];})));
  for(const team of ['blue','red']){
   const row=[0,1,2,3].map(i=>boxes[team+'-'+i]);
   assert.deepEqual(row.map(c=>c.d),[0,1,2,3],team+': profundidade segue a ordem das cartas vivas');
   for(let i=1;i<4;i++){
    assert(row[i].w<row[i-1].w,team+': cartas de trás são menores');
    assert(row[i].z<row[i-1].z,team+': cartas de trás ficam atrás');
    assert(row[i].y+row[i].h<=row[i-1].y+row[i-1].h+0.5,team+': cartas de trás sobem rumo ao horizonte');
   }
   const dir=team==='blue'?1:-1;
   for(let i=1;i<4;i++)assert(dir*(row[i].x-row[i-1].x)>0,team+': a fila avança para o centro');
  }
  assert(boxes['red-0'].w<boxes['blue-0'].w,'A equipe vermelha está mais distante');
  // v0.73.0: filas alinhadas. Topo e base das molduras de cada fila caem em retas (mesma inclinação entre vizinhas),
  // as duas filas se espelham e as cartas da frente ficam com o centro na mesma altura; a equipe do jogador subiu.
  // As cartas deslizam e entram em cena (transições e animações finitas): a espera lá em cima garante que tudo parou.
  const frames=await page.evaluate(()=>Object.fromEntries([...document.querySelectorAll('[data-battle-card]')].map(b=>{const f=GoghosCardShape.bounds(b);return [b.dataset.battleCard,{cx:f.x+f.w/2,top:f.y,bot:f.y+f.h,mid:f.y+f.h/2,h:f.h}];})));
  const slopes={};
  for(const team of ['blue','red']){
   const row=[0,1,2,3].map(i=>frames[team+'-'+i]);
   for(const edge of ['top','bot']){
    const k=[1,2,3].map(i=>(row[i][edge]-row[i-1][edge])/(row[i].cx-row[i-1].cx));
    assert(Math.max(...k)-Math.min(...k)<0.01,team+': '+edge+' das molduras em linha reta ('+k.map(v=>v.toFixed(3))+')');
    slopes[team+edge]=k[0];
   }
   const ratio=[1,2,3].map(i=>row[i].h/row[i-1].h);
   for(let i=1;i<3;i++)assert(ratio[i]>ratio[i-1]-0.001,team+': a escala diminui em progressão de perspectiva');
  }
  assert(Math.abs(slopes.bluebot+slopes.redbot)<0.02&&Math.abs(slopes.bluetop+slopes.redtop)<0.02,'As duas filas se espelham');
  assert(Math.abs(frames['blue-0'].mid-frames['red-0'].mid)<8,'Cartas da frente com o centro na mesma altura');
  assert(frames['blue-0'].bot<=665,'A equipe do jogador subiu');
  // O clique no centro de uma carta de trás chega a ela, não à vizinha da frente.
  await page.locator('[data-battle-card="red-2"]').click();
  assert.equal(await page.locator('[data-battle-card="red-2"].tc-sel').count(),1,'Carta de trás selecionável');
  await page.keyboard.press('Escape');
  // Quando a carta da frente cai, as de trás avançam uma profundidade.
  await page.locator('[data-battle-card="red-0"]').click();await page.locator('.tc-atk').click();
  await page.waitForFunction(()=>GoghosBattle.snapshot().cards.find(c=>c.id==='red-0').hp===0&&!GoghosBattle.snapshot().busy,null,{timeout:20000});
  await page.waitForFunction(()=>document.querySelector('[data-battle-card="red-1"]').dataset.depth==='0',null,{timeout:10000});
  assert.deepEqual(await page.evaluate(()=>['red-1','red-2','red-3'].map(id=>document.querySelector('[data-battle-card="'+id+'"]').dataset.depth)),['0','1','2']);
  await page.waitForTimeout(700);
  const moved=await page.locator('[data-battle-card="red-1"]').boundingBox();
  assert(Math.abs(moved.width-boxes['red-0'].w)<2,'A segunda carta assume o tamanho da frente');
  // Mão de apoios em zigue-zague sobre a faixa, com o contador ao lado.
  const slots=await page.locator('#support-hand button').evaluateAll(list=>list.map(b=>{const r=b.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,status:b.dataset.status};}));
  assert.equal(slots.length,3);
  assert(slots[1].y<slots[0].y-30&&slots[1].y<slots[2].y-30,'O apoio do meio fica mais alto');
  assert(slots[0].x<slots[1].x&&slots[1].x<slots[2].x);
  assert.deepEqual(slots.map(s=>s.status),['ready','ready','empty']);
  // v1.5.0: o contador mostra as cartas carregadas; a Na Moleira ainda carrega (selo com os turnos que faltam).
  assert.equal(await page.locator('#support-free').textContent(),'1/3');
  const selos=await page.locator('#support-hand .support-charge').allTextContents();
  assert(selos[0]===''&&/^[1-3]$/.test(selos[1])&&selos[2]==='','selo de carga: '+JSON.stringify(selos));
  assert(await page.locator('.support-count b').evaluate(b=>b.getBoundingClientRect().width<=1),'Título só para leitores de tela');
  const front=await page.locator('[data-battle-card="blue-0"] .printed-life').boundingBox();
  for(const s of slots)assert(!(s.x<front.x+front.width&&s.x+s.w>front.x&&s.y<front.y+front.height),'Os apoios não cobrem a vida da carta da frente');
  await page.locator('#support-hand button').first().hover();
  assert(await page.locator('#support-hand button').first().evaluate(b=>getComputedStyle(b).transform!=='none'));
  console.log('PASS perspectiva: filas em linha reta e espelhadas, quatro profundidades por equipe, vermelha mais distante, clique na carta de trás, avanço quando a da frente cai e apoios em zigue-zague.');
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
