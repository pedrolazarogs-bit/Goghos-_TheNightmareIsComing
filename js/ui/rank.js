/* GOGHOS · Tela de Ranking da arena (v0.99.13), aberta pelo botão Ranking da tela de modos.
   Substitui a tabela simples da v0.99.12: pódio animado dos três primeiros (coroa, brilho e faíscas), painel do jogador
   com apelido editável, Tier pela faixa de troféus e barra até o próximo Tier, e a lista completa em placas inclinadas
   com a linha do jogador destacada. Dados: GoghosPlacar.standings(). Esc ou Voltar fecha e devolve o foco. */
(function(root){
'use strict';
const doc=root.document;
const ESTRELA='assets/menu-v036/star.webp',TROFEU='assets/estatisticas-v090/trofeu.webp';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=new Intl.NumberFormat('pt-BR');
let aberta=null;

function prefs(){try{return root.GOGHOS?.PresentationFX?.getPreferences?.()||{};}catch{return {};}}
const calmo=()=>!!prefs().reducedMotion||!!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
// Sons curtos sintetizados (sem arquivos), no volume das preferências do jogo; mudo quando o som está desligado.
let ctx=null;
function som(tipo){
 const p=prefs();if(p.muted||p.volume===0)return;
 try{
  const AC=root.AudioContext||root.webkitAudioContext;if(!AC)return;
  ctx??=new AC();if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  const v=Number.isFinite(p.volume)?p.volume:.8,t0=ctx.currentTime+.01;
  const notas={abre:[[300,620,0,.22,'triangle',.08]],degrau:[[196,262,0,.16,'square',.05]],coroa:[[784,1046,0,.25,'triangle',.08],[1046,1318,.09,.3,'triangle',.07],[1318,1568,.18,.42,'sine',.07]],
   toque:[[660,880,0,.08,'triangle',.05]],salvo:[[523,784,0,.15,'triangle',.07],[784,1046,.08,.2,'triangle',.06]]}[tipo]||[];
  for(const [de,para,atraso,dur,forma,ganho] of notas){
   const o=ctx.createOscillator(),g=ctx.createGain(),t=t0+atraso;
   o.type=forma;o.frequency.setValueAtTime(de,t);o.frequency.exponentialRampToValueAtTime(para,t+dur);
   g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(ganho*v,t+.015);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
   o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+dur+.02);
  }
 }catch{}
}
function estrelas(n){
 let h='';for(let i=0;i<n;i++){const x=(i*397+83)%1000/10,y=(i*613+29)%1000/10;
  h+='<i style="left:'+x+'%;top:'+y+'%;--s:'+(.5+(i*37%10)/12).toFixed(2)+';--t:'+(2.4+(i%5)*.7).toFixed(1)+'s;--a:-'+(i*.37%3).toFixed(2)+'s"></i>';}
 return h;
}
function escala(tela){const k=Math.min(root.innerWidth/1920,root.innerHeight/1080);tela.style.setProperty('--k',String(Math.max(.2,k)));}
function contar(el,alvo,dur=900,atraso=0){
 if(!el)return;
 if(calmo()||!(alvo>0)){el.textContent=nf.format(alvo);return;}
 el.textContent='0';
 const ini=performance.now()+atraso;
 const passo=t=>{if(!el.isConnected)return;const f=Math.min(1,Math.max(0,(t-ini)/dur));el.textContent=nf.format(Math.round(alvo*(1-Math.pow(1-f,3))));if(f<1)root.requestAnimationFrame(passo);};
 root.requestAnimationFrame(passo);
}
function faiscas(camada,x,y,cor,n=14){
 if(calmo())return;
 for(let i=0;i<n;i++){
  const a=i/n*Math.PI*2,r=70+(i*53%60),f=doc.createElement('i');
  f.style.cssText='--x:'+x+'px;--y:'+y+'px;--dx:'+Math.round(Math.cos(a)*r)+'px;--dy:'+Math.round(Math.sin(a)*r)+'px;--t:'+(10+i%4*4)+'px;--c:'+cor+';--a:'+(i%3*.04)+'s';
  camada.append(f);f.addEventListener('animationend',()=>f.remove(),{once:true});
 }
}

function degrau(row,lugar){
 if(!row)return '';
 return '<div class="rank-degrau'+(row.human?' voce':'')+'" data-lugar="'+lugar+'">'+
  (lugar===1?'<img class="rank-coroa" src="'+ESTRELA+'" alt="">':'')+
  '<div class="rank-avatar"><img src="'+esc(row.avatar)+'" alt=""></div>'+
  '<p class="rank-nome-podio">'+esc(row.name)+'</p>'+
  '<p class="rank-trofeus-podio"><img src="'+TROFEU+'" alt=""><span data-contar="'+row.trophies+'">'+nf.format(row.trophies)+'</span></p>'+
  '<div class="rank-bloco"><b>'+lugar+'</b></div></div>';
}
function linha(row,i,P){
 const tier=P.TIERS.find(t=>t.id===row.tier)||P.TIERS[0];
 return '<li class="rank-linha'+(row.human?' voce':'')+'" data-lugar="'+row.rank+'" data-id="'+esc(row.id)+'" style="--i:'+Math.min(i,16)+'" aria-label="'+
  esc(row.rank+'º · '+row.name+(row.human?' (você)':'')+' · Tier '+row.tier+' · '+row.trophies+' troféus · '+row.wins+' vitórias e '+row.losses+' derrotas')+'">'+
  '<span class="rank-pos"><span>'+row.rank+'</span></span>'+
  '<span class="rank-quem"><i><img src="'+esc(row.avatar)+'" alt=""></i><span>'+esc(row.name)+'</span>'+(row.human?'<em>VOCÊ</em>':'')+'</span>'+
  '<span class="rank-tier"><img src="'+tier.icon+'" alt="Tier '+tier.id+'"></span>'+
  '<span class="rank-trofeu"><img src="'+TROFEU+'" alt="">'+nf.format(row.trophies)+'</span>'+
  '<span class="rank-v">'+nf.format(row.wins)+'</span><span class="rank-d">'+nf.format(row.losses)+'</span>'+
  '<span class="rank-pct">'+(row.winRate===null?'—':row.winRate+'%')+'</span></li>';
}
function painel(eu,total,P){
 const tier=P.TIERS.find(t=>t.id===eu.tier)||P.TIERS[0],prox=P.nextTier(eu.trophies);
 const base=tier.min,falta=prox?prox.min-eu.trophies:0,frac=prox?Math.max(0,Math.min(1,(eu.trophies-base)/(prox.min-base))):1;
 return '<div class="rank-eu-topo"><div class="rank-eu-avatar"><img src="'+esc(eu.avatar)+'" alt=""></div>'+
  '<div class="rank-eu-quem"><small>Seu apelido</small><p class="rank-eu-nome"><span>'+esc(eu.name)+'</span>'+
  '<button type="button" class="rank-lapis" aria-label="Editar apelido" title="Editar apelido">✎</button></p>'+
  '<input class="rank-eu-campo" type="text" maxlength="16" spellcheck="false" autocomplete="off" aria-label="Novo apelido" value="'+esc(P.nickname())+'" placeholder="Jogador"></div>'+
  '<div class="rank-eu-lugar"><b>'+eu.rank+'º</b>de '+total+'</div>'+
  '<img class="rank-eu-tier" src="'+tier.icon+'" alt="Tier '+tier.id+'"></div>'+
  '<div class="rank-eu-baixo"><span class="rank-eu-trofeus"><img src="'+TROFEU+'" alt=""><span data-contar="'+eu.trophies+'">'+nf.format(eu.trophies)+'</span></span>'+
  '<span>'+eu.wins+'V · '+eu.losses+'D</span><span class="rank-barra" role="progressbar" aria-label="Progresso até o próximo Tier" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(frac*100)+'"><i data-frac="'+frac+'"></i></span></div>'+
  '<p class="rank-barra-texto">'+(prox?'Faltam '+nf.format(falta)+' troféus para o Tier '+prox.id:'Tier máximo alcançado!')+'</p>';
}

function montar(tela){
 const P=root.GoghosPlacar,rows=P.standings(),eu=rows.find(r=>r.human);
 const palco=tela.querySelector('.rank-palco');
 palco.querySelector('.rank-podio').innerHTML=degrau(rows[1],2)+degrau(rows[0],1)+degrau(rows[2],3)+'<div class="rank-faiscas"></div>';
 palco.querySelector('.rank-lista').innerHTML=rows.map((r,i)=>linha(r,i,P)).join('');
 palco.querySelector('.rank-eu').innerHTML=painel(eu,rows.length,P);
 ligarApelido(tela);
 return {rows,eu};
}
function animar(tela){
 const podio=tela.querySelector('.rank-podio');
 tela.querySelectorAll('[data-contar]').forEach((el,i)=>contar(el,Number(el.dataset.contar),1000,calmo()?0:500+i*120));
 const barra=tela.querySelector('.rank-barra i');
 root.requestAnimationFrame(()=>{if(barra)barra.style.width=(Number(barra.dataset.frac)*100).toFixed(1)+'%';});
 if(calmo())return;
 const t=[];
 t.push(setTimeout(()=>som('degrau'),400),setTimeout(()=>som('degrau'),560),setTimeout(()=>som('degrau'),760));
 t.push(setTimeout(()=>{som('coroa');faiscas(podio.querySelector('.rank-faiscas'),390,40,'#ffe58a',18);},1400));
 tela._timers=t;
}
function rolarAteVoce(tela){
 const lista=tela.querySelector('.rank-lista'),voce=lista.querySelector('.rank-linha.voce');
 if(!voce)return;
 const alvo=voce.offsetTop-lista.clientHeight/2+voce.offsetHeight/2;
 lista.style.scrollBehavior='auto';lista.scrollTop=Math.max(0,alvo);lista.style.scrollBehavior='';
}
function ligarApelido(tela){
 const eu=tela.querySelector('.rank-eu'),lapis=eu.querySelector('.rank-lapis'),campo=eu.querySelector('.rank-eu-campo');
 const editar=()=>{eu.classList.add('editando');campo.value=root.GoghosPlacar.nickname();campo.focus();campo.select();som('toque');};
 const salvar=ok=>{
  if(!eu.classList.contains('editando'))return;
  eu.classList.remove('editando');
  if(ok){root.GoghosPlacar.setNickname(campo.value);som('salvo');}
  const lista=tela.querySelector('.rank-lista'),topo=lista.scrollTop;
  montar(tela);
  tela.querySelectorAll('.rank-linha,.rank-degrau,.rank-avatar,.rank-coroa,.rank-eu,.rank-eu-tier').forEach(el=>el.style.animation='none');
  tela.querySelectorAll('[data-contar]').forEach(el=>{el.textContent=nf.format(Number(el.dataset.contar));});
  const barra=tela.querySelector('.rank-barra i');if(barra){barra.style.transition='none';barra.style.width=(Number(barra.dataset.frac)*100).toFixed(1)+'%';}
  tela.querySelector('.rank-lista').scrollTop=topo;
  tela.querySelector('.rank-lapis')?.focus();
 };
 lapis.addEventListener('click',editar);
 campo.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();salvar(true);}else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();salvar(false);}});
 campo.addEventListener('blur',()=>salvar(true));
}

function abrir(op={}){
 if(aberta)return aberta;
 if(!root.GoghosPlacar||!doc?.body)return null;
 const volta=doc.activeElement;
 const tela=doc.createElement('div');
 tela.className='rank'+(calmo()?' calmo':'');
 tela.setAttribute('role','dialog');tela.setAttribute('aria-modal','true');tela.setAttribute('aria-labelledby','rank-titulo');
 tela.innerHTML='<div class="rank-ceu" aria-hidden="true"></div><div class="rank-raios" aria-hidden="true"></div><div class="rank-pontos" aria-hidden="true">'+estrelas(30)+'</div>'+
  '<div class="rank-palco">'+
   '<h2 class="rank-titulo" id="rank-titulo">Ranking</h2>'+
   '<p class="rank-sub">Temporada da arena · troféus das séries contra bots</p>'+
   '<button type="button" class="rank-voltar"><span>← Voltar</span></button>'+
   '<div class="rank-podio" aria-label="Pódio"></div>'+
   '<section class="rank-eu" aria-label="Sua posição"></section>'+
   '<section class="rank-lista-caixa" aria-label="Classificação completa"><div class="rank-cabeca" aria-hidden="true"><span>Pos.</span><span>Jogador</span><span>Tier</span><span>Troféus</span><span>V</span><span>D</span><span>Vitória</span></div>'+
    '<ol class="rank-lista" tabindex="0" aria-label="Classificação local"></ol></section>'+
   '<p class="rank-dica">Vença séries no modo 1 Jogador para subir. Os bots também ganham e perdem troféus quando enfrentam você.</p>'+
  '</div>';
 doc.body.append(tela);
 escala(tela);
 const redimensiona=()=>escala(tela);
 root.addEventListener('resize',redimensiona);
 montar(tela);
 rolarAteVoce(tela);
 animar(tela);
 som('abre');
 const fechar=()=>{
  if(!tela.isConnected||tela.classList.contains('saindo'))return;
  root.removeEventListener('resize',redimensiona);
  (tela._timers||[]).forEach(clearTimeout);
  const fim=()=>{tela.remove();aberta=null;try{volta?.focus?.({preventScroll:true});}catch{}op.aoFechar?.();};
  if(calmo())fim();else{tela.classList.add('saindo');setTimeout(fim,260);}
 };
 tela.querySelector('.rank-voltar').addEventListener('click',fechar);
 tela.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!tela.querySelector('.rank-eu.editando')){e.preventDefault();fechar();}
  else if(e.key==='Tab'){
   const itens=[...tela.querySelectorAll('button,input,[tabindex="0"]')].filter(el=>el.offsetParent!==null);
   if(!itens.length)return;
   const i=itens.indexOf(doc.activeElement),alvo=e.shiftKey?(i<=0?itens.at(-1):null):(i===itens.length-1?itens[0]:null);
   if(alvo){e.preventDefault();alvo.focus();}
  }
  e.stopPropagation();
 });
 tela.querySelector('.rank-voltar').focus({preventScroll:true});
 aberta={tela,fechar};
 return aberta;
}
function fechar(){aberta?.fechar();}
root.GoghosRank=Object.freeze({abrir,fechar,aberta:()=>!!aberta});
})(globalThis);
