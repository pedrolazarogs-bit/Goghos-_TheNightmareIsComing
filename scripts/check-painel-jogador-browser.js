// v0.94.0: painel do jogador na arena — arte centralizada sobre a aura (recorte ou janela da carta virgem), barra de vida
// com coração, faixa do dano, gema de velocidade, estrela da habilidade na ponta da barra, animações de entrada, golpe e cura,
// e a vida crítica (pisca entre vermelho e verde) abaixo de 30% da vida total.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,lista}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html';
const shots=process.env.SHOT||'';
const POOL=['Elish','Cavaleiro','Zuri','Endrik','Petra','Sam','DD-X','Unicorn','Mike','Striker'];
function patch(who){
 const pool=POOL.filter(n=>n!==who);
 return `
;(()=>{const m=window.GoghosBattleLab,idx=n=>m.roster.indexOf(n);
window.GoghosBattleLab={...m,start(s,now){const r=m.start(s,now,{blue:${JSON.stringify([who,...pool.slice(0,3)])}.map(idx),red:${JSON.stringify(pool.slice(3,7))}.map(idx),player:'blue-0'});
 if(r&&s.phase==='active'){window.__painelTeste=s;s.montePesos={comum:0,raro:0,epico:0,lendario:0,primordial:0};}return r;}};})();`;
}
async function open(browser,who,reduced=false){
 const page=await browser.newPage({viewport:{width:1600,height:900},reducedMotion:reduced?'reduce':'no-preference'});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text());});
 await page.route(/\/js\/penxy\/battle\.js(\?|$)/,async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text())+patch(who)});});
 await page.goto(lista(arena));
 await page.getByRole('button',{name:'Iniciar batalha'}).click();
 await page.waitForFunction(()=>window.GoghosBattle?.snapshot().phase==='active'&&!document.querySelector('#recarga.visivel'));
 await page.waitForFunction(()=>!GoghosBattle.snapshot().busy,null,{timeout:30000});
 await page.waitForTimeout(900);
 return {page,errors};
}
// Muda a vida do personagem do jogador e pede um novo desenho do painel (clicar numa carta do campo atualiza o painel).
async function setHp(page,hp){
 await page.evaluate(hp=>{const me=window.__painelTeste.cards.find(c=>c.id==='blue-0');me.hp=hp;
  document.querySelector('[data-battle-card="blue-1"] .card-hit').dispatchEvent(new MouseEvent('click',{bubbles:true}));},hp);
}
const panel=page=>page.evaluate(()=>{
 const root=document.querySelector('.character-inspector'),life=document.querySelector('#inspector .stat-life'),gem=document.querySelector('#inspector .stat-speed');
 const box=el=>{if(!el)return null;const r=el.getBoundingClientRect();return {l:r.left,r:r.right,t:r.top,b:r.bottom,cx:(r.left+r.right)/2,cy:(r.top+r.bottom)/2,w:r.width,h:r.height};};
 const art=document.querySelector('#portrait .hero-img')||document.querySelector('#portrait .hero-janela');
 return {cls:root.className,team:root.dataset.team,kind:document.querySelector('#portrait').dataset.arte,
  img:document.querySelector('#portrait .hero-img')?.getAttribute('src')||null,loaded:document.querySelector('#portrait .hero-img')?.naturalWidth||0,
  janela:document.querySelector('#portrait .hero-janela-arte')?.style.backgroundImage||null,
  art:box(art),aura:box(document.querySelector('#portrait .hero-aura')),bar:box(life),portrait:box(document.querySelector('#portrait')),
  star:box(document.querySelector('[data-slot=ability]')),gemBox:box(gem),
  life:life.querySelector('strong').textContent,critical:life.classList.contains('life-critical'),
  speed:gem.hidden?null:gem.querySelector('b').textContent,attack:document.querySelector('#inspector .stat-detail b').textContent,
  name:document.querySelector('#inspector h2').textContent,
  anim:{arte:getComputedStyle(document.querySelector('.hero-arte')).animationName,figura:getComputedStyle(art).animationName,
   aura:getComputedStyle(document.querySelector('.hero-aura i')).animationName,barra:getComputedStyle(life).animationName,
   fill:getComputedStyle(life.querySelector('i')).animationName,corpo:getComputedStyle(document.querySelector('.hero-corpo')).animationName,
   alerta:getComputedStyle(document.querySelector('.hero-corpo'),'::before').animationName},
  vw:innerWidth,vh:innerHeight};
});
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  // 1) Sarck (recorte, a arte da referência): centralizado sobre a barra, com a aura atrás; sem velocidade, sem gema.
  {
   const {page,errors}=await open(browser,'Sarck');
   const snap=await page.evaluate(()=>GoghosBattle.snapshot()),me=snap.cards.find(c=>c.id==='blue-0');
   const p=await panel(page);
   assert.equal(p.kind,'recorte');assert.equal(p.img,'assets/menu-v036/character-2.webp');assert(p.loaded>0,'arte carregada');
   assert.equal(p.name,'Sarck');assert.equal(p.life,String(me.hp));assert.equal(p.team,'blue');
   // Centralizada: o centro da arte fica sobre a barra (entre 35% e 80% da largura) e nada passa da borda da tela.
   const k=(p.art.cx-p.bar.l)/p.bar.w;
   assert(k>0.35&&k<0.8,'arte centralizada sobre a barra (k='+k.toFixed(2)+')');
   assert(p.art.r<=p.vw+1,'a arte não passa da borda direita');
   assert(p.art.t>p.vh*0.5,'a arte fica no painel de baixo');
   // A aura fica atrás da arte (contém o centro da cabeça e do tronco).
   assert(p.aura.l<p.art.cx&&p.aura.r>p.art.cx&&p.aura.t<p.bar.t&&p.aura.b>p.bar.t,'aura atrás da arte');
   // A estrela da habilidade fica na ponta esquerda da barra (encosta nela).
   assert(p.star.r>p.bar.l&&p.star.l<p.bar.l&&p.star.cy>p.bar.t&&p.star.cy<p.bar.b+40,'estrela na ponta esquerda da barra');
   assert.equal(p.speed,null,'Sarck não tem velocidade: sem gema');
   assert.equal(p.critical,false);
   assert.match(p.cls,/hero-entra/);assert.equal(p.anim.arte,'hero-surge','entrada');
   assert.equal(p.anim.figura,'hero-flutua','a arte flutua');assert.equal(p.anim.aura,'hero-aura-respira','a aura respira');
   if(shots)await page.screenshot({path:shots+'-sarck.png'});
   assert.deepEqual(errors,[],'sem erros (Sarck)');
   await page.close();
  }
  // 2) Elish (janela da carta virgem): gema de velocidade, faixa do dano, golpe, cura e o limite de 30%.
  {
   const {page,errors}=await open(browser,'Elish');
   const snap=await page.evaluate(()=>GoghosBattle.snapshot()),me=snap.cards.find(c=>c.id==='blue-0');
   let p=await panel(page);
   assert.equal(p.kind,'janela');assert.match(p.janela,/cartas-virgens-v066\/elish\.webp/);
   const k=(p.art.cx-p.bar.l)/p.bar.w;
   assert(k>0.35&&k<0.8,'janela centralizada sobre a barra (k='+k.toFixed(2)+')');
   assert.equal(p.speed,String(me.speed),'gema com a velocidade atual');
   assert(p.gemBox.cy>p.bar.t-40&&p.gemBox.cy<p.bar.t+30,'gema sobre a barra');
   assert.equal(p.attack,'100','faixa do dano com o ataque atual');
   assert.equal(me.maxHp,450);
   // Golpe: tremida e clarão; o número corre até o valor novo.
   await setHp(page,300);
   const mid=await page.evaluate(()=>[document.querySelector('.character-inspector').className,document.querySelector('#inspector .stat-life strong').textContent]);
   assert.match(mid[0],/hero-dano/,'golpe: pulso no painel');
   await page.waitForTimeout(80);
   const during=await page.evaluate(()=>+document.querySelector('#inspector .stat-life strong').textContent);
   assert(during<450&&during>=300,'o número corre (viu '+during+')');
   await page.waitForFunction(()=>document.querySelector('#inspector .stat-life strong').textContent==='300'&&!document.querySelector('.character-inspector').classList.contains('hero-dano'),null,{timeout:3000});
   // Cura: brilho verde.
   await setHp(page,330);
   assert.match(await page.evaluate(()=>document.querySelector('.character-inspector').className),/hero-cura/,'cura: brilho');
   await page.waitForFunction(()=>document.querySelector('#inspector .stat-life strong').textContent==='330',null,{timeout:3000});
   // 30% exatos (135 de 450): ainda sem pisca.
   await setHp(page,135);await page.waitForTimeout(900);
   p=await panel(page);
   assert.equal(p.critical,false,'135/450 (30%): sem pisca');assert.doesNotMatch(p.cls,/is-critical/);
   // Abaixo de 30% (134 de 450): pisca entre vermelho e verde, aura vermelha, coração acelerado.
   await setHp(page,134);await page.waitForTimeout(900);
   p=await panel(page);
   assert.equal(p.critical,true,'134/450 (abaixo de 30%): pisca');assert.match(p.cls,/is-critical/);
   assert.equal(p.anim.fill,'critical-life-pulse');assert.equal(p.anim.barra,'hero-barra-critica');assert.equal(p.anim.alerta,'hero-alerta','brilho vermelho atrás do personagem');
   const colors=await page.evaluate(async()=>{const i=document.querySelector('#inspector .stat-life i'),out=new Set();
    for(let n=0;n<14;n++){out.add(getComputedStyle(i).color);await new Promise(r=>setTimeout(r,70));}return [...out];});
   const rgb=c=>c.match(/\d+(\.\d+)?/g).map(Number);
   assert(colors.some(c=>{const [r,g]=rgb(c);return r>g+60;})&&colors.some(c=>{const [r,g]=rgb(c);return g>r+60;}),'alterna entre vermelho e verde ('+colors.length+' cores)');
   const aura=await page.evaluate(()=>getComputedStyle(document.querySelector('.character-inspector')).getPropertyValue('--aura').trim());
   assert.equal(aura,'#ff2b45','aura vermelha no crítico');
   const beat=await page.evaluate(()=>getComputedStyle(document.querySelector('#inspector .stat-life img')).animationDuration);
   assert.equal(beat,'0.62s','coração acelerado');
   // A carta no campo segue o mesmo limite (a fita de vida da carta também pisca).
   await page.evaluate(()=>{const b=document.getElementById('motion');b.click();b.click();});
   assert.equal(await page.evaluate(()=>document.querySelector('[data-battle-card="blue-0"] .card-health').classList.contains('life-critical')),true,'carta no campo pisca abaixo de 30%');
   await setHp(page,135);await page.evaluate(()=>{const b=document.getElementById('motion');b.click();b.click();});
   assert.equal(await page.evaluate(()=>document.querySelector('[data-battle-card="blue-0"] .card-health').classList.contains('life-critical')),false,'carta no campo com 30%: sem pisca');
   if(shots)await page.screenshot({path:shots+'-elish.png'});
   assert.deepEqual(errors,[],'sem erros (Elish)');
   await page.close();
  }
  // 3) Penxy: recorte novo (a imagem antiga era a carta com os números impressos).
  {
   const {page,errors}=await open(browser,'Penxy');
   const p=await panel(page);
   assert.equal(p.img,'assets/estatisticas-v090/penxy.webp');assert(p.loaded>0);
   assert.equal(p.anim.figura,'hero-flutua-solto','Penxy flutua solto');
   assert.deepEqual(errors,[],'sem erros (Penxy)');
   await page.close();
  }
  // 4) Movimento reduzido: o painel fica parado (o estado crítico continua visível, sem piscar).
  {
   const {page,errors}=await open(browser,'Elish',true);
   await setHp(page,100);await page.waitForTimeout(300);
   const p=await panel(page);
   assert.equal(p.critical,true);assert.equal(p.life,'100','sem animação, o número troca na hora');
   for(const [k,v] of Object.entries(p.anim))assert.equal(v,'none',k+' sem animação');
   assert.doesNotMatch(p.cls,/hero-dano/,'sem pulso de golpe');
   assert.deepEqual(errors,[],'sem erros (movimento reduzido)');
   await page.close();
  }
  console.log('PASS painel do jogador (navegador): arte centralizada com aura (recorte e janela), barra, dano, velocidade, estrela na ponta, entrada, golpe, cura, vida crítica abaixo de 30% e movimento reduzido');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
