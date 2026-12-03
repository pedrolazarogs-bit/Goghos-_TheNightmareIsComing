// v0.89.0: tela de modos de jogo conforme a referência do autor — três painéis com arte, mascotes, foco pelo mouse e
// pelas setas, recorte do paralelogramo, "Pular banimentos", saída animada e versão sem movimento.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html';
const shots=process.env.SHOT||'';
async function newPage(browser,options={}){
 const page=await browser.newPage({viewport:{width:1600,height:900},...options});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 page.on('requestfailed',r=>errors.push('falhou: '+r.url()));
 return {page,errors};
}
const centro=async loc=>{const b=await loc.boundingBox();return [b.x+b.width/2,b.y+b.height/2];};
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  // 1) Conteúdo: três painéis com título e subtítulo da referência, todas as artes carregadas, mascotes atrás.
  {
   const {page,errors}=await newPage(browser);
   await page.goto(arena);
   await page.locator('.modos').waitFor({timeout:30000});
   await page.waitForTimeout(2400);
   const info=await page.evaluate(()=>({
    paineis:[...document.querySelectorAll('.modos .modo')].map(b=>({modo:b.dataset.modo,titulo:b.querySelector('.modo-titulo').textContent,sub:b.querySelector('.modo-sub').textContent,label:b.getAttribute('aria-label')})),
    imagens:[...document.querySelectorAll('.modos img')].map(i=>({src:i.getAttribute('src'),ok:i.complete&&i.naturalWidth>0})),
    espias:document.querySelectorAll('.modos .espia').length,
    papel:document.querySelector('.modos').getAttribute('role'),
    caixa:document.querySelector('.modos').getBoundingClientRect().toJSON(),
   }));
   assert.deepEqual(info.paineis.map(p=>[p.modo,p.titulo,p.sub]),[
    ['solo','1 Jogador','Batalhe em uma arena sozinho vs bots!'],
    ['mesmo','2 Jogadores Coop','Você e seu amigo em uma equipe vs bots!'],
    ['separados','2 Jogadores VS','Desafie seu amigo em uma batalha!']]);
   assert(info.paineis.every(p=>p.label&&p.label.startsWith(p.titulo)),'cada painel tem nome acessível');
   assert.equal(info.papel,'dialog');
   assert.equal(info.espias,5,'cinco mascotes');
   assert.equal(info.imagens.length,15,'artes de fundo, personagens e mascotes');
   for(const i of info.imagens)assert(i.ok,'arte carregada: '+i.src);
   assert(Math.abs(info.caixa.width-1600)<2&&Math.abs(info.caixa.height-900)<2,'ocupa o palco inteiro');
   // O idle está rodando: personagens respiram, fundo e mascotes se movem.
   const anim=await page.evaluate(()=>document.getAnimations().map(a=>a.animationName).filter(Boolean));
   for(const n of ['modo-respira','modos-balanca','modos-ceu','modos-pisca'])assert(anim.includes(n),'animação '+n);
   if(shots)await page.screenshot({path:shots+'/modos.png'});

   // 2) Mouse: o painel em foco sobe e os outros escurecem; o mascote do painel aparece mais.
   await page.mouse.move(...await centro(page.locator('.modo[data-modo="mesmo"]')));
   await page.waitForTimeout(700);
   const foco=await page.evaluate(()=>{const t=document.querySelector('.modos');const f=m=>getComputedStyle(t.querySelector('.modo[data-modo="'+m+'"]')).filter;
    const e=m=>getComputedStyle(t.querySelector('.espia[data-de="'+m+'"]')).translate;
    return {foco:t.dataset.foco,mesmo:getComputedStyle(t.querySelector('.modo[data-modo="mesmo"]')).transform,solo:f('solo'),espiaMesmo:e('mesmo'),espiaSolo:e('solo')};});
   assert.equal(foco.foco,'mesmo');
   assert.notEqual(foco.mesmo,'none','o painel em foco sobe');
   assert.match(foco.solo,/brightness\(0\.7\)/,'os outros escurecem');
   assert.match(foco.espiaMesmo,/-24px/,'o Unicorn sobe');
   assert.match(foco.espiaSolo,/26px/,'o Eletric desce');
   if(shots)await page.screenshot({path:shots+'/modos-foco.png'});
   await page.mouse.move(800,880);await page.waitForTimeout(300);
   assert.equal(await page.evaluate(()=>document.querySelector('.modos').dataset.foco),undefined,'sem foco fora dos painéis');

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

   // 5) "Pular banimentos" e escolha: o estado muda no clique, clarão e estrelas, e a tela sai sozinha.
   await page.locator('#sel-sem-bans').check();
   assert.equal(await page.locator('#sel-sem-bans').isChecked(),true);
   await page.locator('.modo[data-modo="solo"]').click();
   const logo=await page.evaluate(()=>({mode:GoghosSelecaoTela.snapshot().mode,bans:GoghosSelecaoTela.snapshot().bans.length,turn:GoghosSelecaoTela.snapshot().turn.type,
    saindo:document.querySelector('.modos')?.classList.contains('saindo'),escolhido:!!document.querySelector('.modo.escolhido[data-modo="solo"]'),faiscas:document.querySelectorAll('.modos-faiscas i').length}));
   assert.deepEqual(logo,{mode:'solo',bans:0,turn:'pick',saindo:true,escolhido:true,faiscas:18});
   if(shots)await page.screenshot({path:shots+'/modos-escolha.png'});
   await page.waitForFunction(()=>!document.querySelector('.modos'),null,{timeout:3000});
   assert.equal(await page.locator('.sel-pick').first().isVisible(),true,'a seleção aparece');
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   painéis da referência com artes e mascotes, foco pelo mouse e setas, recorte, "Pular banimentos" e saída animada');
  }
  // 6) Telas menores: o palco escala junto (1280 × 720) e a escolha funciona; sem movimento, a tela some na hora.
  {
   const {page,errors}=await newPage(browser,{viewport:{width:1280,height:720},reducedMotion:'reduce'});
   await page.goto(arena);
   await page.locator('.modos').waitFor({timeout:30000});
   const caixa=await page.locator('.modos').boundingBox();
   assert(Math.abs(caixa.width-1280)<3&&Math.abs(caixa.height-720)<3,'palco escalado: '+JSON.stringify(caixa));
   const anim=await page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running'&&/^modo/.test(a.animationName||'')).length);
   assert.equal(anim,0,'sem animações com movimento reduzido');
   // Enter no painel em foco escolhe (botão de verdade).
   await page.locator('.modo[data-modo="separados"]').focus();
   await page.keyboard.press('Enter');
   assert.equal(await page.evaluate(()=>!document.querySelector('.modos')),true,'some na hora');
   assert.equal(await page.evaluate(()=>GoghosSelecaoTela.snapshot().mode),'separados');
   if(shots)await page.screenshot({path:shots+'/modos-720.png'});
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   1280 × 720 escala o palco; com movimento reduzido, sem animações; Enter escolhe e a tela sai na hora');
  }
  console.log('PASS tela de modos (v0.89.0): referência do autor, interações, idle, teclado, recorte e movimento reduzido.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
