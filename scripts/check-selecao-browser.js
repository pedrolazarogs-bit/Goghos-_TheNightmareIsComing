// Seleção antes da batalha: banimentos, escolhas, bots, tempo esgotado e entrada na arena.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,acelerarSelecao,concluirSelecao,nomesDosBots}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html';
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1600,height:900}});
  const failures=[];
  page.on('pageerror',e=>failures.push(String(e)));
  page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))failures.push(m.text());});
  page.on('response',r=>{if(r.status()>=400)failures.push(r.status()+' '+r.url());});
  // A ordem sorteada (v0.93.0) tem teste próprio; aqui as falas seguem a ordem clássica.
  await acelerarSelecao(page,{pensar:4000,ordem:'classica'});
  await page.goto(arena);
  // A arena abre coberta pela tela de recarregamento e revela a seleção em fade.
  assert.equal(await page.locator('#recarga.visivel').count(),1);
  assert.match(await page.locator('#recarga .recarga-dica p').textContent(),/^Dica: \S/);
  assert.equal(await page.locator('#recarga .recarga-arte').getAttribute('src'),'assets/recarregamento-v065/tela.png');
  const screen=page.locator('#selecao');
  await screen.waitFor();
  await page.locator('#recarga').waitFor({state:'detached'});
  // Elementos da referência.
  // v0.95.0: a vez em maiúsculas ("VEZ DE BOT1"), 30 s por vez e sem as áreas de banidos nos cantos.
  const nomes=await nomesDosBots(page),bots=Object.entries(nomes).filter(([id])=>id!=='blue-2').map(([,n])=>n);
  assert.equal(new Set(bots).size,7,'sete apelidos diferentes');assert(bots.every(n=>!/^Bot\d$/.test(n)),'bots com apelido do placar');
  assert(bots.map(n=>'VEZ DE '+n.toUpperCase()).includes(await page.locator('#sel-title').textContent()));
  assert.equal(await page.locator('#sel-time').textContent(),'30s');
  assert.equal(await page.locator('.sel-pick').count(),await page.evaluate(()=>GoghosBattleLab.deck.length));
  assert.equal(await page.locator('.sel-bans,.sel-ban-slot').count(),0,'os banidos ficam marcados na grade');
  assert.equal(await page.locator('.sel-logo').count(),1);
  assert.equal(await page.locator('canvas.sel-chao').count(),1);
  assert.equal(await page.locator('.sel-leader-tag').count(),2);
  assert.equal(await page.locator('.sel-slot').count(),8);
  assert.equal(await page.locator('.sel-team-name.red').textContent(),'RED TEAM');
  assert.equal(await page.locator('.sel-team-name.blue').textContent(),'BLUE TEAM');
  assert.equal(await page.locator('.sel-vs').textContent(),'VS');
  assert.equal(await page.locator('.sel-slot.is-player .sel-seat-name').textContent(),'Jogador');
  assert.equal(await page.locator('#battle-dialog[open]').count(),0,'A lista antiga não abre');
  // O bot da vez marca candidatos na cor da equipe antes de travar a escolha.
  const thinking=await page.evaluate(()=>GoghosSelecaoTela.snapshot().turn.seat.name);
  assert.equal(await page.locator('.sel-pick.is-eyed').count(),1);
  assert.equal(await page.locator('.sel-pick.is-eyed').getAttribute('data-eye'),thinking);
  assert.equal(await page.locator('.sel-bubble.red .sel-speaker').textContent(),nomes['red-0']);
  assert.equal(await page.locator('.sel-bubble.blue .sel-speaker').textContent(),nomes['blue-0']);
  // Na vez de um bot, clicar só mostra os detalhes.
  const first=page.locator('.sel-pick').first();
  await first.click();
  assert.equal(await page.evaluate(()=>GoghosSelecaoTela.snapshot().selected),null);
  assert.match(await page.locator('#sel-info strong').textContent(),/\S/);
  await page.evaluate(()=>{window.GOGHOS_SELECAO_TESTE.pensar=150;});
  // Banimento do jogador: selecionar, conferir o botão e confirmar.
  await page.waitForFunction(()=>GoghosSelecaoTela.snapshot()?.turn?.seat.controller==='player');
  assert.equal(await page.locator('#sel-title').textContent(),'SUA VEZ!');
  assert(await page.locator('#sel-confirm').isHidden());
  assert(await page.locator('#sel-say').textContent().then(x=>x.includes('Sua vez: escolha quem banir. '+nomes['blue-0']+' sugere ')));
  const hinted=await page.evaluate(()=>GoghosSelecaoTela.snapshot().hint);
  assert.equal(await page.locator('.sel-pick.is-hint').getAttribute('data-index'),String(hinted));
  assert.equal(await page.locator('.sel-pick.is-eyed').count(),0);
  assert(['red-0','red-1','red-2','red-3'].map(id=>nomes[id]).includes(await page.locator('.sel-bubble.red .sel-speaker').textContent()));
  assert.match(await page.locator('.sel-bubble.blue p').textContent(),/^Sua vez! Sugiro banir /);
  const banIndex=Number(await page.locator('.sel-pick[data-status=""]').nth(3).getAttribute('data-index'));
  const banTarget=page.locator('.sel-pick[data-index="'+banIndex+'"]');
  const banName=(await banTarget.getAttribute('aria-label')).split(',')[0];
  await banTarget.click();
  assert.equal(await page.locator('#sel-confirm').textContent(),'Banir '+banName);
  await page.locator('#sel-confirm').click();
  let snap=await page.evaluate(()=>GoghosSelecaoTela.snapshot());
  assert.equal(snap.bans.find(b=>b.seat==='blue-2').index,banIndex);
  assert.equal(await banTarget.getAttribute('data-status'),'ban');
  assert.equal(await banTarget.locator('.sel-stamp').textContent(),'BANNED');
  assert.equal(await banTarget.locator('.sel-owner').textContent(),'Jogador');
  assert.equal(await page.locator('.sel-slot[data-seat="blue-2"] .sel-carimbo').textContent(),'BANNED','o lugar mostra o banido');
  // Escolha do jogador: personagem banido não pode ser escolhido; dois cliques confirmam.
  await page.waitForFunction(()=>GoghosSelecaoTela.snapshot()?.turn?.seat.controller==='player');
  assert.match(await page.locator('#sel-say').textContent(),/Sua vez: escolha seu personagem\./);
  await banTarget.click();
  assert.equal(await page.evaluate(()=>GoghosSelecaoTela.snapshot().selected),null);
  const pickIndex=Number(await page.locator('.sel-pick[data-status=""]').first().getAttribute('data-index'));
  const pickTarget=page.locator('.sel-pick[data-index="'+pickIndex+'"]');
  await pickTarget.click();await pickTarget.click();
  snap=await page.evaluate(()=>GoghosSelecaoTela.snapshot());
  assert.equal(snap.picks['blue-2'],pickIndex);
  assert.equal(await pickTarget.locator('.sel-stamp').textContent(),'ESCOLHIDO');
  // v0.97.0: travado o personagem, o jogador escolhe 1 apoio inicial (o Líder sugere um) antes de a seleção seguir.
  await page.waitForFunction(()=>GoghosSelecaoTela.snapshot()?.apoio?.seat==='blue-2');
  const pickName=snap.names[pickIndex];
  assert.match(await page.locator('#sel-say').textContent(),new RegExp('^Você escolheu .+\\. Escolha o apoio inicial; '+nomes['blue-0']+' sugere .+\\.$'));
  assert(await page.locator('#sel-say').textContent().then(t=>t.includes(pickName)));
  assert.equal(await page.locator('#sel-confirm').isHidden(),true,'sem carta marcada, nada para levar');
  const apoioHint=(await page.evaluate(()=>GoghosSelecaoTela.snapshot().apoio)).hint;
  assert.equal(await page.locator('.sel-apoio.is-hint').getAttribute('data-apoio'),apoioHint);
  await page.locator('.sel-apoio[data-apoio="bandeide"]').click();
  assert.equal(await page.locator('#sel-confirm').textContent(),'Levar Bandeide');
  await page.locator('#sel-confirm').click();
  assert.equal((await page.evaluate(()=>GoghosSelecaoTela.snapshot())).apoios['blue-2'],'bandeide');
  await page.waitForFunction(()=>{const s=GoghosSelecaoTela.snapshot();return !s?.turn&&!s?.apoio;});
  assert.equal(await page.locator('#sel-title').textContent(),'EQUIPES PRONTAS!');
  assert.equal(await page.locator('#selecao.sel-ready').count(),1);
  assert.equal(await page.locator('.sel-bubble.blue p').textContent(),'Equipes prontas! Boa sorte!');
  assert.equal(await page.locator('.sel-slot.filled').count(),8);
  snap=await page.evaluate(()=>GoghosSelecaoTela.snapshot());
  assert.equal(snap.history.filter(h=>h.how==='jogador').length,2);
  await page.getByRole('button',{name:'Iniciar batalha',exact:true}).click();
  await page.locator('#recarga.visivel').waitFor();
  const names=Object.values(snap.picks).map(i=>snap.names[i]);
  const tip=await page.locator('#recarga .recarga-dica p').textContent();
  assert.match(tip,/^Dica: /);
  assert(names.some(n=>tip.includes(n))||!(await page.evaluate(n=>GoghosRecarga.dicas().some(t=>n.some(name=>t.includes(name))),names)),'A dica fala de um personagem da partida quando houver uma');
  await screen.waitFor({state:'detached'});
  await page.locator('#recarga').waitFor({state:'detached'});
  let battle=await page.evaluate(()=>GoghosBattle.snapshot());
  assert.equal(battle.phase,'active');
  assert.equal(battle.playerId,'blue-2');
  assert.equal(battle.cards.find(c=>c.controller==='player').art,pickIndex);
  for(const [seat,art] of Object.entries(snap.picks))assert.equal(battle.cards.find(c=>c.id===seat).art,art,seat);
  for(const ban of snap.bans)assert(!battle.cards.some(c=>c.art===ban.index),'Banido fora da arena');
  assert(battle.events.some(e=>e.type==='seleção'));
  assert.deepEqual(battle.supports.blue.map(x=>x&&x.id),['bandeide',null,null],'Bandeide escolhida na seleção já está na mão');
  assert.equal(await page.locator('[data-controller=player]').count(),1);
  assert.equal(await page.locator('[data-controller=bot]').count(),7);
  assert.equal(await page.locator('#owned-name').textContent(),battle.cards.find(c=>c.controller==='player').name);
  await page.waitForFunction(()=>/Gambit/.test(GOGHOS.Soundtrack.getDebugState().activeTrack||''));
  console.log('PASS banir, escolher e iniciar a batalha com as equipes da seleção.');

  // Reiniciar a série abre uma nova seleção, que só começa depois do fade.
  await page.evaluate(()=>{window.GOGHOS_SELECAO_TESTE.pensar=4000;});
  await page.locator('summary').click();await page.locator('#restart').click();
  const confirm=page.locator('#dialog-actions').getByRole('button',{name:'Reiniciar',exact:true});
  if(await confirm.count())await confirm.click();
  await screen.waitFor();
  assert.equal(await page.evaluate(()=>GoghosSelecaoTela.snapshot().step),0);
  await page.evaluate(()=>{window.GOGHOS_SELECAO_TESTE.pensar=40;});
  const second=await concluirSelecao(page);
  battle=await page.evaluate(()=>GoghosBattle.snapshot());
  assert.equal(battle.phase,'active');
  assert.deepEqual(battle.lineups,{blue:['blue-0','blue-1','blue-2','blue-3'].map(id=>second.picks[id]),red:['red-0','red-1','red-2','red-3'].map(id=>second.picks[id])});
  console.log('PASS reiniciar abre uma nova seleção.');

  // Tempo esgotado: o jogador recebe banimento e escolha automáticos, e a batalha começa sozinha.
  const idle=await browser.newPage({viewport:{width:1280,height:720}});
  idle.on('pageerror',e=>failures.push(String(e)));
  await acelerarSelecao(idle,{pensar:20,turno:500});
  await idle.goto(arena);
  await idle.waitForFunction(()=>GoghosBattle.snapshot().phase==='active',null,{timeout:30000});
  const log=await idle.evaluate(()=>GoghosBattle.snapshot());
  assert.equal(await idle.locator('#selecao').count(),0);
  assert.equal(log.cards.find(c=>c.controller==='player').id,'blue-2');
  console.log('PASS tempo esgotado sorteia o banimento e a escolha do jogador e inicia a batalha.');
  await idle.close();

  // Celular deitado: a seleção acompanha a escala do palco e aceita toque.
  const phone=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
  phone.on('pageerror',e=>failures.push(String(e)));
  await acelerarSelecao(phone,{pensar:20});
  await phone.goto(arena);
  await phone.locator('#selecao').waitFor();
  const box=await phone.locator('#selecao').boundingBox();
  assert(box.x>=-1&&box.y>=-1&&box.x+box.width<=845&&box.y+box.height<=391,'A seleção cabe na tela');
  await phone.waitForFunction(()=>GoghosSelecaoTela.snapshot()?.turn?.seat.controller==='player');
  const tap=phone.locator('.sel-pick[data-index="'+await phone.locator('.sel-pick[data-status=""]').first().getAttribute('data-index')+'"]');
  await tap.tap();
  assert.notEqual(await phone.evaluate(()=>GoghosSelecaoTela.snapshot().selected),null);
  await phone.locator('#sel-confirm').tap();
  await concluirSelecao(phone);
  assert.equal(await phone.evaluate(()=>GoghosBattle.snapshot().phase),'active');
  console.log('PASS seleção no celular deitado.');
  await phone.close();

  // Voltar pelo link faz fade para a recarga antes de sair e a próxima página começa coberta.
  const back=await browser.newPage({viewport:{width:1280,height:720}});
  back.on('pageerror',e=>failures.push(String(e)));
  await acelerarSelecao(back,{pensar:5000});
  await back.goto(arena);
  await back.locator('#selecao').waitFor();
  await back.locator('.sel-back').click();
  await back.locator('#recarga.visivel').waitFor();
  await back.waitForEvent('load');
  assert.equal(await back.locator('#recarga.visivel').count(),1);
  await back.locator('#selecao').waitFor();
  assert.equal(await back.evaluate(()=>sessionStorage.getItem('goghos.recarga')),null);
  await back.close();
  console.log('PASS recarga com fade na entrada, antes da batalha e ao sair pelo link.');

  // Os testes de efeitos ainda podem abrir a lista antiga.
  const list=await browser.newPage();
  await list.goto(arena+'?selecao=lista&personagem=Penxy');
  assert.equal(await list.locator('#owned-character option:checked').textContent(),'Penxy');
  assert.equal(await list.locator('#selecao').count(),0);
  await list.close();
  assert.deepEqual(failures,[],'Erros no navegador: '+JSON.stringify(failures));
  console.log('PASS atalho de testes com a lista antiga.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
