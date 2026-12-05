// v0.84.0 (modo temporário): seleção sem banimentos pela interface — opção na pergunta do modo e ?banimentos=0.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,acelerarSelecao,concluirSelecao}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html';
const shots=process.env.SHOT||'';
async function newPage(browser){
 const page=await browser.newPage({viewport:{width:1600,height:900}});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text());});
 return {page,errors};
}
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  // 1) Pergunta do modo: marcar "Pular banimentos" e escolher 1 Jogador → a seleção começa nas escolhas.
  {
   const {page,errors}=await newPage(browser);
   await page.goto(arena);
   await page.locator('.sel-modo').waitFor();
   const box=page.locator('#sel-sem-bans');
   assert.equal(await box.isChecked(),false,'por padrão, com banimentos');
   await box.check();
   if(shots)await page.screenshot({path:shots+'/sem-bans-modo.png'});
   await page.locator('.sel-modo [data-modo="solo"]').click();
   const s=await page.evaluate(()=>GoghosSelecaoTela.snapshot());
   assert.equal(s.turn.type,'pick');assert.equal(s.bans.length,0);
   // v0.88.0: os deuses ficam fora da seleção (selo DEUS) e ninguém é banido automaticamente.
   for(const name of ['Zeneerian','Zédia'])assert.equal(await page.locator('.sel-pick[aria-label^="'+name+', deus"]').count(),1,name+' marcado como deus');
   assert.equal(await page.locator('.sel-pick[aria-label*=", banido"]').count(),0,'sem banidos automáticos');
   assert(await page.locator('#selecao.sel-sem-bans').count(),'áreas de banidos ocultas');
   // v0.95.0: sem áreas de banidos nos cantos; a fase já abre como ESCOLHA 1/8 e nenhuma faixa leva BANNED.
   assert.match(await page.locator('#sel-phase').textContent(),/^ESCOLHA 1\/8/);
   assert.equal(await page.locator('.sel-pick[data-status="ban"]').count(),0);
   if(shots){await page.waitForTimeout(600);await page.screenshot({path:shots+'/sem-bans-escolha.png'});}
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   pergunta do modo: "Pular banimentos" começa nas escolhas, sem banidos e com Zeneerian e Zédia como deuses');
  }
  // 2) Pelo endereço, até a batalha: oito escolhas, nenhum banido.
  {
   const {page,errors}=await newPage(browser);
   await acelerarSelecao(page);
   await page.goto(arena+(arena.includes('?')?'&':'?')+'jogadores=1&banimentos=0');
   const r=await concluirSelecao(page,{personagem:['Chama','Sam','Linix','Elish']});
   assert.deepEqual(r.bans,[],'sem banidos');
   const b=await page.evaluate(()=>GoghosBattle.snapshot());
   assert.equal(b.cards.length,8);assert.equal(new Set(b.cards.map(c=>c.name)).size,8);
   const escolha=r.history.find(h=>h.seat==='blue-2').name;
   assert.equal(b.cards.find(c=>c.id==='blue-2').name,escolha,'o jogador joga com o que escolheu');
   assert(!b.cards.some(c=>['Zeneerian','Zédia'].includes(c.name)),'Zeneerian e Zédia fora da partida');
   assert(!b.events.some(e=>/^Banidos:/.test(e.text)),'nenhum banido no registro');
   assert.deepEqual(errors,[]);await page.close();
   console.log('ok   ?banimentos=0: oito escolhas e batalha sem Zeneerian e Zédia');
  }
  // 3) Sem a opção, os banimentos continuam.
  {
   const {page}=await newPage(browser);
   await acelerarSelecao(page);
   await page.goto(arena+(arena.includes('?')?'&':'?')+'jogadores=1');
   await page.locator('#selecao').waitFor();
   assert.equal(await page.evaluate(()=>GoghosSelecaoTela.snapshot().turn.type),'ban');
   await page.close();
  }
  console.log('PASS sem banimentos: opção na pergunta do modo (sem banidos; Zeneerian e Zédia são deuses), ?banimentos=0 e padrão com banimentos.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
