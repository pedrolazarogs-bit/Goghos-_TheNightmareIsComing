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
const SLOT_ASPECT=1.44,LEADER_ASPECT=2.1;
const GRID_COLS=11;
// Recortes da arte em cada vaga: faixa da fila (2048 × 2048), carta virgem (960 × 1280) ou carta antiga (1536 × 2048).
const ART=Object.freeze({
 faixa:{w:2048,h:2048,x:900,cw:1060,y:300},
 virgem:{w:960,h:1280,x:318,cw:444,y:236},
 antiga:{w:1536,h:2048,x:540,cw:680,y:330}
});
// Ajuste vertical do recorte (em pixels da imagem) para quem tem o rosto mais alto ou mais baixo.
const ART_Y=Object.freeze({Nully:{faixa:150},Sheriff:{faixa:330},Penxy:{faixa:520},Barn:{faixa:330},Zuri:{faixa:260},Unicorn:{faixa:260},Fonior:{faixa:330},Jonh:{faixa:300},Mike:{faixa:300},'Z-Zus':{faixa:360},Chama:{faixa:360}});
const isFaixa=src=>/turn-order-v050\//.test(src||'');
function artOf(c,aspect){
 let kind=null,src=null;
 if(isFaixa(c.queueArt)){kind='faixa';src=c.queueArt;}
 else if(c.face){kind='virgem';src=c.face;}
 else if(c.image){kind=/characters-v047\//.test(c.image)?'antiga':'virgem';src=c.image;}
 if(!kind)return null;
 const a=ART[kind],ch=Math.min(a.h,Math.round(a.cw/aspect));
 const y=Math.max(0,Math.min(a.h-ch,ART_Y[c.name]?.[kind]??a.y));
 const pct=v=>(+v.toFixed(2))+'%';
 return {kind,src,size:pct(a.w/a.cw*100),x:pct(a.x/(a.w-a.cw)*100),y:pct(y/(a.h-ch)*100)};
}
const bg=a=>'background-image:url(\''+esc(a.src)+'\');background-size:'+a.size+' auto;background-position:'+a.x+' '+a.y;
// Faixa da grade: a da fila quando existe; senão uma faixa montada no mesmo formato (fundo da classe, estrela da
// habilidade à esquerda, a arte da carta à direita e o nome embaixo).
const ROLE_COLORS=Object.freeze({Fighter:['#fff1a6','#ff9ec8','#8fb8ff'],Assassin:['#ff2a5f','#b81f78','#5b2a9e'],Suporte:['#fffbe8','#ffe6a3','#f0c0ff'],
 Mago:['#6f2cff','#c14dff','#ff7ad9'],Destroyer:['#ffc061','#ff5f3a','#c2185b'],Tank:['#86f5d6','#3fa9ff','#3949ab']});
function figureFor(c){
 if(isFaixa(c.queueArt))return '<img class="sel-art" src="'+esc(c.queueArt)+'" alt="" draggable="false">';
 const a=artOf(c,0.9),icon=root.GoghosAbilityIcons?.forCard(c),cor=ROLE_COLORS[c.role]||ROLE_COLORS.Fighter;
 return '<span class="sel-gerada" style="--g1:'+cor[0]+';--g2:'+cor[1]+';--g3:'+cor[2]+'"><span class="sel-gen-fundo">'+
  (a?'<span class="sel-gen-arte" style="'+bg(a)+'"></span>':'')+'</span>'+
  (icon?'<img class="sel-gen-estrela" src="'+esc(icon)+'" alt="" draggable="false">':'')+'</span><b class="sel-name">'+esc(c.name.toUpperCase())+'</b>';
}
// Apoio parceiro (v0.96.0): a gema da referência é o ícone de uma carta de apoio. Os três da referência seguem a arte
// (Sam com Brisa, Sheriff com Escudo Volátil, Nully com Na Moleira); os outros, pela classe, entre os apoios que já
// funcionam na batalha. É uma sugestão mostrada na seleção: os apoios continuam saindo do monte durante a partida.
const APOIO_REFERENCIA=Object.freeze({Sam:'brisa',Sheriff:'escudo-volatil',Nully:'na-moleira'});
const APOIO_CLASSE=Object.freeze({Tank:'escudo-volatil',Fighter:'na-moleira',Destroyer:'na-moleira',Assassin:'papakill',Suporte:'bandeide',Mago:'escudo-volatil'});
function partnerSupport(c){
 const id=APOIO_REFERENCIA[c.name]||APOIO_CLASSE[c.role]||'na-moleira';
 const card=(root.GoghosSupports||[]).find(s=>s.id===id);
 return {id,name:card?.name||id,description:card?.description||'',icon:card?.icon||'assets/supports-v051/'+id+'-icon.png'};
}
function supportGem(c){
 const a=partnerSupport(c);
 return '<span class="sel-gema" data-apoio="'+a.id+'"><img src="'+esc(a.icon)+'" alt="" draggable="false"></span>';
}
// Recortes sem fundo que já existem (painel do jogador v0.94.0 e tela de modos v0.89.0): saltam da vaga ao travar.
const RECORTES=Object.freeze({Penxy:'assets/estatisticas-v090/penxy.webp',Sarck:'assets/menu-v036/character-2.webp',Unicorn:'assets/modos-v089/unicorn.webp',
 Sam:'assets/modos-v089/sam.webp',Nully:'assets/modos-v089/nully.webp',Mike:'assets/modos-v089/mike.webp',Eletric:'assets/modos-v089/eletric.webp',
 Petra:'assets/modos-v089/petra.webp',Chama:'assets/modos-v089/chama.webp'});
// Troféus do perfil salvo pela tela de estatísticas (o primeiro jogador é o dono do perfil neste aparelho).
function savedTrophies(){
 try{const p=JSON.parse(root.localStorage?.getItem('goghos.sanctuary.v1')||'null');
  if(p&&typeof p==='object'&&(p.matches>0||p.trophies>0))return Math.max(0,Math.floor(Number(p.trophies)||0));}catch{}
 return null;
}
function slotContent(c,leader){
 const a=artOf(c,leader?LEADER_ASPECT:SLOT_ASPECT),icon=root.GoghosAbilityIcons?.forCard(c);
 return supportGem(c)+(icon?'<img class="sel-estrela" src="'+esc(icon)+'" alt="" draggable="false">':'<span class="sel-estrela sem-icone">★</span>')+
  '<span class="sel-arte">'+(a?'<span class="sel-arte-img" style="'+bg(a)+'"></span>':'')+'</span>';
}
function attackText(c){
 if(c.baseAtk===null||c.baseAtk===undefined)return c.skill==='sharpen'?'35%':'—';
 return c.hits>1?c.baseAtk+'×'+c.hits:String(c.baseAtk);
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
 const deck=options.deck,host=options.host||document.body;
 // Modo (v0.81.0): 'solo', 'mesmo' (2 jogadores na equipe azul) ou 'separados' (Jogador 2 na equipe vermelha).
 // Sem modo informado, a tela pergunta antes de começar (nos testes automatizados, segue com 1 jogador).
 const askMode=!S.MODES.hasOwnProperty(options.modo)&&!root.GOGHOS_SELECAO_TESTE;
 let semBans=options.banimentos===false;   // v0.84.0 (temporário): pular os banimentos
 // v0.93.0: a ordem de banimento e de escolha é sorteada a cada seleção (os testes podem pedir a ordem clássica).
 let st=S.create(deck,{mode:askMode?'solo':options.modo||'solo',banimentos:!semBans,order:testing().ordem});
 const requested=deck.findIndex(c=>c.name===options.requested);
 const screen=document.createElement('section');
 screen.id='selecao';screen.className='sel sel-espera';screen.setAttribute('aria-label','Seleção de personagens: banimento e escolha');
 const back=options.back;
 const seatName=id=>S.seatIn(st,id).name;
 const leaderOf=team=>S.SEATS.find(seat=>seat.team===team&&seat.leader);
 // As três vagas de cada equipe ficam na ordem em que escolhem (de cima para baixo), como os números da referência.
 const rowSeats=team=>S.SEATS.filter(seat=>seat.team===team&&!seat.leader).map(seat=>seat.id).sort((a,b)=>S.position(st,a)-S.position(st,b));
 const slot=(id,leader,pos,o)=>{
  const team=S.seatById(id).team;
  return '<div class="sel-slot'+(leader?' sel-leader-faixa':'')+'" data-seat="'+id+'" data-team="'+team+'" style="--o:'+o+(pos?';left:'+pos[0]+'px;top:'+pos[1]+'px':'')+'">'+
   '<span class="sel-ordem" aria-hidden="true"></span>'+
   '<div class="sel-caixa"><span class="sel-vazio" aria-hidden="true">?</span><div class="sel-conteudo"></div><span class="sel-carimbo" aria-hidden="true"></span><i class="sel-varre" aria-hidden="true"></i></div>'+
   '<span class="sel-fita" aria-hidden="true"></span><span class="sel-seat-name">'+esc(seatName(id))+'</span><span class="sel-nome" aria-hidden="true"></span></div>';
 };
 const row=team=>'<div class="sel-row '+team+'" role="group" aria-label="'+(team==='red'?'Equipe vermelha':'Equipe azul')+'">'+rowSeats(team).map((id,i)=>slot(id,false,V_POS[team][i],i+1)).join('')+'</div>';
 const bubble=team=>'<div class="sel-bubble '+team+'" aria-hidden="true"><b class="sel-speaker"></b><p></p></div>';
 screen.innerHTML='<div class="sel-fundo" aria-hidden="true"><img class="sel-ceu" src="assets/cenarios-v066/ceu.webp" alt="" draggable="false">'+
  '<div class="sel-nuvens">'+CLOUDS+'</div><div class="sel-horizonte"></div><canvas class="sel-chao" width="240" height="60"></canvas><div class="sel-chao-sombra"></div></div>'+
  (back?'<a class="sel-back" href="'+esc(back.getAttribute('href')||'')+'"'+(back.hasAttribute('data-recarga')?' data-recarga':'')+'>'+esc(back.textContent)+'</a>':'')+
  '<div class="sel-marca"><img class="sel-logo" src="assets/menu-v036/logo.webp" alt="GOGHOS: The Nightmare Is Coming" draggable="false"><i class="sel-logo-brilho" aria-hidden="true"></i></div>'+SPARKS+
  '<div class="sel-leader red"><span class="sel-leader-tag">LIDER</span>'+slot('red-0',true,null,0)+'</div>'+
  '<div class="sel-leader blue"><span class="sel-leader-tag">LIDER</span>'+slot('blue-0',true,null,0)+'</div>'+
  '<h2 class="sel-team-name red">RED TEAM</h2><h2 class="sel-team-name blue">BLUE TEAM</h2>'+
  row('red')+row('blue')+
  '<div class="sel-vs" aria-hidden="true">VS</div>'+
  '<h1 class="sel-title" id="sel-title"></h1><p class="sel-phase" id="sel-phase"></p>'+
  '<button type="button" class="sel-confirm" id="sel-confirm" hidden></button>'+
  '<div class="sel-timer" id="sel-timer"><time id="sel-time">'+Math.round(turnMs()/1000)+'s</time></div>'+
  '<div class="sel-grid" role="group" aria-label="Personagens disponíveis">'+deck.map((c,i)=>'<button type="button" class="sel-pick" data-index="'+i+'" style="--c:'+(i%GRID_COLS)+';--r:'+Math.floor(i/GRID_COLS)+'"><span class="sel-faixa">'+figureFor(c)+'</span><span class="sel-stamp" aria-hidden="true"></span><span class="sel-owner" aria-hidden="true"></span></button>').join('')+'</div>'+
  '<div class="sel-info" id="sel-info" hidden></div>'+
  bubble('red')+bubble('blue')+'<p class="sel-live" id="sel-say" role="status" aria-live="polite"></p><div class="sel-fx" aria-hidden="true"></div>'+
  // v0.89.0: a pergunta do modo é a tela de modos da referência (js/selecao/modos.js).
  (askMode?root.GoghosModos.markup(semBans):'');
 host.append(screen);
 if(askMode)root.GoghosModos.ligar(screen,mode=>chooseMode(mode));
 const $=selector=>screen.querySelector(selector);
 const picks=[...screen.querySelectorAll('.sel-pick')];
 const slots=[...screen.querySelectorAll('.sel-slot')];
 const slotOf=id=>screen.querySelector('.sel-slot[data-seat="'+id+'"]');
 const timerBox=$('#sel-timer'),fx=$('.sel-fx'),infoBox=$('#sel-info');
 const trophies=savedTrophies();
 // A trilha do menu acompanha a seleção (começa no primeiro clique ou tecla); a batalha troca para a trilha da arena.
 try{root.GOGHOS?.Soundtrack?.setContext('menu');}catch{}
 let selected=null,inspected=null,deadline=0,botAt=null,last=clock(),finished=false,plan=null,hint=null,eyed=null,waiting=!!options.aguardar||askMode,lastTick=null,lastTurnKey='',entryUntil=0;
 const ctl={screen,state:st};
 const timers=new Set();
 const later=(fn,ms)=>{const id=setTimeout(()=>{timers.delete(id);fn();},ms);timers.add(id);return id;};
 function turn(){return S.current(st);}
 function playerTurn(){const t=turn();return !!t&&t.seat.controller==='player';}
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
  const c=deck[index],apoio=partnerSupport(c);
  const icon=root.GoghosAbilityIcons?.forCard(c);
  return '<strong>'+(icon?'<img class="sel-skill" src="'+esc(icon)+'" alt="">':'')+'<span>'+esc(c.name)+'</span></strong><em>'+esc([c.role,c.title].filter(Boolean).join(' · '))+'</em>'+
   '<dl><div><dt><img src="assets/icones-v066/coracao.png" alt="">PV</dt><dd>'+c.maxHp+'</dd></div><div><dt><img src="assets/icones-v066/espada.png" alt="">ATQ</dt><dd>'+attackText(c)+'</dd></div>'+
   '<div><dt>VEL</dt><dd>'+(c.speed??'—')+'</dd></div><div><dt><img src="assets/icones-v066/folego.png" alt="">FÔL</dt><dd>'+(c.breath??'—')+'</dd></div></dl>'+
   (c.description?'<p>'+esc(c.description)+'</p>':'')+
   '<p class="sel-info-apoio"><img src="'+esc(apoio.icon)+'" alt=""><span><b>Apoio parceiro: '+esc(apoio.name)+'</b> '+esc(apoio.description)+'</span></p>';
 }
 // Detalhes do personagem sobre a faixa apontada (ou a selecionada), sem sair da tela.
 function showInfo(index){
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
 // Quem tem recorte salta da vaga por um instante, com o brilho da equipe, e volta para dentro dela.
 function popCutout(box,index){
  const src=RECORTES[deck[index].name];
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
  return index===null||index===undefined||S.statusOf(st,index)?null:index;
 }
 function renderSlots(t){
  for(const box of slots){
   const id=box.dataset.seat,index=st.picks[id],seat=S.seatIn(st,id),current=!!t&&t.seat.id===id;
   const flashing=box.classList.contains('ban-flash');
   let show=null,mode='';
   if(index!==undefined){show=index;mode='pick';}
   else if(flashing){show=Number(box.dataset.ban);mode='ban';}
   else if(current){show=previewIndex(t);mode=show===null?'':t.type==='ban'?'ban-preview':'preview';}
   const was=box.classList.contains('filled');
   fillSlot(box,show);
   box.classList.toggle('filled',mode==='pick');
   box.classList.toggle('is-preview',mode==='preview'||mode==='ban-preview');
   box.classList.toggle('is-ban-preview',mode==='ban-preview');
   if(mode==='pick'&&!was)lockSlot(box,index);
   box.classList.toggle('is-current',current);
   box.classList.toggle('is-player',seat.controller==='player');
   if(seat.human)box.dataset.human=seat.human;else delete box.dataset.human;
   const nameTag=box.querySelector('.sel-seat-name');
   nameTag.textContent=seat.name;
   // Troféus do perfil na fita de quem é dono do perfil (o jogador, ou o Jogador 1 com duas pessoas).
   if(seat.controller==='player'&&seat.human===1&&trophies!==null)nameTag.dataset.trofeus=trophies;else delete nameTag.dataset.trofeus;
   const ordem=S.position(st,id,'pick'),chip=box.querySelector('.sel-ordem');
   if(chip.textContent!==String(ordem))chip.textContent=ordem;
   box.dataset.ordem=ordem;
   box.setAttribute('aria-label',seat.name+(seat.leader?', Líder':'')+', escolhe em '+ordem+'º: '+(index===undefined?'aguardando escolha':deck[index].name));
  }
 }
 function render(){
  const t=turn();
  screen.dataset.phase=t?t.type:'done';
  screen.dataset.actor=t?t.seat.controller:'';
  screen.dataset.team=t?t.seat.team:'';
  screen.classList.toggle('sel-ready',!t);
  screen.dataset.human=t?.seat.human||'';screen.dataset.modo=st.mode;screen.classList.toggle('sel-sem-bans',!!st.semBanimentos);
  const title=$('#sel-title'),heading=!t?'EQUIPES PRONTAS!':t.seat.controller==='player'?(st.mode==='solo'?'SUA VEZ!':'VEZ DO '+t.seat.name.toUpperCase()+'!'):'VEZ DE '+t.seat.name.toUpperCase();
  if(title.textContent!==heading){
   title.textContent=heading;
   if(!calm())title.animate([{transform:'translateY(14px) scale(.8)',opacity:0},{transform:'scale(1.08)',opacity:1,offset:.65},{transform:'none'}],{duration:420,easing:'ease-out'});
  }
  const who=st.mode==='solo'?'':t?.seat.name+': ';
  $('#sel-phase').textContent=!t?'TUDO PRONTO':(t.type==='ban'?'BANIMENTO ':'ESCOLHA ')+t.number+'/'+t.total+(t.seat.controller==='player'?' · '+who+(t.type==='ban'?'clique em quem banir':'clique em quem jogar'):'');
  picks.forEach((button,index)=>{
   const status=S.statusOf(st,index),c=deck[index];
   button.dataset.status=status?status.type:'';
   button.classList.toggle('is-selected',selected===index);
   button.classList.toggle('is-selectable',!status&&playerTurn());
   button.classList.toggle('is-hint',playerTurn()&&hint===index&&selected!==index&&!status);
   button.setAttribute('aria-pressed',String(selected===index));
   button.querySelector('.sel-stamp').textContent=status?(status.type==='god'?'DEUS':status.type==='ban'?'BANNED':'ESCOLHIDO'):'';
   button.querySelector('.sel-owner').textContent=status?(status.type==='god'?'3 fragmentos':status.seat.name):'';
   button.dataset.team=status?status.seat.team:'';
   button.setAttribute('aria-label',c.name+(status?(status.type==='god'?', deus: só entra na batalha com os 3 Fragmentos Primordiais':(status.type==='ban'?', banido por ':', escolhido por ')+status.seat.name):', disponível')+(selected===index?', selecionado':'')+(playerTurn()&&hint===index&&!status?', sugerido pelo Líder':''));
  });
  renderSlots(t);
  // O relógio fica ao lado da vaga da vez (por fora); com as equipes prontas, junto do botão de iniciar.
  const home=t?slotOf(t.seat.id):screen;
  if(timerBox.parentElement!==home)home.append(timerBox);
  const confirm=$('#sel-confirm');
  if(!t){
   showInfo(null);
   confirm.hidden=false;confirm.textContent='Iniciar batalha';confirm.disabled=false;confirm.removeAttribute('aria-label');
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
  if(hurry&&playerTurn()&&lastTick!==left){lastTick=left;som('sel-tique',{resta:left});}
 }
 function startStep(){
  const t=turn(),now=clock();
  selected=null;hint=null;plan=null;markEye(null);lastTick=null;
  deadline=now+turnMs();
  botAt=t&&t.seat.controller==='bot'?now+thinkMs():null;
  if(t&&t.seat.controller==='bot'){
   // A escolha do bot é decidida no início da vez; os outros dois olhares são despistes entre os mais fortes.
   const final=S.botChoice(st);
   const pool=S.available(st).filter(i=>i!==final).sort((a,b)=>st.power[b]-st.power[a]).slice(0,10);
   const decoy=()=>pool.length?pool.splice(Math.floor(Math.random()*pool.length),1)[0]:final;
   plan={final,hops:[decoy(),decoy(),final],from:now,to:botAt};
   markEye(plan.hops[0]);
  }
  if(t&&t.seat.controller==='player'){
   hint=S.botChoice(st);
   if(t.type==='pick'&&t.seat.human!==2&&requested>=0&&!S.statusOf(st,requested))selected=requested;
   const team=t.seat.team,leader=leaderOf(team).name,name=deck[hint].name,call=st.mode==='solo'?'Sua vez!':t.seat.name+', sua vez!';
   speak(team,leader,t.type==='ban'?call+' Sugiro banir '+name+'.':call+' Que tal '+name+'?',
    (st.mode==='solo'?'Sua vez':t.seat.name)+(t.type==='ban'?': escolha quem banir.':': escolha seu personagem.')+' '+leader+' sugere '+name+'.');
   som('sel-vez');
  }
  if(!t){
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
  const name=deck[index].name,team=t.seat.controller==='player'?t.seat.team:'blue',leader=leaderOf(team).name;
  if(how==='tempo'&&t.seat.controller==='player'&&st.mode!=='solo')speak(team,leader,'Tempo esgotado! '+name+(t.type==='ban'?' foi banido':' foi escolhido')+' para '+t.seat.name+'.');
  else if(how==='tempo')speak('blue',leader,'Tempo esgotado! '+name+(t.type==='ban'?' foi banido':' foi escolhido')+' para você.','Tempo esgotado! '+name+(t.type==='ban'?' foi banido':' foi escolhido')+' automaticamente.');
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
  startStep();
  return true;
 }
 function begin(){
  if(finished||turn())return;
  const result=S.lineups(st);
  finished=true;
  // onStart pode devolver uma promessa (fade para a recarga); a seleção fica na tela até ela terminar.
  Promise.resolve(options.onStart?.({...result,modo:st.mode,draft:{bans:st.bans.map(b=>({seat:b.seat,name:deck[b.index].name,index:b.index})),history:st.history.map(h=>({...h}))}}))
   .then(ok=>{if(ok===false){finished=false;return;}if(active===ctl)close();},error=>{finished=false;console.error('Início da batalha',error);});
 }
 function tick(){
  const now=clock(),dt=now-last;last=now;
  if(waiting)return;
  if(document.hidden){deadline+=dt;if(botAt!==null){botAt+=dt;plan.from+=dt;plan.to+=dt;}return;}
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
  const button=event.target.closest('.sel-pick');
  if(!button)return;
  const index=Number(button.dataset.index);
  if(!playerTurn()||S.statusOf(st,index)){inspected=index;render();return;}
  if(selected===index){perform(index,'jogador');return;}
  selected=index;inspected=null;som('sel-marcar');render();
 });
 $('#sel-confirm').addEventListener('click',()=>{if(!turn())begin();else if(playerTurn()&&selected!==null)perform(selected,'jogador');});
 const look=event=>{const button=event.target.closest?.('.sel-pick');if(!button)return;const index=Number(button.dataset.index);if(inspected===index)return;inspected=index;if(playerTurn()&&!S.statusOf(st,index))som('sel-passar');render();};
 const unlook=event=>{const button=event.target.closest?.('.sel-pick');if(!button||button.contains(event.relatedTarget))return;inspected=null;render();};
 const grid=$('.sel-grid');
 grid.addEventListener('pointerover',look);grid.addEventListener('focusin',look);
 grid.addEventListener('pointerout',unlook);grid.addEventListener('focusout',unlook);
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
 ctl.snapshot=()=>({...JSON.parse(JSON.stringify(st)),turn:turn(),selected,hint,eyed,remainingMs:Math.max(0,deadline-clock())});
 active=ctl;
 // Abertura: quem começa (sorteado) e em que lugar cada pessoa escolhe.
 function speakOrder(prefix={}){
  const first=S.current(st);if(!first)return;
  const team=first.seat.team,leader=leaderOf(team),solo=st.mode==='solo',humans=st.seats.filter(seat=>seat.controller==='player').sort((a,b)=>a.human-b.human);
  const self=first.seat.id===leader.id,firstName=first.seat.controller==='player'&&solo?'você':first.seat.name;
  const start=semBans?'Sem banimentos: '+(self?'eu escolho':firstName.replace(/^v/,'V')+' escolhe')+' primeiro!':(self?'Eu começo':firstName.replace(/^v/,'V')+' começa')+' banindo!';
  const places=solo?'você escolhe em '+S.position(st,humans[0].id)+'º.':humans[0].name+' escolhe em '+S.position(st,humans[0].id)+'º'+humans.slice(1).map(seat=>' e '+seat.name+' em '+S.position(st,seat.id)+'º').join('')+'.';
  const lines={red:prefix.red||'',blue:prefix.blue||''};
  lines[team]=(lines[team]?lines[team]+' ':'')+start;
  lines.blue=(lines.blue?lines.blue+' ':'')+'Ordem sorteada: '+places;
  if(!lines.red)lines.red='Ordem sorteada: a equipe azul começa!';
  speak('red',leaderOf('red').name,lines.red);
  speak('blue',leaderOf('blue').name,lines.blue+' '+Math.round(S.TURN_MS/1000)+' s por vez.',(semBans?'A seleção começou sem banimentos.':'A seleção começou! Cada participante bane um personagem e depois escolhe um.')+' Ordem sorteada: '+firstName+(semBans?' escolhe':' bane')+' primeiro; '+places);
 }
 speakOrder();
 // Com aguardar (fim do fade da recarga) ou com a pergunta do modo, a tela aparece parada e o relógio só começa depois.
 // A montagem (logo, Líderes, vagas, VS e grade entrando) toca quando a seleção começa de fato.
 let modeChosen=!askMode,faded=!options.aguardar;
 function enter(){
  screen.classList.remove('sel-espera');
  if(calm())return;
  screen.classList.remove('sel-entra');void screen.offsetWidth;screen.classList.add('sel-entra');
  later(()=>screen.classList.remove('sel-entra'),2600);
  entryUntil=clock()+1150;
  for(const box of screen.querySelectorAll('.sel-bubble.mostra'))showBubble(box,1150);
 }
 function go(){if(active!==ctl||!modeChosen||!faded||!waiting)return;waiting=false;last=clock();enter();startStep();}
 function chooseMode(mode){
  // Também aceita trocar o modo antes da primeira ação da seleção (usado pelos testes e pelo endereço da página).
  if((modeChosen&&st.step>0)||!S.MODES.hasOwnProperty(mode))return;
  const running=modeChosen&&!waiting;
  const box=screen.querySelector('#sel-sem-bans');if(box)semBans=box.checked;
  // Mesma ordem sorteada na abertura (as vagas já estão montadas nessa ordem).
  st=S.create(deck,{mode,banimentos:!semBans,order:st.order});ctl.state=st;modeChosen=true;
  if(running){root.GoghosModos.sair(screen);startStep();return;}
  root.GoghosModos.sair(screen);
  speakOrder({blue:mode==='mesmo'?'Jogador 1 e Jogador 2 no nosso time!':mode==='separados'?'Jogador 1 com a gente!':'',red:mode==='separados'?'Jogador 2 joga com a gente!':''});
  deadline=clock()+turnMs();render();go();
 }
 ctl.chooseMode=chooseMode;
 if(waiting){
  deadline=clock()+turnMs();render();
  if(askMode){screen.classList.remove('sel-espera');screen.querySelector('.sel-modo [data-modo]')?.focus({preventScroll:true});}
  Promise.resolve(options.aguardar).catch(()=>{}).then(()=>{faded=true;go();});
 }else{enter();startStep();}
 return ctl;
}
function close(){if(active){const ctl=active;active=null;ctl.close();}}
root.GoghosSelecaoTela=Object.freeze({open,close,isOpen:()=>!!active,snapshot:()=>active?.snapshot()||null,escolherModo:m=>active?.chooseMode?.(m)});
})(globalThis);
