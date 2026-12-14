// v1.7.0: Modo ULTRA do Cavaleiro na arena (efeitos do autor em js/penxy/cavaleiro-efeitos.js, em teste). Com 1 Fragmento
// Primordial na equipe, a habilidade do Cavaleiro oferece o Modo ULTRA: o fragmento sai da bandeja e entra na carta, a
// armadura estoura (sem os 70%), a vida sobe 500 e a vez continua com ele; a aura e o selo ULTRA ficam na carta e o ataque
// vira a Scalibur do autor (a espada descendo sobre o alvo) com o dano real.
// Uso: ARENA_URL=http://127.0.0.1:8301/arena-batalha.html node scripts/check-ultra-browser.js
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,lista}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8301/arena-batalha.html';
const shots=process.env.SHOT||'';
const LINEUP={blue:['Cavaleiro','Mike','Elish','Zuri'],red:['Sam','Fonior','Petra','Barn']};
// Escalação fixa, vez do Cavaleiro, 1 fragmento azul e mãos de apoio vazias (nenhum bônus muda os números).
const patch=`
;(()=>{const m=window.GoghosBattleLab,idx=n=>m.roster.indexOf(n);
window.GoghosBattleLab={...m,start(s,now){const r=m.start(s,now,{blue:${JSON.stringify(LINEUP.blue)}.map(idx),red:${JSON.stringify(LINEUP.red)}.map(idx),player:'blue-0'});
 if(r&&s.phase==='active'){s.cursor=s.order.indexOf('blue-0');s.blockedTurn='';s.supports={blue:[null,null,null],red:[null,null,null]};
  for(const c of s.cards){c.status=[];if(c.name==='Cavaleiro'){c.hp=400;}else c.maxHp=c.hp=c.team==='blue'?5000:4000;}
  s.fragments.blue=1;s.fragments.void=2;window.__S=s;}return r;}};})();`;
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1600,height:900}});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text());});
  await page.route(/\/js\/penxy\/battle\.js(\?|$)/,async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text())+patch});});
  await page.addInitScript(()=>{window.FX=[];addEventListener('DOMContentLoaded',()=>{
   for(const k of ['ultra','ataque']){const f=Efeitos.cavaleiro[k];Efeitos.cavaleiro[k]=function(a,b,o){
    const op=b instanceof Element?o||{}:b||{},reg={tag:k,de:a?.dataset?.battleCard||null,alvo:b instanceof Element?b.dataset.battleCard:null,
     op:JSON.parse(JSON.stringify(op,(key,v)=>typeof v==='function'?'fn':key==='signal'?'signal':v instanceof Element?'elemento':v)),fim:null};
    window.FX.push(reg);return Promise.resolve(f.apply(this,arguments)).then(r=>{reg.fim=r??true;return r;});};}
  });});
  await page.goto(lista(arena));
  await page.getByRole('button',{name:'Iniciar batalha'}).click();
  await page.waitForFunction(()=>window.GoghosBattle?.snapshot().phase==='active'&&!document.querySelector('#recarga.visivel'),null,{timeout:60000});
  await page.waitForFunction(()=>!GoghosBattle.snapshot().busy,null,{timeout:30000});
  await page.waitForTimeout(400);
  let s=await page.evaluate(()=>GoghosBattle.snapshot());
  const cav=s.cards.find(c=>c.name==='Cavaleiro');
  assert.equal(s.order[s.cursor],cav.id,'vez do Cavaleiro');assert.equal(s.fragments.blue,1);
  // A habilidade do Cavaleiro abre o Modo ULTRA.
  await page.locator('[data-battle-card="'+cav.id+'"] .card-hit').click({force:true});
  await page.locator('.tc-ability').click();
  const option=page.getByRole('button',{name:'Modo ULTRA · gastar 1 Fragmento Primordial'});
  if(await option.waitFor({timeout:1500}).then(()=>true,()=>false))await option.first().click();
  await page.waitForFunction(()=>window.FX.some(x=>x.tag==='ultra'&&x.fim),null,{timeout:30000});
  await page.waitForFunction(()=>!GoghosBattle.snapshot().busy,null,{timeout:30000});
  const ultra=await page.evaluate(()=>window.FX.find(x=>x.tag==='ultra'));
  assert.equal(ultra.de,cav.id);assert.equal(ultra.op.fragmento,'elemento','o fragmento sai da bandeja');
  assert.deepEqual([ultra.op.vidaAntes,ultra.op.vida,ultra.op.reducao,ultra.op.consumir],[400,900,70,false]);
  s=await page.evaluate(()=>GoghosBattle.snapshot());
  const k=s.cards.find(c=>c.id===cav.id);
  assert.deepEqual([k.ultra,k.hp,k.maxHp,s.fragments.blue],[true,900,1220,0]);
  // v1.7.2: carta ULTRA do autor: 100 de ataque, velocidade 3; com 320 PV perdidos (abaixo dos 1220), +15 (115).
  assert.deepEqual([k.atk,k.speed,k.ultraSteps],[115,3,1]);
  await page.waitForFunction(id=>{const el=document.querySelector('[data-battle-card="'+id+'"]');return el?.dataset.face==='ultra'&&el.querySelector('.card-art')?.getAttribute('href')==='assets/ultra-v172/cavaleiro-ultra.webp';},cav.id,{timeout:10000});
  const impresso=await page.evaluate(id=>{const el=document.querySelector('[data-battle-card="'+id+'"]');const t=q=>el.querySelector(q)?.textContent;return [t('.printed-speed'),t('.printed-attack'),t('.printed-breath'),t('.printed-badge'),t('.printed-life')];},cav.id);
  assert.deepEqual(impresso,['3','115','0','-','900'],'valores escritos na carta ULTRA');
  assert.equal(s.order[s.cursor],cav.id,'a vez continua com o Cavaleiro');
  await page.waitForTimeout(600);
  const carta=await page.evaluate(id=>{const el=document.querySelector('[data-battle-card="'+id+'"]');return {ultra:el.hasAttribute('data-ultra'),aura:Efeitos.cavaleiro.emUltra(el),selo:!!el.querySelector('[aria-label="Modo ULTRA"]'),armadura:el.classList.contains('gfx-has-aura')};},cav.id);
  assert.deepEqual(carta,{ultra:true,aura:true,selo:true,armadura:false},'aura e selo ULTRA, sem a aura da armadura');
  if(shots)await page.screenshot({path:shots+'-ultra.png'});
  // A Scalibur do ULTRA no ataque, com o dano real (Petra não tem esquiva nem Parry: o golpe entra com os 115 de ATK).
  const alvo=s.cards.find(c=>c.team==='red'&&c.hp&&c.name==='Petra').id,antes=s.cards.find(c=>c.id===alvo).hp;
  await page.locator('[data-battle-card="'+alvo+'"] .card-hit').click({force:true});await page.locator('.tc-atk').click();
  await page.waitForFunction(()=>window.FX.some(x=>x.tag==='ataque'&&x.fim),null,{timeout:30000});
  await page.waitForFunction(()=>!GoghosBattle.snapshot().busy,null,{timeout:30000});
  const golpe=await page.evaluate(()=>window.FX.find(x=>x.tag==='ataque'));
  s=await page.evaluate(()=>GoghosBattle.snapshot());
  const log=s.events.slice(-4).map(e=>e.text).join(' | ');
  assert.equal(golpe.de,cav.id);assert.equal(golpe.alvo,alvo);
  // O número do efeito é o dano real do ensaio (Parry, esquiva e escudos incluídos); sem dano, o efeito não mostra número.
  const real=antes-s.cards.find(c=>c.id===alvo).hp;
  assert.equal(real,115,'a Scalibur ULTRA tira o ATK do Cavaleiro (100 + 15): '+log);
  assert.equal(golpe.op.dano,real>0?real:null,'o número é o dano real: '+log);
  // v1.7.2: +15 de ataque a cada 200 PV perdidos, com a animação (espada brilhando, "+15 ATK!" e o número contando).
  await page.waitForFunction(()=>!GoghosBattle.snapshot().busy,null,{timeout:30000});
  await page.evaluate(()=>{window.FORCA=[];const f=Efeitos.cavaleiroForca;Efeitos.cavaleiroForca=function(card,op){const reg={id:card.dataset.battleCard,de:op.de,para:op.para,ganho:op.ganho,fim:null,canvas:false};window.FORCA.push(reg);
   const p=f.apply(this,arguments);setTimeout(()=>{reg.canvas=!!document.querySelector('body > canvas[aria-hidden="true"]');},420);return p.then(r=>{reg.fim=r;return r;});};});
  const petra=s.cards.find(c=>c.name==='Petra'),sam=s.cards.find(c=>c.name==='Sam');
  // Os bots vermelhos atacam o Cavaleiro na vez deles (a IA do teste escolhe esse alvo); antes, ele fica com 830 (390
  // perdidos, a faixa 1 já contada): o primeiro golpe passa de 400 perdidos e ele ganha +15 ou mais.
  await page.evaluate(([cid,pid])=>{
   const S=window.__S,k=S.cards.find(c=>c.id===cid);k.hp=830;
   const ia=window.GoghosIA;window.GoghosIA={...ia,chooseSupport:()=>null,decide:(M,st,o)=>{const a=M.current(st);return a?.team==='red'&&M.attackTarget(st,a.id,cid,'bot')?{kind:'attack',target:cid,mana:0,reason:'teste'}:ia.decide(M,st,o);}};
  },[cav.id,petra.id]);
  const gain=await page.evaluate(()=>new Promise(resolve=>{const t0=Date.now();(function poll(){if(window.FORCA.some(x=>x.fim))resolve(window.FORCA.find(x=>x.fim));else if(Date.now()-t0>90000)resolve(null);else setTimeout(poll,200);})();}));
  assert(gain,'a animação do aumento de ataque rodou');
  assert.equal(gain.id,cav.id);assert.equal(gain.ganho%15,0);assert.equal(gain.para-gain.de,gain.ganho);assert(gain.canvas,'camada da animação');
  s=await page.evaluate(()=>GoghosBattle.snapshot());
  const k2=s.cards.find(c=>c.id===cav.id);
  assert.equal(gain.para,100+15*Math.floor((1220-k2.hp)/200),'ataque novo pela vida perdida: '+k2.hp);assert.equal(k2.atk,gain.para);
  assert.equal(await page.locator('[data-battle-card="'+cav.id+'"] .printed-attack').textContent(),String(k2.atk),'o número impresso acompanha');
  if(shots)await page.screenshot({path:shots+'-ultra-forca.png'});
  assert.deepEqual(errors,[],'sem erros: '+errors.join(' | '));
  console.log('PASS Modo ULTRA do Cavaleiro (v1.7.0–v1.7.2): fragmento da bandeja, armadura quebrada, 400 → 900 de 1220, carta ULTRA (3 de velocidade, 115 de ataque, fôlego 0, escudo "-"), a vez continua, aura e selo ULTRA, Scalibur com o dano real e +'+gain.ganho+' de ataque com a animação ('+gain.de+' → '+gain.para+').');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});
