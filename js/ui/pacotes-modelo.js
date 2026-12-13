/* GOGHOS · Coleção de apoios e Boosters de compra, salvos no perfil do navegador (goghos.sanctuary.v1).
   v0.99.12 (GPT): três apoios iniciais (Bandeide, Na Moleira e Escudo Volátil); cada pacote desbloqueia um apoio
   ainda bloqueado, sorteado pela raridade; o primeiro pacote é grátis. Só os apoios desbloqueados entram na escolha
   do apoio inicial da seleção.
   v0.99.13: dois Boosters na loja — o de Apoio (100 moedas, todas as raridades) e o Brilhante (250 moedas, só cartas
   Épicas ou Lendárias). As chances de cada raridade aparecem na loja (odds) e as cartas recém-abertas ficam marcadas
   como novas até serem vistas na coleção. A carta aberta fica "pendente" até a revelação terminar: se a página fechar
   no meio da animação, a carta continua salva e é revelada na próxima visita, sem cobrar de novo.
   v1.0.0: conta nova começa só com Bandeide e Na Moleira; preços e pesos vêm de js/ui/economia.js (v1.6.0: Booster de Apoio 300,
   Brilhante 800); o perfil passa pela conta (js/ui/conta.js: reset único, trava e número do pedido) e as mesmas regras
   valem para as contas dos bots (statusFor/openFor sobre qualquer conta).
   v1.0.1: chances fixas por Booster (BOOSTERS_APOIO.chances). A raridade sorteada não sobe quando as cartas mais
   comuns acabam: sem carta bloqueada dela, vem uma repetida dessa raridade, que devolve moedas (REPETIDA_APOIO). O
   primeiro Booster, grátis, sempre traz carta nova. */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const supports=isNode?require('../lab/supports'):root.GoghosSupports;
const E=isNode?require('./economia'):root.GoghosEconomia;
const conta=()=>isNode?require('./conta'):root.GoghosConta;
const key='goghos.sanctuary.v1';
const starters=Object.freeze([...E.INICIAL.apoios]);
const ORDER=Object.freeze(['comum','raro','epico','lendario']);
const NAMES={comum:'Comum',raro:'Raro',epico:'Épico',lendario:'Lendário'};
const rarities=Object.freeze(Object.fromEntries(ORDER.map(id=>[id,Object.freeze({name:NAMES[id],weight:E.PESOS_APOIO[id]})])));
const PACKS=Object.freeze(Object.fromEntries(Object.values(E.BOOSTERS_APOIO).map(p=>[p.id,Object.freeze({id:p.id,name:p.nome,price:p.preco,min:p.min,tagline:p.frase,free:!!p.primeiroGratis,
 chances:Object.freeze(Object.fromEntries(ORDER.map(id=>[id,Math.max(0,Number(p.chances?.[id])||0)])))})])));
const refundOf=rarity=>Math.max(0,Math.floor(Number(E.REPETIDA_APOIO?.[rarity])||0));
const price=PACKS.apoio.price;
const catalog=Object.freeze(supports.filter(card=>card.effect&&card.card&&Object.hasOwn(rarities,card.rarity)));
const byId=new Map(catalog.map(card=>[card.id,card]));
const integer=(value,fallback)=>{const n=Number(value);return Number.isFinite(n)?Math.max(0,Math.floor(n)):fallback;};
// O perfil é o da conta (normalizado e já com o reset único da v1.0.0 aplicado).
function read(){return conta().perfil();}
function view(profile=read()){
 const saved=Array.isArray(profile.ownedSupports)?profile.ownedSupports:[];
 const ids=new Set([...starters,...saved]);
 const pending=ids.has(profile.pendingSupportPack)?byId.get(profile.pendingSupportPack)||null:null;
 const seen=new Set([...starters,...(Array.isArray(profile.seenSupports)?profile.seenSupports:[])]);
 return {
  coins:integer(profile.coins,0),
  unlocked:catalog.filter(card=>ids.has(card.id)),
  locked:catalog.filter(card=>!ids.has(card.id)),
  fresh:catalog.filter(card=>ids.has(card.id)&&!seen.has(card.id)&&card.id!==profile.pendingSupportPack).map(card=>card.id),
  free:profile.usedWelcomeSupportPack!==true,pending
 };
}
function withProfileLock(action){return conta().comTrava(action);}
const atLeast=(card,min)=>ORDER.indexOf(card.rarity)>=ORDER.indexOf(min);
// Cartas que um Booster ainda pode trazer (só as bloqueadas, da raridade mínima do pacote para cima).
function pool(pack,state=view()){return state.locked.filter(card=>atLeast(card,PACKS[pack]?.min||'comum'));}
// Chance de cada raridade no próximo pacote (v1.0.1): a da tabela do Booster, fixa. "repeat" marca a raridade que só
// pode trazer carta repetida (todas as dela já estão na coleção). No primeiro Booster grátis a carta é sempre nova:
// as chances se dividem só entre as raridades que ainda têm carta bloqueada.
function guaranteed(pack,state){return !!(PACKS[pack]?.free&&state.free);}
function odds(pack='apoio',state=view()){
 const info=PACKS[pack]||PACKS.apoio,cards=pool(pack,state),novo=guaranteed(pack,state);
 const tiers=ORDER.filter(id=>info.chances[id]>0&&(!novo||cards.some(card=>card.rarity===id)));
 const total=tiers.reduce((sum,id)=>sum+info.chances[id],0);
 return ORDER.map(id=>{const left=cards.filter(card=>card.rarity===id).length,chance=total&&tiers.includes(id)?info.chances[id]/total:0;
  return {rarity:id,name:rarities[id].name,cards:left,chance,repeat:chance>0&&!left,refund:refundOf(id)};});
}
function cost(pack,state=view()){return PACKS[pack].free&&state.free?0:PACKS[pack].price;}
// Situação de um Booster na loja: pode abrir, preço da vez e o motivo quando não pode.
function status(pack='apoio',state=view()){
 const info=PACKS[pack];
 if(!info)return {pack,can:false,reason:'invalid',price:0};
 if(state.pending)return {pack,can:true,reason:'pending',price:0};
 const price=cost(pack,state),left=pool(pack,state).length;
 if(!state.locked.length)return {pack,can:false,reason:'complete',price,left};
 if(!left)return {pack,can:false,reason:'empty',price,left};
 if(state.coins<price)return {pack,can:false,reason:'coins',price,left,missing:price-state.coins};
 return {pack,can:true,reason:'',price,left};
}
// Sorteia a raridade pelas chances do Booster e, dentro dela, uma carta bloqueada (ou uma repetida, se não houver).
function roll(pack,state,random){
 const list=odds(pack,state).filter(o=>o.chance>0);
 let ticket=random()*list.reduce((sum,o)=>sum+o.chance,0);
 const tier=list.find(o=>(ticket-=o.chance)<0)||list.at(-1);
 const locked=pool(pack,state).filter(card=>card.rarity===tier.rarity);
 const cards=locked.length?locked:catalog.filter(card=>card.rarity===tier.rarity);
 const card=cards[Math.min(cards.length-1,Math.floor(random()*cards.length))];
 return {card,repeat:!locked.length,refund:locked.length?0:refundOf(tier.rarity)};
}
// Abre um Booster numa conta qualquer (a de quem joga ou a de um bot): cobra, libera a carta e marca a revelação pendente.
function openFor(profile,pack='apoio',random=Math.random){
 const state=view(profile);
 if(state.pending){const refund=integer(profile.pendingSupportPackRefund,0);
  return {card:state.pending,resumed:true,pack:profile.pendingSupportPackType||'apoio',duplicate:profile.pendingSupportPackRepeat===true,refund};}
 const situation=status(pack,state);
 if(!situation.can)return {error:situation.reason==='invalid'?'storage':situation.reason};
 const {card,repeat,refund}=roll(pack,state,random);
 profile.coins=state.coins-situation.price+refund;
 profile.usedWelcomeSupportPack=profile.usedWelcomeSupportPack===true||!!PACKS[pack].free;
 profile.ownedSupports=repeat?state.unlocked.map(item=>item.id):[...state.unlocked.map(item=>item.id),card.id];
 profile.pendingSupportPack=card.id;profile.pendingSupportPackType=pack;
 if(repeat){profile.pendingSupportPackRepeat=true;profile.pendingSupportPackRefund=refund;}
 else{delete profile.pendingSupportPackRepeat;delete profile.pendingSupportPackRefund;}
 conta().anotar(profile,'booster',PACKS[pack].name+': '+card.name+(repeat?' (repetida, +'+refund+' moedas)':'')+'.',{valor:refund-situation.price,item:card.name});
 return {card,pack,spent:situation.price,duplicate:repeat,refund};
}
async function open(random=Math.random,pack='apoio',order){
 if(typeof random==='string'){order=pack==='apoio'?undefined:pack;pack=random;random=Math.random;}
 return conta().transacao(order||null,profile=>{
  const result=openFor(profile,pack,random);
  // Revelação pendente: nada muda na conta, só mostra de novo a carta já paga.
  return result.resumed?{...result,error:undefined}:result;
 }).then(result=>result?.error==='repetido'?{error:'repetido'}:result);
}
async function acknowledge(cardId){
 const result=await conta().transacao(null,profile=>{
  if(profile.pendingSupportPack!==cardId)return {ok:true};
  delete profile.pendingSupportPack;delete profile.pendingSupportPackType;delete profile.pendingSupportPackRepeat;delete profile.pendingSupportPackRefund;
  return {ok:true};
 });
 return !!result?.ok;
}
// A carta nova deixa de ter o selo "Nova" quando é vista na coleção.
async function markSeen(cardId){
 if(!byId.has(cardId))return false;
 const result=await conta().transacao(null,profile=>{
  if(!profile.seenSupports.includes(cardId))profile.seenSupports.push(cardId);
  return {ok:true};
 });
 return !!result?.ok;
}
const api=Object.freeze({price,PACKS,ORDER,rarities,catalog,starters,view,unlocked:()=>view().unlocked,pool,odds,refundOf,status,cost,open,openFor,acknowledge,markSeen,withProfileLock});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GoghosPacotes=api;
})(globalThis);
