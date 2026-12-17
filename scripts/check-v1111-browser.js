// v1.11.1 no navegador: no 2 Jogadores Coop cada pessoa monta o próprio deck de apoio na seleção e leva a própria mão
// para a batalha (antes as duas dividiam a mão da equipe, um pack só). A mão e a etiqueta seguem a pessoa da vez.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,acelerarSelecao}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8301/arena-batalha.html';
const shots=process.env.SHOT||'';
// Cada pessoa troca uma carta do deck inicial por uma diferente: Jogador 1 leva Sortudo; Jogador 2, Brisa.
const TROCA=['sortudo','brisa'];
const clicar=(page,sel)=>page.evaluate(sel=>document.querySelector(sel).click(),sel);
const CONTA={dataVersion:1,reset:'v1.0.0',ownedSupports:['escudo-volatil','papakill','brisa','sortudo','recruta'],supportDeck:['bandeide','escudo-volatil','papakill']};

(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1600,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await acelerarSelecao(page,{pensar:40,apoio:60000});
  await page.addInitScript(p=>{try{if(!localStorage.getItem('goghos.sanctuary.v1'))localStorage.setItem('goghos.sanctuary.v1',JSON.stringify(p));}catch{}},CONTA);
  await page.goto(arena);
  await page.locator('#selecao').waitFor();
  await page.evaluate(()=>window.GoghosSelecaoTela.escolherModo?.('mesmo'));
  await page.waitForFunction(()=>GoghosSelecaoTela.snapshot()?.mode==='mesmo');
  const decks={},pessoas=[];
  for(;;){
   const t=await (await page.waitForFunction(()=>{const s=window.GoghosSelecaoTela?.snapshot();
    if(s?.apoio)return {apoio:true,seat:s.apoio.seat,picked:s.apoio.picked,limite:s.apoio.limite};
    if(!s||!s.turn)return {done:true};return s.turn.seat.controller==='player'?{step:s.step,type:s.turn.type,seat:s.turn.seat.id}:false;},null,{timeout:60000,polling:50})).jsonValue();
   if(t.done)break;
   if(t.apoio){
    if(!pessoas.includes(t.seat))pessoas.push(t.seat);
    const quer=TROCA[pessoas.indexOf(t.seat)];
    if(!t.picked.includes(quer)){
     // O clique do Playwright rola o palco (overflow hidden); o element.click() não.
     if(t.picked.length>=t.limite)await clicar(page,'.sel-apoio[data-apoio="'+t.picked.find(x=>!TROCA.includes(x))+'"]');
     await clicar(page,'.sel-apoio[data-apoio="'+quer+'"]');
    }
    decks[t.seat]=await page.evaluate(()=>GoghosSelecaoTela.snapshot().apoio.picked);
    await page.locator('#sel-confirm').click();
    await page.waitForFunction(seat=>{const s=window.GoghosSelecaoTela?.snapshot();return !s||!s.apoio||s.apoio.seat!==seat;},t.seat);
    continue;
   }
   await page.locator('.sel-pick.is-selectable').first().click();
   await page.locator('#sel-confirm').click();
   await page.waitForFunction(step=>{const s=window.GoghosSelecaoTela?.snapshot();return !s||s.step>step;},t.step);
  }
  assert.equal(pessoas.length,2,'as duas pessoas montam o deck: '+pessoas);
  assert(decks[pessoas[0]].includes('sortudo')&&decks[pessoas[1]].includes('brisa'),'decks diferentes: '+JSON.stringify(decks));
  await page.getByRole('button',{name:'Iniciar batalha',exact:true}).click();
  await page.waitForFunction(()=>window.GoghosBattle?.snapshot().phase==='active'&&!document.querySelector('#recarga.visivel'),null,{timeout:30000});
  const s=await page.evaluate(()=>{const s=GoghosBattle.snapshot();return {humans:s.humans,local:s.local,supports:Object.fromEntries(Object.entries(s.supports).map(([k,v])=>[k,v.filter(Boolean).map(x=>x.id)]))};});
  assert.equal(s.local,true);
  assert.deepEqual(s.humans.slice().sort(),pessoas.slice().sort(),'as pessoas da seleção são as da batalha');
  for(const id of pessoas)assert.deepEqual(s.supports[id],decks[id],id+': mão própria com o deck que montou');
  assert.deepEqual(s.supports.blue,[],'a mão da equipe fica vazia');
  console.log('ok   seleção Coop: '+pessoas.map(id=>id+' → '+decks[id].join('/')).join(' · ')+'; cada pessoa com a própria mão na batalha');
  // A arena mostra a mão da pessoa da vez, com a etiqueta dela; trocando a pessoa, troca a mão.
  const mao=()=>page.evaluate(()=>({rotulo:document.querySelector('#support-free').previousElementSibling.textContent,
   cartas:[...document.querySelectorAll('#support-hand button')].map(b=>b.getAttribute('aria-label').split(' · ')[1]),
   dono:GoghosBattle.snapshot().playerId}));
  const nomes=await page.evaluate(()=>Object.fromEntries(GoghosSupports.map(c=>[c.id,c.name])));
  // Joga a rodada: na vez de cada pessoa, confere a mão mostrada e ataca o primeiro vermelho vivo.
  const vistos=new Set();let dialogos=0;
  for(let i=0;i<12&&vistos.size<2;i++){
   const id=await (await page.waitForFunction(()=>{const s=GoghosBattle.snapshot(),c=s.cards.find(c=>c.id===s.order[s.cursor]);
    if(!s.busy&&document.querySelector('dialog[open]'))return 'dialogo';
    return s.phase==='active'&&!s.busy&&c?.controller==='player'&&s.playerId===c.id?c.id:false;},null,{timeout:60000,polling:100})).jsonValue();
   // Escolha de alvo (VODU do Dabby, Escrita Mortal, Assombração...): a pessoa escolhe a primeira opção e o turno segue.
   if(id==='dialogo'){await page.evaluate(()=>[...document.querySelectorAll('dialog[open] button')].find(b=>b.textContent.trim()!=='×'&&!b.disabled)?.click());await page.waitForTimeout(400);if(++dialogos>12)throw new Error('diálogo de alvo não fecha');i--;continue;}
   await page.waitForTimeout(500);
   // O número do Jogador é o do assento na partida (state.humans), não a ordem em que cada um montou o deck (sorteada).
   const v=await mao(),n=(await page.evaluate(()=>GoghosBattle.snapshot().humans)).indexOf(id)+1;
   assert(n>0,id+' é uma das pessoas');
   assert.equal(v.dono,id);
   assert.match(v.rotulo,new RegExp('^APOIOS · JOGADOR '+n+'$'),'etiqueta: '+v.rotulo);
   assert.deepEqual(v.cartas,decks[id].map(x=>nomes[x]),'mão mostrada do Jogador '+n);
   if(!vistos.has(id)&&shots)await page.screenshot({path:shots+'/coop-mao-jogador'+n+'.png'});
   vistos.add(id);
   // Ataca o primeiro vermelho que aceitar o ataque (provocação ou proteção podem bloquear alguns).
   let atacou=false;
   for(const alvo of await page.evaluate(()=>GoghosBattle.snapshot().cards.filter(c=>c.team==='red'&&c.hp>0).map(c=>c.id))){
    await page.locator('[data-battle-card="'+alvo+'"]').click();
    try{await page.locator('.tc-atk:not([disabled])').click({timeout:2500});atacou=true;break;}catch{await page.keyboard.press('Escape');}
   }
   assert(atacou,'a pessoa da vez conseguiu atacar');
   await page.waitForFunction(id=>{const s=GoghosBattle.snapshot();return s.order[s.cursor]!==id||s.phase!=='active';},id,{timeout:30000});
  }
  assert.equal(vistos.size,2,'as duas pessoas jogaram');
  assert.deepEqual(errors,[]);
  console.log('ok   arena: a mão e a etiqueta "APOIOS · JOGADOR N" seguem a pessoa da vez');
  console.log('PASS v1.11.1 no navegador: cartas de apoio por pessoa no Coop.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
