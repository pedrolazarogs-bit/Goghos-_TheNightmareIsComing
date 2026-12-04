// Tela de seleção (banimento e escolha) exibida antes da batalha 4×4.
// Segue a referência enviada pelo autor: escudo central com as faixas, áreas de banidos nos cantos,
// Líderes acima de cada equipe, RED TEAM à esquerda, BLUE TEAM à direita e VS no centro.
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
const BLUE_ROW=['blue-3','blue-2','blue-1'],RED_ROW=['red-1','red-2','red-3'];
const LINES={
 ban:['Nada de {n} hoje!','{n} está fora!','Esse não passa: {n}.','Banido! Tchau, {n}.','{n}? Nem pensar.'],
 pick:['Vou de {n}!','{n} é meu!','Escolho {n}!','Com {n} a gente ganha!','{n}, bora!']
};
const line=(type,name)=>{const list=LINES[type];return list[Math.floor(Math.random()*list.length)].replace('{n}',name);};
// Faixa vazia enviada pelo autor: mesmo enquadramento das faixas de 2048.
const SILHOUETTE='<img class="sel-art sel-empty" src="assets/icones-v066/faixa-vazia.png" alt="">';
// Cenário provisório inspirado nas ruínas da referência, gerado com sementes fixas até a arte definitiva chegar.
const SCENE=(()=>{
 let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const n=v=>Math.round(v);
 const cloud=(x,y,s)=>{
  let puffs='';
  for(let i=0;i<7;i++){const k=i-3,r=(30+rnd()*20)*s*(1-Math.abs(k)/6);puffs+='<circle cx="'+n(x+k*30*s)+'" cy="'+n(y-r*.45)+'" r="'+n(r)+'"/>';}
  const shade=puffs.replace(/cy="(\d+)"/g,(_,v)=>'cy="'+(Number(v)+n(12*s))+'"');
  return '<ellipse cx="'+x+'" cy="'+n(y+8*s)+'" rx="'+n(118*s)+'" ry="'+n(20*s)+'" fill="#cfe5fa"/><g fill="#d6e9fb">'+shade+'</g><g fill="#fff">'+puffs+'</g>';
 };
 const greens=['#2c6427','#367a2f','#47913a','#5aa646','#6cb852'];
 const foliage=(x,y,w,h,count)=>{let out='';for(let i=0;i<count;i++)out+='<circle cx="'+n(x+rnd()*w)+'" cy="'+n(y+rnd()*h)+'" r="'+n(12+rnd()*24)+'" fill="'+greens[Math.floor(rnd()*greens.length)]+'"/>';return out;};
 const vines=(x,w,y,count,max)=>{let out='';for(let i=0;i<count;i++){const vx=n(x+rnd()*w),len=n(30+rnd()*max);out+='<path d="M'+vx+' '+y+'q'+n(rnd()*14-7)+' '+n(len/2)+' '+n(rnd()*10-5)+' '+len+'" stroke="#3a7a2e" stroke-width="'+n(3+rnd()*3)+'" fill="none" stroke-linecap="round"/><circle cx="'+vx+'" cy="'+(y+len)+'" r="5" fill="#4f9a3c"/>';}return out;};
 const courses=(x,y,w,h,step,joint)=>{let d='';for(let row=0,yy=y+step;yy<y+h;row++,yy+=step){d+='M'+x+' '+yy+'h'+w;for(let xx=x+(row%2?joint/2:joint);xx<x+w;xx+=joint)d+='M'+xx+' '+(yy-step)+'v'+step;}return '<path d="'+d+'" stroke="#0000002e" stroke-width="2" fill="none"/>';};
 const birds=[[690,95,1],[722,118,.8],[1118,64,.9],[860,150,.7],[300,120,.6]].map(([x,y,s])=>'<path d="M'+x+' '+y+'q'+n(9*s)+' '+n(-8*s)+' '+n(18*s)+' 0q'+n(9*s)+' '+n(-8*s)+' '+n(18*s)+' 0" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>').join('');
 const aqueduct='M1110 730V150H1600V730ZM1195 730V385A95 95 0 0 1 1385 385V730ZM1430 730V380A90 90 0 0 1 1610 380V730Z'+
  [1150,1230,1310,1390,1470,1550].map(x=>'M'+(x-26)+' 262V222A26 26 0 0 1 '+(x+26)+' 222V262Z').join('');
 return '<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'+
  '<defs><linearGradient id="sel-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c68d0"/><stop offset=".42" stop-color="#4aa2ef"/><stop offset=".68" stop-color="#a6dbff"/><stop offset=".8" stop-color="#e2f4ff"/></linearGradient>'+
  '<radialGradient id="sel-sun" cx=".18" cy=".05" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>'+
  '<linearGradient id="sel-grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#86c25a"/><stop offset=".35" stop-color="#57973d"/><stop offset="1" stop-color="#22451c"/></linearGradient>'+
  '<linearGradient id="sel-stone" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ead9b0"/><stop offset=".55" stop-color="#c5ad80"/><stop offset="1" stop-color="#94805d"/></linearGradient>'+
  '<linearGradient id="sel-warm" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d6a283"/><stop offset=".6" stop-color="#b07c62"/><stop offset="1" stop-color="#7d5544"/></linearGradient>'+
  '<linearGradient id="sel-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c3bba0"/><stop offset="1" stop-color="#8b8670"/></linearGradient></defs>'+
  '<image href="assets/cenarios-v066/ceu.webp" width="1600" height="1067" y="-60" preserveAspectRatio="xMidYMid slice"/><rect width="1600" height="900" fill="url(#sel-sun)"/>'+
  cloud(960,540,1.6)+cloud(380,545,1.3)+birds+
  // Ruínas distantes e linha de árvores, com a névoa do horizonte.
  '<g fill="#a9c6d3"><path d="M960 610V470H1010V440H1040V470H1090V610ZM1120 610V500A30 30 0 0 1 1180 500V610ZM1190 610V480H1236V610ZM360 610V450H392V425H430V610ZM450 610V500H496V610Z"/></g>'+
  '<g fill="#73a383">'+foliage(0,560,1600,60,60)+'</g>'+
  // Muro arruinado com janelas em arco.
  '<path fill="url(#sel-wall)" fill-rule="evenodd" d="M300 730V470L360 448 420 462 470 430 530 452 600 440V730ZM350 620V560A22 22 0 0 1 394 560V620ZM450 610V545A24 24 0 0 1 498 545V610ZM540 640V575A20 20 0 0 1 580 575V640Z"/>'+
  courses(300,470,300,260,34,58)+'<g>'+foliage(300,420,300,50,16)+'</g>'+
  // Aqueduto à direita, com o céu visto pelos arcos.
  '<path fill="url(#sel-stone)" fill-rule="evenodd" d="'+aqueduct+'"/>'+courses(1110,150,490,580,36,64)+
  '<path fill="#00000026" d="M1110 262H1600V280H1110ZM1195 385A95 95 0 0 1 1385 385H1370A80 80 0 0 0 1210 385ZM1430 380A90 90 0 0 1 1610 380H1595A75 75 0 0 0 1445 380Z"/>'+
  '<g>'+foliage(1100,120,500,50,30)+vines(1120,470,160,12,120)+'</g>'+
  // Torre e viga à esquerda, cobertas de folhagem.
  '<path fill="url(#sel-warm)" d="M160 730V120L196 84 232 104 268 62 330 96V730Z"/>'+courses(160,90,170,640,40,56)+
  '<path fill="#b47e65" d="M0 26H560L540 100H0Z"/><path fill="#00000030" d="M0 86H544L540 100H0Z"/>'+
  '<g>'+foliage(0,-10,560,60,40)+foliage(150,60,190,60,12)+vines(10,520,98,16,150)+'</g>'+
  // Chão de grama com pedras soltas e arbustos.
  '<path fill="url(#sel-grass)" d="M0 650C260 612 520 640 800 628S1320 600 1600 642V900H0Z"/>'+
  '<g fill="#a69e86"><rect x="640" y="690" width="70" height="26" rx="10"/><rect x="900" y="702" width="52" height="22" rx="9"/><rect x="250" y="760" width="64" height="24" rx="10"/><rect x="1240" y="748" width="58" height="22" rx="9"/></g>'+
  '<g>'+foliage(40,660,260,70,14)+foliage(1300,660,300,70,16)+'</g></svg>';
})();
let active=null;
function figureFor(c){
 if(c.queueArt)return '<img class="sel-art" src="'+esc(c.queueArt)+'" alt="">';
 // Faixa ainda não recebida: a carta (de preferência a virgem, sem números) aparece recortada no mesmo formato, como na fila da arena.
 const art=c.face||c.image;
 if(art)return '<span class="sel-cut"><img src="'+esc(art)+'" alt=""></span><b class="sel-name">'+esc(c.name)+'</b>';
 return SILHOUETTE+'<b class="sel-name">'+esc(c.name)+'</b>';
}
function attackText(c){
 if(c.baseAtk===null||c.baseAtk===undefined)return c.skill==='sharpen'?'35%':'—';
 return c.hits>1?c.baseAtk+'×'+c.hits:String(c.baseAtk);
}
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
 screen.id='selecao';screen.className='sel';screen.setAttribute('aria-label','Seleção de personagens: banimento e escolha');
 const back=options.back;
 const seatName=id=>S.seatIn(st,id).name;
 const leaderOf=team=>S.SEATS.find(seat=>seat.team===team&&seat.leader);
 const humanName=seat=>st.mode==='solo'?'você':seat.name;
 const slot=(id,leader)=>'<div class="sel-slot'+(leader?' sel-leader-faixa':'')+'" data-seat="'+id+'"><div class="sel-faixa"></div><span class="sel-ordem" aria-hidden="true"></span><span class="sel-seat-name">'+esc(seatName(id))+'</span></div>';
 const banSlots=team=>st.order.filter(o=>o.type==='ban'&&S.seatById(o.seat).team===team).map(o=>'<div class="sel-ban-slot" data-seat="'+o.seat+'"><div class="sel-faixa"></div><small>'+esc(seatName(o.seat))+'</small></div>').join('');
 const bubble=team=>'<div class="sel-bubble '+team+'" aria-hidden="true"><b class="sel-speaker"></b><p></p></div>';
 screen.innerHTML='<div class="sel-scene">'+SCENE+'</div>'+
  '<button type="button" class="sel-scene-marker" data-art-needed="selecao" aria-label="Arte pendente: cenário da seleção"><b>?</b><small>CENÁRIO DA SELEÇÃO</small></button>'+
  (back?'<a class="sel-back" href="'+esc(back.getAttribute('href')||'')+'"'+(back.hasAttribute('data-recarga')?' data-recarga':'')+'>'+esc(back.textContent)+'</a>':'')+
  '<section class="sel-bans red" aria-label="Área de banidos da equipe vermelha"><h2>Área banidos</h2><div class="sel-ban-slots">'+banSlots('red')+'</div></section>'+
  '<section class="sel-bans blue" aria-label="Área de banidos da equipe azul"><h2>Área banidos</h2><div class="sel-ban-slots">'+banSlots('blue')+'</div></section>'+
  '<svg class="sel-shield" viewBox="0 0 720 800" aria-hidden="true"><path class="sel-shield-body" d="M10 81 360 10 710 81V531L360 781 10 531Z"/><path class="sel-shield-line" d="M360 14V776"/></svg>'+
  '<h1 class="sel-title" id="sel-title"></h1>'+
  '<div class="sel-timer"><time id="sel-time">15s</time><small id="sel-phase"></small></div>'+
  '<div class="sel-grid" role="group" aria-label="Personagens disponíveis">'+deck.map((c,i)=>'<button type="button" class="sel-pick" data-index="'+i+'"><span class="sel-faixa">'+figureFor(c)+'</span><span class="sel-stamp" aria-hidden="true"></span><span class="sel-owner" aria-hidden="true"></span></button>').join('')+'</div>'+
  '<div class="sel-focus" id="sel-focus"><div class="sel-focus-info" id="sel-info"></div><button type="button" class="sel-confirm" id="sel-confirm" hidden></button></div>'+
  bubble('red')+bubble('blue')+'<p class="sel-live" id="sel-say" role="status" aria-live="polite"></p>'+
  '<div class="sel-strip" aria-hidden="true"></div><div class="sel-band red" aria-hidden="true"></div><div class="sel-band blue" aria-hidden="true"></div>'+
  '<div class="sel-leader red"><span class="sel-leader-tag">Líder</span>'+slot('red-0',true)+'</div>'+
  '<div class="sel-leader blue"><span class="sel-leader-tag">Líder</span>'+slot('blue-0',true)+'</div>'+
  '<h2 class="sel-team-name red">RED TEAM</h2><h2 class="sel-team-name blue">BLUE TEAM</h2>'+
  '<div class="sel-row red" aria-label="Equipe vermelha">'+RED_ROW.map(id=>slot(id)).join('')+'</div>'+
  '<div class="sel-row blue" aria-label="Equipe azul">'+BLUE_ROW.map(id=>slot(id)).join('')+'</div>'+
  '<div class="sel-vs" aria-hidden="true">VS</div>'+
  // v0.89.0: a pergunta do modo é a tela de modos da referência (js/selecao/modos.js).
  (askMode?root.GoghosModos.markup(semBans):'');
 host.append(screen);
 if(askMode)root.GoghosModos.ligar(screen,mode=>chooseMode(mode));
 const $=selector=>screen.querySelector(selector);
 const picks=[...screen.querySelectorAll('.sel-pick')];
 let selected=null,inspected=null,deadline=0,botAt=null,last=clock(),finished=false,plan=null,hint=null,eyed=null,waiting=!!options.aguardar||askMode;
 const ctl={screen,state:st};
 function turn(){return S.current(st);}
 function playerTurn(){const t=turn();return !!t&&t.seat.controller==='player';}
 function info(index){
  if(index===null||index===undefined)return '';
  const c=deck[index];
  const icon=root.GoghosAbilityIcons?.forCard(c);
  return '<strong>'+(icon?'<img class="sel-skill" src="'+esc(icon)+'" alt="">':'')+esc(c.name)+'</strong><span>'+esc([c.role,c.title].filter(Boolean).join(' · '))+'</span>'+
   '<dl><div><dt><img src="assets/icones-v066/coracao.png" alt="">PV</dt><dd>'+c.maxHp+'</dd></div><div><dt><img src="assets/icones-v066/espada.png" alt="">ATQ</dt><dd>'+attackText(c)+'</dd></div><div><dt>VEL</dt><dd>'+(c.speed??'—')+'</dd></div>'+'<div><dt><img src="assets/icones-v066/folego.png" alt="">FÔL</dt><dd>'+(c.breath??'—')+'</dd></div></dl>';
 }
 // Cada equipe fala no seu balão; o texto completo também vai para a região anunciada aos leitores de tela.
 function speak(team,speaker,text,announce=speaker+': '+text){
  const box=$('.sel-bubble.'+team);
  box.querySelector('.sel-speaker').textContent=speaker;
  box.querySelector('p').textContent=text;
  if(!calm())box.animate([{transform:'scale(.82)',opacity:.4},{transform:'scale(1)',opacity:1}],{duration:260,easing:'cubic-bezier(.34,1.56,.64,1)'});
  $('#sel-say').textContent=announce;
 }
 function fillFaixa(box,index,stamp){
  const key=index===null||index===undefined?'':String(index);
  if(box.dataset.index===key)return false;
  box.dataset.index=key;
  box.innerHTML=key===''?SILHOUETTE:figureFor(deck[index])+(stamp?'<span class="sel-stamp" aria-hidden="true">'+stamp+'</span>':'');
  return key!=='';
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
 }
 function render(){
  const t=turn();
  screen.dataset.phase=t?t.type:'done';
  screen.dataset.actor=t?t.seat.controller:'';
  screen.dataset.team=t?t.seat.team:'';
  screen.classList.toggle('sel-ready',!t);
  screen.dataset.human=t?.seat.human||'';screen.dataset.modo=st.mode;screen.classList.toggle('sel-sem-bans',!!st.semBanimentos);
  const title=$('#sel-title'),heading=!t?'EQUIPES PRONTAS!':t.seat.controller==='player'?(st.mode==='solo'?'SUA VEZ!':'VEZ DO '+t.seat.name.toUpperCase()+'!'):'VEZ DE '+t.seat.name+'!';
  if(title.textContent!==heading){
   title.textContent=heading;
   if(!calm())title.animate([{transform:'scale(.7) rotate(-3deg)',opacity:.3},{transform:'scale(1.06)',opacity:1,offset:.7},{transform:'none'}],{duration:380,easing:'ease-out'});
  }
  $('#sel-phase').textContent=!t?'TUDO PRONTO':(t.type==='ban'?'BANIMENTO ':'ESCOLHA ')+t.number+'/'+t.total;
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
  for(const box of screen.querySelectorAll('.sel-ban-slot')){
   const ban=st.bans.find(b=>b.seat===box.dataset.seat);
   if(fillFaixa(box.querySelector('.sel-faixa'),ban?.index,'BANNED'))box.classList.add('just-filled');
   box.classList.toggle('filled',!!ban);
   box.querySelector('small').textContent=seatName(box.dataset.seat);
   box.classList.toggle('is-current',!!t&&t.type==='ban'&&t.seat.id===box.dataset.seat);
  }
  for(const box of screen.querySelectorAll('.sel-slot')){
   const index=st.picks[box.dataset.seat];
   if(fillFaixa(box.querySelector('.sel-faixa'),index))box.classList.add('just-filled');
   box.classList.toggle('filled',index!==undefined);
   box.classList.toggle('is-current',!!t&&t.seat.id===box.dataset.seat);
   const seat=S.seatIn(st,box.dataset.seat);
   box.classList.toggle('is-player',seat.controller==='player');
   if(seat.human)box.dataset.human=seat.human;else delete box.dataset.human;
   box.querySelector('.sel-seat-name').textContent=seat.name;
   const ordem=S.position(st,box.dataset.seat,'pick'),chip=box.querySelector('.sel-ordem');
   if(chip.textContent!==ordem+'º')chip.textContent=ordem+'º';
   box.dataset.ordem=ordem;
   box.setAttribute('aria-label',seatName(box.dataset.seat)+(seat.leader?', Líder':'')+', escolhe em '+ordem+'º: '+(index===undefined?'aguardando escolha':deck[index].name));
  }
  const confirm=$('#sel-confirm');
  if(!t){
   const mine=S.lineups(st);
   $('#sel-info').innerHTML=st.mode==='separados'?'<strong>Equipes</strong><span>Azul: '+esc(mine.blue.map(i=>deck[i].name).join(' · '))+'</span><span>Vermelha: '+esc(mine.red.map(i=>deck[i].name).join(' · '))+'</span>':
    '<strong>'+(st.mode==='mesmo'?'Equipe dos jogadores':'Sua equipe')+'</strong><span>'+esc(mine.blue.map(i=>deck[i].name).join(' · '))+'</span>';
   confirm.hidden=false;confirm.textContent='Iniciar batalha';confirm.disabled=false;
  }else if(playerTurn()){
   const shown=inspected??selected;
   const who=st.mode==='solo'?'':esc(t.seat.name)+': ';
   $('#sel-info').innerHTML=shown===null?'<p>'+who+(t.type==='ban'?'clique em um personagem para banir.':'clique no personagem que você quer jogar.').replace(/^c/,who?'c':'C')+'</p>':info(shown);
   confirm.hidden=selected===null;confirm.disabled=selected===null;
   confirm.textContent=selected===null?'':(t.type==='ban'?'Banir ':'Escolher ')+deck[selected].name;
  }else{
   $('#sel-info').innerHTML=inspected===null?'<p>'+esc(t.seat.name)+(t.type==='ban'?' está banindo…':' está escolhendo…')+'</p>':info(inspected);
   confirm.hidden=true;
  }
  updateTimer();
 }
 function updateTimer(){
  const left=Math.max(0,Math.ceil((deadline-clock())/1000));
  const time=$('#sel-time');
  if(time.textContent!==left+'s')time.textContent=left+'s';
  screen.classList.toggle('sel-hurry',left<=5);
 }
 function startStep(){
  const t=turn(),now=clock();
  selected=null;hint=null;plan=null;markEye(null);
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
  }
  if(!t){
   speak('red',leaderOf('red').name,'Vamos ver quem vence!');
   speak('blue',leaderOf('blue').name,'Equipes prontas! Boa sorte!','Equipes prontas! Clique em Iniciar batalha.');
  }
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
  picks[index].classList.add('just-locked');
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
  if(event.target.closest('.sel-scene-marker')){speak('blue','Arte pendente','Envie o cenário de ruínas da referência em 16:9 para substituir este fundo provisório.');return;}
  const button=event.target.closest('.sel-pick');
  if(!button)return;
  const index=Number(button.dataset.index);
  if(!playerTurn()||S.statusOf(st,index)){inspected=index;render();return;}
  if(selected===index){perform(index,'jogador');return;}
  selected=index;inspected=null;render();
 });
 $('#sel-confirm').addEventListener('click',()=>{if(!turn())begin();else if(playerTurn()&&selected!==null)perform(selected,'jogador');});
 const look=event=>{const button=event.target.closest?.('.sel-pick');if(!button)return;inspected=Number(button.dataset.index);render();};
 const unlook=event=>{const button=event.target.closest?.('.sel-pick');if(!button||button.contains(event.relatedTarget))return;inspected=null;render();};
 const grid=$('.sel-grid');
 grid.addEventListener('pointerover',look);grid.addEventListener('focusin',look);
 grid.addEventListener('pointerout',unlook);grid.addEventListener('focusout',unlook);
 // Setas percorrem a grade; a largura da fileira vem do layout (7 por fileira desde a v0.72.0).
 grid.addEventListener('keydown',event=>{
  const row=picks.filter(p=>p.offsetTop===picks[0].offsetTop).length||7;
  const step={ArrowRight:1,ArrowLeft:-1,ArrowDown:row,ArrowUp:-row}[event.key],from=picks.indexOf(event.target.closest('.sel-pick'));
  if(!step||from<0)return;
  const to=from+step;
  if(to<0||to>=picks.length)return;
  event.preventDefault();picks[to].focus();
 });
 screen.addEventListener('animationend',event=>event.target.closest?.('.just-filled,.just-locked')?.classList.remove('just-filled','just-locked'));
 const timer=setInterval(tick,100);
 ctl.close=()=>{clearInterval(timer);screen.remove();};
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
  speak('blue',leaderOf('blue').name,lines.blue+' 15 s por vez.',(semBans?'A seleção começou sem banimentos.':'A seleção começou! Cada participante bane um personagem e depois escolhe um.')+' Ordem sorteada: '+firstName+(semBans?' escolhe':' bane')+' primeiro; '+places);
 }
 speakOrder();
 // Com aguardar (fim do fade da recarga) ou com a pergunta do modo, a tela aparece parada e o relógio só começa depois.
 let modeChosen=!askMode,faded=!options.aguardar;
 function go(){if(active!==ctl||!modeChosen||!faded||!waiting)return;waiting=false;last=clock();startStep();}
 function chooseMode(mode){
  // Também aceita trocar o modo antes da primeira ação da seleção (usado pelos testes e pelo endereço da página).
  if((modeChosen&&st.step>0)||!S.MODES.hasOwnProperty(mode))return;
  const running=modeChosen&&!waiting;
  const box=screen.querySelector('#sel-sem-bans');if(box)semBans=box.checked;
  // Mesma ordem sorteada na abertura (a área de banidos já está montada nessa ordem).
  st=S.create(deck,{mode,banimentos:!semBans,order:st.order});ctl.state=st;modeChosen=true;
  if(running){root.GoghosModos.sair(screen);startStep();return;}
  root.GoghosModos.sair(screen);
  speakOrder({blue:mode==='mesmo'?'Jogador 1 e Jogador 2 no nosso time!':mode==='separados'?'Jogador 1 com a gente!':'',red:mode==='separados'?'Jogador 2 joga com a gente!':''});
  deadline=clock()+turnMs();render();go();
 }
 ctl.chooseMode=chooseMode;
 if(waiting){
  deadline=clock()+turnMs();render();
  if(askMode)screen.querySelector('.sel-modo [data-modo]')?.focus({preventScroll:true});
  Promise.resolve(options.aguardar).catch(()=>{}).then(()=>{faded=true;go();});
 }else startStep();
 return ctl;
}
function close(){if(active){const ctl=active;active=null;ctl.close();}}
root.GoghosSelecaoTela=Object.freeze({open,close,isOpen:()=>!!active,snapshot:()=>active?.snapshot()||null,escolherModo:m=>active?.chooseMode?.(m)});
})(globalThis);
