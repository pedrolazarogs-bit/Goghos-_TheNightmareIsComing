// v0.95.0: tela de seleção pela referência nova. Confere no navegador o V das vagas (numeradas pela ordem de escolha),
// os Líderes com a aba LIDER, o chão xadrez desenhado, o relógio de 30 s na vaga da vez, a prévia do banimento do bot
// (BANIR?), o banido piscando na vaga e marcado na grade (BANNED), a escolha travando com o nome, as equipes prontas e o
// movimento reduzido sem animações.
// Os cliques usam element.click() porque o clique do Playwright rola o palco (overflow hidden) até o elemento.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,acelerarSelecao}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html';
const shots=process.env.SHOT||'';
const V={red:[[232,296],[316,410],[400,524]],blue:[[987,296],[903,410],[819,524]]};
async function open(browser,ritmo,{reduced=false}={}){
 const page=await browser.newPage({viewport:{width:1600,height:900},reducedMotion:reduced?'reduce':'no-preference'});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text());});
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
 await acelerarSelecao(page,ritmo);
 await page.goto(arena);
 await page.locator('#selecao').waitFor();
 await page.locator('#recarga').waitFor({state:'detached',timeout:20000});
 return {page,errors};
}
// Posição de um elemento no palco de 1600 × 900, qualquer que seja a escala.
const stage=(page,sel)=>page.evaluate(sel=>{
 const root=document.querySelector('#selecao').getBoundingClientRect(),k=root.width/1600;
 return [...document.querySelectorAll(sel)].map(e=>{const r=e.getBoundingClientRect();return {x:(r.left-root.left)/k,y:(r.top-root.top)/k,w:r.width/k,h:r.height/k};});
},sel);
const click=(page,sel)=>page.locator(sel).first().evaluate(e=>e.click());
const near=(a,b,msg,tol=3)=>assert(Math.abs(a-b)<=tol,msg+': '+a.toFixed(1)+' ≠ '+b);
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  // 1) Montagem, prévia do banimento do bot e banido piscando na vaga.
  {
   const {page,errors}=await open(browser,{pensar:6000,ordem:'classica'});
   await page.waitForTimeout(2800);   // fim da entrada (logo, Líderes, vagas, VS e grade)
   for(const team of ['red','blue']){
    const boxes=await stage(page,'.sel-row.'+team+' .sel-slot');
    assert.equal(boxes.length,3,team+': três vagas além do Líder');
    boxes.forEach((b,i)=>{near(b.x,V[team][i][0],team+' vaga '+(i+1)+' x');near(b.y,V[team][i][1],team+' vaga '+(i+1)+' y');near(b.w,381,'largura');near(b.h,104,'altura');});
    // Os números descem o V na ordem de escolha.
    const nums=await page.locator('.sel-row.'+team+' .sel-ordem').allTextContents();
    assert.deepEqual([...nums].map(Number),[...nums].map(Number).sort((a,b)=>a-b),team+': números crescendo para baixo: '+nums.join(','));
   }
   const nums=await page.locator('.sel-ordem').allTextContents();
   assert.deepEqual(nums.map(Number).sort((a,b)=>a-b),[1,2,3,4,5,6,7,8],'oito posições, de 1 a 8');
   const [lr]=await stage(page,'.sel-leader.red'),[lb]=await stage(page,'.sel-leader.blue');
   near(lr.x,158,'Líder vermelho x');near(lb.x,980,'Líder azul x');near(lr.y,100,'Líder vermelho y');near(lb.y,100,'Líder azul y');
   assert.deepEqual(await page.locator('.sel-leader-tag').allTextContents(),['LIDER','LIDER']);
   const [vs]=await stage(page,'.sel-vs');near(vs.x+vs.w/2,800,'VS no centro',12);
   const [logo]=await stage(page,'.sel-logo');near(logo.x+logo.w/2,800,'logo no centro',12);assert(logo.y<120,'logo no topo');
   assert.equal(await page.locator('.sel-logo').evaluate(e=>e.complete&&e.naturalWidth>0),true,'logo carregado');
   // Grade de faixas: 11 por fileira, 3 fileiras para os 31 personagens.
   const tiles=await stage(page,'.sel-pick');
   assert.equal(tiles.length,await page.evaluate(()=>GoghosBattleLab.deck.length));
   // offsetTop ignora o salto da faixa que o bot está olhando.
   const rows=await page.locator('.sel-pick').evaluateAll(list=>list.map(e=>e.offsetTop));
   assert.equal(new Set(rows).size,Math.ceil(tiles.length/11),'fileiras da grade');
   assert.equal(rows.filter(y=>y===rows[0]).length,11,'11 faixas por fileira');
   near(tiles[0].w,114,'largura da faixa',1);assert(tiles.every(t=>t.y>=630&&t.y+t.h<=900),'grade embaixo, dentro do palco');
   // Chão xadrez: o canvas tem casas claras e escuras.
   const floor=await page.locator('canvas.sel-chao').evaluate(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let light=0,dark=0;for(let i=0;i<d.length;i+=4){const v=d[i];if(v>200)light++;else if(v<60)dark++;}return {light,dark};});
   assert(floor.light>500&&floor.dark>500,'chão xadrez desenhado: '+JSON.stringify(floor));
   // A vez do Bot1 (Líder vermelho, banindo): título, relógio de 30 s na vaga dele e prévia do alvo com BANIR?.
   assert.equal(await page.locator('#sel-title').textContent(),'VEZ DE BOT1');
   assert.match(await page.locator('#sel-phase').textContent(),/^BANIMENTO 1\/8/);
   assert.equal(await page.locator('#sel-timer').evaluate(e=>e.closest('.sel-slot')?.dataset.seat),'red-0','relógio na vaga da vez');
   assert.match(await page.locator('#sel-time').textContent(),/^(2\d|30)s$/);
   const current=page.locator('.sel-slot.is-current');
   assert.equal(await current.count(),1);assert.equal(await current.getAttribute('data-seat'),'red-0');
   await page.locator('.sel-slot[data-seat="red-0"].is-ban-preview').waitFor({timeout:3000});
   assert.equal(await page.locator('.sel-slot[data-seat="red-0"] .sel-caixa').evaluate(e=>getComputedStyle(e,'::before').content),'"BANIR?"');
   assert.equal(await page.locator('.sel-pick.is-eyed').count(),1);
   if(shots)await page.screenshot({path:shots+'-previa.png'});
   // O bot bane: a vaga pisca o banido com BANNED e a faixa fica marcada na grade.
   await page.locator('.sel-slot[data-seat="red-0"].ban-flash').waitFor({timeout:8000});
   const banned=(await page.evaluate(()=>GoghosSelecaoTela.snapshot().bans[0])).index;
   assert.equal(await page.locator('.sel-slot[data-seat="red-0"] .sel-carimbo').textContent(),'BANNED');
   assert.match(await page.locator('.sel-slot[data-seat="red-0"] .sel-arte-img').getAttribute('style'),/background-image:url/,'a vaga mostra o banido');
   const tile=page.locator('.sel-pick[data-index="'+banned+'"]');
   assert.equal(await tile.getAttribute('data-status'),'ban');
   assert.equal(await tile.locator('.sel-stamp').textContent(),'BANNED');
   assert.equal(await tile.locator('.sel-owner').textContent(),'Bot1');
   assert.equal(await page.locator('#sel-timer').evaluate(e=>e.closest('.sel-slot')?.dataset.seat),'blue-0','o relógio passa para a próxima vaga');
   if(shots)await page.screenshot({path:shots+'-banido.png'});
   await page.locator('.sel-slot[data-seat="red-0"].ban-flash').waitFor({state:'detached',timeout:3000});
   assert.equal(await page.locator('.sel-slot[data-seat="red-0"].filled').count(),0,'depois do piscar a vaga volta a esperar');
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   montagem: V numerado, Líderes com LIDER, logo e VS no centro, grade 11 × 3, chão xadrez; Bot1 mostra BANIR?, bane e o banido pisca com BANNED');
  }
  // 2) Vez do jogador: prévia na vaga dele, banimento, escolha travando com o nome e equipes prontas.
  {
   const {page,errors}=await open(browser,{pensar:40,ordem:'classica'});
   await page.waitForFunction(()=>GoghosSelecaoTela.snapshot()?.turn?.seat.controller==='player',null,{timeout:30000});
   assert.equal(await page.locator('#sel-title').textContent(),'SUA VEZ!');
   assert.match(await page.locator('#sel-phase').textContent(),/^BANIMENTO 6\/8 · clique em quem banir/);
   const free=async()=>Number(await page.locator('.sel-pick[data-status=""]').first().getAttribute('data-index'));
   let index=await free();
   await click(page,'.sel-pick[data-index="'+index+'"]');
   assert.equal(await page.locator('.sel-slot[data-seat="blue-2"].is-ban-preview').count(),1,'a vaga do jogador mostra o alvo');
   assert.match(await page.locator('#sel-confirm').textContent(),/^Banir /);
   await click(page,'#sel-confirm');
   assert.equal(await page.locator('.sel-slot[data-seat="blue-2"].ban-flash').count(),1);
   assert.equal(await page.locator('.sel-pick[data-index="'+index+'"]').getAttribute('data-status'),'ban');
   await page.waitForFunction(()=>{const s=GoghosSelecaoTela.snapshot();return s?.turn?.seat.controller==='player'&&s.turn.type==='pick';},null,{timeout:30000});
   assert.match(await page.locator('#sel-phase').textContent(),/ · clique em quem jogar$/);
   index=await free();
   const name=(await page.locator('.sel-pick[data-index="'+index+'"]').getAttribute('aria-label')).split(',')[0];
   await click(page,'.sel-pick[data-index="'+index+'"]');
   assert.equal(await page.locator('.sel-slot[data-seat="blue-2"].filled').count(),0,'um clique só mostra a prévia');
   await click(page,'.sel-pick[data-index="'+index+'"]');
   const slot=page.locator('.sel-slot[data-seat="blue-2"]');
   assert.equal(await slot.evaluate(e=>e.classList.contains('filled')&&e.classList.contains('just-filled')),true,'a vaga trava com o efeito');
   assert.equal(await slot.locator('.sel-nome').textContent(),name);
   assert(await page.locator('.sel-fx > *').count()>0,'partículas da escolha');
   assert.equal(await slot.locator('.sel-gema').count(),1);assert.equal(await slot.locator('.sel-estrela').count(),1);
   assert.equal(await page.locator('.sel-pick[data-index="'+index+'"] .sel-stamp').textContent(),'ESCOLHIDO');
   await page.waitForFunction(()=>!GoghosSelecaoTela.snapshot()?.turn,null,{timeout:30000});
   assert.equal(await page.locator('#selecao.sel-ready').count(),1);
   assert.equal(await page.locator('#sel-title').textContent(),'EQUIPES PRONTAS!');
   assert.equal(await page.locator('.sel-slot.filled').count(),8);
   assert.equal(await page.locator('.sel-slot.filled .sel-arte-img').count(),8,'as oito vagas mostram a arte');
   assert.equal(await page.locator('#sel-confirm').textContent(),'Iniciar batalha');
   assert.equal(await page.locator('#sel-confirm').isVisible(),true);
   assert.equal(await page.locator('#sel-timer').evaluate(e=>e.parentElement.id),'selecao','relógio volta para a tela');
   await page.waitForTimeout(700);
   if(shots)await page.screenshot({path:shots+'-pronto.png'});
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   jogador: prévia na vaga, banimento com BANNED, escolha trava com o nome e partículas; equipes prontas com Iniciar batalha');
  }
  // 3) Movimento reduzido: nada animando na seleção e o banido não pisca na vaga.
  {
   const {page,errors}=await open(browser,{pensar:400,ordem:'classica'},{reduced:true});
   await page.waitForFunction(()=>GoghosSelecaoTela.snapshot()?.bans.length>=1,null,{timeout:10000});
   await page.waitForTimeout(150);
   const running=await page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running'&&a.effect?.target?.closest?.('#selecao')).length);
   assert.equal(running,0,'sem animações com movimento reduzido');
   assert.equal(await page.locator('.sel-slot.ban-flash').count(),0);
   assert.equal(await page.locator('.sel-pick[data-status="ban"]').count(),1);
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   movimento reduzido: nenhuma animação na seleção e o banido só fica marcado na grade');
  }
  console.log('PASS seleção v0.95.0 (navegador): V numerado, Líderes, VS, BANNED, 30 s por vez, travar escolha, equipes prontas e movimento reduzido.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
