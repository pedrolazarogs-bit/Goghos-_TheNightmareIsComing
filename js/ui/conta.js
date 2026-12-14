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
     são funções sobre uma conta qualquer: as contas simuladas dos bots (js/ui/placar.js) usam exatamente as mesmas.
   - v1.1.0: Passe da Temporada 1 (E.PASSE). O XP da partida de quem joga também soma no Passe; o Premium é comprado com
     moedas (com número de pedido, como as outras compras) e libera a trilha Premium. A personagem da temporada (Unicorn)
     é exclusiva do Passe Premium: não tem preço, não sai em Booster e os bots não a compram.
   - v1.3.0: deck de apoios (pedido do autor). No DECK, quem joga escolhe 3 das cartas de apoio que possui (no máximo
     1 Lendária); só elas saem na partida. O deck substitui o antigo monte (supportsOff): contas antigas montam o deck a
     partir do monte que tinham (a preferida primeiro, depois as mais raras). Os bots montam o deles da mesma forma.
   - v1.6.0 (pedido do autor): o Passe dura 15 dias a partir do primeiro acesso da conta à temporada; as missões de
     moedas saem em lotes de 3 a cada 2 horas (a concluída paga na hora e não é trocada até a janela virar) e, a cada
     5 horas, entram 3 missões novas do Passe, além das da temporada. As janelas são da hora do relógio (iguais para
     todos os aparelhos) e o lote de cada janela é sorteado pelo número dela, então a lista não muda ao recarregar.
   - v1.9.0 (pedido do autor): recompensa do pódio no fim da temporada (E.PODIO). O placar (js/ui/placar.js) congela o
     Ranking quando a temporada termina e grava em podium o lugar de quem joga e o pódio final; os três primeiros ganham
     moedas, um Booster de personagem grátis e título e moldura exclusivos. Quem joga resgata no Ranking (uma vez). */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const E=isNode?require('./economia'):root.GoghosEconomia;
const KEY='goghos.sanctuary.v1';
const RARIDADES=E.RARIDADES_PERSONAGEM,ORDEM=RARIDADES.map(r=>r.id);
const COLECAO=Object.freeze(Object.keys(E.RARIDADE_DE));
const COSMETICOS=E.COSMETICOS,cosmeticoPorId=new Map(COSMETICOS.map(c=>[c.id,c]));
const ULTRAS=E.ULTRAS||[],ultraPorId=new Map(ULTRAS.map(u=>[u.id,u]));
const INICIAIS_COSMETICOS=COSMETICOS.filter(c=>c.inicial);
const MIN_MONTE=2;   // antigo mínimo do monte (até a v1.2.1); fica exportado só para compatibilidade
// v1.3.0 · Deck de apoios: 3 cartas, no máximo 1 Lendária. O catálogo de apoios (js/lab/supports.js) é lido na hora,
// porque no navegador ele carrega depois deste arquivo.
const DECK_APOIOS=3,MAX_LENDARIAS=1,ORDEM_APOIO=['lendario','epico','raro','comum'];
const cartasApoio=()=>{try{return isNode?require('../lab/supports'):(root.GoghosSupports||null);}catch{return null;}};
const PASSE=E.PASSE;
const PODIO=E.PODIO||null;
const rotativaPorId=new Map((PASSE?.rotativas?.lista||[]).map(m=>[m.id,m]));
// Personagens exclusivos de um Passe (nome → id do Passe): só chegam pela trilha Premium dele.
const EXCLUSIVOS=new Map(PASSE?[[PASSE.personagem,PASSE.id]]:[]);
const inteiro=v=>{const n=Number(v);return Number.isFinite(n)?Math.max(0,Math.floor(n)):0;};
const lista=v=>Array.isArray(v)?v.filter(x=>typeof x==='string'):[];
const unicos=v=>[...new Set(v)];
const copia=v=>JSON.parse(JSON.stringify(v));
// v1.6.0 · Relógio: o fim do Passe e as janelas das missões dependem da hora. Os testes trocam o relógio.
const HORA=3600000,DIA=24*HORA;
let relogio=()=>Date.now();
function agora(){const n=Number(relogio());return Number.isFinite(n)?n:Date.now();}
function definirRelogio(fn){relogio=typeof fn==='function'?fn:()=>Date.now();}
const janelaDe=(horas,t=agora())=>Math.floor(t/(horas*HORA));
// Sorteio fixo pelo número da janela: o mesmo lote para a mesma janela, sem gravar nada só para mostrar a lista.
const semente=(janela,sal)=>(Math.imul(janela+1,2654435761)^sal)>>>0;
function sorteioFixo(s){let x=s||0x9e3779b9;const r=()=>{x^=x<<13;x>>>=0;x^=x>>>17;x^=x<<5;x>>>=0;return x/4294967296;};r();r();r();return r;}
function lote(itens,n,s){
 const r=sorteioFixo(s),pool=[...itens],out=[];
 while(out.length<n&&pool.length)out.push(pool.splice(Math.min(pool.length-1,Math.floor(r()*pool.length)),1)[0]);
 return out;
}

// ——— Regras (funções puras sobre uma conta) ———
function raridade(nome){return E.RARIDADE_DE[nome]||null;}
function raridadeInfo(id){return RARIDADES.find(r=>r.id===id)||null;}
function exclusivo(nome){return EXCLUSIVOS.get(nome)||null;}
function precoPersonagem(nome){if(exclusivo(nome))return null;const r=raridade(nome);return r&&Number.isFinite(E.PRECO_PERSONAGEM[r])?E.PRECO_PERSONAGEM[r]:null;}
function colecionavel(nome){return Object.prototype.hasOwnProperty.call(E.RARIDADE_DE,nome);}

function equipadosIniciais(){
 const out={};for(const c of INICIAIS_COSMETICOS)if(!out[c.tipo])out[c.tipo]=c.id;return out;
}
function nova(){
 return {dataVersion:E.DADOS.versao,reset:E.DADOS.reset,coins:0,xp:0,trophies:0,rankedPoints:0,matches:0,wins:0,losses:0,
  characters:[...E.INICIAL.personagens],seenCharacters:[...E.INICIAL.personagens],
  ownedSupports:[...E.INICIAL.apoios],seenSupports:[...E.INICIAL.apoios],usedWelcomeSupportPack:false,
  cosmetics:{owned:INICIAIS_COSMETICOS.map(c=>c.id),equipped:equipadosIniciais()},
  favoriteSupport:null,supportDeck:[...E.INICIAL.apoios],history:[],purchases:[],series:[],pass:passeNovo(),quests:questsNovas(),
  ultras:[],seenUltras:[]};
}
function passeNovo(t=agora()){return {season:PASSE?.id||'',inicio:t,xp:0,premium:false,claimed:{gratis:[],premium:[]},counters:{},missions:[],rotativas:rotacaoNova({},t)};}
const CONTADORES=['series','vitorias','ranked','mvp','destaques','personagem'];
const contadores=c=>Object.fromEntries(CONTADORES.map(k=>[k,inteiro(c?.[k])]));
// v1.6.0 · Missões rotativas do Passe: 3 novas a cada PASSE.rotativas.horas. O progresso é o que os contadores
// subiram desde o começo da janela (base).
function rotacaoNova(counters,t=agora()){
 const R=PASSE?.rotativas;if(!R)return null;
 const janela=janelaDe(R.horas,t);
 return {janela,ids:lote(R.lista,R.quantidade,semente(janela,0x51ed)).map(m=>m.id),base:contadores(counters),feitas:[]};
}
function normalizarRotativas(r,counters){
 const R=PASSE?.rotativas;if(!R)return null;
 if(!r||typeof r!=='object'||!Number.isInteger(r.janela))return rotacaoNova(counters);
 const ids=unicos(lista(r.ids).filter(id=>rotativaPorId.has(id))).slice(0,R.quantidade);
 const base=Object.fromEntries(CONTADORES.map(k=>[k,Math.min(inteiro(r.base?.[k]),inteiro(counters?.[k]))]));
 return {janela:r.janela,ids,base,feitas:unicos(lista(r.feitas).filter(id=>ids.includes(id)))};
}
// A janela vigente: a gravada, se ainda for a da hora; senão a nova (só para mostrar; renovarPasse grava e paga).
function rotacaoVigente(ps,t=agora()){
 const R=PASSE?.rotativas;if(!R)return null;
 return ps?.rotativas&&ps.rotativas.janela===janelaDe(R.horas,t)?ps.rotativas:rotacaoNova(ps?.counters,t);
}
const fimPasse=ps=>PASSE?.duracaoDias?inteiro(ps?.inicio)+PASSE.duracaoDias*DIA:null;
function passeEncerrado(ps,t=agora()){const fim=fimPasse(ps);return fim!==null&&t>=fim;}
const niveisLista=v=>Array.isArray(v)?unicos(v.map(Number).filter(n=>Number.isInteger(n)&&n>0)):[];
// Conta normalizada: campos que faltam ganham o valor inicial e os iniciais nunca saem da coleção.
function normalizar(p){
 const base=nova(),a=p&&typeof p==='object'&&!Array.isArray(p)?p:{};
 const out={...a};
 for(const k of ['coins','xp','trophies','rankedPoints','matches','wins','losses'])out[k]=inteiro(a[k]);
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
 // v1.3.0: deck de apoios (3 cartas, no máximo 1 Lendária). Conta antiga: o deck sai do monte que ela tinha.
 // Sem o catálogo carregado (ainda), o deck salvo fica como está e nada é migrado nem apagado.
 if(cartasApoio()){out.supportDeck=deckApoios(a);delete out.supportsOff;}
 else if(Array.isArray(a.supportDeck))out.supportDeck=lista(a.supportDeck).filter(id=>out.ownedSupports.includes(id)).slice(0,DECK_APOIOS);
 out.favoriteSupport=apoiosAtivos(out).includes(a.favoriteSupport)?a.favoriteSupport:null;
 out.history=Array.isArray(a.history)?a.history.slice(-60):[];
 out.purchases=lista(a.purchases).slice(-80);
 out.series=lista(a.series).slice(-60);
 // Passe: o progresso vale para a temporada atual; numa temporada nova, o Passe recomeça (o que já foi resgatado fica).
 const ps=a.pass&&typeof a.pass==='object'?a.pass:null;
 out.pass=ps&&ps.season===base.pass.season?{season:ps.season,xp:inteiro(ps.xp),premium:ps.premium===true,
  claimed:{gratis:niveisLista(ps.claimed?.gratis),premium:niveisLista(ps.claimed?.premium)},
  counters:contadores(ps.counters),missions:unicos(lista(ps.missions))}:base.pass;
 // v1.6.0: o Passe conta 15 dias a partir do primeiro acesso (conta de antes da v1.6.0: a partir de agora).
 if(out.pass!==base.pass){out.pass.inicio=inteiro(ps.inicio)||base.pass.inicio;out.pass.rotativas=normalizarRotativas(ps.rotativas,out.pass.counters);}
 out.quests=normalizarQuests(a.quests);
 if(a.pendingCharacterPack&&!out.characters.includes(a.pendingCharacterPack.name)&&!a.pendingCharacterPack.duplicate)delete out.pendingCharacterPack;
 // v1.8.0: cartas ULTRA da coleção (podem estar sem o personagem: ficam bloqueadas até ele ser liberado).
 out.ultras=unicos(lista(a.ultras).filter(id=>ultraPorId.has(id)));
 out.seenUltras=unicos(lista(a.seenUltras).filter(id=>out.ultras.includes(id)));
 if(a.pendingUltraPack&&!out.ultras.includes(a.pendingUltraPack.id))delete out.pendingUltraPack;
 // v1.9.0: pódio final da temporada (gravado uma vez pelo placar) e o prêmio já resgatado.
 out.podium=podioNormal(a.podium);if(!out.podium)delete out.podium;
 return out;
}
function podioNormal(pd){
 if(!pd||typeof pd!=='object'||typeof pd.season!=='string'||!pd.season)return null;
 const podio=(Array.isArray(pd.podio)?pd.podio:[]).filter(r=>r&&typeof r==='object').slice(0,3).map(r=>({id:String(r.id||''),name:String(r.name||''),avatar:String(r.avatar||''),
  trophies:inteiro(r.trophies),lugar:inteiro(r.lugar),human:r.human===true}));
 return {season:pd.season,fechadaEm:inteiro(pd.fechadaEm),lugar:inteiro(pd.lugar),total:inteiro(pd.total),trophies:inteiro(pd.trophies),podio,
  premio:pd.premio&&typeof pd.premio==='object'?pd.premio:null};
}
function anotar(a,tipo,texto,extra={}){
 (a.history||(a.history=[])).push({t:agora(),tipo,texto,...extra});
 const max=extra.max||60;if(a.history.length>max)a.history=a.history.slice(-max);
}
// ——— Deck de apoios (v1.3.0) ———
function cartaApoio(id){return cartasApoio()?.find(c=>c.id===id)||null;}
// Só entram no deck as cartas que já funcionam na batalha (com efeito e carta).
function apoioUsavel(id){const c=cartaApoio(id);return !!(c&&c.effect&&c.card);}
function lendaria(id){return cartaApoio(id)?.rarity==='lendario';}
function apoiosDaColecao(a){return unicos([...E.INICIAL.apoios,...lista(a?.ownedSupports)]).filter(apoioUsavel);}
const porRaridade=ids=>[...ids].sort((x,y)=>ORDEM_APOIO.indexOf(cartaApoio(x)?.rarity)-ORDEM_APOIO.indexOf(cartaApoio(y)?.rarity));
// Deck válido de uma conta: as cartas escolhidas (da coleção, sem repetir, até 3, no máximo 1 Lendária). Com vaga (coleção
// pequena ou carta nova), completa com as outras da coleção: a preferida primeiro, depois as mais raras.
function deckApoios(a){
 const owned=apoiosDaColecao(a),deck=[];
 let escolhidas=lista(a?.supportDeck);
 if(!Array.isArray(a?.supportDeck)){
  // Conta antiga (até a v1.2.1): parte do monte que ela tinha (as cartas que não estavam fora dele).
  const off=lista(a?.supportsOff);
  escolhidas=[a?.favoriteSupport,...porRaridade(owned.filter(id=>!off.includes(id)))].filter(Boolean);
 }
 const por=id=>{if(deck.length<DECK_APOIOS&&owned.includes(id)&&!deck.includes(id)&&!(lendaria(id)&&deck.some(lendaria)))deck.push(id);};
 escolhidas.forEach(por);
 if(deck.length<DECK_APOIOS){if(a?.favoriteSupport)por(a.favoriteSupport);porRaridade(owned).forEach(por);}
 return deck;
}
// Cartas de apoio usáveis na partida: as do deck.
function apoiosAtivos(a){
 if(cartasApoio())return deckApoios(a);
 const off=lista(a?.supportsOff);
 return (Array.isArray(a?.supportDeck)?lista(a.supportDeck):unicos([...E.INICIAL.apoios,...lista(a?.ownedSupports)]).filter(id=>!off.includes(id))).slice(0,DECK_APOIOS);
}
// Troca no deck: `entra` (da coleção) toma o lugar de `sai` (do deck). Com vaga, `sai` pode ficar vazio.
function trocarApoioDeck(a,entra,sai=null){
 const deck=deckApoios(a);
 if(!apoiosDaColecao(a).includes(entra))return {error:'locked'};
 if(deck.includes(entra))return {error:'no-deck'};
 if(sai!==null&&!deck.includes(sai))return {error:'fora'};
 if(sai===null&&deck.length>=DECK_APOIOS)return {error:'cheio'};
 const novo=sai===null?[...deck,entra]:deck.map(id=>id===sai?entra:id);
 if(novo.filter(lendaria).length>MAX_LENDARIAS)return {error:'lendaria'};
 a.supportDeck=novo;delete a.supportsOff;
 if(a.favoriteSupport&&!novo.includes(a.favoriteSupport))a.favoriteSupport=null;
 return {ok:true,deck:[...novo]};
}
// Compatibilidade (até a v1.2.1, "pôr/tirar do monte"): pôr uma carta só entra com vaga; tirar não deixa o deck menor
// que o possível (a carta volta na hora): use trocarApoioDeck.
function alternarApoio(a,id,ativo){
 if(!lista(a.ownedSupports).includes(id)&&!E.INICIAL.apoios.includes(id))return {error:'locked'};
 const deck=deckApoios(a);
 if(ativo)return deck.includes(id)?{ok:true}:trocarApoioDeck(a,id,null);
 return deck.includes(id)?{error:'minimo'}:{ok:true};
}
function possui(a,nome){return lista(a?.characters).includes(nome)||E.INICIAL.personagens.includes(nome);}

// Compra direta de um personagem.
function statusPersonagem(a,nome){
 const preco=precoPersonagem(nome);
 // v1.0.1: os Iniciais (Mike, Stally e Elish) não têm preço; já estão em toda conta.
 if(colecionavel(nome)&&possui(a,nome))return {nome,can:false,reason:'owned',price:preco??0};
 // v1.1.0: exclusivo do Passe (Unicorn): não se compra; vem na trilha Premium.
 if(exclusivo(nome))return {nome,can:false,reason:'passe',price:0,passe:exclusivo(nome)};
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
 return COLECAO.filter(nome=>!exclusivo(nome)&&(info.chances[raridade(nome)]||0)>0&&(E.DUPLICADOS.permitir||!possui(a,nome)));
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
 if(!left)return {pack,can:false,reason:COLECAO.filter(n=>!exclusivo(n)).every(n=>possui(a,n))?'complete':'empty',price,left};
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

// ——— Cartas ULTRA (v1.8.0) ———
// A carta vale na partida só com o personagem dela na coleção; sem ele, fica guardada e bloqueada.
function possuiUltra(a,id){return lista(a?.ultras).includes(id);}
function ultraUsavel(a,id){const u=ultraPorId.get(id);return !!u&&possuiUltra(a,id)&&possui(a,u.personagem);}
function ultrasUsaveis(a){return ULTRAS.filter(u=>ultraUsavel(a,u.id)).map(u=>u.id);}
function ultraDe(nome){return ULTRAS.find(u=>u.personagem===nome)||null;}
function statusUltra(a,id){
 const u=ultraPorId.get(id);if(!u)return {id,owned:false,usable:false,reason:'invalid'};
 const owned=possuiUltra(a,id),personagem=possui(a,u.personagem);
 return {id,owned,usable:owned&&personagem,personagem:u.personagem,hasCharacter:personagem,reason:!owned?'missing':!personagem?'character':''};
}
function candidatosUltra(a){return ULTRAS.filter(u=>!possuiUltra(a,u.id)).map(u=>u.id);}
function statusBoosterUltra(a,pack='ultra'){
 const info=E.BOOSTERS_ULTRA?.[pack];
 if(!info)return {pack,can:false,reason:'invalid',price:0};
 if(a.pendingUltraPack)return {pack,can:true,reason:'pending',price:0};
 const left=candidatosUltra(a).length,price=info.preco;
 if(!left)return {pack,can:false,reason:'complete',price,left};
 const coins=inteiro(a.coins);
 if(coins<price)return {pack,can:false,reason:'coins',price,left,missing:price-coins};
 return {pack,can:true,reason:'',price,left};
}
function abrirBoosterUltra(a,pack='ultra',random=Math.random){
 if(a.pendingUltraPack){const u=ultraPorId.get(a.pendingUltraPack.id);return {...a.pendingUltraPack,name:u?.nome,personagem:u?.personagem,usable:ultraUsavel(a,a.pendingUltraPack.id),resumed:true};}
 const st=statusBoosterUltra(a,pack);
 if(!st.can)return {error:st.reason,missing:st.missing};
 const ids=candidatosUltra(a),id=ids[Math.min(ids.length-1,Math.floor(random()*ids.length))],u=ultraPorId.get(id);
 a.coins=inteiro(a.coins)-st.price;
 a.ultras=unicos([...lista(a.ultras),id]);
 a.pendingUltraPack={id,pack};
 const usable=ultraUsavel(a,id);
 anotar(a,'booster',E.BOOSTERS_ULTRA[pack].nome+': '+u.nome+(usable?'.':' (bloqueada até liberar '+u.personagem+').'),{valor:-st.price,item:u.nome});
 return {id,pack,name:u.nome,personagem:u.personagem,usable,price:st.price};
}

// Cosméticos.
function statusCosmetico(a,id){
 const c=cosmeticoPorId.get(id);
 if(!c)return {id,can:false,reason:'invalid',price:0};
 if(lista(a.cosmetics?.owned).includes(id))return {id,can:false,reason:'owned',price:c.preco??0};
 // v1.9.0: os do pódio da temporada só chegam como prêmio do 1º, 2º e 3º lugar.
 if(c.podio)return {id,can:false,reason:'podio',price:0,podio:c.podio,lugar:c.lugar||0};
 if(c.passe||!Number.isFinite(c.preco))return {id,can:false,reason:'passe',price:0,passe:c.passe||null};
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
// v1.1.0: patamar de troféus da tabela do autor (E.TROFEUS).
function patamar(trofeus){const n=inteiro(trofeus);return [...E.TROFEUS.patamares].reverse().find(p=>n>=p.min)||E.TROFEUS.patamares[0];}
function proximoPatamar(trofeus){const n=inteiro(trofeus);return E.TROFEUS.patamares.find(p=>p.min>n)||null;}
// Troféus da partida: o valor do patamar, +15% para o MVP (vitória), 5% a menos de perda para o SVP (derrota) e +35%
// de ganho e de perda no Ranked.
function trofeusPartida(fila,venceu,trofeus=0,destaque=null){
 const T=E.TROFEUS,p=patamar(trofeus);
 let v=venceu?p.vitoria:-p.derrota;
 if(venceu&&destaque==='mvp')v*=1+T.mvp;
 if(!venceu&&destaque==='svp')v*=1-T.svp;
 if(fila==='ranked')v*=1+T.ranked;
 // Arredonda o tamanho do ganho ou da perda (40,5 → 41 nos dois sentidos).
 return Math.sign(v)*Math.round(Math.abs(v))||0;
}
// v1.2.0: ranks do Ranked pelos pontos de Ranked (E.RANKS).
const RANKS=E.RANKS;
function rankDe(pontos){const n=inteiro(pontos);return [...RANKS.lista].reverse().find(r=>n>=r.min)||RANKS.lista[0];}
function proximoRank(pontos){const n=inteiro(pontos);return RANKS.lista.find(r=>r.min>n)||null;}
// Pontos de uma série Ranked: vitória +30 (MVP +5), derrota −20 (SVP perde 5 a menos). Fora do Ranked, nada.
function pontosRanked(fila,venceu,destaque=null){
 if(fila!=='ranked')return 0;const P=RANKS.pontos;
 return venceu?P.vitoria+(destaque==='mvp'?P.mvp:0):-(P.derrota-(destaque==='svp'?P.svp:0));
}
function statusRank(a){
 const pontos=inteiro(a?.rankedPoints),rank=rankDe(pontos),proximo=proximoRank(pontos);
 return {pontos,rank,proximo,indice:RANKS.lista.indexOf(rank),falta:proximo?proximo.min-pontos:0,
  fracao:proximo?Math.max(0,Math.min(1,(pontos-rank.min)/(proximo.min-rank.min))):1};
}
function recompensas(fila,venceu,d,{trofeus=0,destaque=null}={}){
 const regra=E.RECOMPENSAS[fila==='ranked'?'ranked':'casual'],r=venceu?regra.vitoria:regra.derrota;
 d=Math.min(100,Math.max(0,Math.round(+d||0)));
 const v=([b,k])=>b+k*d;
 // v1.1.1: a série não dá mais moedas (elas vêm das missões aleatórias); o campo fica em 0 para quem ainda o lê.
 return {moedas:0,xp:Math.round(v(r.xp)),trofeus:trofeusPartida(fila,venceu,trofeus,destaque),
  patamar:patamar(trofeus).id,destaque:destaque==='mvp'&&venceu||destaque==='svp'&&!venceu?destaque:null,
  ...(fila==='ranked'?{pontosRank:pontosRanked(fila,venceu,destaque)}:{})};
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
 // v1.2.0: só a série Ranked mexe nos pontos de Ranked (e no rank).
 let rankTexto='';
 if(fila==='ranked'){
  const velho=inteiro(a.rankedPoints),antes=rankDe(velho),pedido=Number.isFinite(+r.pontosRank)?Math.trunc(+r.pontosRank):pontosRanked(fila,venceu,r.destaque);
  a.rankedPoints=Math.max(0,velho+pedido);const delta=a.rankedPoints-velho;r.pontosRank=delta;
  const depois=rankDe(a.rankedPoints);
  rankTexto=' '+(delta>=0?'+':'')+delta+' pontos de Ranked'+(depois.id!==antes.id?(depois.min>antes.min?' (subiu para ':' (caiu para ')+depois.nome+')':'')+'.';
 }
 anotar(a,'partida',texto||((venceu?'Vitória':'Derrota')+' no '+(fila==='ranked'?'Ranked':'Casual')+': '+(r.trofeus>=0?'+':'')+r.trofeus+' troféus'+(inteiro(r.moedas)?', +'+inteiro(r.moedas)+' moedas':'')+'.'+rankTexto),
  {valor:inteiro(r.moedas),trofeus:r.trofeus,fila,venceu:!!venceu,...(fila==='ranked'?{pontosRank:r.pontosRank,rank:rankDe(a.rankedPoints).id}:{})});
 return a;
}
// Ranked: pelo menos 1.200 troféus e 7 personagens, os dois ao mesmo tempo (v1.2.1).
function statusRanked(a){
 const trofeus=inteiro(a?.trophies),personagens=lista(a?.characters).filter(colecionavel).length;
 const precisaTrofeus=E.RANKED.trofeus,precisaPersonagens=E.RANKED.personagens;
 const okT=trofeus>=precisaTrofeus,okP=personagens>=precisaPersonagens;
 return {ok:okT&&okP,trofeus,precisaTrofeus,personagens,precisaPersonagens,okTrofeus:okT,okPersonagens:okP};
}

// ——— Passe da temporada (v1.1.0) ———
function nivelPasse(xp){
 if(!PASSE)return 0;
 return Math.min(PASSE.niveis,1+Math.floor(inteiro(xp)/PASSE.xpPorNivel));
}
function apoioInfo(id){try{const S=isNode?require('../lab/supports'):root.GoghosSupports;return Array.isArray(S)?S.find(c=>c.id===id)||null:null;}catch{return null;}}
const apoioNome=id=>apoioInfo(id)?.name||id;
function recompensaPasse(trilha,nivel){return (PASSE?.[trilha]||[]).find(r=>r.nivel===nivel)||null;}
function itemPasse(r){
 if(!r)return null;
 if(r.tipo==='moedas')return {tipo:'moedas',valor:inteiro(r.valor),nome:inteiro(r.valor)+' moedas'};
 if(r.tipo==='cosmetico'){const c=cosmeticoPorId.get(r.id);return c?{tipo:'cosmetico',id:c.id,nome:c.nome,cosmetico:c,raridade:c.raridade}:null;}
 if(r.tipo==='apoio')return {tipo:'apoio',id:r.id,nome:apoioNome(r.id),raridade:apoioInfo(r.id)?.rarity||null,senaoMoedas:inteiro(r.senaoMoedas)};
 if(r.tipo==='personagem')return {tipo:'personagem',nome:r.nome,raridade:raridade(r.nome),senaoMoedas:inteiro(r.senaoMoedas)};
 return null;
}
// Situação de cada recompensa: alcançada (nível), resgatada e se pode resgatar agora.
function statusPasse(a){
 if(!PASSE)return null;
 const ps=a?.pass?.season===PASSE.id?a.pass:passeNovo();
 const xp=inteiro(ps.xp),nivel=nivelPasse(xp),max=PASSE.niveis,premium=ps.premium===true;
 const noNivel=nivel>=max?PASSE.xpPorNivel:xp-(nivel-1)*PASSE.xpPorNivel;
 const recompensas=[];
 for(const trilha of ['gratis','premium'])for(const r of PASSE[trilha]){
  const resgatado=niveisLista(ps.claimed?.[trilha]).includes(r.nivel),alcancado=nivel>=r.nivel,travado=trilha==='premium'&&!premium;
  recompensas.push({trilha,nivel:r.nivel,...itemPasse(r),alcancado,resgatado,travado,pode:alcancado&&!resgatado&&!travado});
 }
 const coins=inteiro(a?.coins),feitas=lista(ps.missions);
 // v1.6.0: 15 dias de temporada. Encerrada, não paga missões nem vende o Premium; o alcançado ainda pode ser resgatado.
 const t=agora(),termina=fimPasse(ps),encerrado=passeEncerrado(ps,t);
 const missoes=(PASSE.missoes||[]).map(m=>{const progresso=Math.min(m.meta,inteiro(ps.counters?.[m.conta])),resgatada=feitas.includes(m.id);
  return {...m,progresso,completa:progresso>=m.meta,resgatada,pode:progresso>=m.meta&&!resgatada&&!encerrado};});
 const R=PASSE.rotativas,rot=rotacaoVigente(ps,t);
 const rotativas=rot?{horas:R.horas,quantidade:R.quantidade,janela:rot.janela,renovaEm:(rot.janela+1)*R.horas*HORA,restanteMs:Math.max(0,(rot.janela+1)*R.horas*HORA-t),
  missoes:encerrado?[]:rot.ids.map(id=>{const def=rotativaPorId.get(id);
   const progresso=Math.min(def.meta,Math.max(0,inteiro(ps.counters?.[def.conta])-inteiro(rot.base?.[def.conta]))),resgatada=rot.feitas.includes(id);
   return {...def,id:'r:'+rot.janela+':'+def.id,def:def.id,rotativa:true,progresso,completa:progresso>=def.meta,resgatada,pode:progresso>=def.meta&&!resgatada};})}:null;
 const pendentesMissoes=missoes.filter(m=>m.pode).length+(rotativas?rotativas.missoes.filter(m=>m.pode).length:0);
 return {id:PASSE.id,temporada:PASSE.temporada,nome:PASSE.nome,personagem:PASSE.personagem,xp,nivel,max,missoes,rotativas,missoesPendentes:pendentesMissoes,
  inicio:inteiro(ps.inicio),termina,restanteMs:termina===null?null:Math.max(0,termina-t),encerrado,duracaoDias:PASSE.duracaoDias||null,
  xpPorNivel:PASSE.xpPorNivel,xpNoNivel:noNivel,falta:nivel>=max?0:PASSE.xpPorNivel-noNivel,premium,preco:PASSE.precoPremium,
  podeComprar:!premium&&!encerrado&&coins>=PASSE.precoPremium,faltamMoedas:premium?0:Math.max(0,PASSE.precoPremium-coins),
  recompensas,pendentes:recompensas.filter(r=>r.pode).length};
}
function ganharXpPasse(a,xp){
 if(!PASSE)return 0;
 if(a.pass?.season!==PASSE.id)a.pass=passeNovo();
 if(passeEncerrado(a.pass))return 0;
 const antes=nivelPasse(a.pass.xp);
 a.pass.xp=inteiro(a.pass.xp)+Math.max(0,inteiro(xp));
 return nivelPasse(a.pass.xp)-antes;
}
// Entrega uma recompensa do Passe na conta (já conferida). Carta ou personagem que já está na coleção vira moedas.
function entregarPasse(a,trilha,r){
 const item=itemPasse(r),out={trilha,nivel:r.nivel,...item,moedas:0};
 if(item.tipo==='moedas'){a.coins=inteiro(a.coins)+item.valor;out.moedas=item.valor;}
 else if(item.tipo==='cosmetico'){a.cosmetics={owned:unicos([...lista(a.cosmetics?.owned),item.id]),equipped:{...(a.cosmetics?.equipped||{})}};}
 else if(item.tipo==='apoio'){
  if(lista(a.ownedSupports).includes(item.id)){a.coins=inteiro(a.coins)+item.senaoMoedas;out.moedas=item.senaoMoedas;out.repetido=true;}
  else a.ownedSupports=unicos([...lista(a.ownedSupports),item.id]);
 }else if(item.tipo==='personagem'){
  if(possui(a,item.nome)){a.coins=inteiro(a.coins)+item.senaoMoedas;out.moedas=item.senaoMoedas;out.repetido=true;}
  else a.characters=unicos([...lista(a.characters),item.nome]);
 }
 const claimed=a.pass.claimed||(a.pass.claimed={gratis:[],premium:[]});
 claimed[trilha]=unicos([...niveisLista(claimed[trilha]),r.nivel]);
 anotar(a,'passe','Passe S'+PASSE.temporada+' · nível '+r.nivel+(trilha==='premium'?' Premium':'')+': '+(item.tipo==='moedas'?item.valor+' moedas':item.nome)+
  (out.repetido?' (já era seu, +'+out.moedas+' moedas)':'')+'.',{valor:out.moedas||undefined,item:item.nome});
 return out;
}
function resgatarPasse(a,nivel,trilha){
 if(!PASSE||!['gratis','premium'].includes(trilha))return {error:'invalid'};
 const r=recompensaPasse(trilha,Number(nivel));if(!r||!itemPasse(r))return {error:'invalid'};
 const st=statusPasse(a).recompensas.find(x=>x.trilha===trilha&&x.nivel===r.nivel);
 if(st.resgatado)return {error:'resgatado'};
 if(st.travado)return {error:'premium'};
 if(!st.alcancado)return {error:'nivel'};
 if(a.pass?.season!==PASSE.id)a.pass=passeNovo();
 return entregarPasse(a,trilha,r);
}
// v1.6.0: vira a janela das missões rotativas do Passe. A completa e não resgatada da janela que acabou é paga sozinha.
function renovarPasse(a,t=agora()){
 const R=PASSE?.rotativas;if(!R||!a?.pass||a.pass.season!==PASSE.id)return {mudou:false,pagas:[]};
 const ps=a.pass,janela=janelaDe(R.horas,t),velha=ps.rotativas;
 if(velha&&velha.janela===janela)return {mudou:false,pagas:[]};
 const pagas=[];
 for(const id of velha?.ids||[]){
  const def=rotativaPorId.get(id);if(!def||lista(velha.feitas).includes(id))continue;
  if(inteiro(ps.counters?.[def.conta])-inteiro(velha.base?.[def.conta])<def.meta)continue;
  ps.xp=inteiro(ps.xp)+def.xp;pagas.push({id:def.id,texto:def.texto,xp:def.xp});
  anotar(a,'passe','Missão do Passe (janela encerrada, paga sozinha): '+def.texto+' (+'+def.xp+' XP do Passe).');
 }
 ps.rotativas=rotacaoNova(ps.counters,t);
 return {mudou:true,pagas};
}
// Missões: a série de quem joga soma nos contadores do Passe.
function contarMissoes(a,{venceu,fila,destaque,nome}={}){
 if(!PASSE)return;
 if(a.pass?.season!==PASSE.id)a.pass=passeNovo();
 renovarPasse(a);
 if(passeEncerrado(a.pass))return;
 const c=a.pass.counters||(a.pass.counters={});
 const soma=k=>{c[k]=inteiro(c[k])+1;};
 soma('series');if(venceu)soma('vitorias');if(fila==='ranked')soma('ranked');
 if(destaque==='mvp')soma('mvp');if(destaque==='mvp'||destaque==='svp')soma('destaques');
 if(nome&&nome===PASSE.personagem)soma('personagem');
}
function resgatarMissao(a,id){
 if(!PASSE)return {error:'invalid'};
 if(a.pass?.season!==PASSE.id)a.pass=passeNovo();
 renovarPasse(a);
 const st=statusPasse(a);if(!st)return {error:'invalid'};
 const m=st.missoes.find(x=>x.id===id)||st.rotativas?.missoes.find(x=>x.id===id);
 if(!m)return {error:st.encerrado?'encerrado':'invalid'};
 if(st.encerrado)return {error:'encerrado'};
 if(m.resgatada)return {error:'resgatado'};
 if(!m.completa)return {error:'incompleta'};
 if(m.rotativa)a.pass.rotativas.feitas=unicos([...lista(a.pass.rotativas.feitas),m.def]);
 else a.pass.missions=unicos([...lista(a.pass.missions),id]);
 const niveis=ganharXpPasse(a,m.xp);
 anotar(a,'passe','Missão do Passe'+(m.rotativa?' (nova da janela)':'')+': '+m.texto+' (+'+m.xp+' XP do Passe).');
 return {id,xp:m.xp,niveis,nivel:nivelPasse(a.pass.xp)};
}
function resgatarTudoPasse(a){
 const st=statusPasse(a);if(!st)return {error:'invalid'};
 const itens=st.recompensas.filter(r=>r.pode).map(r=>resgatarPasse(a,r.nivel,r.trilha)).filter(r=>!r.error);
 if(!itens.length)return {error:'nada'};
 return {itens,moedas:itens.reduce((s,r)=>s+(r.moedas||0),0)};
}
// Compra do Premium. O exclusivo da temporada (nível 1 da trilha Premium) chega junto com a compra.
function comprarPasse(a){
 const st=statusPasse(a);if(!st)return {error:'invalid'};
 if(st.premium)return {error:'owned'};
 if(st.encerrado)return {error:'encerrado'};
 if(!st.podeComprar)return {error:'coins',missing:st.faltamMoedas};
 if(a.pass?.season!==PASSE.id)a.pass=passeNovo();
 a.coins=inteiro(a.coins)-st.preco;a.pass.premium=true;
 anotar(a,'compra','Passe Premium da Temporada '+PASSE.temporada+' comprado por '+st.preco+' moedas.',{valor:-st.preco,item:'Passe S'+PASSE.temporada});
 const exclusivos=PASSE.premium.filter(r=>r.tipo==='personagem'&&r.nivel<=st.nivel&&!niveisLista(a.pass.claimed?.premium).includes(r.nivel)).map(r=>entregarPasse(a,'premium',r));
 return {price:st.preco,premium:true,exclusivos};
}

// ——— v1.1.1 · Missões aleatórias de moedas ———
// As séries não dão mais moedas: quem joga tem MISSOES.ativas missões ao mesmo tempo. Cada série terminada soma no
// progresso e a missão que fecha paga as moedas na hora. v1.6.0: no máximo MISSOES.ativas (3) a cada MISSOES.horas
// (2 h). A concluída fica marcada até a janela virar; aí entra um lote novo de 3, sorteado pelo número da janela.
const MISSOES=E.MISSOES||null;
const missaoPorId=new Map((MISSOES?.lista||[]).map(m=>[m.id,m]));
const TIER_A=['SSS','SS','S','A'];
function completarQuests(active){
 if(!MISSOES)return active;
 for(const id of [...MISSOES.iniciais,...MISSOES.lista.map(m=>m.id)]){
  if(active.length>=MISSOES.ativas)break;
  if(missaoPorId.has(id)&&!active.some(m=>m.id===id))active.push({id,progress:0,feita:false});
 }
 return active;
}
const janelaMissoes=(t=agora())=>janelaDe(MISSOES?.horas||2,t);
function loteMissoes(janela){return lote(MISSOES.lista,MISSOES.ativas,semente(janela,0x2c1b)).map(m=>({id:m.id,progress:0,feita:false}));}
function questsNovas(t=agora()){return {janela:MISSOES?janelaMissoes(t):0,active:completarQuests([]),completed:0};}
function normalizarQuests(q,t=agora()){
 const completed=inteiro(q?.completed);
 if(!MISSOES)return {janela:0,active:[],completed};
 const janela=janelaMissoes(t);
 // A janela de 2 horas virou: entra o lote novo (as concluídas e as que ficaram pela metade saem).
 if(Number.isInteger(q?.janela)&&q.janela!==janela)return {janela,active:loteMissoes(janela),completed};
 const active=[];
 for(const m of Array.isArray(q?.active)?q.active:[]){
  if(active.length>=MISSOES.ativas)break;
  const def=missaoPorId.get(m?.id);
  if(!def||active.some(x=>x.id===def.id))continue;
  const progress=Math.min(def.meta,inteiro(m.progress));
  active.push({id:def.id,progress,feita:m.feita===true&&progress>=def.meta});
 }
 // Conta nova ou salva antes da v1.6.0: fica com as que tinha (e o progresso) e completa com as iniciais.
 return {janela,active:completarQuests(active),completed};
}
// Quanto uma série soma em cada tipo de missão.
function valorMissao(conta,j={}){
 if(conta==='series')return 1;
 if(conta==='vitorias')return j.venceu?1:0;
 if(conta==='abates')return inteiro(j.abates);
 if(conta==='dano')return inteiro(j.dano);
 if(conta==='destaques')return j.destaque||j.recompensas?.destaque?1:0;
 if(conta==='tierA')return TIER_A.includes(j.tier)?1:0;
 return 0;
}
function sortearMissao(excluir,random=Math.random){
 const fora=new Set(excluir);
 const pool=MISSOES.lista.filter(m=>!fora.has(m.id));
 if(!pool.length)return null;
 return pool[Math.min(pool.length-1,Math.floor((Number(random())||0)*pool.length))].id;
}
// feita: já paga nesta janela (fica na lista, concluída, até a janela virar).
const vistaMissao=(def,progresso,antes=progresso,feita=false)=>({id:def.id,texto:def.texto,conta:def.conta,meta:def.meta,moedas:def.moedas,
 progresso,antes,completa:progresso>=def.meta,feita});
function statusMissoes(a){
 if(!MISSOES)return null;
 const t=agora(),q=normalizarQuests(a?.quests,t),renovaEm=(q.janela+1)*(MISSOES.horas||2)*HORA;
 return {missoes:q.active.map(m=>vistaMissao(missaoPorId.get(m.id),m.progress,m.progress,m.feita)),completas:q.completed,
  limite:MISSOES.ativas,horas:MISSOES.horas||2,feitas:q.active.filter(m=>m.feita).length,renovaEm,restanteMs:Math.max(0,renovaEm-t)};
}
// Prévia (sem mexer na conta): como cada missão ativa fica depois desta série. A já paga nesta janela não paga de novo.
function previaMissoes(a,jogador){
 if(!MISSOES)return [];
 return normalizarQuests(a?.quests).active.map(m=>{const def=missaoPorId.get(m.id);
  if(m.feita)return vistaMissao(def,def.meta,def.meta,true);
  return vistaMissao(def,Math.min(def.meta,m.progress+valorMissao(def.conta,jogador)),m.progress);});
}
// Soma a série nas missões da janela e paga as que fecharam. v1.6.0: nenhuma missão nova entra no lugar até a janela virar.
function avancarMissoes(a,jogador){
 if(!MISSOES)return [];
 const q=a.quests=normalizarQuests(a.quests),feitas=[];
 for(const m of q.active){
  if(m.feita)continue;
  const def=missaoPorId.get(m.id);
  m.progress=Math.min(def.meta,m.progress+valorMissao(def.conta,jogador));
  if(m.progress<def.meta)continue;
  m.feita=true;feitas.push(vistaMissao(def,m.progress));
  a.coins=inteiro(a.coins)+def.moedas;q.completed+=1;
  anotar(a,'missao','Missão concluída: '+def.texto+' (+'+def.moedas+' moedas).',{valor:def.moedas});
 }
 return feitas;
}
// Bots não têm a tela de missões: cada série de fundo tem uma chance, por vaga, de fechar uma missão sorteada.
function missoesBot(a,random=Math.random){
 if(!MISSOES)return 0;
 let total=0;
 for(let i=0;i<MISSOES.ativas;i++){
  if((Number(random())||0)>=MISSOES.chanceBot)continue;
  const def=missaoPorId.get(sortearMissao([],random));
  if(def)total+=def.moedas;
 }
 if(total)a.coins=inteiro(a.coins)+total;
 return total;
}

// ——— Pódio da temporada (v1.9.0) ———
// O prêmio de cada lugar (E.PODIO): moedas, um Booster de personagem grátis (só personagem que a conta ainda não tem; com a
// coleção dele completa, o preço do Booster em moedas) e o título e a moldura exclusivos daquele lugar.
function premioPodio(lugar){return PODIO?.lugares?.find(l=>l.lugar===inteiro(lugar))||null;}
function infoPremio(pr){
 if(!pr)return null;
 const b=E.BOOSTERS_PERSONAGEM[pr.booster]||null;
 return {lugar:pr.lugar,nome:pr.nome,medalha:pr.medalha,moedas:pr.moedas,booster:pr.booster,boosterNome:b?.nome||'',boosterFrase:b?.frase||'',boosterPreco:b?.preco||0,
  cosmeticos:pr.cosmeticos.map(id=>cosmeticoPorId.get(id)).filter(Boolean)};
}
function entregarPodio(a,lugar,random=Math.random){
 const pr=premioPodio(lugar);if(!pr)return {error:'invalid'};
 const b=E.BOOSTERS_PERSONAGEM[pr.booster]||null,ids=pr.cosmeticos.filter(id=>cosmeticoPorId.has(id));
 const out={lugar:pr.lugar,nome:pr.nome,moedas:pr.moedas,booster:pr.booster,boosterNome:b?.nome||'',cosmeticos:ids,personagem:null,raridade:null,boosterMoedas:0};
 a.coins=inteiro(a.coins)+pr.moedas;
 a.cosmetics={owned:unicos([...lista(a.cosmetics?.owned),...ids]),equipped:{...(a.cosmetics?.equipped||{})}};
 if(b&&candidatos(a,pr.booster).length){
  const nome=sortear(a,pr.booster,random);
  a.characters=unicos([...lista(a.characters),nome]);out.personagem=nome;out.raridade=raridade(nome);
 }else if(b){out.boosterMoedas=inteiro(b.preco);a.coins=inteiro(a.coins)+out.boosterMoedas;}
 out.total=out.moedas+out.boosterMoedas;
 anotar(a,'podio','Pódio da Temporada '+(PASSE?.temporada||'')+': '+pr.lugar+'º lugar ('+pr.nome+'). +'+out.total+' moedas'+
  (out.personagem?', '+out.boosterNome+' grátis: '+out.personagem:', '+out.boosterNome+' (coleção completa) em moedas')+', título e moldura exclusivos.',{valor:out.total,item:pr.nome});
 return out;
}
// Situação do pódio para as telas: prêmios de cada lugar, prazo da temporada e, depois do fim, o pódio final e o resgate.
function statusPodio(a){
 if(!PODIO)return null;
 const ps=a?.pass?.season===PASSE?.id?a.pass:null,t=agora(),termina=ps?fimPasse(ps):null;
 const pd=podioNormal(a?.podium),fechado=!!pd&&pd.season===PODIO.temporada,lugar=fechado?pd.lugar:0,noPodio=lugar>=1&&lugar<=3;
 return {temporada:PODIO.temporada,numero:PASSE?.temporada||1,nome:PASSE?.nome||'',premios:PODIO.lugares.map(infoPremio),
  termina,restanteMs:termina===null?null:Math.max(0,termina-t),encerrada:!!ps&&passeEncerrado(ps,t),
  fechado,lugar,total:fechado?pd.total:0,podio:fechado?pd.podio:[],fechadaEm:fechado?pd.fechadaEm:0,
  noPodio,premio:fechado?pd.premio:null,resgatado:fechado&&!!pd.premio,pode:noPodio&&!pd.premio,meu:noPodio?infoPremio(premioPodio(lugar)):null};
}
// Grava o pódio final na conta de quem joga (uma vez por temporada; chamado pelo placar).
function gravarPodio(a,final){
 if(!PODIO||a?.podium?.season===PODIO.temporada)return {error:'repetido'};
 a.podium=podioNormal({...final,season:PODIO.temporada,premio:null});
 const l=a.podium.lugar;
 anotar(a,'podio','Temporada '+(PASSE?.temporada||'')+' encerrada: você terminou em '+l+'º lugar no Ranking'+(l>=1&&l<=3?' — prêmio do pódio para resgatar no Ranking.':'.'));
 return {ok:true,lugar:l};
}
function resgatarPodio(a,random=Math.random){
 const st=statusPodio(a);
 if(!st?.fechado)return {error:'aberta'};
 if(!st.noPodio)return {error:'fora'};
 if(st.resgatado)return {error:'resgatado'};
 const out=entregarPodio(a,st.lugar,random);if(out.error)return out;
 a.podium.premio=out;
 return out;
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
// v1.6.0: a primeira leitura grava o início do Passe e a virada da janela das missões rotativas (paga as completas).
function ler(){
 migrar();
 const bruto=lerBruto(),p=normalizar(bruto);
 const semInicio=!!(PASSE&&bruto?.pass&&bruto.pass.season===PASSE.id&&!inteiro(bruto.pass.inicio));
 if((renovarPasse(p).mudou||semInicio)&&bruto)gravar(p);
 return p;
}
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
function registrarPartida(serie,jogador,fila='casual',random=Math.random){
 if(!jogador?.recompensas)return Promise.resolve(null);
 return transacao(null,p=>{
  if(serie&&p.series.includes(serie))return {error:'repetido'};
  aplicarPartida(p,{venceu:jogador.venceu,recompensas:jogador.recompensas,fila});
  // v1.1.0: o XP da partida também sobe o Passe da temporada (só de quem joga; os bots não têm Passe).
  const niveisPasse=ganharXpPasse(p,jogador.recompensas.xp);
  contarMissoes(p,{venceu:jogador.venceu,fila,destaque:jogador.destaque||jogador.recompensas.destaque||null,nome:jogador.nome});
  // v1.1.1: as moedas vêm das missões aleatórias que esta série completar.
  const missoes=avancarMissoes(p,jogador);
  if(serie){p.series.push(serie);if(p.series.length>60)p.series=p.series.slice(-60);}
  return {perfil:p,niveisPasse,missoes};
 });
}

const api=Object.freeze({
 KEY,COLECAO,RARIDADES,COSMETICOS,PASSE,raridade,raridadeInfo,precoPersonagem,colecionavel,exclusivo,
 nivelPasse,statusPasse,ganharXpPasse,resgatarPasse,resgatarTudoPasse,comprarPasse,contarMissoes,resgatarMissaoPasse:resgatarMissao,
 renovarPasse,passeEncerrado,agora,definirRelogio,HORA,
 MISSOES,statusMissoes,previaMissoes,avancarMissoes,missoesBot,valorMissao,
 RANKS,rankDe,proximoRank,pontosRanked,statusRank,
 PODIO,premioPodio,entregarPodio,statusPodio,gravarPodio,resgatarPodioConta:resgatarPodio,
 ULTRAS,possuiUltra,ultraUsavel,ultrasUsaveis,ultraDe,statusUltra,candidatosUltra,statusBoosterUltra,abrirBoosterUltra,
 nova,normalizar,possui,ajustarTrofeus,patamar,proximoPatamar,trofeusPartida,statusPersonagem,comprarPersonagem,candidatos,chancesBooster,statusBooster,abrirBooster,
 statusCosmetico,comprarCosmetico,equipar,desequipar,equipado,recompensas,aplicarPartida,statusRanked,anotar,apoiosAtivos,alternarApoio,MIN_MONTE,
 DECK_APOIOS,MAX_LENDARIAS,deckApoios,trocarApoioDeck,apoioUsavel,
 migrar,perfil:ler,pedido,registrarPartida,transacao,comTrava,
 personagens:()=>ler().characters,
 possuiPersonagem:nome=>possui(ler(),nome),
 // v1.8.0: cartas ULTRA (todas as da coleção e as que valem na partida, com o personagem liberado).
 ultras:()=>ler().ultras,
 ultrasLiberadas:()=>ultrasUsaveis(ler()),
 abrirUltra:(id=pedido(),random=Math.random,pack='ultra')=>transacao(id,p=>abrirBoosterUltra(p,pack,random)),
 confirmarUltra:uid=>transacao(null,p=>{if(p.pendingUltraPack?.id!==uid)return {ok:true};delete p.pendingUltraPack;if(!p.seenUltras.includes(uid))p.seenUltras.push(uid);return {ok:true};}),
 ranked:()=>statusRanked(ler()),
 rank:()=>statusRank(ler()),
 comprar:(nome,id=pedido())=>transacao(id,p=>comprarPersonagem(p,nome)),
 abrir:(pack,id=pedido(),random=Math.random)=>transacao(id,p=>abrirBooster(p,pack,random)),
 // A revelação terminou: o Booster sai do inventário (a carta já estava na coleção desde a compra).
 confirmar:nome=>transacao(null,p=>{if(p.pendingCharacterPack?.name!==nome)return {ok:true};delete p.pendingCharacterPack;return {ok:true};}),
 marcarVisto:nome=>transacao(null,p=>{if(p.seenCharacters.includes(nome))return {ok:true};p.seenCharacters.push(nome);return {ok:true};}),
 comprarVisual:(cid,id=pedido())=>transacao(id,p=>comprarCosmetico(p,cid)),
 equiparVisual:cid=>transacao(null,p=>equipar(p,cid)),
 desequiparVisual:tipo=>transacao(null,p=>desequipar(p,tipo)),
 passe:()=>statusPasse(ler()),
 missoes:()=>statusMissoes(ler()),
 comprarPremium:(id=pedido())=>transacao(id,p=>comprarPasse(p)),
 resgatar:(nivel,trilha)=>transacao(null,p=>resgatarPasse(p,nivel,trilha)),
 resgatarTudo:()=>transacao(null,p=>resgatarTudoPasse(p)),
 resgatarMissao:id=>transacao(null,p=>resgatarMissao(p,id)),
 apoioFavorito:id=>transacao(null,p=>{if(id!==null&&!apoiosAtivos(p).includes(id))return {error:'locked'};p.favoriteSupport=id;return {ok:true};}),
 ativos:()=>apoiosAtivos(ler()),
 usarApoio:(id,ativo)=>transacao(null,p=>alternarApoio(p,id,ativo)),
 trocarApoio:(entra,sai=null)=>transacao(null,p=>trocarApoioDeck(p,entra,sai)),
 deck:()=>apoiosAtivos(ler()),
 // v1.9.0: pódio da temporada.
 podio:()=>statusPodio(ler()),
 resgatarPodio:(random=Math.random)=>transacao(null,p=>resgatarPodio(p,random)),
 avisar
});
if(isNode)module.exports=api;else root.GoghosConta=api;
})(globalThis);
