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
const thinkMs=()=>testing().pensar??(900+Math.random()*900);
const BLUE_ROW=['blue-3','blue-2','blue-1'],RED_ROW=['red-1','red-2','red-3'];
const SILHOUETTE='<svg class="sel-empty" viewBox="0 0 2048 1357" aria-hidden="true"><path class="sel-empty-base" d="M41 900 1735 0 1946 1124 1900 1357H471L41 990Z"/>'+
 '<path class="sel-empty-figure" d="M760 1357C790 1120 900 990 1040 940 930 860 880 740 900 610L860 330 1040 420C1120 380 1240 370 1330 400L1540 260 1520 560C1560 700 1520 830 1430 920 1590 980 1700 1120 1730 1357Z"/>'+
 '<text x="1250" y="760" text-anchor="middle">?</text></svg>';
const SCENE='<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'+
 '<defs><linearGradient id="sel-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a74d4"/><stop offset=".45" stop-color="#5eb0f2"/><stop offset=".72" stop-color="#bfe6ff"/></linearGradient>'+
 '<linearGradient id="sel-grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7bb653"/><stop offset=".4" stop-color="#4f8d38"/><stop offset="1" stop-color="#25481d"/></linearGradient>'+
 '<linearGradient id="sel-stone" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9caa4"/><stop offset="1" stop-color="#9d8d6c"/></linearGradient>'+
 '<linearGradient id="sel-warm" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c79a7c"/><stop offset="1" stop-color="#8e6a55"/></linearGradient>'+
 '<filter id="sel-soft"><feGaussianBlur stdDeviation="6"/></filter></defs>'+
 '<rect width="1600" height="900" fill="url(#sel-sky)"/>'+
 '<g fill="#fff" opacity=".92" filter="url(#sel-soft)"><ellipse cx="160" cy="250" rx="150" ry="55"/><ellipse cx="250" cy="220" rx="90" ry="60"/><ellipse cx="690" cy="150" rx="170" ry="50"/><ellipse cx="1240" cy="310" rx="200" ry="60"/><ellipse cx="1330" cy="280" rx="90" ry="55"/><ellipse cx="1500" cy="140" rx="160" ry="48"/><ellipse cx="940" cy="520" rx="260" ry="55"/><ellipse cx="420" cy="540" rx="220" ry="45"/></g>'+
 '<g fill="#cfdde0" opacity=".85"><path d="M980 600V430h26v-30h30v30h24v170zM1080 600V470h40v130zM420 600V455h30v-20h40v165zM330 600V500h44v100z"/></g>'+
 '<path fill="url(#sel-stone)" fill-rule="evenodd" d="M1120 720V170h480v550zM1215 720V360a85 85 0 0 1 170 0v360zM1435 720V350a80 80 0 0 1 160 0v370z"/>'+
 '<path fill="#8d7f62" opacity=".55" d="M1120 170h480v38h-480zM1120 520h480v22h-480z"/>'+
 '<path fill="url(#sel-warm)" d="M170 720V120l40-40 30 24 30-46 50 40v622z"/>'+
 '<path fill="url(#sel-warm)" d="M0 40h520l-20 62H0z"/>'+
 '<path fill="#9e9a86" fill-rule="evenodd" d="M330 720V470l60-30 70 20 60-36v296zM380 560h40v60h-40zM460 540h36v70h-36z"/>'+
 '<g fill="#3f7f31"><circle cx="70" cy="70" r="60"/><circle cx="170" cy="40" r="55"/><circle cx="300" cy="60" r="70"/><circle cx="430" cy="90" r="50"/><circle cx="250" cy="150" r="40"/><circle cx="1180" cy="190" r="60"/><circle cx="1290" cy="160" r="70"/><circle cx="1420" cy="175" r="55"/><circle cx="1560" cy="190" r="60"/><circle cx="600" cy="470" r="80"/><circle cx="700" cy="430" r="70"/><circle cx="900" cy="440" r="90"/><circle cx="1040" cy="470" r="70"/></g>'+
 '<g fill="#5ea544" opacity=".9"><circle cx="110" cy="60" r="32"/><circle cx="330" cy="40" r="38"/><circle cx="1250" cy="150" r="36"/><circle cx="1500" cy="170" r="34"/><circle cx="660" cy="430" r="40"/><circle cx="960" cy="420" r="44"/></g>'+
 '<path fill="url(#sel-grass)" d="M0 650C300 610 520 640 800 630S1300 600 1600 640V900H0z"/>'+
 '<g fill="#2f6a26"><circle cx="140" cy="690" r="70"/><circle cx="380" cy="700" r="56"/><circle cx="1180" cy="700" r="64"/><circle cx="1500" cy="690" r="76"/></g></svg>';
let active=null;
function figureFor(c){
 if(c.queueArt)return '<img class="sel-art" src="'+esc(c.queueArt)+'" alt="">';
 // Faixa ainda não recebida: a carta aparece recortada no mesmo formato, como na fila da arena.
 if(c.image)return '<span class="sel-cut"><img src="'+esc(c.image)+'" alt=""></span><b class="sel-name">'+esc(c.name)+'</b>';
 return SILHOUETTE+'<b class="sel-name">'+esc(c.name)+'</b>';
}
function attackText(c){
 if(c.baseAtk===null||c.baseAtk===undefined)return c.skill==='sharpen'?'35%':'—';
 return c.hits>1?c.baseAtk+'×'+c.hits:String(c.baseAtk);
}
function open(options){
 close();
 const deck=options.deck,host=options.host||document.body;
 const st=S.create(deck);
 const requested=deck.findIndex(c=>c.name===options.requested);
 const screen=document.createElement('section');
 screen.id='selecao';screen.className='sel';screen.setAttribute('aria-label','Seleção de personagens: banimento e escolha');
 const back=options.back;
 const seatName=id=>S.seatById(id).name;
 const slot=(id,leader)=>'<div class="sel-slot'+(leader?' sel-leader-faixa':'')+'" data-seat="'+id+'"><div class="sel-faixa"></div><span class="sel-seat-name">'+esc(seatName(id))+'</span></div>';
 const banSlots=team=>S.ORDER.filter(o=>o.type==='ban'&&S.seatById(o.seat).team===team).map(o=>'<div class="sel-ban-slot" data-seat="'+o.seat+'"><div class="sel-faixa"></div><small>'+esc(seatName(o.seat))+'</small></div>').join('');
 screen.innerHTML='<div class="sel-scene">'+SCENE+'</div>'+
  '<button type="button" class="sel-scene-marker" data-art-needed="selecao" aria-label="Arte pendente: cenário da seleção"><b>?</b><small>CENÁRIO DA SELEÇÃO</small></button>'+
  (back?'<a class="sel-back" href="'+esc(back.getAttribute('href')||'')+'">'+esc(back.textContent)+'</a>':'')+
  '<section class="sel-bans red" aria-label="Área de banidos da equipe vermelha"><h2>Área banidos</h2><div class="sel-ban-slots">'+banSlots('red')+'</div></section>'+
  '<section class="sel-bans blue" aria-label="Área de banidos da equipe azul"><h2>Área banidos</h2><div class="sel-ban-slots">'+banSlots('blue')+'</div></section>'+
  '<svg class="sel-shield" viewBox="0 0 720 800" aria-hidden="true"><path class="sel-shield-body" d="M10 81 360 10 710 81V531L360 781 10 531Z"/><path class="sel-shield-line" d="M360 14V776"/></svg>'+
  '<h1 class="sel-title" id="sel-title"></h1>'+
  '<div class="sel-timer"><time id="sel-time">15s</time><small id="sel-phase"></small></div>'+
  '<div class="sel-grid" role="group" aria-label="Personagens disponíveis">'+deck.map((c,i)=>'<button type="button" class="sel-pick" data-index="'+i+'"><span class="sel-faixa">'+figureFor(c)+'</span><span class="sel-stamp" aria-hidden="true"></span><span class="sel-owner" aria-hidden="true"></span></button>').join('')+'</div>'+
  '<div class="sel-focus" id="sel-focus"><div class="sel-focus-info" id="sel-info"></div><button type="button" class="sel-confirm" id="sel-confirm" hidden></button></div>'+
  '<div class="sel-bubble"><p id="sel-say" role="status" aria-live="polite"></p></div>'+
  '<div class="sel-strip" aria-hidden="true"></div><div class="sel-band red" aria-hidden="true"></div><div class="sel-band blue" aria-hidden="true"></div>'+
  '<div class="sel-leader red"><span class="sel-leader-tag">Líder</span>'+slot('red-0',true)+'</div>'+
  '<div class="sel-leader blue"><span class="sel-leader-tag">Líder</span>'+slot('blue-0',true)+'</div>'+
  '<h2 class="sel-team-name red">RED TEAM</h2><h2 class="sel-team-name blue">BLUE TEAM</h2>'+
  '<div class="sel-row red" aria-label="Equipe vermelha">'+RED_ROW.map(id=>slot(id)).join('')+'</div>'+
  '<div class="sel-row blue" aria-label="Equipe azul">'+BLUE_ROW.map(id=>slot(id)).join('')+'</div>'+
  '<div class="sel-vs" aria-hidden="true">VS</div>';
 host.append(screen);
 const $=selector=>screen.querySelector(selector);
 const picks=[...screen.querySelectorAll('.sel-pick')];
 let selected=null,inspected=null,deadline=0,botAt=null,last=clock(),lastLine='',finished=false;
 const ctl={screen,state:st};
 function turn(){return S.current(st);}
 function playerTurn(){const t=turn();return !!t&&t.seat.controller==='player';}
 function info(index,prefix=''){
  if(index===null||index===undefined)return '';
  const c=deck[index];
  return prefix+'<strong>'+esc(c.name)+'</strong><span>'+esc([c.role,c.title].filter(Boolean).join(' · '))+'</span>'+
   '<dl><div><dt>PV</dt><dd>'+c.maxHp+'</dd></div><div><dt>ATQ</dt><dd>'+attackText(c)+'</dd></div><div><dt>VEL</dt><dd>'+(c.speed??'—')+'</dd></div></dl>';
 }
 function say(text){
  const t=turn(),prompt=t&&t.seat.controller==='player'?(t.type==='ban'?'Sua vez: escolha quem banir.':'Sua vez: escolha seu personagem.'):'';
  $('#sel-say').textContent=[text,prompt].filter(Boolean).join('\n');
 }
 function fillFaixa(box,index,stamp){
  const key=index===null||index===undefined?'':String(index);
  if(box.dataset.index===key)return false;
  box.dataset.index=key;
  box.innerHTML=key===''?SILHOUETTE:figureFor(deck[index])+(stamp?'<span class="sel-stamp" aria-hidden="true">'+stamp+'</span>':'');
  return key!=='';
 }
 function render(){
  const t=turn();
  screen.dataset.phase=t?t.type:'done';
  screen.dataset.actor=t?t.seat.controller:'';
  screen.dataset.team=t?t.seat.team:'';
  $('#sel-title').textContent=!t?'EQUIPES PRONTAS!':t.seat.controller==='player'?'SUA VEZ!':'VEZ DE '+t.seat.name+'!';
  $('#sel-phase').textContent=!t?'TUDO PRONTO':(t.type==='ban'?'BANIMENTO ':'ESCOLHA ')+t.number+'/'+t.total;
  picks.forEach((button,index)=>{
   const status=S.statusOf(st,index),c=deck[index];
   button.dataset.status=status?status.type:'';
   button.classList.toggle('is-selected',selected===index);
   button.classList.toggle('is-selectable',!status&&playerTurn());
   button.setAttribute('aria-pressed',String(selected===index));
   button.querySelector('.sel-stamp').textContent=status?(status.type==='ban'?'BANNED':'ESCOLHIDO'):'';
   button.querySelector('.sel-owner').textContent=status?status.seat.name:'';
   button.dataset.team=status?status.seat.team:'';
   button.setAttribute('aria-label',c.name+(status?(status.type==='ban'?', banido por ':', escolhido por ')+status.seat.name:', disponível')+(selected===index?', selecionado':''));
  });
  for(const box of screen.querySelectorAll('.sel-ban-slot')){
   const ban=st.bans.find(b=>b.seat===box.dataset.seat);
   if(fillFaixa(box.querySelector('.sel-faixa'),ban?.index,'BANNED'))box.classList.add('just-filled');
   box.classList.toggle('filled',!!ban);
   box.classList.toggle('is-current',!!t&&t.type==='ban'&&t.seat.id===box.dataset.seat);
  }
  for(const box of screen.querySelectorAll('.sel-slot')){
   const index=st.picks[box.dataset.seat];
   if(fillFaixa(box.querySelector('.sel-faixa'),index))box.classList.add('just-filled');
   box.classList.toggle('filled',index!==undefined);
   box.classList.toggle('is-current',!!t&&t.seat.id===box.dataset.seat);
   box.classList.toggle('is-player',S.seatById(box.dataset.seat).controller==='player');
   box.setAttribute('aria-label',seatName(box.dataset.seat)+(S.seatById(box.dataset.seat).leader?', Líder':'')+': '+(index===undefined?'aguardando escolha':deck[index].name));
  }
  const confirm=$('#sel-confirm');
  if(!t){
   const mine=S.lineups(st);
   $('#sel-info').innerHTML='<strong>Sua equipe</strong><span>'+esc(mine.blue.map(i=>deck[i].name).join(' · '))+'</span>';
   confirm.hidden=false;confirm.textContent='Iniciar batalha';confirm.disabled=false;
  }else if(playerTurn()){
   const shown=inspected??selected;
   $('#sel-info').innerHTML=shown===null?'<p>'+(t.type==='ban'?'Clique em um personagem para banir.':'Clique no personagem que você quer jogar.')+'</p>':info(shown);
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
  const t=turn();
  selected=null;
  deadline=clock()+turnMs();
  botAt=t&&t.seat.controller==='bot'?clock()+thinkMs():null;
  if(t&&t.seat.controller==='player'&&t.type==='pick'&&requested>=0&&!S.statusOf(st,requested))selected=requested;
  say(lastLine);
  render();
  if(!t)$('#sel-confirm').focus({preventScroll:true});
 }
 function perform(index,how){
  const t=turn();
  if(!t||!S.act(st,t.seat.id,index,how))return false;
  const name=deck[index].name,verb=t.type==='ban'?'banido':'escolhido';
  lastLine=how==='tempo'?'Tempo esgotado! '+name+' foi '+verb+' automaticamente.':
   t.seat.controller==='player'?(t.type==='ban'?'Você baniu ':'Você escolheu ')+name+(t.type==='ban'?'.':'!'):
   t.seat.name+(t.type==='ban'?' baniu ':' escolheu ')+name+'!';
  inspected=null;
  startStep();
  return true;
 }
 function begin(){
  if(finished||turn())return;
  const result=S.lineups(st);
  finished=true;
  const ok=options.onStart?.({...result,draft:{bans:st.bans.map(b=>({seat:b.seat,name:deck[b.index].name,index:b.index})),history:st.history.map(h=>({...h}))}});
  if(ok===false){finished=false;return;}
  close();
 }
 function tick(){
  const now=clock(),dt=now-last;last=now;
  if(document.hidden){deadline+=dt;if(botAt!==null)botAt+=dt;return;}
  const t=turn();
  if(!t){if(now>=deadline)begin();else updateTimer();return;}
  if(botAt!==null&&now>=botAt){perform(S.botChoice(st),'bot');return;}
  if(now>=deadline){perform(S.autoChoice(st),'tempo');return;}
  updateTimer();
 }
 screen.addEventListener('click',event=>{
  const marker=event.target.closest('.sel-scene-marker');
  if(marker){say('Arte pendente: envie o cenário de ruínas da referência em 16:9 para substituir o fundo provisório.');return;}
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
 screen.addEventListener('animationend',event=>event.target.closest?.('.just-filled')?.classList.remove('just-filled'));
 const timer=setInterval(tick,100);
 ctl.close=()=>{clearInterval(timer);screen.remove();};
 ctl.snapshot=()=>({...JSON.parse(JSON.stringify(st)),turn:turn(),selected,remainingMs:Math.max(0,deadline-clock())});
 active=ctl;
 lastLine='A seleção começou! Cada participante bane um personagem.';
 startStep();
 return ctl;
}
function close(){if(active){const ctl=active;active=null;ctl.close();}}
root.GoghosSelecaoTela=Object.freeze({open,close,isOpen:()=>!!active,snapshot:()=>active?.snapshot()||null});
})(globalThis);
