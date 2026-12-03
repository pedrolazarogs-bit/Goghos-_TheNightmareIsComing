/* GOGHOS · Tela de modos de jogo (v0.89.0), conforme a referência enviada pelo autor.
   A referência tem 1920 × 1080; o palco da seleção tem 1600 × 900 (× 0,8333). As posições abaixo estão em pixels da
   referência e foram medidas nela (escala e deslocamento de cada arte por correspondência de pixels).
   Três painéis em paralelogramo: arte de fundo e personagens recortados pelo painel, faixa escura no topo com o título.
   Animações: entrada em sequência, respiração dos personagens, fundo em movimento lento, brilho que cruza o painel,
   estrelas piscando, mascotes espiando atrás dos painéis; ao passar o mouse (ou com as setas), o painel sobe e brilha
   e os outros escurecem; ao escolher, clarão e estrelas saindo do ponto do clique antes de abrir a seleção. */
(function(root){
'use strict';
const A='assets/modos-v089/';
const K=1600/1920;
const PAINEIS=[
 {modo:'solo',titulo:'1 Jogador',sub:'Batalhe em uma arena sozinho vs bots!',nome:'1 Jogador: você contra sete bots',
  forma:[[267,181],[789,181],[561,930],[74,930]],tx:427.5,sx:416,tf:52,sf:15.9,ty:29,sy:94.7,
  fundo:{src:'campo.webp',x:-161,y:180,w:1225.4,h:761.9},
  chars:[{src:'mike.webp',x:307,y:454,w:371.1,h:494.8,cls:'r1'}]},
 {modo:'mesmo',titulo:'2 Jogadores Coop',sub:'Você e seu amigo em uma equipe vs bots!',nome:'2 Jogadores Coop: Jogador 1 e Jogador 2 na mesma equipe, contra bots',
  forma:[[801,181],[1325,181],[1085,930],[572,930]],tx:1015,sx:974,tf:42.7,sf:18.2,ty:32.3,sy:87.6,
  fundo:{src:'arvore.webp',x:276,y:128,w:1212.6,h:808.4},
  chars:[{src:'sam.webp',x:889,y:542,w:305.8,h:407.7,cls:'r2'},{src:'nully.webp',x:694,y:574,w:358,h:358,cls:'r1'}]},
 {modo:'separados',titulo:'2 Jogadores VS',sub:'Desafie seu amigo em uma batalha!',nome:'2 Jogadores VS: Jogador 1 contra Jogador 2, em equipes separadas',
  forma:[[1336,181],[1865,181],[1654,930],[1097,930]],tx:1530,sx:1508.5,tf:41,sf:21.5,ty:31.5,sy:85,
  fundo:{src:'ruinas.webp',x:1059,y:174,w:1383.5,h:775.5},
  chars:[{src:'demonio-roxo.webp',x:1093,y:582,w:356.4,h:356.4,cls:'r1 vs-a'},{src:'demonio-vermelho.webp',x:1437,y:606,w:327.8,h:327.8,cls:'r2 vs-b'}]}
];
// Mascotes (artes extras do autor), atrás dos painéis, em pixels do palco 1600 × 900. "de": painel a que respondem.
const ESPIAS=[
 {src:'eletric.webp',x:352,y:-34,w:262,de:'solo'},
 {src:'unicorn.webp',x:840,y:-40,w:250,de:'mesmo'},
 {src:'petra.webp',x:1262,y:-14,w:226,de:'separados'},
 {src:'pedra.webp',x:1352,y:650,w:270,de:'separados',canto:true},
 {src:'chama.webp',x:34,y:22,w:128,de:'solo',solta:true}
];
const BAND_Y=333;   // fim da faixa do título (referência)
const r=v=>Math.round(v*K*10)/10;
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// Estrelas do fundo em posições fixas (gerador simples, sempre as mesmas).
function estrelas(n,seed,box){let s=seed;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
 return Array.from({length:n},()=>'<i style="left:'+(box[0]+rnd()*box[2]).toFixed(0)+'px;top:'+(box[1]+rnd()*box[3]).toFixed(0)+'px;--t:'+(2.4+rnd()*3).toFixed(2)+'s;--a:'+(-rnd()*5).toFixed(2)+'s;--s:'+(.5+rnd()*.9).toFixed(2)+'"></i>').join('');}
function painel(p,i){
 const xs=p.forma.map(q=>q[0]),ys=p.forma.map(q=>q[1]);
 const ox=Math.min(...xs),oy=Math.min(...ys),w=Math.max(...xs)-ox,h=Math.max(...ys)-oy;
 const L=(x,y)=>'left:'+r(x-ox)+'px;top:'+r(y-oy)+'px';
 const clip='polygon('+p.forma.map(([x,y])=>r(x-ox)+'px '+r(y-oy)+'px').join(',')+')';
 const img=(o,cls)=>'<img class="'+cls+'" alt="" draggable="false" src="'+A+o.src+'" style="'+L(o.x,o.y)+';width:'+r(o.w)+'px;height:'+r(o.h)+'px">';
 return '<button type="button" class="modo" data-modo="'+p.modo+'" aria-label="'+esc(p.nome)+'" style="left:'+r(ox)+'px;top:'+r(oy)+'px;width:'+r(w)+'px;height:'+r(h)+'px;--i:'+i+';--tf:'+p.tf+'px;--sf:'+p.sf+'px;--ty:'+p.ty+'px;--sy:'+p.sy+'px">'+
  '<span class="modo-face" style="clip-path:'+clip+'">'+
   '<span class="modo-fundo">'+img(p.fundo,'modo-fundo-img')+'</span>'+
   '<span class="modo-brilhos" aria-hidden="true">'+estrelas(7,97+i*31,[20,r(BAND_Y-oy)+10,r(w)-40,r(h)*.45])+'</span>'+
   '<span class="modo-chars">'+p.chars.map(c=>img(c,'modo-char '+c.cls)).join('')+'</span>'+
   '<span class="modo-luz" aria-hidden="true"></span>'+
   '<span class="modo-faixa" style="height:'+r(BAND_Y-oy)+'px"></span>'+
   '<b class="modo-titulo" style="left:'+r(p.tx-ox)+'px">'+esc(p.titulo)+'</b>'+
   '<small class="modo-sub" style="left:'+r(p.sx-ox)+'px">'+esc(p.sub)+'</small>'+
   '<span class="modo-flash" aria-hidden="true"></span>'+
  '</span></button>';
}
function markup(semBans){
 return '<div class="sel-modo modos" role="dialog" aria-modal="true" aria-labelledby="modos-titulo">'+
  '<div class="modos-fundo" aria-hidden="true"><img class="modos-ceu estrelas" alt="" src="'+A+'estrelas.webp"><img class="modos-ceu cristais" alt="" src="'+A+'cristais.webp">'+
   '<span class="modos-raios"></span><span class="modos-pontos">'+estrelas(34,7,[0,0,1600,900])+'</span></div>'+
  '<h2 class="modos-oculto" id="modos-titulo">Modo de jogo</h2>'+
  '<div class="modos-espias" aria-hidden="true">'+ESPIAS.map((e,i)=>'<img class="espia'+(e.canto?' canto':'')+(e.solta?' solta':'')+'" data-de="'+e.de+'" alt="" draggable="false" src="'+A+e.src+'" style="left:'+e.x+'px;top:'+e.y+'px;width:'+e.w+'px;--k:'+i+'">').join('')+'</div>'+
  '<div class="modos-paineis" role="group" aria-label="Modos de jogo">'+PAINEIS.map(painel).join('')+'</div>'+
  '<label class="sel-sem-bans modos-bans"><input type="checkbox" id="sel-sem-bans"'+(semBans?' checked':'')+'><span class="modos-caixa" aria-hidden="true"></span><span>Pular banimentos</span></label>'+
  '<div class="modos-faiscas" aria-hidden="true"></div>'+
 '</div>';
}
const calmo=()=>root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
// Liga as interações. escolher(modo) é chamado logo no clique (o estado muda na hora); a tela sai com animação.
function ligar(host,escolher){
 const tela=host.querySelector('.modos');if(!tela)return;
 const botoes=[...tela.querySelectorAll('.modo')];
 const foco=m=>{if(m)tela.dataset.foco=m;else delete tela.dataset.foco;};
 for(const b of botoes){
  b.addEventListener('pointerenter',()=>foco(b.dataset.modo));
  b.addEventListener('pointerleave',()=>{if(!tela.classList.contains('teclado')||document.activeElement!==b)foco(null);});
  b.addEventListener('focus',()=>{if(tela.classList.contains('teclado'))foco(b.dataset.modo);});
  b.addEventListener('blur',()=>{if(tela.dataset.foco===b.dataset.modo)foco(null);});
  b.addEventListener('pointerdown',()=>tela.classList.remove('teclado'));
  b.addEventListener('click',event=>{event.stopPropagation();if(tela.classList.contains('saindo'))return;festa(tela,b,event);escolher(b.dataset.modo);});
 }
 tela.addEventListener('keydown',event=>{
  const passo={ArrowRight:1,ArrowLeft:-1,ArrowDown:1,ArrowUp:-1}[event.key];
  if(event.key==='Tab'||passo)tela.classList.add('teclado');
  if(!passo)return;
  const de=botoes.indexOf(document.activeElement);if(de<0&&!event.target.closest('.modos-paineis'))return;
  event.preventDefault();const para=botoes[(Math.max(0,de)+passo+botoes.length)%botoes.length];para.focus();foco(para.dataset.modo);
 });
 // Respiração sem sincronia: cada carga começa num ponto diferente do ciclo.
 tela.style.setProperty('--fase',(-Math.random()*4).toFixed(2)+'s');
}
// Clarão no painel escolhido e estrelas saindo do ponto do clique (ou do centro, pelo teclado).
function festa(tela,botao,event){
 if(calmo())return;
 botao.classList.add('escolhido');tela.dataset.foco=botao.dataset.modo;
 const caixa=tela.getBoundingClientRect(),escala=caixa.width/1600||1;
 const b=botao.getBoundingClientRect();
 const cx=((event.clientX||b.left+b.width/2)-caixa.left)/escala,cy=((event.clientY||b.top+b.height/2)-caixa.top)/escala;
 const alvo=tela.querySelector('.modos-faiscas');
 const cores=['#fff6b0','#ffffff','#ffb3d6','#9fe9ff','#ffd21f'];
 alvo.innerHTML=Array.from({length:18},(_,i)=>{const ang=i/18*Math.PI*2+Math.random()*.3,dist=90+Math.random()*130;
  return '<i style="left:'+cx.toFixed(0)+'px;top:'+cy.toFixed(0)+'px;--dx:'+(Math.cos(ang)*dist).toFixed(0)+'px;--dy:'+(Math.sin(ang)*dist).toFixed(0)+'px;--c:'+cores[i%cores.length]+';--r:'+(Math.random()*360).toFixed(0)+'deg"></i>';}).join('');
}
// Sai com animação (painéis se afastam, o escolhido cresce e a tela clareia) e some do documento.
function sair(host){
 const tela=host.querySelector('.modos');if(!tela)return;
 if(calmo()){tela.remove();return;}
 tela.classList.add('saindo');
 const fim=()=>tela.remove();
 setTimeout(fim,760);
}
root.GoghosModos=Object.freeze({markup,ligar,sair,PAINEIS,ESPIAS});
})(typeof window!=='undefined'?window:globalThis);
