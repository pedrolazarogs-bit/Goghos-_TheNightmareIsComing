/* GOGHOS · Conta de quem joga e regras de progressão (v1.0.0).
   - Perfil salvo no navegador (goghos.sanctuary.v1, a mesma chave usada desde a v0.90.0): moedas, XP, troféus, partidas,
     vitórias e derrotas, personagens e cartas de apoio da coleção, cosméticos (comprados e equipados), inventário
     (revelações pendentes de Booster), histórico e os pedidos de compra já processados.
   - Reset único da v1.0.0: na primeira visita à versão nova, a progressão volta ao início (0 moedas, 0 troféus,
     Mike, Stally e Elish, Bandeide e Na Moleira). O perfil passa a guardar a versão dos dados e o reset não se repete ao
     recarregar, ao fechar e abrir o jogo, numa partida nova nem nas próximas atualizações. Preferências (som, movimento,
     apelido) ficam em outras chaves e não são apagadas.
   - Compras: a conta é relida dentro de uma trava (navigator.locks, quando o navegador tem), o saldo é conferido antes
     de cobrar, nada é cobrado se a gravação falhar e cada pedido tem um número: o mesmo pedido nunca é cobrado duas vezes.
   - As regras (comprar personagem, abrir Booster, comprar e equipar cosméticos, somar a partida, requisitos do Ranked)
     são funções sobre uma conta qualquer: as contas simuladas dos bots (js/ui/placar.js) usam exatamente as mesmas. */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const E=isNode?require('./economia'):root.GoghosEconomia;
const KEY='goghos.sanctuary.v1';
const RARIDADES=E.RARIDADES_PERSONAGEM,ORDEM=RARIDADES.map(r=>r.id);
const COLECAO=Object.freeze(Object.keys(E.RARIDADE_DE));
const COSMETICOS=E.COSMETICOS,cosmeticoPorId=new Map(COSMETICOS.map(c=>[c.id,c]));
const INICIAIS_COSMETICOS=COSMETICOS.filter(c=>c.inicial);
const MIN_MONTE=2;
const inteiro=v=>{const n=Number(v);return Number.isFinite(n)?Math.max(0,Math.floor(n)):0;};
const lista=v=>Array.isArray(v)?v.filter(x=>typeof x==='string'):[];
const unicos=v=>[...new Set(v)];
const copia=v=>JSON.parse(JSON.stringify(v));

// ——— Regras (funções puras sobre uma conta) ———
function raridade(nome){return E.RARIDADE_DE[nome]||null;}
function raridadeInfo(id){return RARIDADES.find(r=>r.id===id)||null;}
function precoPersonagem(nome){const r=raridade(nome);return r&&Number.isFinite(E.PRECO_PERSONAGEM[r])?E.PRECO_PERSONAGEM[r]:null;}
function colecionavel(nome){return Object.prototype.hasOwnProperty.call(E.RARIDADE_DE,nome);}

function equipadosIniciais(){
 const out={};for(const c of INICIAIS_COSMETICOS)if(!out[c.tipo])out[c.tipo]=c.id;return out;
}
function nova(){
 return {dataVersion:E.DADOS.versao,reset:E.DADOS.reset,coins:0,xp:0,trophies:0,matches:0,wins:0,losses:0,
  characters:[...E.INICIAL.personagens],seenCharacters:[...E.INICIAL.personagens],
  ownedSupports:[...E.INICIAL.apoios],seenSupports:[...E.INICIAL.apoios],usedWelcomeSupportPack:false,
  cosmetics:{owned:INICIAIS_COSMETICOS.map(c=>c.id),equipped:equipadosIniciais()},
  favoriteSupport:null,supportsOff:[],history:[],purchases:[],series:[]};
}
// Conta normalizada: campos que faltam ganham o valor inicial e os iniciais nunca saem da coleção.
function normalizar(p){
 const base=nova(),a=p&&typeof p==='object'&&!Array.isArray(p)?p:{};
 const out={...a};
 for(const k of ['coins','xp','trophies','matches','wins','losses'])out[k]=inteiro(a[k]);
 out.dataVersion=a.dataVersion||base.dataVersion;out.reset=a.reset||base.reset;
 out.characters=unicos([...E.INICIAL.personagens,...lista(a.characters).filter(colecionavel)]);
 out.seenCharacters=unicos([...E.INICIAL.personagens,...lista(a.seenCharacters)]);
 out.ownedSupports=unicos([...E.INICIAL.apoios,...lista(a.ownedSupports)]);
 out.seenSupports=unicos([...E.INICIAL.apoios,...lista(a.seenSupports)]);
 out.usedWelcomeSupportPack=a.usedWelcomeSupportPack===true;
 const cos=a.cosmetics&&typeof a.cosmetics==='object'?a.cosmetics:{};
 const owned=unicos([...INICIAIS_COSMETICOS.map(c=>c.id),...lista(cos.owned).filter(id=>cosmeticoPorId.has(id))]);
 const equipped={};
 // null = desequipado de propósito (fica sem título ou com o quadro simples); sem a chave, vale o cosmético inicial.
 for(const [tipo,id] of Object.entries(cos.equipped&&typeof cos.equipped==='object'?cos.equipped:{})){
  if(id===null)equipped[tipo]=null;
  else if(owned.includes(id)&&cosmeticoPorId.get(id)?.tipo===tipo)equipped[tipo]=id;
 }
 for(const [tipo,id] of Object.entries(equipadosIniciais()))if(!(tipo in equipped))equipped[tipo]=id;
 out.cosmetics={owned,equipped};
 // Cartas de apoio que quem joga tirou do monte no DECK (só desbloqueadas; ao menos MIN_MONTE continuam no monte).
 out.supportsOff=unicos(lista(a.supportsOff).filter(id=>out.ownedSupports.includes(id)));
 if(out.ownedSupports.length-out.supportsOff.length<MIN_MONTE)out.supportsOff=out.supportsOff.slice(0,Math.max(0,out.ownedSupports.length-MIN_MONTE));
 out.favoriteSupport=out.ownedSupports.includes(a.favoriteSupport)&&!out.supportsOff.includes(a.favoriteSupport)?a.favoriteSupport:null;
 out.history=Array.isArray(a.history)?a.history.slice(-60):[];
 out.purchases=lista(a.purchases).slice(-80);
 out.series=lista(a.series).slice(-60);
 if(a.pendingCharacterPack&&!out.characters.includes(a.pendingCharacterPack.name)&&!a.pendingCharacterPack.duplicate)delete out.pendingCharacterPack;
 return out;
}
function anotar(a,tipo,texto,extra={}){
 (a.history||(a.history=[])).push({t:Date.now(),tipo,texto,...extra});
 const max=extra.max||60;if(a.history.length>max)a.history=a.history.slice(-max);
}
// Cartas de apoio usáveis na partida: as desbloqueadas menos as que ficaram fora do monte no DECK.
function apoiosAtivos(a){const off=lista(a?.supportsOff);return unicos([...E.INICIAL.apoios,...lista(a?.ownedSupports)]).filter(id=>!off.includes(id));}
function alternarApoio(a,id,ativo){
 if(!lista(a.ownedSupports).includes(id))return {error:'locked'};
 const off=new Set(lista(a.supportsOff));
 if(ativo)off.delete(id);
 else{
  if(off.has(id))return {ok:true};
  if(apoiosAtivos(a).length-1<MIN_MONTE)return {error:'minimo'};
  off.add(id);if(a.favoriteSupport===id)a.favoriteSupport=null;
 }
 a.supportsOff=[...off];
 return {ok:true};
}
function possui(a,nome){return lista(a?.characters).includes(nome)||E.INICIAL.personagens.includes(nome);}

// Compra direta de um personagem.
function statusPersonagem(a,nome){
 const preco=precoPersonagem(nome);
 // v1.0.1: os Iniciais (Mike, Stally e Elish) não têm preço; já estão em toda conta.
 if(colecionavel(nome)&&possui(a,nome))return {nome,can:false,reason:'owned',price:preco??0};
 if(preco===null||preco===undefined)return {nome,can:false,reason:'invalid',price:0};
 const coins=inteiro(a.coins);
 if(coins<preco)return {nome,can:false,reason:'coins',price:preco,missing:preco-coins};
 return {nome,can:true,reason:'',price:preco};
}
function comprarPersonagem(a,nome){
 const st=statusPersonagem(a,nome);
 if(!st.can)return {error:st.reason,missing:st.missing};
 a.coins=inteiro(a.coins)-st.price;a.characters=unicos([...lista(a.characters),nome]);
 anotar(a,'compra','Personagem '+nome+' comprado por '+st.price+' moedas.',{valor:-st.price,item:nome});
 return {name:nome,rarity:raridade(nome),price:st.price};
}

// Boosters de personagem: candidatos, chances por raridade e abertura.
function candidatos(a,pack){
 const info=E.BOOSTERS_PERSONAGEM[pack];if(!info)return [];
 return COLECAO.filter(nome=>(info.chances[raridade(nome)]||0)>0&&(E.DUPLICADOS.permitir||!possui(a,nome)));
}
function chancesBooster(a,pack){
 const info=E.BOOSTERS_PERSONAGEM[pack];if(!info)return [];
 const nomes=candidatos(a,pack),tiers=ORDEM.filter(id=>(info.chances[id]||0)>0&&nomes.some(n=>raridade(n)===id));
 const total=tiers.reduce((s,id)=>s+info.chances[id],0);
 return ORDEM.filter(id=>(info.chances[id]||0)>0).map(id=>({rarity:id,name:raridadeInfo(id).nome,cards:nomes.filter(n=>raridade(n)===id).length,
  base:info.chances[id]/100,chance:total&&tiers.includes(id)?info.chances[id]/total:0}));
}
function statusBooster(a,pack){
 const info=E.BOOSTERS_PERSONAGEM[pack];
 if(!info)return {pack,can:false,reason:'invalid',price:0};
 if(a.pendingCharacterPack)return {pack,can:true,reason:'pending',price:0};
 const left=candidatos(a,pack).length,price=info.preco;
 if(!left)return {pack,can:false,reason:COLECAO.every(n=>possui(a,n))?'complete':'empty',price,left};
 const coins=inteiro(a.coins);
 if(coins<price)return {pack,can:false,reason:'coins',price,left,missing:price-coins};
 return {pack,can:true,reason:'',price,left};
}
function sortear(a,pack,random){
 const chances=chancesBooster(a,pack).filter(c=>c.chance>0);
 let x=random()*chances.reduce((s,c)=>s+c.chance,0);
 const tier=chances.find(c=>(x-=c.chance)<0)||chances.at(-1);
 const nomes=candidatos(a,pack).filter(n=>raridade(n)===tier.rarity);
 return nomes[Math.min(nomes.length-1,Math.floor(random()*nomes.length))];
}
function abrirBooster(a,pack,random=Math.random){
 if(a.pendingCharacterPack)return {...a.pendingCharacterPack,resumed:true};
 const st=statusBooster(a,pack);
 if(!st.can)return {error:st.reason,missing:st.missing};
 const nome=sortear(a,pack,random),repetido=possui(a,nome),reembolso=repetido?inteiro(E.DUPLICADOS.reembolso):0;
 a.coins=inteiro(a.coins)-st.price+reembolso;
 if(!repetido)a.characters=unicos([...lista(a.characters),nome]);
 const out={name:nome,rarity:raridade(nome),pack,price:st.price,duplicate:repetido,refund:reembolso};
 a.pendingCharacterPack={name:nome,rarity:out.rarity,pack,duplicate:repetido,refund:reembolso};
 anotar(a,'booster',E.BOOSTERS_PERSONAGEM[pack].nome+': '+nome+(repetido?' (repetido'+(reembolso?', +'+reembolso+' moedas':'')+')':'')+'.',{valor:-st.price+reembolso,item:nome});
 return out;
}

// Cosméticos.
function statusCosmetico(a,id){
 const c=cosmeticoPorId.get(id);
 if(!c)return {id,can:false,reason:'invalid',price:0};
 if(lista(a.cosmetics?.owned).includes(id))return {id,can:false,reason:'owned',price:c.preco};
 const coins=inteiro(a.coins);
 if(coins<c.preco)return {id,can:false,reason:'coins',price:c.preco,missing:c.preco-coins};
 return {id,can:true,reason:'',price:c.preco};
}
function comprarCosmetico(a,id){
 const st=statusCosmetico(a,id);
 if(!st.can)return {error:st.reason,missing:st.missing};
 const c=cosmeticoPorId.get(id);
 a.coins=inteiro(a.coins)-st.price;
 a.cosmetics={owned:unicos([...lista(a.cosmetics?.owned),id]),equipped:{...(a.cosmetics?.equipped||{})}};
 anotar(a,'compra','Cosmético '+c.nome+' comprado por '+st.price+' moedas.',{valor:-st.price,item:c.nome});
 return {id,price:st.price};
}
function equipar(a,id){
 const c=cosmeticoPorId.get(id);
 if(!c||!lista(a.cosmetics?.owned).includes(id))return {error:'locked'};
 a.cosmetics={owned:lista(a.cosmetics.owned),equipped:{...(a.cosmetics.equipped||{}),[c.tipo]:id}};
 return {id,tipo:c.tipo};
}
function desequipar(a,tipo){
 if(!a.cosmetics)return {error:'invalid'};
 a.cosmetics={owned:lista(a.cosmetics.owned),equipped:{...(a.cosmetics.equipped||{}),[tipo]:null}};
 return {tipo};
}
function equipado(a,tipo){const id=a?.cosmetics?.equipped?.[tipo];return id?cosmeticoPorId.get(id)||null:null;}

// Recompensas da partida (desempenho D de 0 a 100) e o registro na conta.
function recompensas(fila,venceu,d){
 const regra=E.RECOMPENSAS[fila==='ranked'?'ranked':'casual'],r=venceu?regra.vitoria:regra.derrota;
 d=Math.min(100,Math.max(0,Math.round(+d||0)));
 const v=([b,k])=>b+k*d,mult=regra.multiplicadorMoedas||1;
 let trofeus=Math.round(v(r.trofeus));
 if(!venceu)trofeus=-Math.max(r.trofeusMinimo||0,-trofeus);
 return {moedas:Math.round(v(r.moedas)*mult),xp:Math.round(v(r.xp)),trofeus};
}
// Teto do Casual: os troféus do Casual sobem no máximo até o teto (o necessário para o Ranked); acima dele, ficam parados.
function ajustarTrofeus(fila,atuais,trofeus){
 const teto=fila==='ranked'?0:E.RECOMPENSAS.casual.tetoTrofeus;
 atuais=inteiro(atuais);trofeus=Number(trofeus)||0;
 if(!teto)return trofeus;
 if(atuais>=teto)return 0;
 return Math.min(trofeus,teto-atuais);
}
function aplicarPartida(a,{venceu,recompensas:r,fila='casual',texto}={}){
 r={moedas:0,xp:0,trofeus:0,...(r||{})};
 r.trofeus=ajustarTrofeus(fila,a.trophies,r.trofeus);
 a.coins=inteiro(a.coins)+Math.max(0,inteiro(r.moedas));
 a.xp=inteiro(a.xp)+Math.max(0,inteiro(r.xp));
 a.trophies=Math.max(0,inteiro(a.trophies)+(Number(r.trofeus)||0));
 a.matches=inteiro(a.matches)+1;
 if(venceu)a.wins=inteiro(a.wins)+1;else a.losses=inteiro(a.losses)+1;
 anotar(a,'partida',texto||((venceu?'Vitória':'Derrota')+' no '+(fila==='ranked'?'Ranked':'Casual')+': '+(r.trofeus>=0?'+':'')+r.trofeus+' troféus, +'+inteiro(r.moedas)+' moedas.'),
  {valor:inteiro(r.moedas),trofeus:r.trofeus,fila,venceu:!!venceu});
 return a;
}
// Ranked: troféus acima de 1.750 e pelo menos 7 personagens, os dois ao mesmo tempo.
function statusRanked(a){
 const trofeus=inteiro(a?.trophies),personagens=lista(a?.characters).filter(colecionavel).length;
 const precisaTrofeus=E.RANKED.trofeusAcimaDe+1,precisaPersonagens=E.RANKED.personagens;
 const okT=trofeus>E.RANKED.trofeusAcimaDe,okP=personagens>=precisaPersonagens;
 return {ok:okT&&okP,trofeus,precisaTrofeus,personagens,precisaPersonagens,okTrofeus:okT,okPersonagens:okP};
}

// ——— Perfil de quem joga, salvo neste navegador ———
let memoria=null,soMemoria=false,migrado=false;
function lerBruto(){
 if(soMemoria)return memoria;
 try{const s=root.localStorage?.getItem(KEY);return s?JSON.parse(s):null;}
 catch(error){if(error instanceof SyntaxError)return null;soMemoria=true;return memoria;}
}
function gravar(p){
 memoria=copia(p);
 if(soMemoria)return true;
 try{root.localStorage?.setItem(KEY,JSON.stringify(p));return true;}catch{return false;}
}
// Reset único: perfil sem a versão dos dados atual (ou de antes da v1.0.0) recomeça do zero, uma vez.
function migrar(){
 if(migrado)return false;
 migrado=true;
 const bruto=lerBruto();
 if(bruto&&typeof bruto==='object'&&inteiro(bruto.dataVersion)>=E.DADOS.versao&&bruto.reset===E.DADOS.reset)return false;
 const p=nova();
 p.resetEm=Date.now();
 if(bruto&&typeof bruto==='object')anotar(p,'reset','Progressão reiniciada para a v1.0.0 (reset único).');
 gravar(p);
 return true;
}
function ler(){migrar();return normalizar(lerBruto());}
function avisar(){try{root.dispatchEvent?.(new root.CustomEvent('goghos:conta'));}catch{}}
function comTrava(acao){
 const locks=root.navigator?.locks;
 if(!locks?.request)return Promise.resolve().then(acao);
 return locks.request(KEY,acao).catch(()=>acao());
}
// Uma operação na conta: relê o perfil, aplica, grava e avisa as telas. Pedido repetido não é aplicado de novo.
function transacao(pedido,operacao){
 return comTrava(()=>{
  const p=ler();
  if(pedido&&p.purchases.includes(pedido))return {error:'repetido'};
  const r=operacao(p);
  if(!r||r.error)return r||{error:'invalid'};
  if(pedido){p.purchases.push(pedido);if(p.purchases.length>80)p.purchases=p.purchases.slice(-80);}
  if(!gravar(p))return {error:'storage'};
  avisar();
  return r;
 });
}
function pedido(){
 const uuid=root.crypto?.randomUUID?.();
 return uuid||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
}
// Soma a partida do Jogador 1 uma vez por série (o primeiro jogador é o dono da conta neste aparelho).
function registrarPartida(serie,jogador,fila='casual'){
 if(!jogador?.recompensas)return Promise.resolve(null);
 return transacao(null,p=>{
  if(serie&&p.series.includes(serie))return {error:'repetido'};
  aplicarPartida(p,{venceu:jogador.venceu,recompensas:jogador.recompensas,fila});
  if(serie){p.series.push(serie);if(p.series.length>60)p.series=p.series.slice(-60);}
  return {perfil:p};
 });
}

const api=Object.freeze({
 KEY,COLECAO,RARIDADES,COSMETICOS,raridade,raridadeInfo,precoPersonagem,colecionavel,
 nova,normalizar,possui,ajustarTrofeus,statusPersonagem,comprarPersonagem,candidatos,chancesBooster,statusBooster,abrirBooster,
 statusCosmetico,comprarCosmetico,equipar,desequipar,equipado,recompensas,aplicarPartida,statusRanked,anotar,apoiosAtivos,alternarApoio,MIN_MONTE,
 migrar,perfil:ler,pedido,registrarPartida,transacao,comTrava,
 personagens:()=>ler().characters,
 possuiPersonagem:nome=>possui(ler(),nome),
 ranked:()=>statusRanked(ler()),
 comprar:(nome,id=pedido())=>transacao(id,p=>comprarPersonagem(p,nome)),
 abrir:(pack,id=pedido(),random=Math.random)=>transacao(id,p=>abrirBooster(p,pack,random)),
 // A revelação terminou: o Booster sai do inventário (a carta já estava na coleção desde a compra).
 confirmar:nome=>transacao(null,p=>{if(p.pendingCharacterPack?.name!==nome)return {ok:true};delete p.pendingCharacterPack;return {ok:true};}),
 marcarVisto:nome=>transacao(null,p=>{if(p.seenCharacters.includes(nome))return {ok:true};p.seenCharacters.push(nome);return {ok:true};}),
 comprarVisual:(cid,id=pedido())=>transacao(id,p=>comprarCosmetico(p,cid)),
 equiparVisual:cid=>transacao(null,p=>equipar(p,cid)),
 desequiparVisual:tipo=>transacao(null,p=>desequipar(p,tipo)),
 apoioFavorito:id=>transacao(null,p=>{if(id!==null&&!apoiosAtivos(p).includes(id))return {error:'locked'};p.favoriteSupport=id;return {ok:true};}),
 ativos:()=>apoiosAtivos(ler()),
 usarApoio:(id,ativo)=>transacao(null,p=>alternarApoio(p,id,ativo)),
 avisar
});
if(isNode)module.exports=api;else root.GoghosConta=api;
})(globalThis);
