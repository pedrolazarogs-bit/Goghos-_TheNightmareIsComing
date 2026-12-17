/* GOGHOS · Tela de modos de jogo (v0.89.0), conforme a referência enviada pelo autor.
   A referência tem 1920 × 1080; o palco da seleção tem 1600 × 900 (× 0,8333). As posições abaixo estão em pixels da
   referência e foram medidas nela (escala e deslocamento de cada arte por correspondência de pixels).
   Três painéis em paralelogramo: arte de fundo e personagens recortados pelo painel, faixa escura no topo com o título.
   Animações: entrada em sequência, respiração dos personagens, fundo em movimento lento, brilho que cruza o painel e
   estrelas piscando; ao passar o mouse (ou com as setas), o painel sobe e brilha e os outros escurecem; ao escolher,
   clarão e estrelas saindo do ponto do clique antes de abrir a seleção.
   v0.89.1: as artes extras do autor (Eletric, Unicorn, Petra, o de pedra e o Chama) não voam mais pela tela: de vez em
   quando uma delas entra no lugar de um personagem dentro de um painel e, depois de alguns segundos, ele volta.
   v0.99.2: modo temporário Desafio: Zeneerian, num botão embaixo dos painéis (fora da referência): quem joga escolhe 5
   personagens e enfrenta Zeneerian sozinho.
   v1.0.0: CASUAL e RANKED no lugar de "Pular banimentos". Casual (sem banimentos) vale desde o primeiro acesso; o Ranked
   (banimentos dos Líderes) fica à vista, com cadeado e o progresso dos dois requisitos, até a conta ter 1.200
   troféus e 7 personagens. O Ranked vale para 1 Jogador e 2 Jogadores Coop; o VS local e o desafio são sempre Casual (v1.11.0: Ranked só no 1 Jogador).
   A Loja saiu desta tela: tudo o que se compra fica na Loja do menu principal. */
(function(root){
'use strict';
const A='assets/modos-v089/';
const K=1600/1920;
// extras: personagens que às vezes entram no lugar do personagem da vaga indicada (em pixels da referência).
// As artes extras vêm cortadas à direita e embaixo; a base fica abaixo do painel e o corte da direita fora do recorte
// (nas vagas da esquerda, espelhadas: "vira", com o corte para fora da borda esquerda). A Petra também é cortada à
// esquerda ("corte": esmaecido). O Chama inteiro flutua ("flutua").
const PAINEIS=[
 {modo:'solo',titulo:'1 Jogador',sub:'Batalhe em uma arena sozinho vs bots!',nome:'1 Jogador: você contra sete bots',
  forma:[[267,181],[789,181],[561,930],[74,930]],tx:427.5,sx:416,tf:52,sf:15.9,ty:29,sy:94.7,
  fundo:{src:'campo.webp',x:-161,y:180,w:1225.4,h:761.9},
  chars:[{src:'mike.webp',x:307,y:454,w:371.1,h:494.8,cls:'r1'}],
  extras:[{vaga:0,src:'eletric.webp',x:211,y:499.1,w:450.9,h:450.9},{vaga:0,src:'unicorn.webp',x:168.2,y:459.9,w:490.1,h:490.1},{vaga:0,src:'petra.webp',x:208,y:364.5,w:439.1,h:585.5,corte:1},{vaga:0,src:'pedra.webp',x:203.3,y:458.9,w:491.1,h:491.1},{vaga:0,src:'chama.webp',x:346.6,y:536.3,w:224.9,h:299.9,flutua:1}]},
 {modo:'mesmo',titulo:'2 Jogadores Coop',sub:'Você e seu amigo em uma equipe vs bots!',nome:'2 Jogadores Coop: Jogador 1 e Jogador 2 na mesma equipe, contra bots',
  forma:[[801,181],[1325,181],[1085,930],[572,930]],tx:1015,sx:974,tf:42.7,sf:18.2,ty:32.3,sy:87.6,
  fundo:{src:'arvore.webp',x:276,y:128,w:1212.6,h:808.4},
  chars:[{src:'sam.webp',x:889,y:542,w:305.8,h:407.7,cls:'r2'},{src:'nully.webp',x:694,y:574,w:358,h:358,cls:'r1'}],
  extras:[{vaga:0,src:'eletric.webp',x:792,y:566.3,w:383.7,h:383.7},{vaga:0,src:'unicorn.webp',x:755.3,y:532.9,w:417.1,h:417.1},{vaga:0,src:'petra.webp',x:788.8,y:451.7,w:373.7,h:498.3,corte:1},{vaga:0,src:'pedra.webp',x:786.8,y:532,w:418,h:418},{vaga:0,src:'chama.webp',x:913.8,y:589,w:191.4,h:255.2,flutua:1},
   {vaga:1,src:'eletric.webp',x:560,y:633.4,w:316.6,h:316.6,vira:1},{vaga:1,src:'unicorn.webp',x:560,y:605.9,w:344.1,h:344.1,vira:1},{vaga:1,src:'pedra.webp',x:560,y:605.2,w:344.8,h:344.8,vira:1},{vaga:1,src:'chama.webp',x:822,y:641.7,w:157.9,h:210.6,flutua:1}]},
 {modo:'separados',titulo:'2 Jogadores VS',sub:'Desafie seu amigo em uma batalha!',nome:'2 Jogadores VS: Jogador 1 contra Jogador 2, em equipes separadas',
  forma:[[1336,181],[1865,181],[1654,930],[1097,930]],tx:1530,sx:1508.5,tf:41,sf:21.5,ty:31.5,sy:85,
  fundo:{src:'ruinas.webp',x:1059,y:174,w:1383.5,h:775.5},
  chars:[{src:'demonio-roxo.webp',x:1093,y:582,w:356.4,h:356.4,cls:'r1 vs-a'},{src:'demonio-vermelho.webp',x:1437,y:606,w:327.8,h:327.8,cls:'r2 vs-b'}],
  extras:[{vaga:0,src:'eletric.webp',x:1085,y:604.6,w:345.4,h:345.4,vira:1},{vaga:0,src:'unicorn.webp',x:1085,y:574.6,w:375.4,h:375.4,vira:1},{vaga:0,src:'pedra.webp',x:1085,y:573.8,w:376.2,h:376.2,vira:1},{vaga:0,src:'chama.webp',x:1212.6,y:619.1,w:172.3,h:229.7,flutua:1},
   {vaga:1,src:'eletric.webp',x:1390.1,y:614.2,w:335.8,h:335.8},{vaga:1,src:'unicorn.webp',x:1358.4,y:585,w:365,h:365},{vaga:1,src:'petra.webp',x:1388.7,y:514,w:327,h:436,corte:1},{vaga:1,src:'pedra.webp',x:1382.5,y:584.3,w:365.7,h:365.7},{vaga:1,src:'chama.webp',x:1485.1,y:626.6,w:167.5,h:223.3,flutua:1}]}
];
// v0.99.2 (temporário): o desafio contra Zeneerian fica fora dos três painéis da referência, num botão embaixo deles.
const DESAFIO=Object.freeze({modo:'zeneerian',selo:'Modo temporário',titulo:'Desafio: Zeneerian',sub:'Escolha 5 personagens e enfrente o deus sozinho!',
 nome:'Desafio temporário: escolha 5 personagens e enfrente Zeneerian sozinho',arte:'assets/arena/deuses/zeneerian-virgem.webp'});
// v1.11.0: Multiplayer local (Coop e VS) com todos os personagens livres e sem troféus nem pontos; sempre Casual.
const LOCAIS=Object.freeze(['mesmo','separados']);
const EXTRAS=[...new Set(PAINEIS.flatMap(p=>p.extras.map(e=>e.src)))].map(s=>s.replace('.webp',''));
const BAND_Y=333;   // fim da faixa do título (referência)
const r=v=>Math.round(v*K*10)/10;
const nomeDe=o=>o.src.replace('.webp','');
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
 // Cada vaga guarda o personagem do painel (primeiro, em cena) e os extras que podem entrar no lugar dele (fora de cena).
 const pessoa=(o,cls,extra)=>'<span class="modo-quem" data-quem="'+nomeDe(o)+'" data-estado="'+(extra?'fora':'dentro')+'"'+(extra?' data-extra="1"':'')+' style="'+L(o.x,o.y)+';width:'+r(o.w)+'px;height:'+r(o.h)+'px">'+
  '<img class="modo-char '+cls+(o.vira?' vira':'')+(o.corte?' corte':'')+(o.flutua?' flutua':'')+'" alt="" draggable="false" src="'+A+o.src+'"></span>';
 const vagas=p.chars.map((c,k)=>'<span class="modo-vaga" data-vaga="'+k+'">'+pessoa(c,c.cls,false)+
  p.extras.filter(e=>e.vaga===k).map(e=>pessoa(e,c.cls.split(' ')[0],true)).join('')+'</span>').join('');
 return '<button type="button" class="modo" data-modo="'+p.modo+'" aria-label="'+esc(p.nome)+'" style="left:'+r(ox)+'px;top:'+r(oy)+'px;width:'+r(w)+'px;height:'+r(h)+'px;--i:'+i+';--tf:'+p.tf+'px;--sf:'+p.sf+'px;--ty:'+p.ty+'px;--sy:'+p.sy+'px">'+
  '<span class="modo-face" style="clip-path:'+clip+'">'+
   '<span class="modo-fundo">'+img(p.fundo,'modo-fundo-img')+'</span>'+
   '<span class="modo-brilhos" aria-hidden="true">'+estrelas(7,97+i*31,[20,r(BAND_Y-oy)+10,r(w)-40,r(h)*.45])+'</span>'+
   '<span class="modo-chars">'+vagas+'</span>'+
   '<span class="modo-luz" aria-hidden="true"></span>'+
   '<span class="modo-faixa" style="height:'+r(BAND_Y-oy)+'px"></span>'+
   '<b class="modo-titulo" style="left:'+r(p.tx-ox)+'px">'+esc(p.titulo)+'</b>'+
   '<small class="modo-sub" style="left:'+r(p.sx-ox)+'px">'+esc(p.sub)+'</small>'+
   '<span class="modo-flash" aria-hidden="true"></span>'+
  '</span>'+(LOCAIS.includes(p.modo)?'<span class="modo-livre">Todos livres · sem pontos</span><span class="modo-so-casual">Só Casual</span>':'')+'</button>';
}
function desafio(){
 const d=DESAFIO;
 return '<button type="button" class="modo-desafio" data-modo="'+d.modo+'" aria-label="'+esc(d.nome)+'"><span class="modo-desafio-face">'+
  '<span class="modo-desafio-rosto" aria-hidden="true" style="background-image:url(\''+d.arte+'\')"></span>'+
  '<span class="modo-desafio-texto"><small class="modo-desafio-selo">'+esc(d.selo)+'</small><b class="modo-desafio-titulo">'+esc(d.titulo)+'</b>'+
  '<span class="modo-desafio-sub">'+esc(d.sub)+'</span></span><span class="modo-desafio-luz" aria-hidden="true"></span></span><span class="modo-so-casual">Só Casual</span></button>';
}
// v0.99.13: atalho para o Ranking (js/ui/rank.js). v1.0.0: a Loja saiu daqui (fica no menu principal).
function atalhosMarkup(){
 return '<div class="modos-atalhos">'+
  '<button class="modos-atalho modos-rank" type="button" aria-haspopup="dialog"><img src="assets/estatisticas-v090/trofeu.webp" alt=""><span>Ranking</span><b class="modos-atalho-lugar"></b></button>'+
 '</div>';
}
function ligarAtalhos(tela){
 const rank=tela.querySelector('.modos-rank');
 const atualiza=()=>{
  const lugar=root.GoghosPlacar?.standings().find(r=>r.human)?.rank;
  rank.querySelector('.modos-atalho-lugar').textContent=lugar?lugar+'º':'';
  atualizaFila(tela);
 };
 atualiza();
 rank.addEventListener('click',()=>{som('escolher',{modo:'solo'});root.GoghosRank?.abrir({aoFechar:atualiza});});
 rank.addEventListener('pointerenter',()=>som('passar',{modo:'solo'}));
}
// v1.0.0 · Fila: CASUAL e RANKED. O Ranked mostra o progresso dos dois requisitos enquanto estiver bloqueado.
const numero=n=>Math.max(0,Math.floor(+n||0)).toLocaleString('pt-BR');
function statusRanked(){return root.GoghosConta?.ranked?.()||{ok:true,trofeus:0,precisaTrofeus:1200,personagens:0,precisaPersonagens:7,okTrofeus:true,okPersonagens:true};}
function progressoRanked(st=statusRanked()){
 return '<span class="'+(st.okTrofeus?'ok':'')+'">Troféus: '+numero(st.trofeus)+'/'+numero(st.precisaTrofeus)+'</span>'+
  '<span class="'+(st.okPersonagens?'ok':'')+'">Personagens desbloqueados: '+st.personagens+'/'+st.precisaPersonagens+'</span>';
}
// v1.2.0: com o Ranked liberado, o botão mostra o emblema e o rank do Ranked (Madeira … Daly Master 2).
function rankInfo(){try{return root.GoghosConta?.rank?.()||null;}catch{return null;}}
function reqRanked(st){
 if(!st.ok)return progressoRanked(st);
 const r=rankInfo();
 return (r?'<span class="modos-rank-nome">'+r.rank.nome+' · '+numero(r.pontos)+' pontos</span>':'')+'<span>Banimentos dos Líderes · 2 cada</span>';
}
function seloRank(st){const r=st.ok?rankInfo():null;return r?'<img class="modos-rank-selo" src="'+r.rank.icone+'" alt="" data-rank="'+r.rank.id+'">':'';}
function filaMarkup(fila){
 const st=statusRanked(),ranked=fila==='ranked'&&st.ok;
 return '<div class="modos-fila" role="radiogroup" aria-label="Fila da partida: Casual ou Ranked">'+
  '<button type="button" class="modos-fila-op casual" data-fila="casual" role="radio" aria-checked="'+!ranked+'"><b>Casual</b><small>Sem banimentos · troféus até o Ranked</small></button>'+
  '<button type="button" class="modos-fila-op ranked" data-fila="ranked" role="radio" aria-checked="'+ranked+'"'+(st.ok?'':' aria-disabled="true"')+'>'+
   '<i class="modos-cadeado" aria-hidden="true"></i>'+seloRank(st)+'<b>Ranked</b><small class="modos-fila-req">'+reqRanked(st)+'</small></button>'+
  '<p class="modos-fila-aviso" role="status" aria-live="polite"></p></div>';
}
function atualizaFila(tela){
 const box=tela.querySelector('.modos-fila');if(!box)return;
 const st=statusRanked(),r=box.querySelector('[data-fila=ranked]');
 if(!st.ok&&tela.dataset.fila==='ranked')escolherFila(tela,'casual',false);
 r.toggleAttribute('aria-disabled',!st.ok);if(st.ok)r.removeAttribute('aria-disabled');else r.setAttribute('aria-disabled','true');
 r.querySelector('.modos-fila-req').innerHTML=reqRanked(st);
 r.querySelector('.modos-rank-selo')?.remove();if(st.ok)r.querySelector('.modos-cadeado').insertAdjacentHTML('afterend',seloRank(st));
 box.dataset.bloqueado=st.ok?'':'1';
}
function escolherFila(tela,fila,tocar=true){
 tela.dataset.fila=fila;
 for(const b of tela.querySelectorAll('.modos-fila-op'))b.setAttribute('aria-checked',String(b.dataset.fila===fila));
 if(tocar)som('caixa',{marcada:fila==='ranked'});
}
function recusarRanked(host){
 const tela=host.querySelector?.('.modos')||host,box=tela.querySelector('.modos-fila');if(!box)return;
 const st=statusRanked(),aviso=box.querySelector('.modos-fila-aviso');
 const falta=[!st.okTrofeus&&('mais '+numero(st.precisaTrofeus-st.trofeus)+' troféus'),!st.okPersonagens&&((st.precisaPersonagens-st.personagens)+' personagem'+(st.precisaPersonagens-st.personagens>1?'s':''))].filter(Boolean);
 aviso.textContent='Ranked bloqueado: falta'+(falta.length>1||/s$/.test(falta[0]||'')?'m ':' ')+falta.join(' e ')+'. Jogue no Casual!';
 const r=box.querySelector('[data-fila=ranked]');r.classList.remove('nega');void r.offsetWidth;r.classList.add('nega');
 som('caixa',{marcada:false});
}
function fila(host){const tela=host.querySelector?.('.modos')||host;return tela?.dataset?.fila==='ranked'?'ranked':'casual';}
function markup(filaInicial){
 const inicial=filaInicial==='ranked'&&statusRanked().ok?'ranked':'casual';
 return '<div class="sel-modo modos" role="dialog" aria-modal="true" aria-labelledby="modos-titulo" data-fila="'+inicial+'">'+
  '<div class="modos-fundo" aria-hidden="true"><img class="modos-ceu estrelas" alt="" src="'+A+'estrelas.webp"><img class="modos-ceu cristais" alt="" src="'+A+'cristais.webp">'+
   '<span class="modos-raios"></span><span class="modos-pontos">'+estrelas(34,7,[0,0,1600,900])+'</span></div>'+
  '<h2 class="modos-oculto" id="modos-titulo">Modo de jogo</h2>'+
  '<div class="modos-paineis" role="group" aria-label="Modos de jogo">'+PAINEIS.map(painel).join('')+'</div>'+
  desafio()+atalhosMarkup()+filaMarkup(filaInicial)+
  '<div class="modos-faiscas" aria-hidden="true"></div>'+
 '</div>';
}
const calmo=()=>root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
// v0.89.2: sons de interação (js/selecao/modos-sons.js); sem o módulo, a tela funciona em silêncio.
const som=(nome,dados)=>root.GoghosModosSons?.tocar(nome,dados);
const sorte=()=>Math.random();
const vagaDe=(tela,modo,vaga)=>tela.querySelector('.modo[data-modo="'+modo+'"] .modo-vaga[data-vaga="'+vaga+'"]');
const emCenaNa=v=>[...v.querySelectorAll('.modo-quem')].filter(q=>q.dataset.estado==='dentro'&&!q.classList.contains('sai')).pop();
// Quem está em cena em cada vaga: {solo:['mike'], mesmo:['sam','nully'], separados:[...]}.
function estado(host){
 const tela=host.querySelector?.('.modos')||host;
 return Object.fromEntries(PAINEIS.map(p=>[p.modo,p.chars.map((_,k)=>{const v=vagaDe(tela,p.modo,k);return v?emCenaNa(v)?.dataset.quem||null:null;})]));
}
// Extras em cena agora (em qualquer painel), com o painel e a vaga.
function extrasEmCena(tela){
 return PAINEIS.flatMap(p=>p.chars.map((_,k)=>{const q=emCenaNa(vagaDe(tela,p.modo,k));return q?.dataset.extra?{modo:p.modo,vaga:k,quem:q.dataset.quem}:null;})).filter(Boolean);
}
// Troca quem está na vaga: nome de um extra (ou do próprio personagem do painel); null devolve o personagem do painel.
// Com animação: o que sai afunda e some, o novo sobe com um brilho e estrelas. Sem animação (ou movimento reduzido): na hora.
function trocar(host,modo,vaga,nome,animar=true){
 const tela=host.querySelector?.('.modos')||host;
 const v=vagaDe(tela,modo,vaga);if(!v)return false;
 const todos=[...v.querySelectorAll('.modo-quem')];
 const novo=nome?todos.find(q=>q.dataset.quem===nome):todos[0];
 if(!novo)return false;
 (v._t||[]).forEach(clearTimeout);v._t=[];
 todos.forEach(q=>q.classList.remove('sai','entra','espera'));
 const antes=todos.filter(q=>q!==novo&&q.dataset.estado==='dentro');
 if(!antes.length&&novo.dataset.estado==='dentro')return true;
 if(!animar||calmo()){antes.forEach(q=>q.dataset.estado='fora');novo.dataset.estado='dentro';v._ate=0;return true;}
 const depois=(f,ms)=>v._t.push(setTimeout(f,ms));
 // Cada etapa termina no fim da própria animação (com um prazo de segurança, se o navegador não a tocar).
 const aoFim=(q,nome,f,prazo)=>{const ao=e=>{if(e.animationName===nome)fim();};const fim=()=>{q.removeEventListener('animationend',ao);f();};q.addEventListener('animationend',ao);depois(fim,prazo);};
 v._ate=Date.now()+1600;
 antes.forEach(q=>{q.classList.add('sai');aoFim(q,'modo-quem-sai',()=>{if(q.classList.contains('sai')){q.classList.remove('sai');q.dataset.estado='fora';}},900);});
 // O novo já conta como em cena (nenhum outro painel o sorteia), mas só aparece quando o anterior começa a afundar.
 novo.dataset.estado='dentro';novo.classList.add('espera');
 depois(()=>{novo.classList.remove('espera');novo.classList.add('entra');puf(v,novo);som('troca');aoFim(novo,'modo-quem-entra',()=>novo.classList.remove('entra'),1600);},antes.length?200:0);
 return true;
}
// Estrelinhas e um anel de luz no lugar onde o personagem entra.
function puf(v,quem){
 const alvo=v.parentElement;const s=quem.style;
 const x=parseFloat(s.left)+parseFloat(s.width)/2,y=parseFloat(s.top)+parseFloat(s.height)*.55;
 const cores=['#fff6b0','#ffffff','#ffb3d6','#9fe9ff','#ffd21f'];
 const el=document.createElement('span');el.className='modo-puf';el.setAttribute('aria-hidden','true');
 el.style.cssText='left:'+x.toFixed(0)+'px;top:'+y.toFixed(0)+'px';
 el.innerHTML=Array.from({length:12},(_,i)=>{const ang=i/12*Math.PI*2+sorte()*.4,dist=60+sorte()*80;
  return '<i style="--dx:'+(Math.cos(ang)*dist).toFixed(0)+'px;--dy:'+(Math.sin(ang)*dist*.8).toFixed(0)+'px;--c:'+cores[i%cores.length]+';--r:'+(sorte()*360).toFixed(0)+'deg"></i>';}).join('');
 alvo.append(el);setTimeout(()=>el.remove(),1000);
}
// Um extra que não está em cena em nenhum painel, numa vaga do painel.
function sortear(tela,modo){
 const p=PAINEIS.find(q=>q.modo===modo);const usados=new Set(extrasEmCena(tela).map(e=>e.quem));
 const opcoes=p.extras.filter(e=>!usados.has(nomeDe(e)));
 if(!opcoes.length)return null;const e=opcoes[Math.floor(sorte()*opcoes.length)];return {vaga:e.vaga,quem:nomeDe(e)};
}
// De vez em quando: cada painel, no seu ritmo, chama um extra para o lugar de um personagem por alguns segundos e
// depois devolve o personagem. No máximo dois extras em cena; o painel em foco não troca.
// GOGHOS_MODOS_FIXO desliga o sorteio (testes); GOGHOS_MODOS_RITMO encurta as esperas (em ms, testes).
function rodizio(tela){
 if(root.GOGHOS_MODOS_FIXO)return;
 for(const p of PAINEIS)if(sorte()<.3){const s=sortear(tela,p.modo);if(s)trocar(tela,p.modo,s.vaga,s.quem,false);}
 if(calmo())return;
 const ritmo=+root.GOGHOS_MODOS_RITMO||0;
 const espera=(a,b)=>ritmo?ritmo*(.6+sorte()*.8):(a+sorte()*(b-a))*1000;
 const vivo=()=>tela.isConnected&&!tela.classList.contains('saindo');
 for(const p of PAINEIS){
  const ciclo=()=>{
   if(!vivo())return;
   const ocupado=p.chars.some((_,k)=>(vagaDe(tela,p.modo,k)._ate||0)>Date.now());
   if(tela.dataset.foco===p.modo||ocupado){setTimeout(ciclo,ritmo||1500);return;}
   const atual=extrasEmCena(tela).find(e=>e.modo===p.modo);
   if(atual){trocar(tela,p.modo,atual.vaga,null);setTimeout(ciclo,espera(8,16));return;}
   if(extrasEmCena(tela).length<2&&sorte()<.65){const s=sortear(tela,p.modo);if(s){trocar(tela,p.modo,s.vaga,s.quem);setTimeout(ciclo,espera(5,8));return;}}
   setTimeout(ciclo,espera(6,12));
  };
  setTimeout(ciclo,espera(4,11));
 }
}
// Liga as interações. escolher(modo) é chamado logo no clique (o estado muda na hora); a tela sai com animação.
function ligar(host,escolher){
 const tela=host.querySelector('.modos');if(!tela)return;
 ligarAtalhos(tela);
 // Setas: esquerda e direita passam pelos três painéis (e dão a volta), como na referência; a seta para baixo desce até o
 // botão do desafio temporário e a seta para cima volta ao último painel.
 const botoes=[...tela.querySelectorAll('.modo,.modo-desafio')];
 const paineis=botoes.filter(b=>b.classList.contains('modo')),desafio=botoes.find(b=>b.classList.contains('modo-desafio'));
 let ultimo=null;
 const foco=m=>{if(m)tela.dataset.foco=m;else delete tela.dataset.foco;};
 for(const b of botoes){
  b.addEventListener('pointerenter',()=>{if(tela.dataset.foco!==b.dataset.modo&&!tela.classList.contains('saindo'))som('passar',{modo:b.dataset.modo});foco(b.dataset.modo);});
  b.addEventListener('pointerleave',()=>{if(!tela.classList.contains('teclado')||document.activeElement!==b)foco(null);});
  b.addEventListener('focus',()=>{if(b!==desafio)ultimo=b;if(tela.classList.contains('teclado'))foco(b.dataset.modo);});
  b.addEventListener('blur',()=>{if(tela.dataset.foco===b.dataset.modo)foco(null);});
  b.addEventListener('pointerdown',()=>tela.classList.remove('teclado'));
  b.addEventListener('click',event=>{event.stopPropagation();if(tela.classList.contains('saindo'))return;som('escolher',{modo:b.dataset.modo});festa(tela,b,event);escolher(b.dataset.modo);});
 }
 tela.addEventListener('keydown',event=>{
  const seta=['ArrowRight','ArrowLeft','ArrowDown','ArrowUp'].includes(event.key);
  if(event.key==='Tab'||seta)tela.classList.add('teclado');
  if(!seta)return;
  const atual=document.activeElement,de=paineis.indexOf(atual);
  if(de<0&&atual!==desafio&&!event.target.closest('.modos-paineis'))return;
  event.preventDefault();
  let para;
  if(atual===desafio)para=event.key==='ArrowDown'?null:ultimo||paineis[paineis.length-1];
  else if(event.key==='ArrowDown')para=desafio;
  else if(event.key==='ArrowUp')para=null;
  else para=paineis[(Math.max(0,de)+(event.key==='ArrowRight'?1:-1)+paineis.length)%paineis.length];
  if(!para||para===atual)return;
  para.focus();foco(para.dataset.modo);som('foco',{modo:para.dataset.modo});
 });
 // Respiração sem sincronia: cada carga começa num ponto diferente do ciclo.
 tela.style.setProperty('--fase',(-Math.random()*4).toFixed(2)+'s');
 for(const b of tela.querySelectorAll('.modos-fila-op')){
  b.addEventListener('click',event=>{
   event.stopPropagation();
   if(b.dataset.fila==='ranked'&&!statusRanked().ok){recusarRanked(tela);return;}
   tela.querySelector('.modos-fila-aviso').textContent=b.dataset.fila==='ranked'?'Ranked: os Líderes banem 2 personagens cada.':'';
   escolherFila(tela,b.dataset.fila);
  });
  b.addEventListener('pointerenter',()=>som('passar-caixa'));
 }
 root.addEventListener?.('goghos:conta',()=>{if(tela.isConnected)atualizaFila(tela);});
 rodizio(tela);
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
root.GoghosModos=Object.freeze({markup,ligar,sair,trocar,estado,fila,recusarRanked,PAINEIS,EXTRAS,DESAFIO});
})(typeof window!=='undefined'?window:globalThis);
