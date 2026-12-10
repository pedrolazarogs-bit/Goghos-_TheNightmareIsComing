// v1.0.0: Esquiva e Parry no instante do golpe, na arena real. Para cada cenário, o atacante (azul, quem joga) age
// primeiro contra o defensor (vermelho), com 3000 PV para ninguém cair. Confere:
//  - a defesa toca por contato (contato:true) e, em golpes em série, no ritmo curto (rapido:true), uma por golpe;
//  - a vez só passa depois que a última defesa termina;
//  - o golpe defendido não tira vida, e a carta defendida volta limpa (sem translate, filtro ou transição presos);
//  - na esquiva de um golpe só, a carta se desloca de verdade (a animação da Esquiva voltou);
//  - sem erros no console.
// Cenários com resultado garantido: na esquiva, o defensor fica 6 de VEL à frente (esquiva automática); no Parry, os
// dados do ataque saem 1 (Parry de 1–N sempre vale).
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,lista}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html';
const TODOS=['Unicorn','Sam','Nully','Mike','Penxy','Striker','Vaglar','Linix','Draktar','Elish','Daztirry','Zuri','Rayvilin','Fonior','Rayyb','Dashow Only','Z-Zus','P.ULLYS','Eletric','Endrik','Jonh','Barn','Chama','Stally','Petra','DD-X','Cavaleiro','Sheriff','Sarck'];
const CENARIOS=[
 {atk:'Daztirry',def:'Nully',tipo:'esquiva',golpes:1},
 {atk:'DD-X',def:'Nully',tipo:'esquiva',golpes:2},
 {atk:'Draktar',def:'Sam',tipo:'parry',golpes:2}
];
const patch=c=>`;(()=>{const m=window.GoghosBattleLab,ix=n=>m.roster.indexOf(n);
 window.GoghosBattleLab={...m,start(s,now,choice){
  choice={player:'blue-0',blue:[${JSON.stringify(c.atk)},'Z-Zus','Cavaleiro','Stally'].map(ix),red:[${JSON.stringify(c.def)},'Z-Zus','Cavaleiro','Dashow Only'].map(ix)};
  const r=m.start(s,now,choice);
  if(r){for(const k of s.cards){k.maxHp=k.hp=3000;}
   const a=s.cards.find(k=>k.id==='blue-0'),d=s.cards.find(k=>k.id==='red-0');
   if(${c.tipo==='esquiva'})d.speed=a.speed+6;
   const i=s.order.indexOf('blue-0');s.order.splice(i,1);s.order.splice(s.cursor,0,'blue-0');}
  return r;},
  attack(...args){if(!${c.tipo==='parry'})return m.attack(...args);const real=Math.random;Math.random=()=>0;try{return m.attack(...args);}finally{Math.random=real;}}};})();`;
async function cenario(browser,c){
 const page=await browser.newPage({viewport:{width:1600,height:900}}),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text());});
 await page.addInitScript(all=>{localStorage.setItem('goghos.sanctuary.v1',JSON.stringify({dataVersion:1,reset:'v1.0.0',trophies:1800,characters:all}));},TODOS);
 await page.route(/\/js\/penxy\/battle\.js(\?|$)/,async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text())+patch(c)});});
 const url=new URL(lista(arena));url.searchParams.set('personagem',c.atk);
 await page.goto(url.href);
 await page.getByRole('button',{name:'Iniciar batalha'}).click();
 await page.waitForFunction(()=>window.GoghosBattle?.snapshot().phase==='active'&&!document.querySelector('#recarga.visivel'),null,{timeout:90000});
 await page.evaluate(()=>{
  window.DEF=[];window.T0=performance.now();
  for(const k of ['esquiva','parry']){const orig=Efeitos[k];
   Efeitos[k]=Object.assign(function(card,src,op){const reg={k,alvo:card?.dataset.battleCard,contato:!!op?.contato,rapido:!!op?.rapido,ini:performance.now()-T0,fim:null};DEF.push(reg);
    return Promise.resolve(orig.apply(this,arguments)).finally(()=>{reg.fim=performance.now()-T0;});},orig);}
  window.BUSY=[];let last=null;setInterval(()=>{const b=GoghosBattle.snapshot().busy;if(b!==last){BUSY.push({b,t:performance.now()-T0});last=b;}},16);
  window.DESL=0;const card=document.querySelector('[data-battle-card="red-0"]');
  const g=()=>{const x=parseFloat((card.style.translate||'0').split(' ')[0])||0;DESL=Math.max(DESL,Math.abs(x));requestAnimationFrame(g);};requestAnimationFrame(g);
 });
 await page.waitForFunction(()=>{const s=GoghosBattle.snapshot();return !s.busy&&s.order[s.cursor]==='blue-0';},null,{timeout:60000});
 await page.locator('[data-battle-card="red-0"] .card-hit').click({force:true});
 const atk=page.locator('.tc-atk');await atk.waitFor({timeout:3000}).catch(()=>{});if(await atk.count())await atk.click().catch(()=>{});
 await page.waitForFunction(n=>DEF.length>=n&&DEF.every(d=>d.fim!==null)&&!GoghosBattle.snapshot().busy,c.golpes,{timeout:120000});
 await page.waitForTimeout(500);
 const r=await page.evaluate(()=>{const card=document.querySelector('[data-battle-card="red-0"]'),s=GoghosBattle.snapshot();
  return {DEF,BUSY,DESL,css:card.style.cssText,filtro:getComputedStyle(card).filter,hp:s.cards.find(k=>k.id==='red-0').hp,turno:s.order[s.cursor]};});
 const nome=c.atk+' → '+c.def+' ('+c.tipo+')';
 assert.equal(r.DEF.length,c.golpes,nome+': uma defesa por golpe');
 for(const d of r.DEF){assert.equal(d.k,c.tipo,nome);assert.equal(d.alvo,'red-0',nome);assert(d.contato,nome+': no contato do golpe');assert.equal(d.rapido,c.golpes>1,nome+': ritmo do golpe em série');}
 const ini=r.DEF[0].ini,fim=Math.max(...r.DEF.map(d=>d.fim));
 assert(!r.BUSY.some(x=>!x.b&&x.t>ini&&x.t<fim-40),nome+': a vez não passa antes do fim da defesa');
 assert.equal(r.hp,3000,nome+': golpe defendido não tira vida');
 // Só o estilo inline (o brilho da carta vem do CSS e pulsa sozinho).
 assert(!/translate|transition|filter|!important/.test(r.css),nome+': carta defendida limpa: '+r.css);
 if(c.tipo==='esquiva'&&c.golpes===1)assert(r.DESL>20,nome+': a carta se desloca na esquiva ('+r.DESL+' px)');
 assert.notEqual(r.turno,'blue-0',nome+': a vez passou depois do ataque');
 assert.deepEqual(errors,[],nome+': sem erros');
 await page.close();
 return nome+' · '+r.DEF.length+' defesa(s), '+Math.round(fim-ini)+' ms'+(c.golpes===1&&c.tipo==='esquiva'?', deslocamento '+Math.round(r.DESL)+' px':'');
}
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{for(const c of CENARIOS)console.log('ok',await cenario(browser,c));}
 finally{await browser.close();}
 console.log('PASS defesas no navegador: Esquiva e Parry no contato, uma por golpe, sem dano, carta limpa e a vez só depois da animação.');
})().catch(e=>{console.error(e);process.exit(1);});
