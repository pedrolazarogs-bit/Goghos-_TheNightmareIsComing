// v0.81.0: modo de 2 jogadores locais pela interface — pergunta do modo, seleção com Jogador 1 e Jogador 2,
// e batalha revezando entre as duas pessoas (mesmo time e times separados), com bots nos outros lugares.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,acelerarSelecao,concluirSelecao}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html';
const shots=process.env.SHOT||'';
const snap=page=>page.evaluate(()=>GoghosBattle.snapshot());
// Nos testes de batalha, as cartas das pessoas ficam resistentes para as duas chegarem à própria vez.
const TANQUE=`;(()=>{const m=window.GoghosBattleLab;window.GoghosBattleLab={...m,start(s,now,choice){const r=m.start(s,now,choice);if(r)for(const c of s.cards)if(c.controller==='player'){c.maxHp=c.hp=5000;}return r;}};})();`;
async function newPage(browser,tank=false){
 const page=await browser.newPage({viewport:{width:1600,height:900}});
 if(tank)await page.route(/\/js\/penxy\/battle\.js(\?|$)/,async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text())+TANQUE});});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text());});
 return {page,errors};
}
// Espera a vez de uma pessoa (os bots jogam sozinhos) e devolve a carta dela.
async function humanTurn(page,seat){
 const h=await page.waitForFunction(seat=>{const s=GoghosBattle.snapshot();if(s.phase!=='active'||s.busy||s.paused)return false;
  const c=s.cards.find(c=>c.id===s.order[s.cursor]);if(!c||c.controller!=='player'||s.blockedTurn)return false;
  const n=s.humans.indexOf(c.id)+1;return (!seat||n===seat)?{id:c.id,team:c.team,seat:n,name:c.name}:false;},seat,{timeout:150000,polling:100})
  .catch(async e=>{console.log(await page.evaluate(()=>{const s=GoghosBattle.snapshot(),c=s.cards.find(c=>c.id===s.order[s.cursor]);return JSON.stringify({phase:s.phase,busy:s.busy,paused:s.paused,blocked:s.blockedTurn,cur:c&&[c.id,c.name,c.controller,c.hp],haunt:s.haunt,pend:s.supportRewards.filter(r=>!r.claimed&&!r.discarded),sel:document.querySelector('.support-target-hint:not([hidden])')?.textContent,hand:s.supports,dialog:document.querySelector('#battle-dialog')?.open,title:document.querySelector('#battle-dialog h2')?.textContent,msg:document.querySelector('#battle-message')?.textContent,ev:s.events.slice(0,4).map(e=>e.text)});}));throw e;});
 return h.jsonValue();
}
// v1.12.0: tenta os rivais em ordem; um alvo que não aceita o ataque (a Retaguarda do Mike contra Assassino, Striker
// camuflado...) não abre o botão de ataque, então passa para o próximo. Sem nenhum, passa a vez.
async function attackAny(page,team){
 const targets=await page.evaluate(team=>GoghosBattle.snapshot().cards.filter(c=>c.team!==team&&c.hp>0&&document.querySelector('[data-battle-card="'+c.id+'"]')).map(c=>c.id),team);
 let atacou=false;
 for(const target of targets){
  await page.locator('[data-battle-card="'+target+'"] .card-hit').click({force:true});
  const atk=page.locator('.tc-atk:not([disabled])');
  if(await atk.count()){await atk.click();atacou=true;break;}
  await page.keyboard.press('Escape');
 }
 if(!atacou)await page.locator('#pass-turn').click();
 const mana=page.getByRole('button',{name:/^1 mana/});if(await mana.count().catch(()=>0))await mana.click().catch(()=>{});
}
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  // 1) Sem modo no endereço, a seleção pergunta: 1 jogador, 2 no mesmo time ou 2 em times separados.
  {
   const {page,errors}=await newPage(browser);
   await page.goto(arena);
   await page.locator('.sel-modo').waitFor({timeout:30000});
   const options=await page.locator('.sel-modo [data-modo]').allTextContents();
   // v0.99.2: além dos três painéis, o botão do desafio temporário contra Zeneerian.
   assert.equal(options.length,4);assert.match(options[0],/1 Jogador/);assert.match(options[1],/2 Jogadores Coop/);assert.match(options[2],/2 Jogadores VS/);assert.match(options[3],/Desafio: Zeneerian/);
   const before=await page.evaluate(()=>GoghosSelecaoTela.snapshot().remainingMs);
   await page.waitForTimeout(1200);
   assert.equal(await page.evaluate(()=>GoghosSelecaoTela.snapshot().step),0,'A seleção espera o modo');
   if(shots)await page.screenshot({path:shots+'/2j-modo.png'});
   await page.locator('.sel-modo [data-modo="separados"]').click();
   await page.waitForFunction(()=>!document.querySelector('.sel-modo'));
   const s=await page.evaluate(()=>GoghosSelecaoTela.snapshot());
   assert.equal(s.mode,'separados');
   assert.equal(await page.locator('.sel-slot[data-seat="red-2"] .sel-seat-name').textContent(),'Jogador 2');
   assert.equal(await page.locator('.sel-slot[data-seat="blue-2"] .sel-seat-name').textContent(),'Jogador 1');
   assert(before>0);assert.deepEqual(errors,[]);await page.close();
   console.log('ok   pergunta do modo antes da seleção; times separados põe o Jogador 2 na equipe vermelha');
  }
  // 2) Times separados: seleção dos dois e batalha revezando J1 (azul) e J2 (vermelho).
  {
   const {page,errors}=await newPage(browser,true);
   await acelerarSelecao(page);
   await page.goto(arena);
   let sawP2=false;
   page.on('console',()=>{});
   const watch=setInterval(()=>page.evaluate(()=>document.querySelector('#sel-title')?.textContent).then(t=>{if(/VEZ DO JOGADOR 2/.test(t||''))sawP2=true;}).catch(()=>{}),80);
   await concluirSelecao(page,{modo:'separados',personagem:['Endrik','Sam','Elish','Zuri']});
   clearInterval(watch);
   assert(sawP2,'A seleção mostrou a vez do Jogador 2');
   let s=await snap(page);
   assert.deepEqual(s.humans,['blue-2','red-2']);
   assert.deepEqual(s.cards.filter(c=>c.controller==='player').map(c=>c.id).sort(),['blue-2','red-2']);
   assert.equal(s.cards.filter(c=>c.controller==='bot').length,6,'Seis bots');
   assert.deepEqual(await page.locator('.seat-tag').allTextContents().then(t=>t.sort()),['J1','J2']);
   const seats=new Set();
   for(let i=0;i<8&&seats.size<2;i++){
    const turn=await humanTurn(page);
    seats.add(turn.seat);if(process.env.DEBUG){const q=await snap(page);console.log("turno",JSON.stringify(turn),q.cards.map(c=>c.id+":"+c.name+":"+c.hp+":"+c.speed).join(" "),"ordem",q.order.join(","),"agiram",q.speedActed.join(","));}
    await page.waitForFunction(n=>document.querySelector('#seat-banner')?.dataset.seat===String(n),turn.seat,{timeout:5000});
    assert.match(await page.locator('#seat-banner').textContent(),new RegExp('VEZ DO JOGADOR '+turn.seat));
    assert.match(await page.locator('#battle-message').textContent(),new RegExp('Jogador '+turn.seat+' · sua vez'));
    assert.equal(await page.locator('#owned-name').textContent(),turn.name);
    if(shots)await page.screenshot({path:shots+'/2j-separados-j'+turn.seat+'.png'});
    const seq=(await snap(page)).sequence;
    await attackAny(page,turn.team);
    await page.waitForFunction(q=>GoghosBattle.snapshot().sequence>q,seq,{timeout:20000});
   }
   assert.deepEqual([...seats].sort(),[1,2],'As duas pessoas jogaram');
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   times separados: Jogador 1 (azul) e Jogador 2 (vermelho) revezam, aviso de vez e marcas J1/J2');
  }
  // 3) Mesmo time: as duas pessoas na equipe azul; a equipe vermelha é toda de bots.
  {
   const {page,errors}=await newPage(browser,true);
   await acelerarSelecao(page);
   await page.goto(arena+'?jogadores=2&times=mesmo');
   await concluirSelecao(page,{personagem:['Endrik','Sam','Elish','Zuri']});
   const s=await snap(page);
   assert.deepEqual(s.humans,['blue-2','blue-1']);
   assert(s.cards.filter(c=>c.team==='red').every(c=>c.controller==='bot'));
   const turn=await humanTurn(page);
   assert(['blue-2','blue-1'].includes(turn.id)&&(await snap(page)).cards.find(c=>c.id===turn.id).controller==='player');
   if(shots)await page.screenshot({path:shots+'/2j-mesmo.png'});
   const seq=(await snap(page)).sequence;
   await attackAny(page,turn.team);
   await page.waitForFunction(q=>GoghosBattle.snapshot().sequence>q,seq,{timeout:20000});
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   mesmo time: Jogador 1 e Jogador 2 na equipe azul contra quatro bots (pelo endereço ?jogadores=2&times=mesmo)');
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
