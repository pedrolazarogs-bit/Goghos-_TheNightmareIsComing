// v0.95.0: tela de seleção pela referência nova. Confere no navegador o V das vagas (numeradas pela ordem de escolha),
// os Líderes com a aba LIDER, o chão xadrez desenhado, o relógio de 30 s na vaga da vez, a prévia do banimento do bot
// (BANIR?), o banido piscando na vaga e marcado na grade (BANNED), a escolha travando com o nome, as equipes prontas e o
// movimento reduzido sem animações.
// v0.96.0: VS com a arte do autor, gema com o ícone do apoio parceiro, recorte saltando da vaga ao travar, troféus do perfil
// na fita do jogador, Fragmento Primordial nos deuses e a trilha do menu durante a seleção.
// Os cliques usam element.click() porque o clique do Playwright rola o palco (overflow hidden) até o elemento.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,acelerarSelecao}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html';
const shots=process.env.SHOT||'';
const V={red:[[232,296],[316,410],[400,524]],blue:[[987,296],[903,410],[819,524]]};
async function open(browser,ritmo,{reduced=false,perfil=null}={}){
 const page=await browser.newPage({viewport:{width:1600,height:900},reducedMotion:reduced?'reduce':'no-preference'});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text());});
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
 await acelerarSelecao(page,ritmo);
 if(perfil)await page.addInitScript(p=>{try{localStorage.setItem('goghos.sanctuary.v1',JSON.stringify(p));}catch{}},perfil);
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
const RECORTES=['Sam','Nully','Mike','Penxy','Unicorn','Sarck','Eletric','Petra','Chama'];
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
   assert.equal(await page.locator('.sel-vs').textContent(),'VS','o texto continua para leitores de tela');
   assert.match(await page.locator('.sel-vs').evaluate(e=>getComputedStyle(e,'::before').backgroundImage),/selecao-v096\/vs\.png/,'VS com a arte do autor');
   assert.equal(await page.evaluate(()=>new Promise(r=>{const i=new Image();i.onload=()=>r(i.naturalWidth);i.onerror=()=>r(0);i.src='assets/selecao-v096/vs.png';})),233,'arte do VS carregada');
   assert.equal(await page.evaluate(()=>GOGHOS.Soundtrack.getDebugState().context),'menu','trilha do menu na seleção');
   assert.match(await page.locator('.sel-pick[data-status="god"] .sel-owner').first().evaluate(e=>getComputedStyle(e,'::before').backgroundImage),/arena\/fragmento\.webp/,'Fragmento Primordial nos deuses');
   assert.equal(await page.locator('.sel-seat-name[data-trofeus]').count(),0,'sem perfil salvo, sem troféus');
   const [logo]=await stage(page,'.sel-logo');near(logo.x+logo.w/2,800,'logo no centro',12);assert(logo.y<120,'logo no topo');
   assert.equal(await page.locator('.sel-logo').evaluate(e=>e.complete&&e.naturalWidth>0),true,'logo carregado');
   // Grade de faixas: 11 por fileira, 3 fileiras para os 31 personagens.
   const tiles=await stage(page,'.sel-pick');
   assert.equal(tiles.length,await page.evaluate(()=>GoghosBattleLab.deck.length));
   // offsetTop ignora o salto da faixa que o bot está olhando.
   const rows=await page.locator('.sel-pick').evaluateAll(list=>list.map(e=>e.offsetTop));
   assert.equal(new Set(rows).size,Math.ceil(tiles.length/11),'fileiras da grade');
   assert.equal(rows.filter(y=>y===rows[0]).length,11,'11 faixas por fileira');
   near(tiles[0].w,114,'largura da faixa',1);
   // Posição de layout (sem o salto da faixa olhada pelo bot).
   const layout=await page.locator('.sel-pick').evaluateAll(list=>list.map(e=>{let y=0;for(let n=e;n&&n.id!=='selecao';n=n.offsetParent)y+=n.offsetTop;return {y,h:e.offsetHeight};}));
   assert(layout.every(t=>t.y>=630&&t.y+t.h<=900),'grade embaixo, dentro do palco: '+JSON.stringify(layout.filter(t=>t.y<630||t.y+t.h>900)));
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
   console.log('ok   montagem: V numerado, Líderes com LIDER, logo e VS do autor no centro, grade 11 × 3, chão xadrez, Fragmento nos deuses, trilha do menu; Bot1 mostra BANIR?, bane e o banido pisca com BANNED');
  }
  // 2) Vez do jogador: prévia na vaga dele, banimento, escolha travando com o nome e equipes prontas.
  {
   const {page,errors}=await open(browser,{pensar:40,ordem:'classica'},{perfil:{coins:420,xp:300,trophies:137,matches:6}});
   await page.waitForFunction(()=>GoghosSelecaoTela.snapshot()?.turn?.seat.controller==='player',null,{timeout:30000});
   const tag=page.locator('.sel-slot[data-seat="blue-2"] .sel-seat-name');
   assert.equal(await tag.textContent(),'Jogador');assert.equal(await tag.getAttribute('data-trofeus'),'137','troféus do perfil na fita');
   assert.match(await tag.evaluate(e=>getComputedStyle(e,'::after').content),/137/);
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
   // Escolhe alguém com recorte (painel do jogador / tela de modos) para ver o salto.
   index=Number(await page.evaluate(names=>[...document.querySelectorAll('.sel-pick[data-status=""]')].find(b=>names.some(n=>b.getAttribute('aria-label').startsWith(n+', ')))?.dataset.index??-1,RECORTES));
   assert(index>=0,'há um personagem com recorte livre');
   const name=(await page.locator('.sel-pick[data-index="'+index+'"]').getAttribute('aria-label')).split(',')[0];
   await click(page,'.sel-pick[data-index="'+index+'"]');
   assert.equal(await page.locator('.sel-slot[data-seat="blue-2"].filled').count(),0,'um clique só mostra a prévia');
   await click(page,'.sel-pick[data-index="'+index+'"]');
   const slot=page.locator('.sel-slot[data-seat="blue-2"]');
   assert.equal(await slot.evaluate(e=>e.classList.contains('filled')&&e.classList.contains('just-filled')),true,'a vaga trava com o efeito');
   assert.equal(await slot.locator('.sel-nome').textContent(),name);
   // Pode haver outro salto (um bot que acabou de escolher); o do jogador fica sobre a vaga dele.
   const [sl]=await stage(page,'.sel-slot[data-seat="blue-2"]');
   const saltos=await page.locator('.sel-fx .sel-salto').evaluateAll(list=>list.map(e=>({src:e.getAttribute('src'),team:e.dataset.team,left:parseFloat(e.style.left),top:parseFloat(e.style.top),h:parseFloat(e.style.height)})));
   const meu=saltos.find(e=>e.team==='blue'&&e.left>sl.x&&e.left<sl.x+sl.w&&Math.abs(e.top+e.h-(sl.y+sl.h))<4);
   assert(meu,'o recorte salta da vaga do jogador: '+JSON.stringify(saltos));
   assert.match(meu.src,/(modos-v089|menu-v036|estatisticas-v090)\//);
   assert(meu.h>sl.h*1.6,'o recorte é maior que a vaga');
   if(shots)await page.screenshot({path:shots+'-salto.png'});
   assert(await page.locator('.sel-fx > *').count()>0,'partículas da escolha');
   assert.equal(await slot.locator('.sel-gema').count(),1);assert.equal(await slot.locator('.sel-estrela').count(),1);
   assert.equal(await page.locator('.sel-pick[data-index="'+index+'"] .sel-stamp').textContent(),'ESCOLHIDO');
   await page.waitForFunction(()=>!GoghosSelecaoTela.snapshot()?.turn,null,{timeout:30000});
   assert.equal(await page.locator('#selecao.sel-ready').count(),1);
   assert.equal(await page.locator('#sel-title').textContent(),'EQUIPES PRONTAS!');
   assert.equal(await page.locator('.sel-slot.filled').count(),8);
   assert.equal(await page.locator('.sel-slot.filled .sel-arte-img').count(),8,'as oito vagas mostram a arte');
   // As gemas são os ícones das cartas de apoio, carregados.
   const gems=await page.locator('.sel-slot.filled .sel-gema img').evaluateAll(list=>list.map(i=>({src:i.getAttribute('src'),ok:i.complete&&i.naturalWidth>0})));
   assert.equal(gems.length,8);
   for(const g of gems){assert.match(g.src,/^assets\/supports-v051\/[a-z-]+-icon\.png$/);assert(g.ok,'ícone carregado: '+g.src);}
   await page.waitForFunction(()=>!document.querySelector('.sel-fx .sel-salto'),null,{timeout:3000});   // cada salto some sozinho (1,7 s)
   assert.equal(await page.locator('#sel-confirm').textContent(),'Iniciar batalha');
   assert.equal(await page.locator('#sel-confirm').isVisible(),true);
   assert.equal(await page.locator('#sel-timer').evaluate(e=>e.parentElement.id),'selecao','relógio volta para a tela');
   await page.waitForTimeout(700);
   if(shots)await page.screenshot({path:shots+'-pronto.png'});
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   jogador: troféus do perfil na fita, prévia na vaga, banimento com BANNED, escolha trava com o nome, partículas e o recorte saltando; gemas com os ícones de apoio; equipes prontas com Iniciar batalha');
  }
  // 3) Movimento reduzido: nada animando na seleção e o banido não pisca na vaga.
  {
   const {page,errors}=await open(browser,{pensar:400,ordem:'classica'},{reduced:true});
   await page.waitForFunction(()=>GoghosSelecaoTela.snapshot()?.bans.length>=1,null,{timeout:10000});
   await page.waitForTimeout(150);
   const running=await page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running'&&a.effect?.target?.closest?.('#selecao')).length);
   assert.equal(running,0,'sem animações com movimento reduzido');
   assert.equal(await page.locator('.sel-slot.ban-flash').count(),0);
   assert.equal(await page.locator('.sel-fx .sel-salto').count(),0);
   assert.equal(await page.locator('.sel-pick[data-status="ban"]').count(),1);
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   movimento reduzido: nenhuma animação na seleção e o banido só fica marcado na grade');
  }
  console.log('PASS seleção v0.95.0/v0.96.0 (navegador): V numerado, Líderes, VS do autor, apoio parceiro, recorte saltando, troféus, BANNED, 30 s por vez, equipes prontas, trilha do menu e movimento reduzido.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
