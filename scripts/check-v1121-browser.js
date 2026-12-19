// v1.12.1 no navegador: enquadramento dos personagens.
//  · Painel do jogador: para cada personagem com janela (carta virgem, Rayyb e Stally), o fundo da arte ocupa a janela
//    certa (largura e posição medidas no navegador) e a imagem carrega.
//  · Fila de vez: numa partida do laboratório, nenhuma faixa (.q-art) usa imagem que não seja faixa da fila; a carta sem
//    faixa entra recortada na área limpa, com a estrela da habilidade; sem erros na página.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,lista}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8301/arena-batalha.html';
const shots=process.env.SHOT||'';

(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1600,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  // Expõe as funções do painel e da fila no arquivo servido (o resto do jogo não muda).
  await page.route(/\/js\/penxy\/interface\.js(\?|$)/,async r=>{const f=await r.fetch();await r.fulfill({response:f,body:(await f.text())
   .replace('function heroMarkup(c){','window.__v1121={heroArt:c=>heroArt(c),heroWindow:(s,v)=>heroWindow(s,v),heroArea:(s,v)=>heroArea(s,v),heroMarkup:c=>heroMarkup(c),queueCut:(c,s)=>queueCut(c,s)};function heroMarkup(c){')});});
  await page.goto(lista(arena));
  await page.waitForFunction(()=>window.__v1121&&window.GoghosBattleLab&&!document.querySelector('#recarga.visivel'),null,{timeout:20000});

  // ---------- Painel do jogador ----------
  const painel=await page.evaluate(async()=>{
   const M=GoghosBattleLab,out=[];
   const host=document.createElement('aside');host.className='character-inspector painel-heroi';host.dataset.team='blue';
   host.style.cssText='position:fixed;left:0;top:0;z-index:99999';host.innerHTML='<div class="hero-portrait" style="position:absolute;inset:0"></div>';
   document.body.appendChild(host);
   for(let i=0;i<M.deck.length;i++){
    const c={name:M.deck[i].name,art:i,team:'blue',id:'x'+i},a=__v1121.heroArt(c);
    if(a.kind!=='janela')continue;
    host.firstElementChild.innerHTML=__v1121.heroMarkup(c);
    const el=host.querySelector('.hero-janela-arte'),cs=getComputedStyle(el),box=el.getBoundingClientRect();
    const img=new Image();img.src=a.src;await img.decode().catch(()=>{});
    const p=M.profile(c),w=__v1121.heroWindow(a.src,!!p.face);
    // Largura do fundo em px de tela e onde a janela começa dentro da imagem (desfazendo o giro de 3°: medimos no
    // elemento sem transformação, pelo tamanho do layout).
    const W=el.offsetWidth,H=el.offsetHeight,bw=parseFloat(cs.backgroundSize)/100*W,scale=bw/img.naturalWidth;
    const bx=parseFloat(cs.backgroundPositionX)/100*(W-bw),by=parseFloat(cs.backgroundPositionY)/100*(H-img.naturalHeight*scale);
    out.push({name:c.name,src:a.src,nw:img.naturalWidth,nh:img.naturalHeight,iw:w.iw,ih:w.ih,x:-bx/scale,y:-by/scale,vw:W/scale,vh:H/scale,wx:w.x,wy:w.y,ww:w.w,wh:w.h,area:__v1121.heroArea(a.src,!!p.face),shown:box.width>0});
   }
   host.remove();return out;
  });
  assert(painel.length>=20,'personagens com janela ('+painel.length+')');
  for(const j of painel){
   assert(j.nw>0,j.name+': a imagem carrega ('+j.src+')');
   assert.deepEqual([j.iw,j.ih],[j.nw,j.nh],j.name+': janela com o tamanho real da imagem');
   assert(Math.abs(j.x-j.wx)<2&&Math.abs(j.y-j.wy)<2&&Math.abs(j.vw-j.ww)<2,j.name+': a arte ocupa a janela certa ('+[j.x,j.y,j.vw].map(Math.round)+' × '+[j.wx,j.wy,j.ww]+')');
   const [l,t,r,b]=j.area;
   assert(j.x>=l-1&&j.y>=t-1&&j.x+j.vw<=r+1&&j.y+j.vh<=b+1.5,j.name+': só a área limpa da carta aparece');
  }
  console.log('ok   painel do jogador: '+painel.length+' artes na janela própria, dentro da área limpa');

  // ---------- Fila de vez ----------
  await page.getByRole('button',{name:'Iniciar batalha'}).click();
  await page.waitForFunction(()=>document.querySelectorAll('#queue .queue-face').length===3&&document.querySelector('#queue .queue-card:not(:disabled)'),null,{timeout:20000});
  await page.evaluate(()=>{for(const b of document.querySelectorAll('dialog[open] button'))if(b.textContent.trim()!=='×'){b.click();break;}});
  const fila=await page.evaluate(()=>[...document.querySelectorAll('#queue .queue-face')].map(f=>({art:f.querySelector('.q-art')?.getAttribute('src')||null,card:f.querySelector('.q-card')?.getAttribute('style')||null,star:!!f.querySelector('.q-estrela')})));
  for(const q of fila){
   if(q.art)assert(/turn-order-v050\/|faixa-vazia/.test(q.art),'faixa só da fila: '+q.art);
   if(q.card){assert(/clip-path:\s*inset\(/.test(q.card),'carta sem faixa recortada na área limpa');assert(q.star,'estrela da habilidade na cunha');}
  }
  // Toda carta sem faixa, montada como a fila monta: imagem certa, recorte e estrela (Dabby Edy e os deuses incluídos).
  const cortes=await page.evaluate(()=>{const M=GoghosBattleLab;return M.deck.map((p,i)=>{const c={name:p.name,art:i,team:'red',id:'f'+i},src=ArenaArt.ribbon(c);
   return {name:p.name,ribbon:ArenaArt.isRibbon(src),src,html:ArenaArt.isRibbon(src)?'':__v1121.queueCut(c,src)};});});
  for(const c of cortes){
   if(c.ribbon)continue;
   assert(!/inteira|deuses\/(zeneerian|zedia)\.webp/.test(c.src),c.name+': sem arte inteira ou carta com números na fila');
   assert(c.html.includes('clip-path:inset(')&&c.html.includes('class="q-card"'),c.name+': recorte');
  }
  if(shots)await page.screenshot({path:shots+'/v1121-fila.png'});
  assert.deepEqual(errors,[]);
  console.log('ok   fila de vez: '+cortes.filter(c=>!c.ribbon).length+' cartas sem faixa com o rosto na cunha; faixas só da fila');
  await page.close();
  console.log('PASS v1.12.1 no navegador: painel do jogador e fila de vez com os personagens enquadrados.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
