/* GOGHOS · Passe da Temporada 1 — "Sonho de Unicórnio" (v1.1.0), aberto pelo botão S1 do menu principal.
   Inspirado na referência de passe enviada pelo autor (trilha de níveis na horizontal, faixa Premium em cima e Grátis
   embaixo, barra de XP e aba de missões), redesenhado no estilo do GOGHOS: palco de 1920 × 1080 escalado (--k), fonte
   German Beauty, placas inclinadas com contorno de tinta e o tema da personagem da temporada (céu noturno, nuvens e as
   cores do chifre da Unicorn).
   - Recompensas: 30 níveis; cada coluna mostra o nível, a recompensa Premium e a Grátis. Recompensa alcançada brilha e é
     resgatada com um clique (ou todas de uma vez); a Premium fica com cadeado até a compra do Passe Premium.
   - Premium: comprado com moedas, em dois cliques (o segundo confirma). A Unicorn, exclusiva da temporada, chega na hora.
   - Missões: contam as séries de quem joga e dão XP do Passe.
   - v1.6.0: contagem dos 15 dias do Passe (selo abaixo da carteira), missões de moedas em lotes de 3 a cada 2 horas e
     3 missões novas do Passe a cada 5 horas, cada bloco com o tempo até as próximas.
   As regras e os números ficam na conta (js/ui/conta.js) e na economia (js/ui/economia.js, PASSE); esta tela só mostra
   e pede as ações. */
(function(root){
'use strict';
const doc=root.document;
const MOEDA='assets/estatisticas-v090/moeda.webp',MOLDURA='assets/menu-v036/frame.webp',SELO='assets/menu-v041/season.png';
const ARTE_HEROI='assets/menu-v036/character-0.webp',ARTE_INTEIRA='assets/selecao-v098/unicorn.webp';
const ARCO=['#ff9ad5','#ffe27a','#8ff7c7','#9ac8ff','#d6b3ff'];
const COR={comum:'#5aa8ff',raro:'#41e087',epico:'#b45cff',mitico:'#ff4d6d',lendario:'#ffd84a',secreto:'#7dffe0'};
const COLUNA=206;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=new Intl.NumberFormat('pt-BR');
// v1.6.0: tempo restante em texto curto ("14 d 23 h", "4 h 05 min", "12 min").
function tempo(ms){
 const min=Math.max(1,Math.ceil(Math.max(0,ms)/60000)),d=Math.floor(min/1440),h=Math.floor(min%1440/60),m=min%60;
 return d?d+' d '+h+' h':h?h+' h '+String(m).padStart(2,'0')+' min':m+' min';
}
let aberta=null;

function prefs(){try{return root.GOGHOS?.PresentationFX?.getPreferences?.()||{};}catch{return {};}}
const calmo=()=>!!prefs().reducedMotion||!!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Sons sintetizados no volume do jogo (mudo quando o som está desligado).
let ctx=null;
function tons(lista){
 const p=prefs();if(p.muted||p.volume===0)return;
 try{
  const AC=root.AudioContext||root.webkitAudioContext;if(!AC)return;ctx??=new AC();if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  const v=Number.isFinite(p.volume)?p.volume:.8,t0=ctx.currentTime+.01;
  for(const [de,para,atraso,dur,forma,ganho] of lista){
   const o=ctx.createOscillator(),g=ctx.createGain(),t=t0+atraso;
   o.type=forma;o.frequency.setValueAtTime(de,t);o.frequency.exponentialRampToValueAtTime(para,t+dur);
   g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(ganho*v,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
   o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+dur+.02);
  }
 }catch{}
}
const SONS={
 abre:[[392,784,0,.25,'triangle',.06],[784,1175,.12,.25,'sine',.04]],
 toque:[[660,880,0,.07,'triangle',.05]],
 aba:[[520,780,0,.09,'triangle',.05]],
 erro:[[180,140,0,.18,'sawtooth',.05],[150,110,.12,.2,'sawtooth',.05]],
 resgata:[[784,784,0,.12,'triangle',.07],[988,988,.07,.12,'triangle',.07],[1175,1175,.14,.12,'triangle',.07],[1568,1568,.21,.3,'sine',.06]],
 moeda:[[1318,1318,0,.09,'square',.04],[1760,1760,.07,.18,'square',.04]],
 compra:[[523,523,0,.2,'triangle',.07],[659,659,.1,.2,'triangle',.07],[784,784,.2,.2,'triangle',.07],[1046,1046,.3,.25,'triangle',.07],[1318,1318,.42,.3,'triangle',.07],[1568,2093,.56,.6,'sine',.06]],
 confirma:[[440,660,0,.14,'triangle',.06]]
};
const som=nome=>tons(SONS[nome]||[]);

function estrelas(n){
 let h='';for(let i=0;i<n;i++){const x=(i*397+83)%1000/10,y=(i*613+29)%1000/10;
  h+='<i style="left:'+x+'%;top:'+y+'%;--s:'+(.45+(i*37%10)/12).toFixed(2)+';--t:'+(2.2+(i%5)*.7).toFixed(1)+'s;--a:-'+(i*.37%3).toFixed(2)+'s;--c:'+ARCO[i%ARCO.length]+'"></i>';}
 return h;
}
function nuvens(){
 return [[-4,12,1.1,46],[22,4,.8,60],[58,10,1,52],[84,2,.9,64],[8,70,1.3,70],[70,64,1.2,58]].map(([x,y,s,t],i)=>
  '<i style="left:'+x+'%;top:'+y+'%;--s:'+s+';--t:'+t+'s;--a:-'+(i*7)+'s"></i>').join('');
}
function faiscas(camada,n=22,alcance=170){
 if(calmo()||!camada)return;
 for(let i=0;i<n;i++){
  const a=i/n*Math.PI*2+Math.random()*.3,r=alcance*(.45+Math.random()*.6),f=doc.createElement('i');
  f.style.cssText='--dx:'+Math.round(Math.cos(a)*r)+'px;--dy:'+Math.round(Math.sin(a)*r)+'px;--c:'+ARCO[i%ARCO.length]+';--d:'+(.7+Math.random()*.5).toFixed(2)+'s';
  camada.append(f);f.addEventListener('animationend',()=>f.remove(),{once:true});
 }
}
function confete(camada,n=80){
 if(calmo()||!camada)return;
 for(let i=0;i<n;i++){
  const f=doc.createElement('i');
  f.style.cssText='--x:'+(Math.random()*100).toFixed(1)+'%;--c:'+ARCO[i%ARCO.length]+';--d:'+(2.2+Math.random()*1.6).toFixed(2)+'s;--a:'+(Math.random()*.9).toFixed(2)+'s;--r:'+Math.round(360+Math.random()*720)+'deg';
  camada.append(f);f.addEventListener('animationend',()=>f.remove(),{once:true});
 }
}
const moedas=v=>'<img src="'+MOEDA+'" alt="">'+nf.format(v);
function cartaApoio(id){try{return (root.GoghosSupports||[]).find(c=>c.id===id)||null;}catch{return null;}}

// Arte e rótulo de cada recompensa.
function arteRecompensa(r){
 if(r.tipo==='moedas')return '<span class="pr-arte pr-moedas"><img src="'+MOEDA+'" alt="" draggable="false"></span><b class="pr-nome">'+nf.format(r.valor)+'</b>';
 if(r.tipo==='personagem')return '<span class="pr-arte pr-heroi"><img src="'+ARTE_INTEIRA+'" alt="" draggable="false" loading="lazy"></span><em class="pr-fita">EXCLUSIVA</em><b class="pr-nome">'+esc(r.nome)+'</b>';
 if(r.tipo==='apoio'){const c=cartaApoio(r.id);return '<span class="pr-arte pr-apoio" data-r="'+esc(r.raridade||c?.rarity||'')+'"><img src="'+esc(c?.card||'')+'" alt="" draggable="false" loading="lazy"></span><b class="pr-nome">'+esc(c?.name||r.nome)+'</b>';}
 if(r.tipo==='cosmetico'){
  const c=r.cosmetico;
  if(c?.tipo==='titulo')return '<span class="pr-arte pr-titulo"><i>'+esc(c.texto)+'</i></span><b class="pr-nome">Título</b>';
  return '<span class="pr-arte pr-moldura'+(c?.prisma?' prisma':'')+'" style="--filtro:'+esc(c?.filtro||'none')+';--brilho:'+esc(c?.brilho||'transparent')+'"><img src="'+MOLDURA+'" alt="" draggable="false"><i>G</i></span><small class="pr-tipo">Moldura</small><b class="pr-nome">'+esc(String(c?.nome||'').replace(/^Moldura (de )?/,''))+'</b>';
 }
 return '';
}
function rotulo(r){
 if(r.tipo==='moedas')return r.valor+' moedas';
 if(r.tipo==='apoio')return 'carta de apoio '+(cartaApoio(r.id)?.name||r.nome);
 if(r.tipo==='personagem')return 'personagem '+r.nome+' (exclusiva)';
 if(r.tipo==='cosmetico')return (r.cosmetico?.tipo==='titulo'?'título ':'')+(r.cosmetico?.nome||'');
 return '';
}

function abrir(op={}){
 if(aberta){if(op.aba)aberta.aba(op.aba);return aberta;}
 const C=root.GoghosConta;
 if(!C?.passe||!doc?.body)return null;
 const st0=C.passe();if(!st0)return null;
 const volta=doc.activeElement;
 const tela=doc.createElement('div');
 tela.className='passe'+(calmo()?' calmo':'');
 tela.setAttribute('role','dialog');tela.setAttribute('aria-modal','true');tela.setAttribute('aria-labelledby','passe-titulo');
 const niveis=Array.from({length:st0.max},(_,i)=>i+1);
 const recompensa=(st,trilha,nivel)=>st.recompensas.find(r=>r.trilha===trilha&&r.nivel===nivel)||null;
 const tile=(trilha,nivel)=>{
  const r=recompensa(st0,trilha,nivel);
  if(!r)return '<div class="pr pr-vazio" data-trilha="'+trilha+'" aria-hidden="true"><span class="pr-estrela"></span></div>';
  return '<button type="button" class="pr" data-trilha="'+trilha+'" data-nivel="'+nivel+'" data-tipo="'+esc(r.tipo)+'"'+(r.raridade?' data-r="'+esc(r.raridade)+'"':'')+(nivel===st0.max||r.tipo==='personagem'?' data-destaque=""':'')+'>'+
   arteRecompensa(r)+'<span class="pr-cadeado" aria-hidden="true"></span><span class="pr-ok" aria-hidden="true">✔</span><span class="pr-pegar" aria-hidden="true">Resgatar!</span><span class="pr-faiscas" aria-hidden="true"></span></button>';
 };
 tela.innerHTML='<div class="passe-ceu" aria-hidden="true"></div><div class="passe-nuvens" aria-hidden="true">'+nuvens()+'</div><div class="passe-pontos" aria-hidden="true">'+estrelas(34)+'</div>'+
  '<div class="passe-palco">'+
   '<div class="passe-heroi" aria-hidden="true"><span class="passe-halo"></span><img src="'+ARTE_HEROI+'" alt="" draggable="false"></div>'+
   '<button type="button" class="passe-voltar" aria-label="Voltar ao menu"><span>←</span></button>'+
   '<header class="passe-cabeca"><small>PASSE · TEMPORADA '+st0.temporada+'</small><h2 id="passe-titulo">'+esc(st0.nome)+'</h2>'+
    '<p>A <b>'+esc(st0.personagem)+'</b> só chega pelo Passe Premium.</p></header>'+
   '<div class="passe-carteira" aria-live="polite"><img src="'+MOEDA+'" alt=""><b class="passe-saldo">0</b><small>moedas</small></div>'+
   '<p class="passe-prazo" role="timer"><span class="passe-prazo-icone" aria-hidden="true">⏳</span><b></b></p>'+
   '<div class="passe-abas" role="tablist" aria-label="Seções do Passe">'+
    '<button type="button" role="tab" class="passe-aba-botao" id="passe-aba-recompensas" data-aba="recompensas" aria-controls="passe-painel-recompensas"><span>Recompensas</span><b class="passe-alerta" hidden></b></button>'+
    '<button type="button" role="tab" class="passe-aba-botao" id="passe-aba-missoes" data-aba="missoes" aria-controls="passe-painel-missoes"><span>Missões</span><b class="passe-alerta" hidden></b></button></div>'+
   '<div class="passe-nivel"><span class="passe-selo"><img src="'+SELO+'" alt="" draggable="false"><b class="passe-nivel-num">1</b></span>'+
    '<div class="passe-xp" role="progressbar" aria-label="XP do Passe no nível" aria-valuemin="0"><i class="passe-xp-fill"></i><i class="passe-xp-brilho"></i><b class="passe-xp-texto"></b></div>'+
    '<span class="passe-nivel-texto"></span></div>'+
   // Recompensas
   '<section class="passe-aba" id="passe-painel-recompensas" data-aba="recompensas" role="tabpanel" aria-labelledby="passe-aba-recompensas">'+
    '<div class="passe-trilhas">'+
     '<div class="passe-rotulo" data-trilha="premium"><span class="passe-rotulo-nome">PREMIUM</span><span class="passe-rotulo-frase"></span>'+
      '<button type="button" class="passe-comprar"><span></span></button></div>'+
     '<div class="passe-rotulo" data-trilha="gratis"><span class="passe-rotulo-nome">GRÁTIS</span><span class="passe-rotulo-frase">Para todo mundo.</span></div>'+
     '<div class="passe-janela" tabindex="0" aria-label="Trilha de recompensas: role para os lados"><div class="passe-trilho" style="--colunas:'+st0.max+'">'+
      '<div class="passe-regua"><i class="passe-regua-fill"></i></div>'+
      niveis.map(n=>'<div class="passe-coluna" data-nivel="'+n+'" style="--n:'+n+'"><span class="passe-marco"><b>'+n+'</b></span>'+tile('premium',n)+tile('gratis',n)+'</div>').join('')+
     '</div></div>'+
     '<button type="button" class="passe-seta" data-dir="-1" aria-label="Níveis anteriores"><span>◀</span></button><button type="button" class="passe-seta" data-dir="1" aria-label="Próximos níveis"><span>▶</span></button>'+
    '</div>'+
    '<div class="passe-rodape"><p class="passe-dica">O XP de cada partida também sobe o Passe. Complete missões para subir mais rápido.</p>'+
     '<button type="button" class="passe-tudo"><span>Resgatar tudo</span><b></b></button></div>'+
   '</section>'+
   // Missões
   '<section class="passe-aba" id="passe-painel-missoes" data-aba="missoes" role="tabpanel" aria-labelledby="passe-aba-missoes" hidden>'+
    '<h3 class="passe-bloco" data-bloco="moedas"><span>Missões de moedas</span><small>3 a cada 2 h · pagam na hora</small><b class="passe-renova"></b></h3>'+
    '<div class="passe-moedas-missoes" role="list" aria-label="Missões de moedas"></div>'+
    '<h3 class="passe-bloco" data-bloco="rotativas"><span>Novas do Passe</span><small>+3 a cada 5 h · XP do Passe</small><b class="passe-renova"></b></h3>'+
    '<div class="passe-rotativas"></div>'+
    '<h3 class="passe-bloco" data-bloco="temporada"><span>Missões da temporada</span><small>XP do Passe · valem até o fim do Passe</small></h3>'+
    '<div class="passe-missoes"></div>'+
   '</section>'+
   '<p class="passe-aviso" role="status" aria-live="polite"></p>'+
  '</div>';
 doc.body.append(tela);
 const palco=tela.querySelector('.passe-palco'),janela=tela.querySelector('.passe-janela');
 const escala=()=>tela.style.setProperty('--k',String(Math.max(.2,Math.min(root.innerWidth/1920,root.innerHeight/1080))));
 escala();root.addEventListener('resize',escala);
 let ocupado=false,abaAtual='recompensas',confirmando=0,avisoTimer=0,saldoMostrado=null;

 function aviso(texto,tipo=''){
  const el=tela.querySelector('.passe-aviso');clearTimeout(avisoTimer);
  el.textContent=texto;el.dataset.tipo=tipo;el.classList.remove('mostra');void el.offsetWidth;el.classList.add('mostra');
  avisoTimer=setTimeout(()=>el.classList.remove('mostra'),3200);
 }
 function saldo(valor){
  const el=tela.querySelector('.passe-saldo');
  if(calmo()||saldoMostrado===null||saldoMostrado===valor){el.textContent=nf.format(valor);saldoMostrado=valor;return;}
  const de=saldoMostrado,ini=performance.now();saldoMostrado=valor;
  const c=tela.querySelector('.passe-carteira');c.classList.remove('pulsa');void c.offsetWidth;c.classList.add('pulsa');
  const passo=t=>{if(!el.isConnected)return;const f=Math.min(1,(t-ini)/600);el.textContent=nf.format(Math.round(de+(valor-de)*f));if(f<1)root.requestAnimationFrame(passo);};
  root.requestAnimationFrame(passo);
 }
 function aba(id){
  if(!['recompensas','missoes'].includes(id))id='recompensas';
  abaAtual=id;tela.dataset.aba=id;
  for(const b of tela.querySelectorAll('.passe-aba-botao')){const sim=b.dataset.aba===id;b.setAttribute('aria-selected',String(sim));b.tabIndex=sim?0:-1;b.classList.toggle('ativa',sim);}
  for(const p of tela.querySelectorAll('.passe-aba'))p.hidden=p.dataset.aba!==id;
 }
 function render(){
  const st=C.passe(),p=C.perfil();
  saldo(p.coins);
  tela.classList.toggle('premium',st.premium);
  tela.querySelector('.passe-nivel-num').textContent=String(st.nivel);
  const fr=st.nivel>=st.max?1:st.xpNoNivel/st.xpPorNivel;
  const xp=tela.querySelector('.passe-xp');xp.style.setProperty('--f',fr.toFixed(3));
  xp.setAttribute('aria-valuemax',String(st.xpPorNivel));xp.setAttribute('aria-valuenow',String(st.nivel>=st.max?st.xpPorNivel:st.xpNoNivel));
  tela.querySelector('.passe-xp-texto').textContent=st.nivel>=st.max?'NÍVEL MÁXIMO':st.xpNoNivel+' / '+st.xpPorNivel+' XP';
  tela.querySelector('.passe-nivel-texto').innerHTML='Nível <b>'+st.nivel+'</b> de '+st.max+(st.nivel<st.max?' · faltam '+st.falta+' XP':'');
  // Régua: preenchida até o centro da coluna do nível atual.
  tela.querySelector('.passe-regua-fill').style.width=((st.nivel-.5)*COLUNA)+'px';
  for(const col of tela.querySelectorAll('.passe-coluna'))col.classList.toggle('alcancado',+col.dataset.nivel<=st.nivel),col.classList.toggle('atual',+col.dataset.nivel===st.nivel);
  for(const b of tela.querySelectorAll('button.pr')){
   const r=recompensa(st,b.dataset.trilha,+b.dataset.nivel);if(!r)continue;
   b.classList.toggle('pode',r.pode);b.classList.toggle('resgatado',r.resgatado);b.classList.toggle('travado',r.travado);b.classList.toggle('longe',!r.alcancado);
   b.setAttribute('aria-label','Nível '+r.nivel+' '+(r.trilha==='premium'?'Premium':'Grátis')+': '+rotulo(r)+' · '+
    (r.resgatado?'resgatado':r.pode?'pronto para resgatar':r.travado?'precisa do Passe Premium':'chegue ao nível '+r.nivel));
  }
  tela.classList.toggle('encerrado',!!st.encerrado);
  const comprar=tela.querySelector('.passe-comprar'),fechado=st.encerrado&&!st.premium;
  comprar.classList.toggle('ativo',st.premium);comprar.classList.toggle('caro',!st.premium&&!st.podeComprar);comprar.classList.toggle('confirma',!!confirmando&&!st.premium);
  comprar.querySelector('span').innerHTML=st.premium?'✔ Premium ativo':fechado?'Encerrado':confirmando?'Confirmar? '+moedas(st.preco):'Comprar '+moedas(st.preco);
  comprar.setAttribute('aria-label',st.premium?'Passe Premium ativo':fechado?'Temporada encerrada: o Passe Premium não está mais à venda':confirmando?'Confirmar a compra do Passe Premium por '+st.preco+' moedas':'Comprar o Passe Premium por '+st.preco+' moedas');
  tela.querySelector('.passe-rotulo[data-trilha="premium"] .passe-rotulo-frase').textContent=st.premium?'Tudo liberado nesta temporada.':fechado?'Temporada encerrada.':st.podeComprar?'Unicorn + 29 recompensas.':'Faltam '+nf.format(st.faltamMoedas)+' moedas.';
  const tudo=tela.querySelector('.passe-tudo');tudo.disabled=!st.pendentes;tudo.querySelector('b').textContent=st.pendentes?String(st.pendentes):'';
  tudo.setAttribute('aria-label',st.pendentes?'Resgatar '+st.pendentes+' recompensas':'Nada para resgatar');
  const alertas=tela.querySelectorAll('.passe-alerta');
  alertas[0].hidden=!st.pendentes;alertas[0].textContent=String(st.pendentes);
  alertas[1].hidden=!st.missoesPendentes;alertas[1].textContent=String(st.missoesPendentes);
  // v1.1.1: as moedas vêm das missões aleatórias (pagas sozinhas ao fim da série, por isso não há botão).
  // v1.6.0: 3 por janela de 2 horas; a concluída fica marcada até a janela virar.
  const sm=C.missoes?.(),moedasMissoes=tela.querySelector('.passe-moedas-missoes');
  tela.classList.toggle('com-moedas',!!sm?.missoes?.length);
  moedasMissoes.innerHTML=(sm?.missoes||[]).map((m,i)=>'<article class="passe-moeda-missao'+(m.feita?' feita':'')+'" role="listitem" data-id="'+esc(m.id)+'" style="--i:'+i+'">'+
   '<span class="passe-moeda-valor"><img src="'+MOEDA+'" alt=""><b>+'+nf.format(m.moedas)+'</b></span>'+
   '<div><small>'+(m.feita?'✔ Concluída · paga':'Missão aleatória')+'</small><h3>'+esc(m.texto)+'</h3>'+
   '<div class="passe-missao-barra" role="progressbar" aria-label="Progresso de '+esc(m.texto)+', vale '+m.moedas+' moedas'+(m.feita?', concluída':'')+'" aria-valuemin="0" aria-valuemax="'+m.meta+'" aria-valuenow="'+m.progresso+'"><i style="--f:'+(m.progresso/m.meta).toFixed(3)+'"></i><b>'+nf.format(m.progresso)+' / '+nf.format(m.meta)+'</b></div></div></article>').join('');
  const missaoPasse=(m,i)=>'<article class="passe-missao'+(m.rotativa?' rotativa':'')+(m.resgatada?' feita':m.pode?' pode':'')+'" data-id="'+esc(m.id)+'" style="--i:'+i+'">'+
   '<span class="passe-missao-xp"><b>+'+m.xp+'</b>XP</span><h3>'+esc(m.texto)+'</h3>'+
   '<div class="passe-missao-barra" role="progressbar" aria-label="Progresso de '+esc(m.texto)+'" aria-valuemin="0" aria-valuemax="'+m.meta+'" aria-valuenow="'+m.progresso+'"><i style="--f:'+(m.progresso/m.meta).toFixed(3)+'"></i><b>'+m.progresso+' / '+m.meta+'</b></div>'+
   '<button type="button" class="passe-missao-botao"'+(m.pode?'':' disabled')+'><span>'+(m.resgatada?'✔ Feita':m.pode?'Resgatar':st.encerrado?'Encerrada':'Em andamento')+'</span></button></article>';
  const rot=st.rotativas;
  tela.querySelector('.passe-rotativas').innerHTML=(rot?.missoes||[]).map(missaoPasse).join('');
  tela.querySelector('.passe-missoes').innerHTML=st.missoes.map(missaoPasse).join('');
  for(const art of tela.querySelectorAll('.passe-missao.pode'))art.querySelector('button').addEventListener('click',()=>missao(art.dataset.id,art));
  contagens(st,sm);
 }
 // v1.6.0: contagem dos 15 dias do Passe e o tempo até as próximas missões (de moedas e do Passe).
 let marca='';
 const marcaDe=(st,sm)=>[st.encerrado,st.rotativas?.janela,sm?.renovaEm].join('|');
 function contagens(st,sm){
  const prazo=tela.querySelector('.passe-prazo');
  prazo.hidden=st.termina==null;prazo.classList.toggle('fim',!!st.encerrado);prazo.classList.toggle('perto',!st.encerrado&&st.restanteMs!=null&&st.restanteMs<2*86400000);
  prazo.querySelector('b').textContent=st.encerrado?'Temporada encerrada':'Termina em '+tempo(st.restanteMs);
  prazo.setAttribute('aria-label',st.encerrado?'O Passe desta temporada terminou: o que você já alcançou ainda pode ser resgatado':'O Passe termina em '+tempo(st.restanteMs));
  const renova=(bloco,texto)=>{const el=tela.querySelector('.passe-bloco[data-bloco="'+bloco+'"] .passe-renova');if(el)el.textContent=texto;};
  renova('moedas',sm?.restanteMs==null?'':'Novas em '+tempo(sm.restanteMs));
  renova('rotativas',st.encerrado?'Temporada encerrada':st.rotativas?'Novas em '+tempo(st.rotativas.restanteMs):'');
  marca=marcaDe(st,sm);
 }
 function irPara(nivel,suave=true){
  const alvo=Math.max(0,(nivel-1)*COLUNA-janela.clientWidth/2+COLUNA/2);
  if(janela.scrollTo)janela.scrollTo({left:alvo,behavior:suave&&!calmo()?'smooth':'auto'});else janela.scrollLeft=alvo;
 }
 const erro=e=>e==='premium'?'Esta recompensa é do Passe Premium.':e==='nivel'?'Você ainda não chegou a esse nível.':e==='resgatado'?'Já resgatada.':
  e==='coins'?'Moedas insuficientes.':e==='owned'?'O Passe Premium já é seu.':e==='repetido'?'Esta compra já foi feita.':
  e==='encerrado'?'A temporada do Passe terminou: só dá para resgatar o que você já alcançou.':e==='invalid'?'Essas missões já mudaram. Veja as novas.':
  e==='incompleta'?'Missão ainda em andamento.':'O navegador não conseguiu salvar. Nada mudou.';
 function chacoalha(el){el.classList.remove('nega');void el.offsetWidth;el.classList.add('nega');}
 async function resgatar(b){
  if(ocupado)return;
  const st=C.passe(),r=recompensa(st,b.dataset.trilha,+b.dataset.nivel);if(!r)return;
  if(!r.pode){
   som('erro');chacoalha(b);
   if(r.resgatado)aviso('Nível '+r.nivel+': já resgatada.');
   else if(r.travado){aviso('Recompensa do Passe Premium. Compre o Premium para liberar a trilha toda.','premium');chacoalha(tela.querySelector('.passe-comprar'));}
   else aviso('Chegue ao nível '+r.nivel+' para resgatar (faltam '+nf.format(Math.max(0,(r.nivel-1)*st.xpPorNivel-st.xp))+' XP).');
   return;
  }
  ocupado=true;
  let out;try{out=await C.resgatar(r.nivel,r.trilha);}catch{out={error:'storage'};}
  ocupado=false;
  if(!out||out.error){som('erro');aviso(erro(out?.error));render();return;}
  som(out.tipo==='moedas'||out.moedas?'moeda':'resgata');if(out.tipo!=='moedas')setTimeout(()=>som('resgata'),60);
  faiscas(b.querySelector('.pr-faiscas'));
  b.classList.remove('pegou');void b.offsetWidth;b.classList.add('pegou');
  aviso(textoGanho(out),'ganho');
  render();
 }
 function textoGanho(out){
  if(out.tipo==='moedas')return '+'+nf.format(out.valor)+' moedas!';
  if(out.repetido)return (out.tipo==='personagem'?out.nome:cartaApoio(out.id)?.name||out.nome)+' já era seu: +'+nf.format(out.moedas)+' moedas.';
  if(out.tipo==='apoio')return 'Carta de apoio '+(cartaApoio(out.id)?.name||out.nome)+'! Já está no seu Deck.';
  if(out.tipo==='cosmetico')return out.nome+'! Equipe no Deck → Cosméticos.';
  if(out.tipo==='personagem')return out.nome+' liberada na seleção!';
  return 'Recompensa resgatada!';
 }
 async function resgatarTudo(){
  if(ocupado)return;
  ocupado=true;
  let out;try{out=await C.resgatarTudo();}catch{out={error:'storage'};}
  ocupado=false;
  if(!out||out.error){som(out?.error==='nada'?'toque':'erro');aviso(out?.error==='nada'?'Nada para resgatar agora.':erro(out?.error));render();return;}
  som('resgata');setTimeout(()=>som('moeda'),220);
  for(const it of out.itens){const b=tela.querySelector('button.pr[data-trilha="'+it.trilha+'"][data-nivel="'+it.nivel+'"]');if(b){faiscas(b.querySelector('.pr-faiscas'),12,110);b.classList.remove('pegou');void b.offsetWidth;b.classList.add('pegou');}}
  const outros=out.itens.filter(i=>i.tipo!=='moedas').length;
  aviso(out.itens.length+' recompensas: +'+nf.format(out.moedas)+' moedas'+(outros?' e '+outros+' ite'+(outros>1?'ns':'m')+' novo'+(outros>1?'s':''):'')+'!','ganho');
  render();focoDentro();
 }
 async function comprar(botao){
  if(ocupado)return;
  const st=C.passe();
  if(st.premium){som('toque');aviso('O Passe Premium já é seu. Bom proveito!');return;}
  if(st.encerrado){som('erro');chacoalha(botao);aviso(erro('encerrado'));return;}
  if(!st.podeComprar){som('erro');chacoalha(botao);const c=tela.querySelector('.passe-carteira');chacoalha(c);aviso('Faltam '+nf.format(st.faltamMoedas)+' moedas para o Passe Premium. Vença séries para ganhar mais.');return;}
  if(!confirmando){confirmando=setTimeout(()=>{confirmando=0;if(tela.isConnected)render();},4000);som('confirma');render();return;}
  clearTimeout(confirmando);confirmando=0;
  ocupado=true;botao.setAttribute('aria-busy','true');
  let out;try{out=await C.comprarPremium(C.pedido());}catch{out={error:'storage'};}
  botao.removeAttribute('aria-busy');
  if(!out||out.error){ocupado=false;som('erro');aviso(erro(out?.error));render();return;}
  render();
  await revelar(out);
  ocupado=false;
  render();
 }
 // Compra do Premium: a personagem da temporada aparece com raios, confete e o selo de exclusiva.
 function revelar(out){
  return new Promise(resolve=>{
   const ex=out.exclusivos?.[0];
   const camada=doc.createElement('div');
   camada.className='passe-revela';camada.setAttribute('role','alertdialog');camada.setAttribute('aria-labelledby','passe-revela-titulo');
   camada.innerHTML='<span class="passe-revela-raios" aria-hidden="true"></span><span class="passe-revela-confete" aria-hidden="true"></span>'+
    '<div class="passe-revela-arte"><img src="'+ARTE_HEROI+'" alt="" draggable="false"></div>'+
    '<div class="passe-revela-texto"><small>PASSE PREMIUM · TEMPORADA '+st0.temporada+'</small><h3 id="passe-revela-titulo">'+
     (ex&&!ex.repetido?esc(ex.nome)+' é sua!':'Premium liberado!')+'</h3><p>'+
     (ex?ex.repetido?'Você já tinha a '+esc(ex.nome)+': +'+nf.format(ex.moedas)+' moedas. ':'Exclusiva da temporada, já liberada na seleção. ':'')+'A trilha Premium inteira está aberta: resgate o que já alcançou.</p>'+
    '<button type="button" class="passe-revela-ok"><span>Continuar</span></button></div>';
   palco.append(camada);
   som('compra');confete(camada.querySelector('.passe-revela-confete'));
   const ok=camada.querySelector('.passe-revela-ok');
   const fim=()=>{camada.classList.add('saindo');setTimeout(()=>{camada.remove();resolve();},calmo()?0:260);tela.querySelector('.passe-tudo')?.focus({preventScroll:true});};
   ok.addEventListener('click',fim,{once:true});
   setTimeout(()=>ok.focus({preventScroll:true}),calmo()?0:500);
  });
 }
 async function missao(id,art){
  if(ocupado)return;
  ocupado=true;
  let out;try{out=await C.resgatarMissao(id);}catch{out={error:'storage'};}
  ocupado=false;
  if(!out||out.error){som('erro');aviso(erro(out?.error));render();return;}
  som('resgata');
  aviso('+'+out.xp+' XP do Passe!'+(out.niveis>0?' Você subiu para o nível '+out.nivel+'!':''),'ganho');
  render();
  const novo=tela.querySelector('.passe-missao[data-id="'+CSS.escape(id)+'"]');if(novo){novo.classList.add('pegou');}
  focoDentro();
 }
 // A lista de missões é redesenhada: o foco não pode cair fora da tela (Esc e Tab continuam funcionando).
 function focoDentro(){
  if(!tela.isConnected||tela.contains(doc.activeElement))return;
  (tela.querySelector('.passe-aba-botao[aria-selected="true"]')||tela.querySelector('.passe-voltar'))?.focus({preventScroll:true});
 }

 // Eventos
 tela.querySelectorAll('.passe-aba-botao').forEach((b,i,abas)=>{
  b.addEventListener('click',()=>{if(abaAtual!==b.dataset.aba){som('aba');aba(b.dataset.aba);}});
  b.addEventListener('keydown',e=>{const passo=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(!passo)return;e.preventDefault();const alvo=abas[(i+passo+abas.length)%abas.length];alvo.focus();som('aba');aba(alvo.dataset.aba);});
 });
 tela.querySelectorAll('button.pr').forEach(b=>b.addEventListener('click',()=>{if(!arrastou)resgatar(b);}));
 tela.querySelector('.passe-comprar').addEventListener('click',e=>comprar(e.currentTarget));
 tela.querySelector('.passe-tudo').addEventListener('click',resgatarTudo);
 tela.querySelectorAll('.passe-seta').forEach(b=>b.addEventListener('click',()=>{som('toque');janela.scrollBy?.({left:+b.dataset.dir*COLUNA*4,behavior:calmo()?'auto':'smooth'});}));
 // A roda do mouse rola a trilha para os lados; dá para arrastar com o ponteiro.
 janela.addEventListener('wheel',e=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){janela.scrollLeft+=e.deltaY;e.preventDefault();}},{passive:false});
 let arrasto=null,arrastou=false;
 janela.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;arrasto={x:e.clientX,left:janela.scrollLeft,id:e.pointerId};arrastou=false;});
 janela.addEventListener('pointermove',e=>{if(!arrasto||e.pointerId!==arrasto.id)return;const dx=e.clientX-arrasto.x;if(Math.abs(dx)>6){arrastou=true;janela.classList.add('arrastando');}if(arrastou)janela.scrollLeft=arrasto.left-dx/(parseFloat(tela.style.getPropertyValue('--k'))||1);});
 const solta=()=>{arrasto=null;janela.classList.remove('arrastando');setTimeout(()=>{arrastou=false;},0);};
 janela.addEventListener('pointerup',solta);janela.addEventListener('pointercancel',solta);janela.addEventListener('pointerleave',()=>{if(arrasto)solta();});
 janela.addEventListener('keydown',e=>{const passo=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(passo){e.preventDefault();janela.scrollBy?.({left:passo*COLUNA,behavior:calmo()?'auto':'smooth'});}});
 const aoMudar=()=>{if(!ocupado&&tela.isConnected)render();};
 root.addEventListener('goghos:conta',aoMudar);root.addEventListener('storage',aoMudar);
 // v1.6.0: as contagens (fim do Passe e janelas das missões) andam com a tela aberta; a virada da janela troca as missões.
 // Só as contagens mudam; quando uma janela vira (ou a temporada acaba), a tela inteira é redesenhada.
 const relogio=setInterval(()=>{
  if(!tela.isConnected){clearInterval(relogio);return;}
  if(ocupado)return;
  const st=C.passe(),sm=C.missoes?.();
  if(marcaDe(st,sm)!==marca&&!confirmando)render();else contagens(st,sm);
 },15000);
 const fechar=()=>{
  if(ocupado||!tela.isConnected||tela.classList.contains('saindo'))return;
  clearTimeout(confirmando);clearTimeout(avisoTimer);
  root.removeEventListener('resize',escala);root.removeEventListener('goghos:conta',aoMudar);root.removeEventListener('storage',aoMudar);clearInterval(relogio);
  const fim=()=>{tela.remove();aberta=null;try{volta?.focus?.({preventScroll:true});}catch{}op.aoFechar?.();};
  if(calmo())fim();else{tela.classList.add('saindo');setTimeout(fim,260);}
 };
 tela.querySelector('.passe-voltar').addEventListener('click',fechar);
 tela.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!tela.querySelector('.passe-revela')){e.preventDefault();fechar();}
  else if(e.key==='Tab'){
   const camada=tela.querySelector('.passe-revela')||tela;
   const itens=[...camada.querySelectorAll('button:not([disabled]),[tabindex="0"]')].filter(el=>el.offsetParent!==null);
   if(itens.length){const i=itens.indexOf(doc.activeElement),alvo=e.shiftKey?(i<=0?itens.at(-1):null):(i===itens.length-1||i<0?itens[0]:null);if(alvo){e.preventDefault();alvo.focus();}}
  }
  e.stopPropagation();
 });
 aba(op.aba||'recompensas');
 render();
 // Abre no primeiro nível com recompensa para resgatar (ou no nível atual).
 const pend=C.passe().recompensas.filter(r=>r.pode).map(r=>r.nivel);
 irPara(pend.length?Math.min(...pend):st0.nivel,false);
 som('abre');
 tela.querySelector('.passe-voltar').focus({preventScroll:true});
 aberta={tela,fechar,render,aba};
 return aberta;
}
function fechar(){aberta?.fechar();}
root.GoghosPasse=Object.freeze({abrir,fechar,aberta:()=>!!aberta});
})(globalThis);
