// v0.89.0: tela de modos de jogo conforme a referência do autor — três painéis com arte, foco pelo mouse e pelas setas,
// recorte do paralelogramo, "Pular banimentos", saída animada e versão sem movimento.
// v1.0.0: CASUAL e RANKED no lugar de "Pular banimentos" (o Ranked bloqueado recusa o clique com aviso); sem o atalho da Loja.
// v0.89.1: sem mascotes voando; os extras entram às vezes no lugar dos personagens dos painéis (troca animada e sorteio).
// v0.89.2: sons de interação (passar, foco, caixa, troca e escolher), com o som do jogo ligado e desligado.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html';
const shots=process.env.SHOT||'';
async function newPage(browser,options={},init={}){
 const page=await browser.newPage({viewport:{width:1600,height:900},...options});
 await page.addInitScript(o=>Object.assign(window,o),{GOGHOS_MODOS_FIXO:true,...init});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error'&&!/\/favicon\.ico$/.test(m.location().url||''))errors.push(m.text());}); // o favicon do servidor de teste não é do jogo
 page.on('requestfailed',r=>errors.push('falhou: '+r.url()));
 return {page,errors};
}
const centro=async loc=>{const b=await loc.boundingBox();return [b.x+b.width/2,b.y+b.height/2];};
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  // 1) Conteúdo: três painéis com título e subtítulo da referência, todas as artes carregadas (sorteio desligado).
  {
   const {page,errors}=await newPage(browser);
   await page.goto(arena);
   await page.locator('.modos').waitFor({timeout:30000});
   await page.waitForTimeout(2400);
   const info=await page.evaluate(()=>({
    paineis:[...document.querySelectorAll('.modos .modo')].map(b=>({modo:b.dataset.modo,titulo:b.querySelector('.modo-titulo').textContent,sub:b.querySelector('.modo-sub').textContent,label:b.getAttribute('aria-label')})),
    imagens:[...document.querySelectorAll('.modos img')].map(i=>({src:i.getAttribute('src'),ok:i.complete&&i.naturalWidth>0})),
    espias:document.querySelectorAll('.modos .espia').length,
    estado:GoghosModos.estado(document),
    papel:document.querySelector('.modos').getAttribute('role'),
    caixa:document.querySelector('.modos').getBoundingClientRect().toJSON(),
   }));
   assert.deepEqual(info.paineis.map(p=>[p.modo,p.titulo,p.sub]),[
    ['solo','1 Jogador','Batalhe em uma arena sozinho vs bots!'],
    ['mesmo','2 Jogadores Coop','Você e seu amigo em uma equipe vs bots!'],
    ['separados','2 Jogadores VS','Desafie seu amigo em uma batalha!']]);
   assert(info.paineis.every(p=>p.label&&p.label.startsWith(p.titulo)),'cada painel tem nome acessível');
   assert.equal(info.papel,'dialog');
   assert.equal(info.espias,0,'sem mascotes voando');
   assert.deepEqual(info.estado,{solo:['mike'],mesmo:['sam','nully'],separados:['demonio-roxo','demonio-vermelho']},'personagens da referência em cena');
   assert.equal(info.imagens.length,2+3+5+23+1,'céu, fundos, personagens, os extras guardados nas vagas e o atalho do Ranking (v1.0.0: a Loja foi para o menu)');
   for(const i of info.imagens)assert(i.ok,'arte carregada: '+i.src);
   assert(Math.abs(info.caixa.width-1600)<2&&Math.abs(info.caixa.height-900)<2,'ocupa o palco inteiro');
   // O idle está rodando: personagens respiram, o céu e os fundos se movem, estrelas piscam.
   const anim=await page.evaluate(()=>document.getAnimations().map(a=>a.animationName).filter(Boolean));
   for(const n of ['modo-respira','modo-fundo','modos-ceu','modos-pisca'])assert(anim.includes(n),'animação '+n);
   if(shots)await page.screenshot({path:shots+'/modos.png'});

   // 2) Mouse: o painel em foco sobe e os outros escurecem.
   await page.mouse.move(...await centro(page.locator('.modo[data-modo="mesmo"]')));
   await page.waitForTimeout(700);
   const foco=await page.evaluate(()=>{const t=document.querySelector('.modos');const f=m=>getComputedStyle(t.querySelector('.modo[data-modo="'+m+'"]')).filter;
    return {foco:t.dataset.foco,mesmo:getComputedStyle(t.querySelector('.modo[data-modo="mesmo"]')).transform,solo:f('solo')};});
   assert.equal(foco.foco,'mesmo');
   assert.notEqual(foco.mesmo,'none','o painel em foco sobe');
   assert.match(foco.solo,/brightness\(0\.7\d*\)/,'os outros escurecem');
   if(shots)await page.screenshot({path:shots+'/modos-foco.png'});
   await page.mouse.move(800,880);await page.waitForTimeout(300);
   assert.equal(await page.evaluate(()=>document.querySelector('.modos').dataset.foco),undefined,'sem foco fora dos painéis');

   // 2b) Troca: um extra entra no lugar do personagem — quem sai afunda e some, quem entra sobe com estrelinhas.
   await page.evaluate(()=>GoghosModos.trocar(document,'solo',0,'unicorn'));
   await page.waitForTimeout(320);
   const meio=await page.evaluate(()=>{const v=document.querySelector('.modo[data-modo="solo"] .modo-vaga');const q=n=>v.querySelector('[data-quem="'+n+'"]');
    return {mike:q('mike').className+' '+q('mike').dataset.estado,unicorn:q('unicorn').className+' '+q('unicorn').dataset.estado,puf:document.querySelectorAll('.modo[data-modo="solo"] .modo-puf i').length};});
   assert.deepEqual(meio,{mike:'modo-quem sai dentro',unicorn:'modo-quem entra dentro',puf:12},'transição com os dois em cena e estrelinhas');
   if(shots)await page.screenshot({path:shots+'/modos-troca.png'});
   await page.waitForTimeout(1000);
   assert.deepEqual((await page.evaluate(()=>GoghosModos.estado(document))).solo,['unicorn']);
   assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('.modo[data-modo="solo"] [data-quem="mike"]')).visibility),'hidden','o Mike saiu de cena');
   // Vagas da esquerda: o extra entra espelhado, olhando para o parceiro; o personagem do painel volta com null.
   await page.evaluate(()=>{GoghosModos.trocar(document,'separados',0,'pedra',false);GoghosModos.trocar(document,'mesmo',0,'chama',false);});
   const esq=await page.evaluate(()=>({pedra:getComputedStyle(document.querySelector('.modo[data-modo="separados"] [data-quem="pedra"] img')).scale,
    chama:getComputedStyle(document.querySelector('.modo[data-modo="mesmo"] [data-quem="chama"] img')).animationName,estado:GoghosModos.estado(document)}));
   assert.equal(esq.pedra,'-1 1','espelhado');assert.equal(esq.chama,'modos-flutua','o Chama flutua');
   assert.deepEqual(esq.estado,{solo:['unicorn'],mesmo:['chama','nully'],separados:['pedra','demonio-vermelho']});
   if(shots)await page.screenshot({path:shots+'/modos-extras.png'});
   await page.evaluate(()=>{for(const [m,k] of [['solo',0],['mesmo',0],['separados',0]])GoghosModos.trocar(document,m,k,null,false);});
   assert.deepEqual(await page.evaluate(()=>GoghosModos.estado(document)),{solo:['mike'],mesmo:['sam','nully'],separados:['demonio-roxo','demonio-vermelho']},'todos de volta');

   // 3) Recorte: o canto do retângulo fora do paralelogramo não é painel.
   const recorte=await page.evaluate(()=>{const b=document.querySelector('.modo[data-modo="solo"]').getBoundingClientRect();
    const em=(x,y)=>document.elementFromPoint(x,y)?.closest('.modo')?.dataset.modo||null;
    return {foraCimaEsq:em(b.left+20,b.top+20),dentro:em(b.left+b.width/2,b.top+b.height/2),dentroBaixoEsq:em(b.left+20,b.bottom-8)};});
   assert.equal(recorte.foraCimaEsq,null,'canto superior esquerdo fora do recorte');
   assert.equal(recorte.dentro,'solo');assert.equal(recorte.dentroBaixoEsq,'solo');

   // 4) Teclado: setas passam o foco entre os painéis (e dão a volta).
   await page.locator('.modo[data-modo="solo"]').focus();
   await page.keyboard.press('ArrowRight');
   assert.equal(await page.evaluate(()=>document.activeElement.dataset.modo),'mesmo');
   await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowRight');
   assert.equal(await page.evaluate(()=>[document.activeElement.dataset.modo,document.querySelector('.modos').dataset.foco].join()),'solo,solo');
   await page.keyboard.press('ArrowLeft');
   assert.equal(await page.evaluate(()=>document.activeElement.dataset.modo),'separados');
   assert.equal(await page.evaluate(()=>getComputedStyle(document.activeElement).outlineStyle),'none','sem retângulo de foco do navegador');

   // 5) Fila e escolha: Casual marcado (conta nova: Ranked bloqueado), clarão e estrelas, e a tela sai sozinha.
   await page.locator('.modos-fila-op[data-fila="casual"]').click();
   assert.equal(await page.locator('.modos-fila-op[data-fila="casual"]').getAttribute('aria-checked'),'true');
   assert.equal(await page.locator('#sel-sem-bans').count(),0,'"Pular banimentos" saiu');
   await page.locator('.modo[data-modo="solo"]').click();
   const logo=await page.evaluate(()=>({mode:GoghosSelecaoTela.snapshot().mode,bans:GoghosSelecaoTela.snapshot().bans.length,turn:GoghosSelecaoTela.snapshot().turn.type,
    saindo:document.querySelector('.modos')?.classList.contains('saindo'),escolhido:!!document.querySelector('.modo.escolhido[data-modo="solo"]'),faiscas:document.querySelectorAll('.modos-faiscas i').length}));
   assert.deepEqual(logo,{mode:'solo',bans:0,turn:'pick',saindo:true,escolhido:true,faiscas:18});
   if(shots)await page.screenshot({path:shots+'/modos-escolha.png'});
   await page.waitForFunction(()=>!document.querySelector('.modos'),null,{timeout:3000});
   assert.equal(await page.locator('.sel-pick').first().isVisible(),true,'a seleção aparece');
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   painéis da referência, troca animada pelos extras (espelhados à esquerda, Chama flutuando), foco pelo mouse e setas, recorte, Casual e saída animada');
  }
  // 5a) Sons: nada antes do primeiro clique (o navegador não deixa); depois, cada interação toca o seu som e o sinal
  // chega à saída. Com o som do jogo desligado, nada toca.
  for(const mudo of [false,true]){
   const {page,errors}=await newPage(browser);
   if(mudo)await page.addInitScript(()=>localStorage.setItem('goghos.presentation.v1',JSON.stringify({muted:true,volume:.38})));
   await page.goto(arena);
   await page.locator('.modos').waitFor({timeout:30000});await page.waitForTimeout(1600);
   const sons=()=>page.evaluate(()=>GoghosModosSons.estado().tocados);
   const pico=async()=>{let m=0;for(let i=0;i<10;i++){await page.waitForTimeout(20);m=Math.max(m,await page.evaluate(()=>GoghosModosSons.pico()));}return m;};
   await page.mouse.move(...await centro(page.locator('.modo[data-modo="solo"]')));await page.waitForTimeout(150);
   assert.deepEqual(await sons(),[],'antes do primeiro clique, silêncio');
   await page.mouse.click(800,885);   // clique fora dos painéis libera o áudio
   const picos={};
   await page.mouse.move(...await centro(page.locator('.modo[data-modo="mesmo"]')));picos.passar=await pico();
   await page.locator('.modo[data-modo="mesmo"]').focus();await page.keyboard.press('ArrowRight');await page.waitForTimeout(100);
   await page.mouse.move(110,805);await page.waitForTimeout(120);
   // v1.0.0: Ranked bloqueado (recusa com o som da caixa) e Casual (marca).
   await page.mouse.move(...await centro(page.locator('.modos-fila-op[data-fila="casual"]')));await page.waitForTimeout(120);
   await page.locator('.modos-fila-op[data-fila="ranked"]').click({force:true});await page.waitForTimeout(120);
   await page.locator('.modos-fila-op[data-fila="casual"]').click();await page.waitForTimeout(120);
   await page.evaluate(()=>GoghosModos.trocar(document,'separados',1,'eletric'));await page.waitForTimeout(450);picos.troca=await pico();
   await page.locator('.modo[data-modo="separados"]').click();picos.escolher=await pico();
   const tocados=await sons();
   if(mudo){assert.deepEqual(tocados,[],'com o som do jogo desligado, nada toca');}
   else{
    for(const n of ['passar','foco','passar-caixa','caixa','troca','escolher'])assert(tocados.includes(n),'som '+n+': '+tocados);
    assert.equal(tocados.filter(n=>n==='caixa').length,2,'Ranked recusado e Casual marcado');
    assert(picos.passar>.01&&picos.escolher>.05,'o sinal chega à saída: '+JSON.stringify(picos));
    assert.equal(await page.evaluate(()=>GoghosModosSons.estado().contexto),'running');
   }
   assert.deepEqual(errors,[]);await page.close();
   console.log(mudo?'ok   sons com o som do jogo desligado: nenhum':'ok   sons: silêncio antes do primeiro clique; depois passar, foco, caixa (marcar e desmarcar), troca e escolher, com sinal na saída (pico '+picos.escolher.toFixed(2)+' ao escolher)');
  }
  // 5b) Sorteio (esperas encurtadas): os extras entram e saem sozinhos, no máximo dois em cena, nenhum repetido,
  // e o painel em foco não troca.
  {
   const {page,errors}=await newPage(browser,{},{GOGHOS_MODOS_FIXO:false,GOGHOS_MODOS_RITMO:250});
   await page.goto(arena);
   await page.locator('.modos').waitFor({timeout:30000});
   const visto=await page.evaluate(()=>new Promise(fim=>{const vistos=new Set(),trocas=[];let ultimo='',max=0,repetido=false;
    const t0=Date.now();const passo=()=>{const e=GoghosModos.estado(document);const extras=Object.values(e).flat().filter(n=>GoghosModos.EXTRAS.includes(n));
     extras.forEach(n=>vistos.add(n));max=Math.max(max,extras.length);if(new Set(extras).size!==extras.length)repetido=true;
     const k=JSON.stringify(e);if(k!==ultimo){trocas.push(k);ultimo=k;}
     if(Date.now()-t0<9000)setTimeout(passo,60);else fim({vistos:[...vistos],trocas:trocas.length,max,repetido});};passo();}));
   assert(visto.vistos.length>=2,'extras entraram: '+visto.vistos);
   assert(visto.trocas>=4,'trocas sozinhas: '+visto.trocas);
   assert(visto.max<=2,'no máximo dois extras em cena');
   assert.equal(visto.repetido,false,'o mesmo extra não aparece em dois lugares');
   await page.mouse.move(...await centro(page.locator('.modo[data-modo="separados"]')));
   await page.waitForTimeout(1200);
   const antes=(await page.evaluate(()=>GoghosModos.estado(document))).separados;
   await page.waitForTimeout(2500);
   assert.deepEqual((await page.evaluate(()=>GoghosModos.estado(document))).separados,antes,'o painel em foco não troca');
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   sorteio: '+visto.vistos.length+' extras diferentes em '+visto.trocas+' trocas, no máximo dois em cena, sem repetir e sem trocar o painel em foco');
  }
  // 6) Telas menores: o palco escala junto (1280 × 720) e a escolha funciona; sem movimento, a tela some na hora.
  {
   const {page,errors}=await newPage(browser,{viewport:{width:1280,height:720},reducedMotion:'reduce'},{GOGHOS_MODOS_FIXO:false,GOGHOS_MODOS_RITMO:200});
   await page.goto(arena);
   await page.locator('.modos').waitFor({timeout:30000});
   const caixa=await page.locator('.modos').boundingBox();
   assert(Math.abs(caixa.width-1280)<3&&Math.abs(caixa.height-720)<3,'palco escalado: '+JSON.stringify(caixa));
   const anim=await page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running'&&/^modo/.test(a.animationName||'')).length);
   assert.equal(anim,0,'sem animações com movimento reduzido');
   const e1=await page.evaluate(()=>JSON.stringify(GoghosModos.estado(document)));await page.waitForTimeout(1500);
   assert.equal(await page.evaluate(()=>JSON.stringify(GoghosModos.estado(document))),e1,'sem trocas sozinhas com movimento reduzido');
   await page.evaluate(()=>GoghosModos.trocar(document,'solo',0,'eletric'));
   assert.equal((await page.evaluate(()=>GoghosModos.estado(document))).solo[0],'eletric','troca na hora, sem animação');
   // Enter no painel em foco escolhe (botão de verdade).
   await page.locator('.modo[data-modo="separados"]').focus();
   await page.keyboard.press('Enter');
   assert.equal(await page.evaluate(()=>!document.querySelector('.modos')),true,'some na hora');
   assert.equal(await page.evaluate(()=>GoghosSelecaoTela.snapshot().mode),'separados');
   if(shots)await page.screenshot({path:shots+'/modos-720.png'});
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   1280 × 720 escala o palco; com movimento reduzido, sem animações nem trocas sozinhas; Enter escolhe e a tela sai na hora');
  }
  console.log('PASS tela de modos (v0.89.2): referência do autor, extras no lugar dos personagens, sons, interações, idle, teclado, recorte e movimento reduzido.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
