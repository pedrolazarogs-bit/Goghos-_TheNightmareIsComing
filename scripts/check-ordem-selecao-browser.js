// v0.93.0: ordem de escolha sorteada na seleção — o jogador pode escolher em qualquer posição, inclusive primeiro e último.
// Cada lugar mostra a sua posição (1 a 8), a fala de abertura diz em que lugar você escolhe e a batalha recebe o que foi escolhido.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,acelerarSelecao,concluirSelecao,nomesDosBots,contaCompleta}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html';
const shots=process.env.SHOT||'';
const url=extra=>arena+(arena.includes('?')?'&':'?')+'jogadores=1'+extra;
// Ordem pronta: a equipe azul escolhe primeiro e blue-2 (o jogador) fica na posição pedida dentro dela.
function ordem(posicaoNaAzul){
 const blue=['blue-0','blue-1','blue-3'];blue.splice(posicaoNaAzul,0,'blue-2');
 const red=['red-0','red-1','red-2','red-3'],F=['F','O','O','F','F','O','O','F'],B=['O','F','O','F','O','F','O','F'];
 const build=(teams,type)=>{const k={F:0,O:0},q={F:blue,O:red};return teams.map(t=>({type,seat:q[t][k[t]++]}));};
 return [...build(B,'ban'),...build(F,'pick')];
}
// v1.0.0: conta com a coleção completa (Sam liberado); com ranked, também elegível ao Ranked (banimentos dos Líderes).
async function open(browser,extra,ritmo,conta){
 const page=await browser.newPage({viewport:{width:1600,height:900}});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text());});
 await acelerarSelecao(page,ritmo);
 if(conta)await contaCompleta(page,conta);
 await page.goto(url(extra));
 await page.locator('#selecao').waitFor();
 await page.locator('#recarga').waitFor({state:'detached'});
 return {page,errors};
}
const chips=page=>page.evaluate(()=>Object.fromEntries([...document.querySelectorAll('.sel-slot')].map(b=>[b.dataset.seat,b.querySelector('.sel-ordem').textContent])));
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  // 1) Jogador primeiro (Casual, sem banimentos): a seleção já abre na vez dele.
  {
   const {page,errors}=await open(browser,'&banimentos=0',{pensar:40,ordem:ordem(0)},{});
   const s=await page.evaluate(()=>GoghosSelecaoTela.snapshot());
   assert.equal(s.turn.type,'pick');assert.equal(s.turn.seat.id,'blue-2');assert.equal(s.turn.number,1);
   assert.equal(await page.locator('#sel-title').textContent(),'SUA VEZ!');
   const c=await chips(page);
   assert.equal(c['blue-2'],'1','o lugar do jogador mostra 1');
   assert.deepEqual(Object.values(c).sort(),['1','2','3','4','5','6','7','8']);
   assert.match(await page.locator('.sel-slot[data-seat="blue-2"]').getAttribute('aria-label'),/escolhe em 1º/);
   // v0.95.0: os números ficam soltos no canto do lugar, como na referência; o do jogador é dourado.
   assert.equal(await page.locator('.sel-slot.is-player .sel-ordem').evaluate(e=>getComputedStyle(e).color),'rgb(255, 210, 31)','posição do jogador em dourado');
   if(shots)await page.screenshot({path:shots+'-primeiro.png'});
   const r=await concluirSelecao(page,{personagem:'Sam'});
   assert.equal(r.history.find(h=>h.type==='pick').seat,'blue-2','a 1ª escolha foi do jogador');
   const b=await page.evaluate(()=>GoghosBattle.snapshot());
   assert.equal(b.cards.find(c=>c.id==='blue-2').name,'Sam');assert.equal(b.playerId,'blue-2');
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   jogador primeiro: abre na vez dele (1º), escolhe Sam e joga com ele');
  }
  // 2) Jogador por último (Ranked: 4 banimentos dos Líderes antes): os outros sete escolhem antes; a escolha dele fecha a seleção.
  {
   const {page,errors}=await open(browser,'&fila=ranked',{pensar:4000,ordem:ordem(3)},{ranked:true});
   const c=await chips(page);
   assert.equal(c['blue-2'],'8','o lugar do jogador mostra 8');
   const nomes=await nomesDosBots(page); // v0.99.12: apelidos sorteados do placar
   assert(await page.locator('#sel-say').textContent().then(x=>x.includes('Ordem sorteada: '+nomes['red-0']+' bane primeiro; você escolhe em 8º.')));
   assert.equal(await page.locator('.sel-bubble.red p').textContent(),'Ranked! Eu começo banindo!');
   assert.equal(await page.locator('.sel-bubble.blue p').textContent(),'Ordem sorteada: você escolhe em 8º. 30 s por vez.');
   await page.evaluate(()=>{window.GOGHOS_SELECAO_TESTE.pensar=40;});
   const r=await concluirSelecao(page,{iniciar:false});
   const picks=r.history.filter(h=>h.type==='pick');
   assert.equal(picks.length,8);assert.equal(picks.at(-1).seat,'blue-2','a última escolha foi do jogador');
   assert.equal(r.bans.length,4);
   assert(r.history.filter(h=>h.type==='ban').every(h=>['red-0','blue-0'].includes(h.seat)),'só os Líderes banem');
   assert.equal(await page.locator('#sel-title').textContent(),'EQUIPES PRONTAS!');
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   jogador por último: 8º, os outros sete escolhem antes e a escolha dele fecha a seleção');
  }
  // 3) Sem ordem pedida: sorteada. As posições mostradas seguem a ordem do estado; em várias aberturas, o jogador muda de lugar.
  {
   const vistos=new Set();
   for(let k=0;k<6;k++){
    const {page,errors}=await open(browser,'&banimentos=0',{pensar:4000});
    const s=await page.evaluate(()=>GoghosSelecaoTela.snapshot());
    const esperado=Object.fromEntries(s.order.filter(o=>o.type==='pick').map((o,i)=>[o.seat,String(i+1)]));
    assert.deepEqual(await chips(page),esperado,'as posições na tela são as da ordem sorteada');
    const pos=esperado['blue-2']+'º';vistos.add(pos);
    // Se o jogador sorteado é o primeiro, a fala já é a da vez dele; senão, a abertura diz o lugar dele.
    if(s.turn.seat.controller==='player')assert.equal(await page.locator('#sel-title').textContent(),'SUA VEZ!');
    else assert.match(await page.locator('.sel-bubble.blue p').textContent(),new RegExp('você escolhe em '+pos));
    assert.deepEqual(errors,[]);
    if(shots&&k===0)await page.screenshot({path:shots+'-sorteio.png'});
    await page.close();
   }
   assert(vistos.size>=2,'em 6 aberturas, o jogador não ficou sempre no mesmo lugar: '+[...vistos].join(', '));
   console.log('ok   ordem sorteada: posições '+[...vistos].join(', ')+' para o jogador em 6 aberturas, sempre iguais às do estado');
  }
  console.log('PASS ordem da seleção (navegador): o jogador escolhe primeiro, por último ou em qualquer posição, com a posição na tela.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
