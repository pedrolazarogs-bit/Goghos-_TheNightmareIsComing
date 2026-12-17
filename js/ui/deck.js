/* GOGHOS · DECK (v1.0.0), aberto pelo botão Deck do menu principal. Mesmo palco e estilo da Loja (css/loja.css +
   css/deck.css), com quatro abas:
     · Personagens: a coleção inteira, liberados e bloqueados, com raridade, classe, atributos (vida, ataque, velocidade,
       fôlego), habilidade, tributos de classe e o progresso da coleção. Filtros por raridade, classe e situação, em ordem
       de raridade ou de A a Z. Um bloqueado leva à Loja já com ele escolhido.
     · Cartas de apoio: liberadas e bloqueadas, com raridade, descrição e efeito, e a configuração das cartas usáveis:
       o apoio inicial preferido (sugerido na seleção) e o deck. v1.3.0 (pedido do autor): quem joga escolhe 3 das
       cartas que possui (no máximo 1 Lendária); v1.5.0: elas começam na mão da partida, descarregadas, e carregam com
       os turnos corridos (Comum 5, Rara 7, Épica 9, Lendária 12; v1.10.1: +2 em todas); a Lendária vale 1 vez por partida. Com o deck cheio, "Pôr no deck" pede a carta que sai; "Trocar esta carta" pede a que entra.
     · Cosméticos: prévia do perfil, títulos e molduras da coleção com equipar e desequipar.
     · Inventário: moedas, XP, troféus, partidas, Ranked, Boosters esperando a revelação e o histórico da conta.
   Os dados vêm só da conta (js/ui/conta.js); nada aqui cria moedas ou itens. */
(function(root){
'use strict';
const doc=root.document;
const MOEDA='assets/estatisticas-v090/moeda.webp',MOLDURA='assets/menu-v036/frame.webp';
const ABAS=[['personagens','Personagens'],['apoios','Cartas de apoio'],['cosmeticos','Cosméticos'],['inventario','Inventário']];
const ROTULO_APOIO={comum:'Comum',raro:'Raro',epico:'Épico',lendario:'Lendário'};
const ORDEM_APOIO=['comum','raro','epico','lendario'];
const MAO_APOIOS=3;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=new Intl.NumberFormat('pt-BR');
const quando=t=>{try{return new Date(t).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});}catch{return '';}};
let aberta=null;

function prefs(){try{return root.GOGHOS?.PresentationFX?.getPreferences?.()||{};}catch{return {};}}
const calmo=()=>!!prefs().reducedMotion||!!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
let ctx=null;
function tons(lista){
 const p=prefs();if(p.muted||p.volume===0)return;
 try{
  const AC=root.AudioContext||root.webkitAudioContext;if(!AC)return;ctx??=new AC();if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  const v=Number.isFinite(p.volume)?p.volume:.8,t0=ctx.currentTime+.01;
  for(const [de,para,atraso,dur,forma,ganho] of lista){
   const o=ctx.createOscillator(),g=ctx.createGain(),t=t0+atraso;
   o.type=forma;o.frequency.setValueAtTime(de,t);o.frequency.exponentialRampToValueAtTime(para,t+dur);
   g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(ganho*v,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
   o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+dur+.02);
  }
 }catch{}
}
const SONS={abre:[[300,620,0,.22,'triangle',.07]],toque:[[660,880,0,.07,'triangle',.05]],aba:[[520,780,0,.09,'triangle',.05]],
 equipa:[[440,660,0,.12,'triangle',.06],[880,1320,.1,.16,'triangle',.05]],tira:[[660,440,0,.14,'triangle',.05]],erro:[[180,140,0,.18,'sawtooth',.05],[150,110,.12,.2,'sawtooth',.05]]};
const som=nome=>tons(SONS[nome]||[]);
function estrelas(n){
 let h='';for(let i=0;i<n;i++){const x=(i*397+83)%1000/10,y=(i*613+29)%1000/10;
  h+='<i style="left:'+x+'%;top:'+y+'%;--s:'+(.5+(i*37%10)/12).toFixed(2)+';--t:'+(2.4+(i%5)*.7).toFixed(1)+'s;--a:-'+(i*.37%3).toFixed(2)+'s"></i>';}
 return h;
}
function escala(tela){const k=Math.min(root.innerWidth/1920,root.innerHeight/1080);tela.style.setProperty('--k',String(Math.max(.2,k)));}
const chips=(attr,lista,ativo='')=>lista.map(([v,nome,r])=>'<button type="button" class="loja-filtro'+(v===ativo?' ativo':'')+'" data-'+attr+'="'+esc(v)+'"'+(r?' data-r="'+r+'"':'')+'>'+esc(nome)+'</button>').join('');
function nivel(xp){return 1+Math.floor((Number(xp)||0)/100);}

function abrir(op={}){
 if(aberta){if(op.aba)aberta.aba(op.aba);return aberta;}
 const C=root.GoghosConta,K=root.GoghosCatalogo,P=root.GoghosPacotes,E=root.GoghosEconomia;
 if(!C||!K||!P||!E||!doc?.body)return null;
 const herois=K.personagens(),apoios=P.catalog;
 const volta=doc.activeElement;
 const tela=doc.createElement('div');
 tela.className='loja deck'+(calmo()?' calmo':'');
 tela.setAttribute('role','dialog');tela.setAttribute('aria-modal','true');tela.setAttribute('aria-labelledby','deck-titulo');
 const ficha='<div class="loja-ficha deck-ficha" data-r="comum">'+
   '<div class="ficha-arte"><span class="ficha-raios" aria-hidden="true"></span><img alt="" draggable="false"><span class="deck-cadeado" aria-hidden="true">🔒</span></div>'+
   '<span class="ficha-raridade"></span><h3 class="ficha-nome"></h3><p class="ficha-classe"></p>'+
   '<ul class="ficha-stats"><li><b class="st-vida"></b>PV</li><li><b class="st-ataque"></b>ATQ</li><li><b class="st-vel"></b>VEL</li><li><b class="st-folego"></b>Fôlego</li></ul>'+
   '<p class="ficha-habilidade"></p><ul class="deck-tributos" aria-label="Tributos de classe"></ul>'+
   '<p class="deck-estado"></p><button type="button" class="loja-botao deck-loja" hidden><span>Ver na Loja</span></button></div>';
 tela.innerHTML='<div class="loja-ceu" aria-hidden="true"></div><div class="loja-pontos" aria-hidden="true">'+estrelas(30)+'</div>'+
  '<div class="loja-palco">'+
   '<h2 class="loja-titulo" id="deck-titulo">Deck</h2>'+
   '<div class="loja-abas" role="tablist" aria-label="Seções do deck">'+ABAS.map(([id,nome],i)=>'<button type="button" role="tab" class="loja-aba-botao" id="deck-aba-'+id+'" data-aba="'+id+'" aria-controls="deck-painel-'+id+'" style="--i:'+i+'"><span>'+esc(nome)+'</span><b class="loja-aba-alerta" hidden>!</b></button>').join('')+'</div>'+
   '<div class="loja-carteira" aria-live="polite"><img src="'+MOEDA+'" alt=""><b class="loja-saldo">0</b><small>moedas</small></div>'+
   '<button type="button" class="loja-voltar"><span>← Voltar</span></button>'+
   // Personagens
   '<section class="loja-aba deck-aba" id="deck-painel-personagens" data-aba="personagens" role="tabpanel" aria-labelledby="deck-aba-personagens" hidden>'+ficha+
    '<div class="loja-mostruario deck-mostruario">'+
     '<div class="loja-filtros"><div role="group" aria-label="Raridade">'+chips('fr',[['','Todas'],...C.RARIDADES.filter(r=>herois.some(c=>c.raridade===r.id)).map(r=>[r.id,r.nome,r.id])])+'</div></div>'+
     '<div class="loja-filtros"><div role="group" aria-label="Classe">'+chips('fc',[['','Todas'],...K.CLASSES.map(c=>[c,c])])+'</div>'+
      '<div role="group" aria-label="Ordem">'+chips('fo',[['raridade','Raridade'],['az','A–Z']],'raridade')+'</div></div>'+
     '<div class="loja-filtros"><div role="group" aria-label="Situação">'+chips('fs',[['','Todos'],['tem','Liberados'],['bloqueado','Bloqueados']])+'</div>'+
      '<div class="deck-progresso"><span class="deck-barra"><i></i></span><b class="deck-contagem"></b></div></div>'+
     '<div class="loja-herois deck-grade"></div><p class="loja-vazio" hidden>Nenhum personagem com esses filtros.</p>'+
    '</div></section>'+
   // Cartas de apoio
   '<section class="loja-aba deck-aba" id="deck-painel-apoios" data-aba="apoios" role="tabpanel" aria-labelledby="deck-aba-apoios" hidden>'+
    '<div class="loja-ficha deck-ficha deck-ficha-apoio" data-r="comum">'+
     '<div class="deck-carta"><img alt="" draggable="false"><span class="deck-cadeado" aria-hidden="true">🔒</span></div>'+
     '<span class="ficha-raridade"></span><h3 class="ficha-nome"></h3><p class="ficha-habilidade deck-apoio-texto"></p>'+
     '<p class="deck-estado"></p>'+
     '<div class="deck-acoes"><button type="button" class="loja-botao deck-monte"><span></span></button><button type="button" class="loja-botao deck-inicial"><span></span></button></div>'+
     '<button type="button" class="loja-botao deck-loja" hidden><span>Abrir Boosters na Loja</span></button>'+
     '<p class="loja-motivo deck-motivo" role="status" aria-live="polite"></p>'+
     '<div class="deck-meu" role="group" aria-labelledby="deck-meu-titulo"><div class="deck-meu-rotulo"><b id="deck-meu-titulo">Seu deck</b><span class="deck-meu-conta"></span><small>Máx. 1 Lendária</small></div><div class="deck-meu-cartas"></div></div></div>'+
    '<div class="loja-mostruario deck-mostruario">'+
     '<div class="loja-filtros"><div role="group" aria-label="Raridade">'+chips('ar',[['','Todas'],...ORDEM_APOIO.map(r=>[r,ROTULO_APOIO[r],r])])+'</div>'+
      '<div role="group" aria-label="Ordem">'+chips('ao',[['raridade','Raridade'],['az','A–Z']],'raridade')+'</div></div>'+
     '<div class="loja-filtros"><div role="group" aria-label="Situação">'+chips('as',[['','Todas'],['deck','No deck'],['fora','Fora do deck'],['bloqueada','Bloqueadas']])+'</div></div>'+
     '<p class="deck-regra"></p>'+
     '<div class="deck-apoios"></div><p class="loja-vazio deck-vazio-apoio" hidden>Nenhuma carta com esses filtros.</p>'+
    '</div></section>'+
   // Cosméticos
   '<section class="loja-aba deck-aba" id="deck-painel-cosmeticos" data-aba="cosmeticos" role="tabpanel" aria-labelledby="deck-aba-cosmeticos" hidden>'+
    '<div class="deck-perfil" aria-label="Prévia do perfil"><h3>Seu perfil</h3><span class="deck-perfil-moldura"><img src="'+MOLDURA+'" alt="" draggable="false"><i>G</i></span>'+
     '<strong class="deck-perfil-titulo"></strong><p class="deck-perfil-nota">Assim o perfil aparece no menu e no ranking.</p></div>'+
    '<div class="deck-cosmeticos"></div><p class="loja-motivo deck-cosm-motivo" role="status" aria-live="polite"></p>'+
   '</section>'+
   // Inventário
   '<section class="loja-aba deck-aba" id="deck-painel-inventario" data-aba="inventario" role="tabpanel" aria-labelledby="deck-aba-inventario" hidden>'+
    '<div class="deck-numeros"></div><div class="deck-pendentes"></div>'+
    '<section class="deck-historico" aria-labelledby="deck-hist-titulo"><h3 id="deck-hist-titulo">Histórico</h3><ol></ol></section>'+
   '</section>'+
  '</div>';
 doc.body.append(tela);
 escala(tela);
 const redimensiona=()=>escala(tela);
 root.addEventListener('resize',redimensiona);
 let abaAtual=null,heroi=null,apoio=null,ocupado=false,troca=null;
 const f={fr:'',fc:'',fo:'raridade',fs:'',ar:'',ao:'raridade',as:''};
 const perfil=()=>C.perfil();

 function aba(id){
  if(!ABAS.some(a=>a[0]===id))id='personagens';
  abaAtual=id;tela.dataset.aba=id;
  for(const b of tela.querySelectorAll('.loja-aba-botao')){const sim=b.dataset.aba===id;b.setAttribute('aria-selected',String(sim));b.tabIndex=sim?0:-1;b.classList.toggle('ativa',sim);}
  for(const p of tela.querySelectorAll('.loja-aba'))p.hidden=p.dataset.aba!==id;
 }
 function abrirLoja(extra){
  const L=root.GoghosLoja;if(!L)return;
  som('toque');L.abrir({...extra,aoFechar:()=>{render();tela.querySelector('.loja-voltar')?.focus({preventScroll:true});}});
 }
 // v1.1.0: a Unicorn e os cosméticos da temporada vêm do Passe S1.
 function abrirPasse(){
  const Ps=root.GoghosPasse;if(!Ps)return;
  som('toque');Ps.abrir({aoFechar:()=>{render();tela.querySelector('.loja-voltar')?.focus({preventScroll:true});}});
 }

 // ---------- Personagens ----------
 function tile(c,i){
  return '<button type="button" class="loja-heroi" data-nome="'+esc(c.nome)+'" data-r="'+c.raridade+'" style="--i:'+i+'">'+
   '<span class="heroi-arte'+(c.inteira?'':' carta')+'"><img src="'+esc(c.arte)+'" alt="" draggable="false" loading="lazy"></span>'+
   '<span class="heroi-nome">'+esc(c.nome)+'</span><span class="heroi-preco deck-classe">'+esc(c.classe)+'</span></button>';
 }
 // v1.10.0 · Em breve (Dabby Edy): fecha a grade com o selo EM BREVE e abre a ficha do autor; não entra na contagem.
 function tileBreve(c,i){
  return '<button type="button" class="loja-heroi em-breve" data-nome="'+esc(c.nome)+'" data-r="breve" style="--i:'+i+'">'+
   '<span class="heroi-arte"><img src="'+esc(c.arte)+'" alt="" draggable="false" loading="lazy"></span>'+
   '<span class="heroi-nome">'+esc(c.nome)+'</span><span class="heroi-preco deck-classe">EM BREVE</span></button>';
 }
 function renderPersonagens(p){
  const ordem=C.RARIDADES.map(r=>r.id);
  let lista=herois.filter(c=>(!f.fr||c.raridade===f.fr)&&(!f.fc||c.classe===f.fc)&&(!f.fs||(f.fs==='tem')===C.possui(p,c.nome)));
  lista=[...lista].sort(f.fo==='az'?(a,b)=>a.nome.localeCompare(b.nome,'pt-BR'):(a,b)=>ordem.indexOf(a.raridade)-ordem.indexOf(b.raridade)||a.nome.localeCompare(b.nome,'pt-BR'));
  const grade=tela.querySelector('.deck-grade');
  const breves=f.fr||f.fs?[]:(K.emBreve?.()||[]).filter(c=>!f.fc||c.classe===f.fc);
  grade.innerHTML=lista.map(tile).join('')+breves.map((c,i)=>tileBreve(c,lista.length+i)).join('');
  for(const b of grade.querySelectorAll('.loja-heroi')){
   const breve=b.classList.contains('em-breve'),tem=!breve&&C.possui(p,b.dataset.nome);b.classList.toggle('tem',tem);
   b.classList.toggle('escolhido',b.dataset.nome===heroi);b.setAttribute('aria-pressed',String(b.dataset.nome===heroi));
   b.setAttribute('aria-label',b.dataset.nome+(breve?' · em breve':tem?' · liberado':' · bloqueado'));
   b.addEventListener('click',()=>{if(heroi===b.dataset.nome)return;heroi=b.dataset.nome;som('toque');trocou('.deck-ficha:not(.deck-ficha-apoio)');renderPersonagens(perfil());});
  }
  tela.querySelector('#deck-painel-personagens .loja-vazio').hidden=lista.length+breves.length>0;
  const n=herois.filter(c=>C.possui(p,c.nome)).length;
  tela.querySelector('.deck-contagem').textContent=n+' / '+herois.length+' liberados';
  tela.querySelector('.deck-barra i').style.width=Math.round(n/herois.length*100)+'%';
  fichaHeroi(p);
 }
 function trocou(sel){const el=tela.querySelector(sel);if(!el)return;el.classList.remove('troca');void el.offsetWidth;el.classList.add('troca');}
 function fichaBreve(c){
  const caixa=tela.querySelector('#deck-painel-personagens .deck-ficha');
  caixa.dataset.r='breve';caixa.classList.remove('bloqueado');caixa.classList.add('em-breve');
  const img=caixa.querySelector('.ficha-arte img');if(img.getAttribute('src')!==c.arte)img.src=c.arte;img.classList.remove('carta');
  caixa.querySelector('.ficha-raridade').textContent='Em breve';
  caixa.querySelector('.ficha-nome').textContent=c.nome;
  caixa.querySelector('.ficha-classe').textContent=c.classe+' · '+c.habilidade+' ('+c.habilidadeTipo+') · ataque '+c.ataqueNome;
  caixa.querySelector('.st-vida').textContent=c.vida;
  caixa.querySelector('.st-ataque').textContent=K.ataqueTexto(c);
  caixa.querySelector('.st-vel').textContent=c.velocidade;
  caixa.querySelector('.st-folego').textContent=c.folego;
  caixa.querySelector('.ficha-habilidade').textContent=c.habilidade+': '+c.descricao;
  caixa.querySelector('.deck-tributos').innerHTML=[...c.tributos,'História: '+c.historia,'Dica: '+c.dicas.join(' · '),'Dificuldade: '+c.dificuldade+' · '+c.info.join(' · ')].map(t=>'<li>'+esc(t)+'</li>').join('');
  caixa.querySelector('.deck-estado').textContent='Em breve · chega numa próxima atualização. Ainda não está à venda nem nos Boosters.';
  caixa.querySelector('.deck-loja').hidden=true;
 }
 function fichaHeroi(p){
  const breve=K.emBreveDe?.(heroi);if(breve){fichaBreve(breve);return;}
  const c=K.porNome(heroi)||herois[0];if(!c)return;
  const caixa=tela.querySelector('#deck-painel-personagens .deck-ficha'),tem=C.possui(p,c.nome),info=C.raridadeInfo(c.raridade);
  caixa.dataset.r=c.raridade;caixa.classList.toggle('bloqueado',!tem);caixa.classList.remove('em-breve');
  const img=caixa.querySelector('.ficha-arte img');if(img.getAttribute('src')!==c.arte)img.src=c.arte;img.classList.toggle('carta',!c.inteira);
  caixa.querySelector('.ficha-raridade').textContent=info.nome;
  caixa.querySelector('.ficha-nome').textContent=c.nome;
  caixa.querySelector('.ficha-classe').textContent=c.classe+(c.habilidade?' · '+c.habilidade:'')+(c.ataqueNome?' · ataque '+c.ataqueNome:'');
  caixa.querySelector('.st-vida').textContent=c.vida??'—';
  caixa.querySelector('.st-ataque').textContent=K.ataqueTexto(c);
  caixa.querySelector('.st-vel').textContent=c.velocidade??'—';
  caixa.querySelector('.st-folego').textContent=c.folego??'—';
  caixa.querySelector('.ficha-habilidade').textContent=c.descricao;
  caixa.querySelector('.deck-tributos').innerHTML=c.tributos.map(t=>'<li>'+esc(t)+'</li>').join('')||'<li>Sem tributo de classe.</li>';
  const passe=!tem&&!!C.exclusivo?.(c.nome);
  // v1.8.0: personagem com carta ULTRA mostra se o Modo ULTRA está liberado (carta + personagem).
  const u=C.ultraDe?.(c.nome),uSt=u?C.statusUltra(p,u.id):null;
  const ultra=!uSt?'':uSt.usable?' '+u.nome+': na coleção, Modo ULTRA liberado.':uSt.owned?' '+u.nome+': na coleção, bloqueada até liberar '+c.nome+'.':' '+u.nome+': falta a carta (Booster ULTRA na Loja).';
  caixa.querySelector('.deck-estado').textContent=(tem?(c.inicial?'Personagem inicial · liberado na seleção.':'Liberado · disponível na seleção.'):
   passe?'Bloqueado · exclusiva do Passe da Temporada 1 (trilha Premium).':'Bloqueado · '+nf.format(c.preco)+' moedas na Loja ou nos Boosters de personagens.')+ultra;
  const loja=caixa.querySelector('.deck-loja');loja.hidden=tem||!(passe?root.GoghosPasse:root.GoghosLoja);
  loja.dataset.passe=passe?'1':'';loja.querySelector('span').textContent=passe?'Ver o Passe S1':'Ver na Loja';
 }

 // ---------- Cartas de apoio (v1.3.0: deck de 3 cartas, no máximo 1 Lendária) ----------
 const DECK_MAX=C.DECK_APOIOS||3,MAX_LEND=C.MAX_LENDARIAS||1;
 const cartaDe=id=>apoios.find(x=>x.id===id);
 const lendaria=id=>cartaDe(id)?.rarity==='lendario';
 function estadoApoio(p,id){
  if(!P.view(p).unlocked.some(c=>c.id===id))return 'bloqueada';
  return C.apoiosAtivos(p).includes(id)?'deck':'fora';
 }
 // O deck depois da troca (entra no lugar de sai; sem sai, entra na vaga) respeita o máximo de Lendárias?
 function trocaValida(p,entra,sai){
  const deck=C.apoiosAtivos(p);
  if(!sai&&deck.length>=DECK_MAX)return false;
  const novo=sai?deck.map(id=>id===sai?entra:id):[...deck,entra];
  return novo.filter(lendaria).length<=MAX_LEND;
 }
 // Cartas que completam a troca em andamento (as que piscam).
 function alvosTroca(p){
  if(!troca)return [];
  const deck=C.apoiosAtivos(p);
  if(troca.modo==='entra')return deck.filter(id=>trocaValida(p,troca.id,id));
  return P.view(p).unlocked.map(c=>c.id).filter(id=>!deck.includes(id)&&trocaValida(p,id,troca.id));
 }
 function renderApoios(p){
  if(troca&&(troca.modo==='entra'?estadoApoio(p,troca.id)!=='fora':estadoApoio(p,troca.id)!=='deck'))troca=null;
  const alvos=alvosTroca(p);
  let lista=apoios.filter(c=>(!f.ar||c.rarity===f.ar)&&(!f.as||estadoApoio(p,c.id)===f.as));
  lista=[...lista].sort(f.ao==='az'?(a,b)=>a.name.localeCompare(b.name,'pt-BR'):(a,b)=>ORDEM_APOIO.indexOf(a.rarity)-ORDEM_APOIO.indexOf(b.rarity)||a.name.localeCompare(b.name,'pt-BR'));
  const grade=tela.querySelector('.deck-apoios');
  grade.classList.toggle('trocando',!!troca);
  grade.innerHTML=lista.map((c,i)=>{const st=estadoApoio(p,c.id),fav=p.favoriteSupport===c.id,alvo=alvos.includes(c.id),movendo=troca?.id===c.id;
   return '<button type="button" class="deck-apoio colecao-carta '+st+(fav?' favorito':'')+(c.id===apoio?' escolhido':'')+(alvo?' alvo':'')+(movendo?' movendo':'')+'" data-id="'+esc(c.id)+'" data-r="'+esc(c.rarity)+'" style="--i:'+i+'" aria-pressed="'+(c.id===apoio)+'" aria-label="'+esc((st==='bloqueada'?'Carta bloqueada':c.name)+' · '+ROTULO_APOIO[c.rarity]+(st==='deck'?' · no deck':st==='fora'?' · fora do deck':'')+(fav?' · apoio inicial':'')+(alvo?(troca.modo==='entra'?' · tocar para tirar do deck':' · tocar para pôr no deck'):''))+'">'+
    '<span class="colecao-moldura"><img src="'+esc(c.card)+'" alt="" draggable="false"></span><span class="colecao-nome">'+(st==='bloqueada'?'???':esc(c.name))+'</span>'+
    (st==='deck'?'<span class="deck-selo-deck">DECK</span>':'')+(fav?'<span class="deck-selo-inicial">INICIAL</span>':'')+'</button>';}).join('');
  for(const b of grade.querySelectorAll('.deck-apoio'))b.addEventListener('click',()=>tocarApoio(b.dataset.id));
  tela.querySelector('.deck-vazio-apoio').hidden=lista.length>0;
  const deck=C.apoiosAtivos(p),liberadas=P.view(p).unlocked.length;
  tela.querySelector('.deck-regra').textContent='Deck: '+deck.length+' de '+DECK_MAX+' (máx. '+MAX_LEND+' Lendária). Na partida, as 3 começam na mão descarregadas e carregam com os turnos corridos: Comum 5, Rara 7, Épica 9, Lendária 12 (1 vez por partida). Coleção: '+liberadas+' / '+apoios.length+'.';
  // Seu deck: as 3 vagas no pé da ficha.
  tela.querySelector('.deck-meu-conta').textContent=deck.length+'/'+DECK_MAX;
  const vagas=tela.querySelector('.deck-meu-cartas');
  vagas.innerHTML=Array.from({length:DECK_MAX},(_,i)=>{const id=deck[i],c=cartaDe(id);
   if(!c)return '<span class="deck-meu-carta vazia" aria-label="Vaga livre"><b>+</b></span>';
   return '<button type="button" class="deck-meu-carta'+(alvos.includes(id)?' alvo':'')+(troca?.id===id?' movendo':'')+(id===apoio?' escolhido':'')+'" data-id="'+esc(id)+'" data-r="'+esc(c.rarity)+'" style="--i:'+i+'" aria-label="'+esc(c.name+' · '+ROTULO_APOIO[c.rarity]+(alvos.includes(id)?' · tocar para tirar do deck':''))+'"><img src="'+esc(c.card)+'" alt="" draggable="false"><span>'+esc(c.name)+'</span></button>';}).join('');
  for(const b of vagas.querySelectorAll('button.deck-meu-carta'))b.addEventListener('click',()=>tocarApoio(b.dataset.id));
  fichaApoio(p);
 }
 function fichaApoio(p){
  const c=apoios.find(x=>x.id===apoio)||apoios[0];if(!c)return;
  const caixa=tela.querySelector('.deck-ficha-apoio'),st=estadoApoio(p,c.id),fav=p.favoriteSupport===c.id;
  caixa.dataset.r=c.rarity;caixa.classList.toggle('bloqueado',st==='bloqueada');
  const img=caixa.querySelector('.deck-carta img');if(img.getAttribute('src')!==c.card)img.src=c.card;
  caixa.querySelector('.ficha-raridade').textContent=ROTULO_APOIO[c.rarity]||'';
  caixa.querySelector('.ficha-nome').textContent=st==='bloqueada'?'???':c.name;
  caixa.querySelector('.deck-apoio-texto').textContent=st==='bloqueada'?'Abra Boosters de apoio para descobrir esta carta.':c.description;
  const uso=c.rarity==='lendario'?'Carrega em 12 turnos corridos · 1 vez por partida.':'Carrega em '+({comum:5,raro:7,epico:9}[c.rarity]||5)+' turnos corridos.';
  caixa.querySelector('.deck-estado').textContent=st==='bloqueada'?'Bloqueada · não entra no deck.':st==='deck'?'No seu deck · '+uso+(fav?' Apoio inicial preferido.':''):'Fora do deck · não sai na partida.';
  const botao=caixa.querySelector('.deck-monte'),inicial=caixa.querySelector('.deck-inicial'),loja=caixa.querySelector('.deck-loja');
  caixa.querySelector('.deck-acoes').hidden=st==='bloqueada';loja.hidden=st!=='bloqueada'||!root.GoghosLoja;
  const movendo=troca?.id===c.id;
  botao.querySelector('span').textContent=movendo?'Cancelar troca':st==='deck'?'Trocar esta carta':'Pôr no deck';
  // Sem outra carta que possa entrar no lugar, a troca fica indisponível.
  const semSaida=!movendo&&st==='deck'&&!P.view(p).unlocked.some(x=>!C.apoiosAtivos(p).includes(x.id)&&trocaValida(p,x.id,c.id));
  botao.classList.toggle('indisponivel',semSaida);botao.classList.toggle('marcado',movendo);botao.setAttribute('aria-disabled',String(semSaida));
  inicial.querySelector('span').textContent=fav?'✔ Apoio inicial':'Usar como inicial';
  const podeInicial=st==='deck'&&!fav;
  inicial.classList.toggle('indisponivel',!podeInicial&&!fav);inicial.classList.toggle('marcado',fav);inicial.setAttribute('aria-disabled',String(!podeInicial&&!fav));
  inicial.setAttribute('aria-label',fav?'Deixar de usar '+c.name+' como apoio inicial preferido':'Usar '+c.name+' como apoio inicial preferido');
 }
 const nega=botao=>{som('erro');if(!botao)return;botao.classList.remove('nega');void botao.offsetWidth;botao.classList.add('nega');};
 async function trocar(entra,sai){
  const motivo=tela.querySelector('.deck-motivo');
  ocupado=true;const r=await C.trocarApoio(entra,sai);ocupado=false;troca=null;
  if(r?.error){nega(tela.querySelector('.deck-monte'));motivo.textContent=r.error==='lendaria'?'Só '+MAX_LEND+' carta Lendária no deck.':r.error==='cheio'?'O deck já tem '+DECK_MAX+' cartas: escolha qual sai.':'Não foi possível salvar.';render();return;}
  som('equipa');motivo.textContent=sai?cartaDe(entra).name+' entrou no deck no lugar de '+cartaDe(sai).name+'.':cartaDe(entra).name+' entrou no deck.';
  apoio=entra;trocou('.deck-ficha-apoio');render();
 }
 // Toque numa carta (coleção ou vaga do deck): completa a troca em andamento ou mostra a carta na ficha.
 function tocarApoio(id){
  if(ocupado)return;
  const p=perfil(),motivo=tela.querySelector('.deck-motivo');
  if(troca&&id!==troca.id){
   if(alvosTroca(p).includes(id)){if(troca.modo==='entra')trocar(troca.id,id);else trocar(id,troca.id);return;}
   const st=estadoApoio(p,id),quer=troca.modo==='entra'?'deck':'fora';
   if(st===quer){nega();motivo.textContent='Só '+MAX_LEND+' carta Lendária no deck: escolha outra.';return;}
   troca=null;motivo.textContent='';
  }
  if(apoio===id){renderApoios(p);return;}
  apoio=id;som('toque');trocou('.deck-ficha-apoio');renderApoios(p);
 }
 function alternarMonte(botao){
  if(ocupado)return;
  const p=perfil(),c=apoios.find(x=>x.id===apoio),st=estadoApoio(p,c.id),motivo=tela.querySelector('.deck-motivo');
  if(st==='bloqueada')return;
  if(troca?.id===c.id){troca=null;som('tira');motivo.textContent='Troca cancelada.';renderApoios(p);return;}
  const deck=C.apoiosAtivos(p);
  if(st==='fora'){
   if(deck.length<DECK_MAX){if(trocaValida(p,c.id,null))trocar(c.id,null);else{troca={modo:'entra',id:c.id};motivo.textContent='Só '+MAX_LEND+' Lendária no deck: toque na Lendária que sai.';som('toque');renderApoios(p);}return;}
   troca={modo:'entra',id:c.id};som('toque');
   motivo.textContent=alvosTroca(p).length===1&&lendaria(c.id)?'Só '+MAX_LEND+' Lendária no deck: toque em '+cartaDe(alvosTroca(p)[0]).name+' para trocar.':'Toque na carta do deck que sai para '+c.name+' entrar.';
   renderApoios(p);return;
  }
  if(botao.classList.contains('indisponivel')){nega(botao);motivo.textContent='Nenhuma outra carta da coleção pode entrar no lugar de '+c.name+'.';return;}
  troca={modo:'sai',id:c.id};som('toque');motivo.textContent='Toque na carta da coleção que entra no lugar de '+c.name+'.';
  renderApoios(p);
 }
 async function alternarInicial(botao){
  if(ocupado)return;
  const p=perfil(),c=apoios.find(x=>x.id===apoio),fav=p.favoriteSupport===c.id,motivo=tela.querySelector('.deck-motivo');
  if(!fav&&estadoApoio(p,c.id)!=='deck'){nega(botao);motivo.textContent='Só uma carta do deck pode ser o apoio inicial.';return;}
  ocupado=true;const r=await C.apoioFavorito(fav?null:c.id);ocupado=false;
  if(r?.error){som('erro');motivo.textContent='Não foi possível salvar.';return;}
  som(fav?'tira':'equipa');motivo.textContent=fav?'Sem apoio inicial preferido: a seleção sugere pela classe.':c.name+' será sugerido como apoio inicial na seleção.';
  render();
 }

 // ---------- Cosméticos ----------
 function renderCosmeticos(p){
  const titulo=C.equipado(p,'titulo'),moldura=C.equipado(p,'moldura');
  const caixa=tela.querySelector('.deck-perfil-moldura');
  caixa.style.setProperty('--filtro',moldura?.filtro||'none');caixa.style.setProperty('--brilho',moldura?.brilho||'transparent');caixa.classList.toggle('prisma',!!moldura?.prisma);
  tela.querySelector('.deck-perfil-titulo').textContent=titulo?.texto||'Sem título';
  const owned=new Set(p.cosmetics?.owned||[]);
  const grupos=[['titulo','Títulos'],['moldura','Molduras']];
  tela.querySelector('.deck-cosmeticos').innerHTML=grupos.map(([tipo,nome])=>{
   const itens=C.COSMETICOS.filter(c=>c.tipo===tipo);
   return '<section class="deck-cosm-grupo" data-tipo="'+tipo+'"><header><h3>'+nome+'</h3><span>'+itens.filter(c=>owned.has(c.id)).length+' / '+itens.length+'</span></header><div class="deck-cosm-lista">'+
    itens.map((c,i)=>{const tem=owned.has(c.id),eq=p.cosmetics?.equipped?.[tipo]===c.id;
     const previa=tipo==='titulo'?'<span class="cosm-previa cosm-titulo"><b>'+esc(c.texto)+'</b></span>':
      '<span class="cosm-previa cosm-moldura'+(c.prisma?' prisma':'')+'" style="--filtro:'+esc(c.filtro)+';--brilho:'+esc(c.brilho)+'"><img src="'+MOLDURA+'" alt="" draggable="false"><i>G</i></span>';
     return '<article class="cosm-item deck-cosm'+(tem?' tem':' bloqueado')+(eq?' equipado':'')+'" data-id="'+esc(c.id)+'" data-r="'+esc(c.raridade)+'" style="--i:'+i+'">'+previa+
      '<h4>'+esc(c.nome)+'</h4><p class="cosm-estado">'+(eq?'Equipado':tem?'Na coleção':c.podio?'Bloqueado · '+c.lugar+'º lugar no pódio da Temporada 1':c.passe?'Bloqueado · Passe da Temporada 1':'Bloqueado · '+nf.format(c.preco)+' moedas')+'</p>'+
      '<button type="button" class="loja-botao cosm-botao" data-acao="'+(eq?'tirar':tem?'equipar':c.podio?'podio':c.passe?'passe':'loja')+'"><span>'+(eq?'Desequipar':tem?'Equipar':c.podio?'Ver o Ranking':c.passe?'Ver o Passe':'Ver na Loja')+'</span></button></article>';}).join('')+
   '</div></section>';}).join('');
  for(const item of tela.querySelectorAll('.deck-cosm')){
   const botao=item.querySelector('.cosm-botao');
   botao.addEventListener('click',()=>cosmetico(item.dataset.id,botao.dataset.acao));
   if(!root.GoghosLoja&&botao.dataset.acao==='loja'||!root.GoghosPasse&&botao.dataset.acao==='passe'||!root.GoghosRank&&botao.dataset.acao==='podio')botao.hidden=true;
  }
 }
 async function cosmetico(id,acao){
  if(ocupado)return;
  const c=C.COSMETICOS.find(x=>x.id===id),motivo=tela.querySelector('.deck-cosm-motivo');
  if(acao==='loja'){abrirLoja({aba:'cosmeticos'});return;}
  if(acao==='passe'){abrirPasse();return;}
  // v1.9.0: título e moldura do pódio da temporada: o Ranking mostra os prêmios e o prazo.
  if(acao==='podio'){const Rk=root.GoghosRank;if(!Rk)return;som('toque');Rk.abrir({premios:true,aoFechar:()=>{render();tela.querySelector('.loja-voltar')?.focus({preventScroll:true});}});return;}
  ocupado=true;
  const r=acao==='tirar'?await C.desequiparVisual(c.tipo):await C.equiparVisual(c.id);
  ocupado=false;
  if(r?.error){som('erro');motivo.textContent='Não foi possível salvar.';return;}
  som(acao==='tirar'?'tira':'equipa');
  motivo.textContent=acao==='tirar'?c.nome+' desequipado.':c.nome+' equipado.';
  render();
  const caixa=tela.querySelector('.deck-perfil-moldura');if(caixa&&!calmo()){caixa.classList.remove('chegou');void caixa.offsetWidth;caixa.classList.add('chegou');}
 }

 // ---------- Inventário ----------
 function renderInventario(p){
  const R=C.statusRanked(p),Pl=root.GoghosPlacar,tier=Pl?.tierOf?.(p.trophies);
  // v1.2.0: rank do Ranked (Madeira … Daly Master 2) pelos pontos de Ranked.
  const K=C.statusRank?C.statusRank(p):null;
  const total=p.wins+p.losses,taxa=total?Math.round(p.wins/total*100):0;
  const v=P.view(p);
  const blocos=[
   ['moedas','Moedas',nf.format(p.coins),'<img src="'+MOEDA+'" alt="">'],
   ['xp','Nível '+nivel(p.xp),nf.format(p.xp)+' XP',''],
   ['trofeus','Troféus',nf.format(p.trophies),tier?'<img src="'+esc(tier.icon)+'" alt="Liga '+esc(tier.id)+'">':''],
   ['partidas','Séries',nf.format(p.matches),''],
   ['vitorias','Vitórias / derrotas',p.wins+' / '+p.losses,''],
   ['taxa','Vitórias',taxa+'%',''],
   ['personagens','Personagens',herois.filter(c=>C.possui(p,c.nome)).length+' / '+herois.length,''],
   ['apoios','Cartas de apoio',v.unlocked.length+' / '+apoios.length,''],
   // v1.8.0: cartas ULTRA (as bloqueadas, sem o personagem, também contam como da coleção).
   ['ultras','Cartas ULTRA'+((p.ultras||[]).length>C.ultrasUsaveis(p).length?' · '+((p.ultras||[]).length-C.ultrasUsaveis(p).length)+' bloqueada':''),(p.ultras||[]).length+' / '+C.ULTRAS.length,''],
   ['cosmeticos','Cosméticos',(p.cosmetics?.owned?.length||0)+' / '+C.COSMETICOS.length,'']
  ];
  tela.querySelector('.deck-numeros').innerHTML=blocos.map(([id,nome,valor,icone],i)=>'<div class="deck-numero" data-id="'+id+'" style="--i:'+i+'">'+icone+'<b>'+esc(valor)+'</b><span>'+esc(nome)+'</span></div>').join('')+
   (R.ok&&K?'<div class="deck-ranked ok"><img class="deck-ranked-rank" src="'+esc(K.rank.icone)+'" alt=""><b>Rank '+esc(K.rank.nome)+'</b><span>'+nf.format(K.pontos)+' pontos de Ranked'+(K.proximo?' · faltam '+nf.format(K.falta)+' para '+esc(K.proximo.nome):' · rank máximo')+'</span></div>':
   '<div class="deck-ranked'+(R.ok?' ok':'')+'"><b>'+(R.ok?'Ranked liberado':'Ranked bloqueado')+'</b><span>Troféus: '+nf.format(R.trofeus)+' / '+nf.format(R.precisaTrofeus)+' · Personagens: '+R.personagens+' / '+R.precisaPersonagens+'</span></div>');
  const pend=[];
  if(p.pendingCharacterPack)pend.push(['boosters',E.BOOSTERS_PERSONAGEM[p.pendingCharacterPack.pack]?.nome||'Booster de personagem','Um personagem espera a revelação.']);
  if(v.pending)pend.push(['apoio',P.PACKS[p.pendingSupportPackType]?.name||'Booster de apoio','Uma carta de apoio espera a revelação.']);
  if(v.free)pend.push(['apoio','Booster de Apoio grátis','O primeiro Booster de Apoio é grátis.']);
  if(p.pendingUltraPack)pend.push(['ultra',E.BOOSTERS_ULTRA?.ultra?.nome||'Booster ULTRA','Uma carta ULTRA espera a revelação.']);
  tela.querySelector('.deck-pendentes').innerHTML='<h3>Boosters</h3>'+(pend.length?pend.map(([aba,nome,texto])=>'<div class="deck-pendente"><b>'+esc(nome)+'</b><span>'+esc(texto)+'</span>'+
   (root.GoghosLoja?'<button type="button" class="loja-botao" data-loja="'+aba+'"><span>Abrir na Loja</span></button>':'')+'</div>').join(''):'<p class="deck-nada">Nenhum Booster esperando. Compre Boosters na Loja.</p>');
  tela.querySelectorAll('.deck-pendentes [data-loja]').forEach(b=>b.addEventListener('click',()=>abrirLoja({aba:b.dataset.loja})));
  const hist=[...(p.history||[])].reverse().slice(0,40);
  tela.querySelector('.deck-historico ol').innerHTML=hist.length?hist.map(h=>'<li data-tipo="'+esc(h.tipo)+'"><time>'+esc(quando(h.t))+'</time><span>'+esc(h.texto)+'</span>'+
   (Number.isFinite(h.valor)&&h.valor?'<b class="'+(h.valor>0?'ganho':'gasto')+'">'+(h.valor>0?'+':'−')+nf.format(Math.abs(h.valor))+'</b>':'')+'</li>').join(''):'<li class="deck-nada">Nada ainda. Jogue uma série ou visite a Loja.</li>';
 }

 function render(){
  const p=perfil();
  tela.querySelector('.loja-saldo').textContent=nf.format(p.coins);
  renderPersonagens(p);renderApoios(p);renderCosmeticos(p);renderInventario(p);
  tela.querySelector('#deck-aba-inventario .loja-aba-alerta').hidden=!(p.pendingCharacterPack||P.view(p).pending||p.pendingUltraPack);
 }

 // ---------- Ligações ----------
 const abas=[...tela.querySelectorAll('.loja-aba-botao')];
 abas.forEach((b,i)=>{
  b.addEventListener('click',()=>{if(abaAtual!==b.dataset.aba){som('aba');aba(b.dataset.aba);}});
  b.addEventListener('keydown',e=>{const passo=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(!passo)return;e.preventDefault();const alvo=abas[(i+passo+abas.length)%abas.length];alvo.focus();som('aba');aba(alvo.dataset.aba);});
 });
 for(const k of Object.keys(f)){
  tela.querySelectorAll('[data-'+k+']').forEach(b=>b.addEventListener('click',()=>{
   f[k]=b.getAttribute('data-'+k);tela.querySelectorAll('[data-'+k+']').forEach(x=>x.classList.toggle('ativo',x===b));som('toque');
   const p=perfil();if(k.startsWith('a'))renderApoios(p);else renderPersonagens(p);
  }));
 }
 tela.querySelector('#deck-painel-personagens .deck-loja').addEventListener('click',e=>e.currentTarget.dataset.passe?abrirPasse():abrirLoja({aba:'personagens',personagem:heroi}));
 tela.querySelector('.deck-ficha-apoio .deck-loja').addEventListener('click',()=>abrirLoja({aba:'apoio'}));
 tela.querySelector('.deck-monte').addEventListener('click',e=>alternarMonte(e.currentTarget));
 tela.querySelector('.deck-inicial').addEventListener('click',e=>alternarInicial(e.currentTarget));
 const aoMudar=()=>{if(!ocupado&&tela.isConnected)render();};
 const fechar=()=>{
  if(!tela.isConnected||tela.classList.contains('saindo'))return;
  root.removeEventListener('resize',redimensiona);root.removeEventListener('storage',aoMudar);root.removeEventListener('goghos:conta',aoMudar);
  const fim=()=>{tela.remove();aberta=null;try{volta?.focus?.({preventScroll:true});}catch{}op.aoFechar?.();};
  if(calmo())fim();else{tela.classList.add('saindo');setTimeout(fim,260);}
 };
 root.addEventListener('storage',aoMudar);root.addEventListener('goghos:conta',aoMudar);
 tela.querySelector('.loja-voltar').addEventListener('click',fechar);
 tela.addEventListener('keydown',e=>{
  if(root.GoghosLoja?.aberta?.())return;
  if(e.key==='Escape'){e.preventDefault();if(troca){troca=null;som('tira');tela.querySelector('.deck-motivo').textContent='Troca cancelada.';renderApoios(perfil());}else fechar();}
  else if(e.key==='Tab'){
   const itens=[...tela.querySelectorAll('button,[tabindex="0"]')].filter(el=>el.offsetParent!==null);
   if(itens.length){const i=itens.indexOf(doc.activeElement),alvo=e.shiftKey?(i<=0?itens.at(-1):null):(i===itens.length-1||i<0?itens[0]:null);if(alvo){e.preventDefault();alvo.focus();}}
  }
  e.stopPropagation();
 });
 const p0=perfil();
 heroi=(herois.find(c=>C.possui(p0,c.nome))||herois[0])?.nome||null;
 apoio=(P.view(p0).unlocked[0]||apoios[0])?.id||null;
 aba(op.aba||'personagens');
 render();
 som('abre');
 tela.querySelector('.loja-voltar').focus({preventScroll:true});
 aberta={tela,fechar,render,aba};
 return aberta;
}
function fechar(){aberta?.fechar();}
root.GoghosDeck=Object.freeze({abrir,fechar,aberta:()=>!!aberta});
})(globalThis);
