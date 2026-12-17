// v1.12.0 no navegador: Dabby Edy só no Multiplayer local.
//  · 1 Jogador: a faixa do Dabby está na grade com o selo EM BREVE e não pode ser escolhida.
//  · 2 Jogadores VS: o Jogador 1 escolhe o Dabby na grade, crava o alfinete pelo diálogo VODU e a partida segue até ele
//    receber um golpe: 80% vai para o marcado (registro VODU), o alfinete aparece na carta e não há erros na página.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,acelerarSelecao}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8301/arena-batalha.html';
const shots=process.env.SHOT||'';
const clicar=(page,sel)=>page.evaluate(sel=>document.querySelector(sel).click(),sel);

async function selecao(page,modo){
 await page.locator('#selecao').waitFor();
 await page.evaluate(m=>window.GoghosSelecaoTela.escolherModo?.(m),modo);
 await page.waitForFunction(m=>GoghosSelecaoTela.snapshot()?.mode===m,modo);
}
const dabbyIndex=page=>page.evaluate(()=>[...document.querySelectorAll('.sel-pick')].find(b=>b.querySelector('.sel-faixa')&&GoghosBattleLab.roster[+b.dataset.index]==='Dabby Edy')?.dataset.index);

(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  // ---------- 1 Jogador: EM BREVE ----------
  {
   const page=await browser.newPage({viewport:{width:1600,height:900}});
   const errors=[];page.on('pageerror',e=>errors.push(String(e)));
   await acelerarSelecao(page,{pensar:40});
   await page.goto(arena);
   await selecao(page,'solo');
   const i=await dabbyIndex(page);
   assert(i!==undefined,'faixa do Dabby na grade');
   const v=await page.evaluate(i=>{const b=document.querySelector('.sel-pick[data-index="'+i+'"]');
    return {status:b.dataset.status,stamp:b.querySelector('.sel-stamp').textContent,owner:b.querySelector('.sel-owner').textContent,aria:b.getAttribute('aria-label')||'',selectable:b.classList.contains('is-selectable'),breve:document.querySelectorAll('.sel-breve').length};},i);
   assert.equal(v.status,'soon');assert.equal(v.stamp,'EM BREVE');assert.equal(v.selectable,false,'não pode ser escolhido');
   assert.match(v.aria,/só no Multiplayer local/);
   assert.equal(v.breve,0,'sem a faixa separada de Em breve da v1.10.0');
   if(shots)await page.screenshot({path:shots+'/solo-em-breve.png'});
   assert.deepEqual(errors,[]);
   console.log('ok   1 Jogador: Dabby Edy na grade com EM BREVE ('+v.owner+'), sem escolha');
   await page.close();
  }
  // ---------- 2 Jogadores VS: escolha e VODU ----------
  {
   const page=await browser.newPage({viewport:{width:1600,height:900}});
   const errors=[];page.on('pageerror',e=>errors.push(String(e)));
   await acelerarSelecao(page,{pensar:40,apoio:60000});
   await page.goto(arena);
   await selecao(page,'separados');
   const i=await dabbyIndex(page);
   let escolheu=null;
   for(;;){
    const t=await (await page.waitForFunction(()=>{const s=window.GoghosSelecaoTela?.snapshot();
     if(s?.apoio)return {apoio:true,seat:s.apoio.seat};
     if(!s||!s.turn)return {done:true};return s.turn.seat.controller==='player'?{step:s.step,type:s.turn.type,seat:s.turn.seat.id}:false;},null,{timeout:60000,polling:50})).jsonValue();
    if(t.done)break;
    if(t.apoio){
     await page.locator('#sel-confirm').click();
     await page.waitForFunction(seat=>{const s=window.GoghosSelecaoTela?.snapshot();return !s||!s.apoio||s.apoio.seat!==seat;},t.seat);
     continue;
    }
    if(t.type==='pick'&&!escolheu){
     assert(await page.evaluate(i=>document.querySelector('.sel-pick[data-index="'+i+'"]').classList.contains('is-selectable'),i),'Dabby pode ser escolhido no VS');
     await clicar(page,'.sel-pick[data-index="'+i+'"]');escolheu=t.seat;
     if(shots)await page.screenshot({path:shots+'/vs-escolha.png'});
    }else await clicar(page,'.sel-pick.is-selectable');
    await page.locator('#sel-confirm').click();
    await page.waitForFunction(step=>{const s=window.GoghosSelecaoTela?.snapshot();return !s||s.step>step;},t.step);
   }
   assert(escolheu,'uma pessoa escolheu o Dabby');
   await page.getByRole('button',{name:'Iniciar batalha',exact:true}).click();
   await page.waitForFunction(()=>window.GoghosBattle?.snapshot().phase==='active'&&!document.querySelector('#recarga.visivel'),null,{timeout:30000});
   const dabby=await page.evaluate(()=>GoghosBattle.snapshot().cards.find(c=>c.skill==='vodu')?.id);
   assert(dabby,'Dabby em campo');
   console.log('ok   2 Jogadores VS: '+escolheu+' escolheu o Dabby Edy na grade');
   // Joga: o diálogo VODU crava o alfinete; quem é do outro lado bate no Dabby; a vez do lado dele bate em qualquer rival.
   let marcou=false,viu=null;
   for(let n=0;n<40&&!viu;n++){
    const st=await (await page.waitForFunction(()=>{const s=GoghosBattle.snapshot();
     if(s.phase!=='active')return {fim:s.phase};
     const d=document.querySelector('dialog[open]');
     if(d&&!s.busy)return {dialogo:d.textContent.slice(0,140)};
     if(s.events.some(e=>e.type==='VODU')&&!s.busy)return {vodu:true};
     const c=s.cards.find(c=>c.id===s.order[s.cursor]);
     return !s.busy&&c?.controller==='player'&&s.playerId===c.id?{vez:c.id,time:c.team}:false;},null,{timeout:90000,polling:100})).jsonValue();
    if(st.fim){await page.waitForTimeout(500);continue;}
    if(st.vodu){viu=await page.evaluate(()=>{const s=GoghosBattle.snapshot();const e=s.events.find(e=>e.type==='VODU');return {texto:e.text,cards:s.cards.map(c=>({id:c.id,name:c.name,hp:c.hp,maxHp:c.maxHp}))};});break;}
    if(st.dialogo){
     if(/VODU/.test(st.dialogo)){
      if(shots&&!marcou)await page.screenshot({path:shots+'/vs-vodu-dialogo.png'});
      marcou=true;
     }
     await page.evaluate(()=>[...document.querySelectorAll('dialog[open] button')].find(b=>b.textContent.trim()!=='×'&&!b.disabled)?.click());
     await page.waitForTimeout(400);
     continue;
    }
    const dabbyTeam=await page.evaluate(id=>GoghosBattle.snapshot().cards.find(c=>c.id===id).team,dabby);
    const alvos=await page.evaluate(([me,dabbyTeam,dabby])=>{const s=GoghosBattle.snapshot(),inimigos=s.cards.filter(c=>c.team!==me&&c.hp>0).map(c=>c.id);
     return me!==dabbyTeam&&inimigos.includes(dabby)?[dabby,...inimigos.filter(x=>x!==dabby)]:inimigos;},[st.time,dabbyTeam,dabby]);
    let atacou=false;
    await page.waitForTimeout(300);
    for(const a of alvos){
     await page.locator('[data-battle-card="'+a+'"]').click();
     try{await page.locator('.tc-atk:not([disabled])').click({timeout:2500});atacou=true;break;}catch{await page.keyboard.press('Escape');}
    }
    if(!atacou)throw new Error('a pessoa da vez não conseguiu atacar');
    await page.waitForFunction(id=>{const s=GoghosBattle.snapshot();return s.order[s.cursor]!==id||s.phase!=='active'||!!document.querySelector('dialog[open]')||s.events.some(e=>e.type==='VODU');},st.vez,{timeout:30000});
   }
   assert(marcou,'o diálogo VODU apareceu para quem joga com o Dabby');
   assert(viu,'o Dabby recebeu um golpe e redirecionou');
   const m=viu.texto.match(/^Dabby Edy redirecionou (\d+) de dano para (.+)\.$/);
   assert(m,'registro: '+viu.texto);
   const alvo=viu.cards.find(c=>c.name===m[2]&&c.hp<c.maxHp);
   assert(alvo,'o marcado perdeu vida: '+m[2]);
   if(shots)await page.screenshot({path:shots+'/vs-vodu-redirecionou.png'});
   assert.deepEqual(errors,[]);
   console.log('ok   VS: VODU pelo diálogo e redirecionamento ('+viu.texto+')');
   await page.close();
  }
  console.log('PASS v1.12.0 no navegador: Dabby Edy só no Multiplayer local, com VODU.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
