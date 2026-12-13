// v0.91.0: monte de cartas na arena — linha inferior com 5 espaços, uma carta por reset da contagem de velocidade,
// mão de apoios cheia sem pergunta de troca, fragmento na linha inferior e a cura da Elish só em aliados.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,lista}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html';
const shots=process.env.SHOT||'';
const LINEUP={blue:['Elish','Sam','Zuri','Endrik'],red:['Petra','Cavaleiro','DD-X','Unicorn']};
function patch(setup=''){
 return `
;(()=>{const m=window.GoghosBattleLab,idx=n=>m.roster.indexOf(n);
window.GoghosBattleLab={...m,start(s,now){const r=m.start(s,now,{blue:${JSON.stringify(LINEUP.blue)}.map(idx),red:${JSON.stringify(LINEUP.red)}.map(idx),player:'blue-0'});
 if(r&&s.phase==='active'){for(const c of s.cards){c.status=[];if(c.team==='blue')c.maxHp=c.hp=5000;else c.maxHp=c.hp=Math.max(c.hp,3000);}
  s.cursor=s.order.indexOf('blue-0');s.blockedTurn='';${setup}}return r;}};})();`;
}
async function open(browser,setup){
 const page=await browser.newPage({viewport:{width:1600,height:900}});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text());});
 await page.route(/\/js\/penxy\/battle\.js(\?|$)/,async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text())+patch(setup)});});
 await page.goto(lista(arena));
 await page.getByRole('button',{name:'Iniciar batalha'}).click();
 await page.waitForFunction(()=>window.GoghosBattle?.snapshot().phase==='active'&&!document.querySelector('#recarga.visivel'));
 await page.waitForFunction(()=>!GoghosBattle.snapshot().busy,null,{timeout:30000});
 await page.waitForTimeout(400);
 return {page,errors};
}
const snap=page=>page.evaluate(()=>GoghosBattle.snapshot());
const row=page=>page.evaluate(()=>{const g=document.querySelector('#fragment-tray .fragment-group[data-team="blue"]');
 return {label:g?.querySelector('b').textContent,slots:g?.querySelectorAll('.fragment-slot').length,on:[...(g?.querySelectorAll('.fragment-slot.on')||[])].map(x=>x.dataset.type),aria:g?.getAttribute('aria-label')};});
// Passa as vezes do jogador (os bots jogam) até a condição valer; nunca abre diálogo de troca.
async function passUntil(page,cond,limit=180000){
 const end=Date.now()+limit;
 while(Date.now()<end){
  if(await page.evaluate(cond))return true;
  const st=await page.evaluate(()=>({s:GoghosBattle.snapshot(),open:document.getElementById('battle-dialog').open,kind:document.getElementById('battle-dialog').dataset.kind}));
  assert.notEqual(st.open&&st.kind,'reward','nenhuma pergunta de troca de carta');
  if(st.s.order[st.s.cursor]==='blue-0'&&!st.s.busy&&!st.open)await page.locator('#pass-turn').click({timeout:2000}).catch(()=>{});
  await page.waitForTimeout(250);
 }
 return page.evaluate(cond);
}
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  // 1) Linha inferior vazia com 5 espaços. v1.5.0: as 3 cartas do deck já estão na mão e carregam com os turnos
  // corridos; a carta de apoio sorteada no reset não entra (nenhuma carta nova) e a mão segue igual.
  {
   const {page,errors}=await open(browser,'s.montePesos={primordial:0};');
   const r0=await row(page);
   assert.deepEqual([r0.label,r0.slots,r0.on.length],['Fragmentos 0/3 · 0/5',5,0],'linha inferior com 5 espaços');
   assert.match(r0.aria,/Linha inferior: 0 de 5 cartas/);
   const tray=await page.locator('#fragment-tray').boundingBox();
   assert(tray.y>650&&tray.x>400&&tray.x+tray.width<1200,'linha inferior no meio, embaixo da tela');
   const mao=(await snap(page)).supports.blue.map(x=>x&&x.id);
   assert.equal(mao.filter(Boolean).length,3,'deck de 3 apoios na mão desde o início');
   assert(await passUntil(page,()=>GoghosBattle.snapshot().draws.length>=1),'carta do 1º reset');
   const s1=await snap(page),d=s1.draws[0];
   assert.equal(s1.completedCycles,1);assert.equal(d.type,'apoio');assert.equal(d.placed,false);assert.equal(d.team,'blue');
   assert.deepEqual(s1.supports.blue.map(x=>x&&x.id),mao,'a mão do deck continua igual');
   assert(s1.supports.blue.every(x=>x.deck&&x.charge>0),'as cartas do deck carregaram com os turnos corridos');
   const nome=s1.events.find(e=>/já estão na mão e carregam com o tempo/.test(e.text)).text;
   assert.equal(await page.evaluate(()=>document.getElementById('support-offer').hidden),true,'sem aviso de carta recebida');
   if(shots)await page.screenshot({path:shots+'-apoio.png'});
   assert.deepEqual(errors,[],'sem erros (apoio): '+nome);
   await page.close();
  }
  // 2) Mão de apoios cheia (regra anterior à v1.5.0, sem deck na mão): a carta sorteada não entra e não há troca.
  {
   const {page,errors}=await open(browser,"s.montePesos={primordial:0};s.deckHands=[];s.supports.blue=['bandeide','na-moleira','escudo-volatil'].map((id,i)=>({id,instanceId:'teste-'+i,status:'ready',targetId:null}));");
   const before=(await snap(page)).supports.blue.map(x=>x.id);
   assert(await passUntil(page,()=>GoghosBattle.snapshot().draws.length>=1),'reset com a mão cheia');
   const s=await snap(page);
   // v0.99.12: cada equipe compra no reset; aqui vale a compra da equipe azul (a de quem joga).
   const azul=s.draws.find(d=>d.team==='blue');
   assert.equal(azul.placed,false,'a carta não entrou');
   assert.deepEqual(s.supports.blue.map(x=>x.id),before,'mão igual');
   assert.equal(s.supportRewards.filter(r=>r.team==='blue').length,0);
   assert(s.events.some(e=>/mão de apoios cheia \(3\/3\); a carta não entra e continua no monte/.test(e.text)));
   assert.equal(await page.evaluate(()=>document.getElementById('discard-support').hidden),true,'sem botão de descartar');
   assert.deepEqual(await page.evaluate(()=>[document.getElementById('support-offer').hidden,[...document.querySelectorAll('#support-hand button')].some(b=>/^Trocar/.test(b.getAttribute('aria-label')))]),[true,false],'sem aviso nem troca');
   assert.deepEqual(errors,[],'sem erros (mão cheia)');
   await page.close();
  }
  // 3) Fragmento Primordial: vai para a linha inferior (1 de 5), com o efeito na carta.
  {
   const {page,errors}=await open(browser,"s.montePesos={comum:0,raro:0,epico:0,lendario:0,primordial:1};");
   assert(await passUntil(page,()=>GoghosBattle.snapshot().fragments.blue>=1),'fragmento do monte');
   await page.waitForFunction(()=>document.querySelectorAll('#fragment-tray .fragment-group[data-team="blue"] .fragment-slot.on').length===1);
   const r=await row(page);
   assert.deepEqual([r.label,r.on],['Fragmentos 1/3 · 1/5',['fragmento']]);
   const s=await snap(page);
   assert.equal(s.fragments.void,2);assert.equal(s.supportRewards.filter(r=>r.team==='blue').length,0,'o fragmento vem sozinho');
   if(shots)await page.screenshot({path:shots+'-fragmento.png'});
   assert.deepEqual(errors,[],'sem erros (fragmento)');
   await page.close();
  }
  // 4) Elish: no oponente só aparece ATACAR; no aliado ferido, a Habilidade cura +100.
  {
   const {page,errors}=await open(browser,"s.montePesos={primordial:0};const sam=s.cards.find(c=>c.name==='Sam');sam.hp=1000;");
   const s0=await snap(page),sam=s0.cards.find(c=>c.name==='Sam'),foe=s0.cards.find(c=>c.name==='Unicorn');
   assert.equal(s0.order[s0.cursor],'blue-0');
   await page.locator('[data-battle-card="'+foe.id+'"] .card-hit').click({force:true});
   await page.waitForSelector('.tc-actions',{timeout:5000});
   assert.deepEqual(await page.evaluate(()=>[!!document.querySelector('.tc-actions .tc-atk'),!!document.querySelector('.tc-actions .tc-ability')]),[true,false],'no oponente: atacar, sem curar');
   await page.keyboard.press('Escape');await page.mouse.click(800,200);await page.waitForTimeout(300);
   await page.locator('[data-battle-card="'+sam.id+'"] .card-hit').click({force:true});
   await page.waitForSelector('.tc-actions .tc-ability',{timeout:5000});
   assert.equal(await page.evaluate(()=>!!document.querySelector('.tc-actions .tc-atk')),false,'no aliado: sem atacar');
   await page.locator('.tc-actions .tc-ability').click();
   await page.waitForFunction(id=>GoghosBattle.snapshot().cards.find(c=>c.id===id).hp>1000,sam.id,{timeout:15000});
   const s1=await snap(page);
   assert.equal(s1.cards.find(c=>c.id===sam.id).hp,1100,'Elish cura o aliado em 100');
   assert.equal(s1.cards.find(c=>c.id===foe.id).hp,foe.hp,'o oponente não foi curado');
   if(shots)await page.screenshot({path:shots+'-elish.png'});
   assert.deepEqual(errors,[],'sem erros (Elish)');
   await page.close();
  }
  console.log('PASS monte (navegador): linha inferior 5 espaços, apoio do reset não entra no deck carregando (v1.5.0), mão cheia sem troca, fragmento na linha e Elish cura só aliado.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
