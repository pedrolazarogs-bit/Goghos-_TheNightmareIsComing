/* GOGHOS · Ranking local e contas simuladas dos bots, neste aparelho.
   v0.99.12 (GPT): 20 bots com nome fixo, sorteados para as vagas de bot de cada série.
   v0.99.13: apelido editável de quem joga; Tiers F–SSS pela faixa de troféus.
   v1.0.0: cada bot tem uma conta própria, persistente e independente, com as mesmas regras de quem joga (js/ui/conta.js):
   moedas, troféus, vitórias, derrotas, personagens e cartas de apoio desbloqueados e o histórico. Depois do reset
   único da v1.0.0, todos começam como uma conta nova (0 troféus, 0 moedas, Mike, Stally e Elish, Bandeide e Na Moleira).
   - Partidas: o bot que joga com quem joga recebe a recompensa da própria partida; os outros jogam uma série simulada
     de fundo (mesma tabela de recompensas), com chance de vitória pela experiência e pela coleção (sem mexer em vida,
     dano, velocidade ou dados de ninguém).
   - Compras: o bot gasta as moedas como um jogador faria — primeiro até ter 7 personagens (o mínimo do Ranked), depois
     cartas de apoio e personagens mais raros, com compra direta ou Booster.
   - Experiência (0,2 a 1): partidas jogadas e troféus. Bots experientes decidem melhor na seleção e na batalha
     (js/selecao/modelo.js e js/penxy/ia.js); a força das cartas não muda.
   - O retrospecto de quem joga fica na conta (goghos.sanctuary.v1); este arquivo guarda só os bots (goghos.bots.v1).
   v1.9.0 (pedido do autor): pódio da temporada. Quando a temporada do Passe de quem joga termina, fecharTemporada()
   congela o Ranking como estava (antes de somar qualquer série nova), grava o pódio final e o lugar de quem joga na
   conta e paga na hora os bots que ficaram em 1º, 2º ou 3º (E.PODIO); quem joga resgata o prêmio no Ranking. */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const E=isNode?require('./economia'):root.GoghosEconomia;
const C=isNode?require('./conta'):root.GoghosConta;
const packs=()=>isNode?require('./pacotes-modelo'):root.GoghosPacotes;

// [id, nome, personagem favorito (arte inteira da seleção, recortada no rosto pela tela de Ranking)]
const V98=['chama','daztirry','mike','nully','penxy','sam','sarck','unicorn','zuri'];
const art=name=>'assets/selecao-v0'+(V98.includes(name)?'98':'99')+'/'+name+'.webp';
// Estilo de cada bot: a classe que ele prefere ao comprar e escolher personagens (dá personalidade às coleções).
const profiles=Object.freeze([
 ['brasa-fria','BrasaFria','chama','Mago'],['runa-roxa','RunaRoxa','elish','Suporte'],['lua-torta','LuaTorta','sarck','Assassin'],['pedra-nova','PedraNova','rayvilin','Fighter'],
 ['corte-lunar','CorteLunar','nully','Assassin'],['eco-sombrio','EcoSombrio','vaglar','Mago'],['dado-fantasma','DadoFanta','rayyb','Suporte'],['nexo-azul','NexoAzul','zuri','Suporte'],
 ['sombra-viva','SombraViva','ddx','Fighter'],['vento-rubro','VentoRubro','daztirry','Fighter'],['vulto-do-vale','VultoVale','fonior','Mago'],['mira-certa','MiraCerta','stally','Fighter'],
 ['raio-mudo','RaioMudo','petra','Destroyer'],['lobo-lilas','LoboLilás','mike','Destroyer'],['olho-de-ambar','OlhoÂmbar','barn','Suporte'],['cristal-negro','CristalNoir','cavaleiro','Tank'],
 ['capuz-rosa','CapuzRosa','unicorn','Suporte'],['arco-neon','ArcoNeon','jonh','Fighter'],['cinza-real','CinzaReal','endrik','Destroyer'],['espinho-dourado','EspinhoSol','sam','Fighter']
].map(([id,name,fav,style])=>Object.freeze({id,name,avatar:art(fav),style})));
const byId=new Map(profiles.map(profile=>[profile.id,profile]));
const key='goghos.bots.v1',nameKey='goghos.apelido.v1';
const PLAYER_AVATAR=art('penxy');
// Faixas de troféus do ranking (do menor para o maior), com os ícones de Tier da tela de estatísticas.
const TIERS=Object.freeze([
 {id:'F',min:0},{id:'D',min:120},{id:'C',min:300},{id:'B',min:520},{id:'A',min:800},{id:'S',min:1150},{id:'SS',min:1550},{id:'SSS',min:2000}
].map(t=>Object.freeze({...t,icon:'assets/estatisticas-v090/tier-'+t.id.toLowerCase()+'.webp'})));
const integer=value=>Number.isFinite(+value)?Math.max(0,Math.floor(+value)):0;
const profile=id=>byId.get(id)||null;
let memory=null,memoryOnly=false,nameMemory='';

function tierOf(trophies){const n=integer(trophies);return [...TIERS].reverse().find(t=>n>=t.min)||TIERS[0];}
function nextTier(trophies){const n=integer(trophies);return TIERS.find(t=>t.min>n)||null;}

function nickname(){
 try{const saved=root.localStorage?.getItem(nameKey);if(typeof saved==='string')return clean(saved);}catch{}
 return nameMemory;
}
function clean(text){return String(text||'').replace(/[\u0000-\u001f<>]/g,'').replace(/\s+/g,' ').trim().slice(0,16);}
function setNickname(text){
 const value=clean(text);nameMemory=value;
 try{if(value)root.localStorage?.setItem(nameKey,value);else root.localStorage?.removeItem(nameKey);}catch{}
 return value;
}
// Nome de quem joga: o apelido salvo para o Jogador 1; sem apelido, "Jogador" sozinho ou "Jogador N" com duas pessoas.
function playerName(seat=1,two=false){
 const nick=seat===1?nickname():'';
 return nick||(two||seat>1?'Jogador '+seat:'Jogador');
}

// ——— Contas dos bots ———
function fresh(){return {dataVersion:E.DADOS.versao,reset:E.DADOS.reset,bots:{},matches:[],podios:[]};}
function account(data,id){
 const a=C.normalizar(data.bots[id]);
 return a;
}
function read(){
 if(memoryOnly&&memory)return memory;
 let saved=null;
 try{saved=JSON.parse(root.localStorage?.getItem(key)||'null');}catch(error){if(!(error instanceof SyntaxError))memoryOnly=true;}
 // Reset único da v1.0.0: os bots recomeçam como contas novas (uma vez; a versão dos dados fica gravada).
 if(!saved||typeof saved!=='object'||integer(saved.dataVersion)<E.DADOS.versao||saved.reset!==E.DADOS.reset){
  const data=memory&&memory.reset===E.DADOS.reset?memory:fresh();
  save(data);
  return data;
 }
 return {dataVersion:saved.dataVersion,reset:saved.reset,bots:saved.bots&&typeof saved.bots==='object'?saved.bots:{},matches:Array.isArray(saved.matches)?saved.matches:[],
  podios:Array.isArray(saved.podios)?saved.podios.filter(x=>typeof x==='string'):[]};
}
function save(data){
 memory=data;
 if(memoryOnly)return;
 try{root.localStorage?.setItem(key,JSON.stringify(data));}catch{memoryOnly=true;}
}
// Experiência do bot (0,2 a 1): partidas jogadas e troféus.
function skillOf(a){
 const m=Math.min(1,integer(a?.matches)/80),t=Math.min(1,integer(a?.trophies)/2500);
 return Math.round(100*Math.min(1,Math.max(.2,.2+.5*m+.3*t)))/100;
}
function botAccount(id){if(!byId.has(id))return null;return account(read(),id);}
function botSkill(id){return skillOf(botAccount(id));}

// Gastos do bot, como um jogador: até 7 personagens primeiro (o Ranked), depois apoios e personagens mais raros.
const STYLE_OF=new Map(profiles.map(p=>[p.id,p.style]));
function rolesOf(){
 const deck=root.GoghosProfileDeck&&root.GoghosCharacters?root.GoghosProfileDeck(root.GoghosCharacters):isNode?require('../penxy/profiles')(require('../lab/characters')):[];
 return new Map(deck.map(c=>[c.name,c.role]));
}
let roleCache=null;
const roleOf=name=>(roleCache||(roleCache=rolesOf())).get(name)||'';
function preferred(a,id,list){
 const style=STYLE_OF.get(id);
 return [...list].sort((x,y)=>Number(roleOf(y)===style)-Number(roleOf(x)===style)||C.precoPersonagem(x)-C.precoPersonagem(y)||x.localeCompare(y));
}
function spend(a,id,random=Math.random){
 const bought=[],reserve=integer(E.BOTS.reservaMinima);
 // v1.1.0: só os que têm preço (a Unicorn, exclusiva do Passe, fica de fora; o Passe é só de quem joga).
 const locked=()=>C.COLECAO.filter(n=>!C.possui(a,n)&&Number.isFinite(C.precoPersonagem(n)));
 const P=packs();
 for(let guard=0;guard<4;guard++){
  const coins=integer(a.coins)-reserve,owned=a.characters.length;
  let done=null;
  // Booster de apoio grátis (o primeiro).
  if(P&&P.status('apoio',P.view(a)).can&&P.cost('apoio',P.view(a))===0){done=P.openFor(a,'apoio',random);}
  else if(owned<E.RANKED.personagens){
   const cheap=preferred(a,id,locked().filter(n=>C.precoPersonagem(n)<=coins));
   if(cheap.length&&random()<.75)done=C.comprarPersonagem(a,cheap[0]);
   else if(C.statusBooster(a,'basic').can&&coins>=E.BOOSTERS_PERSONAGEM.basic.preco&&random()<.5)done=C.abrirBooster(a,'basic',random);
  }else{
   const r=random(),skill=skillOf(a);
   const sup=P?P.status('apoio',P.view(a)):null;
   // v1.8.0: Booster ULTRA quando o bot já tem o personagem de uma carta ULTRA que ainda não é dele.
   const ultra=C.statusBoosterUltra?C.statusBoosterUltra(a):null,querUltra=!!ultra?.can&&C.ULTRAS.some(u=>!C.possuiUltra(a,u.id)&&C.possui(a,u.personagem));
   if(querUltra&&coins>=ultra.price&&r<.12+.08*skill)done=C.abrirBoosterUltra(a,'ultra',random);
   else if(sup?.can&&coins>=sup.price&&r<.35)done=P.openFor(a,'apoio',random);
   else if(C.statusBooster(a,'ultimate').can&&coins>=E.BOOSTERS_PERSONAGEM.ultimate.preco&&r<.25+.2*skill)done=C.abrirBooster(a,'ultimate',random);
   else if(C.statusBooster(a,'premium').can&&coins>=E.BOOSTERS_PERSONAGEM.premium.preco&&r<.45)done=C.abrirBooster(a,'premium',random);
   else{
    // Bots experientes juntam moedas para o personagem mais raro que já podem pagar; os novatos compram o primeiro.
    const can=preferred(a,id,locked().filter(n=>C.precoPersonagem(n)<=coins));
    if(can.length&&r<.55){const pick=skill>.55?can.sort((x,y)=>C.precoPersonagem(y)-C.precoPersonagem(x))[0]:can[0];done=C.comprarPersonagem(a,pick);}
   }
  }
  if(!done||done.error)break;
  // Conta simulada: sem tela de revelação, o pacote aberto já está na coleção.
  delete a.pendingCharacterPack;delete a.pendingSupportPack;delete a.pendingSupportPackType;delete a.pendingUltraPack;
  bought.push(done.name||done.card?.name||done.id);
 }
 if(a.history.length>E.BOTS.historico)a.history=a.history.slice(-E.BOTS.historico);
 return bought;
}
// Série de fundo: a chance de vitória sobe com a experiência e a coleção e cai com os troféus (adversários mais fortes).
function backgroundSeries(a,random=Math.random){
 const st=C.statusRanked(a),fila=st.ok&&random()<.5?'ranked':'casual';
 const collection=Math.min(1,a.characters.length/14),level=Math.min(1,integer(a.trophies)/2400);
 const chance=Math.min(E.BOTS.chanceVitoriaMax,Math.max(E.BOTS.chanceVitoriaMin,.5+.28*(skillOf(a)-.45)+.18*(collection-.35)-.22*(level-.3)));
 const won=random()<chance,d=won?45+Math.round(random()*40):20+Math.round(random()*40);
 // v1.1.0: troféus pelo patamar do bot; numa série de fundo, o bot é o destaque da equipe dele uma vez em quatro.
 const destaque=random()<.25?(won?'mvp':'svp'):null;
 C.aplicarPartida(a,{venceu:won,recompensas:C.recompensas(fila,won,d,{trofeus:a.trophies,destaque}),fila,texto:(won?'Vitória':'Derrota')+' numa série '+(fila==='ranked'?'Ranked':'Casual')+' de fundo.'});
 // v1.1.1: a série não dá moedas; o bot ganha as das missões que fechar.
 C.missoesBot?.(a,random);
 return won;
}
function draw(seats,random=Math.random,assigned={},options={}){
 const used=new Set();
 const result={};
 for(const seat of seats){
  const id=assigned?.[seat];
  if(byId.has(id)&&!used.has(id)){result[seat]=id;used.add(id);}
 }
 let available=profiles.filter(p=>!used.has(p.id));
 // Ranked: os bots mais próximos dos troféus de quem joga (com um pouco de sorteio entre os 12 mais próximos).
 if(options.fila==='ranked'&&Number.isFinite(options.trofeus)){
  const data=read();
  // Primeiro os bots que já cumprem os requisitos do Ranked; entre eles, os de troféus mais próximos.
  available=available.map(p=>{const a=account(data,p.id);return {p,ok:C.statusRanked(a).ok,gap:Math.abs(integer(a.trophies)-options.trofeus)};})
   .sort((x,y)=>Number(y.ok)-Number(x.ok)||x.gap-y.gap).slice(0,Math.max(seats.length,12)).map(x=>x.p);
 }
 for(const seat of seats){
  if(result[seat]||!available.length)continue;
  const i=Math.min(available.length-1,Math.floor(random()*available.length));
  result[seat]=available.splice(i,1)[0].id;
 }
 return result;
}
function matchId(){
 const uuid=root.crypto?.randomUUID?.();
 return uuid||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)+'-'+Math.random().toString(36).slice(2);
}
// Registra a série: os bots que jogaram recebem a própria recompensa; os outros jogam uma série de fundo; todos gastam.
function commit(summary,random=Math.random){
 if(!summary?.botMatch||!summary.jogadores?.length)return false;
 const data=read();
 if(data.matches.includes(summary.botMatch))return false;
 const fila=summary.fila==='ranked'?'ranked':'casual',played=new Set();
 for(const bot of summary.bots||[]){
  if(!byId.has(bot.botId)||played.has(bot.botId))continue;
  played.add(bot.botId);
  const a=account(data,bot.botId);
  // v1.1.0: os troféus saem do patamar da conta do bot (e do MVP/SVP da partida).
  const r=bot.recompensas||C.recompensas(fila,!!bot.venceu,bot.desempenho);
  C.aplicarPartida(a,{venceu:!!bot.venceu,recompensas:{...r,moedas:0,trofeus:C.trofeusPartida(fila,!!bot.venceu,a.trophies,bot.destaque||r.destaque||null)},fila});
  C.missoesBot?.(a,random);
  spend(a,bot.botId,random);
  data.bots[bot.botId]=a;
 }
 if(E.BOTS.serieDeFundo)for(const p of profiles){
  if(played.has(p.id))continue;
  const a=account(data,p.id);
  backgroundSeries(a,random);spend(a,p.id,random);
  data.bots[p.id]=a;
 }
 data.matches.push(summary.botMatch);
 // Só as últimas séries são lembradas para evitar contar duas vezes; o histórico não cresce sem limite.
 if(data.matches.length>200)data.matches=data.matches.slice(-200);
 save(data);
 return true;
}
function register(summary){
 // A lock serializes updates from arena tabs of the same origin when the browser provides it.
 // v1.9.0: a temporada que terminou fecha antes (o pódio final não conta a série nova).
 const locks=root.navigator?.locks;
 return fecharTemporada().catch(()=>null).then(()=>{
  if(!locks)return commit(summary);
  return locks.request(key,()=>commit(summary)).catch(()=>commit(summary));
 });
}
// ——— Pódio da temporada (v1.9.0) ———
// Fecha a temporada uma vez: o Ranking daquele momento vira o pódio final. Chamadas ao mesmo tempo (fim da série, menu,
// Ranking) esperam a mesma promessa. Sem temporada encerrada, ou já fechada, não grava nada.
let fechando=null;
function precisaFechar(p){
 const S=E.PODIO;
 return !!(S&&C.PASSE&&S.temporada===C.PASSE.id&&p?.pass?.season===C.PASSE.id&&C.passeEncerrado(p.pass)&&p.podium?.season!==S.temporada);
}
function fecharTemporada(random=Math.random){
 if(fechando)return fechando;
 let p;try{p=C.perfil();}catch{return Promise.resolve({fechado:false});}
 if(!precisaFechar(p))return Promise.resolve({fechado:p?.podium?.season===E.PODIO?.temporada,lugar:p?.podium?.lugar||0});
 fechando=C.transacao(null,conta=>{
  if(!precisaFechar(conta))return {ok:true,fechado:true,lugar:conta.podium?.lugar||0};
  const rows=standings(),eu=rows.find(r=>r.human),top=rows.slice(0,3);
  const final={fechadaEm:C.agora(),lugar:eu?.rank||0,total:rows.length,trophies:eu?.trophies||0,
   podio:top.map(r=>({id:r.id,name:r.name,avatar:r.avatar,trophies:r.trophies,lugar:r.rank,human:!!r.human}))};
  C.gravarPodio(conta,final);
  // Os bots do pódio recebem na hora (uma vez por temporada, mesmo se a conta de quem joga recomeçar).
  const data=read(),S=E.PODIO.temporada,pagos=[];
  if(!data.podios.includes(S)){
   for(const r of top){if(r.human||!byId.has(r.id))continue;const a=account(data,r.id);const pr=C.entregarPodio(a,r.rank,random);if(!pr.error){data.bots[r.id]=a;pagos.push({id:r.id,lugar:r.rank,premio:pr});}}
   data.podios=[...data.podios,S];save(data);
  }
  return {ok:true,fechado:true,novo:true,lugar:final.lugar,podio:final.podio,bots:pagos};
 }).finally(()=>{fechando=null;});
 return fechando;
}
// Pódio final gravado na conta de quem joga (null enquanto a temporada não fechou).
function podioFinal(){const st=C.statusPodio?.(C.perfil());return st?.fechado?st:null;}
const winRate=r=>r.wins+r.losses?Math.round(100*r.wins/(r.wins+r.losses)):null;
function row(a){
 return {trophies:integer(a.trophies),rankedPoints:integer(a.rankedPoints),wins:integer(a.wins),losses:integer(a.losses),coins:integer(a.coins),xp:integer(a.xp),matches:integer(a.matches),
  characters:[...a.characters],supports:[...a.ownedSupports],history:[...(a.history||[])].reverse()};
}
function standings(){
 const data=read(),me=C.perfil();
 const player={...row(me),id:'player',name:playerName(),avatar:PLAYER_AVATAR,human:true,title:C.equipado(me,'titulo')?.texto||'',frame:C.equipado(me,'moldura')?.id||''};
 return [player,...profiles.map(p=>{const a=account(data,p.id);return {...p,...row(a),skill:skillOf(a)};})]
  .sort((a,b)=>b.trophies-a.trophies||b.wins-a.wins||a.losses-b.losses||a.name.localeCompare(b.name,'pt-BR'))
  .map((r,i)=>({...r,rank:i+1,tier:tierOf(r.trophies).id,winRate:winRate(r),ranked:C.statusRanked({trophies:r.trophies,characters:r.characters}).ok,
   // v1.2.0: rank do Ranked (pelos pontos de Ranked da conta).
   rankId:C.rankDe?.(r.rankedPoints)?.id||'madeira'}));
}
// Coleção de cada lugar de bot (nomes dos personagens e ids das cartas de apoio), para a seleção e a batalha.
// v1.3.0: deck = as 3 cartas de apoio que o bot leva para a partida (no máximo 1 Lendária), montado como o de quem joga.
function collectionOf(id){const a=botAccount(id);return a?{characters:[...a.characters],supports:[...a.ownedSupports],deck:C.apoiosAtivos(a),skill:skillOf(a),ultras:C.ultrasUsaveis?C.ultrasUsaveis(a):[]}:null;}
const api=Object.freeze({profiles,profile,playerName,nickname,setNickname,draw,matchId,register,commit,standings,tierOf,nextTier,TIERS,PLAYER_AVATAR,
 botAccount,botSkill,collectionOf,skillOf,spend,backgroundSeries,read,fecharTemporada,podioFinal});
if(isNode)module.exports=api;else root.GoghosPlacar=api;
})(globalThis);
