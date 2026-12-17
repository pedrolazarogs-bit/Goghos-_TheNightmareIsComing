// v1.10.0: efeitos novos do DD-X na arena e o Dabby Edy "Em breve".
//  · Fish e Cardume do ddx-efeitos.js (do autor) com o dano real de cada peixada, o close do olhar lido da carta SVG,
//    a reação de dano (gelatina) e a derrota (o disco voador), sem erros na página.
//  · Dabby Edy na grade da seleção (selo EM BREVE e ficha ao apontar, sem ser escolha), na Loja e no DECK (ficha sem preço
//    e sem botão de compra).
// Uso: ARENA_URL=http://127.0.0.1:8301/arena-batalha.html [SHOTS=/pasta] node scripts/check-v1100-browser.js
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,lista,contaCompleta}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8301/arena-batalha.html';
const shots=process.env.SHOTS||'';
const shot=(page,nome)=>shots?page.screenshot({path:shots+'/'+nome+'.png'}):null;
function patch(lineup,setup=''){
 return `
;(()=>{const m=window.GoghosBattleLab,idx=n=>m.roster.indexOf(n);
window.GoghosBattleLab={...m,start(s,now){const r=m.start(s,now,{blue:${JSON.stringify(lineup.blue)}.map(idx),red:${JSON.stringify(lineup.red)}.map(idx),player:'blue-0'});
 if(r&&s.phase==='active'){s.cursor=s.order.indexOf('blue-0');s.blockedTurn='';for(const c of s.cards){c.status=[];}${setup}}return r;}};})();`;
}
const erros=page=>{const e=[];page.on('pageerror',x=>e.push(String(x)));page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))e.push(m.text());});return e;};
async function abrirArena(browser,lineup,setup){
 const page=await browser.newPage({viewport:{width:1600,height:900}});
 const errors=erros(page);
 await page.route(/\/js\/penxy\/battle\.js(\?|$)/,async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text())+patch(lineup,setup)});});
 // Espiões: o que a arena manda para o DdxFX e o que chega no efeito do autor (Efeitos.ddx).
 await page.addInitScript(()=>{window.CHAMADAS=[];addEventListener('DOMContentLoaded',()=>{
  const limpo=o=>JSON.parse(JSON.stringify(o||{},(k,v)=>typeof v==='function'?undefined:v));
  const spy=(obj,key,tag)=>{const f=obj[key];obj[key]=function(a,b,o){window.CHAMADAS.push({tag,o:limpo(o)});return f.apply(this,arguments);};};
  spy(DdxFX,'attack','fish');spy(DdxFX,'cardume','cardume');spy(Efeitos.ddx,'ataque','ddx-ataque');spy(Efeitos.ddx,'cardume','ddx-cardume');
 });});
 await page.goto(lista(arena));
 await page.getByRole('button',{name:'Iniciar batalha'}).click();
 await page.waitForFunction(()=>window.GoghosBattle?.snapshot().phase==='active'&&!document.querySelector('#recarga.visivel'));
 await page.waitForFunction(()=>!GoghosBattle.snapshot().busy,null,{timeout:30000});
 await page.waitForTimeout(500);
 return {page,errors};
}
const snap=page=>page.evaluate(()=>GoghosBattle.snapshot());
const hp=async(page,id)=>(await snap(page)).cards.find(c=>c.id===id).hp;
const chamada=(page,tag)=>page.evaluate(t=>window.CHAMADAS.find(c=>c.tag===t),tag);
async function settle(page,tag){
 await page.waitForFunction(t=>window.CHAMADAS.some(c=>c.tag===t),tag,{timeout:15000});
 await page.waitForFunction(()=>!GoghosBattle.snapshot().busy||GoghosBattle.snapshot().cursor!==GoghosBattle.snapshot().order.indexOf('blue-0'),null,{timeout:20000});
}
const alvo=(page,id)=>page.locator('[data-battle-card="'+id+'"] .card-hit').click({force:true});
async function menu(browser){
 const page=await browser.newPage({viewport:{width:1920,height:1080}});
 const errors=erros(page);
 await page.addInitScript(()=>{try{if(!sessionStorage.getItem('limpo')){localStorage.clear();sessionStorage.setItem('limpo','1');}}catch{}});
 await page.goto(new URL('index.html?menu=1',arena).href);
 await page.locator('[data-act="shell-start"]:enabled').waitFor({timeout:30000});
 await page.click('[data-act="shell-start"]');
 await page.waitForFunction(()=>GOGHOS.IntroPresenter.getDebugState().phase==='title-ready',null,{timeout:30000});
 await page.keyboard.press('Enter');
 await page.waitForFunction(()=>!GOGHOS.IntroPresenter.isActive(),null,{timeout:15000});
 await page.locator('button.cosmos-shop').waitFor();
 return {page,errors};
}

(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  const lineup={blue:['DD-X','Elish','Zuri','Mike'],red:['Petra','Endrik','Chama','Eletric']};
  // Vida alta no time vermelho: o Cardume entra com os 4 peixes (ninguém cai no meio da série).
  const tanque="s.cards.forEach(c=>{if(c.team==='red'){c.role='Destroyer';c.hp=c.maxHp=900;}});";
  // 1) Fish: duas peixadas, cada uma com o dano real.
  {
   const {page,errors}=await abrirArena(browser,lineup,tanque);
   const antes=await hp(page,'red-0');
   await alvo(page,'red-0');await page.locator('.tc-atk').click();
   await page.waitForTimeout(1300);await shot(page,'ddx-fish-peixada');
   await settle(page,'fish');
   await page.waitForFunction(b=>GoghosBattle.snapshot().cards.find(c=>c.id==='red-0').hp<b,antes,{timeout:15000});
   const c=await chamada(page,'fish'),e=await chamada(page,'ddx-ataque'),dealt=antes-await hp(page,'red-0');
   assert.equal(c.o.hits,2,'duas peixadas');
   assert.equal(c.o.damages.reduce((a,b)=>a+(b||0),0),dealt,'os números somam o dano real');
   assert.deepEqual(e.o.danos,c.o.damages,'o efeito do autor recebe o dano de cada peixada');
   assert.equal(e.o.golpes,2);
   // O turno passa no impacto; a volta do DD-X termina quando a ação acaba.
   await page.waitForFunction(()=>!GoghosBattle.snapshot().busy,null,{timeout:30000});
   assert.equal(await page.locator('[data-battle-card="blue-0"]').evaluate(b=>b.style.translate+b.style.rotate+b.style.scale),'','o DD-X volta ao lugar');
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   DD-X · Fish: '+c.o.damages.join(' + ')+' = '+dealt);
  }
  // 2) Cardume: quatro peixes e o redemoinho.
  {
   const {page,errors}=await abrirArena(browser,lineup,tanque);
   const antes=await hp(page,'red-0');
   await alvo(page,'red-0');await page.locator('.tc-ability').click();
   const opcao=page.getByRole('button',{name:/Cardume em Petra/});if(await opcao.count().catch(()=>0))await opcao.first().click().catch(()=>{});
   await page.waitForTimeout(2700);await shot(page,'ddx-cardume-redemoinho');
   await settle(page,'cardume');
   await page.waitForFunction(b=>GoghosBattle.snapshot().cards.find(c=>c.id==='red-0').hp<b,antes,{timeout:15000});
   const c=await chamada(page,'cardume'),e=await chamada(page,'ddx-cardume'),dealt=antes-await hp(page,'red-0');
   assert.equal(c.o.hits,4,'quatro peixes');
   assert.equal(c.o.damages.reduce((a,b)=>a+(b||0),0),dealt,'os números somam o dano real');
   assert.deepEqual(e.o.danos,c.o.damages);assert.equal(e.o.golpes,4);
   // 3) O DD-X apanha (gelatina) e cai (o disco voador o leva), lendo a moldura da carta SVG.
   await page.waitForFunction(()=>!GoghosBattle.snapshot().busy,null,{timeout:30000});
   await page.evaluate(()=>GoghosBattle.pause?.());
   const dd=await page.locator('[data-battle-card="blue-0"]').elementHandle();
   const dano=page.evaluate(el=>Efeitos.ddx.dano(el,120,{som:false}),dd);
   await page.waitForTimeout(260);await shot(page,'ddx-dano-gelatina');
   assert.deepEqual(await dano,{dano:120});
   const derrota=page.evaluate(el=>Efeitos.ddx.derrota(el,{som:false,esconder:false}),dd);
   await page.waitForTimeout(1450);await shot(page,'ddx-derrota-disco');
   assert.deepEqual(await derrota,{escondida:false});
   assert.equal(await dd.evaluate(b=>b.style.translate+b.style.rotate+b.style.scale+b.style.opacity),'','a carta volta inteira depois do efeito');
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   DD-X · Cardume: '+c.o.damages.join(' + ')+' = '+dealt+' · dano (gelatina) e derrota (disco) sem erros');
  }
  // 4) Seleção: a faixa EM BREVE fecha a grade e mostra a ficha do Dabby Edy ao apontar, sem ser escolha.
  // v1.12.0: o Dabby entrou no baralho da arena (só Multiplayer local): no 1 Jogador ele é a última faixa da grade, com o
  // selo EM BREVE (status 'soon'), e não a faixa separada da v1.10.0.
  {
   const page=await browser.newPage({viewport:{width:1600,height:900}});
   const errors=erros(page);
   await contaCompleta(page);
   await page.goto(arena);
   await page.locator('#selecao').waitFor();
   const solo=page.locator('.sel-modo [data-modo="solo"]');if(await solo.count()&&await solo.isVisible())await solo.click();
   await page.locator('.sel-grid .sel-pick').first().waitFor();
   assert.equal(await page.locator('.sel-grid .sel-breve').count(),0,'sem a faixa separada');
   const breve=page.locator('.sel-grid .sel-pick[data-status="soon"]');
   assert.equal(await breve.count(),1,'uma faixa Em breve');
   assert.equal(await breve.getAttribute('data-index'),'31','a última da grade');
   assert.match(await breve.getAttribute('aria-label'),/^Dabby Edy, em breve/);
   assert.match(await breve.locator('.sel-stamp').textContent(),/EM BREVE/);
   const picks=await page.locator('.sel-grid .sel-pick').count();
   await page.waitForTimeout(1600);
   await breve.hover();
   const info=page.locator('#sel-info');await info.waitFor({state:'visible'});
   const texto=await info.textContent();
   for(const t of ['Dabby Edy','Suporte · VODU','350','50','7','1','80%','Em breve'])assert(texto.includes(t),'ficha: '+t);
   await page.waitForTimeout(300);await shot(page,'selecao-em-breve');
   await breve.evaluate(el=>el.click());
   assert.equal(await page.locator('.sel-pick.is-selected').count(),0,'clicar não escolhe');
   await page.mouse.move(5,5);await page.waitForTimeout(200);
   assert.equal(await info.isHidden(),true,'a ficha some ao sair');
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   Seleção: faixa EM BREVE do Dabby Edy no fim dos '+picks+' personagens, com a ficha ao apontar');
  }
  // 5) Loja e DECK: ficha do Dabby Edy sem preço e sem compra.
  {
   const {page,errors}=await menu(browser);
   await page.click('button.cosmos-shop');
   const loja=page.locator('.loja[role=dialog]').first();await loja.waitFor();
   await page.locator('#loja-aba-personagens').click();
   const tile=page.locator('.loja-heroi.em-breve[data-nome="Dabby Edy"]');await tile.waitFor();
   assert.equal(await tile.locator('.heroi-preco').textContent(),'EM BREVE');
   await tile.click();await page.waitForTimeout(700);
   const ficha=page.locator('#loja-painel-personagens .loja-ficha');
   assert.equal(await ficha.locator('.ficha-raridade').textContent(),'Em breve');
   assert.equal(await ficha.locator('.ficha-nome').textContent(),'Dabby Edy');
   assert.deepEqual(await ficha.locator('.ficha-stats b').allTextContents(),['350','50','7','1'],'PV, ATQ, VEL e Fôlego da carta');
   assert.equal(await ficha.locator('.ficha-comprar').isHidden(),true,'sem botão de compra');
   assert.match(await ficha.locator('.ficha-motivo').textContent(),/Em breve.*não está à venda nem nos Boosters/);
   const moedas=await page.evaluate(()=>GoghosConta.perfil().coins);
   await tile.scrollIntoViewIfNeeded();await shot(page,'loja-em-breve');
   // Filtro de raridade esconde a faixa; ao voltar para outro personagem a compra reaparece.
   await page.locator('[data-filtro-r]:not([data-filtro-r=""])').first().click();assert.equal(await tile.isHidden(),true);
   await page.locator('[data-filtro-r=""]').click();
   await page.locator('.loja-heroi:not(.em-breve)').first().click();await page.waitForTimeout(300);
   assert.equal(await ficha.locator('.ficha-comprar').isVisible(),true,'a compra volta para os outros');
   assert.equal(await page.evaluate(()=>GoghosConta.perfil().coins),moedas,'nada foi cobrado');
   assert.equal(await page.evaluate(()=>GoghosConta.possui(GoghosConta.perfil(),'Dabby Edy')),false);
   await page.locator('.loja-voltar').first().click();await loja.waitFor({state:'detached'}).catch(()=>{});
   await page.click('button.cosmos-personagens');
   const deck=page.locator('.deck[role=dialog]');await deck.waitFor();
   const t2=page.locator('.deck-grade .loja-heroi.em-breve[data-nome="Dabby Edy"]');await t2.waitFor();
   await t2.click();await page.waitForTimeout(700);
   const f2=page.locator('#deck-painel-personagens .deck-ficha');
   assert.equal(await f2.locator('.ficha-raridade').textContent(),'Em breve');
   assert.deepEqual(await f2.locator('.ficha-stats b').allTextContents(),['350','50','7','1']);
   assert.match(await f2.locator('.deck-tributos').textContent(),/THUZI.*Bom contra oponentes com alto HP.*Average/s);
   assert.equal(await f2.locator('.deck-loja').isHidden(),true,'sem atalho para a Loja');
   assert.match(await page.locator('.deck-contagem').textContent(),/\/ 30 liberados|\/ \d+ liberados/);
   await shot(page,'deck-em-breve');
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   Loja e DECK: ficha do Dabby Edy (350 PV · 50 ATQ · VEL 7 · Fôlego 1), sem preço e sem compra');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
