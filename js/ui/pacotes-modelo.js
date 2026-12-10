/* GOGHOS · Coleção de apoios e Boosters de compra, salvos no perfil do navegador (goghos.sanctuary.v1).
   v0.99.12 (GPT): três apoios iniciais (Bandeide, Na Moleira e Escudo Volátil); cada pacote desbloqueia um apoio
   ainda bloqueado, sorteado pela raridade; o primeiro pacote é grátis. Só os apoios desbloqueados entram na escolha
   do apoio inicial da seleção.
   v0.99.13: dois Boosters na loja — o de Apoio (100 moedas, todas as raridades) e o Brilhante (250 moedas, só cartas
   Épicas ou Lendárias). As chances de cada raridade aparecem na loja (odds) e as cartas recém-abertas ficam marcadas
   como novas até serem vistas na coleção. A carta aberta fica "pendente" até a revelação terminar: se a página fechar
   no meio da animação, a carta continua salva e é revelada na próxima visita, sem cobrar de novo. */
(function(root){
'use strict';
const supports=typeof module!=='undefined'&&module.exports?require('../lab/supports'):root.GoghosSupports;
const key='goghos.sanctuary.v1';
const starters=Object.freeze(['bandeide','na-moleira','escudo-volatil']);
const ORDER=Object.freeze(['comum','raro','epico','lendario']);
const rarities=Object.freeze({
 comum:Object.freeze({name:'Comum',weight:55}),raro:Object.freeze({name:'Raro',weight:26}),
 epico:Object.freeze({name:'Épico',weight:14}),lendario:Object.freeze({name:'Lendário',weight:5})
});
const PACKS=Object.freeze({
 apoio:Object.freeze({id:'apoio',name:'Booster de Apoio',price:100,min:'comum',tagline:'Qualquer raridade. O primeiro é grátis.'}),
 brilhante:Object.freeze({id:'brilhante',name:'Booster Brilhante',price:250,min:'epico',tagline:'Só cartas Épicas ou Lendárias.'})
});
const price=PACKS.apoio.price;
const catalog=Object.freeze(supports.filter(card=>card.effect&&card.card&&Object.hasOwn(rarities,card.rarity)));
const byId=new Map(catalog.map(card=>[card.id,card]));
const integer=(value,fallback)=>{const n=Number(value);return Number.isFinite(n)?Math.max(0,Math.floor(n)):fallback;};
function read(){
 try{
  const data=JSON.parse(root.localStorage.getItem(key)||'null');
  return data&&typeof data==='object'&&!Array.isArray(data)?data:{};
 }catch{return {};}
}
function write(profile){root.localStorage.setItem(key,JSON.stringify(profile));}
function view(profile=read()){
 const saved=Array.isArray(profile.ownedSupports)?profile.ownedSupports:[];
 const ids=new Set([...starters,...saved]);
 const pending=ids.has(profile.pendingSupportPack)?byId.get(profile.pendingSupportPack)||null:null;
 const seen=new Set([...starters,...(Array.isArray(profile.seenSupports)?profile.seenSupports:[])]);
 return {
  coins:integer(profile.coins??180,180),
  unlocked:catalog.filter(card=>ids.has(card.id)),
  locked:catalog.filter(card=>!ids.has(card.id)),
  fresh:catalog.filter(card=>ids.has(card.id)&&!seen.has(card.id)&&card.id!==profile.pendingSupportPack).map(card=>card.id),
  free:profile.usedWelcomeSupportPack!==true,pending
 };
}
function withProfileLock(action){
 return root.navigator?.locks?.request?root.navigator.locks.request(key,action):Promise.resolve().then(action);
}
const atLeast=(card,min)=>ORDER.indexOf(card.rarity)>=ORDER.indexOf(min);
// Cartas que um Booster ainda pode trazer (só as bloqueadas, da raridade mínima do pacote para cima).
function pool(pack,state=view()){return state.locked.filter(card=>atLeast(card,PACKS[pack]?.min||'comum'));}
// Chance de cada raridade no próximo pacote, contando só as raridades que ainda têm carta bloqueada.
function odds(pack='apoio',state=view()){
 const cards=pool(pack,state),tiers=ORDER.filter(id=>cards.some(card=>card.rarity===id));
 const total=tiers.reduce((sum,id)=>sum+rarities[id].weight,0);
 return ORDER.map(id=>({rarity:id,name:rarities[id].name,cards:cards.filter(card=>card.rarity===id).length,
  chance:total&&tiers.includes(id)?rarities[id].weight/total:0}));
}
function cost(pack,state=view()){return pack==='apoio'&&state.free?0:PACKS[pack].price;}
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
function roll(cards,random){
 const tiers=ORDER.map(id=>({weight:rarities[id].weight,cards:cards.filter(card=>card.rarity===id)})).filter(tier=>tier.cards.length>0);
 let ticket=random()*tiers.reduce((sum,tier)=>sum+tier.weight,0);
 const tier=tiers.find(item=>(ticket-=item.weight)<0)||tiers.at(-1);
 return tier.cards[Math.min(tier.cards.length-1,Math.floor(random()*tier.cards.length))];
}
async function open(random=Math.random,pack='apoio'){
 if(typeof random==='string'){pack=random;random=Math.random;}
 return withProfileLock(()=>{
  const profile=read(),state=view(profile);
  if(state.pending)return {card:state.pending,resumed:true,pack:profile.pendingSupportPackType||'apoio'};
  const situation=status(pack,state);
  if(!situation.can)return {error:situation.reason==='invalid'?'storage':situation.reason};
  const card=roll(pool(pack,state),random);
  try{
   write({...profile,coins:state.coins-situation.price,usedWelcomeSupportPack:profile.usedWelcomeSupportPack===true||pack==='apoio',
    ownedSupports:[...state.unlocked.map(item=>item.id),card.id],pendingSupportPack:card.id,pendingSupportPackType:pack});
  }catch{return {error:'storage'};}
  return {card,pack,spent:situation.price};
 });
}
async function acknowledge(cardId){
 return withProfileLock(()=>{
  const profile=read();
  if(profile.pendingSupportPack!==cardId)return true;
  delete profile.pendingSupportPack;delete profile.pendingSupportPackType;
  try{write(profile);}catch{return false;}
  return true;
 });
}
// A carta nova deixa de ter o selo "Nova" quando é vista na coleção.
async function markSeen(cardId){
 if(!byId.has(cardId))return false;
 return withProfileLock(()=>{
  const profile=read(),seen=new Set(Array.isArray(profile.seenSupports)?profile.seenSupports:[]);
  if(seen.has(cardId))return true;
  seen.add(cardId);
  try{write({...profile,seenSupports:[...seen]});}catch{return false;}
  return true;
 });
}
const api=Object.freeze({price,PACKS,ORDER,rarities,catalog,starters,view,unlocked:()=>view().unlocked,pool,odds,status,cost,open,acknowledge,markSeen,withProfileLock});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GoghosPacotes=api;
})(globalThis);
