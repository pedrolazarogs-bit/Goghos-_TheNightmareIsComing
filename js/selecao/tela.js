// Tela de seleção (banimento e escolha) exibida antes da batalha 4×4.
// v0.95.0: refeita pela referência nova do autor. Céu com nuvens e chão xadrez pixelado, logo no topo, Líderes nos
// cantos com a aba LIDER, RED TEAM e BLUE TEAM, as três vagas de cada equipe em V (numeradas pela ordem de escolha),
// VS holográfico, a vez ("VEZ DE BOT1") em letras claras no centro e a grade de faixas embaixo, com BANNED nos banidos.
// Cada vaga mostra a gema da velocidade, a estrela da habilidade e a arte do personagem, com o nome do lugar na fita.
// A lógica (bots, tempo, modos de jogo, ordem sorteada) é a mesma da v0.93.0.
// v0.96.0: usa o que já existe no projeto. A gema da vaga é o ícone do apoio parceiro (cartas de apoio), como na
// referência; ao travar a escolha, quem tem recorte (painel do jogador e tela de modos) salta da vaga; a fita do jogador
// mostra os troféus do perfil salvo; os deuses levam o Fragmento Primordial; as faíscas usam a estrela holográfica do
// menu e a seleção toca a trilha do menu.
// v0.97.0: apoio inicial. Ao travar o personagem, quem joga escolhe 1 apoio (a gema ao lado da habilidade) que começa
// na mão de apoios da batalha; os bots escolhem o deles na hora. Tudo na fonte do jogo (os nomes impressos nas faixas
// da fila dão lugar ao nome na German Beauty) e o rosto de cada personagem enquadrado no meio da vaga.
// v0.98.0: artes inteiras. Quem tem a arte inteira enviada pelo autor (ou o recorte inteiro da tela de modos) aparece
// inteiro na vaga e no Líder, sem aproximar o rosto e sem o holofote; a mesma arte salta da vaga ao travar.
// v0.99.0: mais 17 artes inteiras do autor (26 de 31 personagens). Linix, que espia da borda, encosta o corte no fim da
// vaga. Ficam com o rosto enquadrado só Zeneerian, Draktar, Zédia, Z-Zus e Eletric.
// v0.99.1: ponto de vista fechado nas artes inteiras. Em vez da figura toda, pequena, a vaga mostra cabeça e ombros,
// grandes, como num retrato; o resto da arte passa da moldura. Os lados em que a arte foi cortada reta somem aos poucos.
// v0.99.2: modo temporário Desafio: Zeneerian. Sem banimentos, sem bots e sem apoio inicial: quem joga escolhe os 5
// personagens da equipe azul (o Líder e mais quatro vagas em V, menores) e a carta de Zeneerian fica no lado vermelho.
// v1.0.0: Casual e Ranked (escolhidos na tela de modos). Cada lugar só escolhe personagens da própria coleção: na grade,
// os bloqueados da coleção de quem joga levam o cadeado (e o preço na Loja do menu). Ranked: só os Líderes banem, 2 cada;
// Casual: sem banimentos. Os bots usam a própria conta (coleção, apoios e experiência) do Ranking.
(function(root){
'use strict';
const S=root.GoghosSelecao;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clock=()=>performance.now();
// Ajustes de ritmo usados somente pelos testes automatizados.
const testing=()=>root.GOGHOS_SELECAO_TESTE||{};
const turnMs=()=>testing().turno??S.TURN_MS;
const thinkMs=()=>testing().pensar??(1200+Math.random()*1000);
const calm=()=>document.body.classList.contains('reduced')||matchMedia('(prefers-reduced-motion: reduce)').matches;
const som=(nome,dados)=>{try{return root.GoghosModosSons?.tocar(nome,dados);}catch{return false;}};
const LINES={
 ban:['Nada de {n} hoje!','{n} está fora!','Esse não passa: {n}.','Banido! Tchau, {n}.','{n}? Nem pensar.'],
 pick:['Vou de {n}!','{n} é meu!','Escolho {n}!','Com {n} a gente ganha!','{n}, bora!']
};
const line=(type,name)=>{const list=LINES[type];return list[Math.floor(Math.random()*list.length)].replace('{n}',name);};

// Geometria no palco de 1600 × 900 (referência de 1920 × 1080 × 0,8333). As vagas são paralelogramos: no vermelho a
// base corre para a direita (\), no azul para a esquerda (/), formando o V em direção ao centro.
const V_POS=Object.freeze({red:[[232,296],[316,410],[400,524]],blue:[[987,296],[903,410],[819,524]]});
// Desafio: as quatro vagas azuis depois do Líder, em V e em escala menor (DESAFIO_ESCALA), cabendo acima da grade.
const DESAFIO_ESCALA=0.8;
const DESAFIO_POS=Object.freeze([[1070,286],[1007,372],[944,458],[880,544]]);
const GRID_COLS=11;
// Recortes da arte em cada vaga: faixa da fila (2048 × 2048), carta virgem (960 × 1280) ou carta antiga (1536 × 2048).
const ART=Object.freeze({
 faixa:{w:2048,h:2048,x:900,cw:1060,y:300},
 virgem:{w:960,h:1280,x:318,cw:444,y:236},
 antiga:{w:1536,h:2048,x:540,cw:680,y:330}
});
const isFaixa=src=>/turn-order-v050\//.test(src||'');
function artOf(c,aspect){
 let kind=null,src=null;
 if(isFaixa(c.queueArt)){kind='faixa';src=c.queueArt;}
 else if(c.face){kind='virgem';src=c.face;}
 else if(c.image){kind=/characters-v047\//.test(c.image)?'antiga':'virgem';src=c.image;}
 if(!kind)return null;
 const a=ART[kind],ch=Math.min(a.h,Math.round(a.cw/aspect));
 const y=Math.max(0,Math.min(a.h-ch,a.y));
 const pct=v=>(+v.toFixed(2))+'%';
 return {kind,src,size:pct(a.w/a.cw*100),x:pct(a.x/(a.w-a.cw)*100),y:pct(y/(a.h-ch)*100)};
}
// v0.97.0: enquadramento do rosto nas vagas. Centro do rosto (x, y) e altura do rosto, em % da imagem de origem (faixa
// da fila, carta virgem ou carta antiga), medidos nas artes. O rosto fica inteiro no meio da parte visível da vaga (o
// paralelogramo corta os cantos e a fita cobre a base), com a mesma altura para todos os personagens.
const ROSTOS=Object.freeze({
 Unicorn:[73,40,30],Sam:[66,47,30],Sarck:[67,45,30],Nully:[82,32,28],Mike:[62,46,28],Penxy:[67,38,30],Elish:[71,42,30],Daztirry:[67,45,30],
 Zuri:[69,41,30],Rayvilin:[68,42,30],Fonior:[72,38,30],'Z-Zus':[68,40,30],Jonh:[70,42,30],Barn:[72,41,30],Chama:[68,42,30],Sheriff:[72,47,28],
 Zeneerian:[48,35,32],Striker:[59,36,30],Vaglar:[58,37,26],Linix:[64,38,27],Draktar:[57,36,28],'Zédia':[48,38,30],'Dashow Only':[55,38,32],
 'P.ULLYS':[63,36,30],Eletric:[55,37,28],Endrik:[58,35,34],Petra:[58,34,30],'DD-X':[57,35,30],Cavaleiro:[57,30,32],Rayyb:[58,36,24],Stally:[61,35,24],
 'Dabby Edy':[60,32,30]
});
// Janela da arte em cada vaga (px no palco): largura, altura, centro da parte visível, borda direita visível na altura
// do rosto e altura do rosto.
// v0.99.1: altura da cabeça das artes inteiras e onde fica o topo dela.
const JANELA=Object.freeze({vaga:{w:175,h:104,cx:79,cy:50,direita:140,rosto:86,cabeca:62,testa:10},lider:{w:254,h:104,cx:114,cy:50,direita:214,rosto:94,cabeca:66,testa:9}});
// Onde a arte termina por dentro (fração da largura): a borda da cunha da faixa e a moldura das cartas.
const BORDA_ARTE=Object.freeze({faixa:.895,virgem:.88,antiga:.88});
function faceArt(c,leader){
 const a=artOf(c,1);
 if(!a)return null;
 const r=ROSTOS[c.name]||[60,40,30],img=ART[a.kind],win=JANELA[leader?'lider':'vaga'];
 const k=win.rosto/(r[2]/100*img.h),px=v=>Math.round(v*10)/10+'px';
 // Rosto perto da borda da arte: anda para a direita até a borda sair da parte visível (sem passar do rosto inteiro).
 const room=(BORDA_ARTE[a.kind]-r[0]/100)*img.w*k;
 const cx=Math.min(win.direita-win.rosto*.46,Math.max(win.cx,win.direita-room));
 return {kind:a.kind,src:a.src,left:px(cx-r[0]/100*img.w*k),top:px(win.cy-r[1]/100*img.h*k),width:px(img.w*k),mx:(Math.round(cx/win.w*1000)/10)+'%'};
}
// Artes inteiras enviadas pelo autor, sem fundo e recortadas na área visível. [arquivo, largura, altura em px, 'espia'
// quando a arte vem cortada reta à direita, espiando da borda].
// v0.98.0: as 11 primeiras (assets/selecao-v098; a do Mike veio com fundo preto e usa a máscara do recorte da tela de
// modos). v0.99.0: mais 17 (assets/selecao-v099), com Rayvilin e Jonh no enquadramento novo, mais fechado. A do DD-X
// veio em JPG com fundo preto (o fundo saiu e ganhou o contorno preto das outras), a do Cavaleiro trazia a paleta de
// cores ao lado do elmo (apagada) e a do Barn terminava numa linha com restos de contorno (cortada logo acima).
const INTEIRAS=Object.freeze({
 Sam:['assets/selecao-v098/sam.webp',508,640],Zuri:['assets/selecao-v098/zuri.webp',480,640],Mike:['assets/selecao-v098/mike.webp',489,640],Unicorn:['assets/selecao-v098/unicorn.webp',647,640],Nully:['assets/selecao-v098/nully.webp',836,640],Sarck:['assets/selecao-v098/sarck.webp',598,640],Penxy:['assets/selecao-v098/penxy.webp',665,640],
 Daztirry:['assets/selecao-v098/daztirry.webp',570,640],Chama:['assets/selecao-v098/chama.webp',371,640],
 Petra:['assets/selecao-v099/petra.webp',598,640],Barn:['assets/selecao-v099/barn.webp',946,640],Sheriff:['assets/selecao-v099/sheriff.webp',591,640],Striker:['assets/selecao-v099/striker.webp',603,640],Rayvilin:['assets/selecao-v099/rayvilin.webp',610,640],Jonh:['assets/selecao-v099/jonh.webp',587,640],
 Elish:['assets/selecao-v099/elish.webp',783,640],Fonior:['assets/selecao-v099/fonior.webp',655,640],'DD-X':['assets/selecao-v099/ddx.webp',603,640],Cavaleiro:['assets/selecao-v099/cavaleiro.webp',674,640],'P.ULLYS':['assets/selecao-v099/pullys.webp',500,640],
 Linix:['assets/selecao-v099/linix.webp',582,640,'espia'],Vaglar:['assets/selecao-v099/vaglar.webp',392,640],Stally:['assets/selecao-v099/stally.webp',488,640],Rayyb:['assets/selecao-v099/rayyb.webp',446,640],'Dashow Only':['assets/selecao-v099/dashow.webp',778,640],Endrik:['assets/selecao-v099/endrik.webp',468,640],
 // v1.12.0: Dabby Edy (só no Multiplayer local) com a arte inteira enviada pelo autor na v1.10.0.
 'Dabby Edy':['assets/em-breve-v1100/dabby-edy-inteira.webp',516,640]
});
// v0.99.1: ponto de vista fechado. A arte inteira não aparece mais toda, pequena, na janela: a cabeça de cada uma
// (centro, topo e queixo, em % da imagem; orelhas, chifres, auréola e antenas ficam de fora da medida) ganha a mesma
// altura em todas, com o topo perto do alto da janela e o centro no meio da parte visível; ombros e corpo descem para
// fora da moldura. A arte nunca fica mais baixa que a janela e a base dela (o corte do corpo) fica sempre abaixo da
// janela. Quando a cabeça é quase a arte toda (Barn, Striker, Elish, P.ULLYS), a arte só enche a altura da janela. No
// Sheriff a medida começa na aba do chapéu e no Dashow Only fica no rosto (olho e boca), para que a fita vermelha não
// cubra o rosto.
const CABECAS=Object.freeze({
 Sam:[58,14,56],Zuri:[55,24,56],Mike:[48,2,52],Unicorn:[78,20,57],Nully:[50,5,50],Sarck:[58,10,50],Penxy:[47,5,62],Daztirry:[55,3,40],
 Chama:[45,15,57],Petra:[54,2,37],Barn:[52,18,80],Sheriff:[52,22,74],Striker:[47,3,70],Rayvilin:[56,3,48],Jonh:[58,3,50],Elish:[55,6,85],
 Fonior:[56,12,60],'DD-X':[48,3,48],Cavaleiro:[52,12,70],'P.ULLYS':[48,5,75],Vaglar:[50,5,33],Stally:[60,3,33],Rayyb:[45,2,34],
 'Dashow Only':[45,30,80],Endrik:[72,13,43],Linix:[64,10,96],'Dabby Edy':[46,6,54]
});
// Lados em que a arte foi cortada reta pelo autor (o desenho continuaria além da imagem): L à esquerda, R à direita. No
// enquadramento fechado esses lados podem cair dentro da janela; ali a arte some aos poucos, sem mostrar a linha reta.
// Linix (RR), que espia da borda com o corte no meio do rosto, sai da sombra numa faixa mais larga.
const CORTES=Object.freeze({Sam:'LR',Zuri:'L',Mike:'R',Unicorn:'R',Penxy:'R',Petra:'LR',Striker:'R',Elish:'R',Cavaleiro:'L',Linix:'RR'});
// A arte que espia da borda (Linix) não salta da vaga: o corte reto apareceria no salto.
// Eletric não tem arte inteira (o recorte da tela de modos é cortado na borda): só salta da vaga com ele.
const SALTO_MODOS=Object.freeze({Eletric:'assets/modos-v089/eletric.webp'});
function wholeArt(c,leader){
 const a=INTEIRAS[c.name];
 if(!a)return null;
 const [src,iw,ih]=a,win=JANELA[leader?'lider':'vaga'],px=v=>Math.round(v*10)/10+'px';
 const [x,topo,queixo]=CABECAS[c.name]||[50,5,40];
 const h=Math.max(win.h+4,win.cabeca*100/(queixo-topo)),w=h*iw/ih,top=Math.max(win.testa-topo/100*h,win.h+3-h);
 return {kind:'inteira',src,left:px(win.cx-x/100*w),top:px(top),width:px(w),height:px(h),corte:CORTES[c.name]||''};
}
const bg=a=>'background-image:url(\''+esc(a.src)+'\');background-size:'+a.size+' auto;background-position:'+a.x+' '+a.y;
// Faixa da grade: a da fila quando existe; senão uma faixa montada no mesmo formato (fundo da classe, estrela da
// habilidade à esquerda, a arte da carta à direita e o nome embaixo).
const ROLE_COLORS=Object.freeze({Fighter:['#fff1a6','#ff9ec8','#8fb8ff'],Assassin:['#ff2a5f','#b81f78','#5b2a9e'],Suporte:['#fffbe8','#ffe6a3','#f0c0ff'],
 Mago:['#6f2cff','#c14dff','#ff7ad9'],Destroyer:['#ffc061','#ff5f3a','#c2185b'],Tank:['#86f5d6','#3fa9ff','#3949ab']});
function figureFor(c){
 // v0.97.0: o nome impresso na faixa (outra letra, e às vezes outro nome) fica recortado; vale o nome do jogo na German Beauty.
 if(isFaixa(c.queueArt))return '<img class="sel-art" src="'+esc(c.queueArt)+'" alt="" draggable="false"><b class="sel-name">'+esc(c.name.toUpperCase())+'</b>';
 const a=artOf(c,0.9),icon=c.icon||root.GoghosAbilityIcons?.forCard(c),cor=ROLE_COLORS[c.role]||ROLE_COLORS.Fighter;
 return '<span class="sel-gerada" style="--g1:'+cor[0]+';--g2:'+cor[1]+';--g3:'+cor[2]+'"><span class="sel-gen-fundo">'+
  (a?'<span class="sel-gen-arte" style="'+bg(a)+'"></span>':'')+'</span>'+
  (icon?'<img class="sel-gen-estrela" src="'+esc(icon)+'" alt="" draggable="false">':'')+'</span><b class="sel-name">'+esc(c.name.toUpperCase())+'</b>';
}
// Apoio inicial (v0.97.0; a gema da referência é o ícone de uma carta de apoio). Quem joga escolhe 1 dos apoios que já
// funcionam na batalha; a sugestão segue a arte de referência (Sheriff com Escudo Volátil, Nully com Na Moleira; a Brisa
// do Sam, se já desbloqueada) e, para os outros, a classe. Os bots escolhem entre Na Moleira e Escudo Volátil, que agem
// sozinhos: na batalha o deles já entra armado no personagem; o de quem joga começa na mão de apoios da equipe.
const APOIO_REFERENCIA=Object.freeze({Sam:'brisa',Sheriff:'escudo-volatil',Nully:'na-moleira'});
const APOIO_CLASSE=Object.freeze({Tank:'escudo-volatil',Fighter:'na-moleira',Destroyer:'na-moleira',Assassin:'papakill',Suporte:'bandeide',Mago:'escudo-volatil'});
const APOIO_BOT=Object.freeze(['boost','guard']);
const RARIDADES=Object.freeze({comum:'Comum',raro:'Raro',epico:'Épico',lendario:'Lendário'});
const supportMs=()=>testing().apoio??Math.round(turnMs()/2);
// v1.0.0: só as cartas de quem joga. v1.3.0: só as do deck (as 3 escolhidas no DECK).
function supportCatalog(){
 const all=root.GoghosPacotes.unlocked(),ativos=root.GoghosConta?.ativos?.();
 return Array.isArray(ativos)?all.filter(card=>ativos.includes(card.id)):all;
}
// v1.7.0: todas as cartas de apoio da coleção que funcionam na batalha (a escolha do deck depois de travar o personagem).
function supportCollection(){
 return root.GoghosPacotes.unlocked().filter(card=>{const a=supportInfo(card.id);return a.effect&&a.card&&RARIDADES[a.rarity];});
}
function supportInfo(id){
 const card=(root.GoghosSupports||[]).find(s=>s.id===id);
 return {id,name:card?.name||id,description:card?.description||'',icon:card?.icon||'assets/supports-v051/'+id+'-icon.png',card:card?.card||'',rarity:card?.rarity||'',effect:card?.effect||null};
}
// v1.0.0: o apoio favorito do DECK (quando desbloqueado) vira a sugestão de quem joga.
function suggestedSupport(c,unlocked=supportCatalog(),favorite=root.GoghosConta?.perfil().favoriteSupport){
 const ok=id=>unlocked.some(s=>(s.id||s)===id);
 const ref=APOIO_REFERENCIA[c.name],byRole=APOIO_CLASSE[c.role];
 // v1.3.0: sem Na Moleira no deck, a sugestão é a primeira carta do deck.
 return ok(favorite)?favorite:ok(ref)?ref:ok(byRole)?byRole:ok('na-moleira')||!unlocked.length?'na-moleira':unlocked[0].id||unlocked[0];
}
// Bot: só cartas da coleção dele (ids); prefere as que agem sozinhas no começo (Na Moleira e Escudo Volátil).
function botSupport(c,owned=['bandeide','na-moleira','escudo-volatil']){
 const list=owned.map(id=>({id})),id=suggestedSupport(c,list,null),effect=supportInfo(id).effect,attacks=c.baseAtk!==null&&c.baseAtk!==undefined;
 if(APOIO_BOT.includes(effect)&&(effect==='guard'||attacks))return id;
 const pick=attacks&&['Assassin','Fighter','Destroyer'].includes(c.role)?'na-moleira':'escudo-volatil';
 return owned.includes(pick)?pick:owned.includes('na-moleira')?'na-moleira':owned[0]||'na-moleira';
}
// A gema começa vazia (?) e recebe o ícone do apoio escolhido.
const GEM='<span class="sel-gema vazia" data-apoio=""><img alt="" draggable="false" hidden><b aria-hidden="true">?</b></span>';
function slotContent(c,leader){
 const a=wholeArt(c,leader)||faceArt(c,leader),icon=root.GoghosAbilityIcons?.forCard(c),inteira=a?.kind==='inteira';
 return GEM+(icon?'<img class="sel-estrela" src="'+esc(icon)+'" alt="" draggable="false">':'<span class="sel-estrela sem-icone" aria-hidden="true"></span>')+
  '<span class="sel-arte'+(inteira?' inteira':'')+'"'+(a&&!inteira?' style="--mx:'+a.mx+'"':'')+'>'+(a?'<img class="sel-arte-img" data-kind="'+a.kind+'"'+(a.corte?' data-corte="'+a.corte+'"':'')+' src="'+esc(a.src)+'" alt="" draggable="false" style="left:'+a.left+';top:'+a.top+';width:'+a.width+'">':'')+'</span>';
}
function attackText(c){
 if(c.baseAtk===null||c.baseAtk===undefined)return c.skill==='sharpen'?'35%':'—';
 return c.hits>1?c.baseAtk+'×'+c.hits:String(c.baseAtk)+(c.attackMark||'');
}
// Nuvens do horizonte (duas cópias lado a lado para o loop) e o chão xadrez pixelado da referência.
const CLOUDS=(()=>{
 let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const n=v=>Math.round(v);
 let back='',front='';
 const puff=(x,y,s,count)=>{let out='';for(let i=0;i<count;i++){const k=i-(count-1)/2,r=(36+rnd()*30)*s*(1-Math.abs(k)/(count*.9));out+='<circle cx="'+n(x+k*34*s)+'" cy="'+n(y-r*.55)+'" r="'+n(Math.max(14,r))+'"/>';}return out;};
 for(let x=-60;x<1660;x+=150+rnd()*90){back+=puff(x,210+rnd()*30,1.1+rnd()*.7,7);}
 for(let x=0;x<1600;x+=230+rnd()*140){front+=puff(x,262+rnd()*20,.9+rnd()*.6,6);}
 const svg='<svg viewBox="0 0 1600 300" preserveAspectRatio="none" aria-hidden="true"><g fill="#cfe4fb">'+back+'</g><g fill="#ffffff">'+back.replace(/cy="(\d+)"/g,(_,v)=>'cy="'+(+v-10)+'"')+'</g><g fill="#e4f1ff">'+front+'</g><rect y="268" width="1600" height="32" fill="#eef7ff"/></svg>';
 return svg+svg;
})();
const SPARKS='<span class="sel-brilhos" aria-hidden="true">'+[[690,92,1],[905,70,.8],[668,180,.6],[934,170,.9],[612,300,.7],[990,250,.6],[760,410,.5],[850,236,.55]].map(([x,y,s],i)=>'<i style="left:'+x+'px;top:'+y+'px;--s:'+s+';--a:'+(i*.37).toFixed(2)+'s"></i>').join('')+'</span>';
function floorPainter(canvas){
 const ctx=canvas.getContext('2d');if(!ctx)return ()=>{};
 const W=canvas.width,H=canvas.height,img=ctx.createImageData(W,H),d=img.data;
 const noise=new Float32Array(W*H);for(let i=0;i<noise.length;i++)noise[i]=Math.random();
 return t=>{
  for(let y=0;y<H;y++){
   const v=(y+.5)/H,z=1.5/(v+.05),haze=Math.max(0,1-v*2.4);
   const wob=Math.sin(z*.8+t*.9)*.22+Math.sin(y*.9+t*1.7)*.05;
   for(let x=0;x<W;x++){
    const u=(x/W-.5)*z*2.4+wob+Math.sin((x*.11)+z*.5)*.04;
    const w=z*.6+t*.45;
    const on=((Math.floor(u)+Math.floor(w))&1)===1;
    const k=noise[y*W+x];
    let r=on?224+k*20:10+k*26,g=r,b=on?r+6:r+4;
    r=r*(1-haze)+226*haze;g=g*(1-haze)+238*haze;b=b*(1-haze)+252*haze;
    const p=(y*W+x)*4;d[p]=r;d[p+1]=g;d[p+2]=b;d[p+3]=255;
   }
  }
  ctx.putImageData(img,0,0);
 };
}
let active=null;
function open(options){
 close();
 const deck=options.deck,host=options.host||document.body,startingCards=supportCollection();
 // v1.10.0: personagens anunciados (Dabby Edy) aparecem no fim da grade com o selo EM BREVE; não são escolhas.
 // v1.12.0: quem já está no baralho da arena (Dabby Edy, só do Multiplayer local) entra na grade como faixa de verdade: no
 // Coop e no VS é escolha; no 1 Jogador e no desafio fica com o selo EM BREVE (estado 'soon' do modelo).
 const emBreve=(root.GoghosCatalogo?.emBreve?.()||[]).filter(b=>!deck.some(c=>c.name===b.nome));
 // Modo (v0.81.0): 'solo', 'mesmo' (2 jogadores na equipe azul) ou 'separados' (Jogador 2 na equipe vermelha).
 // Sem modo informado, a tela pergunta antes de começar (nos testes automatizados, segue com 1 jogador).
 const askMode=!S.isMode(options.modo)&&!root.GOGHOS_SELECAO_TESTE;
 // v1.0.0: fila Casual (sem banimentos) ou Ranked (banimentos dos Líderes). Ranked só com os requisitos cumpridos
 // (1.200 troféus e 7 personagens), conferidos aqui e de novo ao começar.
 const Conta=root.GoghosConta,Placar=root.GoghosPlacar;
 const rankedOk=()=>!Conta||Conta.ranked().ok;
 let fila=options.fila==='ranked'&&options.banimentos!==false&&rankedOk()?'ranked':'casual';
 let semBans=fila!=='ranked';
 // Coleções: quem joga usa a da conta neste aparelho (o Jogador 2 também); cada bot, a da própria conta.
 const colecao=seat=>!Conta||options.colecoes===false?null:seat.controller==='player'?Conta.personagens():Placar?.collectionOf?.(seat.botId)?.characters||null;
 const experiencia=seat=>seat.controller==='bot'?Placar?.botSkill?.(seat.botId)??1:1;
 // v1.11.0 · Multiplayer local (2 Jogadores Coop e VS): todos os personagens livres para todos os lugares (sem cadeado).
 const local=mode=>mode==='mesmo'||mode==='separados';
 const createOptions=extra=>({colecao:local(extra?.mode)?()=>null:colecao,experiencia,trofeus:Conta?.perfil().trophies,...extra});
 // v0.93.0: a ordem de banimento e de escolha é sorteada a cada seleção (os testes podem pedir a ordem clássica).
 let st=S.create(deck,createOptions({mode:askMode?'solo':options.modo||'solo',fila,order:testing().ordem}));
 const requested=deck.findIndex(c=>c.name===options.requested);
 const screen=document.createElement('section');
 screen.id='selecao';screen.className='sel sel-espera';screen.setAttribute('aria-label','Seleção de personagens: banimento e escolha');
 const back=options.back;
 const seatName=id=>S.seatIn(st,id)?.name||'';
 const leaderOf=team=>st.seats.find(seat=>seat.team===team&&seat.leader)||S.SEATS.find(seat=>seat.team===team&&seat.leader);
 // Desafio: quem fala é Zeneerian (vermelho) e o próprio desafio (azul), em vez dos Líderes bots.
 const challenge=()=>!!S.challengeOf(st);
 const voice=team=>challenge()?(team==='red'?S.challengeOf(st).boss:'Desafio'):leaderOf(team).name;
 // As três vagas de cada equipe ficam na ordem em que escolhem (de cima para baixo), como os números da referência.
 const rowSeats=team=>S.SEATS.filter(seat=>seat.team===team&&!seat.leader).map(seat=>seat.id).sort((a,b)=>S.position(st,a)-S.position(st,b));
 const slot=(id,leader,pos,o)=>{
  const team=id.split('-')[0];
  return '<div class="sel-slot'+(leader?' sel-leader-faixa':'')+'" data-seat="'+id+'" data-team="'+team+'" style="--o:'+o+(pos?';left:'+pos[0]+'px;top:'+pos[1]+'px':'')+'">'+
   '<span class="sel-ordem" aria-hidden="true"></span>'+
   '<div class="sel-caixa"><span class="sel-vazio" aria-hidden="true">?</span><div class="sel-conteudo"></div><span class="sel-carimbo" aria-hidden="true"></span><i class="sel-varre" aria-hidden="true"></i></div>'+
   '<span class="sel-fita" aria-hidden="true"></span><span class="sel-seat-name">'+esc(seatName(id))+'</span><span class="sel-nome" aria-hidden="true"></span></div>';
 };
 const row=team=>'<div class="sel-row '+team+'" role="group" aria-label="'+(team==='red'?'Equipe vermelha':'Equipe azul')+'">'+rowSeats(team).map((id,i)=>slot(id,false,V_POS[team][i],i+1)).join('')+'</div>';
 // Carta de Zeneerian no lado vermelho durante o desafio, com os números da carta (os mesmos da batalha).
 const bossCard=()=>{
  const name=S.CHALLENGES.zeneerian.boss,wins=S.CHALLENGES.zeneerian.wins,c=deck.find(x=>x.name===name);
  if(!c)return '';
  return '<div class="sel-chefe" aria-label="'+esc(name+', chefe do desafio: '+c.maxHp+' PV, ataque '+attackText(c)+' em todos os oponentes a cada turno corrido, velocidade '+c.speed+'; tributos de Parry, esquiva e ataque crítico. Vença '+wins.blue+' rodada e o desafio acaba; '+name+' precisa de '+wins.red+' e não recupera vida entre as rodadas')+'">'+
   '<span class="sel-chefe-aura" aria-hidden="true"></span><img class="sel-chefe-carta" src="'+esc(c.image||c.portrait||c.face)+'" alt="" draggable="false">'+
   '<span class="sel-chefe-tag">CHEFE</span><p class="sel-chefe-texto"><b>'+esc((c.attackName||'Presence')+' · '+attackText(c)+' em todos a cada turno')+'</b>'+
   'Não precisa da vez: a cada turno corrido, atinge os 5, sem esquiva e sem Parry. Tributos: Parry, esquiva e ataque crítico.'+
   // v0.99.4: a regra da série no desafio.
   '<span class="sel-chefe-regra">Vença '+wins.blue+' rodada e o desafio acaba. Ele precisa de '+wins.red+' e não recupera vida.</span></p></div>';
 };
 const bubble=team=>'<div class="sel-bubble '+team+'" aria-hidden="true"><b class="sel-speaker"></b><p></p></div>';
 screen.innerHTML='<div class="sel-fundo" aria-hidden="true"><img class="sel-ceu" src="assets/cenarios-v066/ceu.webp" alt="" draggable="false">'+
  '<div class="sel-nuvens">'+CLOUDS+'</div><div class="sel-horizonte"></div><canvas class="sel-chao" width="240" height="60"></canvas><div class="sel-chao-sombra"></div></div>'+
  (back?'<a class="sel-back" href="'+esc(back.getAttribute('href')||'')+'"'+(back.hasAttribute('data-recarga')?' data-recarga':'')+'><span class="seta-voltar" aria-hidden="true">←</span> '+esc(back.textContent.replace(/^\s*[←<]\s*/,''))+'</a>':'')+
  '<div class="sel-marca"><img class="sel-logo" src="assets/menu-v036/logo.webp" alt="GOGHOS: The Nightmare Is Coming" draggable="false"><i class="sel-logo-brilho" aria-hidden="true"></i></div>'+SPARKS+
  '<div class="sel-leader red"><span class="sel-leader-tag">LIDER</span>'+slot('red-0',true,null,0)+'</div>'+
  '<div class="sel-leader blue"><span class="sel-leader-tag">LIDER</span>'+slot('blue-0',true,null,0)+'</div>'+
  '<h2 class="sel-team-name red">RED TEAM</h2><h2 class="sel-team-name blue">BLUE TEAM</h2>'+
  row('red')+row('blue')+
  bossCard()+
  '<div class="sel-vs" aria-hidden="true">VS</div>'+
  '<h1 class="sel-title" id="sel-title"></h1><p class="sel-phase" id="sel-phase"></p>'+
  '<button type="button" class="sel-confirm" id="sel-confirm" hidden></button>'+
  '<div class="sel-timer" id="sel-timer"><time id="sel-time">'+Math.round(turnMs()/1000)+'s</time></div>'+
  '<div class="sel-grid" role="group" aria-label="Personagens disponíveis">'+deck.map((c,i)=>'<button type="button" class="sel-pick" data-index="'+i+'" style="--c:'+(i%GRID_COLS)+';--r:'+Math.floor(i/GRID_COLS)+'"><span class="sel-faixa">'+figureFor(c)+'</span><span class="sel-stamp" aria-hidden="true"></span><span class="sel-owner" aria-hidden="true"></span></button>').join('')+
  emBreve.map((b,j)=>{const i=deck.length+j;return '<div class="sel-breve" tabindex="0" data-nome="'+esc(b.nome)+'" aria-label="'+esc(b.nome+', em breve: ainda não pode ser escolhido')+'" style="--c:'+(i%GRID_COLS)+';--r:'+Math.floor(i/GRID_COLS)+'"><span class="sel-faixa">'+figureFor({name:b.nome,role:b.classe,face:b.virgem,icon:b.estrela})+'</span><span class="sel-stamp" aria-hidden="true">EM BREVE</span></div>';}).join('')+'</div>'+
  '<div class="sel-info" id="sel-info" hidden></div>'+
  // v0.97.0: escolha do apoio inicial, no lugar da grade, logo depois de travar o personagem.
  '<div class="sel-apoios" id="sel-apoios" role="group" aria-labelledby="sel-apoios-titulo" hidden><h3 id="sel-apoios-titulo"></h3>'+
  '<p class="sel-apoios-sub">As 3 do seu deck já vêm marcadas. Clique para tirar ou pôr uma carta (no máximo 1 Lendária).</p><div class="sel-apoios-cartas">'+
  startingCards.map((a,i)=>'<button type="button" class="sel-apoio" data-apoio="'+esc(a.id)+'" data-raridade="'+esc(a.rarity)+'" style="--i:'+i+'" aria-pressed="false" aria-label="'+esc(a.name+': '+a.description)+'">'+
   '<span class="sel-apoio-carta" style="background-image:url(\''+esc(a.card)+'\')"></span><span class="sel-apoio-raridade">'+esc(RARIDADES[a.rarity]||'')+'</span><span class="sel-apoio-dica">Do deck</span><span class="sel-apoio-ordem" aria-hidden="true"></span></button>').join('')+
  '</div></div>'+
  bubble('red')+bubble('blue')+'<p class="sel-live" id="sel-say" role="status" aria-live="polite"></p><div class="sel-fx" aria-hidden="true"></div>'+
  // v0.89.0: a pergunta do modo é a tela de modos da referência (js/selecao/modos.js).
  (askMode?root.GoghosModos.markup(fila):'');
 host.append(screen);
 if(askMode)root.GoghosModos.ligar(screen,mode=>chooseMode(mode));
 const $=selector=>screen.querySelector(selector);
 const picks=[...screen.querySelectorAll('.sel-pick')];
 const slots=[...screen.querySelectorAll('.sel-slot')];
 const slotOf=id=>screen.querySelector('.sel-slot[data-seat="'+id+'"]');
 const timerBox=$('#sel-timer'),fx=$('.sel-fx'),infoBox=$('#sel-info');
 const trophies=new Map(root.GoghosPlacar.standings().map(profile=>[profile.id,profile.trophies]));
 // Personagens da coleção de quem joga (índices do baralho), para o cadeado da grade.
 const ownedByPlayer=()=>{const own=st.colecoes?.[S.playerSeat().id]||st.colecoes?.['blue-0'];return own?new Set(own):null;};
 // A trilha do menu acompanha a seleção (começa no primeiro clique ou tecla); a batalha troca para a trilha da arena.
 try{root.GOGHOS?.Soundtrack?.setContext('menu');}catch{}
 // Apoio inicial de cada lugar (v0.97.0) e o passo de escolha aberto para quem joga.
 const apoios={},decks={};let apoioStep=null;
 let breveEl=null,selected=null,inspected=null,deadline=0,botAt=null,last=clock(),finished=false,plan=null,hint=null,eyed=null,waiting=!!options.aguardar||askMode,lastTick=null,lastTurnKey='',entryUntil=0;
 const ctl={screen,state:st};
 const timers=new Set();
 const later=(fn,ms)=>{const id=setTimeout(()=>{timers.delete(id);fn();},ms);timers.add(id);return id;};
 function turn(){return S.current(st);}
 function playerTurn(){const t=turn();return !apoioStep&&!!t&&t.seat.controller==='player';}
 // Posição de um elemento no palco (as vagas dos Líderes ficam dentro do bloco do Líder).
 function stagePos(el){let x=0,y=0;for(let e=el;e&&e!==screen;e=e.offsetParent){x+=e.offsetLeft;y+=e.offsetTop;}return {x,y,w:el.offsetWidth,h:el.offsetHeight};}
 // Faíscas: estrelinhas, lascas e uma onda saindo de um ponto do palco.
 function burst(x,y,{cores=['#fff','#ffd21f'],n=18,forca=120,forma='estrela',onda=true}={}){
  if(calm())return;
  let html=onda?'<b class="sel-onda" style="left:'+x+'px;top:'+y+'px;--c:'+cores[0]+'"></b>':'';
  for(let i=0;i<n;i++){
   const ang=Math.random()*Math.PI*2,dist=forca*(.45+Math.random()*.75);
   const holo=forma==='estrela'&&i%3===0;
   html+='<i class="'+forma+(holo?' holo':'')+'" style="--x:'+x+'px;--y:'+y+'px;--dx:'+Math.round(Math.cos(ang)*dist)+'px;--dy:'+Math.round(Math.sin(ang)*dist-forca*.15)+'px;--r:'+Math.round(Math.random()*540-270)+'deg;--s:'+Math.round(7+Math.random()*12)+'px;--c:'+cores[i%cores.length]+';--d:'+(520+Math.round(Math.random()*480))+'ms"></i>';
  }
  const wrap=document.createElement('span');wrap.innerHTML=html;fx.append(wrap);
  later(()=>wrap.remove(),1200);
 }
 function info(index){
  const c=deck[index],owner=S.statusOf(st,index),chosen=owner?.type==='pick'?apoios[owner.seat.id]:null,apoio=supportInfo(chosen||suggestedSupport(c,startingCards));
  const icon=root.GoghosAbilityIcons?.forCard(c);
  return '<strong>'+(icon?'<img class="sel-skill" src="'+esc(icon)+'" alt="">':'')+'<span>'+esc(c.name)+'</span></strong><em>'+esc([c.role,c.title].filter(Boolean).join(' · '))+'</em>'+
   '<dl><div><dt><img src="assets/icones-v066/coracao.png" alt="">PV</dt><dd>'+c.maxHp+'</dd></div><div><dt><img src="assets/icones-v066/espada.png" alt="">ATQ</dt><dd>'+attackText(c)+'</dd></div>'+
   '<div><dt>VEL</dt><dd>'+(c.speed??'—')+'</dd></div><div><dt><img src="assets/icones-v066/folego.png" alt="">FÔL</dt><dd>'+(c.breath??'—')+'</dd></div></dl>'+
   (c.description?'<p>'+esc(c.description)+'</p>':'')+
   (c.multiplayerOnly?'<p class="sel-info-breve">'+(owner?.type==='soon'?'<b>Em breve</b> · por enquanto só no Multiplayer local (2 Jogadores Coop e VS)':'<b>Multiplayer local</b> · liberado no 2 Jogadores Coop e VS')+'</p>':'')+
   // v1.5.0: sem apoio inicial; o painel não sugere mais carta (o deck já entra na mão da batalha).
   (lockedForPlayer(index)?'<p class="sel-info-bloqueado"><b>Bloqueado</b> na sua coleção'+(root.GoghosConta?.exclusivo?.(c.name)?' · exclusivo do Passe S1 (Premium)':root.GoghosConta?.precoPersonagem(c.name)?' · '+root.GoghosConta.precoPersonagem(c.name).toLocaleString('pt-BR')+' moedas na Loja':'')+'</p>':'');
 }
 function infoBreve(b){
  return '<strong><img class="sel-skill" src="'+esc(b.estrela)+'" alt=""><span>'+esc(b.nome)+'</span></strong><em>'+esc(b.classe+' · '+b.habilidade+' ('+b.habilidadeTipo+')')+'</em>'+
   '<dl><div><dt><img src="assets/icones-v066/coracao.png" alt="">PV</dt><dd>'+b.vida+'</dd></div><div><dt><img src="assets/icones-v066/espada.png" alt="">ATQ</dt><dd>'+b.ataque+'</dd></div>'+
   '<div><dt>VEL</dt><dd>'+b.velocidade+'</dd></div><div><dt><img src="assets/icones-v066/folego.png" alt="">FÔL</dt><dd>'+b.folego+'</dd></div></dl>'+
   '<p>'+esc(b.descricao)+'</p><p class="sel-info-breve"><b>Em breve</b> · ainda não pode ser escolhido</p>';
 }
 // v1.12.0: o Dabby Edy fora do Multiplayer local é EM BREVE (não está à venda), não "bloqueado na coleção".
 function lockedForPlayer(index){const own=ownedByPlayer();return !!own&&!own.has(index)&&!S.GODS.includes(deck[index].name)&&S.statusOf(st,index)?.type!=='soon';}
 // Detalhes do personagem sobre a faixa apontada (ou a selecionada), sem sair da tela.
 function showInfo(index){
  if(breveEl&&!breveEl.matches(':hover,:focus'))breveEl=null;   // a grade some (apoio, pronto) sem o pointerout
  if(breveEl){
   const b=emBreve.find(x=>x.nome===breveEl.dataset.nome);
   if(b&&infoBox.dataset.index!=='breve:'+b.nome){
    infoBox.dataset.index='breve:'+b.nome;infoBox.innerHTML=infoBreve(b);
    const p=stagePos(breveEl);
    infoBox.style.left=Math.max(180,Math.min(1420,p.x+p.w/2))+'px';infoBox.style.top=(p.y-6)+'px';
    infoBox.classList.remove('entra');void infoBox.offsetWidth;infoBox.classList.add('entra');
   }
   if(b){infoBox.hidden=false;return;}
  }
  if(index===null||index===undefined||!picks[index]){infoBox.hidden=true;delete infoBox.dataset.index;return;}
  if(infoBox.dataset.index!==String(index)){
   infoBox.dataset.index=index;infoBox.innerHTML=info(index);
   const p=stagePos(picks[index]);
   infoBox.style.left=Math.max(180,Math.min(1420,p.x+p.w/2))+'px';infoBox.style.top=(p.y-6)+'px';
   infoBox.classList.remove('entra');void infoBox.offsetWidth;infoBox.classList.add('entra');
  }
  infoBox.hidden=false;
 }
 // Balões: cada equipe fala no seu, perto de quem fala (o Líder ou a vaga que acabou de agir). Somem sozinhos.
 function speak(team,speaker,text,announce=speaker+': '+text){
  const box=$('.sel-bubble.'+team);
  box.querySelector('.sel-speaker').textContent=speaker;
  box.querySelector('p').textContent=text;
  const seat=st.seats.find(s=>s.name===speaker)||leaderOf(team);
  // No desafio, Zeneerian fala ao lado da própria carta.
  if(challenge()&&team==='red'){
   const p=stagePos($('.sel-chefe'));
   box.dataset.lado='baixo';box.style.right='';box.style.left=(p.x+p.w*.62)+'px';box.style.top=(p.y+p.h*.12)+'px';
   showBubble(box,Math.max(0,entryUntil-clock()));$('#sel-say').textContent=announce;return;
  }
  const el=slotOf(seat.id)||slotOf(team+'-0'),p=stagePos(el),leader=el.classList.contains('sel-leader-faixa');
  box.dataset.lado=leader?'baixo':'cima';
  // O balão do Líder fica ao lado do nome da equipe (BLUE TEAM é mais largo que RED TEAM), sem cobri-lo.
  const title=stagePos($('.sel-team-name.'+team)),gap=22;
  if(team==='red'){box.style.right='';box.style.left=(leader?Math.max(500,title.x+title.w+gap):p.x+p.w-170)+'px';}
  else{box.style.left='';box.style.right=(leader?Math.max(500,1600-title.x+gap):1600-(p.x+170))+'px';}
  box.style.top=(leader?p.y+p.h+12:p.y-10)+'px';
  showBubble(box,Math.max(0,entryUntil-clock()));
  $('#sel-say').textContent=announce;
 }
 // Durante a montagem da tela, os balões esperam as vagas chegarem.
 function showBubble(box,delay){
  clearTimeout(box._some);box.classList.remove('mostra');
  const show=()=>{void box.offsetWidth;box.classList.add('mostra');box._some=later(()=>box.classList.remove('mostra'),3400);};
  if(delay>0)box._some=later(show,delay);else show();
 }
 // Conteúdo de uma vaga: escolha travada, prévia (o que o bot olha ou o jogador aponta) ou o banido de passagem.
 function fillSlot(box,index){
  const key=index===null||index===undefined?'':String(index);
  if(box.dataset.index===key)return false;
  box.dataset.index=key;
  const content=box.querySelector('.sel-conteudo');
  content.innerHTML=key===''?'':slotContent(deck[index],box.classList.contains('sel-leader-faixa'));
  if(key!==''&&!calm()){content.classList.remove('troca');void content.offsetWidth;content.classList.add('troca');}
  return true;
 }
 function lockSlot(box,index){
  box.classList.remove('just-filled');void box.offsetWidth;box.classList.add('just-filled');
  box.querySelector('.sel-nome').textContent=deck[index].name;
  later(()=>box.classList.remove('just-filled'),1300);
  const p=stagePos(box);
  burst(p.x+p.w*.62,p.y+p.h/2,{cores:box.dataset.team==='red'?['#fff','#ff5a6e','#ffd21f']:['#fff','#6fe8ff','#ffd21f'],n:22,forca:150});
  popCutout(box,index);
 }
 // Quem tem a arte inteira salta da vaga por um instante, com o brilho da equipe, e volta para dentro dela.
 function popCutout(box,index){
  const a=INTEIRAS[deck[index].name],src=a?(a[3]==='espia'?null:a[0]):SALTO_MODOS[deck[index].name];
  if(!src||calm())return;
  const art=stagePos(box.querySelector('.sel-arte')),h=Math.round(art.h*2.35);
  const img=document.createElement('img');
  img.className='sel-salto';img.src=src;img.alt='';img.draggable=false;img.dataset.team=box.dataset.team;
  img.style.cssText='left:'+Math.round(art.x+art.w*.52)+'px;top:'+Math.round(art.y+art.h-h)+'px;height:'+h+'px';
  fx.append(img);
  later(()=>img.remove(),1700);
 }
 function banFlash(box,index){
  if(calm())return;
  box.dataset.ban=index;box.classList.add('ban-flash');
  box.querySelector('.sel-carimbo').textContent='BANNED';
  later(()=>{box.classList.remove('ban-flash');delete box.dataset.ban;box.querySelector('.sel-carimbo').textContent='';render();},1500);
 }
 // O bot da vez passa o olho por alguns personagens antes de travar a escolha.
 function markEye(index){
  if(eyed===index)return;
  picks[eyed]?.classList.remove('is-eyed');
  eyed=index;
  const button=picks[index];
  if(!button)return;
  const t=turn();
  button.dataset.eye=t?t.seat.name:'';
  button.dataset.eyeTeam=t?t.seat.team:'';
  button.classList.add('is-eyed');
  if(t)renderSlots(t);
 }
 function previewIndex(t){
  if(!t)return null;
  const index=t.seat.controller==='bot'?eyed:(inspected??selected);
  // v1.0.1: no Casual, um personagem já escolhido por outro lugar continua disponível para quem joga.
  return index===null||index===undefined||S.statusOf(st,index)&&!S.optionsFor(st,t).includes(index)?null:index;
 }
 // Gema da vaga: vazia (?) até o apoio ser escolhido; pulsa enquanto quem joga escolhe e estoura ao receber o ícone.
 function syncGem(box,id,choosing){
  const gem=box.querySelector('.sel-gema');
  if(!gem)return;
  gem.classList.toggle('escolhendo',!!choosing);
  if(gem.dataset.apoio===(id||''))return;
  gem.dataset.apoio=id||'';
  const img=gem.querySelector('img'),a=id?supportInfo(id):null;
  gem.classList.toggle('vazia',!id);
  if(!a){img.hidden=true;img.removeAttribute('src');return;}
  img.src=a.icon;img.hidden=false;
  if(calm())return;
  gem.classList.remove('nova');void gem.offsetWidth;gem.classList.add('nova');
  later(()=>gem.classList.remove('nova'),900);
  later(()=>{if(!gem.isConnected)return;const p=stagePos(gem);burst(p.x+p.w/2,p.y+p.h/2,{cores:['#fff','#ffd21f','#8ff3ff'],n:12,forca:70});},360);
 }
 // v1.7.0 (pedido do autor): depois de travar o personagem, quem joga monta o deck de apoio desta partida. As 3 cartas do
 // deck da conta já vêm marcadas; dá para trocar uma, duas ou as três por outras da coleção (no máximo 1 Lendária).
 // Sem nada para trocar (a coleção inteira já está no deck), o passo não abre. Os bots usam o deck da própria conta.
 function supportsFor(){return startingCards.filter(a=>!(challenge()&&supportInfo(a.id).effect==='recruit')).map(a=>a.id);}
 function initialDeck(){
  const ok=supportsFor(),out=[];let legend=false;
  for(const card of supportCatalog()){
   if(out.length>=3||!ok.includes(card.id)||out.includes(card.id))continue;
   if(supportInfo(card.id).rarity==='lendario'){if(legend)continue;legend=true;}
   out.push(card.id);
  }
  return out;
 }
 function deckLimit(){return Math.min(3,supportsFor().length);}
 function needsDeckStep(seat){
  if(seat.controller!=='player'||decks[seat.id])return false;
  const ok=supportsFor(),start=initialDeck();
  return ok.some(id=>!start.includes(id));
 }
 function openSupport(seat,index){
  const c=deck[index],solo=st.mode==='solo',inicial=initialDeck(),ok=supportsFor();
  apoioStep={seat,index,inicial,picked:[...inicial]};
  selected=null;hint=null;plan=null;botAt=null;markEye(null);lastTick=null;
  deadline=clock()+supportMs();
  const panel=$('#sel-apoios');
  panel.querySelector('h3').textContent=solo?'Deck de apoio para '+c.name:seat.name+': deck de apoio para '+c.name;
  panel.dataset.team=seat.team;
  for(const b of panel.querySelectorAll('.sel-apoio')){b.hidden=!ok.includes(b.dataset.apoio);b.classList.toggle('is-hint',inicial.includes(b.dataset.apoio));}
  panel.classList.remove('sai');panel.hidden=false;
  if(!calm()){panel.classList.remove('entra');void panel.offsetWidth;panel.classList.add('entra');}
  const leader=leaderOf(seat.team).name;
  speak(seat.team,leader,(solo?'Boa escolha! ':seat.name+', boa escolha! ')+c.name+' no time. Confira as 3 cartas de apoio: troque as que quiser.',
   (solo?'Você escolheu ':seat.name+' escolheu ')+c.name+'. Monte o deck de apoio: as 3 do deck já estão marcadas.');
  som('sel-vez');
  render();
 }
 function toggleSupport(id){
  if(!apoioStep||!supportsFor().includes(id))return false;
  const ap=apoioStep,a=supportInfo(id),limit=deckLimit(),team=ap.seat.team,leader=leaderOf(team).name;
  if(ap.picked.includes(id)){ap.picked=ap.picked.filter(x=>x!==id);som('sel-marcar');render();return true;}
  const legend=a.rarity==='lendario'?ap.picked.find(x=>supportInfo(x).rarity==='lendario'):null;
  if(legend){ap.picked=ap.picked.map(x=>x===legend?id:x);speak(team,leader,'Só 1 Lendária no deck: '+supportInfo(legend).name+' saiu e '+a.name+' entrou.');}
  else if(ap.picked.length>=limit){speak(team,leader,'O deck já tem '+limit+' cartas: clique numa marcada para tirar.');som('sel-marcar');render();return false;}
  else ap.picked.push(id);
  som('sel-marcar');render();
  return true;
 }
 function chooseSupport(how){
  if(!apoioStep)return false;
  const ap=apoioStep,limit=deckLimit(),solo=st.mode==='solo',panel=$('#sel-apoios');
  if(how==='tempo'){
   // Tempo esgotado: completa com as do deck e depois com as outras da coleção (sem passar de 1 Lendária).
   for(const id of [...ap.inicial,...supportsFor()]){
    if(ap.picked.length>=limit)break;
    if(ap.picked.includes(id))continue;
    if(supportInfo(id).rarity==='lendario'&&ap.picked.some(x=>supportInfo(x).rarity==='lendario'))continue;
    ap.picked.push(id);
   }
  }
  if(!ap.picked.length||(how!=='tempo'&&ap.picked.length<limit))return false;
  const {seat}=ap,names=ap.picked.map(id=>supportInfo(id).name);
  decks[seat.id]=[...ap.picked];apoioStep=null;
  if(!calm()){const first=panel.querySelector('.sel-apoio[data-apoio="'+ap.picked[0]+'"]');if(first)flySupport(first,seat.id,supportInfo(ap.picked[0]));}
  panel.classList.add('sai');
  later(()=>{if(!apoioStep){panel.hidden=true;panel.classList.remove('sai','entra');}},calm()?0:320);
  const leader=leaderOf(seat.team).name,lista=names.join(', ');
  speak(seat.team,leader,how==='tempo'?'Tempo esgotado! Vamos com '+lista+'.':'Deck pronto: '+lista+'!',
   (how==='tempo'?'Tempo esgotado! ':'')+(solo?'Seu deck de apoio: ':'Deck de apoio de '+seat.name+': ')+lista+'.');
  som('sel-escolher',{equipe:seat.team});
  startStep();
  return true;
 }
 // A carta escolhida voa até a gema da vaga.
 function flySupport(card,seatId,a){
  const from=stagePos(card),gem=slotOf(seatId)?.querySelector('.sel-gema');
  if(!gem)return;
  const to=stagePos(gem),img=document.createElement('img');
  img.className='sel-apoio-voo';img.src=a.icon;img.alt='';img.draggable=false;
  img.style.cssText='left:'+Math.round(from.x+from.w/2-40)+'px;top:'+Math.round(from.y+from.h/2-40)+'px';
  fx.append(img);
  img.animate([{transform:'translate(0,0) scale(1.4) rotate(0deg)',opacity:1},{transform:'translate('+Math.round((to.x+to.w/2)-(from.x+from.w/2))*.5+'px,'+(Math.round((to.y+to.h/2)-(from.y+from.h/2))*.5-90)+'px) scale(1.1) rotate(200deg)',opacity:1,offset:.55},
   {transform:'translate('+Math.round((to.x+to.w/2)-(from.x+from.w/2))+'px,'+Math.round((to.y+to.h/2)-(from.y+from.h/2))+'px) scale(.8) rotate(360deg)',opacity:.9}],{duration:420,easing:'cubic-bezier(.3,.1,.3,1)',fill:'forwards'});
  later(()=>img.remove(),460);
 }
 function renderSlots(t){
  for(const box of slots){
   const id=box.dataset.seat,index=st.picks[id],seat=S.seatIn(st,id),current=!!t&&t.seat.id===id;
   // Vagas fora do modo (blue-4 fora do desafio; as vermelhas no desafio, onde fica a carta de Zeneerian) somem.
   const off=!seat||!!seat.boss;
   if(box.hidden!==off)box.hidden=off;
   if(off)continue;
   const flashing=box.classList.contains('ban-flash');
   let show=null,mode='';
   if(index!==undefined){show=index;mode='pick';}
   else if(flashing){show=Number(box.dataset.ban);mode='ban';}
   else if(current){show=previewIndex(t);mode=show===null?'':t.type==='ban'?'ban-preview':'preview';}
   const was=box.classList.contains('filled');
   fillSlot(box,show);
   box.classList.toggle('filled',mode==='pick');
   syncGem(box,mode==='pick'?apoios[id]||null:null,mode==='pick'&&apoioStep?.seat.id===id);
   box.classList.toggle('is-preview',mode==='preview'||mode==='ban-preview');
   box.classList.toggle('is-ban-preview',mode==='ban-preview');
   if(mode==='pick'&&!was)lockSlot(box,index);
   box.classList.toggle('is-current',current);
   box.classList.toggle('is-player',seat.controller==='player');
   if(seat.human)box.dataset.human=seat.human;else delete box.dataset.human;
   const nameTag=box.querySelector('.sel-seat-name');
   nameTag.textContent=seat.name;
   const balance=trophies.get(seat.human===1?'player':seat.botId);
   if(balance!==undefined||seat.human===2)nameTag.dataset.trofeus=balance===undefined?'—':String(balance);
   else delete nameTag.dataset.trofeus;
   const ordem=S.position(st,id,'pick')??'',chip=box.querySelector('.sel-ordem');
   if(chip.textContent!==String(ordem))chip.textContent=ordem;
   box.dataset.ordem=ordem;
   box.setAttribute('aria-label',seat.name+(balance===undefined?'':', '+balance+' troféus')+(seat.leader?', Líder':'')+', escolhe em '+ordem+'º: '+(index===undefined?'aguardando escolha':deck[index].name));
  }
 }
 function render(){
  const t=turn(),ap=apoioStep;
  screen.dataset.phase=ap?'apoio':t?t.type:'done';
  screen.dataset.actor=ap?'player':t?t.seat.controller:'';
  screen.dataset.team=ap?ap.seat.team:t?t.seat.team:'';
  screen.classList.toggle('sel-ready',!t&&!ap);
  screen.classList.toggle('sel-apoio-vez',!!ap);
  screen.dataset.human=(ap?ap.seat.human:t?.seat.human)||'';screen.dataset.modo=st.mode;screen.classList.toggle('sel-sem-bans',!!st.semBanimentos);
  const desafio=challenge();
  if(screen.classList.contains('sel-desafio')!==desafio){screen.classList.toggle('sel-desafio',desafio);placeSlots();}
  const title=$('#sel-title'),heading=ap?(st.mode==='solo'?'SEU DECK DE APOIO!':'DECK DO '+ap.seat.name.toUpperCase()+'!'):!t?(desafio?'EQUIPE PRONTA!':'EQUIPES PRONTAS!'):t.seat.controller==='player'?(st.mode==='solo'||desafio?'SUA VEZ!':(/^jogador\b/i.test(t.seat.name)?'VEZ DO ':'VEZ DE ')+t.seat.name.toUpperCase()+'!'):'VEZ DE '+t.seat.name.toUpperCase();
  if(title.textContent!==heading){
   title.textContent=heading;
   if(!calm())title.animate([{transform:'translateY(14px) scale(.8)',opacity:0},{transform:'scale(1.08)',opacity:1,offset:.65},{transform:'none'}],{duration:420,easing:'ease-out'});
  }
  const who=st.mode==='solo'||desafio?'':t?.seat.name+': ';
  const filaTag=desafio?'DESAFIO · ':st.fila==='ranked'?'RANKED · ':'CASUAL · ';
  $('#sel-phase').textContent=ap?'CARTAS DE APOIO '+ap.picked.length+'/'+deckLimit()+' · '+(st.mode==='solo'?'':ap.seat.name+': ')+'clique para tirar ou pôr':!t?(desafio?'5 CONTRA ZENEERIAN':filaTag+'TUDO PRONTO'):filaTag+(t.type==='ban'?'BANIMENTO DO LÍDER ':'ESCOLHA ')+t.number+'/'+t.total+(t.seat.controller==='player'?' · '+who+(t.type==='ban'?'clique em quem banir':'clique em quem jogar'):'');
  const choices=playerTurn()?new Set(S.optionsFor(st,t)):new Set();
  picks.forEach((button,index)=>{
   const status=S.statusOf(st,index),c=deck[index],locked=lockedForPlayer(index),can=choices.has(index);
   button.dataset.status=status?status.type:'';
   button.classList.toggle('is-selected',selected===index);
   button.classList.toggle('is-selectable',can);
   button.classList.toggle('is-locked',locked&&!status);
   button.classList.toggle('is-hint',playerTurn()&&hint===index&&selected!==index&&can);
   button.setAttribute('aria-pressed',String(selected===index));
   button.querySelector('.sel-stamp').textContent=status?(status.type==='boss'?'CHEFE':status.type==='god'?'DEUS':status.type==='soon'?'EM BREVE':status.type==='ban'?'BANNED':'ESCOLHIDO'):locked?'BLOQUEADO':'';
   button.querySelector('.sel-owner').textContent=status?(status.type==='boss'?'desafio':status.type==='god'?'3 fragmentos':status.type==='soon'?'2 Jogadores':status.seat.name):locked?(root.GoghosConta?.exclusivo?.(c.name)?'Passe S1':'na Loja'):'';
   button.dataset.team=status?status.seat.team:'';
   button.setAttribute('aria-label',c.name+(status?(status.type==='boss'?', chefe do desafio: você enfrenta este personagem':status.type==='god'?', deus: só entra na batalha com os 3 Fragmentos Primordiais':status.type==='soon'?', em breve: por enquanto só no Multiplayer local (2 Jogadores Coop e VS)':(status.type==='ban'?', banido por ':', escolhido por ')+status.seat.name):locked?', bloqueado na sua coleção':', disponível')+(can&&status?', ainda pode ser escolhido por você':'')+(selected===index?', selecionado':'')+(playerTurn()&&hint===index&&can?', sugerido pelo Líder':''));
  });
  renderSlots(ap?{seat:ap.seat,type:'apoio'}:t);
  for(const b of screen.querySelectorAll('.sel-apoio')){
   const at=ap?ap.picked.indexOf(b.dataset.apoio):-1,on=at>=0;
   b.classList.toggle('is-selected',on);b.setAttribute('aria-pressed',String(on));
   const n=b.querySelector('.sel-apoio-ordem');if(n&&n.textContent!==(on?String(at+1):''))n.textContent=on?String(at+1):'';
  }
  // O relógio fica ao lado da vaga da vez (por fora); com as equipes prontas, junto do botão de iniciar.
  const home=ap?slotOf(ap.seat.id):t?slotOf(t.seat.id):screen;
  if(timerBox.parentElement!==home)home.append(timerBox);
  const confirm=$('#sel-confirm');
  if(ap){
   showInfo(null);
   const falta=deckLimit()-ap.picked.length;
   confirm.hidden=false;confirm.disabled=falta>0;
   confirm.textContent=falta>0?'Falta'+(falta===1?' 1 carta':'m '+falta+' cartas'):'Confirmar deck';
  }else if(!t){
   showInfo(null);
   confirm.hidden=false;confirm.textContent=desafio?'Enfrentar '+S.challengeOf(st).boss:'Iniciar batalha';confirm.disabled=false;confirm.removeAttribute('aria-label');
  }else{
   showInfo(inspected??(playerTurn()?selected:null));
   if(playerTurn()){
    confirm.hidden=selected===null;confirm.disabled=selected===null;
    confirm.textContent=selected===null?'':(t.type==='ban'?'Banir ':'Escolher ')+deck[selected].name;
   }else confirm.hidden=true;
  }
  updateTimer();
 }
 function updateTimer(){
  const left=Math.max(0,Math.ceil((deadline-clock())/1000));
  const time=$('#sel-time');
  if(time.textContent!==left+'s')time.textContent=left+'s';
  const hurry=left<=5&&!waiting;
  screen.classList.toggle('sel-hurry',hurry);
  if(hurry&&(playerTurn()||apoioStep)&&lastTick!==left){lastTick=left;som('sel-tique',{resta:left});}
 }
 function startStep(){
  const t=turn(),now=clock();
  selected=null;hint=null;plan=null;markEye(null);lastTick=null;
  deadline=now+turnMs();
  botAt=t&&t.seat.controller==='bot'?now+thinkMs():null;
  if(t&&t.seat.controller==='bot'){
   // A escolha do bot é decidida no início da vez; os outros dois olhares são despistes entre os mais fortes.
   const final=S.botChoice(st);
   const pool=S.optionsFor(st).filter(i=>i!==final).sort((a,b)=>st.power[b]-st.power[a]).slice(0,10);
   const decoy=()=>pool.length?pool.splice(Math.floor(Math.random()*pool.length),1)[0]:final;
   plan={final,hops:[decoy(),decoy(),final],from:now,to:botAt};
   markEye(plan.hops[0]);
  }
  if(t&&t.seat.controller==='player'){
   hint=S.botChoice(st);
   if(t.type==='pick'&&t.seat.human!==2&&requested>=0&&S.optionsFor(st,t).includes(requested))selected=requested;
   const team=t.seat.team,leader=voice(team),name=deck[hint].name,call=st.mode==='solo'?'Sua vez!':t.seat.name+', sua vez!';
   if(challenge())speak(team,leader,'Escolha '+t.number+' de '+t.total+'. Que tal '+name+'?','Escolha o personagem '+t.number+' de '+t.total+' para enfrentar '+S.challengeOf(st).boss+'. Sugestão: '+name+'.');
   else speak(team,leader,t.type==='ban'?call+' Sugiro banir '+name+'.':call+' Que tal '+name+'?',
    (st.mode==='solo'?'Sua vez':t.seat.name)+(t.type==='ban'?': escolha quem banir.':': escolha seu personagem.')+' '+leader+' sugere '+name+'.');
   som('sel-vez');
  }
  if(!t&&challenge()){
   const boss=S.challengeOf(st).boss;
   speak('red',boss,'Cinco contra um? Venham.');
   speak('blue',voice('blue'),'Equipe pronta! Boa sorte!','Equipe pronta! Clique em Enfrentar '+boss+'.');
  }else if(!t){
   speak('red',leaderOf('red').name,'Vamos ver quem vence!');
   speak('blue',leaderOf('blue').name,'Equipes prontas! Boa sorte!','Equipes prontas! Clique em Iniciar batalha.');
   som('sel-pronto');
   const vs=stagePos($('.sel-vs'));
   burst(vs.x+vs.w/2,vs.y+vs.h/2,{cores:['#ff5a6e','#6fe8ff','#ffd21f','#fff'],n:34,forca:230});
  }
  // Troca de vez: um brilho na vaga que vai agir.
  const key=t?t.index+':'+t.seat.id:'fim';
  if(key!==lastTurnKey){lastTurnKey=key;if(t){const box=slotOf(t.seat.id);box.classList.remove('vez-entra');void box.offsetWidth;box.classList.add('vez-entra');}}
  render();
  if(!t)$('#sel-confirm').focus({preventScroll:true});
 }
 function perform(index,how){
  const t=turn();
  if(!t||!S.act(st,t.seat.id,index,how))return false;
  const name=deck[index].name,team=t.seat.controller==='player'?t.seat.team:'blue',leader=voice(team);
  // Apoio inicial (v0.97.0): o bot leva o dele na hora; com o tempo esgotado, quem joga leva o sugerido; senão escolhe.
  // No desafio não há apoio inicial: as cartas chegam só do monte durante a batalha.
  // v1.5.0 (pedido do autor): ninguém escolhe apoio na seleção. As 3 cartas do deck já entram na mão de apoios da batalha,
  // descarregadas; o passo do apoio inicial e a gema da vaga saíram.
  const desafio=challenge(),picked=t.type==='pick',opensSupport=picked&&how!=='tempo'&&needsDeckStep(t.seat);
  const extra=picked&&how==='tempo'&&apoios[t.seat.id]?' Apoio: '+supportInfo(apoios[t.seat.id]).name+'.':'';
  if(desafio){const left=st.order.length-st.step;speak('blue',leader,(how==='tempo'?'Tempo esgotado! '+name+' foi escolhido para você.':name+' no time!')+(left?' Faltam '+left+'.':''),
   (how==='tempo'?'Tempo esgotado! '+name+' foi escolhido automaticamente.':'Você escolheu '+name+'.')+(left?' Faltam '+left+' personagens.':''));}
  else if(how==='tempo'&&t.seat.controller==='player'&&st.mode!=='solo')speak(team,leader,'Tempo esgotado! '+name+(t.type==='ban'?' foi banido':' foi escolhido')+' para '+t.seat.name+'.'+extra);
  else if(how==='tempo')speak('blue',leader,'Tempo esgotado! '+name+(t.type==='ban'?' foi banido':' foi escolhido')+' para você.'+extra,'Tempo esgotado! '+name+(t.type==='ban'?' foi banido':' foi escolhido')+' automaticamente.'+extra);
  else if(opensSupport){}
  else if(t.seat.controller==='player')speak(team,leader,t.type==='ban'?'Boa! '+name+' está fora.':'Boa escolha! '+name+' no time.',(st.mode==='solo'?(t.type==='ban'?'Você baniu ':'Você escolheu '):t.seat.name+(t.type==='ban'?' baniu ':' escolheu '))+name+'.');
  else speak(t.seat.team,t.seat.name,line(t.type,name),t.seat.name+(t.type==='ban'?' baniu ':' escolheu ')+name+'.');
  const tile=picks[index];
  tile.classList.remove('just-locked');void tile.offsetWidth;tile.classList.add('just-locked');
  later(()=>tile.classList.remove('just-locked'),900);
  const p=stagePos(tile);
  if(t.type==='ban'){
   som('sel-banir');
   burst(p.x+p.w*.55,p.y+p.h*.5,{cores:['#ff2a43','#ff8a9a','#3a0008'],n:16,forca:90,forma:'lasca'});
   banFlash(slotOf(t.seat.id),index);
  }else{
   som('sel-escolher',{equipe:t.seat.team});
   burst(p.x+p.w*.55,p.y+p.h*.5,{cores:['#fff','#ffd21f'],n:10,forca:70,onda:false});
  }
  inspected=null;
  if(opensSupport)openSupport(t.seat,index);else startStep();
  return true;
 }
 function begin(){
  if(finished||turn()||apoioStep)return;
  const result=S.lineups(st);
  // Ranked confirmado de novo na hora de começar (a conta pode ter mudado em outra aba).
  if(st.fila==='ranked'&&!rankedOk()){speak('blue',leaderOf('blue').name,'O Ranked está bloqueado nesta conta.');return;}
  finished=true;
  // v1.0.0: cartas de apoio de cada equipe e de cada lugar. v1.3.0: só as do deck (3 cartas escolhidas no DECK, no máximo
  // 1 Lendária). A equipe de quem joga usa o deck da conta; uma equipe só de bots usa o deck do Líder dela.
  // v1.7.0: a equipe de quem joga usa o deck montado depois do personagem (sem o passo, o deck da conta).
  // v1.7.1: cada bot (aliado ou adversário) leva o deck da conta dele (apoiosLiberados[lugar]) numa mão própria.
  const own=supportCatalog().map(card=>card.id),seatsSupports={human:own},pools={blue:[],red:[]},recrutaveis={};
  for(const seat of st.seats){
   if(seat.controller==='bot'&&seat.botId){const col=root.GoghosPlacar?.collectionOf?.(seat.botId);seatsSupports[seat.id]=col?.deck||col?.supports||own;}
   // v1.11.1: com duas pessoas (Multiplayer local), cada uma leva o deck que montou; no Coop vira a mão própria dela.
   else if(seat.controller==='player'&&st.mode!=='solo')seatsSupports[seat.id]=[...(decks[seat.id]||own)];
  }
  for(const team of ['blue','red']){
   const members=st.seats.filter(seat=>seat.team===team),lider=members.find(seat=>seat.leader&&seatsSupports[seat.id])||members.find(seat=>seatsSupports[seat.id]);
   const humano=members.find(seat=>seat.controller==='player'&&decks[seat.id])||members.find(seat=>seat.controller==='player');
   pools[team]=humano?[...(decks[humano.id]||own)]:[...(lider?seatsSupports[lider.id]:own)];
   // v1.7.0: o Recruta só traz personagens liberados de quem é dono do deck da equipe (a conta de quem joga ou o Líder bot).
   const dono=humano||members.find(seat=>seat.leader)||members[0],col=dono&&st.colecoes?.[dono.id];
   if(Array.isArray(col))recrutaveis[team]=[...col];
   // v1.7.1: cada bot tem a própria mão de apoios; o Recruta dele traz só personagens da coleção dele.
   for(const seat of members)if(seat.controller==='bot'&&Array.isArray(st.colecoes?.[seat.id]))recrutaveis[seat.id]=[...st.colecoes[seat.id]];
  }
  result.apoiosPorEquipe=pools;result.apoiosLiberados=seatsSupports;if(Object.keys(recrutaveis).length)result.recrutaveis=recrutaveis;
  // v1.8.0: cartas ULTRA de cada lugar, só as que valem (carta e personagem na coleção). Quem joga usa a conta deste
  // aparelho; cada bot, a dele. Sem contas (testes antigos), o motor libera o Modo ULTRA como antes.
  if(Conta&&options.colecoes!==false){
   const ultras={};
   for(const seat of st.seats){
    if(seat.controller==='player')ultras[seat.id]=[...(Conta.ultrasLiberadas?.()||[])];
    else if(seat.botId)ultras[seat.id]=[...(root.GoghosPlacar?.collectionOf?.(seat.botId)?.ultras||[])];
   }
   result.ultras=ultras;
  }
  // onStart pode devolver uma promessa (fade para a recarga); a seleção fica na tela até ela terminar.
  Promise.resolve(options.onStart?.({...result,modo:st.mode,apoios:{...apoios},draft:{bans:st.bans.map(b=>({seat:b.seat,name:deck[b.index].name,index:b.index})),history:st.history.map(h=>({...h}))}}))
   .then(ok=>{if(ok===false){finished=false;return;}if(active===ctl)close();},error=>{finished=false;console.error('Início da batalha',error);});
 }
 function tick(){
  const now=clock(),dt=now-last;last=now;
  if(waiting)return;
  if(document.hidden){deadline+=dt;if(botAt!==null){botAt+=dt;plan.from+=dt;plan.to+=dt;}return;}
  if(apoioStep){if(now>=deadline)chooseSupport('tempo');else updateTimer();return;}
  const t=turn();
  if(!t){if(now>=deadline)begin();else updateTimer();return;}
  if(plan){
   if(now>=plan.to){perform(plan.final,'bot');return;}
   const progress=(now-plan.from)/Math.max(1,plan.to-plan.from);
   markEye(plan.hops[progress<.38?0:progress<.72?1:2]);
  }
  if(now>=deadline){perform(S.autoChoice(st),'tempo');return;}
  updateTimer();
 }
 screen.addEventListener('click',event=>{
  const mode=event.target.closest('.sel-modo [data-modo]');
  if(mode){chooseMode(mode.dataset.modo);return;}
  const card=event.target.closest('.sel-apoio');
  if(card){
   if(!apoioStep)return;
   toggleSupport(card.dataset.apoio);return;
  }
  const button=event.target.closest('.sel-pick');
  if(!button)return;
  const index=Number(button.dataset.index);
  if(playerTurn()&&S.statusOf(st,index)?.type==='soon'){inspected=index;speak(turn().seat.team,voice(turn().seat.team),deck[index].name+' chega em breve! Por enquanto, só no Multiplayer local (2 Jogadores).');render();return;}
  if(playerTurn()&&lockedForPlayer(index)){inspected=index;speak(turn().seat.team,voice(turn().seat.team),deck[index].name+(root.GoghosConta?.exclusivo?.(deck[index].name)?' é exclusiva do Passe S1! Libere no Passe Premium do menu.':' está bloqueado na sua coleção. Libere na Loja do menu!'));som('sel-marcar');render();return;}
  if(!playerTurn()||!S.optionsFor(st).includes(index)){inspected=index;render();return;}
  if(selected===index){perform(index,'jogador');return;}
  selected=index;inspected=null;som('sel-marcar');render();
 });
 $('#sel-confirm').addEventListener('click',()=>{if(apoioStep){chooseSupport('jogador');return;}if(!turn())begin();else if(playerTurn()&&selected!==null)perform(selected,'jogador');});
 const look=event=>{const button=event.target.closest?.('.sel-pick');if(!button)return;const index=Number(button.dataset.index);if(inspected===index)return;inspected=index;if(playerTurn()&&S.optionsFor(st).includes(index))som('sel-passar');render();};
 const unlook=event=>{const button=event.target.closest?.('.sel-pick');if(!button||button.contains(event.relatedTarget))return;inspected=null;render();};
 const grid=$('.sel-grid');
 grid.addEventListener('pointerover',look);grid.addEventListener('focusin',look);
 grid.addEventListener('pointerout',unlook);grid.addEventListener('focusout',unlook);
 // v1.10.0: a faixa Em breve mostra a ficha do personagem anunciado ao apontar (ou com o foco), sem ser escolha.
 const olhaBreve=event=>{const tile=event.target.closest?.('.sel-breve');if(!tile||breveEl===tile)return;breveEl=tile;render();};
 const largaBreve=event=>{const tile=event.target.closest?.('.sel-breve');if(!tile||tile.contains(event.relatedTarget))return;breveEl=null;render();};
 grid.addEventListener('pointerover',olhaBreve);grid.addEventListener('focusin',olhaBreve);
 grid.addEventListener('pointerout',largaBreve);grid.addEventListener('focusout',largaBreve);
 // Setas percorrem a grade; a largura da fileira vem do layout (11 por fileira desde a v0.95.0).
 grid.addEventListener('keydown',event=>{
  const perRow=picks.filter(p=>p.offsetTop===picks[0].offsetTop).length||GRID_COLS;
  const step={ArrowRight:1,ArrowLeft:-1,ArrowDown:perRow,ArrowUp:-perRow}[event.key],from=picks.indexOf(event.target.closest('.sel-pick'));
  if(!step||from<0)return;
  const to=from+step;
  if(to<0||to>=picks.length)return;
  event.preventDefault();picks[to].focus();
 });
 // Chão xadrez: pintado num canvas pequeno e ampliado em pixels; anda devagar (parado com movimento reduzido).
 const paint=floorPainter($('.sel-chao'));
 let floorFrame=0,floorLast=0;
 const floor=now=>{
  floorFrame=requestAnimationFrame(floor);
  if(document.hidden||now-floorLast<50)return;
  floorLast=now;paint(calm()?0:now/1000);
 };
 paint(0);if(!calm())floorFrame=requestAnimationFrame(floor);
 const timer=setInterval(tick,100);
 ctl.close=()=>{clearInterval(timer);cancelAnimationFrame(floorFrame);for(const id of timers)clearTimeout(id);timers.clear();screen.remove();};
 ctl.snapshot=()=>({...JSON.parse(JSON.stringify(st)),turn:turn(),selected,hint,eyed,remainingMs:Math.max(0,deadline-clock()),apoios:{...apoios},decks:JSON.parse(JSON.stringify(decks)),
  apoio:apoioStep?{seat:apoioStep.seat.id,human:apoioStep.seat.human||1,index:apoioStep.index,inicial:[...apoioStep.inicial],picked:[...apoioStep.picked],limite:deckLimit()}:null});
 active=ctl;
 // Abertura: quem começa (sorteado) e em que lugar cada pessoa escolhe.
 function speakOrder(prefix={}){
  const first=S.current(st);if(!first)return;
  if(challenge()){
   const boss=S.challengeOf(st).boss;
   speak('red',boss,'Cinco contra um? Escolham bem.');
   speak('blue',voice('blue'),'Escolha 5 personagens para enfrentar '+boss+'! '+Math.round(S.TURN_MS/1000)+' s por escolha.',
    'Desafio: escolha 5 personagens para enfrentar '+boss+' sozinho. Sem banimentos; '+Math.round(S.TURN_MS/1000)+' segundos por escolha.');
   return;
  }
  const team=first.seat.team,leader=leaderOf(team),solo=st.mode==='solo',humans=st.seats.filter(seat=>seat.controller==='player').sort((a,b)=>a.human-b.human);
  const self=first.seat.id===leader.id,firstName=first.seat.controller==='player'&&solo?'você':first.seat.name;
  const start=semBans?'Casual, sem banimentos: '+(self?'eu escolho':firstName.replace(/^v/,'V')+' escolhe')+' primeiro!':'Ranked! '+(self?'Eu começo':firstName.replace(/^v/,'V')+' começa')+' banindo!';
  const places=solo?'você escolhe em '+S.position(st,humans[0].id)+'º.':humans[0].name+' escolhe em '+S.position(st,humans[0].id)+'º'+humans.slice(1).map(seat=>' e '+seat.name+' em '+S.position(st,seat.id)+'º').join('')+'.';
  const lines={red:prefix.red||'',blue:prefix.blue||''};
  lines[team]=(lines[team]?lines[team]+' ':'')+start;
  lines.blue=(lines.blue?lines.blue+' ':'')+'Ordem sorteada: '+places;
  if(!lines.red)lines.red='Ordem sorteada: a equipe azul começa!';
  speak('red',leaderOf('red').name,lines.red);
  speak('blue',leaderOf('blue').name,lines.blue+' '+Math.round(S.TURN_MS/1000)+' s por vez.',(semBans?'Casual: a seleção começou sem banimentos.':'Ranked: a seleção começou! Os dois Líderes banem 2 personagens cada e depois todos escolhem.')+' Ordem sorteada: '+firstName+(semBans?' escolhe':' bane')+' primeiro; '+places);
 }
 speakOrder();
 // Com aguardar (fim do fade da recarga) ou com a pergunta do modo, a tela aparece parada e o relógio só começa depois.
 // A montagem (logo, Líderes, vagas, VS e grade entrando) toca quando a seleção começa de fato.
 let modeChosen=!askMode,faded=!options.aguardar,drawn=null;
 function enter(){
  screen.classList.remove('sel-espera');
  if(calm())return;
  screen.classList.remove('sel-entra');void screen.offsetWidth;screen.classList.add('sel-entra');
  later(()=>screen.classList.remove('sel-entra'),2600);
  entryUntil=clock()+1150;
  for(const box of screen.querySelectorAll('.sel-bubble.mostra'))showBubble(box,1150);
 }
 function go(){
  if(active!==ctl||!modeChosen||!faded||!waiting)return;
  waiting=false;last=clock();enter();
  // v0.99.0: quem já agiu enquanto a recarga terminava de sumir (o modo escolhido antes do fim do fade) não perde o que
  // fez. O apoio aberto segue aberto com o relógio cheio e a marcação na grade continua marcada.
  if(apoioStep){deadline=clock()+supportMs();render();return;}
  const kept=selected;
  startStep();
  if(kept!==null&&playerTurn()&&S.optionsFor(st).includes(kept)){selected=kept;render();}
 }
 function chooseMode(mode){
  // Também aceita trocar o modo antes da primeira ação da seleção (usado pelos testes e pelo endereço da página).
  if((modeChosen&&st.step>0)||!S.isMode(mode))return;
  const running=modeChosen&&!waiting;
  // v1.0.0: a fila escolhida na tela de modos. Ranked só com os requisitos e só no 1 Jogador (v1.11.0; antes também no Coop).
  const pedida=root.GoghosModos?.fila?.(screen)||fila;
  if(pedida==='ranked'&&!rankedOk()){root.GoghosModos?.recusarRanked?.(screen);return;}
  fila=pedida==='ranked'&&S.rankedModes.includes(mode)?'ranked':'casual';semBans=fila!=='ranked';
  // Mesma ordem sorteada na abertura (as vagas já estão montadas nessa ordem).
  // O desafio tem a própria ordem (as 5 escolhas de quem joga); a ordem sorteada fica guardada para os outros modos.
  drawn=drawn||(S.challengeOf(st)?null:st.order);
  st=S.create(deck,createOptions({mode,fila,order:drawn||undefined}));ctl.state=st;modeChosen=true;placeSlots();
  if(running){root.GoghosModos.sair(screen);startStep();return;}
  root.GoghosModos.sair(screen);
  speakOrder({blue:mode==='mesmo'?root.GoghosPlacar.playerName(1,true)+' e Jogador 2 no nosso time!':mode==='separados'?root.GoghosPlacar.playerName(1,true)+' com a gente!':'',red:mode==='separados'?'Jogador 2 joga com a gente!':''});
  if(challenge())som('sel-vez');
  deadline=clock()+turnMs();render();go();
 }
 ctl.chooseMode=chooseMode;
 // Posição das vagas em V: a ordem de escolha dos outros modos ou as cinco vagas do desafio (Líder + quatro menores).
 function placeSlots(){
  const desafio=challenge();
  screen.classList.toggle('sel-desafio',desafio);
  // A vaga blue-4 (o 5º personagem) só existe no desafio.
  let fifth=slotOf('blue-4');
  if(desafio&&!fifth){$('.sel-row.blue').insertAdjacentHTML('beforeend',slot('blue-4',false,DESAFIO_POS[3],4));fifth=slotOf('blue-4');slots.push(fifth);}
  else if(!desafio&&fifth){fifth.remove();slots.splice(slots.indexOf(fifth),1);}
  const blue=desafio?['blue-1','blue-2','blue-3','blue-4']:rowSeats('blue'),red=rowSeats('red');
  for(const [team,list] of [['blue',blue],['red',red]])list.forEach((id,i)=>{
   const box=slotOf(id),pos=desafio&&team==='blue'?DESAFIO_POS[i]:V_POS[team][i];
   if(!box||!pos)return;
   box.style.left=pos[0]+'px';box.style.top=pos[1]+'px';box.style.setProperty('--o',String(i+1));
  });
 }
 placeSlots();
 if(waiting){
  deadline=clock()+turnMs();render();
  if(askMode){screen.classList.remove('sel-espera');screen.querySelector('.sel-modo [data-modo]')?.focus({preventScroll:true});}
  Promise.resolve(options.aguardar).catch(()=>{}).then(()=>{faded=true;go();});
 }else{enter();startStep();}
 return ctl;
}
function close(){if(active){const ctl=active;active=null;ctl.close();}}
root.GoghosSelecaoTela=Object.freeze({open,close,isOpen:()=>!!active,faceArt,wholeArt,slotContent,suggestedSupport,botSupport,supportCatalog,snapshot:()=>active?.snapshot()||null,escolherModo:m=>active?.chooseMode?.(m)});
})(globalThis);
