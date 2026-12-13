// v0.90.0: tela de estatísticas no fim de toda partida (vitória e derrota), com recompensas, Tier e perfil salvo.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,lista}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html';
const zip=!/arena-batalha\.html/.test(arena);   // no ZIP não há menu: o botão Menu some
// Encurta as rodadas: na vitória, o vermelho fica só com um card de 1 PV e o jogador age primeiro;
// na derrota, o azul fica só com o jogador (1 PV) e o Mike vermelho age primeiro.
const encurtar=modo=>`
;(()=>{const m=window.GoghosBattleLab,idx=n=>m.roster.indexOf(n),modo=${JSON.stringify(modo)};
const one=f=>(s,...a)=>{const ok=f(s,...a);if(ok){
 if(modo==='vitoria'){s.cards.forEach(c=>{if(c.team==='red')c.hp=c.slot===0?1:0;});s.order=[s.playerId,...s.order.filter(i=>i!==s.playerId)];}
 else{s.cards.forEach(c=>{if(c.team==='blue')c.hp=c.id===s.playerId?1:0;});s.order=['red-0',...s.order.filter(i=>i!=='red-0')];}
 s.cursor=0;}return ok;};
window.GoghosBattleLab={...m,start:one((s,now)=>m.start(s,now,{blue:['Sam','Z-Zus','Elish','Zuri'].map(idx),red:['Mike','Endrik','Petra','DD-X'].map(idx),player:'blue-0'})),continueRound:one(m.continueRound)};})();`;
async function abrir(browser,modo,{viewport={width:1600,height:900},perfil=null}={}){
 const page=await browser.newPage({viewport});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()>=400&&!/favicon/.test(r.url()))errors.push(r.status()+' '+r.url());});
 if(perfil!==null)await page.addInitScript(p=>{if(!sessionStorage.getItem('perfil-posto')){localStorage.setItem('goghos.sanctuary.v1',p);sessionStorage.setItem('perfil-posto','1');}},perfil);
 await page.route(/\/js\/penxy\/battle\.js(\?|$)/,async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text())+encurtar(modo)});});
 await page.goto(lista(arena));
 await page.waitForFunction(()=>!document.querySelector('#recarga.visivel'),null,{timeout:20000});
 await page.getByRole('button',{name:'Iniciar batalha'}).click();
 return {page,errors};
}
const tela=page=>page.locator('section.est[role="dialog"]');
async function esperarTela(page){await tela(page).waitFor({timeout:60000});await page.waitForFunction(()=>GoghosEstatisticas.estado().pronto,null,{timeout:10000});}
const leitura=page=>page.evaluate(()=>{const t=document.querySelector('.est');return {
 titulo:t.querySelector('.est-titulo').textContent,resultado:t.dataset.resultado,
 linhas:[...t.querySelectorAll('.est-linha')].map(l=>l.textContent.replace(/\s+/g,' ').trim()),
 premios:[...t.querySelectorAll('.est-premio')].map(p=>[p.dataset.premio,p.querySelector('b').textContent.replace(/\s+/g,'')]),
 tier:t.querySelector('.est-tier-icone').getAttribute('alt'),tierSrc:t.querySelector('.est-tier-icone').getAttribute('src'),
 arte:t.querySelector('.est-arte img')?.getAttribute('src'),botoes:[...t.querySelectorAll('.est-botao')].map(b=>b.textContent),
 foco:document.activeElement?.textContent,estado:GoghosEstatisticas.estado()};});

(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 try{
  // 1) Vitória: duas rodadas com um golpe do jogador (v1.1.1: o Casual fecha com 2); a tela abre no lugar da comemoração direta.
  {
   const {page,errors}=await abrir(browser,'vitoria');
   for(let r=0;r<2;r++){
    await page.waitForFunction(()=>{const s=GoghosBattle.snapshot();return s.phase==='active'&&!s.busy&&s.order[s.cursor]===s.playerId;},null,{timeout:30000});
    await page.locator('[data-battle-card="red-0"]').click();await page.locator('.tc-atk').click();
   }
   await esperarTela(page);
   assert.match(page.url(),/arena-batalha\.html|batalha\.html/,'continua na arena (a comemoração vem depois)');
   const v=await leitura(page),s=await page.evaluate(()=>GoghosBattle.snapshot());
   assert.equal(s.phase,'finished');assert.equal(s.winner,'blue');
   assert.equal(v.titulo,'VITÓRIA');assert.equal(v.resultado,'vitoria');
   const st=s.stats['blue-0'];assert.equal(Math.max(s.score.blue,s.score.red),2,'Casual: primeiro a 2');assert.equal(st.kills,2,'um abate por rodada');assert.equal(st.attacks,2);
   assert.deepEqual(v.linhas.slice(0,2),['Abates: 2','Dano: '+st.damage]);
   assert.match(v.linhas[2],/^Aproveitamento: (LENDÁRIO|INCRÍVEL|EXCELENTE|ÓTIMO|BOM|REGULAR|RUIM|PÉSSIMO)$/);
   assert.match(v.linhas[3],/^Tempo total em batalha: \d+:\d\d$/);
   // v1.1.0: troféus pela tabela do autor; sozinho na equipe vencedora, quem joga é o MVP (+15%).
   const j=v.estado.jogador,esperado=await page.evaluate(([d,destaque])=>GoghosEstatisticas.recompensas(true,d,'casual',{trofeus:0,destaque}),[j.desempenho,j.destaque]);
   assert.equal(j.destaque,'mvp','MVP: melhor da equipe vencedora');
   assert.deepEqual(j.recompensas,esperado);
   // v1.6.0: a série não dá moedas; as da tela são as das missões da janela (conta nova: "Jogue 1 série" +15 e "Vença 1 série" +35 fecham).
   assert.equal(esperado.moedas,0);assert.equal(j.moedasMissoes,50);
   assert.deepEqual(v.premios,[['moedas','+50'],['xp','+'+esperado.xp],['trofeus','+'+esperado.trofeus],['destaque','MVP']]);
   assert.equal(await page.locator('.est-missao').textContent(),'2 missões concluídas');
   assert.equal(v.tier,'Tier '+j.tier);assert.match(v.tierSrc,new RegExp('tier-'+j.tier.toLowerCase()+'\\.webp$'));
   assert.equal(v.arte,'assets/modos-v089/sam.webp','arte recortada do Sam');
   assert.deepEqual(v.botoes,['Continuar']);assert.equal(v.foco,'Continuar','o foco vai para o botão no fim da entrada');
   for(const n of ['entrada','vitoria','linha','moeda','xp','trofeu','tier'])assert(v.estado.sons.includes(n),'som '+n);
   const perfil=await page.evaluate(()=>JSON.parse(localStorage.getItem('goghos.sanctuary.v1')));
   assert.deepEqual([perfil.coins,perfil.xp,perfil.trophies,perfil.matches],[50,esperado.xp,esperado.trofeus,1],'recompensas no perfil (a conta nova começa com 0 moedas; +50 das missões)');
   assert.equal(perfil.quests.completed,2);
   // Arte presa ao canto de baixo à direita da janela; nada do texto sai da tela.
   const caixa=await page.evaluate(()=>{const a=document.querySelector('.est-arte img').getBoundingClientRect();const t=[...document.querySelectorAll('.est-linha,.est-premio,.est-tier,.est-botao,.est-titulo')].map(e=>e.getBoundingClientRect());
    return {right:a.right,bottom:a.bottom,dentro:t.every(r=>r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight)};});
   assert(Math.abs(caixa.right-1600)<2&&Math.abs(caixa.bottom-900)<2,'arte no canto: '+JSON.stringify(caixa));assert(caixa.dentro,'textos dentro da tela');
   await page.screenshot({path:'/tmp/goghos090-vitoria.png'});
   await Promise.all([page.waitForURL(/vitoria\.html/,{timeout:15000}),page.getByRole('button',{name:'Continuar'}).click()]);
   const url=new URL(page.url());assert.equal(url.searchParams.get('personagem'),'Sam');assert.equal(url.searchParams.get('adversario'),'0');assert.equal(url.searchParams.get('vitorias'),'2','placar real na comemoração');
   assert.deepEqual(errors,[]);await page.close();
   console.log('PASS vitória: estatísticas reais, recompensas pela fórmula, Tier, sons, perfil salvo e Continuar → comemoração.');
  }
  // 2) Derrota: Jogar de novo e Menu; troféus negativos; perfil acumula; Jogar de novo volta à seleção.
  {
   const {page,errors}=await abrir(browser,'derrota',{perfil:JSON.stringify({dataVersion:1,reset:"v1.0.0",coins:500,matches:4,owned:[],xp:40,trophies:10})});
   await esperarTela(page);
   const v=await leitura(page),s=await page.evaluate(()=>GoghosBattle.snapshot());
   assert.equal(s.winner,'red');assert.equal(v.titulo,'DERROTA');
   const j=v.estado.jogador;assert.equal(j.venceu,false);
   const r=await page.evaluate(([d,destaque])=>GoghosEstatisticas.recompensas(false,d,'casual',{trofeus:10,destaque}),[j.desempenho,j.destaque]);
   assert(r.trofeus<0,'derrota tira troféus');
   assert.equal(r.moedas,0);
   assert.deepEqual(v.premios,[['moedas','+'+j.moedasMissoes],['xp','+'+r.xp],['trofeus','-'+Math.abs(r.trofeus)],...(j.destaque?[['destaque',j.destaque.toUpperCase()]]:[])]);
   assert(j.destaque===null||j.destaque==='svp','na derrota só pode ser SVP');
   assert.deepEqual(v.botoes,zip?['Jogar de novo']:['Jogar de novo','Menu']);
   assert(v.estado.sons.includes('derrota'));
   const perfil=await page.evaluate(()=>JSON.parse(localStorage.getItem('goghos.sanctuary.v1')));
   assert.deepEqual([perfil.coins,perfil.xp,perfil.trophies,perfil.matches],[500+j.moedasMissoes,40+r.xp,Math.max(0,10+r.trofeus),5]);
   await page.screenshot({path:'/tmp/goghos090-derrota.png'});
   await page.getByRole('button',{name:'Jogar de novo'}).click();
   await page.getByRole('button',{name:'Iniciar batalha'}).waitFor({timeout:20000});
   assert.equal(await tela(page).count(),0,'a tela fecha ao jogar de novo');
   assert.equal(await page.evaluate(()=>GoghosBattle.snapshot().phase),'ready');
   assert.deepEqual(errors,[]);await page.close();
   console.log('PASS derrota: troféus negativos, Jogar de novo (e Menu fora do ZIP), perfil acumulado e volta à seleção.');
  }
  // 2b) v1.1.1: o botão Menu leva direto ao menu, sem repetir a abertura (e a URL fica limpa).
  if(!zip){
   const {page,errors}=await abrir(browser,'derrota');
   await esperarTela(page);
   await Promise.all([page.waitForURL(/index\.html/,{timeout:20000}),page.getByRole('button',{name:'Menu'}).click()]);
   await page.locator('.cosmos-menu').waitFor({timeout:20000});
   await page.waitForFunction(()=>window.GoghosConta&&document.querySelector('button.cosmos-shop'),null,{timeout:20000});
   const m=await page.evaluate(()=>({intro:GOGHOS.IntroPresenter.isActive(),search:location.search,abertura:!!document.querySelector('[data-act="shell-start"]')}));
   assert.deepEqual(m,{intro:false,search:'?menu=1',abertura:false},'menu direto, sem abertura: '+JSON.stringify(m));
   assert.deepEqual(errors.filter(e=>!/favicon/.test(e)),[]);await page.close();
   console.log('PASS Menu do fim da partida: direto ao menu, sem a abertura.');
  }
  // 3) Dois jogadores, pular a entrada, foco preso na tela e movimento reduzido (dados montados na página).
  {
   const page=await browser.newPage({viewport:{width:1280,height:720}});const errors=[];page.on('pageerror',e=>errors.push(String(e)));
   await page.goto(lista(arena));await page.waitForFunction(()=>window.GoghosEstatisticas&&!document.querySelector('#recarga.visivel'),null,{timeout:20000});
   // A janela modal da preparação deixaria o resto da página inerte (no jogo, a arena fecha a janela antes).
   await page.evaluate(()=>document.getElementById('battle-dialog').close());
   const montar=(reduzido)=>page.evaluate(reduzido=>{const E=GoghosEstatisticas;
    const j=(nome,venceu,d,assento)=>({id:'x',assento,time:'blue',nome,imagem:GoghosBattleLab.deck.find(c=>c.name===nome).image,venceu,abates:2,dano:640,cura:0,desempenho:d,tier:E.tier(d).id,aproveitamento:E.tier(d).nota,recompensas:E.recompensas(venceu,d),placar:[3,1],ms:125000});
    window.__fim=null;E.mostrar({jogadores:[j('Cavaleiro',false,41,1),j('Penxy',true,86,2)],ms:125000,serie:'teste'},{salvar:false,reduzido,continuar:()=>{window.__fim='continuar';}});},reduzido);
   await montar(false);
   assert.equal(await page.locator('.est-quem-botao[aria-pressed="true"]').textContent(),'Jogador 2','começa pelo vencedor');
   assert.equal(await page.evaluate(()=>GoghosEstatisticas.estado().pronto),false);
   await page.keyboard.press('Enter');
   assert.equal(await page.evaluate(()=>GoghosEstatisticas.estado().pronto),true,'Enter pula a entrada');
   let v=await leitura(page);assert.equal(v.titulo,'VITÓRIA');assert.equal(v.tier,'Tier SS');assert.match(v.arte,/estatisticas-v090\/penxy\.webp$/);
   assert.deepEqual(v.linhas.slice(2),['Aproveitamento: INCRÍVEL','Tempo total em batalha: 2:05']);
   await page.locator('.est-quem-botao',{hasText:'Jogador 1'}).click();
   v=await leitura(page);assert.equal(v.titulo,'DERROTA');assert.equal(v.tier,'Tier C');assert.match(v.arte,/Original-|cavaleiro/i,'sem arte recortada, mostra a carta');
   assert.equal(await page.locator('.est-arte').getAttribute('data-tipo'),'carta');
   // Tab fica dentro da tela.
   await page.locator('.est-botao').focus();await page.keyboard.press('Tab');
   assert(await page.evaluate(()=>!!document.activeElement.closest('.est')),'foco preso na tela');
   await page.getByRole('button',{name:'Continuar'}).click();assert.equal(await page.evaluate(()=>window.__fim),'continuar');
   await montar(true);
   assert.equal(await page.evaluate(()=>GoghosEstatisticas.estado().pronto),true,'movimento reduzido: tudo no estado final');
   assert.equal(await page.locator('.est .est-premio b span').first().textContent(),await page.locator('.est .est-premio b span').first().getAttribute('data-contar'));
   const anim=await page.evaluate(()=>document.querySelector('.est').getAnimations({subtree:true}).length);assert.equal(anim,0,'sem animações');
   await page.screenshot({path:'/tmp/goghos090-dois.png'});
   // Som desligado: nada toca.
   await page.evaluate(()=>{GoghosEstatisticas.fechar();GOGHOS.PresentationFX.setPreferences?.({muted:true});});
   const antes=(await page.evaluate(()=>GoghosEstatisticas.estado().sons)).length;
   await montar(false);await page.waitForTimeout(600);
   if(await page.evaluate(()=>GOGHOS.PresentationFX.getPreferences().muted))assert.equal((await page.evaluate(()=>GoghosEstatisticas.estado().sons)).length,antes,'mudo: sem sons');
   assert.deepEqual(errors,[]);await page.close();
   console.log('PASS dois jogadores, Enter pula a entrada, foco preso, carta para quem não tem arte recortada, movimento reduzido e mudo.');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
