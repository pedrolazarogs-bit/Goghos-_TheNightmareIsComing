/* GOGHOS · Loja (v1.0.0), aberta pelo botão Loja do menu principal (ou por pacotes.html).
   v0.99.13: Loja de Boosters de apoio, na tela de modos: vitrine com os Boosters de Apoio e Brilhante, chances de cada
   raridade, carteira de moedas e a coleção com as cartas novas marcadas; abertura com o lacre rasgado, a carta subindo
   de costas, tremendo na cor da raridade e girando para mostrar o selo.
   v1.0.0: tudo o que se compra fica aqui, em quatro abas no mesmo estilo:
     · Personagens: os 29 personagens da coleção com arte, raridade, preço e situação (inicial, na coleção, bloqueado),
       filtros por raridade e situação, e a ficha do escolhido (classe, habilidade, vida, ataque, velocidade) com a compra
       direta pelo preço da raridade (tabela do autor em js/ui/economia.js).
     · Boosters de personagens: Basic, Premium e Ultimate, com as chances da tabela do autor e a mesma abertura dos
       Boosters de apoio (rasgar, subir, carregar, girar e mostrar a raridade). O personagem vai para a coleção na compra;
       a revelação só confirma (se a página fechar no meio, ele é revelado na próxima visita, sem cobrar de novo).
     · Boosters de apoio: os Boosters de Apoio e Brilhante da v0.99.13, com a coleção de apoios.
     · Cosméticos: títulos e molduras do perfil do menu, com prévia, compra e equipar.
   v1.1.0: a Unicorn é exclusiva do Passe da Temporada 1: na Loja ela aparece com o selo "Passe S1" e o botão leva ao
   Passe; os cosméticos do Passe não ficam à venda.
   Cada compra confere o saldo, recusa repetidos e passa pela conta (js/ui/conta.js) com um número de pedido: o mesmo
   pedido nunca cobra duas vezes, mesmo com duas abas abertas. Sem movimento reduzido, tudo acontece direto.
   v1.8.0 (pedido do autor): todos os Boosters ficam numa aba só, "Boosters", numa página com rolagem e atalhos fixos no
   topo para as seções Personagens (Basic, Premium, Ultimate), Apoio (Apoio e Brilhante) e ULTRA (Booster ULTRA). As
   abas antigas "apoio" e "ultra" (links do DECK, pacotes.html?aba=apoio) abrem a aba Boosters já na seção certa.
   O Booster ULTRA dá uma carta ULTRA que a conta ainda não tem; sem o personagem dela, a carta vem e fica guardada,
   mas bloqueada: o Modo ULTRA só aparece na partida com a carta e o personagem. */
(function(root){
'use strict';
const doc=root.document;
const MOEDA='assets/estatisticas-v090/moeda.webp',LOGO='assets/menu-v036/logo.webp',ESTRELA='assets/menu-v036/star.webp',MOLDURA='assets/menu-v036/frame.webp';
const ARTE={apoio:'assets/modos-v089/mike.webp',brilhante:'assets/modos-v089/unicorn.webp',basic:'assets/modos-v089/sam.webp',premium:'assets/modos-v089/nully.webp',ultimate:'assets/modos-v089/demonio-roxo.webp',
 ultra:'assets/ultra-v172/cavaleiro-ultra.webp'};
const PALAVRA={apoio:'APOIO',brilhante:'BRILHANTE',basic:'BASIC',premium:'PREMIUM',ultimate:'ULTIMATE',ultra:'ULTRA'};
const SELO={comum:'COMUM',raro:'RARO!',epico:'ÉPICO!',mitico:'MÍTICO!',lendario:'LENDÁRIO!',secreto:'SECRETO!!',ultra:'ULTRA!!'};
const COR={comum:'#5aa8ff',raro:'#41e087',epico:'#b45cff',mitico:'#ff4d6d',lendario:'#ffd84a',secreto:'#7dffe0',ultra:'#ff7ac8'};
const GRANDE=new Set(['epico','mitico','lendario','secreto','ultra']),EPICA=new Set(['lendario','secreto','ultra']);
const ARCO=['#ff9ad5','#ffe27a','#8ff7c7','#9ac8ff','#ffffff'];
const ABAS=[['personagens','Personagens'],['boosters','Boosters'],['cosmeticos','Cosméticos']];
// v1.8.0: seções da página de Boosters (atalhos fixos no topo) e as abas antigas que viraram seções.
const SECOES=[['personagens','Personagens'],['apoio','Apoio'],['ultra','ULTRA']];
const ABA_ANTIGA={apoio:'apoio',ultra:'ultra'};
const PACOTES_HEROI=['basic','premium','ultimate'];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=new Intl.NumberFormat('pt-BR');
const pct=x=>x>0&&x<.01?'<1%':Math.round(x*100)+'%';
const conta=()=>root.GoghosConta,catalogo=()=>root.GoghosCatalogo,economia=()=>root.GoghosEconomia;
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
const ACORDES={comum:[523,659],raro:[523,659,784],epico:[523,659,784,1046],mitico:[523,659,784,1046,1318],lendario:[523,659,784,1046,1318,1568],secreto:[392,523,659,784,1046,1318,1568,2093],
 ultra:[330,392,523,659,784,1046,1318,1568,2093]};
const SONS={
 abre:()=>tons([[300,620,0,.22,'triangle',.07]]),
 toque:()=>tons([[660,880,0,.07,'triangle',.05]]),
 aba:()=>tons([[520,780,0,.09,'triangle',.05]]),
 moeda:()=>tons([[1318,1318,0,.09,'square',.04],[1760,1760,.07,.18,'square',.04]]),
 erro:()=>tons([[180,140,0,.18,'sawtooth',.05],[150,110,.12,.2,'sawtooth',.05]]),
 chega:()=>{ruido(.35,400,1800,.12);tons([[220,330,0,.3,'triangle',.05]]);},
 rasga:()=>{ruido(.45,3200,700,.32);tons([[160,70,0,.18,'sawtooth',.06]]);},
 sobe:()=>{ruido(.8,300,2400,.1);tons([[200,600,0,.8,'sine',.05]]);},
 carga:()=>tons([[220,440,0,.5,'sine',.05]]),
 revela:r=>{const base=ACORDES[r]||[523];
  tons(base.map((f,i)=>[f,f*1.01,i*.08,.32+i*.03,'triangle',.07]));if(GRANDE.has(r))ruido(.9,1500,6000,.06);},
 guarda:()=>tons([[880,440,0,.25,'triangle',.06],[1320,1760,.12,.12,'sine',.04]]),
 equipa:()=>tons([[440,660,0,.12,'triangle',.06],[880,1320,.1,.16,'triangle',.05]])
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
const moedas=valor=>'<img src="'+MOEDA+'" alt="">'+nf.format(valor);

function vitrine(id,nome,frase){
 return '<section class="loja-vitrine" data-pack="'+id+'" aria-label="'+esc(nome)+'">'+
  '<div class="loja-estante">'+pacote(id)+'</div>'+
  '<h3 class="loja-nome">'+esc(nome)+'</h3><p class="loja-frase">'+esc(frase)+'</p>'+
  '<ul class="loja-chances" aria-label="Chances de cada raridade"></ul>'+
  '<button type="button" class="loja-botao" data-comprar="'+id+'"><span></span></button>'+
  '<p class="loja-motivo" role="status" aria-live="polite"></p></section>';
}
// O brilho holográfico da carta ULTRA segue o recorte da arte (a carta tem fundo transparente).
const mascara=arte=>"-webkit-mask-image:url('"+esc(arte)+"');mask-image:url('"+esc(arte)+"')";
function cabecalho(id,titulo,frase){
 return '<header class="secao-cabeca"><h3 id="loja-secao-'+id+'-titulo">'+esc(titulo)+'</h3><p>'+esc(frase)+'</p></header>';
}
function ultraItem(u,i){
 return '<article class="ultra-item" data-id="'+esc(u.id)+'" style="--i:'+i+'">'+
  '<div class="ultra-carta"><img src="'+esc(u.arte)+'" alt="" draggable="false"><span class="holo" style="'+mascara(u.arte)+'"></span><span class="ultra-cadeado" aria-hidden="true"></span></div>'+
  '<div class="ultra-texto"><span class="ultra-selo">ULTRA</span><h4>'+esc(u.nome)+'</h4>'+
   '<ul class="ficha-stats ultra-stats" aria-label="Atributos no Modo ULTRA"><li><b>'+esc(u.vida)+'</b>PV</li><li><b>'+esc(u.ataque)+'</b>ATQ</li><li><b>'+esc(u.velocidade)+'</b>VEL</li></ul>'+
   '<p class="ultra-desc">'+esc(u.descricao)+'</p><p class="ultra-estado"></p>'+
   '<button type="button" class="loja-botao ultra-heroi" hidden><span></span></button>'+
  '</div></article>';
}
function carta(card,i){
 return '<button type="button" class="colecao-carta" data-id="'+esc(card.id)+'" data-r="'+esc(card.rarity)+'" style="--i:'+i+'">'+
  '<span class="colecao-moldura"><img src="'+esc(card.card)+'" alt="" draggable="false"></span><span class="colecao-nome">'+esc(card.name)+'</span></button>';
}
function heroi(c,i){
 return '<button type="button" class="loja-heroi" data-nome="'+esc(c.nome)+'" data-r="'+c.raridade+'" style="--i:'+i+'">'+
  '<span class="heroi-arte'+(c.inteira?'':' carta')+'"><img src="'+esc(c.arte)+'" alt="" draggable="false" loading="lazy"></span>'+
  '<span class="heroi-nome">'+esc(c.nome)+'</span><span class="heroi-preco"></span></button>';
}
// v1.10.0 · Em breve (Dabby Edy): a faixa abre a ficha do personagem anunciado; sem preço e sem compra.
function heroiBreve(c,i){
 return '<button type="button" class="loja-heroi em-breve" data-nome="'+esc(c.nome)+'" data-r="breve" style="--i:'+i+'" aria-label="'+esc(c.nome+' · em breve, ainda não está à venda')+'">'+
  '<span class="heroi-arte"><img src="'+esc(c.arte)+'" alt="" draggable="false" loading="lazy"></span>'+
  '<span class="heroi-nome">'+esc(c.nome)+'</span><span class="heroi-preco">EM BREVE</span></button>';
}
function previaCosmetico(c){
 if(c.tipo==='titulo')return '<span class="cosm-previa cosm-titulo"><b>'+esc(c.texto)+'</b></span>';
 return '<span class="cosm-previa cosm-moldura'+(c.prisma?' prisma':'')+'" style="--filtro:'+esc(c.filtro)+';--brilho:'+esc(c.brilho)+'"><img src="'+MOLDURA+'" alt="" draggable="false"><i>G</i></span>';
}

function abrir(op={}){
 if(aberta){if(op.aba)aberta.aba(op.aba,op.secao);return aberta;}
 const P=root.GoghosPacotes,C=conta(),K=catalogo(),E=economia();
 if(!P||!C||!K||!E||!doc?.body)return null;
 const herois=K.personagens(),RAR=C.RARIDADES,ULTRAS=E.ULTRAS||[],BU=E.BOOSTERS_ULTRA?.ultra||{nome:'Booster ULTRA',frase:''};
 const volta=doc.activeElement;
 const tela=doc.createElement('div');
 tela.className='loja'+(calmo()?' calmo':'');
 tela.setAttribute('role','dialog');tela.setAttribute('aria-modal','true');tela.setAttribute('aria-labelledby','loja-titulo');
 const filtrosRaridade='<button type="button" class="loja-filtro ativo" data-filtro-r="">Todas</button>'+RAR.filter(r=>herois.some(c=>c.raridade===r.id)).map(r=>'<button type="button" class="loja-filtro" data-filtro-r="'+r.id+'" data-r="'+r.id+'">'+esc(r.nome)+'</button>').join('');
 const filtrosSituacao='<button type="button" class="loja-filtro ativo" data-filtro-s="">Todos</button><button type="button" class="loja-filtro" data-filtro-s="bloqueado">Bloqueados</button><button type="button" class="loja-filtro" data-filtro-s="tem">Na coleção</button>';
 tela.innerHTML='<div class="loja-ceu" aria-hidden="true"></div><div class="loja-pontos" aria-hidden="true">'+estrelas(30)+'</div>'+
  '<div class="loja-palco">'+
   '<h2 class="loja-titulo" id="loja-titulo">Loja</h2>'+
   '<div class="loja-abas" role="tablist" aria-label="Categorias da loja">'+ABAS.map(([id,nome],i)=>'<button type="button" role="tab" class="loja-aba-botao" id="loja-aba-'+id+'" data-aba="'+id+'" aria-controls="loja-painel-'+id+'" style="--i:'+i+'"><span>'+esc(nome)+'</span><b class="loja-aba-alerta" hidden>!</b></button>').join('')+'</div>'+
   '<div class="loja-carteira" aria-live="polite"><img src="'+MOEDA+'" alt=""><b class="loja-saldo">0</b><small>moedas</small></div>'+
   '<button type="button" class="loja-voltar"><span>← Voltar</span></button>'+
   // Personagens
   '<section class="loja-aba" id="loja-painel-personagens" data-aba="personagens" role="tabpanel" aria-labelledby="loja-aba-personagens" hidden>'+
    '<div class="loja-ficha" data-r="comum">'+
     '<div class="ficha-arte"><span class="ficha-raios" aria-hidden="true"></span><img alt="" draggable="false"><span class="ficha-selo" aria-hidden="true">DESBLOQUEADO!</span><span class="ficha-faiscas abre-faiscas" aria-hidden="true"></span></div>'+
     '<span class="ficha-raridade"></span><h3 class="ficha-nome"></h3><p class="ficha-classe"></p>'+
     '<ul class="ficha-stats"><li><b class="st-vida"></b>PV</li><li><b class="st-ataque"></b>ATQ</li><li><b class="st-vel"></b>VEL</li><li><b class="st-folego"></b>Fôlego</li></ul>'+
     '<p class="ficha-habilidade"></p>'+
     '<button type="button" class="loja-botao ficha-comprar"><span></span></button><p class="loja-motivo ficha-motivo" role="status" aria-live="polite"></p>'+
    '</div>'+
    '<div class="loja-mostruario">'+
     '<div class="loja-filtros"><div role="group" aria-label="Filtrar por raridade">'+filtrosRaridade+'</div><div role="group" aria-label="Filtrar por situação">'+filtrosSituacao+'</div></div>'+
     '<div class="loja-herois">'+herois.map(heroi).join('')+(K.emBreve?.()||[]).map((c,i)=>heroiBreve(c,herois.length+i)).join('')+'</div><p class="loja-vazio" hidden>Nenhum personagem com esses filtros.</p>'+
    '</div>'+
   '</section>'+
   // v1.8.0 · Boosters: uma página só, com rolagem e atalhos para Personagens, Apoio e ULTRA
   '<section class="loja-aba" id="loja-painel-boosters" data-aba="boosters" role="tabpanel" aria-labelledby="loja-aba-boosters" hidden>'+
    '<nav class="loja-atalhos" aria-label="Seções dos Boosters"><span class="loja-atalhos-ir" aria-hidden="true">Ir para</span>'+SECOES.map(([id,nome],i)=>'<button type="button" class="loja-atalho" data-ir="'+id+'" aria-controls="loja-secao-'+id+'" style="--i:'+i+'"><span>'+esc(nome)+'</span><b class="loja-aba-alerta" hidden>!</b></button>').join('')+
     '<span class="loja-atalhos-dica" aria-hidden="true">ou role a página ↓</span></nav>'+
    '<div class="loja-rolagem" tabindex="-1">'+
    // Boosters de personagens
    '<section class="loja-secao" id="loja-secao-personagens" data-secao="personagens" aria-labelledby="loja-secao-personagens-titulo">'+
     cabecalho('personagens','Boosters de personagens','Personagens novos para a sua coleção.')+
     '<div class="secao-linha">'+PACOTES_HEROI.map(id=>vitrine(id,E.BOOSTERS_PERSONAGEM[id].nome,E.BOOSTERS_PERSONAGEM[id].frase)).join('')+'</div>'+
     '<div class="loja-trilha" aria-label="Personagens da coleção"><span class="trilha-titulo">Coleção</span><div class="trilha-rostos">'+
      herois.map(c=>'<i data-nome="'+esc(c.nome)+'" data-r="'+c.raridade+'" title="'+esc(c.nome)+'"><img class="'+(c.inteira?'':'carta')+'" src="'+esc(c.arte)+'" alt="" loading="lazy"></i>').join('')+
     '</div><b class="trilha-contagem"></b></div>'+
    '</section>'+
    // Boosters de apoio (v0.99.13)
    '<section class="loja-secao" id="loja-secao-apoio" data-secao="apoio" aria-labelledby="loja-secao-apoio-titulo">'+
     cabecalho('apoio','Boosters de apoio','Cartas de apoio para montar o seu deck de 3.')+
     '<div class="secao-linha">'+vitrine('apoio',P.PACKS.apoio.name,P.PACKS.apoio.tagline)+vitrine('brilhante',P.PACKS.brilhante.name,P.PACKS.brilhante.tagline)+
     '<section class="loja-colecao" aria-labelledby="loja-colecao-titulo"><header><h3 id="loja-colecao-titulo">Seus apoios</h3><span class="loja-contagem"></span></header>'+
      '<div class="loja-progresso" aria-hidden="true">'+P.catalog.map(c=>'<i data-id="'+esc(c.id)+'" data-r="'+esc(c.rarity)+'"></i>').join('')+'</div>'+
      '<div class="loja-grade">'+P.catalog.map(carta).join('')+'</div></section></div>'+
    '</section>'+
    // v1.8.0 · Booster ULTRA
    '<section class="loja-secao" id="loja-secao-ultra" data-secao="ultra" aria-labelledby="loja-secao-ultra-titulo">'+
     cabecalho('ultra','Booster ULTRA','A carta ULTRA libera o Modo ULTRA do personagem na partida. Sem o personagem, ela fica guardada e bloqueada.')+
     '<div class="secao-linha">'+vitrine('ultra',BU.nome,BU.frase)+
      '<section class="loja-ultras" aria-labelledby="loja-ultras-titulo"><header><h3 id="loja-ultras-titulo">Suas cartas ULTRA</h3><span class="ultras-contagem"></span></header>'+
       '<div class="ultras-lista">'+ULTRAS.map(ultraItem).join('')+'</div></section></div>'+
    '</section>'+
   '</div></section>'+
   // Cosméticos
   '<section class="loja-aba" id="loja-painel-cosmeticos" data-aba="cosmeticos" role="tabpanel" aria-labelledby="loja-aba-cosmeticos" hidden>'+
    [['titulo','Títulos','Aparecem no seu perfil do menu e no ranking.'],['moldura','Molduras','Mudam a moldura do seu perfil no menu e no ranking.']].map(([tipo,nome,frase])=>
     '<section class="loja-cosmeticos" data-tipo="'+tipo+'"><header><h3>'+nome+'</h3><p>'+frase+'</p></header><div class="cosm-lista">'+
      C.COSMETICOS.filter(c=>c.tipo===tipo&&!c.passe&&!c.podio).map((c,i)=>'<article class="cosm-item" data-id="'+esc(c.id)+'" data-r="'+esc(c.raridade)+'" style="--i:'+i+'">'+previaCosmetico(c)+
       '<span class="cosm-raridade">'+esc(C.raridadeInfo(c.raridade)?.nome||'')+'</span><h4>'+esc(c.nome)+'</h4><p class="cosm-estado"></p>'+
       '<button type="button" class="loja-botao cosm-botao"><span></span></button></article>').join('')+
     '</div></section>').join('')+
    '<p class="loja-motivo cosm-motivo" role="status" aria-live="polite"></p>'+
   '</section>'+
  '</div>';
 doc.body.append(tela);
 const palco=tela.querySelector('.loja-palco');
 escala(tela);
 const redimensiona=()=>escala(tela);
 root.addEventListener('resize',redimensiona);
 let ocupado=false,saldoMostrado=null,abaAtual=null,escolhido=null,filtroR='',filtroS='';
 const perfil=()=>C.perfil();

 function mostrarSaldo(valor,animar){
  const el=tela.querySelector('.loja-saldo');
  if(!animar||calmo()||saldoMostrado===null){el.textContent=nf.format(valor);saldoMostrado=valor;return;}
  const de=saldoMostrado,ini=performance.now(),dur=600;saldoMostrado=valor;
  const passo=t=>{if(!el.isConnected)return;const f=Math.min(1,(t-ini)/dur);el.textContent=nf.format(Math.round(de+(valor-de)*f));if(f<1)root.requestAnimationFrame(passo);};
  root.requestAnimationFrame(passo);
 }
 function gastou(valor,antes){
  if(!(valor>0))return;
  som('moeda');const c=tela.querySelector('.loja-carteira');c.classList.remove('gasta');void c.offsetWidth;c.classList.add('gasta');
  mostrarSaldo(antes-valor,true);
  const g=doc.createElement('span');g.className='loja-gasto';g.textContent='−'+nf.format(valor);palco.append(g);g.addEventListener('animationend',()=>g.remove(),{once:true});
 }
 function recusa(botao,motivo){
  som('erro');botao.classList.remove('nega');void botao.offsetWidth;botao.classList.add('nega');
  if(motivo==='coins'){const c=tela.querySelector('.loja-carteira');c.classList.remove('sem');void c.offsetWidth;c.classList.add('sem');}
 }
 const erroTexto=e=>e==='coins'?'Moedas insuficientes.':e==='owned'?'Já está na sua coleção.':e==='complete'?'Coleção completa.':e==='empty'?'Nada novo neste Booster.':
  e==='repetido'?'Esta compra já foi feita.':'O navegador não conseguiu salvar. Nenhuma moeda foi gasta.';

 // ---------- Abas ----------
 // v1.8.0: "apoio" e "ultra" (abas antigas) abrem a aba Boosters na seção certa.
 function aba(id,secao){
  if(ABA_ANTIGA[id]){secao=ABA_ANTIGA[id];id='boosters';}
  if(!ABAS.some(a=>a[0]===id))id='personagens';
  abaAtual=id;
  tela.dataset.aba=id;
  for(const b of tela.querySelectorAll('.loja-aba-botao')){const sim=b.dataset.aba===id;b.setAttribute('aria-selected',String(sim));b.tabIndex=sim?0:-1;b.classList.toggle('ativa',sim);}
  for(const p of tela.querySelectorAll('.loja-aba'))p.hidden=p.dataset.aba!==id;
  try{root.sessionStorage?.setItem('goghos.loja.aba',id);}catch{}
  if(id==='boosters')secao?irPara(secao,false):marcarSecao(secaoVisivel());
 }
 // ---------- Página de Boosters: rolagem e atalhos ----------
 const painelBoosters=tela.querySelector('#loja-painel-boosters'),rolagem=painelBoosters.querySelector('.loja-rolagem'),atalhos=painelBoosters.querySelector('.loja-atalhos');
 const posicao=el=>{const k=Number(getComputedStyle(tela).getPropertyValue('--k'))||1;return rolagem.scrollTop+(el.getBoundingClientRect().top-rolagem.getBoundingClientRect().top)/k;};
 function irPara(secao,suave){
  const alvo=rolagem.querySelector('.loja-secao[data-secao="'+secao+'"]');if(!alvo||painelBoosters.hidden)return;
  const top=Math.max(0,Math.round(posicao(alvo)));
  try{rolagem.scrollTo({top,behavior:suave&&!calmo()?'smooth':'auto'});}catch{rolagem.scrollTop=top;}
  marcarSecao(secao);
 }
 function secaoVisivel(){
  const secoes=[...rolagem.querySelectorAll('.loja-secao')];
  if(rolagem.scrollTop+rolagem.clientHeight>=rolagem.scrollHeight-6&&rolagem.scrollTop>0)return secoes.at(-1).dataset.secao;
  const linha=rolagem.scrollTop+160;let atual=secoes[0].dataset.secao;
  for(const sec of secoes)if(posicao(sec)<=linha)atual=sec.dataset.secao;
  return atual;
 }
 function marcarSecao(secao){
  for(const b of atalhos.querySelectorAll('.loja-atalho')){const sim=b.dataset.ir===secao;b.classList.toggle('ativo',sim);if(sim)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current');}
 }
 // Deixa um elemento da página de Boosters à vista (para a carta voar até ele ao guardar).
 function mostrarNaPagina(el){
  if(!el||painelBoosters.hidden||!rolagem.contains(el))return;
  const topo=posicao(el),fim=topo+el.offsetHeight,de=rolagem.scrollTop,ate=rolagem.scrollTop+rolagem.clientHeight;
  if(topo>=de&&fim<=ate)return;
  rolagem.scrollTop=Math.max(0,Math.round(topo-60));
 }

 // ---------- Render ----------
 function situacaoHeroi(p,c){
  if(C.possui(p,c.nome))return c.inicial?'inicial':'tem';
  return 'bloqueado';
 }
 function renderPersonagens(p){
  let visiveis=0;
  for(const b of tela.querySelectorAll('.loja-heroi.em-breve')){
   b.classList.toggle('escolhido',escolhido===b.dataset.nome);b.setAttribute('aria-pressed',String(escolhido===b.dataset.nome));
   b.hidden=!!(filtroR||filtroS);
  }
  for(const b of tela.querySelectorAll('.loja-heroi:not(.em-breve)')){
   const c=K.porNome(b.dataset.nome),sit=situacaoHeroi(p,c),st=C.statusPersonagem(p,c.nome);
   b.classList.toggle('tem',sit!=='bloqueado');b.classList.toggle('caro',sit==='bloqueado'&&st.reason==='coins');
   b.classList.toggle('escolhido',escolhido===c.nome);b.setAttribute('aria-pressed',String(escolhido===c.nome));
   const passe=st.reason==='passe';
   b.classList.toggle('do-passe',passe);
   b.querySelector('.heroi-preco').innerHTML=sit==='inicial'?'INICIAL':sit==='tem'?'✔ LIBERADO':passe?'PASSE S1':moedas(c.preco);
   b.setAttribute('aria-label',c.nome+' · '+C.raridadeInfo(c.raridade).nome+' · '+(sit==='bloqueado'?(passe?'exclusiva do Passe da Temporada 1':'bloqueado, '+c.preco+' moedas'):'na coleção'));
   const mostra=(!filtroR||c.raridade===filtroR)&&(!filtroS||(filtroS==='tem'?sit!=='bloqueado':sit==='bloqueado'));
   b.hidden=!mostra;if(mostra)visiveis++;
  }
  tela.querySelector('.loja-vazio').hidden=visiveis>0;
  ficha(p);
 }
 function fichaBreve(c){
  const caixa=tela.querySelector('.loja-ficha');
  caixa.dataset.r='breve';caixa.classList.add('em-breve');caixa.classList.remove('do-passe');
  const img=caixa.querySelector('.ficha-arte img');if(img.getAttribute('src')!==c.arte)img.src=c.arte;img.classList.remove('carta');
  caixa.querySelector('.ficha-raridade').textContent='Em breve';
  caixa.querySelector('.ficha-nome').textContent=c.nome;
  caixa.querySelector('.ficha-classe').textContent=c.classe+' · '+c.habilidade+' ('+c.habilidadeTipo+') · ataque '+c.ataqueNome;
  caixa.querySelector('.st-vida').textContent=c.vida;
  caixa.querySelector('.st-ataque').textContent=K.ataqueTexto(c);
  caixa.querySelector('.st-vel').textContent=c.velocidade;
  caixa.querySelector('.st-folego').textContent=c.folego;
  caixa.querySelector('.ficha-habilidade').textContent=c.habilidade+': '+c.descricao;
  caixa.querySelector('.ficha-comprar').hidden=true;
  caixa.querySelector('.ficha-motivo').textContent='Em breve: chega numa próxima atualização. Ainda não está à venda nem nos Boosters.';
 }
 function ficha(p){
  const breve=K.emBreveDe?.(escolhido);if(breve){fichaBreve(breve);return;}
  const c=K.porNome(escolhido)||herois[0];if(!c)return;
  const caixa=tela.querySelector('.loja-ficha'),st=C.statusPersonagem(p,c.nome),info=C.raridadeInfo(c.raridade);
  caixa.classList.remove('em-breve');caixa.querySelector('.ficha-comprar').hidden=false;
  caixa.dataset.r=c.raridade;
  const img=caixa.querySelector('.ficha-arte img');if(img.getAttribute('src')!==c.arte)img.src=c.arte;img.classList.toggle('carta',!c.inteira);
  caixa.querySelector('.ficha-raridade').textContent=info.nome;
  caixa.querySelector('.ficha-nome').textContent=c.nome;
  caixa.querySelector('.ficha-classe').textContent=c.classe+(c.habilidade?' · '+c.habilidade:'');
  caixa.querySelector('.st-vida').textContent=c.vida??'—';
  caixa.querySelector('.st-ataque').textContent=K.ataqueTexto(c);
  caixa.querySelector('.st-vel').textContent=c.velocidade??'—';
  caixa.querySelector('.st-folego').textContent=c.folego??'—';
  caixa.querySelector('.ficha-habilidade').textContent=c.descricao;
  const botao=caixa.querySelector('.ficha-comprar'),motivo=caixa.querySelector('.ficha-motivo');
  const tem=st.reason==='owned',passe=st.reason==='passe'&&!!root.GoghosPasse;
  caixa.classList.toggle('do-passe',st.reason==='passe');
  botao.classList.toggle('indisponivel',!st.can&&!passe);botao.classList.toggle('ver-passe',passe);botao.setAttribute('aria-disabled',String(!st.can&&!passe));
  botao.querySelector('span').innerHTML=tem?(c.inicial?'Personagem inicial':'✔ Na coleção'):st.reason==='passe'?(passe?'Ver o Passe S1':'Passe S1 · no menu'):moedas(st.price);
  botao.setAttribute('aria-label',tem?c.nome+' já está na sua coleção':st.reason==='passe'?c.nome+' é exclusiva do Passe da Temporada 1'+(passe?': abrir o Passe':' (Passe no menu principal)'):'Comprar '+c.nome+' por '+st.price+' moedas');
  motivo.textContent=st.reason==='coins'?'Faltam '+nf.format(st.missing)+' moedas. Vença séries para ganhar mais.':
   tem?'Disponível na seleção de personagens.':st.reason==='passe'?'Personagem da Temporada 1: só chega pelo Passe Premium (não está à venda nem nos Boosters).':
   'Compra direta pelo preço da raridade '+info.nome+'. Ou tente a sorte nos Boosters.';
 }
 function renderChances(caixa,lista){
  // v1.0.1: a raridade que já está completa na coleção mostra "repetida" (devolve moedas).
  caixa.querySelector('.loja-chances').innerHTML=lista.map(o=>'<li data-r="'+o.rarity+'" class="'+(o.chance?'':'zero')+(o.repeat?' repete':'')+'"'+(o.repeat?' title="Todas as cartas desta raridade já são suas: vem uma repetida, que devolve '+o.refund+' moedas."':'')+'><b>'+(o.chance?pct(o.chance):'—')+'</b>'+esc(o.name)+(o.repeat?'<small>repetida +'+o.refund+'</small>':'')+'</li>').join('');
 }
 function renderBotao(caixa,st,nome,textos){
  const botao=caixa.querySelector('.loja-botao'),motivo=caixa.querySelector('.loja-motivo');
  botao.classList.toggle('gratis',st.reason===''&&st.price===0);
  botao.classList.toggle('indisponivel',!st.can);
  botao.setAttribute('aria-disabled',String(!st.can));
  botao.querySelector('span').innerHTML=st.reason==='pending'?textos.pendente:st.reason==='complete'?'Coleção completa':st.reason==='empty'?'Esgotado':
   st.price===0?'Abrir grátis!':moedas(st.price);
  botao.setAttribute('aria-label',st.reason==='pending'?textos.pendente:st.can?(st.price?'Comprar '+nome+' por '+st.price+' moedas':'Abrir '+nome+' grátis'):nome+' indisponível');
  motivo.textContent=st.reason==='coins'?'Faltam '+nf.format(st.missing)+' moedas. Vença séries para ganhar mais.':
   st.reason==='empty'?textos.vazio:st.reason==='complete'?textos.completo:st.reason==='pending'?textos.aviso:'';
 }
 function renderBoosters(p){
  for(const id of PACOTES_HEROI){
   const caixa=tela.querySelector('.loja-vitrine[data-pack="'+id+'"]');
   renderChances(caixa,C.chancesBooster(p,id).map(o=>({...o,chance:o.chance})));
   renderBotao(caixa,C.statusBooster(p,id),E.BOOSTERS_PERSONAGEM[id].nome,{pendente:'Revelar personagem',aviso:'Há um personagem esperando a revelação.',
    vazio:'Você já tem todos os personagens deste Booster.',completo:'Todos os personagens já estão na sua coleção.'});
  }
  let n=0;
  for(const i of tela.querySelectorAll('.trilha-rostos i')){const t=C.possui(p,i.dataset.nome);i.classList.toggle('tem',t);if(t)n++;}
  tela.querySelector('.trilha-contagem').textContent=n+' / '+herois.length;
 }
 function renderApoio(){
  const v=P.view(),donos=new Set(v.unlocked.map(c=>c.id));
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
   const caixa=tela.querySelector('.loja-vitrine[data-pack="'+id+'"]');
   renderChances(caixa,P.odds(id,v).filter(o=>id!=='brilhante'||P.ORDER.indexOf(o.rarity)>=P.ORDER.indexOf(P.PACKS[id].min)));
   if(id==='apoio')caixa.querySelector('.loja-frase').textContent=v.free?'Qualquer raridade. O primeiro é grátis!':'Qualquer raridade. Carta repetida devolve moedas.';
   renderBotao(caixa,P.status(id,v),P.PACKS[id].name,{pendente:'Revelar carta',aviso:'Há uma carta aberta esperando a revelação.',
    vazio:'Você já tem todas as cartas Épicas e Lendárias.',completo:'Todos os apoios já estão na sua coleção.'});
  }
 }
 // v1.8.0 · Booster ULTRA e as cartas ULTRA (bloqueadas sem a carta ou sem o personagem).
 function renderUltra(p){
  const caixa=tela.querySelector('.loja-vitrine[data-pack="ultra"]'),faltam=C.candidatosUltra(p);
  renderChances(caixa,ULTRAS.map(u=>({rarity:'ultra',chance:faltam.includes(u.id)?1/faltam.length:0,name:u.personagem})));
  renderBotao(caixa,C.statusBoosterUltra(p,'ultra'),BU.nome,{pendente:'Revelar carta ULTRA',aviso:'Há uma carta ULTRA esperando a revelação.',
   vazio:'',completo:'Todas as cartas ULTRA já estão na sua coleção.'});
  let n=0;
  for(const item of tela.querySelectorAll('.ultra-item')){
   const st=C.statusUltra(p,item.dataset.id),u=ULTRAS.find(x=>x.id===item.dataset.id);if(st.owned)n++;
   item.classList.toggle('tem',st.owned);item.classList.toggle('usavel',st.usable);item.classList.toggle('travada',st.owned&&!st.usable);
   item.querySelector('.ultra-estado').textContent=st.usable?'Na coleção · pronta: o Modo ULTRA aparece na partida.':
    st.owned?'Na coleção · bloqueada: libere o '+st.personagem+' para usar.':'Bloqueada · vem no Booster ULTRA.';
   item.setAttribute('aria-label',(u?.nome||'')+' · '+item.querySelector('.ultra-estado').textContent);
   const b=item.querySelector('.ultra-heroi');b.hidden=!(st.owned&&!st.usable);b.dataset.personagem=st.personagem||'';
   b.querySelector('span').textContent='Ver '+(st.personagem||'personagem');
  }
  tela.querySelector('.ultras-contagem').textContent=n+' / '+ULTRAS.length;
 }
 function renderCosmeticos(p){
  for(const item of tela.querySelectorAll('.cosm-item')){
   const c=C.COSMETICOS.find(x=>x.id===item.dataset.id),st=C.statusCosmetico(p,c.id),tem=st.reason==='owned',equipado=p.cosmetics?.equipped?.[c.tipo]===c.id;
   const botao=item.querySelector('.cosm-botao');
   item.classList.toggle('tem',tem);item.classList.toggle('equipado',equipado);
   item.querySelector('.cosm-estado').textContent=equipado?'Equipado':tem?'Na coleção':st.reason==='coins'?'Faltam '+nf.format(st.missing)+' moedas':'À venda';
   const pode=tem?!equipado:st.can;
   botao.classList.toggle('indisponivel',!pode);botao.setAttribute('aria-disabled',String(!pode));
   botao.querySelector('span').innerHTML=equipado?'✔ Equipado':tem?'Equipar':moedas(st.price);
   botao.setAttribute('aria-label',equipado?c.nome+' equipado':tem?'Equipar '+c.nome:'Comprar '+c.nome+' por '+st.price+' moedas');
  }
 }
 function render(){
  const p=perfil();
  mostrarSaldo(p.coins,false);
  renderPersonagens(p);renderBoosters(p);renderApoio();renderUltra(p);renderCosmeticos(p);
  const espera_={personagens:!!p.pendingCharacterPack,apoio:!!P.view(p).pending,ultra:!!p.pendingUltraPack};
  tela.querySelector('#loja-aba-boosters .loja-aba-alerta').hidden=!(espera_.personagens||espera_.apoio||espera_.ultra);
  for(const b of atalhos.querySelectorAll('.loja-atalho'))b.querySelector('.loja-aba-alerta').hidden=!espera_[b.dataset.ir];
 }

 // ---------- Compras ----------
 async function comprarHeroi(botao){
  if(ocupado)return;
  if(K.emBreveDe?.(escolhido))return;   // v1.10.0: personagem Em breve não tem compra
  const c=K.porNome(escolhido)||herois[0],antes=perfil(),st=C.statusPersonagem(antes,c.nome);
  if(st.reason==='passe'&&root.GoghosPasse){som('toque');root.GoghosPasse.abrir({aoFechar:()=>{if(tela.isConnected)render();}});return;}
  if(!st.can){recusa(botao,st.reason);return;}
  ocupado=true;botao.setAttribute('aria-busy','true');
  let r;
  try{r=await C.comprar(c.nome,C.pedido());}catch{r={error:'storage'};}
  botao.removeAttribute('aria-busy');
  if(!r?.name){ocupado=false;render();tela.querySelector('.ficha-motivo').textContent=erroTexto(r?.error);recusa(botao,r?.error);return;}
  gastou(r.price,antes.coins);
  render();
  const caixa=tela.querySelector('.loja-ficha');
  caixa.classList.remove('desbloqueou');void caixa.offsetWidth;caixa.classList.add('desbloqueou');
  som('revela',c.raridade);
  faiscas(caixa.querySelector('.ficha-faiscas'),c.raridade==='lendario'||c.raridade==='secreto'?'arco':COR[c.raridade],GRANDE.has(c.raridade)?36:24,300);
  const tile=tela.querySelector('.loja-heroi[data-nome="'+CSS.escape(c.nome)+'"]');
  if(tile&&!calmo()){tile.classList.remove('chegou');void tile.offsetWidth;tile.classList.add('chegou');}
  await C.marcarVisto(c.nome);
  ocupado=false;
 }
 async function comprarBoosterHeroi(id,botao){
  if(ocupado)return;
  const antes=perfil(),st=C.statusBooster(antes,id);
  if(!st.can){recusa(botao,st.reason);return;}
  ocupado=true;
  let r;
  try{r=await C.abrir(id,C.pedido());}catch{r={error:'storage'};}
  if(!r?.name){ocupado=false;render();tela.querySelector('.loja-vitrine[data-pack="'+id+'"] .loja-motivo').textContent=erroTexto(r?.error);som('erro');return;}
  if(!r.resumed)gastou(r.price-(r.refund||0),antes.coins);
  await revelar(itemHeroi(r),r.pack||id,!!r.resumed);
 }
 function itemHeroi(r){
  const c=K.porNome(r.name);
  return {tipo:'personagem',id:r.name,name:r.name,rarity:r.rarity,rarityName:C.raridadeInfo(r.rarity)?.nome||'',
   card:c?.carta||c?.arte,inteira:!c?.carta,description:c?(c.classe+(c.habilidade?' · '+c.habilidade:'')):'',duplicate:!!r.duplicate,refund:r.refund||0};
 }
 function itemApoio(r){
  const card=r.card;
  return {tipo:'apoio',id:card.id,name:card.name,rarity:card.rarity,rarityName:P.rarities[card.rarity]?.name||'',card:card.card,description:card.description,duplicate:!!r.duplicate,refund:r.refund||0};
 }
 async function comprarApoio(id,botao){
  if(ocupado)return;
  const antes=P.view(),st=P.status(id,antes);
  if(!st.can){recusa(botao,st.reason);return;}
  ocupado=true;
  let r;
  try{r=await P.open(Math.random,id,C.pedido());}catch{r={error:'storage'};}
  if(!r?.card){ocupado=false;render();tela.querySelector('.loja-vitrine[data-pack="'+id+'"] .loja-motivo').textContent=erroTexto(r?.error);som('erro');return;}
  if(!r.resumed&&r.spent-(r.refund||0)!==0)gastou(r.spent-(r.refund||0),antes.coins);
  await revelar(itemApoio(r),r.pack||id,!!r.resumed);
 }
 async function comprarUltra(botao){
  if(ocupado)return;
  const antes=perfil(),st=C.statusBoosterUltra(antes,'ultra');
  if(!st.can){recusa(botao,st.reason);return;}
  ocupado=true;
  let r;
  try{r=await C.abrirUltra(C.pedido());}catch{r={error:'storage'};}
  if(!r?.id){ocupado=false;render();tela.querySelector('.loja-vitrine[data-pack="ultra"] .loja-motivo').textContent=erroTexto(r?.error);som('erro');return;}
  if(!r.resumed)gastou(r.price,antes.coins);
  await revelar(itemUltra(r),'ultra',!!r.resumed);
 }
 function itemUltra(r){
  const u=ULTRAS.find(x=>x.id===r.id),personagem=r.personagem||u?.personagem||'';
  return {tipo:'ultra',id:r.id,name:r.name||u?.nome||'Carta ULTRA',rarity:'ultra',rarityName:'ULTRA',card:u?.arte||ARTE.ultra,inteira:true,usable:!!r.usable,personagem,
   description:(u?.descricao||'')+(r.usable?'':' Bloqueada até você liberar o '+personagem+'.'),duplicate:false,refund:0};
 }
 async function cosmetico(item,botao){
  if(ocupado)return;
  const p=perfil(),c=C.COSMETICOS.find(x=>x.id===item.dataset.id),st=C.statusCosmetico(p,c.id),motivo=tela.querySelector('.cosm-motivo');
  const tem=st.reason==='owned',equipado=p.cosmetics?.equipped?.[c.tipo]===c.id;
  if(equipado||!tem&&!st.can){recusa(botao,st.reason);motivo.textContent=equipado?c.nome+' já está equipado.':st.reason==='coins'?'Faltam '+nf.format(st.missing)+' moedas para '+c.nome+'.':'';return;}
  ocupado=true;botao.setAttribute('aria-busy','true');
  let r;
  try{r=tem?await C.equiparVisual(c.id):await C.comprarVisual(c.id,C.pedido());}catch{r={error:'storage'};}
  botao.removeAttribute('aria-busy');ocupado=false;
  if(!r||r.error){render();motivo.textContent=erroTexto(r?.error);som('erro');return;}
  if(!tem){gastou(r.price,p.coins);motivo.textContent=c.nome+' comprado! Toque em Equipar para usar.';som('revela',c.raridade);
   faiscas(item.querySelector('.cosm-previa'),COR[c.raridade]||'#fff',20,200);}
  else{motivo.textContent=c.nome+' equipado.';som('equipa');}
  item.classList.remove('chegou');void item.offsetWidth;item.classList.add('chegou');
  render();
 }

 // ---------- Abertura (Boosters de apoio e de personagem) ----------
 async function revelar(item,id,retomada){
  ocupado=true;
  const camada=doc.createElement('div');
  camada.className='loja-abre'+(item.tipo==='ultra'&&!item.usable?' travada':'');camada.dataset.r=item.rarity;camada.dataset.tipo=item.tipo;
  camada.setAttribute('role','dialog');camada.setAttribute('aria-modal','true');
  camada.setAttribute('aria-label','Abertura do '+(P.PACKS[id]?.name||E.BOOSTERS_PERSONAGEM[id]?.nome||E.BOOSTERS_ULTRA?.[id]?.nome||'Booster'));
  const novo=item.tipo==='ultra'?(item.usable?'NOVA CARTA ULTRA':'CARTA ULTRA · BLOQUEADA (falta o '+item.personagem+')'):
   item.tipo==='personagem'?(item.duplicate?'REPETIDO'+(item.refund?' · +'+nf.format(item.refund)+' moedas':''):'NOVO PERSONAGEM'):
   item.duplicate?'REPETIDA'+(item.refund?' · +'+nf.format(item.refund)+' moedas':''):'NOVA CARTA';
  camada.innerHTML='<span class="abre-raios" aria-hidden="true"></span><span class="abre-flash" aria-hidden="true"></span>'+
   '<p class="abre-dica">Arraste no lacre para rasgar<small>ou toque no pacote</small></p>'+
   '<div class="abre-pacote" role="button" tabindex="0" aria-label="Rasgar o pacote">'+pacote(id)+'<span class="abre-seta" aria-hidden="true"></span></div>'+
   '<div class="abre-carta" aria-hidden="true"><div class="abre-giro"><div class="abre-verso"><img class="logo" src="'+LOGO+'" alt=""><img class="estrela" src="'+ESTRELA+'" alt=""></div>'+
    '<div class="abre-frente'+(item.inteira?' inteira':'')+'"><img src="'+esc(item.card)+'" alt=""><span class="holo"'+(item.tipo==='ultra'?' style="'+mascara(item.card)+'"':'')+'></span></div></div></div>'+
   '<span class="abre-faiscas" aria-hidden="true"></span><span class="abre-confete" aria-hidden="true"></span>'+
   '<div class="abre-selo" aria-hidden="true">'+SELO[item.rarity]+'</div>'+
   '<div class="abre-info"><span class="nova">'+novo+'</span><h3>'+esc(item.name)+'</h3><p>'+esc(item.description)+'</p>'+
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
   alvo.addEventListener('pointerup',solta);alvo.addEventListener('pointercancel',()=>{ini=null;topo.style.transform='';});
   alvo.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();rasga();}});
  });
  topo.style.transform='';
  camada.classList.add('rasgou');som('rasga');
  palco.classList.remove('treme','treme-forte');void palco.offsetWidth;palco.classList.add(EPICA.has(item.rarity)?'treme-forte':'treme');
  faiscas(faisca,'#ffffff',18,260);
  await espera(380);
  camada.classList.add('subindo');som('sobe');
  await espera(950);
  if(GRANDE.has(item.rarity)){
   camada.classList.add('carregando');som('carga');faiscas(faisca,COR[item.rarity],10,180);
   await espera(item.rarity==='secreto'||item.rarity==='ultra'?1500:item.rarity==='lendario'?1100:item.rarity==='mitico'?850:650);camada.classList.remove('carregando');
  }
  camada.classList.add('revelada');
  som('revela',item.rarity);
  aviso.textContent=item.tipo==='ultra'?'Você ganhou a carta '+item.name+(item.usable?': o Modo ULTRA já pode ser usado na partida.':', bloqueada até você liberar o '+item.personagem+'.'):
   item.duplicate?item.name+' ('+item.rarityName+') já é sua: carta repetida'+(item.refund?', +'+nf.format(item.refund)+' moedas':'')+'.':
   (item.tipo==='personagem'?'Você desbloqueou ':'Você ganhou ')+item.name+', '+item.rarityName+'.';
  faiscas(faisca,EPICA.has(item.rarity)?'arco':COR[item.rarity],item.rarity==='comum'?22:item.rarity==='raro'?30:42,EPICA.has(item.rarity)?520:400);
  if(EPICA.has(item.rarity)){confete(camada.querySelector('.abre-confete'),item.rarity==='secreto'?110:70);setTimeout(()=>faiscas(faisca,'arco',30,600),500);}
  render();
  const botao=camada.querySelector('[data-guardar]');
  // O botão ouve o clique assim que aparece (um clique nos primeiros 0,9 s não se perde).
  let guardou=false;
  const guardar_=new Promise(ok=>{
   botao.addEventListener('click',()=>{guardou=true;ok();},{once:true});
   camada.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();guardou=true;ok();}});
  });
  await Promise.race([espera(900),guardar_]);
  if(!guardou)botao.focus({preventScroll:true});
  await guardar_;
  som('guarda');
  if(item.tipo==='personagem'){await C.confirmar(item.name);await C.marcarVisto(item.name);}
  else if(item.tipo==='ultra')await C.confirmarUltra(item.id);
  else await P.acknowledge(item.id);
  const slot=item.tipo==='personagem'?tela.querySelector('.trilha-rostos i[data-nome="'+CSS.escape(item.name)+'"]'):
   item.tipo==='ultra'?tela.querySelector('.ultra-item[data-id="'+CSS.escape(item.id)+'"] .ultra-carta'):tela.querySelector('.colecao-carta[data-id="'+CSS.escape(item.id)+'"] .colecao-moldura');
  mostrarNaPagina(item.tipo==='ultra'?slot?.parentElement:slot);
  await guardar(camada,slot);
  camada.remove();
  ocupado=false;
  render();
  if(slot&&!calmo()){const el=item.tipo==='personagem'?slot:slot.parentElement;el.classList.remove('chegou');void el.offsetWidth;el.classList.add('chegou');}
  tela.querySelector('.loja-vitrine[data-pack="'+id+'"] .loja-botao')?.focus({preventScroll:true});
 }
 // A carta voa da abertura até o lugar dela na coleção.
 async function guardar(camada,slot){
  camada.classList.add('guardando');
  if(calmo())return;
  const el=camada.querySelector('.abre-carta');
  if(!el||!slot||!el.animate)return;
  const a=el.getBoundingClientRect(),b=slot.getBoundingClientRect();
  if(!b.width)return;
  const dx=(b.left+b.width/2)-(a.left+a.width/2),dy=(b.top+b.height/2)-(a.top+a.height/2),k=Number(getComputedStyle(tela).getPropertyValue('--k'))||1,s=b.width/a.width;
  const anim=el.animate([{transform:'translate(0,0) scale(1) rotate(0)'},{transform:'translate('+(dx/k*.5)+'px,'+(dy/k*.5-120)+'px) scale('+(s+.4)+') rotate(-12deg)',offset:.5},
   {transform:'translate('+dx/k+'px,'+dy/k+'px) scale('+s+') rotate(0)'}],{duration:650,easing:'cubic-bezier(.5,0,.3,1)',fill:'forwards'});
  await anim.finished.catch(()=>{});
 }

 // ---------- Detalhe de um apoio ----------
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
 const abas=[...tela.querySelectorAll('.loja-aba-botao')];
 abas.forEach((b,i)=>{
  b.addEventListener('click',()=>{if(abaAtual!==b.dataset.aba){som('aba');aba(b.dataset.aba);}});
  b.addEventListener('keydown',e=>{
   const passo=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(!passo)return;
   e.preventDefault();const alvo=abas[(i+passo+abas.length)%abas.length];alvo.focus();som('aba');aba(alvo.dataset.aba);
  });
 });
 for(const caixa of tela.querySelectorAll('.loja-vitrine')){
  const id=caixa.dataset.pack,botao=caixa.querySelector('.loja-botao'),pac=caixa.querySelector('.pacote');
  const compra=PACOTES_HEROI.includes(id)?()=>comprarBoosterHeroi(id,botao):id==='ultra'?()=>comprarUltra(botao):()=>comprarApoio(id,botao);
  botao.addEventListener('click',compra);
  pac.addEventListener('click',compra);
  inclinar(caixa.querySelector('.loja-estante'),pac,16);
  botao.addEventListener('pointerenter',()=>som('toque'));
 }
 atalhos.querySelectorAll('.loja-atalho').forEach(b=>b.addEventListener('click',()=>{som('aba');irPara(b.dataset.ir,true);}));
 let quadro=0;
 rolagem.addEventListener('scroll',()=>{if(quadro)return;quadro=root.requestAnimationFrame(()=>{quadro=0;if(!painelBoosters.hidden)marcarSecao(secaoVisivel());});},{passive:true});
 // Carta ULTRA bloqueada por falta do personagem: o botão leva à ficha dele na aba Personagens.
 tela.querySelectorAll('.ultra-heroi').forEach(b=>b.addEventListener('click',()=>{
  if(ocupado||!b.dataset.personagem||!K.porNome(b.dataset.personagem))return;
  escolhido=b.dataset.personagem;som('aba');aba('personagens');renderPersonagens(perfil());
  tela.querySelector('.loja-heroi[data-nome="'+CSS.escape(escolhido)+'"]')?.focus({preventScroll:true});
 }));
 tela.querySelectorAll('.loja-heroi').forEach(b=>b.addEventListener('click',()=>{
  if(escolhido===b.dataset.nome)return;
  escolhido=b.dataset.nome;som('toque');
  const caixa=tela.querySelector('.loja-ficha');caixa.classList.remove('troca','desbloqueou');void caixa.offsetWidth;caixa.classList.add('troca');
  renderPersonagens(perfil());
 }));
 tela.querySelector('.ficha-comprar').addEventListener('click',e=>comprarHeroi(e.currentTarget));
 tela.querySelectorAll('[data-filtro-r]').forEach(b=>b.addEventListener('click',()=>{
  filtroR=b.dataset.filtroR;tela.querySelectorAll('[data-filtro-r]').forEach(x=>x.classList.toggle('ativo',x===b));som('toque');renderPersonagens(perfil());
 }));
 tela.querySelectorAll('[data-filtro-s]').forEach(b=>b.addEventListener('click',()=>{
  filtroS=b.dataset.filtroS;tela.querySelectorAll('[data-filtro-s]').forEach(x=>x.classList.toggle('ativo',x===b));som('toque');renderPersonagens(perfil());
 }));
 tela.querySelectorAll('.cosm-item').forEach(item=>{
  const botao=item.querySelector('.cosm-botao');
  botao.addEventListener('click',()=>cosmetico(item,botao));
  botao.addEventListener('pointerenter',()=>som('toque'));
 });
 tela.querySelectorAll('.colecao-carta').forEach(b=>b.addEventListener('click',()=>{if(!ocupado)detalhe(P.catalog.find(c=>c.id===b.dataset.id),b);}));
 const aoMudar=()=>{if(!ocupado&&tela.isConnected)render();};
 const fechar=()=>{
  if(ocupado||!tela.isConnected||tela.classList.contains('saindo'))return;
  root.removeEventListener('resize',redimensiona);root.removeEventListener('storage',aoMudar);root.removeEventListener('goghos:conta',aoMudar);
  const fim=()=>{tela.remove();aberta=null;try{volta?.focus?.({preventScroll:true});}catch{}op.aoFechar?.();};
  if(calmo())fim();else{tela.classList.add('saindo');setTimeout(fim,260);}
 };
 root.addEventListener('storage',aoMudar);
 root.addEventListener('goghos:conta',aoMudar);
 // v1.8.0: a tela da Loja nunca rola (só a página de Boosters). Sem isto, focar algo perto da borda (Tab ou um clique
 // durante a animação de entrada) deslocava o palco inteiro uns 36 px para cima.
 tela.addEventListener('scroll',()=>{if(tela.scrollTop||tela.scrollLeft){tela.scrollTop=0;tela.scrollLeft=0;}});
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
 // Aba inicial: a pedida, a última desta sessão ou Personagens. Personagem escolhido: o primeiro bloqueado.
 let inicial=op.aba;
 if(!inicial){try{inicial=root.sessionStorage?.getItem('goghos.loja.aba');}catch{}}
 const p0=perfil();
 escolhido=(op.personagem&&K.porNome(op.personagem)?K.porNome(op.personagem):herois.find(c=>!C.possui(p0,c.nome))||herois[0])?.nome||null;
 render();
 aba(inicial||'personagens',op.secao);
 som('abre');
 tela.querySelector('.loja-voltar').focus({preventScroll:true});
 aberta={tela,fechar,render,aba};
 // Um Booster aberto antes de a página fechar é revelado agora, sem cobrar de novo.
 const retomar=()=>{
  const p=perfil();
  if(p.pendingCharacterPack){
   ocupado=true;aba('boosters','personagens');
   C.abrir(p.pendingCharacterPack.pack).then(r=>{if(r?.name)revelar(itemHeroi(r),r.pack||'basic',true);else{ocupado=false;render();}}).catch(()=>{ocupado=false;});
  }else if(P.view(p).pending){
   ocupado=true;aba('boosters','apoio');
   P.open().then(r=>{if(r?.card)revelar(itemApoio(r),r.pack||'apoio',true);else{ocupado=false;render();}}).catch(()=>{ocupado=false;});
  }else if(p.pendingUltraPack){
   ocupado=true;aba('boosters','ultra');
   C.abrirUltra().then(r=>{if(r?.id)revelar(itemUltra(r),r.pack||'ultra',true);else{ocupado=false;render();}}).catch(()=>{ocupado=false;});
  }
 };
 if(p0.pendingCharacterPack||P.view(p0).pending||p0.pendingUltraPack){ocupado=true;setTimeout(()=>{ocupado=false;retomar();},calmo()?0:500);}
 return aberta;
}
function fechar(){aberta?.fechar();}
root.GoghosLoja=Object.freeze({abrir,fechar,aberta:()=>!!aberta});
})(globalThis);
