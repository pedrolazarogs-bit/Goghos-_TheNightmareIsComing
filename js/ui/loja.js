/* GOGHOS · Loja de Boosters (v0.99.13), aberta pelo botão Loja da tela de modos ou por pacotes.html.
   Substitui a página de pacotes da v0.99.12: vitrine com dois Boosters desenhados no estilo do jogo (Apoio e Brilhante),
   preço e chances de cada raridade, carteira de moedas e a coleção com as cartas novas marcadas.
   Abertura: o pacote vem para o centro; arrastar no lacre (ou tocar) rasga o topo, a carta sobe de costas, treme
   carregando a cor da raridade, gira e mostra a frente com o selo (Comum, Raro, Épico ou Lendário, com brilho holográfico
   e confete no Lendário). "Guardar na coleção" leva a carta voando até o lugar dela na grade.
   Regras e dados: GoghosPacotes (js/ui/pacotes-modelo.js). Sem movimento reduzido, tudo acontece direto. */
(function(root){
'use strict';
const doc=root.document;
const MOEDA='assets/estatisticas-v090/moeda.webp',LOGO='assets/menu-v036/logo.webp',ESTRELA='assets/menu-v036/star.webp';
const ARTE={apoio:'assets/modos-v089/mike.webp',brilhante:'assets/modos-v089/unicorn.webp'};
const PALAVRA={apoio:'APOIO',brilhante:'BRILHANTE'};
const SELO={comum:'COMUM',raro:'RARO!',epico:'ÉPICO!',lendario:'LENDÁRIO!'};
const COR={comum:'#5aa8ff',raro:'#41e087',epico:'#b45cff',lendario:'#ffd84a'};
const ARCO=['#ff9ad5','#ffe27a','#8ff7c7','#9ac8ff','#ffffff'];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=new Intl.NumberFormat('pt-BR');
const pct=x=>x>0&&x<.01?'<1%':Math.round(x*100)+'%';
let aberta=null;

function prefs(){try{return root.GOGHOS?.PresentationFX?.getPreferences?.()||{};}catch{return {};}}
const calmo=()=>!!prefs().reducedMotion||!!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const espera=ms=>new Promise(r=>setTimeout(r,calmo()?0:ms));

// Sons sintetizados, no volume das preferências do jogo (mudo quando o som está desligado).
let ctx=null;
function audio(){
 const p=prefs();if(p.muted||p.volume===0)return null;
 try{const AC=root.AudioContext||root.webkitAudioContext;if(!AC)return null;ctx??=new AC();if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  return {ctx,v:Number.isFinite(p.volume)?p.volume:.8};}catch{return null;}
}
function tons(lista){
 const a=audio();if(!a)return;
 const t0=a.ctx.currentTime+.01;
 for(const [de,para,atraso,dur,forma,ganho] of lista){
  const o=a.ctx.createOscillator(),g=a.ctx.createGain(),t=t0+atraso;
  o.type=forma;o.frequency.setValueAtTime(de,t);o.frequency.exponentialRampToValueAtTime(para,t+dur);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(ganho*a.v,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  o.connect(g);g.connect(a.ctx.destination);o.start(t);o.stop(t+dur+.02);
 }
}
function ruido(dur,de,para,ganho){
 const a=audio();if(!a)return;
 try{
  const n=Math.floor(a.ctx.sampleRate*dur),buf=a.ctx.createBuffer(1,n,a.ctx.sampleRate),d=buf.getChannelData(0);
  for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n);
  const src=a.ctx.createBufferSource(),f=a.ctx.createBiquadFilter(),g=a.ctx.createGain(),t=a.ctx.currentTime+.01;
  src.buffer=buf;f.type='bandpass';f.Q.value=1.2;f.frequency.setValueAtTime(de,t);f.frequency.exponentialRampToValueAtTime(para,t+dur);
  g.gain.setValueAtTime(ganho*a.v,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  src.connect(f);f.connect(g);g.connect(a.ctx.destination);src.start(t);
 }catch{}
}
const SONS={
 abre:()=>tons([[300,620,0,.22,'triangle',.07]]),
 toque:()=>tons([[660,880,0,.07,'triangle',.05]]),
 moeda:()=>tons([[1318,1318,0,.09,'square',.04],[1760,1760,.07,.18,'square',.04]]),
 erro:()=>tons([[180,140,0,.18,'sawtooth',.05],[150,110,.12,.2,'sawtooth',.05]]),
 chega:()=>{ruido(.35,400,1800,.12);tons([[220,330,0,.3,'triangle',.05]]);},
 rasga:()=>{ruido(.45,3200,700,.32);tons([[160,70,0,.18,'sawtooth',.06]]);},
 sobe:()=>{ruido(.8,300,2400,.1);tons([[200,600,0,.8,'sine',.05]]);},
 carga:()=>tons([[220,440,0,.5,'sine',.05]]),
 revela:r=>{const base={comum:[523,659],raro:[523,659,784],epico:[523,659,784,1046],lendario:[523,659,784,1046,1318,1568]}[r]||[523];
  tons(base.map((f,i)=>[f,f*1.01,i*.08,.32+i*.03,'triangle',.07]));if(r==='lendario'||r==='epico')ruido(.9,1500,6000,.06);},
 guarda:()=>tons([[880,440,0,.25,'triangle',.06],[1320,1760,.12,.12,'sine',.04]])
};
const som=(nome,...a)=>{try{SONS[nome]?.(...a);}catch{}};

function estrelas(n){
 let h='';for(let i=0;i<n;i++){const x=(i*397+83)%1000/10,y=(i*613+29)%1000/10;
  h+='<i style="left:'+x+'%;top:'+y+'%;--s:'+(.5+(i*37%10)/12).toFixed(2)+';--t:'+(2.4+(i%5)*.7).toFixed(1)+'s;--a:-'+(i*.37%3).toFixed(2)+'s"></i>';}
 return h;
}
// Borda serrilhada do lacre (como o corte de um pacote de figurinhas).
function serrilha(dentes=18){
 const pts=['0 0','100% 0','100% 82%'];
 for(let i=dentes;i>=0;i--){const x=(i/dentes*100).toFixed(2);pts.push(x+'% '+(i%2?'100%':'78%'));}
 return 'polygon('+pts.join(',')+')';
}
function pacote(id){
 return '<div class="pacote" data-pack="'+id+'" style="--serrilha:'+serrilha()+'">'+
  '<div class="pacote-corpo"><span class="pacote-explosao"></span><img class="pacote-arte" src="'+ARTE[id]+'" alt="" draggable="false">'+
   '<img class="pacote-logo" src="'+LOGO+'" alt="" draggable="false"><img class="pacote-estrela" src="'+ESTRELA+'" alt="" draggable="false">'+
   '<span class="pacote-faixa"></span><span class="pacote-palavra">'+PALAVRA[id]+'</span><span class="pacote-holo"></span><span class="pacote-brilho"></span></div>'+
  '<div class="pacote-topo"><i></i></div><span class="pacote-pe"></span></div>';
}
function escala(tela){const k=Math.min(root.innerWidth/1920,root.innerHeight/1080);tela.style.setProperty('--k',String(Math.max(.2,k)));}
function faiscas(camada,cor,n=26,alcance=360){
 if(calmo()||!camada)return;
 for(let i=0;i<n;i++){
  const a=i/n*Math.PI*2+Math.random()*.3,r=alcance*(.45+Math.random()*.6),f=doc.createElement('i');
  const c=cor==='arco'?ARCO[i%ARCO.length]:cor;
  f.style.cssText='--dx:'+Math.round(Math.cos(a)*r)+'px;--dy:'+Math.round(Math.sin(a)*r)+'px;--t:'+(10+Math.random()*18).toFixed(0)+'px;--c:'+c+';--d:'+(0.8+Math.random()*.6).toFixed(2)+'s;--a:'+(Math.random()*.08).toFixed(2)+'s';
  camada.append(f);f.addEventListener('animationend',()=>f.remove(),{once:true});
 }
}
function confete(camada,n=70){
 if(calmo()||!camada)return;
 for(let i=0;i<n;i++){
  const f=doc.createElement('i');
  f.style.cssText='--x:'+(Math.random()*100).toFixed(1)+'%;--c:'+ARCO[i%ARCO.length]+';--d:'+(2.2+Math.random()*1.6).toFixed(2)+'s;--a:'+(Math.random()*.9).toFixed(2)+'s;--r:'+Math.round(360+Math.random()*720)+'deg';
  camada.append(f);f.addEventListener('animationend',()=>f.remove(),{once:true});
 }
}
function inclinar(el,alvo,graus=14){
 el.addEventListener('pointermove',e=>{const b=el.getBoundingClientRect(),x=(e.clientX-b.left)/b.width-.5,y=(e.clientY-b.top)/b.height-.5;
  alvo.style.setProperty('--ry',(x*graus).toFixed(1)+'deg');alvo.style.setProperty('--rx',(-y*graus).toFixed(1)+'deg');alvo.style.setProperty('--hx',Math.round(50+x*120)+'%');});
 el.addEventListener('pointerleave',()=>{alvo.style.removeProperty('--ry');alvo.style.removeProperty('--rx');alvo.style.removeProperty('--hx');});
}

function vitrine(id,P){
 const info=P.PACKS[id];
 return '<section class="loja-vitrine" data-pack="'+id+'" aria-label="'+esc(info.name)+'">'+
  '<div class="loja-estante">'+pacote(id)+'</div>'+
  '<h3 class="loja-nome">'+esc(info.name)+'</h3><p class="loja-frase">'+esc(info.tagline)+'</p>'+
  '<ul class="loja-chances" aria-label="Chances de cada raridade"></ul>'+
  '<button type="button" class="loja-botao" data-comprar="'+id+'"><span></span></button>'+
  '<p class="loja-motivo" role="status" aria-live="polite"></p></section>';
}
function carta(card,i){
 return '<button type="button" class="colecao-carta" data-id="'+esc(card.id)+'" data-r="'+esc(card.rarity)+'" style="--i:'+i+'">'+
  '<span class="colecao-moldura"><img src="'+esc(card.card)+'" alt="" draggable="false"></span><span class="colecao-nome">'+esc(card.name)+'</span></button>';
}

function abrir(op={}){
 if(aberta)return aberta;
 const P=root.GoghosPacotes;
 if(!P||!doc?.body)return null;
 const volta=doc.activeElement;
 const tela=doc.createElement('div');
 tela.className='loja'+(calmo()?' calmo':'');
 tela.setAttribute('role','dialog');tela.setAttribute('aria-modal','true');tela.setAttribute('aria-labelledby','loja-titulo');
 tela.innerHTML='<div class="loja-ceu" aria-hidden="true"></div><div class="loja-pontos" aria-hidden="true">'+estrelas(30)+'</div>'+
  '<div class="loja-palco">'+
   '<h2 class="loja-titulo" id="loja-titulo">Loja de Boosters</h2>'+
   '<p class="loja-sub">Gaste moedas e desbloqueie apoios para levar à arena</p>'+
   '<div class="loja-carteira" aria-live="polite"><img src="'+MOEDA+'" alt=""><b class="loja-saldo">0</b><small>moedas</small></div>'+
   '<button type="button" class="loja-voltar"><span>← Voltar</span></button>'+
   vitrine('apoio',P)+vitrine('brilhante',P)+
   '<section class="loja-colecao" aria-labelledby="loja-colecao-titulo"><header><h3 id="loja-colecao-titulo">Sua coleção</h3><span class="loja-contagem"></span></header>'+
    '<div class="loja-progresso" aria-hidden="true">'+P.catalog.map(c=>'<i data-id="'+esc(c.id)+'" data-r="'+esc(c.rarity)+'"></i>').join('')+'</div>'+
    '<div class="loja-grade">'+P.catalog.map(carta).join('')+'</div></section>'+
  '</div>';
 doc.body.append(tela);
 const palco=tela.querySelector('.loja-palco');
 escala(tela);
 const redimensiona=()=>escala(tela);
 root.addEventListener('resize',redimensiona);
 let ocupado=false,saldoMostrado=null;

 function mostrarSaldo(valor,animar){
  const el=tela.querySelector('.loja-saldo');
  if(!animar||calmo()||saldoMostrado===null){el.textContent=nf.format(valor);saldoMostrado=valor;return;}
  const de=saldoMostrado,ini=performance.now(),dur=600;saldoMostrado=valor;
  const passo=t=>{if(!el.isConnected)return;const f=Math.min(1,(t-ini)/dur);el.textContent=nf.format(Math.round(de+(valor-de)*f));if(f<1)root.requestAnimationFrame(passo);};
  root.requestAnimationFrame(passo);
 }
 function render(){
  const v=P.view(),donos=new Set(v.unlocked.map(c=>c.id));
  mostrarSaldo(v.coins,false);
  tela.querySelector('.loja-contagem').textContent=v.unlocked.length+' / '+P.catalog.length;
  tela.querySelectorAll('.loja-progresso i').forEach(i=>i.classList.toggle('tem',donos.has(i.dataset.id)));
  tela.querySelectorAll('.colecao-carta').forEach(b=>{
   const tem=donos.has(b.dataset.id),card=P.catalog.find(c=>c.id===b.dataset.id);
   b.classList.toggle('bloqueada',!tem);
   b.querySelector('.colecao-nome').textContent=tem?card.name:'???';
   b.setAttribute('aria-label',(tem?card.name+' · '+P.rarities[card.rarity].name+(v.fresh.includes(card.id)?' · nova':''):'Carta bloqueada · '+P.rarities[card.rarity].name));
   let selo=b.querySelector('.colecao-nova');
   if(tem&&v.fresh.includes(card.id)){if(!selo){selo=doc.createElement('span');selo.className='colecao-nova';selo.textContent='NOVA!';b.append(selo);}}
   else selo?.remove();
  });
  for(const id of Object.keys(P.PACKS)){
   const caixa=tela.querySelector('.loja-vitrine[data-pack="'+id+'"]'),st=P.status(id,v),botao=caixa.querySelector('.loja-botao'),motivo=caixa.querySelector('.loja-motivo');
   caixa.querySelector('.loja-chances').innerHTML=P.odds(id,v).filter(o=>id!=='brilhante'||P.ORDER.indexOf(o.rarity)>=P.ORDER.indexOf(P.PACKS[id].min))
    .map(o=>'<li data-r="'+o.rarity+'" class="'+(o.chance?'':'zero')+'"><b>'+(o.chance?pct(o.chance):'—')+'</b>'+o.name+'</li>').join('');
   if(id==='apoio')caixa.querySelector('.loja-frase').textContent=v.free?'Qualquer raridade. O primeiro é grátis!':'Qualquer raridade, sempre uma carta nova.';
   botao.classList.toggle('gratis',st.reason===''&&st.price===0);
   botao.classList.toggle('indisponivel',!st.can);
   botao.setAttribute('aria-disabled',String(!st.can));
   const rotulo=st.reason==='pending'?'Revelar carta':st.reason==='complete'?'Coleção completa':st.reason==='empty'?'Esgotado':
    st.price===0?'Abrir grátis!':'<img src="'+MOEDA+'" alt="">'+nf.format(st.price);
   botao.querySelector('span').innerHTML=rotulo;
   botao.setAttribute('aria-label',st.reason==='pending'?'Revelar a carta pendente':st.can?(st.price?'Comprar '+P.PACKS[id].name+' por '+st.price+' moedas':'Abrir '+P.PACKS[id].name+' grátis'):P.PACKS[id].name+' indisponível');
   motivo.textContent=st.reason==='coins'?'Faltam '+nf.format(st.missing)+' moedas. Vença séries para ganhar mais.':
    st.reason==='empty'?'Você já tem todas as cartas Épicas e Lendárias.':st.reason==='complete'?'Todos os apoios já estão na sua coleção.':
    st.reason==='pending'?'Há uma carta aberta esperando a revelação.':'';
  }
 }

 // ---------- Abertura ----------
 async function comprar(id,botao){
  if(ocupado)return;
  const antes=P.view(),st=P.status(id,antes);
  if(!st.can){
   som('erro');botao.classList.remove('nega');void botao.offsetWidth;botao.classList.add('nega');
   if(st.reason==='coins'){const c=tela.querySelector('.loja-carteira');c.classList.remove('sem');void c.offsetWidth;c.classList.add('sem');}
   return;
  }
  ocupado=true;
  let r;
  try{r=await P.open(Math.random,id);}catch{r={error:'storage'};}
  if(!r?.card){ocupado=false;render();const m=tela.querySelector('.loja-vitrine[data-pack="'+id+'"] .loja-motivo');
   m.textContent=r?.error==='coins'?'Moedas insuficientes.':r?.error==='complete'?'Coleção completa.':'O navegador não conseguiu salvar. Nenhuma moeda foi gasta.';som('erro');return;}
  if(r.spent>0){
   som('moeda');const c=tela.querySelector('.loja-carteira');c.classList.remove('gasta');void c.offsetWidth;c.classList.add('gasta');
   mostrarSaldo(antes.coins-r.spent,true);
   const g=doc.createElement('span');g.className='loja-gasto';g.textContent='−'+nf.format(r.spent);palco.append(g);g.addEventListener('animationend',()=>g.remove(),{once:true});
  }
  await revelar(r.card,r.pack||id,!!r.resumed);
 }
 async function revelar(card,id,retomada){
  ocupado=true;
  const camada=doc.createElement('div');
  camada.className='loja-abre';camada.dataset.r=card.rarity;
  camada.setAttribute('role','dialog');camada.setAttribute('aria-modal','true');camada.setAttribute('aria-label','Abertura do '+(P.PACKS[id]?.name||'Booster'));
  camada.innerHTML='<span class="abre-raios" aria-hidden="true"></span><span class="abre-flash" aria-hidden="true"></span>'+
   '<p class="abre-dica">Arraste no lacre para rasgar<small>ou toque no pacote</small></p>'+
   '<div class="abre-pacote" role="button" tabindex="0" aria-label="Rasgar o pacote">'+pacote(id)+'<span class="abre-seta" aria-hidden="true"></span></div>'+
   '<div class="abre-carta" aria-hidden="true"><div class="abre-giro"><div class="abre-verso"><img class="logo" src="'+LOGO+'" alt=""><img class="estrela" src="'+ESTRELA+'" alt=""></div>'+
    '<div class="abre-frente"><img src="'+esc(card.card)+'" alt=""><span class="holo"></span></div></div></div>'+
   '<span class="abre-faiscas" aria-hidden="true"></span><span class="abre-confete" aria-hidden="true"></span>'+
   '<div class="abre-selo" aria-hidden="true">'+SELO[card.rarity]+'</div>'+
   '<div class="abre-info"><span class="nova">NOVA CARTA</span><h3>'+esc(card.name)+'</h3><p>'+esc(card.description)+'</p>'+
    '<button type="button" class="loja-botao" data-guardar><span>Guardar na coleção</span></button></div>'+
   '<p class="loja-oculto" role="status" aria-live="assertive" style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)"></p>';
  palco.append(camada);
  const alvo=camada.querySelector('.abre-pacote'),topo=camada.querySelector('.pacote-topo'),faisca=camada.querySelector('.abre-faiscas');
  const aviso=camada.querySelector('.loja-oculto');
  som('chega');
  // Rasgar: arrastar para os lados no pacote (o lacre acompanha o dedo) ou um toque/Enter.
  await new Promise(pronto=>{
   if(calmo()||retomada){pronto();return;}
   let ini=null,feito=false;
   const rasga=()=>{if(feito)return;feito=true;pronto();};
   alvo.focus({preventScroll:true});
   alvo.addEventListener('pointerdown',e=>{if(e.button!==0)return;ini={x:e.clientX,id:e.pointerId,moveu:false};try{alvo.setPointerCapture(e.pointerId);}catch{}});
   alvo.addEventListener('pointermove',e=>{
    if(!ini||e.pointerId!==ini.id)return;
    const k=Number(getComputedStyle(tela).getPropertyValue('--k'))||1,dx=(e.clientX-ini.x)/k,p=Math.min(1,Math.abs(dx)/170);
    if(Math.abs(dx)>8)ini.moveu=true;
    topo.style.transform='translate('+(dx*.25).toFixed(1)+'px,'+(-p*18).toFixed(1)+'px) rotate('+(Math.sign(dx)*p*12).toFixed(1)+'deg)';
    if(p>=1)rasga();
   });
   const solta=e=>{if(!ini||e.pointerId!==ini.id)return;const moveu=ini.moveu;ini=null;if(!feito){if(moveu)topo.style.transform='';else rasga();}};
   alvo.addEventListener('pointerup',solta);alvo.addEventListener('pointercancel',e=>{ini=null;topo.style.transform='';});
   alvo.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();rasga();}});
  });
  topo.style.transform='';
  camada.classList.add('rasgou');som('rasga');
  palco.classList.remove('treme','treme-forte');void palco.offsetWidth;palco.classList.add(card.rarity==='lendario'?'treme-forte':'treme');
  faiscas(faisca,'#ffffff',18,260);
  await espera(380);
  camada.classList.add('subindo');som('sobe');
  await espera(950);
  if(card.rarity==='epico'||card.rarity==='lendario'){camada.classList.add('carregando');som('carga');faiscas(faisca,COR[card.rarity],10,180);await espera(card.rarity==='lendario'?1100:650);camada.classList.remove('carregando');}
  camada.classList.add('revelada');
  som('revela',card.rarity);
  aviso.textContent='Você ganhou '+card.name+', carta '+P.rarities[card.rarity].name+'.';
  faiscas(faisca,card.rarity==='lendario'?'arco':COR[card.rarity],card.rarity==='comum'?22:card.rarity==='raro'?30:42,card.rarity==='lendario'?520:400);
  if(card.rarity==='lendario'){confete(camada.querySelector('.abre-confete'));setTimeout(()=>faiscas(faisca,'arco',30,600),500);}
  render();
  const botao=camada.querySelector('[data-guardar]');
  // v0.99.13: o botão ouve o clique assim que aparece (antes, um clique nos primeiros 0,9 s se perdia).
  let guardou=false;
  const guardar_=new Promise(ok=>{
   botao.addEventListener('click',()=>{guardou=true;ok();},{once:true});
   camada.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();guardou=true;ok();}});
  });
  await Promise.race([espera(900),guardar_]);
  if(!guardou)botao.focus({preventScroll:true});
  await guardar_;
  som('guarda');
  await P.acknowledge(card.id);
  await guardar(camada,card);
  camada.remove();
  ocupado=false;
  render();
  const slot=tela.querySelector('.colecao-carta[data-id="'+card.id+'"]');
  if(slot&&!calmo()){slot.classList.remove('chegou');void slot.offsetWidth;slot.classList.add('chegou');}
  tela.querySelector('.loja-vitrine[data-pack="'+id+'"] .loja-botao')?.focus({preventScroll:true});
 }
 // A carta voa da abertura até o lugar dela na coleção.
 async function guardar(camada,card){
  camada.classList.add('guardando');
  if(calmo())return;
  const el=camada.querySelector('.abre-carta'),slot=tela.querySelector('.colecao-carta[data-id="'+card.id+'"] .colecao-moldura');
  if(!el||!slot||!el.animate)return;
  const a=el.getBoundingClientRect(),b=slot.getBoundingClientRect();
  const dx=(b.left+b.width/2)-(a.left+a.width/2),dy=(b.top+b.height/2)-(a.top+a.height/2),k=Number(getComputedStyle(tela).getPropertyValue('--k'))||1,s=b.width/a.width;
  const anim=el.animate([{transform:'translate(0,0) scale(1) rotate(0)'},{transform:'translate('+(dx/k*.5)+'px,'+(dy/k*.5-120)+'px) scale('+(s+.4)+') rotate(-12deg)',offset:.5},
   {transform:'translate('+dx/k+'px,'+dy/k+'px) scale('+s+') rotate(0)'}],{duration:650,easing:'cubic-bezier(.5,0,.3,1)',fill:'forwards'});
  await anim.finished.catch(()=>{});
 }

 // ---------- Detalhe ----------
 function detalhe(card,botaoOrigem){
  const v=P.view(),tem=v.unlocked.some(c=>c.id===card.id);
  const brilhante=P.ORDER.indexOf(card.rarity)>=P.ORDER.indexOf(P.PACKS.brilhante.min);
  const caixa=doc.createElement('div');caixa.className='loja-detalhe';
  caixa.setAttribute('role','dialog');caixa.setAttribute('aria-modal','true');caixa.setAttribute('aria-label',tem?card.name:'Carta bloqueada');
  caixa.innerHTML='<div class="detalhe-caixa'+(tem?'':' bloqueada')+'" data-r="'+card.rarity+'">'+
   '<button type="button" class="loja-fechar" aria-label="Fechar">×</button>'+
   '<div class="detalhe-carta"><div><img src="'+esc(card.card)+'" alt=""><span class="holo"></span></div></div>'+
   '<div class="detalhe-texto"><span class="detalhe-raridade">'+P.rarities[card.rarity].name+'</span><h3>'+(tem?esc(card.name):'???')+'</h3>'+
   '<p>'+(tem?esc(card.description):'Abra Boosters para descobrir esta carta.')+'</p>'+
   '<p class="estado">'+(tem?'Desbloqueada · pode ser o seu apoio inicial na seleção.':'Bloqueada · pode vir no Booster de Apoio'+(brilhante?' ou no Booster Brilhante.':'.'))+'</p></div></div>';
  palco.append(caixa);
  if(tem&&v.fresh.includes(card.id))P.markSeen(card.id).then(render);
  inclinar(caixa.querySelector('.detalhe-carta'),caixa.querySelector('.detalhe-carta>div'),18);
  som('toque');
  const fecha=()=>{caixa.remove();botaoOrigem?.focus({preventScroll:true});};
  caixa.querySelector('.loja-fechar').addEventListener('click',fecha);
  caixa.addEventListener('click',e=>{if(e.target===caixa)fecha();});
  caixa.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();fecha();}});
  caixa.querySelector('.loja-fechar').focus({preventScroll:true});
 }

 // ---------- Ligações ----------
 for(const caixa of tela.querySelectorAll('.loja-vitrine')){
  const id=caixa.dataset.pack,botao=caixa.querySelector('.loja-botao'),pac=caixa.querySelector('.pacote');
  botao.addEventListener('click',()=>comprar(id,botao));
  pac.addEventListener('click',()=>comprar(id,botao));
  inclinar(caixa.querySelector('.loja-estante'),pac,16);
  botao.addEventListener('pointerenter',()=>som('toque'));
 }
 tela.querySelectorAll('.colecao-carta').forEach(b=>b.addEventListener('click',()=>{if(!ocupado)detalhe(P.catalog.find(c=>c.id===b.dataset.id),b);}));
 const fechar=()=>{
  if(ocupado||!tela.isConnected||tela.classList.contains('saindo'))return;
  root.removeEventListener('resize',redimensiona);root.removeEventListener('storage',aoMudar);
  const fim=()=>{tela.remove();aberta=null;try{volta?.focus?.({preventScroll:true});}catch{}op.aoFechar?.();};
  if(calmo())fim();else{tela.classList.add('saindo');setTimeout(fim,260);}
 };
 const aoMudar=()=>{if(!ocupado)render();};
 root.addEventListener('storage',aoMudar);
 tela.querySelector('.loja-voltar').addEventListener('click',fechar);
 tela.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!tela.querySelector('.loja-detalhe,.loja-abre')){e.preventDefault();fechar();}
  else if(e.key==='Tab'){
   const camada=tela.querySelector('.loja-detalhe,.loja-abre')||tela;
   const itens=[...camada.querySelectorAll('button,[tabindex="0"]')].filter(el=>el.offsetParent!==null&&!el.closest('.loja-abre:not(.revelada) .abre-info'));
   if(itens.length){const i=itens.indexOf(doc.activeElement),alvo=e.shiftKey?(i<=0?itens.at(-1):null):(i===itens.length-1||i<0?itens[0]:null);if(alvo){e.preventDefault();alvo.focus();}}
  }
  e.stopPropagation();
 });
 render();
 som('abre');
 tela.querySelector('.loja-voltar').focus({preventScroll:true});
 aberta={tela,fechar,render};
 // Uma carta aberta antes de a página fechar é revelada agora, sem cobrar de novo.
 if(P.view().pending){
  ocupado=true;
  setTimeout(()=>P.open().then(r=>{if(r?.card)revelar(r.card,r.pack||'apoio',true);else{ocupado=false;render();}}).catch(()=>{ocupado=false;}),calmo()?0:500);
 }
 return aberta;
}
function fechar(){aberta?.fechar();}
root.GoghosLoja=Object.freeze({abrir,fechar,aberta:()=>!!aberta});
})(globalThis);
