// Sheriff verde e Dashow Only × WOHS na arena (v0.72.0): I Magnum, Duelista, aura de troca e Heart Attack
// pela interface, com os dados do Sheriff fixados para o resultado ser conferido.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,lista}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html';
const shots=process.env.SHOT||'';
// Monta as equipes, põe o jogador na vez e fixa os dados do I Magnum e do Duelista (window.TESTE_DADOS).
function patch(lineup,{second=false}={}){
 return `
;(()=>{const m=window.GoghosBattleLab,idx=n=>m.roster.indexOf(n),fila=k=>{const q=window.TESTE_DADOS?.[k];return q&&q.length?q.shift():null;};
window.GoghosBattleLab={...m,
 start(s,now){const r=m.start(s,now,{blue:${JSON.stringify(lineup.blue)}.map(idx),red:${JSON.stringify(lineup.red)}.map(idx),player:'blue-0'});
  if(r&&s.phase==='active'){s.cursor=s.order.indexOf('blue-0');${second?"const d=s.cards.find(c=>c.id==='blue-0'),k=['name','role','maxHp','baseAtk','hits','atk','speed'],r=d.reserveForm,l={};k.forEach(x=>{l[x]=d[x];d[x]=r[x];});const hp=d.hp;d.hp=d.reserveHp;d.reserveHp=hp;d.reserveForm=l;d.secondForm=true;":''}}return r;},
 prepareMagnum(a){const r=m.prepareMagnum(a);if(r){const f=fila('magnum');if(f)r.face=f;}return r;},
 prepareDuel(a,t){const r=m.prepareDuel(a,t);if(r){const f=fila('duel');if(f)r.face=f;}return r;}};})();`;
}
async function open(browser,lineup,options){
 const page=await browser.newPage({viewport:{width:1600,height:900}});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text());});
 await page.route(/\/js\/penxy\/battle\.js(\?|$)/,async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text())+patch(lineup,options)});});
 await page.addInitScript(dados=>{window.TESTE_DADOS=dados;},options?.dados||{});
 await page.goto(lista(arena));
 await page.getByRole('button',{name:'Iniciar batalha'}).click();
 await page.waitForFunction(()=>window.GoghosBattle?.snapshot().phase==='active'&&!document.querySelector('#recarga.visivel'));
 await page.waitForTimeout(700);
 return {page,errors};
}
const snap=page=>page.evaluate(()=>GoghosBattle.snapshot());
const card=(s,id)=>s.cards.find(c=>c.id===id);
const idle=page=>page.waitForFunction(()=>!GoghosBattle.snapshot().busy,null,{timeout:30000});
async function attack(page,id){
 await page.locator('[data-battle-card="'+id+'"] .card-hit').click({force:true});
 await page.locator('.tc-atk').click();
}
// Canvases dos efeitos (rodar: z 99999; aura de troca: z 99990).
const layers=page=>page.evaluate(()=>[...document.querySelectorAll('body>canvas')].map(c=>Number(c.style.zIndex)));
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  // 1) I Magnum com 2 elimina Petra; depois um bot ataca o Sheriff e o Duelista com 5 elimina o atacante.
  {
   // Sem Endrik: o tubarão dele pode revidar a eliminação e derrubar o Sheriff, o que deixaria o teste aleatório.
   const {page,errors}=await open(browser,{blue:['Sheriff','Dashow Only','Elish','Zuri'],red:['Petra','Cavaleiro','DD-X','Sam']},{dados:{magnum:[2],duel:[5,5,5,5]}});
   let s=await snap(page);
   assert.equal(s.cards.find(c=>c.id===s.order[s.cursor]).id,'blue-0','Sheriff começa');
   assert.match(await page.locator('#action-hint').textContent(),/I Magnum/);
   await attack(page,'red-0');
   await page.waitForTimeout(1500);
   assert((await layers(page)).includes(99999),'O efeito do I Magnum está em cena');
   if(shots)await page.screenshot({path:shots+'/sheriff-magnum.png'});
   await page.waitForFunction(()=>GoghosBattle.snapshot().cards.find(c=>c.id==='red-0').hp===0,null,{timeout:15000});
   await idle(page);
   s=await snap(page);
   assert.equal(card(s,'red-0').hp,0,'Magnum 2 elimina');
   assert(s.events.some(e=>/Magnum|eliminad/i.test(e.text)),'Registro do Magnum');
   assert.equal(await page.locator('[data-battle-card="red-0"]').evaluate(e=>e.style.visibility==='hidden'||getComputedStyle(e).display==='none'),true,'A carta eliminada sai de cena');
   // Os bots vermelhos atacam o Sheriff (a IA costuma evitar o Duelista, então o teste escolhe o alvo) e caem no Duelista.
   await page.evaluate(()=>{const base=window.GoghosIA;window.GoghosIA={...base,decide:(M,s,o)=>{const a=M.current(s);if(a?.team==='red'&&M.attackTarget(s,a.id,'blue-0','bot'))return {kind:'attack',target:'blue-0',mana:a.mana??0,reason:'ataca Sheriff'};return base.decide(M,s,o);}};});
   const fallen=await page.waitForFunction(()=>{const s=GoghosBattle.snapshot();return s.events.find(e=>/sacou primeiro/.test(e.text))?.text||false;},null,{timeout:40000,polling:100}).then(h=>h.jsonValue());
   assert.match(fallen,/Sheriff sacou primeiro: .+ tirou 5\./);
   await page.waitForTimeout(1200);
   if(shots)await page.screenshot({path:shots+'/sheriff-duelista.png'});
   await idle(page);
   s=await snap(page);
   if(card(s,'blue-0').hp!==190)console.log(s.events.map(e=>e.type+': '+e.text).join('\n'));
   assert.equal(card(s,'blue-0').hp,190,'O ataque contra o Sheriff não aconteceu');
   const victim=s.cards.find(c=>c.team==='red'&&c.hp===0&&c.id!=='red-0');
   assert(victim,'O atacante foi eliminado');
   assert.equal(await page.locator('[data-battle-card="'+victim.id+'"]').evaluate(e=>e.style.visibility==='hidden'||getComputedStyle(e).display==='none'),true);
   assert.deepEqual(errors,[]);
   await page.close();
   console.log('ok   Sheriff · I Magnum (2) elimina e Duelista (5) elimina o atacante pela interface');
  }
  // 2) Aura de troca do Dashow: clicar na carta troca para o WOHS (marca, nome do ataque e efeito).
  {
   const {page,errors}=await open(browser,{blue:['Dashow Only','Sheriff','Elish','Zuri'],red:['Petra','Endrik','Cavaleiro','DD-X']});
   const dashow=page.locator('[data-battle-card="blue-0"]');
   assert.equal(await dashow.getAttribute('data-personagem'),'dashow');
   assert.match(await dashow.locator('.printed-attack-name').textContent(),/Lazer\s*Descharge/);
   await page.waitForTimeout(300);
   assert((await layers(page)).includes(99990),'A aura de troca aparece na vez do Dashow');
   if(shots)await page.screenshot({path:shots+'/dashow-aura.png'});
   await dashow.locator('.card-hit').click({force:true});
   await page.waitForTimeout(900);
   assert(!(await layers(page)).includes(99990),'A aura some ao trocar');
   assert.equal(await page.locator('.tc-actions,.tc-pop').count(),0,'O clique na aura não abre o menu da carta');
   if(shots)await page.screenshot({path:shots+'/dashow-troca.png'});
   await page.waitForFunction(()=>GoghosBattle.snapshot().cards.find(c=>c.id==='blue-0').secondForm===true,null,{timeout:15000});
   await idle(page);
   assert.equal(await dashow.getAttribute('data-personagem'),'wohs');
   // v0.74.0: a carta em campo passa a ser a do WOHS (nome e “I Heart Attack” impressos na arte), com os valores dela.
   assert.match(await dashow.locator('image.card-art').getAttribute('href'),/wohs\.webp$/);
   assert.equal(await dashow.locator('.printed-life').textContent(),'160');
   assert.equal(await dashow.locator('.printed-attack').textContent(),'130');
   assert.equal(await dashow.locator('.printed-speed').textContent(),'7');
   assert.equal(await page.locator('#owned-name').textContent(),'WOHS');
   assert.equal(await page.locator('body>div>.combat-card,body>.combat-card').count(),0,'A cópia da reserva sai de cena');
   assert.deepEqual(errors,[]);
   await page.close();
   console.log('ok   Dashow · aura de troca clicável → WOHS (marca e nome do ataque)');
  }
  // 3) Heart Attack do WOHS: dano real no alvo e monitor fatal quando o golpe elimina.
  {
   const {page,errors}=await open(browser,{blue:['Dashow Only','Sheriff','Elish','Zuri'],red:['Petra','Endrik','Cavaleiro','DD-X']},{second:true});
   assert.equal(await page.locator('[data-battle-card="blue-0"]').getAttribute('data-personagem'),'wohs');
   let s=await snap(page);
   const before=card(s,'red-0').hp,power=card(s,'blue-0').atk;
   await attack(page,'red-0');
   await page.waitForTimeout(1800);
   assert((await layers(page)).includes(99999),'O Heart Attack está em cena');
   assert(!(await layers(page)).includes(99990),'A aura de troca não fica durante o ataque');
   if(shots)await page.screenshot({path:shots+'/wohs-heart-attack.png'});
   await page.waitForFunction(b=>GoghosBattle.snapshot().cards.find(c=>c.id==='red-0').hp<b,before,{timeout:15000});
   await idle(page);
   s=await snap(page);
   assert.equal(card(s,'red-0').hp,Math.max(0,before-power),'Heart Attack tira o ataque do Dashow');
   assert(s.events.some(e=>/WOHS|Dashow/.test(e.text)),'Registro do ataque');
   assert.deepEqual(errors,[]);
   await page.close();
   console.log('ok   WOHS · Heart Attack ('+power+') no alvo, '+before+' → '+Math.max(0,before-power)+' PV');
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
