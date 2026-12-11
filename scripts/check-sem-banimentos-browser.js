// v0.84.0: seleção sem banimentos. v1.0.0: Casual (padrão, sem banimentos) e Ranked (só os Líderes banem, 2 cada), pela
// interface: a escolha na tela de modos, o Ranked bloqueado com o progresso dos requisitos, o cadeado dos personagens
// fora da coleção, ?banimentos=0 e ?fila=ranked conferidos na lógica.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,acelerarSelecao,concluirSelecao,contaCompleta}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html';
const shots=process.env.SHOT||'';
const com=q=>arena+(arena.includes('?')?'&':'?')+q;
async function newPage(browser){
 const page=await browser.newPage({viewport:{width:1600,height:900}});
 await page.addInitScript(()=>{window.GOGHOS_MODOS_FIXO=true;});   // painéis parados (os cliques não esperam a flutuação)
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text());});
 return {page,errors};
}
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  // 1) Conta nova: Casual marcado; Ranked visível, com cadeado e o progresso (0/1.200 troféus, 3/7 personagens).
  {
   const {page,errors}=await newPage(browser);
   await page.goto(arena);
   await page.locator('.sel-modo').waitFor();
   assert.equal(await page.locator('#sel-sem-bans').count(),0,'"Pular banimentos" deu lugar a Casual e Ranked');
   const casual=page.locator('.modos-fila-op[data-fila="casual"]'),ranked=page.locator('.modos-fila-op[data-fila="ranked"]');
   assert.equal(await casual.getAttribute('aria-checked'),'true','Casual por padrão');
   assert.equal(await ranked.getAttribute('aria-disabled'),'true','Ranked bloqueado');
   assert(await ranked.isVisible(),'Ranked visível');
   const req=await ranked.locator('.modos-fila-req').textContent();
   assert.match(req,/Troféus: 0\/1\.?200/);assert.match(req,/Personagens desbloqueados: 3\/7/);
   await ranked.click({force:true});   // aria-disabled: o Playwright não clica sem force
   assert.equal(await ranked.getAttribute('aria-checked'),'false','não dá para marcar o Ranked bloqueado');
   assert.match(await page.locator('.modos-fila-aviso').textContent(),/^Ranked bloqueado: falta/);
   if(shots)await page.screenshot({path:shots+'/fila-bloqueada.png'});
   await page.locator('.sel-modo [data-modo="solo"]').click();
   const s=await page.evaluate(()=>GoghosSelecaoTela.snapshot());
   assert.equal(s.fila,'casual');assert.equal(s.turn.type,'pick');assert.equal(s.bans.length,0);
   assert.match(await page.locator('#sel-phase').textContent(),/^CASUAL · ESCOLHA 1\/8/);
   for(const name of ['Zeneerian','Zédia'])assert.equal(await page.locator('.sel-pick[aria-label^="'+name+', deus"]').count(),1,name+' marcado como deus');
   // Personagens fora da coleção: visíveis, com cadeado, sem poder escolher.
   assert.equal(await page.locator('.sel-pick.is-locked').count(),26,'29 da coleção menos os 3 iniciais');
   const sam=page.locator('.sel-pick[aria-label^="Sam, bloqueado"]');
   assert.equal(await sam.count(),1);assert.equal(await sam.locator('.sel-stamp').textContent(),'BLOQUEADO');
   assert.equal(await page.locator('.sel-pick.is-locked.is-selectable').count(),0,'bloqueado nunca é escolhível');
   assert.equal(await page.locator('.sel-pick[data-status="ban"]').count(),0);
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   conta nova: Casual padrão; Ranked visível com cadeado e progresso; 26 personagens com cadeado; escolhas sem banimentos');
  }
  // 2) Casual pelo endereço, até a batalha: oito escolhas, nenhum banido, só personagens da coleção.
  {
   const {page,errors}=await newPage(browser);
   await acelerarSelecao(page);
   await page.goto(com('jogadores=1&banimentos=0'));
   const r=await concluirSelecao(page,{personagem:['Mike','Stally','Elish']});
   assert.deepEqual(r.bans,[],'sem banidos');assert.equal(r.fila,'casual');
   const b=await page.evaluate(()=>GoghosBattle.snapshot());
   assert.equal(b.cards.length,8);assert.equal(b.fila,'casual');
   const escolha=r.history.find(h=>h.seat==='blue-2').name;
   assert(['Mike','Stally','Elish'].includes(escolha),'quem joga só escolhe da coleção');
   assert.equal(b.cards.find(c=>c.id==='blue-2').name,escolha,'o jogador joga com o que escolheu');
   assert(!b.cards.some(c=>['Zeneerian','Zédia'].includes(c.name)),'Zeneerian e Zédia fora da partida');
   assert(!b.events.some(e=>/^Banidos:/.test(e.text)),'nenhum banido no registro');
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   ?banimentos=0: oito escolhas da coleção e batalha sem banidos');
  }
  // 2b) v1.0.1 · Casual: quem joga pode escolher um personagem que outro lugar já escolheu. Com o jogador escolhendo por
  // último, os bots (contas novas: Mike, Stally e Elish) já pegaram personagens da coleção dele.
  {
   const {page,errors}=await newPage(browser);
   const blue=['blue-0','blue-1','blue-3','blue-2'],red=['red-0','red-1','red-2','red-3'],F=['F','O','O','F','F','O','O','F'];
   const k={F:0,O:0},q={F:blue,O:red},picks=F.map(t=>({type:'pick',seat:q[t][k[t]++]}));
   const ordem=[...['O','F','O','F','O','F','O','F'].map((t,i)=>({type:'ban',seat:(t==='F'?blue:red)[Math.floor(i/2)]})),...picks];
   await acelerarSelecao(page,{pensar:30,ordem});
   await page.goto(com('jogadores=1&banimentos=0'));
   await page.waitForFunction(()=>GoghosSelecaoTela.snapshot()?.turn?.seat.controller==='player',null,{timeout:30000});
   const repetiveis=await page.locator('.sel-pick[data-status="pick"].is-selectable').evaluateAll(b=>b.map(x=>x.getAttribute('aria-label').split(',')[0]));
   assert(repetiveis.length>0,'algum personagem já escolhido continua escolhível');
   assert(repetiveis.every(n=>['Mike','Stally','Elish'].includes(n)),'só da coleção: '+repetiveis);
   const alvo=page.locator('.sel-pick[data-status="pick"].is-selectable').first(),nome=repetiveis[0];
   assert.match(await alvo.getAttribute('aria-label'),/ainda pode ser escolhido por você/);
   await alvo.click();
   assert.equal(await page.evaluate(()=>GoghosSelecaoTela.snapshot().selected),Number(await alvo.getAttribute('data-index')));
   await page.locator('#sel-confirm').click();
   await concluirSelecao(page);
   const b=await page.evaluate(()=>GoghosBattle.snapshot());
   assert.equal(b.cards.find(c=>c.id==='blue-2').name,nome,'o jogador joga com o repetido');
   assert(b.cards.filter(c=>c.name===nome).length>=2,nome+' aparece mais de uma vez na partida');
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   Casual: quem joga escolhe um personagem já escolhido ('+nome+') e a batalha começa com ele repetido');
  }
  // 3) ?fila=ranked sem os requisitos: a seleção é Casual (conferido na lógica, não só na tela).
  {
   const {page}=await newPage(browser);
   await acelerarSelecao(page);
   await page.goto(com('jogadores=1&fila=ranked'));
   await page.locator('#selecao').waitFor();
   const s=await page.evaluate(()=>GoghosSelecaoTela.snapshot());
   assert.equal(s.fila,'casual');assert.equal(s.turn.type,'pick');
   await page.close();
   console.log('ok   ?fila=ranked sem os requisitos: Casual');
  }
  // 4) Conta elegível (1.800 troféus, coleção completa): Ranked liberado; só os Líderes banem, 2 cada, sem repetir.
  {
   const {page,errors}=await newPage(browser);
   await contaCompleta(page,{ranked:true});
   await page.goto(arena);
   await page.locator('.sel-modo').waitFor();
   const ranked=page.locator('.modos-fila-op[data-fila="ranked"]');
   assert.equal(await ranked.getAttribute('aria-disabled'),null,'Ranked liberado');
   await ranked.click();assert.equal(await ranked.getAttribute('aria-checked'),'true');
   if(shots)await page.screenshot({path:shots+'/fila-ranked.png'});
   await page.locator('.sel-modo [data-modo="solo"]').click();
   const s=await page.evaluate(()=>GoghosSelecaoTela.snapshot());
   assert.equal(s.fila,'ranked');assert.equal(s.turn.type,'ban');assert(s.turn.seat.leader,'o Líder bane');
   assert.match(await page.locator('#sel-phase').textContent(),/^RANKED · BANIMENTO DO LÍDER 1\/4/);
   await page.evaluate(()=>{window.GOGHOS_SELECAO_TESTE={pensar:40};});
   // v1.0.1: no Ranked, um personagem já escolhido não pode ser escolhido de novo.
   await page.waitForFunction(()=>{const t=GoghosSelecaoTela.snapshot()?.turn;return t?.type==='pick'&&t.seat.controller==='player';},null,{timeout:60000});
   assert.equal(await page.locator('.sel-pick[data-status="pick"].is-selectable').count(),0,'Ranked: já escolhido não é escolhível');
   const r=await concluirSelecao(page,{personagem:['Chama','Sam','Linix','Elish']});
   assert.equal(new Set(Object.values(r.picks)).size,8,'Ranked: oito personagens diferentes');
   assert.equal(r.bans.length,4,'4 banimentos');
   assert.deepEqual(r.bans.map(b=>b.seat).sort(),['blue-0','blue-0','red-0','red-0'],'2 por Líder');
   assert.equal(new Set(r.bans.map(b=>b.index)).size,4,'sem repetir');
   const b=await page.evaluate(()=>GoghosBattle.snapshot());
   assert.equal(b.fila,'ranked');assert(b.events.some(e=>/^Banidos:/.test(e.text)),'banidos no registro');
   const banidos=r.bans.map(x=>x.index);
   assert(!b.cards.some(c=>banidos.includes(c.art)),'banido não entra');
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   Ranked: liberado com os requisitos, 4 banimentos só dos Líderes (2 cada), sem repetir, até a batalha');
  }
  console.log('PASS Casual e Ranked: Casual sem banimentos e com repetição para quem joga, Ranked bloqueado com progresso e liberado com os requisitos (só os Líderes banem, 2 cada), cadeado na grade.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
