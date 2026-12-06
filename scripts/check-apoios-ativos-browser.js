// v0.92.0/v0.92.1: identificação dos apoios ativos na arena — o ícone 3D da carta armada aparece na lateral visível da carta
// (azul à direita, vermelho espelhado à esquerda), no retrato do jogador, no painel e no leitor de tela, e some quando gasto.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,lista}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html';
const shots=process.env.SHOT||'';
const LINEUP={blue:['Elish','Cavaleiro','Zuri','Endrik'],red:['Petra','Sam','DD-X','Unicorn']};
function patch(setup=''){
 return `
;(()=>{const m=window.GoghosBattleLab,idx=n=>m.roster.indexOf(n);
window.GoghosBattleLab={...m,start(s,now){const r=m.start(s,now,{blue:${JSON.stringify(LINEUP.blue)}.map(idx),red:${JSON.stringify(LINEUP.red)}.map(idx),player:'blue-0'});
 if(r&&s.phase==='active'){for(const c of s.cards){c.status=[];c.maxHp=c.hp=5000;if(c.skill==='protect')c.link=null;}
  s.cursor=s.order.indexOf('blue-0');s.blockedTurn='';s.montePesos={comum:0,raro:0,epico:0,lendario:0,primordial:0};${setup}}return r;}};})();`;
}
async function open(browser,setup,reduced=false){
 const page=await browser.newPage({viewport:{width:1600,height:900},reducedMotion:reduced?'reduce':'no-preference'});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text());});
 await page.route(/\/js\/penxy\/battle\.js(\?|$)/,async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text())+patch(setup)});});
 await page.goto(lista(arena));
 await page.getByRole('button',{name:'Iniciar batalha'}).click();
 await page.waitForFunction(()=>window.GoghosBattle?.snapshot().phase==='active'&&!document.querySelector('#recarga.visivel'));
 await page.waitForFunction(()=>!GoghosBattle.snapshot().busy,null,{timeout:30000});
 await page.waitForTimeout(700);
 return {page,errors};
}
// Ícones visíveis numa carta do campo: posição relativa à carta e a imagem usada.
const badges=(page,id)=>page.evaluate(id=>{
 const card=[...document.querySelectorAll('[data-battle-card="'+id+'"]')].find(el=>el.closest('#battlefield,.battlefield,.team-row,.arena-row,main'))||document.querySelector('[data-battle-card="'+id+'"]');
 const r=card.getBoundingClientRect(),layer=card.querySelector(':scope > .support-badges');
 return {side:layer?.dataset.side||null,aria:card.getAttribute('aria-label')||'',
  list:[...card.querySelectorAll(':scope > .support-badges .support-badge:not(.sai)')].map(b=>{const q=b.getBoundingClientRect(),face=b.querySelector('.sb-face');
   return {id:b.dataset.support,src:face.getAttribute('src'),layers:b.querySelectorAll('.sb-lado').length,x:(q.left+q.width/2-r.left)/r.width,y:(q.top+q.height/2-r.top)/r.height,w:q.width/r.width,visible:getComputedStyle(b).display!=='none'&&q.width>0};})};
},id);
const ARMED="s.supports.blue=[{id:'escudo-volatil',instanceId:'a',status:'armed',targetId:'blue-1'},{id:'na-moleira',instanceId:'b',status:'armed',targetId:'blue-0'},{id:'escudo-volatil',instanceId:'c',status:'ready',targetId:null}];"+
 "s.supportEffects=[{id:'escudo-volatil',instanceId:'d',status:'armed',targetId:'red-1'},{id:'escudo-volatil',instanceId:'e',status:'armed',targetId:'blue-0'}];";
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  // 1) Apoios armados: ícone no personagem certo, no lado visível, com a arte da carta e a espessura 3D.
  {
   const {page,errors}=await open(browser,ARMED);
   await page.waitForFunction(()=>document.querySelectorAll('.support-badge:not(.entra)').length>=4,null,{timeout:5000});
   const elish=await badges(page,'blue-0'),cav=await badges(page,'blue-1'),sam=await badges(page,'red-1'),zuri=await badges(page,'blue-2');
   assert.deepEqual(elish.list.map(b=>b.id).sort(),['escudo-volatil','na-moleira'],'Elish: Na Moleira e Escudo');
   assert.deepEqual(cav.list.map(b=>b.id),['escudo-volatil'],'Cavaleiro: Escudo Volátil');
   assert.deepEqual(sam.list.map(b=>b.id),['escudo-volatil'],'Sam (vermelho): Escudo de um efeito armado');
   assert.deepEqual(zuri.list,[],'sem apoio, sem ícone');
   assert.equal(cav.list[0].src,'assets/supports-v051/escudo-volatil-icon.png','a arte do ícone da carta (o -80 da referência)');
   assert.equal(cav.list[0].layers,6,'espessura 3D (camadas)');
   assert.equal(elish.side,'right');assert.equal(sam.side,'left');
   for(const b of [...elish.list,...cav.list])assert(b.visible&&b.x>0.6,'azul: na lateral direita (x='+b.x.toFixed(2)+')');
   for(const b of sam.list)assert(b.visible&&b.x<0.4,'vermelho: espelhado na lateral esquerda (x='+b.x.toFixed(2)+')');
   for(const b of cav.list)assert(b.w>0.1&&b.w<0.3,'tamanho legível (w='+b.w.toFixed(2)+')');
   // A camada acompanha a moldura da carta mesmo depois de a carta mudar de tamanho (sem medida velha nos vermelhos).
   const align=await page.evaluate(()=>['blue-0','blue-1','red-1'].map(id=>{const card=document.querySelector('[data-battle-card="'+id+'"]'),layer=card.querySelector(':scope > .support-badges'),box=GoghosCardShape.layoutBox(card);
    return [id,Math.abs(parseFloat(layer.style.top)-box.top/card.offsetHeight*100),Math.abs(parseFloat(layer.style.height)-box.height/card.offsetHeight*100)];}));
   for(const [id,dt,dh] of align)assert(dt<0.5&&dh<0.5,id+': camada alinhada à moldura (Δtop '+dt.toFixed(2)+'%, Δaltura '+dh.toFixed(2)+'%)');
   // v0.92.1: menor na arte — 24% da largura da moldura (antes 34%), medido no layout (sem a rotação 3D).
   const frac=await page.evaluate(()=>[...document.querySelectorAll('.support-badges .support-badge')].map(b=>b.offsetWidth/b.parentElement.offsetWidth));
   for(const f of frac)assert(Math.abs(f-0.24)<0.01,'ícone com 24% da moldura (f='+f.toFixed(3)+')');
   const ys=elish.list.map(b=>b.y).sort();assert(ys[1]-ys[0]>0.1,'dois ícones empilhados, sem sobrepor');
   assert.match(cav.aria,/apoio ativo: Escudo Volátil/);
   assert.match(elish.aria,/apoio ativo: Na Moleira e Escudo Volátil|apoio ativo: Escudo Volátil e Na Moleira/);
   // Retrato do jogador: os mesmos ícones.
   const retrato=await page.evaluate(()=>[...document.querySelectorAll('.support-badges .support-badge')].filter(b=>!b.closest('[data-battle-card]')).map(b=>b.dataset.support).sort());
   assert.deepEqual(retrato,['escudo-volatil','na-moleira'],'retrato do jogador');
   // No retrato, as camadas do ícone ficam dentro do ícone (as regras de imagem do retrato não as deslocam) e nada sai cortado.
   const geo=await page.evaluate(()=>{const p=document.getElementById('portrait'),pr=p.getBoundingClientRect();
    return [...p.querySelectorAll('.support-badge')].map(b=>{const r=b.getBoundingClientRect(),imgs=[...b.querySelectorAll('img')];
     return {inside:r.top>=pr.top-1&&r.bottom<=pr.bottom+1&&r.left>=pr.left-1&&r.right<=pr.right+1,
      offset:imgs.every(i=>i.offsetTop===0&&i.offsetLeft===0&&i.offsetWidth===b.offsetWidth&&i.offsetHeight===b.offsetHeight),
      anim:imgs.every(i=>getComputedStyle(i).animationName==='none')};});});
   for(const g of geo){assert(g.inside,'ícone inteiro dentro do retrato');assert(g.offset,'camadas no lugar');assert(g.anim,'sem a animação de entrada do retrato');}
   // Carta pronta na mão não aparece em ninguém.
   assert.equal(await page.evaluate(()=>document.querySelectorAll('[data-battle-card] .support-badge').length),4,'só os 4 apoios armados (a carta pronta não conta)');
   // v0.99.3: clicar na carta não abre mais a caixa de descrição; o apoio ativo continua no ícone da carta.
   await page.locator('[data-battle-card="blue-1"] .card-hit').click({force:true});
   await page.waitForTimeout(300);
   assert.equal(await page.locator('#card-info').count(),0,'sem a caixa de descrição');
   assert(await page.locator('[data-battle-card="blue-1"] .support-badge').count()>0,'o ícone do apoio ativo continua na carta');
   await page.keyboard.press('Escape').catch(()=>{});
   if(shots)await page.screenshot({path:shots+'-ativos.png'});
   // A Elish ataca: a Na Moleira é gasta e o ícone sai (o Escudo dela continua).
   const foe=(await page.evaluate(()=>GoghosBattle.snapshot())).cards.find(c=>c.name==='Unicorn');
   await page.mouse.click(800,150);await page.waitForTimeout(200);
   await page.locator('[data-battle-card="'+foe.id+'"] .card-hit').click({force:true});
   await page.locator('.tc-atk').click();
   await page.waitForFunction(()=>(GoghosBattle.snapshot().stats?.['blue-0']?.attacks||0)>=1,null,{timeout:20000});
   await page.waitForFunction(()=>![...document.querySelectorAll('[data-battle-card="blue-0"] .support-badge')].some(b=>b.dataset.support==='na-moleira'),null,{timeout:5000});
   const depois=await badges(page,'blue-0');
   assert.deepEqual(depois.list.map(b=>b.id),['escudo-volatil'],'Na Moleira gasta no ataque: só o Escudo fica');
   assert.doesNotMatch(depois.aria,/Na Moleira/);
   assert.deepEqual(errors,[],'sem erros (apoios armados)');
   await page.close();
  }
  // 2) Ativar pela mão: o ícone aparece no personagem do jogador logo depois.
  {
   const {page,errors}=await open(browser,"s.supports.blue=[{id:'escudo-volatil',instanceId:'a',status:'ready',targetId:null},null,null];");
   assert.equal(await page.evaluate(()=>document.querySelectorAll('.support-badge').length),0,'nada antes de usar');
   // Escudo Volátil tem um só alvo (o personagem do jogador): tocar na carta da mão já usa.
   await page.locator('#support-hand button').first().click();
   await page.waitForFunction(()=>GoghosBattle.snapshot().supports.blue[0]?.status==='armed',null,{timeout:5000});
   await page.waitForFunction(()=>!!document.querySelector('[data-battle-card="blue-0"] .support-badge[data-support="escudo-volatil"]'),null,{timeout:5000});
   const e=await badges(page,'blue-0');
   assert.deepEqual(e.list.map(b=>b.id),['escudo-volatil'],'Escudo ativado pela mão aparece na Elish');
   assert.deepEqual(errors,[],'sem erros (ativação pela mão)');
   await page.close();
  }
  // 3) Movimento reduzido: os ícones aparecem sem animação.
  {
   const {page,errors}=await open(browser,ARMED,true);
   const anim=await page.evaluate(()=>[...document.querySelectorAll('.support-badge')].map(b=>[getComputedStyle(b).animationName,getComputedStyle(b.querySelector('.sb-gem')).animationName]));
   assert(anim.length>=4);
   for(const [a,g] of anim){assert.equal(a,'none');assert.equal(g,'none');}
   assert.deepEqual(errors,[],'sem erros (movimento reduzido)');
   await page.close();
  }
  console.log('PASS apoios ativos (navegador): ícone 3D da carta armada no personagem (azul à direita, vermelho à esquerda), retrato, painel, leitor de tela, some ao gastar e sem animação com movimento reduzido.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
