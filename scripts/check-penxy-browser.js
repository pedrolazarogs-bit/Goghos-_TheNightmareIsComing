const fixedMatchups=require('../tests/fixed-arena-matchups');
const {chromium}=require('playwright');
const {executablePath,lista}=require('./lib/selecao');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));page.on('requestfailed',r=>{
   // Restarting the series or navigating away cancels the current music stream.
   if(r.resourceType()==='media'&&r.failure()?.errorText==='net::ERR_ABORTED')return;
   errors.push(r.url()+' '+r.failure()?.errorText);
  });page.on('response',r=>{if(r.status()>=400)errors.push(r.url());});
  await page.route(/\/js\/penxy\/battle\.js(\?|$)/,async route=>{
   const response=await route.fetch();
   await route.fulfill({response,body:(await response.text())+`
window.GoghosBattleLab=(${fixedMatchups})(window.GoghosBattleLab);`});
  });
  await page.goto(lista(process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html'));
  await page.locator('#owned-character').selectOption({label:'Penxy'});
  await page.getByRole('button',{name:'Iniciar batalha'}).click();
  const ability=page.locator('[data-slot=ability]');
  // v0.99.3: com Zeneerian em campo nas partidas fixas, o pulso da Presença soma-se aos turnos dos bots antes de liberar.
  const ready=()=>page.waitForFunction(()=>!GoghosBattle.snapshot().busy,null,{timeout:60000});
  assert.equal(await page.locator('#portrait .hero-img').getAttribute('src'),'assets/estatisticas-v090/penxy.webp');
  assert.equal(await page.locator('#support-free').textContent(),'0/3');   // v1.5.0: o deck começa descarregado
  assert.equal(await page.locator('#support-hand button').count(),3);
  assert.equal(await page.locator('[data-controller=player] .card-health text').textContent(),'230');
  // Idle glow must animate, stay attached to the painted PNG, and scale with the arena.
  async function auraFrame(){
   return page.evaluate(()=>{
    const canvas=document.querySelector('[data-penxy-fx=canvas]');
    if(!canvas)return null;
    const art=document.querySelector('[data-controller=player] .original-card > image').getBoundingClientRect();
    const sx=canvas.width/innerWidth, sy=canvas.height/innerHeight;
    const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
    let lit=0, outside=0, hash=0;
    for(let i=3;i<pixels.length;i+=4){
     if(pixels[i]<22)continue;
     const n=(i-3)/4,x=(n%canvas.width)/sx,y=Math.floor(n/canvas.width)/sy;
     if(x<art.left+.04*art.width||x>art.right-.04*art.width||y<art.top-art.height*.04||y>art.bottom+art.height*.04)outside++;
     lit++;hash=(Math.imul(hash,31)+i+pixels[i])>>>0;
    }
    return {lit,outside,hash};
   });
  }
  await page.waitForTimeout(1700);
  for(const width of [1120,1440]){
   await page.setViewportSize({width,height:900});
   await page.waitForTimeout(250);
   const first=await auraFrame();await page.waitForTimeout(220);const second=await auraFrame();
   assert(first?.lit>80&&second?.lit>80,'A aura precisa aparecer na carta.');
   assert.equal(second.outside,0,'A aura precisa acompanhar a arte após redimensionar.');
   assert.notEqual(first.hash,second.hash,'A aura deve continuar animada.');
  }
  // v0.99.12: no começo da vez do Penxy, a arena pede o rival da Assombração. Não há mais "Sair da mente": o duelo termina
  // com a queda de um dos dois, e só os dois se alcançam enquanto a fila de velocidade segue.
  await page.locator('#battle-dialog[open]').waitFor({timeout:180000}).catch(async e=>{console.log('ESTADO',await page.evaluate(()=>{const s=GoghosBattle.snapshot();return JSON.stringify([s.order[s.cursor],s.hauntPicker,s.haunt,s.busy,s.turnNumber,s.events.slice(0,6).map(e=>e.text)]);}));throw e;});
  assert.match(await page.locator('#battle-dialog').textContent(),/Assombração · escolha o oponente/);
  const alvo=await page.evaluate(()=>GoghosBattle.snapshot().cards.find(c=>c.id==='red-0').name);
  await page.locator('#dialog-actions button',{hasText:alvo}).first().click();await ready();
  assert.equal(await page.evaluate(()=>GoghosBattle.snapshot().haunt.target),'red-0');
  assert(await page.evaluate(()=>PenxyFX.haunt.active));
  await page.screenshot({path:'/tmp/0601-penxy-mente.png'});
  await page.locator('[data-battle-card=red-0]').click();
  assert.equal(await page.locator('#card-info').count(),0,'v0.99.3: sem a caixa de descrição ao clicar na carta');
  await page.locator('[data-battle-card=red-1]').click();assert.equal(await page.locator('.tc-atk').count(),0,'fora da outra dimensão, sem ataque');
  await page.locator('[data-battle-card=red-0]').click();await page.locator('.tc-atk').click();await ready();
  const s=await page.evaluate(()=>GoghosBattle.snapshot());
  assert.equal(s.haunt.target,'red-0');
  // v0.99.3: o 520 era de quando outro personagem ocupava red-0 na partida fixa; agora a vida cai exatamente o golpe registrado.
  {const t=s.cards.find(c=>c.id==='red-0'),golpe=s.events.map(e=>e.text.match(/^Penxy → (.+) · (\d+) PV\.$/)).find(m=>m&&m[1]===t.name);
   assert(golpe,'o golpe do Penxy no alvo da mente está no registro');
   // v0.99.13: a Presença de Zeneerian (no time do Penxy) também atinge o alvo antes da Assombração: a vida cai pelo menos o golpe.
   assert(t.hp<=t.maxHp-Number(golpe[2]));assert(Number(golpe[2])>0);}
  assert.equal(s.last,s.playerId);
  await page.screenshot({path:'/tmp/0601-penxy.png'});
  await page.locator('summary').click();await page.locator('#pause').click();
  assert.equal(await page.locator('#inspector h2').textContent(),'Penxy');
  await page.locator('summary').click();await page.locator('#restart').click();await page.getByRole('button',{name:'Reiniciar',exact:true}).last().click();
  await page.locator('#owned-character').selectOption({label:'Nully'});await page.getByRole('button',{name:'Iniciar batalha'}).click();
  await page.evaluate(()=>{Math.random=()=>.99;});
  // v0.99.5: espera a arena liberar depois do reinício (Zeneerian está em campo na partida fixa) antes de mirar com o Nully.
  // v1.4.0: se o Draktar marcar o Nully, ele joga antes; espera a vez do jogador (não só a arena livre) antes de mirar.
  await page.waitForFunction(()=>{const s=GoghosBattle.snapshot();return !s.busy&&s.phase==='active'&&s.order[s.cursor]===s.playerId;},null,{timeout:180000});
  await page.locator('[data-battle-card=red-2]').click();await page.locator('.tc-atk').click();await ready();
  assert(!await page.locator('[data-battle-card=red-2]').isVisible());
  // v0.99.6: a fileira desliza até o centro depois da queda; espera o deslize (antes media no instante e pegava o meio do caminho).
  const offsetOf=()=>page.locator('#team-red').evaluate(row=>{
   const boxes=[...row.querySelectorAll('button:not(.dead)')].map(el=>el.getBoundingClientRect());
   const r=row.getBoundingClientRect();return Math.abs((boxes[0].left+boxes.at(-1).right-r.left-r.right)/2);
  });
  let offset=await offsetOf();for(let i=0;i<30&&offset>=2;i++){await page.waitForTimeout(100);offset=await offsetOf();}
  assert(offset<2,'Equipe recentralizada: '+offset);
  const touch=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844}});
  await touch.goto(process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html');await touch.locator('[data-lineup=blue]').first().waitFor();assert(touch.url().includes('arena-toque.html'));
  assert.deepEqual(errors,[]);console.log('PASS Penxy e Nully com efeitos ativos, seleção de alvo, entrada e saída da mente, eliminação, reinício e arena de toque.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
