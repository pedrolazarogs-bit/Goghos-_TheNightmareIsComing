/* GOGHOS · Tela de estatísticas do fim da partida (v0.90.0), conforme a referência do autor.
   À esquerda, sobre o céu escurecido: o resultado (VITÓRIA ou DERROTA), Abates, Dano, Aproveitamento, Tempo total em
   batalha e o Tier (SSS, SS, S, A, B, C, D, F). No meio: as recompensas (moedas, XP e troféus). À direita: a arte do
   personagem que o jogador usou.

   Desempenho (0–100) do personagem do jogador na série:
     35% participação no dano da equipe (cura conta 80%; 40% do total da equipe já vale a nota máxima)
     25% abates (1,25 por rodada vale a nota máxima)   15% sobrevivência (rodadas sem cair)
     10% ações (ataques e habilidades contra vezes passadas por escolha)   15% pontos da equipe na série
   As recompensas crescem por igual com o desempenho (D) e dependem do resultado:
     vitória: moedas 60 + 0,9·D · XP 25 + 0,45·D · troféus +(20 + D/5)
     derrota: moedas 20 + 0,5·D · XP 5 + 0,2·D · troféus −(45 − D/3)
   Exemplo da referência: derrota com Tier D (desempenho 30) → +35 moedas, +11 XP, −35 troféus.
   As moedas, o XP, os troféus e as partidas ficam no perfil salvo no navegador (o mesmo contador de moedas do menu).
   v1.0.0: as recompensas vêm de js/ui/economia.js e dependem da fila (Casual ou Ranked; o desafio conta como Casual) e a
   conta (js/ui/conta.js) soma moedas, XP, troféus, partidas, vitórias e derrotas uma vez por série. O Casual leva os
   troféus no máximo até o teto do Ranked (a tela já mostra o valor que entra na conta).
   v1.1.0: troféus pela tabela do autor (patamar de troféus de quem joga; js/ui/economia.js). Em cada partida, o melhor
   desempenho da equipe vencedora é o MVP (+15% de troféus) e o melhor da derrotada é o SVP (perde 5% menos); a tela
   mostra o patamar e o selo de MVP ou SVP ao lado dos troféus. */
(function(root){
'use strict';
const BASE='assets/estatisticas-v090/';
const playerLabel=seat=>root.GoghosPlacar?.playerName(seat,true)||'Jogador '+seat;
const TIERS=Object.freeze([
 {id:'SSS',min:92,nota:'LENDÁRIO'},{id:'SS',min:84,nota:'INCRÍVEL'},{id:'S',min:75,nota:'EXCELENTE'},{id:'A',min:63,nota:'ÓTIMO'},
 {id:'B',min:50,nota:'BOM'},{id:'C',min:38,nota:'REGULAR'},{id:'D',min:25,nota:'RUIM'},{id:'F',min:0,nota:'PÉSSIMO'}]);
// Artes recortadas (personagem cortado embaixo e à direita, encostado no canto da tela). Os outros mostram a carta.
const ARTES=Object.freeze({
 Penxy:{src:BASE+'penxy.webp',tipo:'recorte',flutua:true},
 Mike:{src:'assets/modos-v089/mike.webp',tipo:'recorte'},Sam:{src:'assets/modos-v089/sam.webp',tipo:'recorte'},
 Nully:{src:'assets/modos-v089/nully.webp',tipo:'recorte'},Unicorn:{src:'assets/modos-v089/unicorn.webp',tipo:'recorte'},
 Eletric:{src:'assets/modos-v089/eletric.webp',tipo:'recorte'},Petra:{src:'assets/modos-v089/petra.webp',tipo:'recorte',corte:true},
 Chama:{src:'assets/modos-v089/chama.webp',tipo:'solto',flutua:true}});
// Tempos da entrada (s). O CSS recebe os mesmos valores, então números, sons e animações andam juntos.
const T=Object.freeze({titulo:.35,linhas:.85,passo:.16,premios:1.6,passoPremio:.34,tier:2.85,acoes:3.45});

const limitar=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const inteiro=v=>Number.isFinite(+v)?Math.max(0,Math.floor(+v)):0;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const relogio=ms=>{const s=inteiro(ms/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
const numero=v=>Math.round(v).toLocaleString('pt-BR');

function desempenho(e){
 const rodadas=Math.max(1,inteiro(e.rodadas)||1);
 const total=(+e.danoEquipe||0)+.8*(+e.curaEquipe||0),meu=(+e.dano||0)+.8*(+e.cura||0);
 const parte=limitar(total>0?meu/total/.4:0);
 const abates=limitar(inteiro(e.abates)/(rodadas*1.25));
 const vida=limitar(1-inteiro(e.quedas)/rodadas);
 const vezes=inteiro(e.acoes)+inteiro(e.passes),acoes=vezes?inteiro(e.acoes)/vezes:0;
 const pontos=inteiro(e.pontos)+inteiro(e.pontosRival),serie=pontos?inteiro(e.pontos)/pontos:0;
 return Math.round(100*(.35*parte+.25*abates+.15*vida+.10*acoes+.15*serie));
}
function tier(d){return TIERS.find(t=>d>=t.min)||TIERS[TIERS.length-1];}
const Conta=()=>root.GoghosConta||(typeof module!=='undefined'&&module.exports?require('./conta'):null);
function recompensas(venceu,d,fila='casual',extra={}){return Conta().recompensas(fila,venceu,d,extra);}
// v1.11.0: no Multiplayer local nada muda na conta (nem troféus, nem pontos de Ranked, nem XP do Passe, nem missões).
function semPontos(){return {moedas:0,xp:0,trofeus:0,patamar:null,destaque:null,amistosa:true};}
// Resumo da série para cada jogador humano (com dois jogadores, um para cada). deck: perfis das cartas (nome e imagem).
function resumo(state,{ms=0,deck=[]}={}){
 const stats=state?.stats||{},equipe=id=>String(id).split('-')[0];
 const humanos=(state?.humans?.length?state.humans:[state?.playerId]).filter(Boolean);
 const soma=(time,k)=>Object.entries(stats).filter(([id])=>equipe(id)===time).reduce((s,[,v])=>s+(+v[k]||0),0);
 const rodadas=Math.max(1,inteiro(state?.round)||1);
 const entradaDe=id=>{
  const time=equipe(id),rival=time==='blue'?'red':'blue',st=stats[id]||{};
  return {dano:st.damage||0,cura:st.healing||0,abates:st.kills||0,quedas:st.falls||0,acoes:(st.attacks||0)+(st.skills||0),passes:st.passes||0,
   rodadas,pontos:state.score?.[time]||0,pontosRival:state.score?.[rival]||0,danoEquipe:soma(time,'damage'),curaEquipe:soma(time,'healing')};
 };
 // v1.1.0: MVP (melhor da equipe vencedora) e SVP (melhor da derrotada), pelo desempenho; empate fica com quem causou
 // mais dano. Sem vencedor, não há destaque.
 const ids=[...new Set([...Object.keys(stats),...(state?.cards||[]).map(c=>c.id)])].filter(id=>/^(blue|red)-\d+$/.test(String(id)));
 const melhor=time=>ids.filter(id=>equipe(id)===time).map(id=>({id,d:desempenho(entradaDe(id)),dano:+stats[id]?.damage||0}))
  .sort((a,b)=>b.d-a.d||b.dano-a.dano||String(a.id).localeCompare(String(b.id)))[0]?.id||null;
 const vencedor=state?.winner==='blue'||state?.winner==='red'?state.winner:null;
 const mvp=vencedor?melhor(vencedor):null,svp=vencedor?melhor(vencedor==='blue'?'red':'blue'):null;
 const destaqueDe=id=>id===mvp?'mvp':id===svp?'svp':null;
 // v1.11.0 · Multiplayer local (2 Jogadores Coop e VS): partida amistosa, sem troféus, pontos, XP nem missões.
 const local=!!state?.local;
 const fila=!local&&state?.fila==='ranked'?'ranked':'casual';
 // O dono da conta (primeiro jogador) usa o patamar de troféus da conta; os outros, o patamar inicial.
 const trofeusDe=i=>{if(i!==0)return 0;try{return Conta()?.perfil().trophies??0;}catch{return 0;}};
 const summarize=(id,i,trofeus=0)=>{
  const time=equipe(id),slot=+String(id).split('-')[1];
  const carta=state.cards?.find(c=>c.id===id),perfil=deck[state.lineups?.[time]?.[slot]??carta?.art]||{};
  const venceu=state.winner===time,entrada=entradaDe(id);
  const d=desempenho(entrada),t=tier(d),destaque=destaqueDe(id);
  return {id,assento:i+1,time,nome:perfil.name||carta?.name||'—',imagem:perfil.image||null,venceu,abates:entrada.abates,dano:entrada.dano,
   cura:entrada.cura,desempenho:d,tier:t.id,aproveitamento:t.nota,destaque,recompensas:local?semPontos():recompensas(venceu,d,fila,{trofeus,destaque}),placar:[entrada.pontos,entrada.pontosRival],ms};
 };
 const jogadores=humanos.map((id,i)=>summarize(id,i,trofeusDe(i)));
 // v1.1.1: a série não dá moedas; elas vêm das missões aleatórias da conta (do dono da conta, o primeiro jogador).
 if(jogadores[0]&&!local)try{
  const C=Conta(),m=C?.previaMissoes?.(C.perfil(),jogadores[0]);
  if(m){jogadores[0].missoes=m;jogadores[0].moedasMissoes=m.filter(x=>x.completa&&!x.feita).reduce((s,x)=>s+x.moedas,0);}
 }catch{}
 // v1.2.0: série Ranked mexe nos pontos de Ranked e no rank (Madeira … Daly Master 2) do dono da conta.
 if(jogadores[0]&&!local&&fila==='ranked'&&Number.isFinite(jogadores[0].recompensas?.pontosRank))try{
  const C=Conta(),antes=C.perfil().rankedPoints||0,depois=Math.max(0,antes+jogadores[0].recompensas.pontosRank);
  const ra=C.rankDe(antes),rd=C.rankDe(depois);
  jogadores[0].rank={antes:ra.id,depois:rd.id,nome:rd.nome,icone:rd.icone,pontos:depois,delta:depois-antes,mudou:ra.id===rd.id?null:(rd.min>ra.min?'subiu':'caiu')};
 }catch{}
 // v1.11.0: a série do Multiplayer local não entra no placar (os bots não recebem nada nem jogam séries de fundo).
 const botMatch=!local&&state?.phase==='finished'&&state.winner&&state.leaderboardMatch||null;
 const bots=botMatch?Object.entries(state.botProfiles||{}).filter(([id])=>!humanos.includes(id))
  .map(([id,botId])=>({...summarize(id,0),botId})):[];

 return {jogadores,bots,botMatch,ms,fila,local,mvp,svp,serie:botMatch||[state?.startedAt,state?.lineups?.blue,state?.lineups?.red,state?.endedAt].join('|')};
}

// Perfil salvo: a conta soma as recompensas uma vez por série (o primeiro jogador é o dono do perfil neste aparelho).
function lerPerfil(){return Conta().perfil();}
function guardar(serie,jogador,fila){
 // v1.9.0: se a temporada acabou, o pódio final fecha antes de somar esta série (js/ui/placar.js).
 const fecha=root.GoghosPlacar?.fecharTemporada?Promise.resolve().then(()=>root.GoghosPlacar.fecharTemporada()).catch(()=>null):Promise.resolve();
 return fecha.then(()=>Conta().registrarPartida(serie,jogador,fila)).then(r=>r?.perfil||lerPerfil());
}

// Sons sintetizados (Web Audio), sem arquivos. Seguem o mudo e o volume do jogo. A tela abre depois da batalha, quando o
// navegador já liberou o áudio pelos cliques da partida.
const Som=(()=>{
 let ac=null,mestre=null,ruidoBuf=null;const tocados=[];
 function prefs(){try{const p=root.GOGHOS?.PresentationFX?.getPreferences?.();if(p)return {mudo:!!p.muted||!(p.volume>0),volume:+p.volume};}catch{}return {mudo:false,volume:.38};}
 function pronto(){
  const p=prefs();if(p.mudo||root.document?.hidden)return false;
  try{
   if(!ac){const C=root.AudioContext||root.webkitAudioContext;if(!C)return false;ac=new C();mestre=ac.createGain();
    const comp=ac.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=4;mestre.connect(comp);comp.connect(ac.destination);
    ruidoBuf=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const d=ruidoBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;}
   if(ac.state==='suspended')ac.resume()?.catch(()=>{});
   mestre.gain.setValueAtTime(Math.min(1,p.volume*1.6),ac.currentTime);return ac.state!=='closed';
  }catch{return false;}
 }
 function env(g,t,pico,ataque,dur){g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,pico),t+ataque);g.gain.exponentialRampToValueAtTime(.0001,t+dur);}
 function tom(t,{f,f2=f,tipo='sine',dur=.2,ganho=.1,ataque=.008}){
  const o=ac.createOscillator(),g=ac.createGain();o.type=tipo;o.frequency.setValueAtTime(f,t);if(f2!==f)o.frequency.exponentialRampToValueAtTime(f2,t+dur*.9);
  env(g,t,ganho,ataque,dur);o.connect(g);g.connect(mestre);o.start(t);o.stop(t+dur+.03);
 }
 function sino(t,f,dur,ganho){const teto=ac.sampleRate*.45;for(const [k,d,g] of [[1,1,1],[2.76,.55,.35],[5.4,.3,.12]])if(f*k<teto)tom(t,{f:f*k,dur:dur*d,ganho:ganho*g,ataque:.003});}
 function ruido(t,{dur=.2,ganho=.08,tipo='bandpass',f=2000,f2=f,q=1,ataque=.01}){
  const s=ac.createBufferSource(),fl=ac.createBiquadFilter(),g=ac.createGain();s.buffer=ruidoBuf;fl.type=tipo;fl.Q.value=q;
  fl.frequency.setValueAtTime(f,t);if(f2!==f)fl.frequency.exponentialRampToValueAtTime(f2,t+dur);env(g,t,ganho,ataque,dur);
  s.connect(fl);fl.connect(g);g.connect(mestre);s.start(t,Math.random()*.5);s.stop(t+dur+.03);
 }
 const SONS={
  entrada(t){ruido(t,{dur:.45,ganho:.09,f:600,f2:3600,q:.7,ataque:.05});},
  vitoria(t){tom(t,{f:140,f2:50,dur:.4,ganho:.3,ataque:.004});[523.3,659.3,784,1046.5,1318.5].forEach((f,i)=>tom(t+.05+i*.07,{f,tipo:'triangle',dur:.34,ganho:.09}));sino(t+.4,1568,.9,.07);},
  derrota(t){tom(t,{f:120,f2:45,dur:.5,ganho:.3,ataque:.004});ruido(t,{dur:.3,ganho:.08,tipo:'lowpass',f:900,f2:200});
   [[392,370],[311.1,293.7],[246.9,220]].forEach(([a,b],i)=>tom(t+.08+i*.2,{f:a,f2:b,tipo:'triangle',dur:.34,ganho:.085}));},
  linha(t,i=0){tom(t,{f:520+i*90,tipo:'triangle',dur:.07,ganho:.06});},
  conta(t,i=0){tom(t,{f:1500+i*55,dur:.035,ganho:.025,ataque:.002});},
  moeda(t){sino(t,1975.5,.5,.07);sino(t+.07,2637,.6,.06);},
  xp(t){[1318.5,1760,2093].forEach((f,i)=>sino(t+i*.05,f,.35,.045));},
  trofeu(t,sinal=1){if(sinal>0){tom(t,{f:392,f2:784,tipo:'triangle',dur:.28,ganho:.08});sino(t+.18,1568,.6,.06);}
   else{tom(t,{f:330,f2:165,tipo:'triangle',dur:.38,ganho:.08});tom(t+.02,{f:247,f2:123,tipo:'sine',dur:.4,ganho:.05});}},
  tier(t,nivel=4){tom(t,{f:110,f2:40,dur:.5,ganho:.34,ataque:.003});ruido(t,{dur:.35,ganho:.12,tipo:'highpass',f:2600,f2:900,ataque:.002});
   const base=[392,440,523.3,587.3,659.3,784,880,1046.5][limitar(nivel,0,7)];sino(t+.05,base,.9,.08);sino(t+.06,base*1.5,.8,.05);
   if(nivel>=5)for(let i=0;i<nivel;i++)sino(t+.18+i*.06,base*2*[1,1.25,1.5,2][i%4],.35,.03);},
  passar(t){tom(t,{f:1760,dur:.05,ganho:.03});},
  clicar(t){tom(t,{f:880,f2:1320,tipo:'triangle',dur:.09,ganho:.08});ruido(t,{dur:.15,ganho:.05,f:3000,f2:6000});}
 };
 function tocar(nome,...a){if(!SONS[nome]||!pronto())return false;try{SONS[nome](ac.currentTime+.012,...a);tocados.push(nome);if(tocados.length>80)tocados.shift();return true;}catch{return false;}}
 return {tocar,tocados:()=>[...tocados],SONS:Object.keys(SONS)};
})();

function arteDe(j){
 const a=ARTES[j.nome];
 if(a)return {...a,chave:j.nome.toLowerCase(),alt:j.nome};
 return j.imagem?{src:j.imagem,tipo:'carta',alt:'Carta de '+j.nome}:null;
}
function markup(dados,op){
 const varios=dados.jogadores.length>1;
 const t=Object.entries(T).map(([k,v])=>'--t-'+k+':'+v+'s').join(';');
 return '<div class="est-ceu" aria-hidden="true"></div>'+
 '<div class="est-lado">'+
  '<div class="est-brilhos" aria-hidden="true">'+Array.from({length:14},(_,i)=>'<i style="--x:'+(1060+(i*137)%820)+'px;--y:'+(90+(i*211)%860)+'px;--d:'+(-(i*.53)).toFixed(2)+'s;--s:'+(.6+(i%4)*.25)+'"></i>').join('')+'</div>'+
  '<div class="est-arte-lugar"></div>'+
 '</div>'+
 '<div class="est-palco" style="'+t+'">'+
  '<div class="est-painel est-entra" aria-hidden="true"></div>'+
  '<h1 class="est-titulo est-entra" id="est-titulo"></h1>'+
  (varios?'<div class="est-quem est-entra" role="group" aria-label="Estatísticas de cada jogador">'+dados.jogadores.map((j,i)=>'<button type="button" class="est-quem-botao" data-jogador="'+i+'" aria-pressed="false">'+esc(playerLabel(j.assento))+'</button>').join('')+'</div>':'')+
  '<div class="est-numeros"></div>'+
  '<ul class="est-premios" aria-label="Recompensas"></ul>'+
  '<div class="est-tier"><span class="est-tier-nome est-entra">TIER</span><span class="est-tier-lugar"></span></div>'+
  '<div class="est-acoes est-entra"></div>'+
 '</div>';
}
function nomePatamar(id){try{return (Conta()&&root.GoghosEconomia||require('./economia')).TROFEUS.patamares.find(p=>p.id===id)?.nome||'';}catch{return '';}}
// v1.2.0: legenda do rank do Ranked depois da série.
function legendaRank(k){return k.mudou==='subiu'?'Subiu para '+k.nome+'!':k.mudou==='caiu'?'Caiu para '+k.nome:k.nome+' · '+numero(k.pontos)+' pontos';}
// v1.1.1: legenda das moedas — a missão que esta série completou ou, sem nenhuma, a mais perto de fechar.
function legendaMissao(j){
 const todas=Array.isArray(j?.missoes)?j.missoes:[];if(!todas.length)return '';
 // v1.6.0: as já pagas nesta janela de 2 horas não contam; com as 3 pagas, as próximas chegam na janela seguinte.
 const m=todas.filter(x=>!x.feita);if(!m.length)return 'Missões: as 3 desta janela já foram pagas';
 const feitas=m.filter(x=>x.completa);
 if(feitas.length===1)return 'Missão: '+feitas[0].texto;
 if(feitas.length>1)return feitas.length+' missões concluídas';
 const p=[...m].sort((a,b)=>b.progresso/b.meta-a.progresso/a.meta)[0];
 return 'Missão: '+p.texto+' · '+numero(p.progresso)+'/'+numero(p.meta);
}
function conteudo(tela,j,dados){
 const r=j.recompensas,palco=tela.querySelector('.est-palco'),arte=arteDe(j);
 tela.dataset.resultado=j.venceu?'vitoria':'derrota';tela.dataset.tier=j.tier.toLowerCase();tela.dataset.jogador=String(j.assento);
 tela.querySelector('.est-titulo').textContent=j.venceu?'VITÓRIA':'DERROTA';
 tela.querySelector('.est-titulo').setAttribute('aria-label',(j.venceu?'Vitória':'Derrota')+(dados.jogadores.length>1?' de '+playerLabel(j.assento)+' com '+j.nome:' com '+j.nome));
 const linhas=[['Abates',j.abates,true],['Dano',j.dano,true],['Aproveitamento',j.aproveitamento],['Tempo total em batalha',relogio(j.ms)]];
 tela.querySelector('.est-numeros').innerHTML=linhas.map(([rot,v,conta],i)=>'<p class="est-linha est-entra" style="--i:'+i+'" data-linha="'+i+'"><span>'+esc(rot)+':</span> <b'+(conta?' data-contar="'+v+'"':'')+'>'+esc(conta?numero(v):v)+'</b></p>').join('');
 const sinal=v=>v<0?'-':'+',moedas=inteiro(j.moedasMissoes),missao=legendaMissao(j);
 tela.dataset.local=dados.local?'sim':'';
 // v1.11.0: Multiplayer local é amistoso: no lugar das recompensas, o aviso (e o MVP/SVP, que não vale nada aqui).
 if(dados.local)tela.querySelector('.est-premios').innerHTML=
  '<li class="est-premio est-amistoso est-entra" style="--i:0" data-premio="amistoso" aria-label="Multiplayer local: partida amistosa, sem troféus, pontos, XP nem missões"><b>AMISTOSO</b>'+
   '<small class="est-patamar">Multiplayer local · sem troféus, pontos, XP nem missões</small></li>'+
  (j.destaque?'<li class="est-premio est-destaque est-entra" style="--i:1" data-premio="destaque" data-destaque="'+j.destaque+'" aria-label="'+(j.destaque==='mvp'?'MVP: melhor da equipe vencedora':'SVP: melhor da equipe derrotada')+'"><b>'+j.destaque.toUpperCase()+'</b></li>':'');
 else tela.querySelector('.est-premios').innerHTML=
  '<li class="est-premio est-moedas est-entra" style="--i:0" data-premio="moedas" aria-label="+'+moedas+' moedas'+(missao?'. '+esc(missao):'')+'"><b><i>+</i> <span data-contar="'+moedas+'">'+numero(moedas)+'</span></b><img src="'+BASE+'moeda.webp" alt="">'+
   (missao?'<small class="est-patamar est-missao">'+esc(missao)+'</small>':'')+'</li>'+
  '<li class="est-premio est-xp est-entra" style="--i:1" data-premio="xp" aria-label="+'+r.xp+' de XP"><b><i>+</i> <span data-contar="'+r.xp+'">'+numero(r.xp)+'</span></b><em>XP</em></li>'+
  '<li class="est-premio est-trofeus est-entra" style="--i:2" data-premio="trofeus" data-sinal="'+(r.trofeus<0?'menos':'mais')+'" aria-label="'+sinal(r.trofeus)+Math.abs(r.trofeus)+' troféus"><b><i>'+sinal(r.trofeus)+'</i> <span data-contar="'+Math.abs(r.trofeus)+'">'+numero(Math.abs(r.trofeus))+'</span></b><img src="'+BASE+'trofeu.webp" alt="">'+
   (r.patamar||j.destaque?'<small class="est-patamar">'+esc([nomePatamar(r.patamar),j.destaque==='mvp'?'MVP +15%':j.destaque==='svp'?'SVP +5%':'',dados.fila==='ranked'?'Ranked +35%':''].filter(Boolean).join(' · '))+'</small>':'')+'</li>'+
  (j.rank?'<li class="est-premio est-rank est-entra" style="--i:4" data-premio="rank" data-rank="'+esc(j.rank.depois)+'" data-sinal="'+(j.rank.delta<0?'menos':'mais')+'"'+(j.rank.mudou?' data-mudou="'+j.rank.mudou+'"':'')+
   ' aria-label="'+esc(sinal(j.rank.delta)+Math.abs(j.rank.delta)+' pontos de Ranked. '+legendaRank(j.rank))+'"><img src="'+esc(j.rank.icone)+'" alt=""><b><i>'+sinal(j.rank.delta)+'</i> <span data-contar="'+Math.abs(j.rank.delta)+'">'+numero(Math.abs(j.rank.delta))+'</span></b>'+
   '<small class="est-patamar est-rank-legenda">'+esc(legendaRank(j.rank))+'</small></li>':'')+
  (j.destaque?'<li class="est-premio est-destaque est-entra" style="--i:3" data-premio="destaque" data-destaque="'+j.destaque+'" aria-label="'+(j.destaque==='mvp'?'MVP: melhor da equipe vencedora':'SVP: melhor da equipe derrotada')+'"><b>'+j.destaque.toUpperCase()+'</b></li>':'');
 tela.querySelector('.est-tier-lugar').innerHTML='<img class="est-tier-icone est-entra" src="'+BASE+'tier-'+j.tier.toLowerCase()+'.webp" alt="Tier '+j.tier+'"><i class="est-onda" aria-hidden="true"></i>';
 tela.querySelector('.est-arte-lugar').innerHTML=arte?'<div class="est-arte est-entra" data-tipo="'+arte.tipo+'" data-arte="'+esc(arte.chave||'carta')+'"'+(arte.flutua?' data-flutua=""':'')+(arte.corte?' data-corte=""':'')+'><img src="'+esc(arte.src)+'" alt="'+esc(arte.alt)+'" draggable="false"></div>':'';
 for(const b of tela.querySelectorAll('.est-quem-botao'))b.setAttribute('aria-pressed',String(+b.dataset.jogador===j.assento-1));
 palco.dataset.nome=j.nome;
}

let ativo=null;
function fechar(){
 if(!ativo)return false;
 const a=ativo;ativo=null;for(const id of a.timers)clearTimeout(id);cancelAnimationFrame(a.raf);
 root.removeEventListener('resize',a.ajustar);a.tela.remove();return true;
}
function mostrar(dados,op={}){
 fechar();
 if(!dados?.jogadores?.length)return null;
 const doc=root.document,reduzido=op.reduzido??!!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const tela=doc.createElement('section');
 tela.className='est';tela.setAttribute('role','dialog');tela.setAttribute('aria-modal','true');tela.setAttribute('aria-labelledby','est-titulo');
 if(reduzido)tela.classList.add('est-quieto','est-pronto');
 tela.innerHTML=markup(dados,op);
 const a={tela,dados,op,timers:[],raf:0,contas:[],atual:0,pronto:reduzido,perfil:null};ativo=a;
 a.ajustar=()=>{const w=root.innerWidth||1920,h=root.innerHeight||1080;tela.style.setProperty('--k',String(Math.min(w/1920,h/1080)));};
 a.ajustar();root.addEventListener('resize',a.ajustar);
 // Botões: com vitória, Continuar leva à comemoração; com derrota, Jogar de novo e Menu.
 const acoes=[];
 if(op.continuar)acoes.push(['continuar','Continuar',true]);
 else{if(op.jogarDeNovo)acoes.push(['jogar','Jogar de novo',true]);if(op.menu)acoes.push(['menu','Menu',false]);}
 tela.querySelector('.est-acoes').innerHTML=acoes.map(([id,rot,p])=>'<button type="button" class="est-botao'+(p?' est-primario':'')+'" data-acao="'+id+'">'+rot+'</button>').join('');
 const inicial=Math.max(0,dados.jogadores.findIndex(j=>j.venceu));
 a.atual=dados.jogadores.length>1?inicial:0;
 conteudo(tela,dados.jogadores[a.atual],dados);
 doc.body.appendChild(tela);
 // Perfil: soma as recompensas do primeiro jogador (dono do perfil neste aparelho).
 a.perfil=lerPerfil();
 if(op.salvar!==false&&!dados.local){
  guardar(dados.serie,dados.jogadores[0],dados.fila).then(profile=>{a.perfil=profile;}).catch(error=>console.warn('Recompensa da arena',error));
 }
 tela.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!a.pronto&&!b?.matches('[data-acao]')){pular();return;}
  if(!b)return;
  if(b.dataset.jogador!==undefined){trocar(+b.dataset.jogador);return;}
  const acao=b.dataset.acao;if(!acao)return;
  Som.tocar('clicar');
  if(acao==='continuar')op.continuar?.();else if(acao==='jogar'){fechar();op.jogarDeNovo?.();}else if(acao==='menu')op.menu?.();
 });
 tela.addEventListener('pointerover',e=>{const b=e.target.closest('button');if(b&&a.pronto&&!b.contains(e.relatedTarget))Som.tocar('passar');});
 tela.addEventListener('keydown',e=>{
  if(!a.pronto&&(e.key==='Enter'||e.key===' '||e.key==='Escape')){e.preventDefault();pular();return;}
  if(e.key==='Tab'){const f=[...tela.querySelectorAll('button:not([disabled])')];if(!f.length)return;const i=f.indexOf(doc.activeElement);
   if(e.shiftKey&&i<=0){e.preventDefault();f[f.length-1].focus();}else if(!e.shiftKey&&i===f.length-1){e.preventDefault();f[0].focus();}}
  if(dados.jogadores.length>1&&(e.key==='ArrowLeft'||e.key==='ArrowRight')&&e.target.closest('.est-quem')){e.preventDefault();trocar((a.atual+1)%dados.jogadores.length,true);}
 });
 tela.tabIndex=-1;tela.focus({preventScroll:true});
 if(reduzido)finalizar();else entrada();
 return controle();

 function agendar(s,fn){const id=setTimeout(()=>{a.timers=a.timers.filter(x=>x!==id);if(ativo===a)fn();},s*1000);a.timers.push(id);}
 function entrada(){
  const j=dados.jogadores[a.atual];
  tela.classList.remove('est-pronto');tela.classList.add('est-anima');a.pronto=false;
  Som.tocar('entrada');
  agendar(T.titulo,()=>Som.tocar(j.venceu?'vitoria':'derrota'));
  tela.querySelectorAll('.est-linha').forEach((el,i)=>agendar(T.linhas+i*T.passo,()=>{Som.tocar('linha',i);const n=el.querySelector('[data-contar]');if(n)contar(n,.7);}));
  tela.querySelectorAll('.est-premio').forEach((el,i)=>agendar(T.premios+i*T.passoPremio,()=>{
   const p=el.dataset.premio;Som.tocar(p==='moedas'?'moeda':p==='xp'?'xp':'trofeu',el.dataset.sinal==='menos'?-1:1);contar(el.querySelector('[data-contar]'),.65,true);}));
  agendar(T.tier,()=>Som.tocar('tier',7-TIERS.findIndex(t=>t.id===j.tier)));
  agendar(T.acoes+.25,finalizar);
  tela.querySelectorAll('[data-contar]').forEach(n=>{n.textContent='0';});
 }
 // Números sobem de 0 até o valor (o último quadro é sempre o valor exato).
 function contar(el,dur,tique){
  if(!el)return;const alvo=+el.dataset.contar||0,t0=root.performance.now();let faixa=-1;
  a.contas.push({el,alvo});
  const passo=()=>{
   if(ativo!==a)return;const p=limitar((root.performance.now()-t0)/(dur*1000)),v=Math.round(alvo*(1-Math.pow(1-p,3)));
   el.textContent=numero(v);const f=Math.min(7,Math.floor(p*8));if(tique&&alvo>0&&f!==faixa){faixa=f;Som.tocar('conta',f);}
   if(p<1)a.raf=requestAnimationFrame(passo);else a.contas=a.contas.filter(c=>c.el!==el);
  };
  a.raf=requestAnimationFrame(passo);
  agendar(dur+.2,()=>{el.textContent=numero(alvo);});
 }
 function finalizar(){
  for(const id of a.timers)clearTimeout(id);a.timers=[];
  tela.querySelectorAll('[data-contar]').forEach(n=>{n.textContent=numero(+n.dataset.contar||0);});
  tela.classList.add('est-pronto');tela.classList.remove('est-anima');a.pronto=true;
  const alvo=tela.querySelector('.est-primario')||tela.querySelector('.est-botao');alvo?.focus({preventScroll:true});
 }
 function pular(){if(a.pronto)return;const j=dados.jogadores[a.atual];finalizar();Som.tocar('tier',7-TIERS.findIndex(t=>t.id===j.tier));}
 function trocar(i,foco){
  if(i===a.atual||!dados.jogadores[i])return;
  a.atual=i;for(const id of a.timers)clearTimeout(id);a.timers=[];
  conteudo(tela,dados.jogadores[i],dados);
  if(reduzido){finalizar();}else{tela.classList.remove('est-pronto','est-anima');void tela.offsetWidth;tela.classList.add('est-troca');finalizar();Som.tocar('tier',7-TIERS.findIndex(t=>t.id===dados.jogadores[i].tier));
   const fim=setTimeout(()=>tela.classList.remove('est-troca'),900);a.timers.push(fim);}
  if(foco)tela.querySelector('.est-quem-botao[aria-pressed="true"]')?.focus();
 }
 function controle(){return Object.freeze({elemento:tela,pular,trocar,fechar,get pronto(){return a.pronto;},get jogador(){return dados.jogadores[a.atual];}});}
}
function estado(){
 if(!ativo)return {aberta:false,perfil:lerPerfil(),sons:Som.tocados()};
 const j=ativo.dados.jogadores[ativo.atual];
 return {aberta:true,pronto:ativo.pronto,jogador:JSON.parse(JSON.stringify(j)),jogadores:ativo.dados.jogadores.length,perfil:ativo.perfil,sons:Som.tocados()};
}
root.GoghosEstatisticas=Object.freeze({mostrar,fechar,estado,resumo,desempenho,tier,recompensas,semPontos,lerPerfil,TIERS,ARTES,T,SONS:Som.SONS});
})(typeof window!=='undefined'?window:globalThis);
