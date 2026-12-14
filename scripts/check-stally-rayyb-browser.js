// v1.4.0: efeitos da Stally (stally-efeitos.js) e da Rayyb (rayyb-efeitos.js) na arena, pelas referências do autor.
// Stally: carta nova (530/90), Kick com o combo de chutes, Voadora com o dado do jogo no dado 3D (1 acerta, 5 erra), estrelinhas do
// stun com o contador na arte do alvo e uma estrelinha a menos a cada vez perdida. Rayyb: Sleeping Pill, Soninho (1 por rodada),
// "Zzz" na arte do alvo e o dado de acordar na vez dele.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,lista}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html';
const shots=process.env.SHOT||'';
// Escalação fixa (nenhum Fighter ou Assassin no time vermelho: sem Parry nem esquiva) e vida alta para ninguém cair.
// window.__KICK e window.__WAKE fixam o d6 da Voadora e o de acordar. v1.5.0: as mãos de apoio do deck (que carregam com os
// turnos corridos e os bots usam) ficam vazias, para nenhum escudo ou bônus de dano mudar os números conferidos aqui.
function patch(lineup){
 return `
;(()=>{const m=window.GoghosBattleLab,idx=n=>m.roster.indexOf(n);
window.GoghosBattleLab={...m,start(s,now){const r=m.start(s,now,{blue:${JSON.stringify(lineup.blue)}.map(idx),red:${JSON.stringify(lineup.red)}.map(idx),player:'blue-0'});
 if(r&&s.phase==='active'){s.cursor=s.order.indexOf('blue-0');s.blockedTurn='';s.supports={blue:[null,null,null],red:[null,null,null]};for(const c of s.cards){c.status=[];c.maxHp=c.hp=c.team==='blue'?5000:4000;}}return r;}};})();`;
}
async function open(browser,lineup){
 const page=await browser.newPage({viewport:{width:1600,height:900}});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text());});
 await page.route(/\/js\/penxy\/battle\.js(\?|$)/,async route=>{const r=await route.fetch();let body=await r.text();
  const kick='const face=roll(s,c,now,plannedRoll),kick=',wake='const face=roll(s,c,now),woke=face<=2;';
  assert(body.includes(kick)&&body.includes(wake),'regras da Voadora e do Soninho no motor');
  body=body.replace(kick,'const face=roll(s,c,now,window.__KICK||plannedRoll),kick=').replace(wake,'const face=roll(s,c,now,window.__WAKE||undefined),woke=face<=2;');
  await route.fulfill({response:r,body:body+patch(lineup)});});
 // Espiões: cada chamada dos efeitos novos, com as opções recebidas e se a cena desenhou no canvas da arena.
 await page.addInitScript(()=>{window.FX=[];addEventListener('DOMContentLoaded',()=>{
  const spy=(obj,key,tag)=>{const f=obj[key];obj[key]=function(a,b,o){
   const op=typeof b==='object'&&b&&!(b instanceof Element)?b:o||{};
   const reg={tag,de:a?.dataset?.battleCard||a?.parentElement?.dataset?.battleCard||null,host:!!a?.classList?.contains('card-fx-host'),
    alvo:b instanceof Element?b.dataset.battleCard:null,op:JSON.parse(JSON.stringify(op,(k,v)=>typeof v==='function'?'fn':k==='signal'?'signal':v)),canvas:false,fim:null};
   window.FX.push(reg);
   const olho=setInterval(()=>{if([...document.querySelectorAll('body > canvas')].some(c=>c.style.zIndex==='99999'))reg.canvas=true;},40);
   return Promise.resolve(f.apply(this,arguments)).then(r=>{clearInterval(olho);reg.fim=r===undefined?true:r;return r;});};};
  for(const k of ['chute','voadora','stun','passaTurno'])spy(Efeitos.stally,k,'stally.'+k);
  for(const k of ['ataque','soninho','tentarAcordar','dormir'])spy(Efeitos.rayyb,k,'rayyb.'+k);
 });});
 await page.goto(lista(arena));
 await page.getByRole('button',{name:'Iniciar batalha'}).click();
 await page.waitForFunction(()=>window.GoghosBattle?.snapshot().phase==='active'&&!document.querySelector('#recarga.visivel'),null,{timeout:60000});
 await page.waitForFunction(()=>!GoghosBattle.snapshot().busy,null,{timeout:30000});
 await page.waitForTimeout(400);
 return {page,errors};
}
const snap=page=>page.evaluate(()=>GoghosBattle.snapshot());
const card=(s,id)=>s.cards.find(c=>c.id===id);
const calls=(page,tag)=>page.evaluate(t=>window.FX.filter(x=>x.tag===t),tag);
const myTurn=page=>page.waitForFunction(()=>{const s=GoghosBattle.snapshot();return s.phase==='active'&&!s.busy&&s.order[s.cursor]==='blue-0';},null,{timeout:180000,polling:200});
const done=(page,tag,n=1)=>page.waitForFunction(([t,n])=>window.FX.filter(x=>x.tag===t&&x.fim).length>=n,[tag,n],{timeout:30000});
async function attack(page,id){await page.locator('[data-battle-card="'+id+'"] .card-hit').click({force:true});await page.locator('.tc-atk').click();}
async function ability(page,id,name){await page.locator('[data-battle-card="'+id+'"] .card-hit').click({force:true});await page.locator('.tc-ability').click();
 const option=page.getByRole('button',{name});if(await option.waitFor({timeout:1500}).then(()=>true,()=>false))await option.first().click();}
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  // 1) Stally: carta nova, Voadora com 1 (acerta, 170, stun de 3) e Kick (90 com o combo de chutes).
  {
   const {page,errors}=await open(browser,{blue:['Stally','Elish','Zuri','Mike'],red:['Unicorn','Petra','Linix','Elish']});
   let s=await snap(page);
   assert.deepEqual([card(s,'blue-0').name,card(s,'blue-0').atk,card(s,'blue-0').speed],['Stally',90,3]);
   const face=await page.locator('[data-battle-card="blue-0"] .revised-face image').getAttribute('href');
   assert.equal(face,'assets/arena/stally.webp','a carta usa a arte nova do autor');
   assert.equal(await page.locator('[data-battle-card="blue-0"] .revised-face .printed-attack').textContent(),'90');
   if(shots)await page.locator('[data-battle-card="blue-0"]').screenshot({path:shots+'/stally-carta.png'});
   await page.evaluate(()=>{window.__KICK=1;});
   const before=card(s,'red-0').hp;
   await ability(page,'red-0',/Voadora em/);
   await page.waitForFunction(()=>window.FX.some(x=>x.tag==='stally.voadora'),null,{timeout:15000});
   if(shots){await page.waitForTimeout(2600);await page.screenshot({path:shots+'/stally-voadora.png'});}
   await done(page,'stally.voadora');
   const [v]=await calls(page,'stally.voadora');
   assert.deepEqual([v.de,v.alvo,v.op.resultado,v.op.dano,v.op.selo,v.op.stun,v.op.turnos,v.op.signal,v.op.pausado,v.canvas],
    ['blue-0','red-0',1,170,true,false,3,'signal','fn',true],'Voadora: '+JSON.stringify(v));
   assert.deepEqual(v.fim,{resultado:1,dano:170,atordoou:true,errou:false});
   await page.waitForFunction(()=>!GoghosBattle.snapshot().busy||GoghosBattle.snapshot().order[GoghosBattle.snapshot().cursor]!=='blue-0',null,{timeout:20000});
   s=await snap(page);
   assert.equal(before-card(s,'red-0').hp,170,'a Unicorn perde os 170 mostrados');
   assert(s.events.some(e=>/Voadora · em Unicorn · 1 no d6 · acertou e atordoou por 3 turnos/.test(e.text)));
   // As estrelinhas com o contador ficam na camada sobre a arte da Unicorn.
   await page.waitForFunction(()=>!!document.querySelector('[data-battle-card="red-0"] .card-fx-host [aria-label^="Atordoado"]'),null,{timeout:20000});
   if(shots)await page.locator('[data-battle-card="red-0"]').screenshot({path:shots+'/stally-stun.png'});
   // v1.7.0: o stun conta turnos corridos. No fim do primeiro turno depois da Voadora (de qualquer carta) uma estrelinha vai
   // embora (faltam 2); se a vez da Unicorn cair nesse meio, ela perde a vez.
   await page.waitForFunction(()=>window.FX.some(x=>x.tag==='stally.passaTurno'&&x.fim!==null),null,{timeout:120000});
   const [p]=await calls(page,'stally.passaTurno');
   assert.equal(p.fim,2,'faltam 2 depois do primeiro turno corrido');
   assert(p.host,'a estrelinha sai da camada sobre a arte');
   s=await snap(page);
   assert(s.events.filter(e=>/^Unicorn · Atordoado/.test(e.text)).every(e=>/^Unicorn · Atordoado · faltam [1-3] turnos? corridos?$/.test(e.text)),'vez perdida em turnos corridos');
   assert([2,1].includes(card(s,'red-0').status.find(e=>e.type==='stun')?.ownTurns),'o stun desce 1 por turno corrido');
   // Kick: o ataque comum com o combo de três chutes e o dano real (90).
   await myTurn(page);
   const hp=card(await snap(page),'red-1').hp;
   await attack(page,'red-1');
   await done(page,'stally.chute');
   const [k]=await calls(page,'stally.chute');
   assert.deepEqual([k.de,k.alvo,k.op.dano,k.canvas],['blue-0','red-1',90,true],'Kick: '+JSON.stringify(k));
   await page.waitForFunction(()=>!GoghosBattle.snapshot().busy||GoghosBattle.snapshot().order[GoghosBattle.snapshot().cursor]!=='blue-0',null,{timeout:20000});
   assert.equal(hp-card(await snap(page),'red-1').hp,90);
   // Voadora com 5: erra, sem dano e sem stun; o efeito mostra o erro.
   await myTurn(page);
   await page.evaluate(()=>{window.__KICK=5;});
   const hp2=card(await snap(page),'red-2').hp;
   await ability(page,'red-2',/Voadora em/);
   await done(page,'stally.voadora',2);
   const m=(await calls(page,'stally.voadora'))[1];
   assert.deepEqual([m.alvo,m.op.resultado,m.op.dano,m.op.selo],['red-2',5,null,false]);
   assert.deepEqual(m.fim,{resultado:5,dano:0,atordoou:false,errou:true});
   await page.waitForFunction(()=>!GoghosBattle.snapshot().busy||GoghosBattle.snapshot().order[GoghosBattle.snapshot().cursor]!=='blue-0',null,{timeout:20000});
   s=await snap(page);
   assert.equal(card(s,'red-2').hp,hp2);assert(!card(s,'red-2').status.some(e=>e.type==='stun'));
   assert.equal(await page.locator('[data-battle-card="red-2"] .card-fx-host [aria-label^="Atordoado"]').count(),0);
   assert.deepEqual(errors,[]);
   console.log('ok   Stally: carta nova (90/530), Voadora com 1 (170 e stun de 3, estrelinhas na arte), uma estrelinha a menos por turno corrido, Kick (90) e Voadora com 5 (erra)');
   await page.close();
  }
  // 2) Rayyb: Soninho (o "Zzz" fica na arte), 1 por rodada, dado de acordar com 6 (continua dormindo) e Sleeping Pill.
  {
   const {page,errors}=await open(browser,{blue:['Rayyb','Elish','Zuri','Mike'],red:['Unicorn','Petra','Linix','Elish']});
   await page.evaluate(()=>{window.__WAKE=6;});
   await ability(page,'red-0',/Adormecer/);
   await done(page,'rayyb.soninho');
   const [z]=await calls(page,'rayyb.soninho');
   assert.deepEqual([z.de,z.alvo,z.op.dormir,z.op.signal,z.op.pausado,z.canvas],['blue-0','red-0',false,'signal','fn',true],'Soninho: '+JSON.stringify(z));
   await page.waitForFunction(()=>!!document.querySelector('[data-battle-card="red-0"] .card-fx-host [aria-label="Dormindo"]'),null,{timeout:20000});
   if(shots)await page.locator('[data-battle-card="red-0"]').screenshot({path:shots+'/rayyb-zzz.png'});
   // Na vez da Unicorn: o dado de acordar mostra 6 e ela continua dormindo.
   await page.waitForFunction(()=>window.FX.some(x=>x.tag==='rayyb.tentarAcordar'&&x.fim!==null),null,{timeout:120000});
   const [w]=await calls(page,'rayyb.tentarAcordar');
   assert.deepEqual([w.host,w.op.resultado],[true,6]);assert.deepEqual(w.fim,{resultado:6,acordou:false});
   let s=await snap(page);
   assert(card(s,'red-0').status.some(e=>e.type==='sleep'));
   assert(s.events.some(e=>e.text==='Unicorn continua dormindo (6 no d6).'));
   // Na vez seguinte da Rayyb, o Soninho já foi usado nesta rodada: a opção não aparece.
   await myTurn(page);
   const ops=await page.evaluate(()=>GoghosBattleLab.options(GoghosBattle.snapshot(),GoghosBattle.snapshot().cards.find(c=>c.id==='blue-0'),'player').map(o=>o.action));
   assert(!ops.includes('sleep'),'Soninho só 1 vez por rodada');
   // Sleeping Pill: a pílula estoura em gás com o dano real e não faz dormir.
   const hp=card(await snap(page),'red-1').hp;
   await attack(page,'red-1');
   await done(page,'rayyb.ataque');
   const [a]=await calls(page,'rayyb.ataque');
   assert.deepEqual([a.de,a.alvo,a.op.dano,a.op.soninho,a.canvas],['blue-0','red-1',90,false,true],'Sleeping Pill: '+JSON.stringify(a));
   await page.waitForFunction(()=>!GoghosBattle.snapshot().busy||GoghosBattle.snapshot().order[GoghosBattle.snapshot().cursor]!=='blue-0',null,{timeout:20000});
   s=await snap(page);
   assert.equal(hp-card(s,'red-1').hp,90);assert(!card(s,'red-1').status.some(e=>e.type==='sleep'));
   assert.deepEqual(errors,[]);
   console.log('ok   Rayyb: Soninho com o "Zzz" na arte, 1 por rodada, dado de acordar (6: continua dormindo) e Sleeping Pill (90)');
   await page.close();
  }
  console.log('PASS Stally e Rayyb: efeitos do autor na arena, com o dado do jogo, o dano real e os estados na arte das cartas, sem erros.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
