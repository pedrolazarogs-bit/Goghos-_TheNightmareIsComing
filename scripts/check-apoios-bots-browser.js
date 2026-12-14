// v1.7.1: os bots aliados têm a própria mão de apoios e usam na vez deles quando precisam. Na arena, com a Bandeide do
// Mike carregada e a Elish ferida, o Mike cura a Elish na vez dele; a mão do jogador fica igual.
// Uso: ARENA_URL=http://127.0.0.1:8301/arena-batalha.html node scripts/check-apoios-bots-browser.js
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,lista}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8301/arena-batalha.html';
const shots=process.env.SHOT||'';
const LINEUP={blue:['Cavaleiro','Mike','Elish','Zuri'],red:['Sam','Fonior','Petra','Barn']};
// Escalação fixa; a vez é do Mike (bot aliado), com a mão dele [Bandeide pronta] e a Elish ferida.
const patch=`
;(()=>{const m=window.GoghosBattleLab,idx=n=>m.roster.indexOf(n);
window.GoghosBattleLab={...m,start(s,now){const r=m.start(s,now,{blue:${JSON.stringify(LINEUP.blue)}.map(idx),red:${JSON.stringify(LINEUP.red)}.map(idx),player:'blue-0'});
 if(r&&s.phase==='active'){
  for(const c of s.cards){c.status=[];c.maxHp=c.hp=c.team==='blue'?5000:4000;}
  const elish=s.cards.find(c=>c.name==='Elish');elish.hp=elish.maxHp-300;
  const mike=s.cards.find(c=>c.name==='Mike');
  s.supports[mike.id]=[{id:'bandeide',instanceId:'t-mike',status:'ready',targetId:null,deck:true,charge:3,need:3,uses:0},null,null];
  for(const k of Object.keys(s.supports))if(k!=='blue'&&k!==mike.id)s.supports[k]=[null,null,null];
  s.cursor=s.order.indexOf(mike.id);s.blockedTurn='';}return r;}};})();`;
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1600,height:900}});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text());});
  await page.route(/\/js\/penxy\/battle\.js(\?|$)/,async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text())+patch});});
  await page.goto(lista(arena));
  await page.getByRole('button',{name:'Iniciar batalha'}).click();
  await page.waitForFunction(()=>window.GoghosBattle?.snapshot().phase==='active'&&!document.querySelector('#recarga.visivel'),null,{timeout:60000});
  const antes=await page.evaluate(()=>GoghosBattle.snapshot());
  const mike=antes.cards.find(c=>c.name==='Mike'),elish=antes.cards.find(c=>c.name==='Elish');
  const mao=antes.supports.blue.map(x=>x&&[x.id,x.status]);
  assert.equal(antes.supports[mike.id][0].id,'bandeide','o Mike tem a mão dele');
  // Na vez dele, o Mike usa a Bandeide na Elish (a IA vê o aliado ferido).
  await page.waitForFunction(id=>GoghosBattle.snapshot().events.some(e=>/^Bandeide · \+70 PV em Elish/.test(e.text)),mike.id,{timeout:30000});
  const s=await page.evaluate(()=>GoghosBattle.snapshot());
  assert.equal(s.cards.find(c=>c.id===elish.id).hp,5000-300+70,'a Elish recebeu os 70');
  assert.equal(s.supports[mike.id][0].charge,0,'a carta do Mike volta a carregar');
  assert.deepEqual(s.supports.blue.map(x=>x&&[x.id,x.status]),mao,'a mão do jogador não mudou');
  const fala=await page.locator('#battle-log, .battle-log, [aria-live]').allTextContents();
  if(shots)await page.screenshot({path:shots+'-apoio-bot.png'});
  assert.deepEqual(errors,[],'sem erros: '+errors.join(' | '));
  console.log('PASS apoios dos bots (v1.7.1): o Mike (bot aliado) usou a Bandeide da mão dele na Elish ferida; a mão do jogador ficou igual.'+(fala.some(t=>/Mike usou Bandeide/.test(t))?' Anúncio "Mike usou Bandeide" na tela.':''));
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});
