// Menu original; somente Play no computador abre a batalha, após a abertura.
// v1.0.0: Loja, Deck e Ranked abrem as telas da conta (js/ui/loja.js, js/ui/deck.js e js/ui/rank.js); o perfil mostra o
// título e a moldura equipados e moedas, visuais e partidas vêm da conta (js/ui/conta.js) e se atualizam a cada compra.
// v1.1.0 (repaginado, só no computador; o celular continua como na v1.0.1): perfil com apelido, título, nível e barra de XP; troféus e patamar ao lado das moedas; o selo S1
// virou o botão do Passe da Temporada 1 (js/ui/passe.js), com o nível do Passe e o aviso de recompensa; "Characters"
// virou o botão Personagens (DECK na aba Personagens) e Deck abre as cartas de apoio. Painel com degradê, pontinhos,
// raios e a borda com as cores da temporada (css/menu-v110.css).
// v1.9.0: o botão Ranked ganha o aviso "!" quando há prêmio do pódio da temporada para resgatar; ao abrir o menu, a
// temporada que terminou fecha (js/ui/placar.js).
(function(G){
'use strict';
const BASE='assets/menu-v036/';
const PANEL_POINTS='0,0 985,0 420,1080 0,1080';
const safe=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const art=(name,extra='')=>`<img src="${BASE+name}.webp" alt="" draggable="false" ${extra}>`;
const count=value=>Number.isFinite(Number(value))?Math.max(0,Math.floor(Number(value))):0;
const format=value=>count(value).toLocaleString('pt-BR');
let active=null;
function data(){
 // O menu só consulta a conta. A tela de estatísticas do fim da série soma moedas, XP, troféus e partidas; a Loja gasta.
 const C=globalThis.GoghosConta;
 let state={coins:0,matches:0,xp:0,trophies:0,characters:[]},titulo={texto:'Vigilante'},moldura=null,visuais=0,passe=null,patamar=null,total=0,alerta=false,podio=false;
 try{if(C){state=C.perfil();titulo=C.equipado(state,'titulo');moldura=C.equipado(state,'moldura');visuais=state.cosmetics?.owned?.length||0;
  passe=C.statusPasse?.(state)||null;patamar=C.patamar?.(state.trophies)||null;total=C.COLECAO?.length||0;
  alerta=!!state.pendingCharacterPack||!!state.pendingSupportPack||state.usedWelcomeSupportPack!==true;
  podio=!!C.statusPodio?.(state)?.pode;}}catch{}
 let nome='';try{nome=globalThis.GoghosPlacar?.nickname?.()||'';}catch{}
 const xp=count(state.xp);
 return {state,title:titulo?.texto||'',moldura,visuais,passe,patamar,alerta,podio,nome:nome||'Jogador',
  nivel:1+Math.floor(xp/100),xpNivel:xp%100,personagens:(state.characters||[]).length,total,
  avatar:globalThis.GoghosPlacar?.PLAYER_AVATAR||'',mode:{name:'5×5',tag:'GOGHOS'}};
}
// v1.1.0: números do Passe no botão S1 (nível, fração do XP do nível e recompensas para resgatar).
function passeInfo(passe){
 if(!passe)return {nivel:1,f:0,pendentes:0,max:30};
 return {nivel:passe.nivel,max:passe.max,f:passe.nivel>=passe.max?1:passe.xpNoNivel/passe.xpPorNivel,pendentes:passe.pendentes+(passe.missoesPendentes||0)};
}
// Cores da moldura equipada: o quadro do menu tinge (filtro) e brilha; no computador, a borda do quadro ganha a cor dela.
function molduraVars(moldura){
 const limpa=v=>String(v||'').replace(/[;"<>]/g,'');
 const cor=moldura&&moldura.filtro&&moldura.filtro!=='none';
 return {'--perfil-filtro':limpa(moldura?.filtro)||'none','--perfil-brilho':cor?limpa(moldura.brilho):'transparent','--perfil-borda':cor?limpa(moldura.brilho):'#000'};
}
function molduraStyle(moldura){return Object.entries(molduraVars(moldura)).map(([k,v])=>k+':'+v).join(';');}
function flame(){return '<svg viewBox="0 0 64 80" aria-hidden="true"><defs><linearGradient id="cosmos-flame" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#8ff0ff"/><stop offset="1" stop-color="#2a50ff"/></linearGradient></defs><path d="M33 3C36 20 56 30 56 52C56 68 45 77 32 77C18 77 8 67 8 52C8 40 15 33 19 24C22 33 26 35 28 32C30 22 28 11 33 3Z" fill="url(#cosmos-flame)" stroke="#000" stroke-width="4" stroke-linejoin="round"/><ellipse cx="32" cy="56" rx="11" ry="12" fill="#37d3ff" stroke="#000" stroke-width="3"/><circle cx="32" cy="58" r="4.5" fill="#ff3a63"/></svg>';}
function html(){
 const d=data(),{state,title,mode,moldura,visuais}=d,owned=visuais,ps=passeInfo(d.passe);
 const modeLabel=mode.name;
 const particles=Array.from({length:16},(_,index)=>`<i style="--x:${12+(index*67)%83}%;--y:${10+(index*37)%83}%;--size:${7+index%4*4}px;--delay:${-index*.71}s;--duration:${5+index%5*1.5}s"></i>`).join('');
 return `<section class="cosmos-menu" tabindex="-1" aria-label="Menu principal de GOGHOS — The Nightmare Is Coming"><div class="cosmos-stage">
 <img class="cosmos-bg" src="${BASE}bg.jpg" alt="" draggable="false"><div class="cosmos-rays" aria-hidden="true"></div><div class="cosmos-glow" aria-hidden="true"></div><div class="cosmos-sun" aria-hidden="true"></div>
 <svg class="cosmos-panel" width="1920" height="1080" viewBox="0 0 1920 1080" aria-hidden="true"><defs><linearGradient id="cosmos-panel-fill" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#36363d"/><stop offset="1" stop-color="#1d1d22"/></linearGradient><linearGradient id="cosmos-panel-v110" x1="0" y1="0" x2=".7" y2="1"><stop stop-color="#3a1a66"/><stop offset=".55" stop-color="#5a2280"/><stop offset="1" stop-color="#22103f"/></linearGradient></defs><polygon class="cosmos-panel-accent" points="830,185 1150,155 1000,330" fill="#000"/><polygon class="cosmos-panel-boundary" points="${PANEL_POINTS}" fill="url(#cosmos-panel-fill)" stroke="#000" stroke-width="18" stroke-linejoin="round"/><path d="M1012-6 446 1086" stroke="#ffffff22" stroke-width="5"/></svg>
 <div class="cosmos-character-layer"><div class="cosmos-panel-deco" aria-hidden="true"><i class="cosmos-panel-raios"></i><i class="cosmos-panel-pontos"></i></div><div class="cosmos-favorite" aria-hidden="true" style="--face-x:.66;--face-y:.4;--favorite-size:1;--favorite-portrait-size:1">${art('character-0','class="cosmos-favorite-image"')}</div></div>
 <svg class="cosmos-divider" width="1920" height="1080" viewBox="0 0 1920 1080" aria-hidden="true"><defs><linearGradient id="cosmos-arco" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ff9ad5"/><stop offset=".25" stop-color="#ffe27a"/><stop offset=".5" stop-color="#8ff7c7"/><stop offset=".75" stop-color="#9ac8ff"/><stop offset="1" stop-color="#d6b3ff"/></linearGradient></defs><polygon points="${PANEL_POINTS}" fill="none" stroke="#000" stroke-width="18" stroke-linejoin="round"/><polygon class="cosmos-divider-arco" points="${PANEL_POINTS}" fill="none" stroke="url(#cosmos-arco)" stroke-width="5" stroke-linejoin="round"/></svg>
 <span class="cosmos-decor cosmos-profile cosmos-pop${moldura?.prisma?' cosmos-prisma':''}" style="--delay:.7s;${molduraStyle(moldura)};--xp:${(d.xpNivel/100).toFixed(3)}">${art('frame')}<span class="cosmos-profile-initial" aria-hidden="true">G</span>${d.avatar?`<span class="cosmos-profile-avatar" aria-hidden="true"><img src="${safe(d.avatar)}" alt="" draggable="false"></span>`:''}<strong>${safe(title)}</strong><span class="cosmos-profile-name">${safe(d.nome)}</span><span class="cosmos-profile-level" aria-label="Nível ${d.nivel}"><small>Lv</small><b>${d.nivel}</b></span><span class="cosmos-profile-xp" aria-hidden="true"><i></i></span></span>
 <span class="cosmos-decor cosmos-trophies cosmos-pop" style="--delay:.65s" aria-label="${format(state.trophies)} troféus${d.patamar?' · patamar '+safe(d.patamar.nome):''}"><img src="assets/estatisticas-v090/trofeu.webp" alt="" draggable="false"><b>${format(state.trophies)}</b><small>${safe(d.patamar?.nome||'')}</small></span>
 <div class="cosmos-stat cosmos-stat-visuais cosmos-pop" style="--delay:.8s" aria-label="${owned} visuais na coleção">${art('star')}<b>${owned}</b><span>Visuais</span></div>
 <div class="cosmos-stat cosmos-stat-matches cosmos-pop" style="--delay:.85s" aria-label="${count(state.matches)} partidas concluídas">${flame()}<b>${format(state.matches)}</b><span>Partidas</span></div>
 <span class="cosmos-decor cosmos-coins cosmos-pop" style="--delay:.6s">${art('coins')}<b>${format(state.coins)}</b></span>
 <span class="cosmos-decor cosmos-settings cosmos-pop cosmos-button" style="--delay:.6s">${art('dots')}<i></i><i></i><i></i></span>
 <div class="cosmos-logo cosmos-pop" style="--delay:.5s"><div class="cosmos-float"><img src="${BASE}logo.webp" alt="GOGHOS — The Nightmare Is Coming" draggable="false"><i class="cosmos-shine" aria-hidden="true"></i></div></div>
 <div class="cosmos-dock" aria-hidden="true"></div>
 <button type="button" class="cosmos-decor cosmos-shortcut cosmos-passe cosmos-pop cosmos-button" style="--delay:.75s;--passe:${ps.f.toFixed(3)}" aria-label="Passe da Temporada 1 · nível ${ps.nivel}${ps.pendentes?' · '+ps.pendentes+' para resgatar':''}"><span class="cosmos-passe-selo"><img src="assets/menu-v041/season.png" alt="" draggable="false"><b>S1</b></span><span class="cosmos-passe-info"><small>PASSE · TEMPORADA 1</small><strong>Sonho de Unicórnio</strong><span class="cosmos-passe-barra"><i></i><em>Nível <b class="cosmos-passe-nivel">${ps.nivel}</b></em></span></span><i class="cosmos-alerta cosmos-passe-alerta"${ps.pendentes?'':' hidden'}>${ps.pendentes}</i></button>
 <div class="cosmos-shortcuts"><button type="button" class="cosmos-decor cosmos-shortcut cosmos-personagens cosmos-pop cosmos-button" style="--delay:.85s" aria-label="Personagens">${art('deck','class="cosmos-personagens-arte"')}<b class="cosmos-personagens-conta">${d.personagens}/${d.total||29}</b><span>Personagens</span></button><button type="button" class="cosmos-decor cosmos-shortcut cosmos-shop cosmos-pop cosmos-button" style="--delay:.9s" aria-label="Loja">${art('shop')}<span>Loja</span><i class="cosmos-alerta cosmos-loja-alerta"${d.alerta?'':' hidden'}>!</i></button><button type="button" class="cosmos-decor cosmos-shortcut cosmos-deck cosmos-pop cosmos-button" style="--delay:1s" aria-label="Deck">${art('deck')}<span>Deck</span></button><button type="button" class="cosmos-decor cosmos-shortcut cosmos-ranked cosmos-pop cosmos-button" style="--delay:1.1s" aria-label="Ranking${d.podio?' · prêmio do pódio para resgatar':''}">${art('trophy')}<span>Ranked</span><i class="cosmos-alerta cosmos-ranked-alerta"${d.podio?'':' hidden'}>!</i></button></div>
 <span class="cosmos-decor cosmos-mode cosmos-pop cosmos-button" style="--delay:1.2s"><small>${safe(mode.tag)}</small><strong>${safe(modeLabel)}</strong></span>
 <span class="cosmos-decor cosmos-play cosmos-pop cosmos-button" style="--delay:1.3s"><span class="cosmos-float">${art('play')}<b>Play</b></span></span>
 <div class="cosmos-stars" aria-hidden="true">${particles}</div>
 <footer class="cosmos-footer"><span class="cosmos-decor">Crônicas</span><span class="cosmos-decor">The Nightmare Is Coming</span><small>v${safe(G.CONFIG?.version||'')} · Beta</small></footer>
 </div></section>`;
}
function reduced(){
 const prefs=G.PresentationFX?.getPreferences?.();
 if(typeof prefs?.reducedMotion==='boolean')return prefs.reducedMotion;
 return prefs?.motion==='reduced'||prefs?.motion!=='full'&&!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}
function mount(host){
 const menu=host?.matches?.('.cosmos-menu')?host:host?.querySelector?.('.cosmos-menu');
 if(!menu)return false;
 if(active?.menu===menu)return true;
 detach();
 const s={menu,host,busy:false,raf:null,animations:new Set(),listeners:[],observer:null,layout:'landscape'};active=s;
 const listen=(target,type,handler,options)=>{target?.addEventListener?.(type,handler,options);s.listeners.push(()=>target?.removeEventListener?.(type,handler,options));};
 const fit=()=>{
  if(active!==s)return;
  const rect=menu.getBoundingClientRect(),width=rect.width||globalThis.innerWidth||1920,height=rect.height||globalThis.innerHeight||1080;
  s.layout=width<height?'portrait':'landscape';menu.dataset.layout=s.layout;
  menu.style.setProperty('--cosmos-scale',String(Math.min(width/1920,height/1080)));
  s.desktop?.fit();
  // Use the rendered SVG edge, including its portrait letterboxing and stage scale.
  const stage=menu.querySelector('.cosmos-stage'),boundary=menu.querySelector('.cosmos-panel-boundary');
  const desktop=width>=900&&width>=height&&matchMedia('(hover: hover) and (pointer: fine)').matches;
  const canPlay=desktop||new URLSearchParams(globalThis.location?.search).get('menu')==='1';
  menu.querySelector('.cosmos-mode strong').textContent=canPlay?'4×4':'5×5';
  const play=menu.querySelector('.cosmos-play'),tag=canPlay?'BUTTON':'SPAN';
  if(play.tagName!==tag){
   const control=document.createElement(tag.toLowerCase());
   control.className=play.className;control.style.cssText=play.style.cssText;control.innerHTML=play.innerHTML;
   if(canPlay){control.type='button';control.setAttribute('aria-label','Play — abrir batalha 4 contra 4');}
   play.replaceWith(control);
  }
  const points=desktop?'0,0 985,0 795,202 1145,162 420,1080 0,1080':PANEL_POINTS;
  boundary.setAttribute('points',points);for(const polygon of menu.querySelectorAll('.cosmos-divider polygon'))polygon.setAttribute('points',points);
  for(const [selector,name] of [['.cosmos-shop>img','shop'],['.cosmos-deck>img','deck']])menu.querySelector(selector).src=desktop?'assets/menu-v041/'+name+'.png':BASE+name+'.webp';
  // v1.1.0: o menu repaginado (Passe, Personagens, troféus, perfil novo) é só do computador; o celular fica como era.
  s.pc=desktop;
  const matrix=boundary.getScreenCTM(),bounds=stage.getBoundingClientRect();
  if(matrix&&bounds.width&&bounds.height){
   const points=Array.from(boundary.points,point=>{
    const x=(matrix.a*point.x+matrix.c*point.y+matrix.e-bounds.left)*stage.clientWidth/bounds.width;
    const y=(matrix.b*point.x+matrix.d*point.y+matrix.f-bounds.top)*stage.clientHeight/bounds.height;
    return x+'px '+y+'px';
   });
   menu.querySelector('.cosmos-character-layer').style.clipPath='polygon('+points.join(',')+')';
  }
 };
 const preferences=()=>{
  const value=reduced();menu.classList.toggle('cosmos-reduced',value);
  if(value){for(const animation of [...s.animations])animation.cancel();s.animations.clear();s.busy=false;}
 };
 const visibility=()=>{
  const hidden=!!globalThis.document?.hidden;menu.classList.toggle('cosmos-paused',hidden);
  for(const animation of s.animations)animation[hidden?'pause':'play']?.();
 };
 // v1.0.0: atalhos da conta. A tela aberta fica por cima do menu; ao fechar, o menu relê a conta.
 listen(menu,'click',event=>{
  const atalho=event.target.closest?.('button.cosmos-shortcut');
  if(!atalho||active!==s||G.IntroPresenter?.isActive?.()||menu.closest('[inert]'))return;
  const has=c=>atalho.classList.contains(c);
  const [tela,extra]=has('cosmos-shop')?[globalThis.GoghosLoja,{}]:has('cosmos-passe')?[globalThis.GoghosPasse,{}]:
   has('cosmos-personagens')?[globalThis.GoghosDeck,{aba:'personagens'}]:has('cosmos-deck')?[globalThis.GoghosDeck,s.pc?{aba:'apoios'}:{}]:[globalThis.GoghosRank,{}];
  tela?.abrir?.({...extra,aoFechar:()=>{refresh();try{atalho.focus({preventScroll:true});}catch{}}});
 });
 const refresh=()=>{
  if(active!==s)return;
  const d=data(),{state,title,moldura,visuais}=d,ps=passeInfo(d.passe);
  const setText=(sel,value)=>{const el=menu.querySelector(sel);if(el)el.textContent=value;};
  setText('.cosmos-coins>b',format(state.coins));setText('.cosmos-stat-visuais>b',String(visuais));setText('.cosmos-stat-matches>b',format(state.matches));
  setText('.cosmos-profile>strong',title);setText('.cosmos-profile-name',d.nome);setText('.cosmos-profile-level>b',String(d.nivel));
  menu.querySelector('.cosmos-profile-level')?.setAttribute('aria-label','Nível '+d.nivel);
  setText('.cosmos-trophies>b',format(state.trophies));setText('.cosmos-trophies>small',d.patamar?.nome||'');
  menu.querySelector('.cosmos-trophies')?.setAttribute('aria-label',format(state.trophies)+' troféus'+(d.patamar?' · patamar '+d.patamar.nome:''));
  setText('.cosmos-personagens-conta',d.personagens+'/'+(d.total||29));
  setText('.cosmos-passe-nivel',String(ps.nivel));
  const passe=menu.querySelector('.cosmos-passe');
  if(passe){passe.style.setProperty('--passe',ps.f.toFixed(3));passe.setAttribute('aria-label','Passe da Temporada 1 · nível '+ps.nivel+(ps.pendentes?' · '+ps.pendentes+' para resgatar':''));
   const al=passe.querySelector('.cosmos-passe-alerta');if(al){al.hidden=!ps.pendentes;al.textContent=String(ps.pendentes);}}
  const lojaAlerta=menu.querySelector('.cosmos-loja-alerta');if(lojaAlerta)lojaAlerta.hidden=!d.alerta;
  const rankAlerta=menu.querySelector('.cosmos-ranked-alerta');if(rankAlerta){rankAlerta.hidden=!d.podio;menu.querySelector('.cosmos-ranked')?.setAttribute('aria-label','Ranking'+(d.podio?' · prêmio do pódio para resgatar':''));}
  menu.querySelector('.cosmos-stat-visuais')?.setAttribute('aria-label',visuais+' visuais na coleção');
  menu.querySelector('.cosmos-stat-matches')?.setAttribute('aria-label',count(state.matches)+' partidas concluídas');
  const profile=menu.querySelector('.cosmos-profile');
  if(profile){for(const [k,v] of Object.entries(molduraVars(moldura)))profile.style.setProperty(k,v);profile.classList.toggle('cosmos-prisma',!!moldura?.prisma);profile.style.setProperty('--xp',(d.xpNivel/100).toFixed(3));}
 };
 listen(globalThis,'goghos:conta',refresh);
 listen(globalThis,'storage',refresh);
 listen(menu,'click',event=>{
  if(!event.target.closest?.('button.cosmos-play')||active!==s||G.IntroPresenter?.isActive?.()||menu.closest('[inert]'))return;
  // Fade para a tela de recarregamento antes de abrir a arena.
  if(globalThis.GoghosRecarga)globalThis.GoghosRecarga.ir('arena-batalha.html?from=menu');else globalThis.location.assign('arena-batalha.html?from=menu');
 });
 listen(menu,'pointerdown',event=>{if(event.target.closest?.('.cosmos-decor'))G.PresentationFX?.interaction?.('click');});
 listen(menu,'pointerover',event=>{if(event.pointerType==='touch')return;const button=event.target.closest?.('.cosmos-button');if(button&&button!==s.hovered){s.hovered=button;G.PresentationFX?.interaction?.('hover');}});
 listen(menu,'pointerleave',()=>{s.hovered=null;});
 listen(globalThis,'goghos:presentation-preferences',preferences);
 listen(globalThis.document,'visibilitychange',visibility);
 if(typeof ResizeObserver==='function'){s.observer=new ResizeObserver(fit);s.observer.observe(menu);}else listen(globalThis,'resize',fit);
 fit();preferences();visibility();
 // v1.9.0: fecha a temporada que terminou (o aviso do pódio aparece no botão Ranked pelo evento da conta).
 try{globalThis.GoghosPlacar?.fecharTemporada?.()?.then?.(refresh,()=>{});}catch{}
 s.desktop=G.DesktopCharacter?.mount(menu);
 const enter=()=>{if(active===s){s.raf=null;menu.classList.add('cosmos-ready');s.desktop?.enter();}};
 if(typeof requestAnimationFrame==='function')s.raf=requestAnimationFrame(enter);else enter();
 return true;
}
function detach(){
 const s=active;if(!s)return;
 s.desktop?.destroy();active=null;if(s.raf!==null)globalThis.cancelAnimationFrame?.(s.raf);s.observer?.disconnect();
 for(const remove of s.listeners)remove();for(const animation of [...s.animations])animation.cancel();s.animations.clear();
 s.menu.classList.remove('cosmos-ready');s.menu.classList.add('cosmos-paused');
}
G.CosmosMenu=Object.freeze({html,mount,detach,getDebugState:()=>({active:!!active,layout:active?.layout||null,animations:active?.animations.size||0,listeners:active?.listeners.length||0,observer:!!active?.observer})});
})(globalThis.GOGHOS);
