// v0.99.2: modo temporário Desafio: Zeneerian pela interface — botão na tela de modos, seleção dos 5 personagens (sem
// banimentos, sem bots e sem apoio inicial), carta de Zeneerian no lado vermelho e batalha 5 contra 1 até o fim da série.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,acelerarSelecao,concluirSelecao,contaCompleta}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html';
const shots=process.env.SHOT||'';
const snap=page=>page.evaluate(()=>GoghosBattle.snapshot());
// Na série do teste, Zeneerian começa com 1 PV e os cinco azuis resistem: um golpe fecha a rodada (e, desde a v0.99.4, a série).
const CURTO=`;(()=>{const m=window.GoghosBattleLab;const ajusta=s=>{if(!s.desafio)return;for(const c of s.cards){if(c.team==='red')c.hp=1;else c.maxHp=c.hp=5000;}};
 window.GoghosBattleLab={...m,start(s,now,choice){const r=m.start(s,now,choice);if(r)ajusta(s);return r;},continueRound(s,now){const r=m.continueRound(s,now);ajusta(s);return r;}};})();`;
const TIME=['Mike','Sam','Petra','Chama','Endrik'];
async function newPage(browser,curto=false){
 const page=await browser.newPage({viewport:{width:1600,height:900}});
 await contaCompleta(page);   // v1.0.0: o time do teste (Sam, Petra, Chama, Endrik) precisa estar na coleção
 if(curto)await page.route(/\/js\/penxy\/battle\.js(\?|$)/,async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text())+CURTO});});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text());});
 return {page,errors};
}
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  // 1) Tela de modos: o desafio é um botão à parte, embaixo dos três painéis; a seleção vira 5 contra Zeneerian.
  {
   const {page,errors}=await newPage(browser);
   await page.goto(arena);
   await page.locator('.sel-modo').waitFor({timeout:30000});
   const botao=page.locator('.sel-modo .modo-desafio[data-modo="zeneerian"]');
   assert.equal(await botao.count(),1);
   assert.match(await botao.textContent(),/Modo temporário\s*Desafio: Zeneerian/);
   assert.equal(await page.locator('.modos .modo').count(),3,'os três painéis da referência continuam');
   const caixa=await botao.boundingBox(),paineis=await page.locator('.modos .modo').evaluateAll(l=>Math.max(...l.map(b=>b.getBoundingClientRect().bottom)));
   assert(caixa.y>=paineis-2,'o botão fica embaixo dos painéis');
   // Teclado: a seta para baixo desce do painel ao desafio, a para cima volta ao mesmo painel; esquerda e direita ficam nos painéis.
   const ativo=()=>page.evaluate(()=>[document.activeElement.dataset.modo,document.querySelector('.modos').dataset.foco].join());
   await page.locator('.modo[data-modo="mesmo"]').focus();
   await page.keyboard.press('ArrowDown');assert.equal(await ativo(),'zeneerian,zeneerian','seta para baixo vai ao desafio');
   await page.keyboard.press('ArrowDown');assert.equal(await ativo(),'zeneerian,zeneerian','embaixo do desafio não há nada');
   await page.keyboard.press('ArrowUp');assert.equal(await ativo(),'mesmo,mesmo','seta para cima volta ao painel');
   await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowRight');assert.equal(await ativo(),'solo,solo','a volta fica nos três painéis');
   await page.locator('.modo[data-modo="solo"]').blur();
   await botao.hover();await page.waitForTimeout(500);
   assert.equal(await page.locator('.modos').getAttribute('data-foco'),'zeneerian','o foco escurece os painéis');
   if(shots)await page.screenshot({path:shots+'/desafio-modos.png'});
   await botao.click();
   await page.waitForFunction(()=>!document.querySelector('.sel-modo'));
   const s=await page.evaluate(()=>GoghosSelecaoTela.snapshot());
   assert.equal(s.mode,'zeneerian');assert.equal(s.desafio,'zeneerian');assert.equal(s.turn.seat.id,'blue-0');assert.deepEqual([s.turn.number,s.turn.total],[1,5]);
   assert.deepEqual(s.bans,[]);assert.equal(s.order.length,5);assert(s.order.every((o,i)=>o.type==='pick'&&o.seat==='blue-'+i),'cinco escolhas, todas de quem joga');
   assert(await page.locator('#selecao').evaluate(e=>e.classList.contains('sel-desafio')));
   const vagas=await page.locator('.sel-slot').evaluateAll(l=>l.filter(e=>!e.hidden&&getComputedStyle(e).display!=='none'&&e.offsetParent).map(e=>e.dataset.seat));
   assert.deepEqual(vagas.sort(),['blue-0','blue-1','blue-2','blue-3','blue-4'],'só as cinco vagas azuis');
   assert.deepEqual(await page.locator('.sel-row.blue .sel-seat-name').allTextContents(),['Jogador','Jogador','Jogador','Jogador']);
   const chefe=page.locator('.sel-chefe');
   assert(await chefe.isVisible(),'carta de Zeneerian no lado vermelho');
   assert.match(await chefe.locator('img').getAttribute('src'),/deuses\/zeneerian\.webp$/);
   assert.match(await chefe.textContent(),/Presence · 100 em todos/);
   assert.equal(await page.locator('.sel-team-name.red').isVisible(),false);
   const zen=page.locator('.sel-pick[aria-label^="Zeneerian, "]'),zed=page.locator('.sel-pick[aria-label^="Zédia, "]');
   assert.equal(await zen.getAttribute('data-status'),'boss');assert.equal(await zen.locator('.sel-stamp').textContent(),'CHEFE');
   assert.equal(await zed.getAttribute('data-status'),'god','Zédia continua fora da seleção');
   await zen.click();await zen.click();
   assert.equal(await page.evaluate(()=>GoghosSelecaoTela.snapshot().step),0,'Zeneerian não pode ser escolhido');
   assert.match(await page.locator('#sel-phase').textContent(),/^DESAFIO · ESCOLHA 1\/5/);
   if(shots)await page.screenshot({path:shots+'/desafio-selecao.png'});
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   botão do desafio na tela de modos; seleção com 5 vagas azuis e a carta de Zeneerian');
  }
  // 2) Seleção dos 5 (sem apoio inicial) e batalha 5 contra 1 até o fim da série.
  {
   const {page,errors}=await newPage(browser,true);
   await acelerarSelecao(page);
   await page.goto(arena);
   let apoio=false;
   const watch=setInterval(()=>page.evaluate(()=>{const p=document.querySelector('#sel-apoios');return !!p&&!p.hidden||!!window.GoghosSelecaoTela?.snapshot()?.apoio;}).then(v=>{if(v)apoio=true;}).catch(()=>{}),80);
   const r=await concluirSelecao(page,{modo:'zeneerian',personagem:TIME,iniciar:false});
   clearInterval(watch);
   assert.equal(apoio,false,'no desafio não há escolha de apoio inicial');
   assert.deepEqual(Object.keys(r.picks).sort(),['blue-0','blue-1','blue-2','blue-3','blue-4','red-0']);
   assert.deepEqual(['blue-0','blue-1','blue-2','blue-3','blue-4'].map(id=>r.names[r.picks[id]]),TIME);
   assert.equal(r.names[r.picks['red-0']],'Zeneerian');assert.deepEqual(r.apoios,{});
   assert.equal(await page.locator('#sel-title').textContent(),'EQUIPE PRONTA!');
   if(shots)await page.screenshot({path:shots+'/desafio-pronto.png'});
   await page.getByRole('button',{name:'Enfrentar Zeneerian',exact:true}).click();
   await page.waitForFunction(()=>window.GoghosBattle?.snapshot().phase==='active'&&!document.querySelector('#recarga.visivel'),null,{timeout:30000});
   let s=await snap(page);
   assert.equal(s.desafio,'zeneerian');
   assert.deepEqual(s.humans,['blue-0','blue-1','blue-2','blue-3','blue-4']);
   assert.deepEqual(s.cards.filter(c=>c.team==='blue').map(c=>c.name),TIME);
   assert.deepEqual(s.cards.filter(c=>c.team==='red').map(c=>[c.name,c.controller,c.atk,c.speed]),[['Zeneerian','bot',100,7]]);
   assert(s.cards.filter(c=>c.team==='blue').every(c=>c.controller==='player'),'os cinco são de quem joga');
   assert.deepEqual(s.fragments,{void:0,blue:0,red:0,last:null},'sem Fragmentos Primordiais no desafio');
   assert.equal(await page.locator('.seat-tag').count(),0,'sem marcas J1/J2');
   assert.equal(await page.evaluate(()=>document.body.dataset.desafio),'zeneerian');
   const zen=await page.locator('[data-battle-card="red-0"]').boundingBox(),frente=await page.locator('[data-battle-card="blue-1"]').boundingBox();
   assert(zen.width>230,'Zeneerian maior que a carta da frente comum: '+zen.width);assert(frente.width>0);
   assert.match(await page.locator('#fragment-tray b').first().textContent(),/^Linha inferior · 0\/5/);
   if(shots)await page.screenshot({path:shots+'/desafio-batalha.png'});
   // v0.99.4: um marcador azul (basta 1 vitória) e três vermelhos (Zeneerian precisa de 3), e a regra no placar.
   assert.deepEqual([await page.locator('#pips-blue i').count(),await page.locator('#pips-red i').count()],[1,3]);
   assert.equal(await page.locator('.championship .clock small').innerText(),'VOCÊ: 1\nZENEERIAN: 3');
   const quem=new Set();
   for(let rodada=0;rodada<1;rodada++){
    const vez=await page.waitForFunction(()=>{const s=GoghosBattle.snapshot();if(s.phase!=='active'||s.busy||s.paused||s.blockedTurn)return false;
     const c=s.cards.find(c=>c.id===s.order[s.cursor]);return c&&c.controller==='player'?{id:c.id,name:c.name,player:s.playerId}:false;},null,{timeout:60000,polling:100}).then(h=>h.jsonValue());
    assert.equal(vez.player,vez.id,'o painel acompanha o personagem da vez');quem.add(vez.id);
    assert.equal(await page.locator('#owned-name').textContent(),vez.name);
    assert.equal(await page.locator('#seat-banner.visible').count(),0,'sem aviso de vez de outro jogador');
    await page.locator('[data-battle-card="red-0"] .card-hit').click({force:true});
    const atk=page.locator('.tc-atk');
    if(await atk.count())await atk.click();else await page.locator('#pass-turn').click();
    const mana=page.getByRole('button',{name:/^1 mana/});if(await mana.count().catch(()=>0))await mana.click().catch(()=>{});
    await page.waitForFunction(n=>{const s=GoghosBattle.snapshot();return s.score.blue>n||s.phase==='finished';},rodada,{timeout:60000});
   }
   await page.locator('section.est[role="dialog"]').waitFor({timeout:60000});
   s=await snap(page);
   assert.equal(s.phase,'finished');assert.equal(s.winner,'blue');assert.deepEqual(s.score,{blue:1,red:0},'1 vitória fecha o desafio');assert.equal(s.round,1);
   assert(s.events.some(e=>/Desafio: Mike, Sam, Petra, Chama, Endrik contra Zeneerian/.test(e.text)));
   assert.equal(await page.locator('.est-titulo').textContent(),'VITÓRIA');
   if(shots)await page.screenshot({path:shots+'/desafio-fim.png'});
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   5 escolhas sem apoio inicial; batalha 5 contra Zeneerian com o painel na carta da vez; 1 vitória fecha o desafio');
  }
  // 5) v0.99.4: Zeneerian vence a rodada (os cinco entram com 1 PV e ele com 700) e volta com os mesmos 700 PV; os azuis
  //    voltam com vida cheia, o aviso da troca de rodada diz isso, e o 1º dos 3 marcadores vermelhos acende.
  {
   const VIRADA=`;(()=>{const m=window.GoghosBattleLab;
    window.GoghosBattleLab={...m,start(s,now,choice){const r=m.start(s,now,choice);if(r&&s.desafio)for(const c of s.cards){if(c.team==='red')c.hp=700;else c.hp=1;}return r;}};})();`;
   const page=await browser.newPage({viewport:{width:1600,height:900}});
   await page.route(/\/js\/penxy\/battle\.js(\?|$)/,async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text())+VIRADA});});
   const errors=[];page.on('pageerror',e=>errors.push(String(e)));
   page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text());});
   await acelerarSelecao(page);
   await page.goto(arena);
   await concluirSelecao(page,{modo:'zeneerian',personagem:TIME,iniciar:false});
   await page.getByRole('button',{name:'Enfrentar Zeneerian',exact:true}).click();
   await page.waitForFunction(()=>window.GoghosBattle?.snapshot().phase==='active'&&!document.querySelector('#recarga.visivel'),null,{timeout:30000});
   // O 1º pulso derruba os cinco (1 PV): ponto para Zeneerian, sem fechar a série.
   await page.waitForFunction(()=>GoghosBattle.snapshot().score.red===1,null,{timeout:60000,polling:100});
   let s=await snap(page);assert.notEqual(s.phase,'finished','1 vitória de Zeneerian não fecha a série');assert.equal(s.winner,null);
   await page.locator('#round-transition .rt-note').waitFor({timeout:20000});
   assert.equal(await page.locator('#round-transition .rt-note').textContent(),'Os cinco voltam com vida cheia; Zeneerian continua com 700 PV. Zeneerian: 1 de 3 vitórias.');
   if(shots)await page.screenshot({path:shots+'/desafio-troca-rodada.png'});
   await page.waitForFunction(()=>{const s=GoghosBattle.snapshot();return s.round===2&&s.phase==='active';},null,{timeout:30000,polling:100});
   s=await snap(page);
   const zen=s.cards.find(c=>c.team==='red');
   assert.deepEqual([zen.hp,zen.maxHp],[700,999],'Zeneerian não recupera vida na troca de rodada');
   assert(s.cards.filter(c=>c.team==='blue').every(c=>c.hp===c.maxHp),'os cinco voltam com vida cheia');
   assert(s.events.some(e=>e.text==='Rodada 2 iniciada. Os azuis voltam restaurados; Zeneerian continua com 700/999 PV (não recupera vida entre as rodadas).'));
   assert.equal(await page.locator('#pips-red i.filled').count(),1);assert.equal(await page.locator('#pips-blue i.filled').count(),0);
   assert.equal(await page.locator('[data-battle-card="red-0"] .card-health text').first().textContent(),'700','a carta mostra os 700 PV');
   if(shots){await page.waitForTimeout(600);await page.screenshot({path:shots+'/desafio-rodada2.png'});}
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   Zeneerian vence a rodada e volta com a mesma vida (700/999); os cinco voltam cheios; 1 dos 3 marcadores vermelhos');
  }
  // 4) v0.99.3: a Presença atinge a cada turno corrido. Os azuis resistem (5000 PV) e Zeneerian fica com os 999 da carta:
  //    passar a vez de um azul já dispara o pulso, com a onda de nanquim na tela, e a vez de Zeneerian passa sozinha.
  {
   const PULSO=`;(()=>{const m=window.GoghosBattleLab;const ajusta=s=>{if(!s.desafio)return;for(const c of s.cards)if(c.team==='blue')c.maxHp=c.hp=5000;};
    window.GoghosBattleLab={...m,start(s,now,choice){const r=m.start(s,now,choice);if(r)ajusta(s);return r;}};})();`;
   const page=await browser.newPage({viewport:{width:1600,height:900}});
   await page.route(/\/js\/penxy\/battle\.js(\?|$)/,async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text())+PULSO});});
   const errors=[];page.on('pageerror',e=>errors.push(String(e)));
   page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text());});
   await acelerarSelecao(page);
   await page.goto(arena);
   await concluirSelecao(page,{modo:'zeneerian',personagem:TIME,iniciar:false});
   await page.getByRole('button',{name:'Enfrentar Zeneerian',exact:true}).click();
   await page.waitForFunction(()=>window.GoghosBattle?.snapshot().phase==='active'&&!document.querySelector('#recarga.visivel'),null,{timeout:30000});
   const pulsos=()=>page.evaluate(()=>GoghosBattle.snapshot().events.filter(e=>/Presença \(turno corrido/.test(e.text)).length);
   await page.waitForFunction(()=>{const s=GoghosBattle.snapshot();if(s.phase!=='active'||s.busy||s.paused||s.blockedTurn)return false;
    const c=s.cards.find(c=>c.id===s.order[s.cursor]);return c&&c.controller==='player';},null,{timeout:60000,polling:100});
   const antes=await pulsos(),hp=await page.evaluate(()=>GoghosBattle.snapshot().cards.filter(c=>c.team==='blue').map(c=>c.hp));
   // O azul da vez ataca Zeneerian (com esquiva, Parry ou acerto, a fila avança e vem o pulso).
   await page.locator('[data-battle-card="red-0"] .card-hit').click({force:true});
   const atk=page.locator('.tc-atk');
   if(await atk.count())await atk.click();else await page.evaluate(()=>document.querySelector('#pass-turn').click());
   const mana=page.getByRole('button',{name:/^1 mana/});if(await mana.count().catch(()=>0))await mana.click().catch(()=>{});
   await page.waitForFunction(n=>GoghosBattle.snapshot().events.filter(e=>/Presença \(turno corrido/.test(e.text)).length>n,antes,{timeout:20000});
   const depois=await page.evaluate(()=>GoghosBattle.snapshot().cards.filter(c=>c.team==='blue').map(c=>c.hp));
   const perda=hp.map((v,i)=>v-depois[i]);
   assert(perda.every(x=>x===perda[0])&&[100,115].includes(perda[0]),'os cinco perdem 100 (ou 115 no crítico) na vez de um azul: '+perda);
   assert.equal(await page.locator('#card-info').count(),0,'v0.99.3: clicar na carta não abre a caixa de descrição');
   await page.waitForFunction(()=>/Presença · turno corrido/.test(document.querySelector('#battle-message')?.textContent||''),null,{timeout:15000});
   await page.waitForTimeout(900);
   if(shots)await page.screenshot({path:shots+'/desafio-presenca.png'});
   assert((await page.evaluate(()=>GoghosBattle.snapshot().cards.find(c=>c.team==='red').hp))>0,'Zeneerian segue em campo');
   // A vez de Zeneerian chega e passa sozinha, com outro pulso.
   await page.waitForFunction(()=>GoghosBattle.snapshot().events.some(e=>/Zeneerian não precisa da vez/.test(e.text)),null,{timeout:60000,polling:200});
   assert((await pulsos())>=antes+2,'mais um pulso na vez dele');
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   Presença a cada turno corrido: os cinco perdem 100 na vez de um azul, com a onda na tela, e a vez de Zeneerian passa sozinha');
  }
  // 3) ?desafio=zeneerian abre a seleção do desafio sem a tela de modos.
  {
   const {page,errors}=await newPage(browser);
   await page.goto(arena+(arena.includes('?')?'&':'?')+'desafio=zeneerian');
   await page.locator('#selecao.sel-desafio').waitFor({timeout:30000});
   assert.equal(await page.locator('.sel-modo').count(),0);
   assert.equal(await page.evaluate(()=>GoghosSelecaoTela.snapshot().mode),'zeneerian');
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   ?desafio=zeneerian abre direto a seleção do desafio');
  }
  console.log('PASS desafio Zeneerian: botão temporário, 5 escolhas, carta do chefe, batalha 5 contra 1, Presença a cada turno corrido, 1 vitória contra 3 e a vida de Zeneerian guardada entre as rodadas.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
