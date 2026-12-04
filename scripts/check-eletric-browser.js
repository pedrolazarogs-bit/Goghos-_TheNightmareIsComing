// v0.90.1: Eletric na arena com os valores da ficha do autor — carta viva (5 VEL, fôlego 1, mana 3, 200 ATK, 200 de vida),
// painel com o 3000W passivo e a ficha ilustrada, e o golpe em área de 200 em cada oponente.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,lista}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html';
const shots=process.env.SHOT||'';
const RED=['Mike','Penxy','Endrik','Nully'];   // sem Fighters/Tanks (Parry e redução) e sem cura
function patch(){
 return `
;(()=>{const m=window.GoghosBattleLab,idx=n=>m.roster.indexOf(n);
window.GoghosBattleLab={...m,start(s,now){const r=m.start(s,now,{blue:['Eletric','Elish','Zuri','Unicorn'].map(idx),red:${JSON.stringify(RED)}.map(idx),player:'blue-0'});
 if(r&&s.phase==='active'){s.cursor=s.order.indexOf('blue-0');s.blockedTurn='';for(const c of s.cards){c.status=[];c.hp=c.maxHp;}}return r;}};})();`;
}
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1600,height:900}});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text());});
  await page.route(/\/js\/penxy\/battle\.js(\?|$)/,async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text())+patch()});});
  await page.goto(lista(arena));
  await page.getByRole('button',{name:'Iniciar batalha'}).click();
  await page.waitForFunction(()=>window.GoghosBattle?.snapshot().phase==='active'&&!document.querySelector('#recarga.visivel'));
  await page.waitForFunction(()=>!GoghosBattle.snapshot().busy,null,{timeout:30000});
  await page.waitForTimeout(500);
  const s0=await page.evaluate(()=>GoghosBattle.snapshot());
  const e=s0.cards.find(c=>c.id==='blue-0');
  assert.equal(e.name,'Eletric');
  assert.deepEqual([e.maxHp,e.hp,e.atk,e.speed,e.mana],[200,200,200,5,3],'Eletric entra com os valores da ficha');
  // Carta viva: os números escritos pelo jogo na carta virgem são os da ficha.
  const printed=await page.evaluate(()=>{
   const card=[...document.querySelectorAll('[data-battle-card="blue-0"]')].find(el=>el.querySelector('.printed-speed'))||document.querySelector('[data-battle-card="blue-0"]');
   const get=(root,k)=>root?.querySelector('.printed-'+k)?.textContent.trim()??null;
   const live=document.querySelector('.live-card');
   return {card:{speed:get(card,'speed'),breath:get(card,'breath'),mana:get(card,'mana'),attack:get(card,'attack'),life:get(card,'life'),name:get(card,'name'),attackName:get(card,'attack-name')},
    live:live?{speed:get(live,'speed'),breath:get(live,'breath'),mana:get(live,'mana'),attack:get(live,'attack'),life:get(live,'life')}:null};
  });
  for(const where of ['card','live'])if(printed[where]){
   const p=printed[where];
   assert.equal(p.speed,'5',where+': velocidade');assert.equal(p.breath,'1',where+': fôlego');assert.equal(p.mana,'3',where+': mana');
   assert.equal(p.attack,'200',where+': ataque');assert.equal(p.life,'200',where+': vida');
  }
  assert(printed.card.speed!==null,'a carta da Eletric tem os valores escritos');
  if(printed.card.attackName!==null)assert.match(printed.card.attackName,/3000w/,'nome do ataque impresso');
  // Painel da carta: 3000W passivo em área e a ficha ilustrada enviada pelo autor.
  await page.locator('[data-battle-card="blue-0"] .card-hit').click({force:true});
  await page.waitForFunction(()=>!document.querySelector('#card-info').hidden&&/Eletric/.test(document.querySelector('#card-info strong').textContent));
  const info=await page.evaluate(()=>{const b=document.querySelector('#card-info'),a=b.querySelector('.character-sheet');return {strong:b.querySelector('strong').textContent,p:b.querySelector('p').textContent,small:b.querySelector('small').textContent,sheet:a.hidden?null:a.getAttribute('href')};});
  assert.match(info.strong,/Eletric · Mago/);
  assert.match(info.p,/200\/200 PV · 200 ATQ · 5 VEL · 1 Fôlego/);
  assert.match(info.small,/3000W · Passivo · Dano em área: eletrocuta todos os oponentes em um só golpe\./);
  assert.equal(info.sheet,'assets/arena/character-sheets/eletric.webp');
  const ficha=await page.evaluate(async src=>{const img=new Image();img.src=src;await img.decode();return [img.naturalWidth,img.naturalHeight];},info.sheet);
  assert.deepEqual(ficha,[1280,1707],'ficha ilustrada carrega');
  if(shots)await page.screenshot({path:shots+'-painel.png'});
  await page.keyboard.press('Escape').catch(()=>{});
  // Golpe: 1 de mana, 200 no alvo e 200 em cada outro oponente (Mike e Endrik caem no mesmo golpe).
  const alvo=s0.cards.find(c=>c.team==='red'&&c.name==='Penxy');
  await page.locator('[data-battle-card="'+alvo.id+'"] .card-hit').click({force:true});
  await page.locator('.tc-atk').click();
  const mana=page.getByRole('button',{name:/^1 mana$/i});
  if(await mana.waitFor({timeout:2500}).then(()=>true,()=>false))await mana.click();
  await page.waitForFunction(()=>(GoghosBattle.snapshot().stats?.['blue-0']?.attacks||0)>=1,null,{timeout:20000});
  const s1=await page.evaluate(()=>GoghosBattle.snapshot());
  const st=s1.stats['blue-0'];
  const esperado=s0.cards.filter(c=>c.team==='red').reduce((n,c)=>n+Math.min(c.hp,200),0);
  assert.equal(st.damage,esperado,'3000w: 200 em cada oponente ('+esperado+' no total)');
  assert.equal(st.kills,2,'Mike (130) e Endrik (160) caem no mesmo golpe');
  for(const n of ['Mike','Endrik'])assert.equal(s1.cards.find(c=>c.team==='red'&&c.name===n).hp,0,n+' eliminado');
  assert.equal(s1.cards.find(c=>c.id==='blue-0').mana,2,'o golpe gastou 1 de mana');
  if(shots)await page.screenshot({path:shots+'-golpe.png'});
  assert.deepEqual(errors,[],'sem erros no console');
  console.log('ok eletric (navegador): carta 5/1/3/200/200, painel 3000W com ficha e golpe em área de '+esperado+' (2 abates)');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
