// v0.95.0: tela de seleção pela referência nova. Confere no navegador o V das vagas (numeradas pela ordem de escolha),
// os Líderes com a aba LIDER, o chão xadrez desenhado, o relógio de 30 s na vaga da vez, a prévia do banimento do bot
// (BANIR?), o banido piscando na vaga e marcado na grade (BANNED), a escolha travando com o nome, as equipes prontas e o
// movimento reduzido sem animações.
// v0.96.0: VS com a arte do autor, gema com o ícone do apoio parceiro, recorte saltando da vaga ao travar, troféus do perfil
// na fita do jogador, Fragmento Primordial nos deuses e a trilha do menu durante a seleção.
// v0.97.0: depois de travar o personagem quem joga escolhe 1 apoio inicial (as cartas sobem no lugar da grade, a gema da vaga
// pulsa com "?" e recebe o ícone), o tempo esgotado leva o apoio marcado, os rostos ficam centrados na moldura (imagem
// carregada, holofote no rosto) e os nomes das faixas, placas e textos usam a fonte original do jogo (German Beauty).
// v0.98.0: as 11 artes inteiras do autor aparecem inteiras na vaga (apoiadas na base, sem cortar o topo, sem holofote) e
// saltam da vaga ao travar; quem não tem arte inteira segue com o rosto enquadrado.
// v0.99.0: 26 artes inteiras (selecao-v098 e selecao-v099). O Linix espia da borda e não salta; o jogador escolhe um dos
// que saltam.
// v0.99.1: ponto de vista fechado: a arte inteira passa da janela (cabeça e ombros de perto), com a base abaixo dela.
// Os cliques usam element.click() porque o clique do Playwright rola o palco (overflow hidden) até o elemento.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,acelerarSelecao,nomesDosBots,TODOS}=require('./lib/selecao');
// v1.0.0: Casual (padrão) só tem escolhas; os banimentos (só dos Líderes, 2 cada) ficam no Ranked, que pede a conta elegível.
const ELEGIVEL={dataVersion:1,reset:'v1.0.0',trophies:1800,characters:TODOS};
const arena=process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html';
const shots=process.env.SHOT||'';
const V={red:[[232,296],[316,410],[400,524]],blue:[[987,296],[903,410],[819,524]]};
async function open(browser,ritmo,{reduced=false,perfil=null,fila=''}={}){
 const page=await browser.newPage({viewport:{width:1600,height:900},reducedMotion:reduced?'reduce':'no-preference'});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text());});
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
 await acelerarSelecao(page,ritmo);
 if(perfil)await page.addInitScript(p=>{try{localStorage.setItem('goghos.sanctuary.v1',JSON.stringify(p));}catch{}},perfil);
 await page.goto(fila?arena+(arena.includes('?')?'&':'?')+'fila='+fila:arena);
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
const INTEIRAS=['Sam','Zuri','Mike','Unicorn','Nully','Sarck','Penxy','Daztirry','Chama','Petra','Barn','Sheriff','Striker','Rayvilin','Jonh',
 'Elish','Fonior','DD-X','Cavaleiro','P.ULLYS','Linix','Vaglar','Stally','Rayyb','Dashow Only','Endrik'];
const SALTAM=INTEIRAS.filter(n=>n!=='Linix');
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  // 1) Montagem, prévia do banimento do bot e banido piscando na vaga.
  {
   const {page,errors}=await open(browser,{pensar:6000,ordem:'classica'},{perfil:ELEGIVEL,fila:'ranked'});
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
   // v0.99.12: as oito plaquinhas mostram os troféus do placar (bots com retrospecto próprio; o jogador começa em 0).
   assert.equal(await page.locator('.sel-seat-name[data-trofeus]').count(),8,'troféus do placar em todas as vagas');
   assert.equal(await page.locator('.sel-slot.is-player .sel-seat-name').getAttribute('data-trofeus'),'1800','troféus da conta (a conta elegível ao Ranked do teste)');
   // Fonte original do jogo nos nomes das faixas, nas placas e nos textos da tela.
   assert.equal(await page.evaluate(()=>document.fonts.check('24px "German Beauty"')),true,'German Beauty carregada');
   const fontes=await page.evaluate(()=>['.sel-pick .sel-name','#sel-title','#sel-phase','.sel-ordem','.sel-leader-tag','.sel-seat-name','.sel-vazio','#sel-confirm','.lab-back']
    .map(sel=>[sel,document.querySelector(sel)]).filter(([,e])=>e).map(([sel,e])=>[sel,getComputedStyle(e).fontFamily]));
   assert(fontes.length>=8,'elementos com texto encontrados: '+JSON.stringify(fontes));
   for(const [sel,f] of fontes)assert.match(f,/^"?German Beauty"?/,sel+' na fonte do jogo: '+f);
   const nomes=await page.locator('.sel-pick .sel-name').allTextContents();
   assert.equal(nomes.length,await page.locator('.sel-pick').count(),'cada faixa com o nome escrito na fonte do jogo');
   assert(nomes.every(n=>n&&n===n.toUpperCase()),'nomes em caixa alta: '+nomes.join(','));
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
   const bots=await nomesDosBots(page); // v0.99.12: apelidos sorteados do placar
   assert.equal(await page.locator('#sel-title').textContent(),'VEZ DE '+bots['red-0'].toUpperCase());
   assert.match(await page.locator('#sel-phase').textContent(),/^RANKED · BANIMENTO DO LÍDER 1\/4/);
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
   assert.match(await page.locator('.sel-slot[data-seat="red-0"] .sel-arte-img').getAttribute('src'),/^assets\//,'a vaga mostra o banido');
   const tile=page.locator('.sel-pick[data-index="'+banned+'"]');
   assert.equal(await tile.getAttribute('data-status'),'ban');
   assert.equal(await tile.locator('.sel-stamp').textContent(),'BANNED');
   assert.equal(await tile.locator('.sel-owner').textContent(),bots['red-0']);
   assert.equal(await page.locator('#sel-timer').evaluate(e=>e.closest('.sel-slot')?.dataset.seat),'blue-0','o relógio passa para a próxima vaga');
   if(shots)await page.screenshot({path:shots+'-banido.png'});
   await page.locator('.sel-slot[data-seat="red-0"].ban-flash').waitFor({state:'detached',timeout:3000});
   assert.equal(await page.locator('.sel-slot[data-seat="red-0"].filled').count(),0,'depois do piscar a vaga volta a esperar');
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   montagem: V numerado, Líderes com LIDER, logo e VS do autor no centro, grade 11 × 3, chão xadrez, Fragmento nos deuses, trilha do menu; Bot1 mostra BANIR?, bane e o banido pisca com BANNED');
  }
  // 2) Vez do jogador: prévia na vaga dele, banimento, escolha travando com o nome e equipes prontas.
  {
   const {page,errors}=await open(browser,{pensar:40,ordem:'classica'},{perfil:{dataVersion:1,reset:'v1.0.0',coins:420,xp:300,trophies:137,matches:6,characters:TODOS}});
   await page.waitForFunction(()=>GoghosSelecaoTela.snapshot()?.turn?.seat.controller==='player',null,{timeout:30000});
   const tag=page.locator('.sel-slot[data-seat="blue-2"] .sel-seat-name');
   assert.equal(await tag.textContent(),'Jogador');assert.equal(await tag.getAttribute('data-trofeus'),'137','troféus do perfil na fita');
   assert.match(await tag.evaluate(e=>getComputedStyle(e,'::after').content),/137/);
   assert.equal(await page.locator('#sel-title').textContent(),'SUA VEZ!');
   // Casual: quem joga não é Líder e não bane; a vez dele já é de escolher.
   assert.match(await page.locator('#sel-phase').textContent(),/^CASUAL · ESCOLHA \d\/8 · clique em quem jogar$/);
   let index;
   // Escolhe alguém com recorte (painel do jogador / tela de modos) para ver o salto.
   index=Number(await page.evaluate(names=>[...document.querySelectorAll('.sel-pick[data-status=""]')].find(b=>names.some(n=>b.getAttribute('aria-label').startsWith(n+', ')))?.dataset.index??-1,SALTAM));
   assert(index>=0,'há um personagem com recorte livre');
   const name=(await page.locator('.sel-pick[data-index="'+index+'"]').getAttribute('aria-label')).split(',')[0];
   await click(page,'.sel-pick[data-index="'+index+'"]');
   assert.equal(await page.locator('.sel-slot[data-seat="blue-2"].filled').count(),0,'um clique só mostra a prévia');
   await click(page,'.sel-pick[data-index="'+index+'"]');
   const slot=page.locator('.sel-slot[data-seat="blue-2"]');
   assert.equal(await slot.evaluate(e=>e.classList.contains('filled')&&e.classList.contains('just-filled')),true,'a vaga trava com o efeito');
   assert.equal(await slot.locator('.sel-nome').textContent(),name);
   // Pode haver outro salto (um bot que acabou de escolher); o do jogador fica sobre a vaga dele.
   // Posição de layout da vaga (sem o pulo do "just-filled", que mexe no retângulo visível enquanto anima).
   const sl=await page.locator('.sel-slot[data-seat="blue-2"]').evaluate(e=>{let x=0,y=0;for(let n=e;n&&n.id!=='selecao';n=n.offsetParent){x+=n.offsetLeft;y+=n.offsetTop;}return {x,y,w:e.offsetWidth,h:e.offsetHeight};});
   const saltos=await page.locator('.sel-fx .sel-salto').evaluateAll(list=>list.map(e=>({src:e.getAttribute('src'),team:e.dataset.team,left:parseFloat(e.style.left),top:parseFloat(e.style.top),h:parseFloat(e.style.height)})));
   const meu=saltos.find(e=>e.team==='blue'&&e.left>sl.x&&e.left<sl.x+sl.w&&Math.abs(e.top+e.h-(sl.y+sl.h))<4);
   assert(meu,'o recorte salta da vaga do jogador: '+JSON.stringify(saltos));
   assert.match(meu.src,/^assets\/selecao-v09[89]\/[a-z]+\.webp$/,'salta com a arte inteira');
   assert(meu.h>sl.h*1.6,'o recorte é maior que a vaga');
   if(shots)await page.screenshot({path:shots+'-salto.png'});
   assert(await page.locator('.sel-fx > *').count()>0,'partículas da escolha');
   assert.equal(await slot.locator('.sel-gema').count(),1);assert.equal(await slot.locator('.sel-estrela').count(),1);
   assert.equal(await page.locator('.sel-pick[data-index="'+index+'"] .sel-stamp').textContent(),'ESCOLHIDO');
   // v0.98.0: a arte inteira do escolhido aparece na vaga, carregada e sem holofote. v0.99.1: de perto, maior que a janela,
   // com a base (o corte do corpo) abaixo dela.
   const inteira=await slot.evaluate(e=>{const box=e.querySelector('.sel-arte'),img=box.querySelector('.sel-arte-img'),b=box.getBoundingClientRect(),r=img.getBoundingClientRect(),k=b.height/104;
    return {classe:box.classList.contains('inteira'),ok:img.complete&&img.naturalWidth>0,src:img.getAttribute('src'),base:(b.bottom-r.bottom)/k,altura:r.height/k,mascara:getComputedStyle(box).maskImage||getComputedStyle(box).webkitMaskImage};});
   assert(inteira.classe,'vaga com a arte inteira');assert(inteira.ok,'arte inteira carregada: '+inteira.src);
   assert.match(inteira.src,/^assets\/selecao-v09[89]\//);
   assert(inteira.altura>=107.5,'de perto: a arte passa da janela: '+inteira.altura);assert(inteira.base<=-2.5,'a base da arte fica abaixo da janela: '+inteira.base);
   assert.equal(inteira.mascara,'none','sem holofote na arte inteira');
   // v0.97.0: travado o personagem, quem joga escolhe 1 apoio inicial; a grade dá lugar às cartas e a gema pulsa com "?".
   await page.waitForFunction(()=>GoghosSelecaoTela.snapshot()?.apoio?.seat==='blue-2',null,{timeout:3000});
   const panel=page.locator('#sel-apoios');
   assert.equal(await panel.isVisible(),true,'cartas de apoio na tela');
   assert.equal(await page.locator('#selecao.sel-apoio-vez').count(),1);
   assert.equal(await page.locator('#sel-title').textContent(),'ESCOLHA SEU APOIO!');
   assert.match(await page.locator('#sel-phase').textContent(),/^APOIO INICIAL · clique em uma carta/);
   assert.match(await panel.locator('h3').textContent(),new RegExp('^Apoio inicial de '+name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$'));
   const cartas=await panel.locator('.sel-apoio').evaluateAll(list=>list.map(b=>({id:b.dataset.apoio,hint:b.classList.contains('is-hint'),bg:getComputedStyle(b.querySelector('.sel-apoio-carta')).backgroundImage})));
   // v0.99.12: só os apoios desbloqueados na coleção; perfil novo tem os três iniciais (o Papakill sai de um Booster).
   // v1.0.0: conta nova com os dois apoios iniciais (Bandeide e Na Moleira).
   assert.deepEqual(cartas.map(c=>c.id),['bandeide','na-moleira'],'os dois apoios iniciais da coleção');
   assert.equal(cartas.filter(c=>c.hint).length,1,'um apoio sugerido pelo Líder');
   for(const c of cartas)assert.match(c.bg,/supports-v051\/.+-card\.(png|webp)/,'carta '+c.id);
   const sugerido=cartas.find(c=>c.hint).id;
   assert.equal((await page.evaluate(()=>GoghosSelecaoTela.snapshot().apoio)).hint,sugerido);
   assert.equal(await slot.locator('.sel-gema').evaluate(e=>e.classList.contains('vazia')&&e.classList.contains('escolhendo')),true,'gema vazia pulsando');
   assert.equal(await page.locator('#sel-timer').evaluate(e=>e.closest('.sel-slot')?.dataset.seat),'blue-2','o relógio fica na vaga de quem escolhe o apoio');
   assert.match(await page.locator('#sel-time').textContent(),/^1[0-5]s$/,'metade da vez para o apoio');
   assert.equal(await page.locator('.sel-grid').evaluate(e=>getComputedStyle(e).pointerEvents),'none','a grade não aceita cliques durante o apoio');
   await page.waitForTimeout(500);
   if(shots)await page.screenshot({path:shots+'-apoio.png'});
   // Um clique marca a carta; o segundo leva. Escolhe um apoio diferente do sugerido.
   const escolhido=cartas.map(c=>c.id).find(id=>id!==sugerido);
   await click(page,'.sel-apoio[data-apoio="'+escolhido+'"]');
   assert.equal(await page.locator('.sel-apoio.is-selected').getAttribute('data-apoio'),escolhido);
   assert.match(await page.locator('#sel-confirm').textContent(),/^Levar /);
   assert.equal((await page.evaluate(()=>GoghosSelecaoTela.snapshot())).apoio.selected,escolhido,'marcado, ainda não levado');
   await page.waitForTimeout(300);
   if(shots)await page.screenshot({path:shots+'-apoio-marcado.png'});
   await click(page,'.sel-apoio[data-apoio="'+escolhido+'"]');
   const depois=await page.evaluate(()=>GoghosSelecaoTela.snapshot());
   assert.equal(depois.apoio,null,'apoio escolhido');assert.equal(depois.apoios['blue-2'],escolhido);
   assert(await page.locator('.sel-fx .sel-apoio-voo').count()>=1,'o ícone voa até a gema');
   const gema=slot.locator('.sel-gema');
   assert.equal(await gema.getAttribute('data-apoio'),escolhido);
   assert.equal(await gema.evaluate(e=>e.classList.contains('vazia')||e.classList.contains('escolhendo')),false);
   assert.match(await gema.locator('img').getAttribute('src'),new RegExp('supports-v051/'+escolhido+'-icon\\.png$'));
   await panel.waitFor({state:'hidden',timeout:3000});
   await page.waitForFunction(()=>{const s=GoghosSelecaoTela.snapshot();return !s?.turn&&!s?.apoio;},null,{timeout:30000});
   assert.equal(await page.locator('#selecao.sel-ready').count(),1);
   assert.equal(await page.locator('#sel-title').textContent(),'EQUIPES PRONTAS!');
   assert.equal(await page.locator('.sel-slot.filled').count(),8);
   assert.equal(await page.locator('.sel-slot.filled .sel-arte-img').count(),8,'as oito vagas mostram a arte');
   const vagas=await page.locator('.sel-slot.filled').evaluateAll(list=>list.map(e=>({nome:e.querySelector('.sel-nome').textContent,inteira:e.querySelector('.sel-arte').classList.contains('inteira'),mx:e.querySelector('.sel-arte').style.getPropertyValue('--mx')})));
   for(const v of vagas){
    if(INTEIRAS.includes(v.nome))assert(v.inteira&&!v.mx,v.nome+': arte inteira');
    else assert(!v.inteira&&/%$/.test(v.mx),v.nome+': rosto enquadrado com holofote');
   }
   // As gemas são os ícones dos apoios iniciais (o do jogador e os dos bots), carregados.
   const gems=await page.locator('.sel-slot.filled .sel-gema img').evaluateAll(list=>list.map(i=>({seat:i.closest('.sel-slot').dataset.seat,src:i.getAttribute('src'),ok:i.complete&&i.naturalWidth>0})));
   assert.equal(gems.length,8);
   for(const g of gems){assert.match(g.src,/^assets\/supports-v051\/[a-z-]+-icon\.png$/);assert(g.ok,'ícone carregado: '+g.src);}
   const apoios=(await page.evaluate(()=>GoghosSelecaoTela.snapshot())).apoios;
   assert.equal(Object.keys(apoios).length,8,'um apoio por vaga: '+JSON.stringify(apoios));
   // v1.0.0: cada bot leva um apoio da coleção da conta dele.
   const colecoes=await page.evaluate(()=>Object.fromEntries(GoghosSelecaoTela.snapshot().seats.filter(x=>x.botId).map(x=>[x.id,GoghosPlacar.collectionOf(x.botId).supports])));
   for(const [seat,id] of Object.entries(apoios))if(seat!=='blue-2')assert(colecoes[seat].includes(id),'bot com apoio da própria coleção: '+seat+' '+id);
   assert.equal(gems.find(g=>g.seat==='blue-2').src,'assets/supports-v051/'+escolhido+'-icon.png');
   await page.waitForFunction(()=>!document.querySelector('.sel-fx .sel-salto'),null,{timeout:3000});   // cada salto some sozinho (1,7 s)
   assert.equal(await page.locator('#sel-confirm').textContent(),'Iniciar batalha');
   assert.equal(await page.locator('#sel-confirm').isVisible(),true);
   assert.equal(await page.locator('#sel-timer').evaluate(e=>e.parentElement.id),'selecao','relógio volta para a tela');
   await page.waitForTimeout(700);
   if(shots)await page.screenshot({path:shots+'-pronto.png'});
   // Na batalha, o apoio do jogador está pronto na mão azul e os dos bots já entram armados.
   await click(page,'#sel-confirm');
   await page.waitForFunction(()=>window.GoghosBattle?.snapshot()?.phase==='active',null,{timeout:30000});
   const batalha=await page.evaluate(()=>{const s=GoghosBattle.snapshot();return {mao:s.supports.blue.filter(Boolean).map(x=>[x.id,x.status]),armados:s.supportEffects.filter(e=>e.starting).map(e=>[e.targetId,e.id,e.status]),log:s.events.filter(e=>e.type==='apoio inicial').length};});
   assert.deepEqual(batalha.mao,[[escolhido,'ready']],'apoio inicial na mão: '+JSON.stringify(batalha));
   assert.deepEqual(batalha.armados.map(a=>a[0]).sort(),Object.keys(apoios).filter(k=>k!=='blue-2').sort(),'os sete bots com o apoio armado');
   assert(batalha.armados.every(a=>a[2]==='armed'));
   assert.equal(batalha.log,8,'o registro conta os apoios iniciais');
   // A seta de voltar é desenhada (a fonte não tem "←") e fica junto do texto no link inline-flex da batalha.
   assert.equal(await page.locator('.lab-back').innerText(),'← Nova sessão');
   assert.equal(await page.locator('.lab-back .rotulo-voltar').count(),1);
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   jogador (Casual): troféus da conta na fita, prévia na vaga, escolha trava com o nome, partículas e a arte inteira saltando e aparecendo de perto na vaga (os outros com o rosto); apoio inicial (2 cartas iniciais, sugestão, marcar e levar, ícone voando para a gema); gemas dos bots (apoios da coleção de cada um); equipes prontas; apoio na mão e dos bots armados na batalha');
  }
  // 3) Movimento reduzido: nada animando na seleção e o banido não pisca na vaga.
  {
   const {page,errors}=await open(browser,{pensar:400,ordem:'classica'},{reduced:true,perfil:ELEGIVEL,fila:'ranked'});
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
  // 4) v0.97.0: o tempo do apoio esgota e leva a carta marcada; com a grade de volta, a seleção segue.
  {
   const {page,errors}=await open(browser,{pensar:40,ordem:'classica',apoio:900});
   for(let k=0;k<200;k++){
    const s=await page.evaluate(()=>GoghosSelecaoTela.snapshot());
    if(s.apoio)break;
    const t=s.turn;
    if(t?.seat.controller==='player'){
     const free=page.locator('.sel-pick.is-selectable').first();   // v1.0.0: só os da coleção (os outros têm cadeado)
     await free.evaluate(e=>e.click());await free.evaluate(e=>e.click());
     if(t.type==='ban')await click(page,'#sel-confirm');
    }
    await page.waitForTimeout(60);
   }
   const ap=(await page.evaluate(()=>GoghosSelecaoTela.snapshot())).apoio;
   assert(ap&&ap.seat==='blue-2','o apoio abre depois da escolha do jogador');
   const marcado=['bandeide','na-moleira'].find(id=>id!==ap.hint);
   await page.evaluate(()=>{window.__falas=[];new MutationObserver(()=>window.__falas.push(document.querySelector('#sel-say').textContent)).observe(document.querySelector('#sel-say'),{childList:true,characterData:true,subtree:true});});
   await click(page,'.sel-apoio[data-apoio="'+marcado+'"]');
   await page.waitForFunction(()=>!GoghosSelecaoTela.snapshot()?.apoio,null,{timeout:4000});
   assert.equal((await page.evaluate(()=>GoghosSelecaoTela.snapshot())).apoios['blue-2'],marcado,'tempo esgotado leva a carta marcada');
   const falas=await page.evaluate(()=>window.__falas);
   assert(falas.some(f=>/^Tempo esgotado! Seu apoio inicial: .+\.$/.test(f)),'aviso do tempo esgotado: '+JSON.stringify(falas));
   await page.waitForFunction(()=>{const s=GoghosSelecaoTela.snapshot();return !s?.turn&&!s?.apoio;},null,{timeout:30000});
   assert.equal(await page.locator('.sel-slot[data-seat="blue-2"] .sel-gema').getAttribute('data-apoio'),marcado);
   assert.equal(await page.locator('#sel-apoios').isVisible(),false);
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   tempo do apoio: a carta marcada vai com o jogador e a seleção segue até as equipes prontas');
  }
  console.log('PASS seleção v0.95.0–v0.99.1 (navegador): V numerado, Líderes, VS do autor, artes inteiras nas vagas (de perto) e saltando, troféus, BANNED, 30 s por vez, apoio inicial (marcar, levar, tempo esgotado), rostos na moldura, fonte do jogo, equipes prontas, trilha do menu e movimento reduzido.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
