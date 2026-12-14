/* GOGHOS · Tela de Ranking da arena (v0.99.13), aberta pelo botão Ranking da tela de modos.
   Substitui a tabela simples da v0.99.12: pódio animado dos três primeiros (coroa, brilho e faíscas), painel do jogador
   com apelido editável, Tier pela faixa de troféus e barra até o próximo Tier, e a lista completa em placas inclinadas
   com a linha do jogador destacada. Dados: GoghosPlacar.standings(). Esc ou Voltar fecha e devolve o foco.
   v1.9.0 (pedido do autor): prêmios do pódio da temporada. O botão da temporada mostra o prazo e abre os prêmios do 1º,
   2º e 3º lugar; cada degrau do pódio leva a etiqueta do prêmio. Quando a temporada termina, o Ranking congela
   (GoghosPlacar.fecharTemporada) e o mesmo botão mostra o pódio final; quem ficou no pódio resgata ali o prêmio
   (moedas, Booster grátis, título e moldura), com a revelação. */
(function(root){
'use strict';
const doc=root.document;
const ESTRELA='assets/menu-v036/star.webp',TROFEU='assets/estatisticas-v090/trofeu.webp';
const MOEDA='assets/estatisticas-v090/moeda.webp',MOLDURA='assets/menu-v036/frame.webp';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=new Intl.NumberFormat('pt-BR');
let aberta=null;
// v1.2.0: ranks do Ranked (Madeira … Daly Master 2), pelos pontos de Ranked de cada conta.
const RANKS=()=>root.GoghosConta?.RANKS?.lista||root.GoghosEconomia?.RANKS?.lista||[];
const rankPorId=id=>RANKS().find(r=>r.id===id)||RANKS()[0]||null;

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

// v1.9.0: situação do pódio da temporada (prêmios, prazo, pódio final e resgate) pela conta de quem joga.
function podioSt(){try{return root.GoghosConta?.podio?.()||null;}catch{return null;}}
function tempo(ms){
 const m=Math.max(0,Math.ceil(ms/60000)),d=Math.floor(m/1440),h=Math.floor(m%1440/60),mi=m%60;
 return d?d+'d '+h+'h':h?h+'h '+mi+'min':mi+'min';
}
const mil=n=>n>=1000&&n%1000===0?nf.format(n/1000)+' mil':nf.format(n);
function etiqueta(pr){
 if(!pr)return '';
 return '<span class="rank-degrau-premio" aria-hidden="true"><img src="'+MOEDA+'" alt=""><b>'+mil(pr.moedas)+'</b><small>+ '+esc(pr.boosterNome.replace(' Booster',''))+'</small></span>';
}
function degrau(row,lugar,pr=null){
 if(!row)return '';
 return '<div class="rank-degrau'+(row.human?' voce':'')+'" data-lugar="'+lugar+'">'+etiqueta(pr)+
  (lugar===1?'<img class="rank-coroa" src="'+ESTRELA+'" alt="">':'')+
  '<div class="rank-avatar"><img src="'+esc(row.avatar)+'" alt=""></div>'+
  '<p class="rank-nome-podio">'+esc(row.name)+'</p>'+
  '<p class="rank-trofeus-podio"><img src="'+TROFEU+'" alt=""><span data-contar="'+row.trophies+'">'+nf.format(row.trophies)+'</span></p>'+
  '<div class="rank-bloco"><b>'+lugar+'</b></div></div>';
}
function linha(row,i,P){
 const tier=P.TIERS.find(t=>t.id===row.tier)||P.TIERS[0],rk=rankPorId(row.rankId);
 // v1.0.0: a linha de um bot abre a ficha da conta dele (moedas, coleção, nível de jogo e histórico).
 return '<li class="rank-linha'+(row.human?' voce':' bot')+'" data-lugar="'+row.rank+'" data-id="'+esc(row.id)+'" style="--i:'+Math.min(i,16)+'"'+(row.human?'':' tabindex="0" role="button"')+' aria-label="'+
  esc(row.rank+'º · '+row.name+(row.human?' (você)':'')+' · Tier '+row.tier+(rk?' · Rank '+rk.nome:'')+' · '+row.trophies+' troféus · '+row.wins+' vitórias e '+row.losses+' derrotas'+(row.human?'':' · ver a conta'))+'">'+
  '<span class="rank-pos"><span>'+row.rank+'</span></span>'+
  '<span class="rank-quem"><i><img src="'+esc(row.avatar)+'" alt=""></i><span>'+esc(row.name)+'</span>'+(row.human?'<em>VOCÊ</em>':'')+'</span>'+
  '<span class="rank-tier"><img src="'+tier.icon+'" alt="Tier '+tier.id+'"></span>'+
  '<span class="rank-rank">'+(rk?'<img src="'+esc(rk.icone)+'" alt="Rank '+esc(rk.nome)+'" title="'+esc(rk.nome)+' · '+nf.format(row.rankedPoints||0)+' pontos">':'')+'</span>'+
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

// v1.2.0: selo do seu rank do Ranked (abre a escada com os 7 ranks).
function selo(eu){
 const rk=rankPorId(eu.rankId);if(!rk)return '';
 return '<img src="'+esc(rk.icone)+'" alt=""><span><small>Seu rank no Ranked</small><b>'+esc(rk.nome)+'</b><em>'+nf.format(eu.rankedPoints||0)+' pontos</em></span>';
}
function escada(tela){
 const C=root.GoghosConta,st=C?.rank?.();if(!st)return;
 const P=C.RANKS.pontos,lista=RANKS();
 const caixa=doc.createElement('div');caixa.className='rank-detalhe';
 caixa.setAttribute('role','dialog');caixa.setAttribute('aria-modal','true');caixa.setAttribute('aria-labelledby','rank-escada-titulo');
 caixa.innerHTML='<div class="rank-ficha rank-escada"><button type="button" class="rank-fechar" aria-label="Fechar">×</button>'+
  '<h3 id="rank-escada-titulo">Ranks do Ranked</h3>'+
  '<ol class="rank-degraus">'+lista.map((r,i)=>'<li class="'+(r.id===st.rank.id?'atual':i<st.indice?'feito':'')+'" style="--i:'+i+';--c:'+r.cor+'"'+(r.id===st.rank.id?' aria-current="true"':'')+'>'+
   '<img src="'+esc(r.icone)+'" alt=""><b>'+esc(r.nome)+'</b><span>'+nf.format(r.min)+'+ pontos</span>'+(r.id===st.rank.id?'<em>VOCÊ</em>':'')+'</li>').join('')+'</ol>'+
  '<div class="rank-escada-voce"><p><b>'+nf.format(st.pontos)+'</b> pontos de Ranked · '+esc(st.rank.nome)+'</p>'+
   '<span class="rank-barra" role="progressbar" aria-label="Progresso até o próximo rank" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(st.fracao*100)+'"><i style="width:'+(st.fracao*100).toFixed(1)+'%"></i></span>'+
   '<p>'+(st.proximo?'Faltam '+nf.format(st.falta)+' pontos para '+esc(st.proximo.nome)+'.':'Rank máximo: Daly Master 2!')+'</p></div>'+
  '<p class="rank-ficha-nota">Só as séries Ranked mexem nos pontos: vitória +'+P.vitoria+' e derrota −'+P.derrota+'; o MVP ganha +'+P.mvp+' e o SVP perde '+P.svp+' a menos. Os pontos não ficam negativos, e o rank sobe ou cai com eles.</p>'+
 '</div>';
 tela.querySelector('.rank-palco').append(caixa);
 som('coroa');
 const origem=doc.activeElement;
 const fecha=()=>{caixa.remove();try{origem?.focus?.({preventScroll:true});}catch{}};
 caixa.querySelector('.rank-fechar').addEventListener('click',fecha);
 caixa.addEventListener('click',e=>{if(e.target===caixa)fecha();});
 caixa.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();fecha();}});
 caixa.querySelector('.rank-fechar').focus({preventScroll:true});
}
// Ficha da conta de um bot: tudo o que ele ganhou, comprou e jogou (js/ui/placar.js).
function fichaBot(tela,row){
 const P=root.GoghosPlacar,C=root.GoghosConta,K=root.GoghosCatalogo,S=root.GoghosSupports||[];
 const tier=P.TIERS.find(t=>t.id===row.tier)||P.TIERS[0],total=C?.COLECAO?.length||29,rk=rankPorId(row.rankId);
 const nomeApoio=id=>S.find(c=>c.id===id)?.name||id;
 const quando=t=>{try{return new Date(t).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'});}catch{return '';}};
 const nivel=Math.round((row.skill||0)*100);
 const caixa=doc.createElement('div');caixa.className='rank-detalhe';
 caixa.setAttribute('role','dialog');caixa.setAttribute('aria-modal','true');caixa.setAttribute('aria-label','Conta de '+row.name);
 caixa.innerHTML='<div class="rank-ficha"><button type="button" class="rank-fechar" aria-label="Fechar">×</button>'+
  '<header><div class="rank-avatar"><img src="'+esc(row.avatar)+'" alt=""></div><div><h3>'+esc(row.name)+'</h3><p>'+row.rank+'º lugar · Tier '+esc(tier.id)+(row.ranked?' · Ranked liberado':' · ainda no Casual')+(rk?' · Rank '+esc(rk.nome):'')+'</p></div>'+
   '<img class="rank-ficha-tier" src="'+tier.icon+'" alt="Tier '+esc(tier.id)+'">'+(rk?'<img class="rank-ficha-rank" src="'+esc(rk.icone)+'" alt="Rank '+esc(rk.nome)+'">':'')+'</header>'+
  '<ul class="rank-ficha-numeros">'+
   [['Troféus',nf.format(row.trophies)],['Pontos de Ranked',nf.format(row.rankedPoints||0)],['Moedas',nf.format(row.coins||0)],['Vitórias / derrotas',row.wins+' / '+row.losses],['Vitórias',row.winRate===null?'—':row.winRate+'%'],
    ['Séries',nf.format(row.matches||0)],['Nível de jogo',nivel+'%']].map(([n,v])=>'<li><b>'+esc(v)+'</b><span>'+esc(n)+'</span></li>').join('')+'</ul>'+
  '<p class="rank-ficha-nota">O nível de jogo só muda as decisões do bot na seleção e na batalha (mais jogadas pensadas); os atributos dos personagens são os mesmos de todos.</p>'+
  '<section><h4>Personagens · '+row.characters.length+' / '+total+'</h4><div class="rank-ficha-herois">'+
   row.characters.map(n=>{const c=K?.porNome?.(n);return '<span data-r="'+esc(c?.raridade||'')+'" title="'+esc(n)+'">'+(c?'<img class="'+(c.inteira?'':'carta')+'" src="'+esc(c.arte)+'" alt="">':'')+'<b>'+esc(n)+'</b></span>';}).join('')+'</div></section>'+
  '<section><h4>Cartas de apoio · '+row.supports.length+'</h4><p class="rank-ficha-apoios">'+row.supports.map(id=>esc(nomeApoio(id))).join(' · ')+'</p></section>'+
  '<section><h4>Histórico</h4><ol class="rank-ficha-historico">'+((row.history||[]).slice(0,10).map(h=>'<li><time>'+esc(quando(h.t))+'</time>'+esc(h.texto)+'</li>').join('')||'<li>Nenhuma série ainda.</li>')+'</ol></section>'+
 '</div>';
 tela.querySelector('.rank-palco').append(caixa);
 som('toque');
 const origem=doc.activeElement;
 const fecha=()=>{caixa.remove();try{origem?.focus?.({preventScroll:true});}catch{}};
 caixa.querySelector('.rank-fechar').addEventListener('click',fecha);
 caixa.addEventListener('click',e=>{if(e.target===caixa)fecha();});
 caixa.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();fecha();}});
 caixa.querySelector('.rank-fechar').focus({preventScroll:true});
}
// ——— Pódio da temporada (v1.9.0) ———
function temporada(tela,st=podioSt()){
 const b=tela.querySelector('.rank-temporada');if(!b)return;
 if(!st){b.hidden=true;return;}
 b.hidden=false;b.dataset.estado=st.pode?'resgatar':st.fechado?'final':'aberta';
 const topo=st.fechado?'Temporada '+st.numero+' encerrada':'Temporada '+st.numero+(st.restanteMs===null?'':' · termina em '+tempo(st.restanteMs));
 const acao=st.pode?'Resgatar prêmio do pódio':st.fechado?'Ver o pódio final':'Prêmios do pódio';
 const baixo=st.pode?st.lugar+'º lugar · '+nf.format(st.meu.moedas)+' moedas e mais':st.fechado?(st.noPodio?'Prêmio do '+st.lugar+'º lugar resgatado':'Você terminou em '+st.lugar+'º'):'1º, 2º e 3º lugar ganham prêmios';
 b.innerHTML='<span class="rank-temporada-medalha" aria-hidden="true">'+(st.fechado&&st.lugar?'<b>'+st.lugar+'º</b>':'<img src="'+TROFEU+'" alt="">')+'</span>'+
  '<span class="rank-temporada-texto"><small>'+esc(topo)+'</small><b>'+esc(acao)+'</b><em>'+esc(baixo)+'</em></span>';
 b.setAttribute('aria-label',topo+'. '+acao+'. '+baixo+'.');
}
function moldurinha(c){
 return '<span class="rank-premio-moldura'+(c?.prisma?' prisma':'')+'" style="--filtro:'+esc(c?.filtro||'none')+';--brilho:'+esc(c?.brilho||'#fff')+'"><img src="'+MOLDURA+'" alt="" draggable="false"><i>G</i></span>';
}
function cartaoPremio(st,pr,i){
 const venc=st.fechado?st.podio.find(r=>r.lugar===pr.lugar):null,meu=st.fechado&&st.lugar===pr.lugar;
 const tit=pr.cosmeticos.find(c=>c.tipo==='titulo'),mol=pr.cosmeticos.find(c=>c.tipo==='moldura');
 return '<li class="rank-premio'+(meu?' meu':'')+'" data-lugar="'+pr.lugar+'" style="--medalha:'+esc(pr.medalha)+';--i:'+i+'">'+
  '<div class="rank-premio-topo"><span class="rank-premio-medalha"><b>'+pr.lugar+'</b></span><h4>'+esc(pr.nome)+'</h4></div>'+
  (venc?'<div class="rank-premio-quem"><i><img src="'+esc(venc.avatar)+'" alt=""></i><span><b>'+esc(venc.name)+'</b><small><img src="'+TROFEU+'" alt="">'+nf.format(venc.trophies)+'</small></span>'+(venc.human?'<em>VOCÊ</em>':'')+'</div>':'')+
  '<ul class="rank-premio-itens">'+
   '<li class="rank-premio-moedas"><img src="'+MOEDA+'" alt=""><span><b>'+nf.format(pr.moedas)+'</b>moedas</span></li>'+
   '<li class="rank-premio-booster" data-pack="'+esc(pr.booster)+'"><span class="rank-premio-pacote" aria-hidden="true"><b>'+esc(pr.booster.toUpperCase())+'</b></span><span><b>'+esc(pr.boosterNome)+' grátis</b>'+esc(pr.boosterFrase)+' Só personagem novo.</span></li>'+
   (tit?'<li class="rank-premio-titulo"><span class="rank-premio-plaquinha">'+esc(tit.texto)+'</span><span>Título exclusivo</span></li>':'')+
   (mol?'<li class="rank-premio-mold">'+moldurinha(mol)+'<span><b>'+esc(mol.nome)+'</b>Moldura exclusiva</span></li>':'')+
  '</ul>'+
  (meu&&st.pode?'<button type="button" class="rank-premio-resgatar"><span>Resgatar prêmio</span></button>':meu&&st.resgatado?'<p class="rank-premio-ok">✔ Prêmio resgatado</p>':'')+
 '</li>';
}
function premios(tela){
 const st=podioSt();if(!st)return;
 tela.querySelector('.rank-detalhe')?.remove();
 const caixa=doc.createElement('div');caixa.className='rank-detalhe';
 caixa.setAttribute('role','dialog');caixa.setAttribute('aria-modal','true');caixa.setAttribute('aria-labelledby','rank-premios-titulo');
 const texto=st.fechado?(st.noPodio?(st.pode?'Você terminou a temporada em '+st.lugar+'º lugar! O prêmio é seu: resgate abaixo.':'Você terminou em '+st.lugar+'º lugar e já resgatou o prêmio.'):
   'Você terminou em '+st.lugar+'º de '+st.total+'. Estes foram os três primeiros quando a temporada acabou.'):
  'Quando a temporada terminar'+(st.restanteMs===null?'':' (em '+tempo(st.restanteMs)+')')+', o Ranking congela como estiver e os três primeiros ganham estes prêmios. Os bots também disputam.';
 const ordem=[2,1,3].map(l=>st.premios.find(p=>p.lugar===l)).filter(Boolean);
 caixa.innerHTML='<div class="rank-ficha rank-premios"><button type="button" class="rank-fechar" aria-label="Fechar">×</button>'+
  '<h3 id="rank-premios-titulo">'+(st.fechado?'Pódio final · Temporada '+st.numero:'Prêmios do pódio · Temporada '+st.numero)+'</h3>'+
  '<p class="rank-premios-texto">'+esc(texto)+'</p>'+
  '<ol class="rank-premios-lista">'+ordem.map((pr,i)=>cartaoPremio(st,pr,i)).join('')+'</ol>'+
  '<p class="rank-ficha-nota">A ordem é a do Ranking (troféus). O Booster grátis só traz personagem que você ainda não tem; com a coleção dele completa, vem o preço dele em moedas. Título e moldura do pódio não estão à venda.</p>'+
 '</div>';
 tela.querySelector('.rank-palco').append(caixa);
 som('coroa');
 const origem=doc.activeElement;
 const fecha=()=>{caixa.remove();try{(origem?.isConnected?origem:tela.querySelector('.rank-temporada'))?.focus?.({preventScroll:true});}catch{}};
 caixa.querySelector('.rank-fechar').addEventListener('click',fecha);
 caixa.addEventListener('click',e=>{if(e.target===caixa)fecha();});
 caixa.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();fecha();}});
 const botao=caixa.querySelector('.rank-premio-resgatar');
 if(botao)botao.addEventListener('click',async()=>{
  if(botao.disabled)return;botao.disabled=true;botao.querySelector('span').textContent='Resgatando…';
  let out=null;try{out=await root.GoghosConta.resgatarPodio();}catch{}
  if(!out||out.error){botao.disabled=false;botao.querySelector('span').textContent=out?.error==='resgatado'?'Já resgatado':'Tentar de novo';return;}
  caixa.remove();atualizar(tela);revela(tela,out);
 });
 (botao||caixa.querySelector('.rank-fechar')).focus({preventScroll:true});
}
// Revelação do prêmio: medalha, raios, moedas contando, o personagem do Booster grátis, título e moldura.
function revela(tela,out){
 const st=podioSt(),pr=st?.premios.find(p=>p.lugar===out.lugar),K=root.GoghosCatalogo,C=root.GoghosConta;
 const c=out.personagem?K?.porNome?.(out.personagem):null,info=out.raridade?C?.raridadeInfo?.(out.raridade):null;
 const tit=pr?.cosmeticos.find(x=>x.tipo==='titulo'),mol=pr?.cosmeticos.find(x=>x.tipo==='moldura');
 const caixa=doc.createElement('div');caixa.className='rank-detalhe rank-revela-fundo';
 caixa.setAttribute('role','dialog');caixa.setAttribute('aria-modal','true');caixa.setAttribute('aria-labelledby','rank-revela-titulo');
 caixa.innerHTML='<div class="rank-revela" data-lugar="'+out.lugar+'" style="--medalha:'+esc(pr?.medalha||'#ffd84a')+'">'+
  '<div class="rank-revela-raios" aria-hidden="true"></div><div class="rank-faiscas" aria-hidden="true"></div>'+
  '<span class="rank-premio-medalha grande" aria-hidden="true"><b>'+out.lugar+'</b></span>'+
  '<small>PÓDIO · TEMPORADA '+(st?.numero||1)+'</small><h3 id="rank-revela-titulo">'+esc(out.nome)+'!</h3>'+
  '<p class="rank-revela-moedas"><img src="'+MOEDA+'" alt=""><b data-contar="'+out.total+'">'+nf.format(out.total)+'</b><span>moedas</span></p>'+
  '<div class="rank-revela-itens">'+
   (out.personagem?'<figure class="rank-revela-heroi" data-r="'+esc(out.raridade||'')+'">'+(c?'<img class="'+(c.inteira?'':'carta')+'" src="'+esc(c.arte)+'" alt="">':'')+
     '<figcaption><b>'+esc(out.personagem)+'</b>'+esc(out.boosterNome)+' grátis'+(info?' · '+esc(info.nome):'')+'</figcaption></figure>':
    '<figure class="rank-revela-heroi vazio"><figcaption><b>Coleção completa</b>'+esc(out.boosterNome)+': +'+nf.format(out.boosterMoedas)+' moedas (já somadas)</figcaption></figure>')+
   '<figure class="rank-revela-cosm">'+(tit?'<span class="rank-premio-plaquinha">'+esc(tit.texto)+'</span>':'')+moldurinha(mol)+'<figcaption><b>Título e moldura</b>exclusivos do pódio</figcaption></figure>'+
  '</div>'+
  '<div class="rank-revela-botoes">'+(tit||mol?'<button type="button" class="rank-revela-equipar"><span>Equipar título e moldura</span></button>':'')+
   '<button type="button" class="rank-revela-ok"><span>Continuar</span></button></div>'+
 '</div>';
 tela.querySelector('.rank-palco').append(caixa);
 som('coroa');setTimeout(()=>som('salvo'),500);
 contar(caixa.querySelector('[data-contar]'),out.total,1400,350);
 setTimeout(()=>{if(caixa.isConnected)faiscas(caixa.querySelector('.rank-faiscas'),960,330,pr?.medalha||'#ffe58a',22);},300);
 const fecha=()=>{caixa.remove();tela.querySelector('.rank-temporada')?.focus?.({preventScroll:true});};
 caixa.querySelector('.rank-revela-ok').addEventListener('click',fecha);
 caixa.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();fecha();}});
 const eq=caixa.querySelector('.rank-revela-equipar');
 if(eq)eq.addEventListener('click',async()=>{
  if(eq.disabled)return;eq.disabled=true;
  try{if(tit)await C.equiparVisual(tit.id);if(mol)await C.equiparVisual(mol.id);eq.querySelector('span').textContent='✔ Equipados';som('salvo');atualizar(tela);}
  catch{eq.disabled=false;}
 });
 caixa.querySelector('.rank-revela-ok').focus({preventScroll:true});
}
// Remonta o painel sem repetir as animações de entrada (depois de resgatar, equipar ou fechar a temporada).
function atualizar(tela){
 if(!tela.isConnected)return;
 const lista=tela.querySelector('.rank-lista'),topo=lista.scrollTop;
 montar(tela);
 tela.querySelectorAll('.rank-linha,.rank-degrau,.rank-avatar,.rank-coroa,.rank-eu,.rank-eu-tier').forEach(el=>el.style.animation='none');
 tela.querySelectorAll('.rank-palco>.rank-podio [data-contar],.rank-eu [data-contar]').forEach(el=>{el.textContent=nf.format(Number(el.dataset.contar));});
 const barra=tela.querySelector('.rank-eu .rank-barra i');if(barra){barra.style.transition='none';barra.style.width=(Number(barra.dataset.frac)*100).toFixed(1)+'%';}
 tela.querySelector('.rank-lista').scrollTop=topo;
}
function montar(tela){
 const P=root.GoghosPlacar,rows=P.standings(),eu=rows.find(r=>r.human);
 const palco=tela.querySelector('.rank-palco');
 // v1.9.0: com a temporada aberta, cada degrau mostra o prêmio do lugar; encerrada, o botão da temporada mostra o final.
 const st=podioSt(),pr=l=>st&&!st.fechado?st.premios.find(x=>x.lugar===l):null;
 palco.querySelector('.rank-podio').innerHTML=degrau(rows[1],2,pr(2))+degrau(rows[0],1,pr(1))+degrau(rows[2],3,pr(3))+'<div class="rank-faiscas"></div>';
 temporada(tela,st);
 palco.querySelector('.rank-lista').innerHTML=rows.map((r,i)=>linha(r,i,P)).join('');
 palco.querySelector('.rank-eu').innerHTML=painel(eu,rows.length,P);
 const meu=palco.querySelector('.rank-meu-rank');
 if(meu){const rk=rankPorId(eu.rankId);meu.innerHTML=selo(eu);meu.hidden=!rk;meu.dataset.rank=rk?.id||'';
  meu.setAttribute('aria-label','Seu rank no Ranked: '+(rk?.nome||'')+', '+(eu.rankedPoints||0)+' pontos. Ver os ranks do Ranked');}
 for(const li of palco.querySelectorAll('.rank-linha.bot')){
  const abre=()=>{const r=rows.find(x=>x.id===li.dataset.id);if(r)fichaBot(tela,r);};
  li.addEventListener('click',abre);
  li.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();abre();}});
 }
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
   '<button type="button" class="rank-meu-rank" hidden></button>'+
   '<button type="button" class="rank-temporada" hidden></button>'+
   '<div class="rank-podio" aria-label="Pódio"></div>'+
   '<section class="rank-eu" aria-label="Sua posição"></section>'+
   '<section class="rank-lista-caixa" aria-label="Classificação completa"><div class="rank-cabeca" aria-hidden="true"><span>Pos.</span><span>Jogador</span><span>Tier</span><span>Rank</span><span>Troféus</span><span>V</span><span>D</span><span>Vitória</span></div>'+
    '<ol class="rank-lista" tabindex="0" aria-label="Classificação local"></ol></section>'+
   '<p class="rank-dica">Ranked a partir de 1.200 troféus e 7 personagens. Toque num bot ou no seu rank para ver mais.</p>'+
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
 tela.querySelector('.rank-meu-rank').addEventListener('click',()=>escada(tela));
 tela.querySelector('.rank-temporada').addEventListener('click',()=>premios(tela));
 // v1.9.0: a temporada que terminou fecha agora (pódio final congelado); com prêmio para resgatar, os prêmios abrem sozinhos.
 const P=root.GoghosPlacar,fecha=P.fecharTemporada?P.fecharTemporada().catch(()=>null):Promise.resolve(null);
 fecha.then(r=>{
  if(!tela.isConnected)return;
  if(r?.novo)atualizar(tela);else temporada(tela);
  const st=podioSt();
  if((op.premios||st?.pode)&&!tela.querySelector('.rank-detalhe'))setTimeout(()=>{if(tela.isConnected&&!tela.classList.contains('saindo')&&!tela.querySelector('.rank-detalhe'))premios(tela);},calmo()?0:900);
 });
 tela.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!tela.querySelector('.rank-eu.editando,.rank-detalhe')){e.preventDefault();fechar();}
  else if(e.key==='Tab'){
   const itens=[...(tela.querySelector('.rank-detalhe')||tela).querySelectorAll('button,input,[tabindex="0"]')].filter(el=>el.offsetParent!==null);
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
root.GoghosRank=Object.freeze({abrir,fechar,aberta:()=>!!aberta,escada:()=>aberta&&escada(aberta.tela)});
})(globalThis);
