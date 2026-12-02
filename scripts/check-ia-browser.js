// IA das batalhas na arena (v0.75.0): a intenção do bot aparece na mensagem enquanto ele pensa e é a jogada feita.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,lista}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html';
// O jogador (Dashow Only, 2 de velocidade) é dos últimos da fila: os bots jogam antes.
const lineup={blue:['Dashow Only','Endrik','Elish','Zuri'],red:['Petra','Cavaleiro','DD-X','Sam']};
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1600,height:900}});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text());if(m.type()==='warning'&&/IA das batalhas/.test(m.text()))errors.push(m.text());});
  await page.route(/\/js\/penxy\/battle\.js(\?|$)/,async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text())+`
;(()=>{const m=window.GoghosBattleLab,idx=n=>m.roster.indexOf(n);window.GoghosBattleLab={...m,start(s,now){const r=m.start(s,now,{blue:${JSON.stringify(lineup.blue)}.map(idx),red:${JSON.stringify(lineup.red)}.map(idx),player:'blue-0'});if(r&&s.phase==='active')for(const c of s.cards)c.status=c.status.filter(e=>e.type!=='stone');return r;}};})();`});});
  await page.goto(lista(arena));
  await page.getByRole('button',{name:'Iniciar batalha'}).click();
  await page.waitForFunction(()=>window.GoghosBattle?.snapshot().phase==='active'&&!document.querySelector('#recarga.visivel'));
  assert.equal(await page.evaluate(()=>typeof GoghosIA?.decide),'function','IA carregada na arena');
  const seen=[];
  for(let i=0;i<3;i++){
   // Espera um bot pensando: a mensagem traz a intenção depois do nome e da equipe.
   const thinking=await page.waitForFunction(()=>{const s=GoghosBattle.snapshot(),c=s.cards.find(c=>c.id===s.order[s.cursor]);const t=document.getElementById('battle-message')?.textContent||'';
    return !s.busy&&c?.controller==='bot'&&/bot da equipe \S+ · \S/.test(t)?{text:t,actor:c.id,name:c.name,rev:s.revision}:false;},null,{timeout:30000,polling:100}).then(h=>h.jsonValue());
   seen.push(thinking.text);
   // A jogada sai no fim da espera e combina com a intenção (o alvo anunciado é atingido, ou a habilidade é usada).
   await page.waitForFunction(rev=>GoghosBattle.snapshot().revision!==rev,thinking.rev,{timeout:15000});
   await page.waitForFunction(()=>!GoghosBattle.snapshot().busy,null,{timeout:30000});
   const events=await page.evaluate(()=>GoghosBattle.snapshot().events.slice(0,12).map(e=>e.text));
   const intent=thinking.text.split(' · ').slice(2).join(' · ');
   const target=/(?:eliminar|ataca) (.+?)(?: \(|$)/.exec(intent)?.[1];
   if(target)assert(events.some(t=>t.startsWith(thinking.name+' → '+target)||t.includes(thinking.name)&&t.includes(target)),'A jogada combina com a intenção: '+intent+' · '+events.slice(0,3).join(' | '));
   else assert(events.some(t=>t.includes(thinking.name)),'O bot agiu: '+intent);
  }
  console.log(seen.map(t=>'  '+t).join('\n'));
  assert.deepEqual(errors,[]);
  console.log('PASS IA na arena: intenção do bot na mensagem e jogada igual à intenção, sem erros.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
