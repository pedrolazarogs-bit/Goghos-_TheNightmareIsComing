/* GOGHOS · Ranking local da arena: identidade, troféus e retrospecto dos bots e do jogador neste aparelho.
   v0.99.12 (GPT): 20 bots com nome fixo, sorteados para as vagas de bot de cada série; cada série solo soma o resultado
   de cada um (troféus, vitórias e derrotas) com as mesmas recompensas da tela de estatísticas.
   v0.99.13: o nome do jogador deixou de ser fixo no código — é um apelido editável na tela de Ranking (sem apelido,
   continua "Jogador", ou "Jogador 1" e "Jogador 2" com duas pessoas). Cada bot começa a temporada com um retrospecto
   próprio (troféus, vitórias e derrotas sorteados pelo nome, sempre iguais) e um personagem favorito, para o ranking
   não nascer com 21 linhas zeradas. A faixa de troféus define o Tier do ranking, com os ícones da tela de estatísticas. */
(function(root){
'use strict';

// [id, nome, personagem favorito (arte inteira da seleção, recortada no rosto pela tela de Ranking)]
const V98=['chama','daztirry','mike','nully','penxy','sam','sarck','unicorn','zuri'];
const art=name=>'assets/selecao-v0'+(V98.includes(name)?'98':'99')+'/'+name+'.webp';
const profiles=Object.freeze([
 ['brasa-fria','BrasaFria','chama'],['runa-roxa','RunaRoxa','elish'],['lua-torta','LuaTorta','sarck'],['pedra-nova','PedraNova','rayvilin'],
 ['corte-lunar','CorteLunar','nully'],['eco-sombrio','EcoSombrio','vaglar'],['dado-fantasma','DadoFanta','rayyb'],['nexo-azul','NexoAzul','zuri'],
 ['sombra-viva','SombraViva','ddx'],['vento-rubro','VentoRubro','daztirry'],['vulto-do-vale','VultoVale','fonior'],['mira-certa','MiraCerta','stally'],
 ['raio-mudo','RaioMudo','petra'],['lobo-lilas','LoboLilás','mike'],['olho-de-ambar','OlhoÂmbar','barn'],['cristal-negro','CristalNoir','cavaleiro'],
 ['capuz-rosa','CapuzRosa','unicorn'],['arco-neon','ArcoNeon','jonh'],['cinza-real','CinzaReal','endrik'],['espinho-dourado','EspinhoSol','sam']
].map(([id,name,fav])=>Object.freeze({id,name,avatar:art(fav)})));
const byId=new Map(profiles.map(profile=>[profile.id,profile]));
const key='goghos.bots.v1',playerKey='goghos.sanctuary.v1',nameKey='goghos.apelido.v1';
const PLAYER_AVATAR=art('penxy');
// Faixas de troféus do ranking (do menor para o maior), com os ícones de Tier da tela de estatísticas.
const TIERS=Object.freeze([
 {id:'F',min:0},{id:'D',min:120},{id:'C',min:300},{id:'B',min:520},{id:'A',min:800},{id:'S',min:1150},{id:'SS',min:1550},{id:'SSS',min:2000}
].map(t=>Object.freeze({...t,icon:'assets/estatisticas-v090/tier-'+t.id.toLowerCase()+'.webp'})));
const integer=value=>Number.isFinite(value)?Math.max(0,Math.floor(value)):0;
const profile=id=>byId.get(id)||null;
const record=value=>({
 trophies:integer(value?.trophies),wins:integer(value?.wins),losses:integer(value?.losses),
 coins:integer(value?.coins),xp:integer(value?.xp)
});
let memory={bots:{},player:{},matches:[]},memoryOnly=false,nameMemory='';

// Retrospecto inicial do bot, sorteado pelo id (sempre o mesmo): troféus de 40 a ~1700 e partidas coerentes com eles.
function hash(text){let h=2166136261;for(const ch of text){h^=ch.codePointAt(0);h=Math.imul(h,16777619);}return h>>>0;}
function baseline(id){
 let h=hash(id);const next=()=>(h=(Math.imul(h,1103515245)+12345)>>>0)/4294967296;
 const skill=next(),trophies=Math.round(40+Math.pow(skill,1.35)*1660),games=8+Math.floor(next()*34);
 const wins=Math.min(games,Math.max(0,Math.round(games*(.32+skill*.42))));
 return {trophies,wins,losses:games-wins,coins:0,xp:0};
}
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

function read(){
 if(memoryOnly)return memory;
 try{
  const saved=JSON.parse(root.localStorage?.getItem(key)||'null');
  if(saved&&typeof saved==='object')return {bots:saved.bots||{},player:saved.player||{},matches:Array.isArray(saved.matches)?saved.matches:[]};
 }catch{}
 return memory;
}
function save(data){
 memory=data;
 try{root.localStorage?.setItem(key,JSON.stringify(data));}catch{memoryOnly=true;}
}
function draw(seats,random=Math.random,assigned={}){
 const used=new Set();
 const result={};
 for(const seat of seats){
  const id=assigned?.[seat];
  if(byId.has(id)&&!used.has(id)){result[seat]=id;used.add(id);}
 }
 const available=profiles.filter(p=>!used.has(p.id));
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
function add(previous,result){
 const row=record(previous),r=result.recompensas||{};
 row.wins+=Number(!!result.venceu);
 row.losses+=Number(!result.venceu);
 row.trophies=Math.max(0,row.trophies+(Number(r.trofeus)||0));
 row.coins+=integer(r.moedas);
 row.xp+=integer(r.xp);
 return row;
}
function botRecord(data,id){return data.bots[id]?record(data.bots[id]):baseline(id);}
function commit(summary){
 if(!summary?.botMatch||!summary.jogadores?.length)return false;
 const data=read();
 if(data.matches.includes(summary.botMatch))return false;
 for(const bot of summary.bots||[]){
  if(byId.has(bot.botId))data.bots[bot.botId]=add(botRecord(data,bot.botId),bot);
 }
 const player=summary.jogadores[0];
 if(player)data.player=add(data.player,player);
 data.matches.push(summary.botMatch);
 // Só as últimas séries são lembradas para evitar contar duas vezes; o histórico não cresce sem limite.
 if(data.matches.length>200)data.matches=data.matches.slice(-200);
 save(data);
 return true;
}
function register(summary){
 // A lock serializes updates from arena tabs of the same origin when the browser provides it.
 const locks=root.navigator?.locks;
 if(!locks)return Promise.resolve(commit(summary));
 return locks.request(key,()=>commit(summary)).catch(()=>commit(summary));
}
// Troféus do jogador: os do perfil salvo pela tela de estatísticas (o mesmo saldo do menu), quando existir.
function playerTrophies(data=read()){
 try{
  const saved=JSON.parse(root.localStorage?.getItem(playerKey)||'null');
  if(Number.isFinite(saved?.trophies))return integer(saved.trophies);
 }catch{}
 return record(data.player).trophies;
}
function standings(){
 const data=read();
 const player={...record(data.player),trophies:playerTrophies(data),id:'player',name:playerName(),avatar:PLAYER_AVATAR,human:true};
 return [player,...profiles.map(p=>({...p,...botRecord(data,p.id)}))]
  .sort((a,b)=>b.trophies-a.trophies||b.wins-a.wins||a.losses-b.losses||a.name.localeCompare(b.name,'pt-BR'))
  .map((row,i)=>({...row,rank:i+1,tier:tierOf(row.trophies).id,winRate:row.wins+row.losses?Math.round(100*row.wins/(row.wins+row.losses)):null}));
}
const api=Object.freeze({profiles,profile,playerName,nickname,setNickname,draw,matchId,register,standings,baseline,tierOf,nextTier,TIERS,PLAYER_AVATAR});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GoghosPlacar=api;
})(globalThis);
