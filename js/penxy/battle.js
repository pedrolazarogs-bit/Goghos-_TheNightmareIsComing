// Desktop 4×4 battle model.
(function(root){
'use strict';
const rules=typeof module!=='undefined'&&module.exports?require('../lab/battle'):root.GoghosBattleLab;
const placar=typeof module!=='undefined'&&module.exports?require('../ui/placar'):root.GoghosPlacar;
const packs=typeof module!=='undefined'&&module.exports?require('../ui/pacotes-modelo'):root.GoghosPacotes;
const buildDeck=typeof module!=='undefined'&&module.exports?require('./profiles'):root.GoghosProfileDeck;
const conta=()=>typeof module!=='undefined'&&module.exports?require('../ui/conta'):root.GoghosConta;
// v1.12.0: o baralho da arena inclui os personagens só do Multiplayer local (Dabby Edy), no fim; fora dele, não entram.
const deck=buildDeck(rules.characters,{multiplayer:true}),roster=deck.map(c=>c.name),speed=deck.map(c=>c.speed);
const MULTIPLAYER_ARTS=Object.freeze(deck.map((c,i)=>c.multiplayerOnly?i:-1).filter(i=>i>=0));
const SUPPORT_LIMIT=3,SUPPORT_INTERVAL=3;
// v0.88.0 · Deuses primordiais (referência do autor): Zeneerian e Zédia não entram na seleção. Há só 3 Fragmentos
// Primordiais na série inteira; eles saem do monte de cartas (v0.91.0), como a carta mais rara.
// Cada deus pode ser invocado uma vez por série e permanece até cair ou terminar a rodada.
const GODS=Object.freeze({zeneerian:roster.indexOf('Zeneerian'),zedia:roster.indexOf('Zédia')});
const GOD_ARTS=Object.freeze(Object.values(GODS).filter(i=>i>=0));
const FRAGMENTS=3;
// v0.91.0 · Monte de cartas (pedido do autor). O monte não aparece na partida: é a lista com todas as cartas que o jogador
// pode ganhar (cartas de apoio, de habilidade especial, de itens e os 3 Fragmentos Primordiais). A cada reset da
// contagem de velocidade (a fila chega ao último e volta ao mais rápido), cada equipe em campo ganha uma carta do
// monte, sorteada pela raridade: quanto mais rara, mais difícil; o Fragmento Primordial é a mais rara de todas.
// Mão de apoios: até 3 cartas. Linha inferior (itens, habilidades especiais e fragmentos, juntos): até 5. Sem vaga na
// mão daquela carta, ela simplesmente não entra (sem pergunta nem troca) e continua no monte.
// Por enquanto o monte só tem as cartas de apoio que já funcionam e os fragmentos (ainda não há itens nem habilidades especiais).
const RARITIES=Object.freeze([
 {id:'comum',name:'Comum',color:'Azul',weight:18},
 {id:'raro',name:'Raro',color:'Verde',weight:11},
 {id:'epico',name:'Épico',color:'Roxa',weight:8},
 {id:'lendario',name:'Lendário',color:'Holográfica',weight:7},
 {id:'primordial',name:'Primordial',color:'Fragmento',weight:1}
]);
const ROW_LIMIT=5;
const FRAGMENT_CARD=Object.freeze({type:'fragmento',id:'fragmento',name:'Fragmento Primordial',rarity:'primordial'});
const opposite=team=>team==='blue'?'red':'blue';
function record(s,type,text,now){s.events.unshift({index:++s.sequence,type,text,ms:elapsed(s,now)});s.events.length=Math.min(s.events.length,1000);}
function elapsed(s,now){return s.startedAt===null?0:Math.max(0,(s.endedAt??now)-s.startedAt);}
// v0.90.0 · Estatísticas da série para a tela de fim de partida, por carta (o id da carta é o mesmo em todas as rodadas):
// dano causado e sofrido, abates, cura, ataques, habilidades, vezes passadas por escolha e quedas.
function stat(s,c){
 if(!c?.id)return null;if(!s.stats)s.stats={};
 return s.stats[c.id]||(s.stats[c.id]={damage:0,taken:0,kills:0,falls:0,healing:0,attacks:0,skills:0,passes:0});
}
function current(s){return s.cards.find(c=>c.id===s.order[s.cursor])||null;}
function next(s){if(s.phase!=='active')return null;
 const living=s.order.filter(id=>s.cards.find(c=>c.id===id).hp>0);
 const id=living.find(id=>id!==current(s).id&&!s.speedActed.includes(id))||living[0];
 return s.cards.find(c=>c.id===id)||null;
}
const SUPPORT_TRIBUTE=0.07;
const SOUL_ATTACK=5;
// v0.77.0: paralisado ou imobilizado (pedra, sono, atordoamento, hipnose: perde a vez) não usa tributos de classe
// (cura do Suporte, mana do Mago, esquiva do Assassin, Parry do Fighter) nem mantém habilidades ativas
// (proteção do Z-Zus, guitarra do Jonh, hipnose do Barn).
const IMMOBILE=Object.freeze(['stone','sleep','stun','hypnosis']);
// v1.4.0 · Voadora da Stally (referência do autor): o d6 rola antes do golpe. Com 1 ou 2 ela acerta (ataque + 80) e atordoa o
// alvo por 3 turnos corridos (v1.7.0; antes, 3 vezes dele); de 3 a 6 ela erra (sem dano e sem atordoamento).
const KICK=Object.freeze({lands:Object.freeze([1,2]),bonus:80,turns:3});
// v1.7.0 · Modo ULTRA do Cavaleiro (efeitos do autor, js/penxy/cavaleiro-efeitos.js, em teste): na vez dele, gastando 1
// Fragmento Primordial da equipe, a armadura quebra: perde a redução de 70% do dano dos ataques e a vida sobe 500
// (720 → 1220, máxima e atual). Não gasta a vez (ele ainda age) e vale até o fim da rodada. O fragmento volta ao monte.
// v1.7.2 (carta ULTRA do autor): no ULTRA a carta troca (assets/ultra-v172/cavaleiro-ultra.webp) e ele fica com 100 de
// ataque (Scalibur), velocidade 3 (a arte traz 2; o autor corrigiu para 3), 1220 de vida, fôlego 0 e o escudo "-" (sem
// redução). A cada 200 PV abaixo da vida máxima do ULTRA (1220) ele ganha +15 de ataque; o bônus não volta com cura
// (conta o maior número de faixas de 200 já perdidas).
const ULTRA=Object.freeze({fragments:1,bonus:500,atk:100,speed:3,step:200,gain:15,card:'cavaleiro-ultra'});
// Faixas de 200 PV perdidas (abaixo da vida máxima do ULTRA): cada faixa nova dá +15 de ataque, com registro e aviso.
function ultraGrowth(s,c,now){
 if(!c?.ultra||!c.hp)return 0;
 const steps=Math.floor(Math.max(0,c.maxHp-c.hp)/ULTRA.step),gained=steps-(c.ultraSteps||0);
 if(gained<=0)return 0;
 const before=c.atk;
 c.ultraSteps=steps;c.baseAtk+=gained*ULTRA.gain;c.atk=c.baseAtk*(c.hits||1);
 record(s,'habilidade',c.name+' · ULTRA · '+(steps*ULTRA.step)+' PV perdidos: +'+(gained*ULTRA.gain)+' de ataque ('+before+' → '+c.atk+').',now);
 moveCollectors.get(s)?.ultraGains.push({id:c.id,gain:gained*ULTRA.gain,before,atk:c.atk,steps});
 return gained;
}
// v1.8.0 (pedido do autor): o Modo ULTRA precisa da carta ULTRA na coleção de quem controla a carta (o lugar dela; o
// recrutado usa a de quem recrutou). A seleção só manda as cartas que valem (com o personagem liberado).
function ultraUnlocked(s,c){
 if(!s.ultraCards)return true;
 return (s.ultraCards[c?.ultraOwner||c?.id]||[]).includes(ULTRA.card);
}
function ultraLock(s,c){
 if(c?.skill!=='armor'||c.ultra||s.desafio||s.godChoice||(s.fragments?.[c.team]||0)<ULTRA.fragments||ultraUnlocked(s,c))return '';
 return 'Modo ULTRA bloqueado: falta a carta Cavaleiro ULTRA (Booster ULTRA na Loja).';
}
function immobile(s,c){
 return !!c?.status?.some(e=>IMMOBILE.includes(e.type)&&(!byId(s,e.source)?.hp||sameWorld(s,c,byId(s,e.source))));
}
function advance(s,now){
 const actor=current(s);
 tickEffects(s,now);
 presencePulse(s,now);
 chargeSupports(s,now);
 const lucky=temporarySupport(s,actor,'lucky');
 if(lucky&&--lucky.remaining===0)s.supportEffects=s.supportEffects.filter(e=>e!==lucky);
 if(settleRound(s,now))return;
 if(++s.classTributeTurns%2===0){
  for(const c of living(s)){
   if(immobile(s,c))continue;
   if(c.role==='Mago')c.mana=Math.min(3,c.mana+1);
   if(c.role==='Suporte'&&c.hp<c.maxHp){
    const before=c.hp;
    // Tributo de Suporte (v0.76.0): 7% da própria vida máxima a cada dois turnos corridos (antes 15%).
    heal(s,c,Math.round(c.maxHp*SUPPORT_TRIBUTE),c);
    record(s,'cura',c.name+' recuperou '+(c.hp-before)+' PV pelo tributo de Suporte.',now);
   }
  }
 }
 stunTicks(s);
 s.turnNumber++;
 sortQueue(s,actor.id);
 const cycles=s.completedCycles;
 rules.advance(s,now);
 if(s.completedCycles>cycles)drawCycleCards(s,now);
 beginTurn(s,now);
}
// O monte agora: as cartas de apoio que funcionam (sempre há cópias) e os Fragmentos Primordiais que estão no vazio
// (só 3 na série; com o deus em campo, eles estão fundidos nele).
// v1.0.0: cada equipe compra só as cartas de apoio da própria coleção (s.supportPools: equipe → ids; a de quem joga é a
// coleção da conta; a dos bots, a soma das coleções deles). Sem a lista, o monte tem todas as cartas que funcionam.
// v1.3.0 · Deck de apoios (pedido do autor): a lista da equipe é o deck (as 3 cartas escolhidas no DECK, no máximo 1
// Lendária). Cada carta vale 1 vez por rodada; a Lendária, 1 vez por partida (a série inteira). Uma carta que já está na
// mão, que já foi usada nesta rodada ou (Lendária) nesta partida continua contando no sorteio, mas, se sair, a equipe
// não recebe nada naquele reset: assim a chance dos Fragmentos Primordiais não muda por causa das cartas bloqueadas.
// v1.5.0 · Carga dos apoios (pedido do autor): as 3 cartas do deck já começam na mão de apoios da equipe, sem precisar
// escolher nada na seleção, e começam descarregadas. Cada turno corrido (cada vez que a fila anda) carrega 1: Comum 3,
// Rara 5, Épica 7 e Lendária 10. A carga não zera entre as rodadas. Depois de usada, a carta volta a carregar do zero; a
// Lendária continua valendo 1 vez por partida. Com o deck na mão, uma carta de apoio sorteada no monte não entra.
// v1.10.1 (pedido do autor: "+2 turnos para todos os apoios"): Comum 5, Rara 7, Épica 9 e Lendária 12.
const SUPPORT_CHARGE=Object.freeze({comum:5,raro:7,epico:9,lendario:12});
function chargeNeed(id){return SUPPORT_CHARGE[rules.supportCards.find(c=>c.id===id)?.rarity]||0;}
function deckCards(s,team,own){
 const usable=rules.supportCards.filter(c=>c.effect&&c.card&&SUPPORT_CHARGE[c.rarity]&&(!s.desafio||c.effect!=='recruit'));
 const pool=own!==undefined?(Array.isArray(own)?own:null):Array.isArray(s.supportPools?.[team])?s.supportPools[team]:null;
 const cards=[...new Set(pool||usable.map(c=>c.id))].map(id=>usable.find(c=>c.id===id)).filter(Boolean);
 // Deck da conta (até 3 cartas) entra na ordem; sem deck, o lugar sorteia 3 cartas (no máximo 1 Lendária).
 if(!pool||cards.length>SUPPORT_LIMIT)for(let i=cards.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[cards[i],cards[j]]=[cards[j],cards[i]];}
 const out=[];let legendary=false;
 for(const c of cards){
  if(out.length>=SUPPORT_LIMIT)break;
  if(c.rarity==='lendario'){if(legendary)continue;legendary=true;}
  out.push(c);
 }
 return out;
}
// v1.7.1 (pedido do autor): cada bot tem a própria mão de apoios, com o deck da conta dele (s.seatSupports[lugar], o mesmo
// id da carta), e usa as cartas na vez dele quando a IA vê necessidade. Vale para os bots aliados e, para a partida ficar
// justa, para os bots adversários também. A mão da equipe (s.supports[equipe]) fica só para quem joga; numa equipe só de
// bots ela fica vazia. Bot sem deck informado (testes, laboratório) recebe 3 cartas sorteadas (no máximo 1 Lendária).
// Carga, uso por rodada, Lendária por partida e o intervalo entre apoios contam por mão.
function handKey(s,owner){return owner&&s.supports?.[owner.id]?owner.id:owner?.team;}
function handLabel(s,key){
 const c=byId(s,key);
 if(c&&rules.humans(s).includes(key))return 'Jogador '+seatNumber(s,key)+' ('+c.name+')';
 return c?c.name+' ('+(c.team==='blue'?'azul':'vermelho')+')':key==='blue'?'azul':'vermelho';
}
// v1.11.1: a mão de quem está jogando agora (a própria, no Coop; senão, a da equipe).
function handOwner(s){return handKey(s,rules.player(s))||rules.handTeam(s);}
function ownHand(s){return s.supports[handOwner(s)]||rules.hand(s);}
function dealHand(s,key,cards,now){
 s.supports[key]=Array.from({length:SUPPORT_LIMIT},(_,i)=>{
  const c=cards[i];
  return c?{id:c.id,instanceId:'deck-'+key+'-'+i,status:'ready',targetId:null,deck:true,charge:0,need:SUPPORT_CHARGE[c.rarity],uses:0}:null;
 });
 s.deckHands.push(key);
 if(cards.length)record(s,'apoio','Deck '+(byId(s,key)?rules.humans(s).includes(key)?'do ':'de ':'')+handLabel(s,key)+' na mão: '+cards.map(c=>c.name+' ('+SUPPORT_CHARGE[c.rarity]+')').join(', ')+'. As cartas começam descarregadas e carregam 1 a cada turno corrido.',now);
}
// v1.11.1 (pedido do autor: "Arrume as cartas de apoio para cada equipe no multiplayer"): com duas pessoas na mesma equipe
// (Multiplayer local Coop), cada pessoa tem a própria mão de apoios (s.supports[lugar]) com o deck que ela montou na
// seleção (s.seatSupports[lugar]); antes as duas dividiam a mão da equipe, um pack só. No VS cada equipe já tem uma pessoa
// e a mão da equipe é a dela.
function sharedTeams(s){
 const count={};for(const id of rules.humans(s)){const t=byId(s,id)?.team;if(t)count[t]=(count[t]||0)+1;}
 return new Set(Object.keys(count).filter(t=>count[t]>1));
}
function dealDecks(s,now){
 s.deckHands=[];
 const humans=new Set(rules.humans(s).map(id=>byId(s,id)?.team).filter(Boolean)),shared=s.desafio?new Set():sharedTeams(s);
 // A mão da equipe fica vazia só numa equipe de bots (cada um tem a dele); sem bots nem pessoas (laboratório), vale a da equipe.
 for(const team of ['blue','red'])dealHand(s,team,!shared.has(team)&&(humans.has(team)||!s.cards.some(c=>c.team===team&&c.controller==='bot'))?deckCards(s,team):[],now);
 for(const id of rules.humans(s)){
  const c=byId(s,id);if(!c||!shared.has(c.team))continue;
  dealHand(s,c.id,deckCards(s,c.team,Array.isArray(s.seatSupports?.[c.id])?s.seatSupports[c.id]:undefined),now);
 }
 for(const c of s.cards){
  if(c.controller!=='bot')continue;
  // Sem o deck do lugar: numa equipe só de bots, o deck da equipe (o do Líder); numa equipe com pessoa, 3 sorteadas.
  const own=Array.isArray(s.seatSupports?.[c.id])?s.seatSupports[c.id]:!humans.has(c.team)&&Array.isArray(s.supportPools?.[c.team])?s.supportPools[c.team]:null;
  dealHand(s,c.id,deckCards(s,c.team,own),now);
 }
}
// v1.7.5 (pedido do autor): com 3 personagens ou menos vivos no campo inteiro (as duas equipes), as cartas de apoio não
// carregam mais. As já carregadas continuam prontas para usar; se o campo voltar a ter mais de 3 (Recruta, deus invocado
// ou a rodada seguinte), a carga continua de onde parou.
const SUPPORT_FREEZE=3;
function chargeFrozen(s){return s.phase==='active'&&living(s).length<=SUPPORT_FREEZE;}
function chargeSupports(s,now){
 const alive=living(s).length;
 if(alive<=SUPPORT_FREEZE){
  if(s.chargeFrozen!==s.round){s.chargeFrozen=s.round;record(s,'apoio','Só '+(alive===1?'resta 1 personagem':'restam '+alive+' personagens')+' em campo: as cartas de apoio param de carregar.',now);}
  return;
 }
 if(s.chargeFrozen===s.round){s.chargeFrozen=null;record(s,'apoio',alive+' personagens em campo de novo: as cartas de apoio voltam a carregar.',now);}
 for(const key of s.deckHands||[])for(const slot of s.supports[key]||[]){
  if(!slot?.deck||slot.status!=='ready'||slot.charge>=slot.need)continue;
  slot.charge++;
  if(slot.charge>=slot.need){
   record(s,'apoio',rules.supportCards.find(c=>c.id===slot.id)?.name+' carregou: pronta para usar ('+(byId(s,key)?handLabel(s,key):'equipe '+(key==='blue'?'azul':'vermelha'))+').',now);
   moveCollectors.get(s)?.charged.push({team:byId(s,key)?.team||key,hand:key,id:slot.id,instanceId:slot.instanceId});
  }
 }
}
function supportUses(s,team){const all=s.supportUses||(s.supportUses={});return all[team]||(all[team]={round:[],match:[]});}
function supportBlocked(s,team,id){
 const used=s.supportUses?.[team],card=rules.supportCards.find(c=>c.id===id);
 if(card?.rarity==='lendario'&&used?.match.includes(id))return 'Carta Lendária: só pode ser usada 1 vez por partida.';
 if(s.deckHands?.includes(team))return '';
 if(used?.round.includes(id))return 'Esta carta já foi usada nesta rodada: volta na próxima.';
 return '';
}
function inHand(s,team,id){return !!s.supports?.[team]?.some(slot=>slot&&slot.id===id&&slot.status!=='spent');}
function monte(s,team){
 const pool=team&&Array.isArray(s.supportPools?.[team])?new Set(s.supportPools[team]):null;
 const cards=rules.supportCards.filter(c=>c.effect&&c.card&&c.rarity&&(!s.desafio||c.effect!=='recruit')&&(!pool||pool.has(c.id))).map(c=>{
  const card={type:'apoio',id:c.id,name:c.name,rarity:c.rarity};
  const blocked=team?supportBlocked(s,team,c.id)||(inHand(s,team,c.id)?'A carta já está na mão de apoios.':''):'';
  return blocked?{...card,blocked}:card;
 });
 const f=s.fragments,free=f&&!s.god&&!s.godChoice?Math.max(0,f.void):0;
 for(let i=0;i<free;i++)cards.push({...FRAGMENT_CARD});
 return cards;
}
function rarityWeight(s,rarity){const w=s.montePesos?.[rarity]??RARITIES.find(r=>r.id===rarity)?.weight;return Number.isFinite(w)&&w>0?w:0;}
// Cada raridade de apoio tem um peso total, dividido entre suas cartas. Cada fragmento conserva seu peso próprio.
function weightedCards(s,team){
 const cards=monte(s,team),counts={};
 for(const card of cards)counts[card.rarity]=(counts[card.rarity]||0)+1;
 return cards.map(card=>({card,weight:rarityWeight(s,card.rarity)/(card.type==='apoio'?counts[card.rarity]:1)}));
}
function monteChances(s,team){
 const entries=weightedCards(s,team),total=entries.reduce((n,e)=>n+e.weight,0);
 return entries.map(({card,weight})=>({...card,chance:total?weight/total:0}));
}
function drawCard(s,includeFragments=true,team){
 const entries=weightedCards(s,team).filter(e=>e.weight>0&&(includeFragments||e.card.type==='apoio')),total=entries.reduce((n,e)=>n+e.weight,0);
 if(!(total>0))return null;
 s.rewardSeed=(Math.imul(1664525,s.rewardSeed>>>0)+1013904223)>>>0;
 let x=s.rewardSeed/4294967296*total;
 for(const {card,weight} of entries){x-=weight;if(x<0)return card;}
 return entries.at(-1).card;
}
// Linha inferior da equipe: os fragmentos e, quando existirem, os itens e as habilidades especiais (s.row).
function bottomRow(s,team){
 const n=s.fragments?.[team]||0;
 return [...Array.from({length:n},()=>({...FRAGMENT_CARD})),...(s.row?.[team]||[])];
}
// v0.92.0: apoios ativos (armados) num personagem — Na Moleira (+50 no próximo ataque) e Escudo Volátil (bloqueia 80 no
// próximo ataque recebido) — para a identificação na carta. Um por efeito, como no jogo (não acumulam).
function activeSupports(s,cardId){
 const seen=new Set();
 return [...Object.values(s.supports||{}).flat(),...(s.supportEffects||[])]
  .filter(slot=>slot?.status==='armed'&&slot.targetId===cardId)
  .map(slot=>rules.supportCards.find(c=>c.id===slot.id))
  .filter(c=>c&&!seen.has(c.effect)&&seen.add(c.effect));
}
function freeSupportSlot(s,team){return s.supports[team].findIndex(slot=>!slot||slot.status==='spent');}
function drawCycleCards(s,now){
 const humanTeams=rules.humanTeams(s);
 const teams=s.singlePlayer?[...new Set([...humanTeams,...living(s).filter(c=>c.controller==='bot').map(c=>c.team)])]:humanTeams;
 for(const team of teams){
  const label=teams.length>1?(team==='blue'?' (Azul)':' (Vermelho)'):'';
  const card=drawCard(s,humanTeams.includes(team),team);if(!card)continue;
  const rarity=RARITIES.find(r=>r.id===card.rarity)?.name||'';
  const draw={uid:(s.drawSequence=(s.drawSequence||0)+1),team,type:card.type,id:card.id,name:card.name,rarity:card.rarity,round:s.round,cycle:s.speedCycle-1,placed:false};
  if(card.type==='apoio'&&s.deckHands?.includes(team)){
   record(s,'monte',card.name+' ('+rarity+')'+label+': as cartas de apoio da equipe já estão na mão e carregam com o tempo; nenhuma carta nova neste reset.',now);
  }else if(card.type==='apoio'&&card.blocked&&freeSupportSlot(s,team)>=0){
   record(s,'monte',card.name+' ('+rarity+')'+label+': '+card.blocked.replace(/\.$/,'')+'; nenhuma carta nova neste reset.',now);
  }else if(card.type==='apoio'){
   if(freeSupportSlot(s,team)>=0){
    const reward={uid:++s.rewardSequence,id:card.id,team,round:s.round,cycle:s.speedCycle-1,seen:false,claimed:false,discarded:false,rarity:card.rarity};
    s.supportRewards.push(reward);
    record(s,'apoio recebido',card.name+' ('+rarity+')'+label+': carta do monte recebida no reset da contagem de velocidade.',now);
    draw.placed=rules.claimSupportReward(s,reward.uid,now);
   }else record(s,'monte',card.name+' ('+rarity+')'+label+': mão de apoios cheia ('+SUPPORT_LIMIT+'/'+SUPPORT_LIMIT+'); a carta não entra e continua no monte.',now);
  }else if(card.type==='fragmento'){
   if(bottomRow(s,team).length<ROW_LIMIT){
    const f=s.fragments;
    f.void--;f[team]++;f.last={team,count:f[team],sequence:s.sequence+1};draw.placed=true;
    record(s,'fragmento','Fragmento Primordial '+f[team]+'/'+FRAGMENTS+' para a equipe '+(team==='blue'?'azul':'vermelha')+': a carta mais rara do monte.',now);
    if(f[team]>=FRAGMENTS){s.godChoice={team};record(s,'fragmento','Os 3 Fragmentos Primordiais estão juntos: escolha qual deus invocar.',now);}
   }else record(s,'monte','Fragmento Primordial'+label+': linha inferior cheia ('+ROW_LIMIT+'/'+ROW_LIMIT+'); a carta não entra e continua no monte.',now);
  }
  (s.draws||(s.draws=[])).push(draw);s.revision++;
 }
}
function remainingGods(s){
 return Object.entries(GODS).filter(([key,art])=>art>=0&&!s.summonedGods?.includes(key))
  .map(([key,art])=>({key,art,name:deck[art].name}));
}
function godOptions(s){return s.godChoice&&!s.god&&!s.desafio?remainingGods(s):[];}
function endInvocation(s){
 const id=s.god.id;
 s.god=null;s.godChoice=null;
 const hasRemainingGods=remainingGods(s).length>0;
 s.fragments={void:hasRemainingGods?FRAGMENTS:0,blue:0,red:0,last:null};
 for(const slot of Object.values(s.supports).flat()){
  if(slot?.status==='armed'&&slot.targetId===id)slot.status='spent';
 }
 s.supportEffects=s.supportEffects.filter(e=>e.targetId!==id&&e.sourceId!==id);
 return hasRemainingGods;
}
// O jogador que juntou os fragmentos escolhe o deus; ele entra na equipe como um quinto personagem (bot) e age pela velocidade.
function summonGod(s,key,now){
 const choice=s.godChoice,option=godOptions(s).find(o=>o.key===key);
 if(!option||!Number.isFinite(now)||s.phase!=='active')return null;
 const {art}=option;
 const team=choice.team,slot=extraSlot(s,team),id=team+'-'+slot;
 s.fragments[team]=0;s.godChoice=null;
 (s.summonedGods??=[]).push(key);
 s.god={team,art,key,id};
 s.cards=s.cards.filter(c=>c.id!==id);
 const god=makeCard(s,team,slot,art);
 s.cards.push(god);
 const keep=current(s)?.id;sortQueue(s,keep);
 s.revision++;record(s,'deus',god.name+(key==='zedia'?' foi invocada':' foi invocado')+' pela equipe '+(team==='blue'?'azul':'vermelha')+' para esta rodada.',now);
 return {id,team,key,name:god.name};
}
function pass(s,now){
 if(s.phase!=='active'||s.paused||rules.pendingSupportReward(s)||s.godChoice||targetPrompt(s)||!Number.isFinite(now))return false;
 if(automaticTurn(s)&&current(s).skill==='immune'){
  const actor=current(s);
  record(s,'vez',actor.name+' não precisa da vez: a Presença atinge a cada turno corrido.',now);
  s.last=actor.id;
  if(!settleRound(s,now))advance(s,now);
  s.revision++;return true;
 }
 if(automaticTurn(s)){
  const actor=current(s),target=markedTarget(s,actor);
  if(target){
   stat(s,actor).skills++;s.waitTurns=0;
   target.status=target.status.filter(e=>e.type!==actor.skill||e.source!==actor.id);
   hit(s,actor,target,target.hp,now,{execution:true,stoneExecution:actor.skill==='stone',bookExecution:actor.skill==='book'});
   s.last=actor.id;
  }
  if(!settleRound(s,now)){
   if(actor.hp)requestMark(s,actor,now,target);
   finishTurn(s,now);
  }
  s.revision++;return true;
 }
 if(!s.blockedTurn){stat(s,current(s)).passes++;s.waitTurns=(s.waitTurns||0)+1;}
 record(s,s.blockedTurn?'controle':'tempo',current(s).name+' passou a vez'+(s.blockedTurn?' · '+s.blockedTurn:'')+'.',now);
 advance(s,now);s.revision++;return true;
}
function sortQueue(s,keep){
 const first=s.round%2?'blue':'red';
 const sorted=s.cards.filter(c=>c.speed!==null).sort((a,b)=>effectiveSpeed(b)-effectiveSpeed(a)||
   Number(a.team!==first)-Number(b.team!==first)||a.slot-b.slot);
 for(const hunter of sorted.filter(c=>c.hp&&c.skill==='hunt'&&c.link)){
  const target=sorted.findIndex(c=>c.id===hunter.link&&c.hp);
  const from=sorted.indexOf(hunter);
  if(target>=0&&target<from){sorted.splice(from,1);sorted.splice(target,0,hunter);}
 }
 s.order=sorted.map(c=>c.id);s.cursor=Math.max(0,s.order.indexOf(keep));
}
function markTargets(s,source,previous){
 if(!source?.hp||source.skill!=='hunt'&&living(s).some(t=>t.status.some(e=>e.source===source.id&&e.type===source.skill)))return [];
 const candidates=living(s).filter(t=>t.team!==source.team&&t.skill!=='immune'&&sameWorld(s,source,t)&&visibleTo(s,source,t)&&
  (source.skill!=='stone'||!t.status.some(e=>e.type==='stone')));
 return previous&&candidates.length>1?candidates.filter(t=>t.id!==previous):candidates;
}
function requestMark(s,source,now,previous){
 const pool=markTargets(s,source,previous?.id);
 if(!pool.length)return null;
 if(source.controller==='player'&&source.skill!=='hunt'){
  s.markRequests.push({source:source.id,previous:previous?.id});
  return null;
 }
 // v0.99.13: o Vaglar bot mira quem a Escrita Mortal derruba de verdade: Tank só perde 30% da vida máxima na execução e
 // a Zédia é imune e o Daztirry (Adrenalina Oni) fica imortal ao sofrer dano fatal, então valem menos que um rival com
 // menos vida que morre na hora.
 const executed=t=>t.skill==='immortal'||t.skill==='oni'?0:t.role==='Tank'?Math.min(t.hp,Math.round(t.maxHp*0.30)):t.hp;
 const target=source.skill==='hunt'?pool[Math.floor(Math.random()*pool.length)]:
  // v1.12.0: o Dabby bot crava o alfinete no rival com mais vida (dica do autor: "Bom contra oponentes com alto HP").
  pool.sort((a,b)=>(source.skill==='book'?executed(b)-executed(a):source.skill==='vodu'?b.hp-a.hp:(b.atk??0)-(a.atk??0))||a.slot-b.slot)[0];
 return applyMark(s,source,target,now);
}
function applyMark(s,source,target,now){
 const mark={type:source.skill,source:source.id,target:target.id};
 if(source.skill==='hunt')source.link=target.id;
 else if(source.skill==='book')setStatus(target,'book',source.id,'Escrita Mortal');
 else if(source.skill==='vodu')setStatus(target,'vodu',source.id,'Alfinete vodu');
 else{
  mark.dado=roll(s,source,now);
  if(mark.dado<=3)setStatus(target,'stone',source.id,'Petrificado');
 }
 const label=mark.dado>3?' · resistiu':'';
 record(s,'habilidade',source.name+' · '+deck[source.art].title+' → '+target.name+label,now);
 moveCollectors.get(s)?.marks.push(mark);
 return mark;
}
// Perfil da forma em campo: o WOHS (segunda forma do Dashow Only) tem carta e atributos próprios.
function profileOf(c){const p=c&&deck[c.art];return c?.secondForm&&p?.secondForm?{...p,...p.secondForm}:c?.ultra&&p?.ultraForm?{...p,...p.ultraForm}:p;}
// Campos que pertencem a cada forma; a forma que sai leva os dela (inclusive bônus) para a reserva.
const FORM_KEYS=['name','role','maxHp','baseAtk','hits','atk','speed','starDamage','starSpeed'];
// Dashow Only ⇄ WOHS: cada forma tem a própria carta, vida e atributos; a que sai descansa na reserva.
function swapForm(c){
 const leaving=Object.fromEntries(FORM_KEYS.map(k=>[k,c[k]])),incoming=c.reserveForm,outgoing=c.hp;
 c.hp=c.reserveHp??outgoing;
 c.reserveHp=outgoing;
 if(incoming){for(const k of FORM_KEYS){if(incoming[k]===undefined)delete c[k];else c[k]=incoming[k];}c.reserveForm=leaving;}
 c.secondForm=!c.secondForm;
}
function setupRound(s,now,nextRound=false){
 // v0.99.4: no desafio, a vida do chefe passa de uma rodada para a outra (pelo menos 1 PV, se ele caiu num empate).
 const kept=nextRound&&CHALLENGES[s.desafio]?.keepBossHp?challengeBoss(s)?.hp:undefined;
 if(nextRound&&s.god){
  const name=deck[s.god.art].name,returned=endInvocation(s);
  record(s,'deus',name+' saiu de campo ao fim da rodada.'+(returned?' Os 3 Fragmentos Primordiais voltaram ao monte.':''),now);
 }
 s.classTributeTurns=0;
 s.celestialUsed=[];
 s.zuriUsed=[];s.protectUsed=[];s.sleepUsed=[];s.fishUsed=[];
 s.haunt=null;s.hauntPicker=null;s.markRequests=[];s.pendingTurn=null;
 s.cards=['blue','red'].flatMap(team=>s.lineups[team].map((art,i)=>makeCard(s,team,i,art)));
 s.supportEffects=s.supportEffects.filter(e=>!e.roundScoped);
 // v1.3.0: na rodada nova, as cartas do deck voltam a valer (menos a Lendária já usada na partida).
 if(nextRound&&s.supportUses)for(const used of Object.values(s.supportUses))used.round=[];
 if(kept!==undefined){const boss=challengeBoss(s);if(boss)boss.hp=Math.max(1,Math.min(boss.maxHp,kept));}
 s.openingMarks=s.cards.filter(c=>['hunt','stone','book','vodu'].includes(c.skill)).map(c=>requestMark(s,c,now)).filter(Boolean);
 sortQueue(s);s.lastStrike=[];s.blockedTurn='';s.draw=false;
 s.speedActed=[];s.speedCycle=1;s.waitTurns=0;s.turnNumber++;s.cursor=0;s.last=null;s.roundWinner=null;s.phase='active';s.paused=false;s.revision++;
}
function makeCard(s,team,i,art){
 const c=deck[art],id=team+'-'+i;
 const baseAtk=c.baseAtk??(c.skill==='sharpen'?120:null);
 const f=c.skill==='switch'&&c.secondForm,bot=placar.profile(s.botProfiles?.[id]);
 return {id,team,slot:i,art,name:c.name,role:c.role,skill:c.skill,speed:c.speed,hp:c.maxHp,maxHp:c.maxHp,
  ...(bot?{botId:bot.id,botName:bot.name}:{}),
  ...(c.role==='Mago'?{mana:3}:{}),baseAtk,hits:c.hits,atk:baseAtk===null?null:baseAtk*c.hits,status:[],souls:0,
  // A segunda forma começa na reserva com a vida cheia da própria carta.
  ...(f?{reserveHp:f.maxHp,reserveForm:{name:f.name,role:f.role,maxHp:f.maxHp,baseAtk:f.baseAtk,hits:f.hits,atk:f.baseAtk*f.hits,speed:f.speed}}:{}),
  ...(GOD_ARTS.includes(art)?{god:true}:{}),
  controller:s.singlePlayer?(rules.humans(s).includes(id)?'player':'bot'):null};
}
function create(singlePlayer=true){const seed=Math.floor(Math.random()*4294967296);return {...rules.create({seed,cycleRewards:false}),singlePlayer,turnNumber:0,haunt:null,celestialUsed:[],zuriUsed:[],sleepUsed:[],fishUsed:[],
 // v0.91.0: as cartas chegam do monte (drawCycleCards), não mais do sorteio de apoios do laboratório.
 fragments:{void:FRAGMENTS,blue:0,red:0,last:null},god:null,godChoice:null,summonedGods:[],draws:[],drawSequence:0,row:{blue:[],red:[]}};}
// v0.97.0: apoio inicial escolhido na seleção (choice.apoios: lugar → apoio). Quem joga recebe a carta pronta na mão
// de apoios da sua equipe; o apoio de cada bot (Na Moleira ou Escudo Volátil, que agem sozinhos) já entra armado no
// próprio personagem. Só os apoios que funcionam e têm carta valem; o resto é ignorado.
const STARTING_EFFECTS=Object.freeze(rules.supportCards.filter(card=>card.effect&&card.card).map(card=>card.effect));
const BOT_STARTING_EFFECTS=Object.freeze(['boost','guard']);
function startingSupportCard(id){return rules.supportCards.find(c=>c.id===id&&c.card&&STARTING_EFFECTS.includes(c.effect))||null;}
function startingSupports(s,apoios,now){
 if(!apoios||typeof apoios!=='object'||Array.isArray(apoios))return [];
 const given=[],unlocked=new Set(Array.isArray(s.seatSupports?.human)?s.seatSupports.human:packs.unlocked().map(card=>card.id));
 for(const id of ['blue','red'].flatMap(team=>[0,1,2,3,4].map(i=>team+'-'+i))){
  const card=startingSupportCard(apoios[id]),c=byId(s,id);
  if(!card||!c)continue;
  const team=c.team,human=rules.humans(s).includes(id),who=human&&rules.humans(s).length>1?placar.playerName(rules.humans(s).indexOf(id)+1,true)+' ('+c.name+')':c.name;
  if(human){
   if(!unlocked.has(card.id))continue;
   const slot=freeSupportSlot(s,team);
   if(slot<0)continue;
   s.supports[team][slot]={id:card.id,instanceId:'inicial-'+id,status:'ready',targetId:null,starting:true};
   record(s,'apoio inicial',card.name+': escolhido por '+who+' na seleção, já está na mão de apoios'+(rules.humanTeams(s).length>1?' da equipe '+(team==='blue'?'azul':'vermelha'):'')+'.',now);
  }else if(BOT_STARTING_EFFECTS.includes(card.effect)&&(!Array.isArray(s.seatSupports?.[id])||s.seatSupports[id].includes(card.id))){
   s.supportEffects.push({id:card.id,instanceId:'inicial-'+id,status:'armed',targetId:id,starting:true});
   record(s,'apoio inicial',c.name+' (bot) começa com '+card.name+' armado: '+(card.effect==='boost'?'+50 de dano no próximo ataque.':'bloqueia até 80 no próximo ataque recebido.'),now);
  }else continue;
  given.push({seat:id,id:card.id});
 }
 if(given.length)s.revision++;
 return given;
}
// v0.99.2 · Desafio Zeneerian (modo temporário): quem joga escolhe 5 personagens e controla os 5 na equipe azul; a equipe
// vermelha é só Zeneerian, com os valores da carta do autor (999 PV, Presence 100 em todos os oponentes, VEL 7). Sem
// Fragmentos Primordiais no monte: nenhum deus é invocado durante o desafio.
// v0.99.4 · Regra do autor para o desafio: quem joga fecha a série com 1 vitória sobre Zeneerian, e ele precisa de 3.
// Zeneerian não recupera vida na troca de rodada: volta com a vida com que terminou a rodada anterior.
const CHALLENGES=Object.freeze({zeneerian:Object.freeze({boss:GODS.zeneerian,size:5,wins:Object.freeze({blue:1,red:3}),keepBossHp:true})});
// v1.1.1 (regra do autor): o Casual fecha a série com 2 vitórias (melhor de 3); o Ranked continua com 3 (melhor de 5).
const SERIES_WINS=3,CASUAL_WINS=2;
function winsNeeded(s,team){return CHALLENGES[s?.desafio]?.wins?.[team]??(s?.fila==='ranked'?SERIES_WINS:CASUAL_WINS);}
function challengeBoss(s){const c=CHALLENGES[s?.desafio];return c?s.cards.find(x=>x.team==='red'&&x.art===c.boss)||null:null;}
// v1.0.0: com as coleções, um personagem pode se repetir quando a coleção de quem escolhe não tem outra opção (a seleção
// só repete em último caso). Penxy nunca se repete: a Assombração é única na partida.
const UNIQUE_ARTS=Object.freeze(['Penxy'].map(name=>roster.indexOf(name)).filter(i=>i>=0));
const repeatsUnique=list=>UNIQUE_ARTS.some(art=>list.filter(n=>n===art).length>1);
function challengeLineups(choice){
 const c=CHALLENGES[choice.desafio];
 if(!c||!(c.boss>=0))return null;
 const ok=n=>Number.isInteger(n)&&n>=0&&n<roster.length&&!GOD_ARTS.includes(n);
 if(!Array.isArray(choice.blue)||choice.blue.length!==c.size||repeatsUnique(choice.blue)||!choice.blue.every(ok))return null;
 if(!Array.isArray(choice.red)||choice.red.length!==1||choice.red[0]!==c.boss)return null;
 if(choice.player!=='blue-0')return null;
 return {blue:[...choice.blue],red:[c.boss]};
}
function start(s,now,choice){
 if(s.phase!=='ready'||!Number.isFinite(now))return false;
 let lineups=choice||s.lineups,draft=null;
 // Equipes vindas da tela de seleção: o jogador ocupa o lugar escolhido na equipe azul.
 const drafted=s.singlePlayer&&!!choice&&typeof choice==='object'&&!Array.isArray(choice)&&typeof choice.player==='string';
 const challenge=drafted&&choice.desafio!==undefined&&choice.desafio!==null;
 // O Ranked é conferido de novo na conta: sem os requisitos (1.200 troféus e 7 personagens), a série não começa.
 // v1.11.0: com duas pessoas (Multiplayer local) a série é sempre Casual, então o Ranked pedido não é conferido.
 if(drafted&&!challenge&&!choice.player2&&choice.fila==='ranked'&&conta()&&!conta().ranked().ok)return false;
 if(challenge){
  lineups=challengeLineups(choice);draft=choice.draft||null;
  if(!lineups)return false;
 }else if(drafted){
  // v0.81.0: player2 (opcional) é o segundo jogador local, na mesma equipe ou na adversária.
  if(choice.player2!==undefined&&choice.player2!==null&&(!/^(blue|red)-[0-3]$/.test(choice.player2)||choice.player2===choice.player))return false;
  if(!/^blue-[0-3]$/.test(choice.player)||!Array.isArray(choice.blue)||!Array.isArray(choice.red)||repeatsUnique([...choice.blue,...choice.red]))return false;
  lineups={blue:choice.blue,red:choice.red};draft=choice.draft||null;
 }else if(s.singlePlayer){
  if(!Number.isInteger(choice)||choice<0||choice>=roster.length)return false;
  if(MULTIPLAYER_ARTS.includes(choice))return false;
  const pool=roster.map((_,index)=>index).filter(index=>index!==choice&&!GOD_ARTS.includes(index)&&!MULTIPLAYER_ARTS.includes(index));
  const bots=Array.from({length:7},()=>{
   const index=Math.floor(Math.random()*pool.length);
   return pool.splice(index,1)[0];
  });
  lineups={blue:[choice,...bots.slice(0,3)],red:bots.slice(3)};
  s.playerId='blue-0';
 }
 const size=challenge?{blue:CHALLENGES[choice.desafio].size,red:1}:{blue:4,red:4};
 for(const team of ['blue','red'])if(!Array.isArray(lineups[team])||lineups[team].length!==size[team]||(!drafted&&new Set(lineups[team]).size!==size[team])||lineups[team].some(n=>!Number.isInteger(n)||n<0||n>=roster.length))return false;
 // v1.12.0: Dabby Edy só joga no Multiplayer local (duas pessoas, fora do desafio).
 if(!(drafted&&!challenge&&choice.player2)&&[...lineups.blue,...lineups.red].some(n=>MULTIPLAYER_ARTS.includes(n)))return false;
 if(challenge){
  // Os 5 personagens azuis são de quem joga: o painel acompanha o personagem da vez (seatFor).
  s.desafio=choice.desafio;s.playerId='blue-0';s.humans=lineups.blue.map((_,i)=>'blue-'+i);s.draft=draft?JSON.parse(JSON.stringify(draft)):null;
  s.fragments={void:0,blue:0,red:0,last:null};
 }else if(drafted){s.playerId=choice.player;s.humans=choice.player2?[choice.player,choice.player2]:[choice.player];s.draft=draft?JSON.parse(JSON.stringify(draft)):null;}
 else s.humans=s.playerId?[s.playerId]:[];
 // v1.11.0 · Multiplayer local (pedido do autor): com duas pessoas no aparelho (2 Jogadores Coop e VS), todos os
 // personagens ficam livres e a série é amistosa: sempre Casual, sem partida no placar (ninguém ganha nem perde troféus
 // ou pontos, e os bots não jogam séries de fundo por causa dela).
 s.local=!challenge&&s.humans.length>1;
 if(s.singlePlayer&&!challenge){
  const seats=['blue','red'].flatMap(team=>lineups[team].map((_,i)=>team+'-'+i)).filter(id=>!s.humans.includes(id));
  s.botProfiles=placar.draw(seats,Math.random,drafted?choice.botProfiles:undefined);
 }
 if(s.singlePlayer&&!s.local)s.leaderboardMatch=placar.matchId();
 else delete s.leaderboardMatch;
 // v1.0.0: fila da série (Casual ou Ranked; o desafio é Casual), experiência dos bots (qualidade das decisões da IA) e as
 // cartas de apoio de cada equipe e de cada lugar (coleções das contas).
 s.fila=drafted&&!challenge&&!s.local&&choice.fila==='ranked'?'ranked':'casual';
 s.botSkill=drafted&&choice.botSkill&&typeof choice.botSkill==='object'?{...choice.botSkill}:{};
 if(drafted&&choice.apoiosPorEquipe&&typeof choice.apoiosPorEquipe==='object')s.supportPools={blue:[...(choice.apoiosPorEquipe.blue||[])],red:[...(choice.apoiosPorEquipe.red||[])]};
 if(drafted&&choice.apoiosLiberados&&typeof choice.apoiosLiberados==='object')s.seatSupports=JSON.parse(JSON.stringify(choice.apoiosLiberados));
 // v1.7.0: personagens liberados do dono do deck de cada equipe (índices do baralho), para o Recruta.
 if(drafted&&choice.recrutaveis&&typeof choice.recrutaveis==='object'){
  s.recruitPools={};
  // v1.7.1: também por lugar (id da carta do bot), para o Recruta de cada bot.
  for(const key of Object.keys(choice.recrutaveis))if(/^(blue|red)(-\d+)?$/.test(key)&&Array.isArray(choice.recrutaveis[key]))s.recruitPools[key]=choice.recrutaveis[key].filter(i=>Number.isInteger(i)&&i>=0&&i<roster.length);
 }
 // v1.8.0: cartas ULTRA de cada lugar (o Modo ULTRA só vale com a carta). Sem a lista (testes, laboratório), vale para todos.
 if(drafted&&choice.ultras&&typeof choice.ultras==='object'){
  s.ultraCards={};
  for(const key of Object.keys(choice.ultras))if(/^(blue|red)-\d+$/.test(key)&&Array.isArray(choice.ultras[key]))s.ultraCards[key]=choice.ultras[key].filter(x=>typeof x==='string');
 }
 s.lineups={blue:[...lineups.blue],red:[...lineups.red]};s.startedAt=now;setupRound(s,now);dealDecks(s,now);beginTurn(s,now);
 if(s.draft?.bans?.length)record(s,'seleção','Banidos: '+s.draft.bans.map(b=>b.name).join(', ')+'.',now);
 record(s,'início',(challenge?'Série iniciada: os azuis vencem com '+winsNeeded(s,'blue')+' vitória e '+deck[lineups.red[0]].name+' precisa de '+winsNeeded(s,'red')+'. '+deck[lineups.red[0]].name+' não recupera vida entre as rodadas.':'Série iniciada: vence quem alcançar '+winsNeeded(s,'blue')+' pontos.')+(challenge?' Desafio: '+s.lineups.blue.map(i=>deck[i].name).join(', ')+' contra '+deck[lineups.red[0]].name+'.':s.humans.length>1?' Dois jogadores: '+s.humans.map((id,i)=>placar.playerName(i+1,true)+' com '+byId(s,id).name).join(' e ')+'.':''),now);
 if(s.local)record(s,'início','Multiplayer local: todos os personagens liberados. Partida amistosa: não vale troféus nem pontos.',now);
 // v1.5.0: sem apoio inicial vindo da seleção; as 3 cartas do deck já estão na mão (dealDecks), descarregadas.
 return true;
}
function inHaunt(s,c){return !!(c&&s.haunt&&(c.id===s.haunt.owner||c.id===s.haunt.target));}
function sameWorld(s,a,b){return !!(a&&b)&&inHaunt(s,a)===inHaunt(s,b);}
function markedTarget(s,c){
 return living(s).find(t=>sameWorld(s,c,t)&&t.status.some(e=>e.source===c.id&&e.type===c.skill));
}
function targetPrompt(s){
 if(s.phase!=='active')return null;
 for(const request of s.markRequests||[]){
  const source=byId(s,request.source),targets=markTargets(s,source,request.previous);
  if(targets.length)return {source,targets,kind:source.skill};
 }
 const source=byId(s,s.hauntPicker),targets=hauntChoices(s,source);
 if(source?.controller==='player'&&targets.length)return {source,targets,kind:'haunt'};
 return null;
}
function finishTurn(s,now){
 if(targetPrompt(s)){s.pendingTurn='advance';return;}
 advance(s,now);
}
function chooseTarget(s,sourceId,targetId,now){
 const prompt=targetPrompt(s);
 if(!Number.isFinite(now)||!prompt||prompt.source.id!==sourceId)return false;
 const target=prompt.targets.find(c=>c.id===targetId);
 if(!target)return false;
 if(prompt.kind==='haunt'){s.hauntPicker=null;bindHaunt(s,prompt.source,target,now);}
 else{s.markRequests=s.markRequests.filter(r=>r.source!==sourceId);applyMark(s,prompt.source,target,now);}
 s.revision++;
 while(s.markRequests.length&&!markTargets(s,byId(s,s.markRequests[0].source),s.markRequests[0].previous).length)s.markRequests.shift();
 if(!targetPrompt(s)){
  const pending=s.pendingTurn;s.pendingTurn=null;
  if(pending==='advance')advance(s,now);
  if(pending==='begin'||pending==='afterMark')beginTurn(s,now,pending==='afterMark');
 }
 return true;
}
function automaticTurn(s){
 const c=current(s);
 // v0.99.3: o Zeneerian não age na própria vez (a Presença atinge a cada turno corrido), então a vez dele passa sozinha.
 return !!(s.phase==='active'&&!s.blockedTurn&&c?.hp&&(c.skill==='book'||c.skill==='immune'||c.skill==='stone'&&markedTarget(s,c)));
}
function canAct(s,actor,id,controller){
 return s.phase==='active'&&!s.paused&&!rules.pendingSupportReward(s)&&!s.godChoice&&!targetPrompt(s)&&actor&&actor.id===id&&actor.hp>0&&
  !s.blockedTurn&&!automaticTurn(s)&&(!s.singlePlayer||actor.controller===controller);
}
function effectiveSpeed(c){return c.speed===null?null:Math.min(9,c.speed+(c.starSpeed||0))+(c.status.find(e=>e.type==='slow')?.speedDelta||0);}
function isCloaked(s,target){
 return target.skill==='aim'&&target.hp>0&&s.cards.some(c=>c.team===target.team&&c.id!==target.id&&c.hp>0);
}
function visibleTo(s,actor,target){return !isCloaked(s,target)||actor.skill==='immune'||effectiveSpeed(actor)<=effectiveSpeed(target);}
function attackCandidate(s,actorId,targetId,controller){
 const actor=current(s),target=byId(s,targetId);
 if(!canAct(s,actor,actorId,controller)||!target?.hp||target.team===actor.team||!sameWorld(s,actor,target))return null;
 if(actor.link&&actor.skill==='hypnosis')return null;
 // Linx has no printed base attack, but his sharpen skill is itself the attack. The Sheriff's Magnum is a d6 execution.
 if(actor.atk===null&&actor.skill!=='sharpen'&&actor.skill!=='duel')return null;
 // v0.77.0: o Mago só ataca com pelo menos 1 de mana (o ataque gasta essa mana).
 if(actor.role==='Mago'&&!(actor.mana>=1))return null;
 return target;
}
function attackTarget(s,actorId,targetId,controller){
 const target=attackCandidate(s,actorId,targetId,controller);
 return target&&visibleTo(s,current(s),target)?target:null;
}
function hauntChoices(s,actor){
 if(s.haunt||actor?.name!=='Penxy'||!actor.hp)return [];
 return living(s).filter(t=>t.team!==actor.team&&t.skill!=='immune'&&t.speed!==null&&visibleTo(s,actor,t));
}
function hauntTarget(s,actorId,targetId,controller){
 const actor=current(s);
 return canAct(s,actor,actorId,controller)?hauntChoices(s,actor).find(c=>c.id===targetId)||null:null;
}
function bindHaunt(s,actor,target,now){
 s.haunt={owner:actor.id,target:target.id};
 target.status.push({type:'slow',name:'Assombração',value:'−1 VEL',speedDelta:-1});s.revision++;
 record(s,'habilidade',actor.name+' levou '+target.name+' à outra dimensão (−1 VEL).',now);
 moveCollectors.get(s)?.haunts.push({owner:actor.id,target:target.id});
}
function enterHaunt(s,actorId,targetId,controller,now){
 const actor=current(s),target=hauntTarget(s,actorId,targetId,controller);
 if(!target||!Number.isFinite(now))return false;
 bindHaunt(s,actor,target,now);
 return true;
}
function leaveHaunt(s,now){
 if(!s.haunt)return false;
 const target=s.cards.find(c=>c.id===s.haunt.target);
 target.status=target.status.filter(status=>status.name!=='Assombração');
 s.haunt=null;s.revision++;record(s,'habilidade','Fim da Assombração.',now);
 return true;
}
const byId=(s,id)=>s.cards.find(c=>c.id===id);
const living=s=>s.cards.filter(c=>c.hp>0);
const die=()=>1+Math.floor(Math.random()*6);
function rollFace(s,c,score=face=>-face){
 const first=die();
 if(!s||!temporarySupport(s,c,'lucky'))return first;
 const second=die();
 return score(second)>score(first)?second:first;
}
function roll(s,c,now,n,score){
 const face=n??rollFace(s,c,score);
 record(s,'dado',c.name+' tirou '+face+' no d6.',now);return face;
}
function setStatus(c,type,source,name,turns,value){
 if(type==='burn'){
  const existing=c.status.find(e=>e.type===type&&e.source===source);
  if(existing){
   existing.segments||=[{turns:existing.turns,value:existing.value,firstAttack:!!existing.firstAttack}];
   existing.segments.push({turns,value,firstAttack:false});
   existing.turns+=turns;
   return existing;
  }
  const status={type,source,name,turns,value,segments:[{turns,value,firstAttack:false}]};
  c.status.push(status);
  return status;
 }
 c.status=c.status.filter(e=>e.type!==type||e.source!==source);
 const status={type,source,name,turns,value};
 c.status.push(status);
 return status;
}
function allyWith(s,c,skill){return living(s).find(a=>a!==c&&a.team===c.team&&a.skill===skill&&sameWorld(s,a,c));}
const GUITAR_DAMAGE=30,GUITAR_ATTACK_MULTIPLIER=.35;
function activeGuitar(s,target){
 return target.status.find(e=>{
  if(e.type!=='guitar')return false;
  const owner=byId(s,e.source);
  return owner?.hp&&owner.link===target.id&&sameWorld(s,owner,target)&&!immobile(s,owner);
 });
}
function guitarAttackMultiplier(s,actor,report=false){
 const guitar=activeGuitar(s,actor);
 if(report&&guitar)moveCollectors.get(s)?.guitarWeakening.push({source:guitar.source,target:actor.id});
 return guitar?GUITAR_ATTACK_MULTIPLIER:1;
}
function attackPower(s,c){
 const base=rules.attackPower(s,c);
 return base===null?null:Math.round((base+(c.starDamage||0)+(c.skill==='oni'&&c.lease?30:0)+lastChanceBonus(s,c))*guitarAttackMultiplier(s,c));
}
function wearLevel(hp){return hp>=180?1:hp>=100?2:3;}
function updateWear(c){
 if(c.skill==='wear'){const level=wearLevel(c.hp);c.speed=[7,4,2][level-1];c.atk=[300,190,70][level-1];}
}
function recordHeal(s,c,value,source){
 if(value>0)moveCollectors.get(s)?.heals.push({target:c.id,value,source:source?.id});
 if(value>0&&source)stat(s,source).healing+=value;
}
function heal(s,c,n,source){
 if(!c.hp)return;
 const before=c.hp;
 c.hp=Math.min(c.maxHp,c.hp+n);
 updateWear(c);
 recordHeal(s,c,c.hp-before,source);
}
function settleRound(s,now){
 if(s.phase!=='active')return true;
 const blue=living(s).some(c=>c.team==='blue'),red=living(s).some(c=>c.team==='red');
 if(blue&&red&&living(s).some(c=>c.speed!==null))return false;
 s.draw=blue===red;s.roundWinner=s.draw?null:(blue?'blue':'red');
 s.phase='round-end';
 s.hauntPicker=null;s.markRequests=[];s.pendingTurn=null;
 if(s.haunt)leaveHaunt(s,now);
 if(s.draw){record(s,'empate','Rodada empatada.',now);return true;}
 const team=s.roundWinner;s.score[team]++;record(s,'ponto','Ponto para '+team+'.',now);
 if(s.score[team]>=winsNeeded(s,team)){s.winner=team;s.endedAt=now;s.phase='finished';record(s,'fim','Série encerrada.',now);}
 return true;
}
function survivesFatal(s,c){
 // A fatal hit must defeat Sarck before Jumpscare can react.
 return c.skill!=='immune'&&c.skill!=='scare'&&(c.lease||allyWith(s,c,'immortal')||c.skill==='oni');
}
function eliminate(s,victim,source,now,expiry=false,fromDamage=false){
 if(!victim.hp)return;
 // Zédia (v0.88.0): imune a eliminação instantânea (Jumpscare, Devorador, Duelista...). Só cai por dano.
 if(victim.skill==='immortal'&&!fromDamage&&!expiry&&source!==victim){zediaImmune(s,victim,source,now);return;}
 if(!expiry&&survivesFatal(s,victim)){
  const zedia=allyWith(s,victim,'immortal');
  // VIVA!: o aliado ia ser eliminado e a Zédia não deixa (fica com 1 PV).
  if(zedia)moveCollectors.get(s)?.defenses.push({kind:'viva',source:zedia.id,target:victim.id,from:source?.id||null,damage:victim.hp});
  if(zedia)record(s,'VIVA',zedia.name+' salvou '+victim.name+': fica com 1 PV.',now);
  if(!victim.lease&&!zedia)victim.lease=s.turnNumber+(victim.skill==='oni'?4:2);
  victim.hp=1;return;
 }
 // v0.79.0: quando uma forma do Dashow Only cai e a outra tem vida na reserva, a outra assume o lugar e a troca acaba.
 if(victim.skill==='switch'&&!victim.switchLost&&victim.reserveHp>0){
  const fallen=victim.name;
  swapForm(victim);
  victim.switchLost=true;delete victim.reserveHp;delete victim.reserveForm;
  for(const e of victim.status)if(e.type==='guitar'){
   const owner=byId(s,e.source);
   if(owner?.link===victim.id)owner.link=null;
  }
  victim.status=victim.status.filter(e=>!['burn','stone','sleep','stun','hypnosis','book','guitar'].includes(e.type));
  moveCollectors.get(s)?.formFalls?.push({id:victim.id,fallen,entered:victim.name});
  record(s,'forma',fallen+' caiu: '+victim.name+' assume o lugar e perde a troca de forma.',now);
  return;
 }
 if(expiry&&victim.skill==='oni')moveCollectors.get(s)?.oniDeaths.push(victim.id);
 victim.hp=0;victim.link=null;
 // v1.12.0: com o Dabby fora, o alfinete dele sai do marcado.
 if(victim.skill==='vodu')for(const c of s.cards)c.status=c.status.filter(e=>!(e.type==='vodu'&&e.source===victim.id));
 // v1.12.0 · ficha do autor: "Sempre que o alvo marcado morrer, poderá escolher um novo oponente" (por qualquer golpe):
 // o alfinete solta aqui e o Dabby escolhe depois do registro da queda.
 const pins=victim.status.filter(e=>e.type==='vodu');
 victim.status=victim.status.filter(e=>e.type!=='vodu');
 stat(s,victim).falls++;if(source&&source!==victim&&source.team!==victim.team)stat(s,source).kills++;
 if(inHaunt(s,victim)){
  const winner=victim.id===s.haunt.target?byId(s,s.haunt.owner):null;
  leaveHaunt(s,now);
  if(winner?.hp)s.hauntPicker=winner.id;
 }
 for(const c of living(s)){
  if(c.link===victim.id){
   c.link=null;
   if(c.skill==='hunt')requestMark(s,c,now);
  }
  if(c.skill==='soul'){
   const life=40, attack=SOUL_ATTACK;   // v0.78.0: +5 de ataque por alma (antes +15)
   c.souls++;
   c.maxHp+=life;
   c.atk+=attack;
   heal(s,c,life,c);
   moveCollectors.get(s)?.soulsGained.push({id:c.id,eliminatedId:victim.id,total:c.souls,life,attack});
  }
  c.status=c.status.filter(e=>!(e.source===victim.id&&['stone','guitar','hypnosis','book'].includes(e.type)));
 }
 record(s,'eliminação',victim.name+' foi eliminado.',now);
 for(const pin of pins){const dabby=byId(s,pin.source);if(dabby?.hp&&s.phase==='active')requestMark(s,dabby,now,victim);}
 for(const ally of living(s).filter(c=>c.team===victim.team&&temporarySupport(s,c,'brisa'))){
  const before=ally.hp;
  heal(s,ally,30,byId(s,temporarySupport(s,ally,'brisa').sourceId));
  if(ally.hp>before)record(s,'apoio','Brisa · '+ally.name+' recuperou '+(ally.hp-before)+' PV.',now);
 }
 s.supportEffects=s.supportEffects.filter(e=>!e.roundScoped||e.targetId!==victim.id);
 // A queda libera os fragmentos enquanto houver outro deus disponível.
 if(victim.god&&s.god?.id===victim.id){
  const returned=endInvocation(s);
  moveCollectors.get(s)?.godFalls?.push({id:victim.id,name:victim.name});
  if(returned)record(s,'fragmento','Os 3 Fragmentos Primordiais voltaram ao monte.',now);
 }
 // Devorador (Endrik): o tubarão vai atrás de quem o derrotou; com 1 ou 2 no d6, devora. v0.99.6: a arena recebe o dado e
 // quem caiu para mostrar o efeito do autor (o dado 3D com o mesmo número e a bocarra fechando sobre o oponente).
 if(victim.skill==='shark'&&source?.hp&&source.team!==victim.team&&source.skill!=='immune'){
  const face=roll(s,victim,now),attempt=face<=2;
  const damage=attempt?instantEliminate(s,source,victim,now):0;
  moveCollectors.get(s)?.sharks.push({endrik:victim.id,killer:source.id,face,attempt,devoured:!source.hp,damage});
 }
}
function zediaImmune(s,victim,source,now){
 moveCollectors.get(s)?.defenses.push({kind:'zediaImmune',source:source?.id||null,target:victim.id});
 record(s,'Imune',victim.name+' é imune a eliminação instantânea'+(source?' ('+source.name+')':'')+'.',now);
}
// Capture resolved recipients only for the action being presented, including area and end-of-turn damage.
const moveCollectors=new WeakMap();
function resolveHits(s,action){
 const move={defenses:[],marks:[],vodu:[],hits:[],heals:[],soulsGained:[],oniDeaths:[],formFalls:[],godFalls:[],presence:[],sharks:[],haunts:[],series:[],guitarWeakening:[],kicks:[],wakes:[],stunTicks:[],postures:[],charged:[],ultras:[],ultraGains:[]};moveCollectors.set(s,move);
 try{return {result:action(),...move};}finally{moveCollectors.delete(s);}
}
function recipient(s,target){
 return (target.skill!=='immune'&&living(s).find(c=>c.skill==='protect'&&c.link===target.id&&sameWorld(s,c,target)&&!immobile(s,c)))||target;
}
function katanaDamage(face,baseAtk){const base=Number.isFinite(baseAtk)&&baseAtk>9?baseAtk:deck[roster.indexOf("Nully")].baseAtk;return base*face;}
// Roll before playback so the katana animation and the impact share one result.
function prepareKatana(s,actor,target){
 if(actor.skill!=='katana'||target.skill==='immune')return null;
 const face=rollFace(s,actor,n=>n),victim=recipient(s,target);
 return {face,recipient:victim.id,brutal:face===6&&victim.role!=='Tank'&&!survivesFatal(s,victim)};
}
function finishStrike(s,recipients,now){
 for(const id of recipients){
  const c=byId(s,id);
  if(c.skill==='book'&&c.hp){
   const event=[...(moveCollectors.get(s)?.hits||[])].reverse().find(hit=>hit.recipient===id);
   if(s.lastStrike.includes(id)){if(event)event.bookBackfire=true;eliminate(s,c,c,now);}
   else if(event)event.bookWarn=true;
  }
 }
 s.lastStrike=[...recipients];
}
function instantEliminate(s,victim,source,now){
 if(victim.role==='Tank')return hit(s,source,victim,victim.hp,now,{execution:true,direct:true,react:false});
 eliminate(s,victim,source,now);
 return 0;
}
function hit(s,source,target,amount,now,{basic=false,execution=false,direct=false,react=true,burn=false,guitar=false,attackMultiplier,hypnosis=false,presence=false,stoneExecution=false,bookExecution=false,strike,followUp=false}={}){
 if(!target.hp)return 0;
 // Presença do Zeneerian (I'm God): ignora as habilidades dos outros, então não há proteção do Z-Zus nem Retaguarda.
 const victim=presence||direct||hypnosis?target:recipient(s,target);
 if(execution&&victim.skill==='immortal'){zediaImmune(s,victim,source,now);return 0;}
 if(!presence&&victim.skill==='rearguard'&&source?.role==='Assassin'&&(basic||execution)){
  moveCollectors.get(s)?.defenses.push({kind:'rearguard',source:source.id,target:victim.id,damage:amount});
  record(s,'Retaguarda',victim.name+' anulou o ataque de '+source.name+'.',now);
  return 0;
 }
 const before=victim.hp,form=victim.secondForm;
 // A hipnose do Barn é dano fixo: não sofre redução de dano.
 const reduction=hypnosis||presence||victim.ultra||victim.skill==='armor'&&!basic?0:profileOf(victim).damageReduction||0;
 const tankResists=execution&&victim.role==='Tank';
 let damage=execution?(tankResists?Math.min(before,Math.round(victim.maxHp*0.30)):before):Math.max(0,amount);
 if(tankResists)record(s,'resistência do Tank','A execução contra '+victim.name+' virou '+damage+' PV de dano (30% da vida máxima).',now);
 if(basic){
  const strike={...source,atk:amount+(followUp?0:source.starDamage||0)+(source.skill==='oni'&&source.lease?30:0)+(followUp?0:lastChanceBonus(s,source))};
  // v1.12.0: no Dabby o golpe não para na vida que resta: o VODU divide o dano inteiro (80% vão para o marcado).
  damage=rules.resolveDamage(s,strike,reduction||victim.skill==='vodu'?{...victim,hp:Infinity}:victim,attackMultiplier??guitarAttackMultiplier(s,source)).damage;
 }
 const incoming=damage;
 if(!execution&&reduction)damage=Math.round(damage*(100-Math.round(reduction*100))/100);
 // v1.12.0 · VODU do Dabby Edy (ficha do autor): 80% de todo o dano que ele recebe vai para o oponente marcado pelo
 // alfinete; ele sofre o resto. Sem marcado vivo, leva tudo. Execuções e a Presença do Zeneerian não passam pela linha.
 const pin=!execution&&!presence&&damage>0&&victim.skill==='vodu'?markedTarget(s,victim):null;
 const pinned=pin?Math.round(damage*(profileOf(victim).redirect??0.8)):0,total=damage;
 if(pinned)damage-=pinned;
 if(damage>=before)eliminate(s,victim,source,now,false,!execution);
 else victim.hp-=damage;
 const lost=form!==victim.secondForm?before:before-victim.hp;
 if(lost>0){stat(s,victim).taken+=lost;if(source&&source.team!==victim.team)stat(s,source).damage+=lost;}
 if(lost>0&&victim.ultra)ultraGrowth(s,victim,now);
 if(damage>0)strike?.add(victim.id);
 const event={target:target.id,recipient:victim.id,damage:lost,source:source?.id,burn};
 if(guitar)event.guitar=true;
 if(hypnosis)event.hypnosis=true;
 if(tankResists)event.tankResists=true;
 if(presence)event.presence=true;
 if(victim.skill==='oni'&&damage>=before&&victim.hp===1&&victim.lease)event.oniBlocked=true;
 if(stoneExecution)event.stoneExecution=true;
 if(bookExecution)event.bookExecution=true;
 if(victim.skill==='armor'&&incoming>damage)event.armorBlocked=incoming-damage;
 moveCollectors.get(s)?.hits.push(event);
 updateWear(victim);
 if(pinned)event.vodu=voduRedirect(s,victim,pin,pinned,total,source,now);
 if(react&&damage>0&&source?.team!==victim.team&&source?.hp&&source.skill!=='immune'){
  if(victim.skill==='scare'&&lost>0&&victim.hp){event.reaction='jumpscare';instantEliminate(s,source,victim,now);event.shattered=!source.hp;}
  if(victim.skill==='fire'&&basic){
   event.reaction='revide';setStatus(source,'burn',victim.id,'Queimadura',3,35).start=s.turnNumber;
  }
 }
 return lost;
}
// O marcado sofre a parte redirecionada direto (sem escudo, esquiva ou reação); se cair, o alfinete volta para o Dabby e,
// na hora, ele escolhe um novo oponente (requestMark: quem joga escolhe na tela; o bot, o de mais vida).
function voduRedirect(s,dabby,mark,amount,total,source,now){
 const before=mark.hp,entry={source:dabby.id,target:mark.id,from:source?.id||null,total,damage:0,suffered:total-amount,defeated:false};
 moveCollectors.get(s)?.vodu.push(entry);
 record(s,'VODU',dabby.name+' redirecionou '+amount+' de dano para '+mark.name+'.',now);
 // A queda pelo alfinete passa pelo eliminate: lá o alfinete solta e o Dabby escolhe um novo oponente.
 if(amount>=before)eliminate(s,mark,dabby,now,false,true);
 else mark.hp-=amount;
 const lost=Math.max(0,before-mark.hp);
 if(lost>0){stat(s,mark).taken+=lost;if(mark.team!==dabby.team)stat(s,dabby).damage+=lost;}
 if(lost>0&&mark.ultra)ultraGrowth(s,mark,now);
 updateWear(mark);
 entry.damage=lost;entry.defeated=!mark.hp;
 return {target:mark.id,damage:lost};
}
function tickEffects(s,now){
 for(const c of living(s)){
  if(c.reserveHp!==undefined)c.reserveHp=Math.min(c.reserveForm?.maxHp??c.maxHp,c.reserveHp+15);
  for(const e of [...c.status]){
   if(!c.hp)break;
   const source=byId(s,e.source);
   if(source?.hp&&!sameWorld(s,source,c))continue;
   if(e.start!==s.turnNumber&&(e.type==='guitar'&&activeGuitar(s,c)===e||e.type==='burn')){
    const segment=e.type==='burn'?(e.segments?.[0]||e):e;
    const strike=segment.firstAttack?new Set():null;
    hit(s,source,c,segment.firstAttack?(segment.attackBase??segment.value):segment.value,now,{
     burn:e.type==='burn',guitar:e.type==='guitar',basic:!!segment.firstAttack,attackMultiplier:segment.attackMultiplier,strike
    });
    if(strike)finishStrike(s,strike,now);
    segment.firstAttack=false;e.firstAttack=false;
    if(e.type==='burn'&&e.segments?.length){
     if(--segment.turns<=0)e.segments.shift();
     if(e.segments.length)e.value=e.segments[0].value;
    }
   }
   if(Number.isInteger(e.turns)&&e.start!==s.turnNumber&&--e.turns===0)c.status=c.status.filter(x=>x!==e);
  }
  if(c.hp&&c.lease&&s.turnNumber>=c.lease){delete c.lease;if(!allyWith(s,c,'immortal'))eliminate(s,c,null,now,true);}
 }
}
// Modo de 2 jogadores: o assento ativo (s.playerId) é a pessoa da vez; na vez de um bot, a pessoa da equipe dele
// (com as duas na mesma equipe, fica a última que jogou). A mão de apoios mostrada é a da equipe do assento ativo.
function seatFor(s,c){
 const people=rules.humans(s);if(people.length<2||!c)return;
 if(people.includes(c.id)){s.playerId=c.id;return;}
 const mates=people.filter(id=>id.startsWith(c.team+'-'));if(mates.length===1)s.playerId=mates[0];
}
function seatNumber(s,id){const i=rules.humans(s).indexOf(id);return i<0?0:i+1;}
function beginTurn(s,now,skipMark=false){
 let c=current(s);s.blockedTurn='';seatFor(s,c);
 if(settleRound(s,now))return;
 if(!c.hp){advance(s,now);return;}
 if(s.hauntPicker){
  const owner=byId(s,s.hauntPicker),targets=hauntChoices(s,owner);
  if(!targets.length)s.hauntPicker=null;
  else if(owner.controller!=='player'){
   s.hauntPicker=null;bindHaunt(s,owner,targets.sort((a,b)=>a.hp-b.hp||a.slot-b.slot)[0],now);
  }
 }
 if(targetPrompt(s)){s.pendingTurn='begin';return;}
 if(c.skill==='hunt'&&!c.link)requestMark(s,c,now);
 if(!skipMark&&(c.skill==='book'||c.skill==='vodu')&&!markedTarget(s,c)&&!immobile(s,c)){
  requestMark(s,c,now);
  if(targetPrompt(s)){s.pendingTurn='afterMark';return;}
 }
 // Soninho da Rayyb (v1.4.0, referência do autor): na vez do adormecido, o d6 rola; com 1 ou 2 ele acorda e joga, senão perde a vez.
 const sleep=c.status.find(e=>e.type==='sleep'&&(!byId(s,e.source)?.hp||sameWorld(s,c,byId(s,e.source))));
 if(sleep){
  const face=roll(s,c,now),woke=face<=2;
  if(woke)c.status=c.status.filter(e=>e!==sleep);
  record(s,'controle',c.name+(woke?' acordou com '+face+' no d6.':' continua dormindo ('+face+' no d6).'),now);
  moveCollectors.get(s)?.wakes.push({id:c.id,face,woke});
 }
 // Voadora: atordoado, o alvo perde a vez enquanto o stun durar. v1.7.0 (pedido do autor): a duração conta turnos
 // corridos (stunTicks, a cada vez que a fila anda), não as vezes do próprio alvo.
 const stun=c.status.find(e=>e.type==='stun'&&Number.isInteger(e.ownTurns)&&(!byId(s,e.source)?.hp||sameWorld(s,c,byId(s,e.source))));
 if(stun){
  s.blockedTurn=stun.name+' · faltam '+stun.ownTurns+(stun.ownTurns===1?' turno corrido':' turnos corridos');
  record(s,'controle',c.name+' · '+s.blockedTurn,now);return;
 }
 const blocked=c.status.find(e=>IMMOBILE.includes(e.type)&&(!byId(s,e.source)?.hp||sameWorld(s,c,byId(s,e.source)))&&!(e.type==='hypnosis'&&immobile(s,byId(s,e.source))));
 if(blocked){s.blockedTurn=blocked.name;record(s,'controle',c.name+' · '+blocked.name,now);return;}
 hypnosisDamage(s,c,now);
 if(s.phase==='active'&&c.name==='Penxy'&&!s.haunt&&hauntChoices(s,c).length){
  if(c.controller==='player')s.hauntPicker=c.id;
  else if(c.controller==='bot')bindHaunt(s,c,hauntChoices(s,c).sort((a,b)=>a.hp-b.hp||a.slot-b.slot)[0],now);
 }
}
// Hipnose do Barn (v0.87.0, referência do autor): no começo de cada vez do Barn, o oponente hipnotizado
// sofre dano fixo igual ao ataque impresso dele (160 · Hypnosis). Barn imobilizado não mantém a hipnose ativa.
// v1.7.0: cada turno corrido tira 1 do atordoamento da Voadora (o turno da própria Voadora não conta). Com 3, o stun
// cobre os 3 turnos corridos seguintes; quem tiver a vez nesse meio perde a vez.
function stunTicks(s){
 for(const c of s.cards){
  const stun=c.hp&&c.status.find(e=>e.type==='stun'&&Number.isInteger(e.ownTurns));
  if(!stun||stun.start===s.turnNumber)continue;
  stun.ownTurns=Math.max(0,stun.ownTurns-1);
  if(!stun.ownTurns)c.status=c.status.filter(e=>e!==stun);
  moveCollectors.get(s)?.stunTicks.push({id:c.id,left:stun.ownTurns});
 }
}
function hypnosisDamage(s,c,now){
 if(c.skill!=='hypnosis'||!c.link||!c.hp||immobile(s,c))return;
 const t=byId(s,c.link);
 if(!t?.hp||!sameWorld(s,c,t)||!t.status.some(e=>e.type==='hypnosis'&&e.source===c.id))return;
 const dealt=hit(s,c,t,c.baseAtk,now,{react:false,hypnosis:true});
 record(s,'hipnose',c.name+' · '+t.name+' hipnotizado sofre '+dealt+' de dano.',now);
 if(!t.hp)settleRound(s,now);
}
// Afiação 5 do Linix (v0.78.0: 35% → 45% da vida máxima do alvo).
const sharpenFraction=0.45;
const DESTROYER_TRIBUTE=Object.freeze({faces:2,bonus:15});
function prepareCombo(actor,target,s){
 if(actor.skill!=='combo'||target.skill==='immune')return null;
 const faces=[],seen=new Set();
 while(true){
  const face=rollFace(s,actor,n=>Number(!seen.has(n)));faces.push(face);
  if(seen.has(face))return faces;
  seen.add(face);
 }
}
function airNeighbors(s,actor,target){
 const line=living(s).filter(c=>c.team===target.team&&sameWorld(s,actor,c)).sort((a,b)=>a.slot-b.slot);
 return [line.filter(c=>c.slot<target.slot).at(-1),line.find(c=>c.slot>target.slot)]
  .filter(c=>c&&c.skill!=='immune'&&visibleTo(s,actor,c));
}
// v0.99.3: o Zeneerian também tem o Parry (o escudo 5.5 da carta): no d6, de 1 a 5 bloqueia.
// Postura (v1.4.1, regra do autor): o Fighter dá no máximo 3 Parry seguidos. No golpe seguinte a postura quebra: ele não
// rola o d6 e sofre o golpe; a sequência zera e, a partir do próximo golpe, volta a tentar o Parry. Um Parry que falha no
// d6 também zera a sequência. A contagem vale para a rodada (as cartas voltam novas na rodada seguinte).
const PARRY_STREAK=3;
function fighterParries(s,actor,target,now,strikeIndex){
 const defender=recipient(s,target),limit=Number(profileOf(defender).cardBadge);
 if(actor.role==='Destroyer'||defender.role!=='Fighter'&&defender.skill!=='immune'||!limit||immobile(s,defender))return false;
 const fighter=defender.role==='Fighter';
 if(fighter&&(defender.parryStreak||0)>=PARRY_STREAK){
  defender.parryStreak=0;
  moveCollectors.get(s)?.postures.push({source:actor.id,target:defender.id,aimedAt:target.id,strikeIndex});
  record(s,'parry',defender.name+' quebrou a postura depois de '+PARRY_STREAK+' Parry seguidos e sofre o golpe de '+actor.name+'.',now);
  return false;
 }
 const face=roll(s,defender,now);
 if(face>limit){if(fighter)defender.parryStreak=0;return false;}
 if(fighter)defender.parryStreak=(defender.parryStreak||0)+1;
 moveCollectors.get(s)?.defenses.push({kind:'parry',source:actor.id,target:defender.id,aimedAt:target.id,strikeIndex});
 record(s,'parry',defender.name+' bloqueou o ataque de '+actor.name+' com Parry ('+face+' de 1–'+limit+').',now);
 return true;
}
function assassinDodges(s,actor,target,now,strikeIndex){
 const defender=recipient(s,target);
 // O Sheriff usa o Duelista no lugar da esquiva do Assassin.
 if(defender.skill==='duel'||defender.role!=='Assassin'||actor.role==='Mago'||actor.speed===null||defender.speed===null||immobile(s,defender))return false;
 const gap=effectiveSpeed(defender)-effectiveSpeed(actor);
 if(gap<=0)return false;
 const face=gap<6?roll(s,defender,now):null;
 if(face!==null&&face>gap)return false;
 record(s,'esquiva',defender.name+' esquivou de '+actor.name+' · vantagem de '+gap+' VEL'+(face===null?' (automática).':' (d6: '+face+').'),now);
 moveCollectors.get(s)?.defenses.push({kind:'dodge',source:actor.id,target:defender.id,aimedAt:target.id,strikeIndex,face,gap});
 return true;
}
// Sheriff (v0.72.0): os dados são rolados antes da animação, para o efeito mostrar a mesma face que decide a regra.
function prepareMagnum(actor,s){return actor?.skill==='duel'?{face:rollFace(s,actor)}:null;}
function prepareDuel(actor,target,s){return target?.skill==='duel'&&actor&&actor.skill!=='immune'&&actor.team!==target.team?{face:rollFace(s,actor)}:null;}
// Duelista: quem ataca o Sheriff (ataque básico, Chute ou Cardume) rola o d6. Com 4, 5 ou 6 o Sheriff saca primeiro
// e elimina o atacante, e o ataque não acontece; com 1, 2 ou 3 o ataque segue normalmente.
function duelDraw(s,actor,target,now,planned){
 if(target?.skill!=='duel'||!actor||actor.skill==='immune'||actor.team===target.team)return null;
 const face=roll(s,actor,now,planned?.face),drawn=face>=4;
 moveCollectors.get(s)?.defenses.push({kind:'duel',source:actor.id,target:target.id,face,drawn});
 if(drawn){record(s,'Duelista',target.name+' sacou primeiro: '+actor.name+' tirou '+face+'.',now);}
 else record(s,'Duelista',actor.name+' tirou '+face+' e acertou o Sheriff.',now);
 const damage=drawn?instantEliminate(s,actor,target,now):0;
 return {dado:face,drawn,damage,eliminou:drawn&&!actor.hp};
}
// Uma ação pode ter vários golpes no mesmo alvo. Cada defesa e reação é resolvida no próprio golpe.
function strikeSeries(s,actor,target,amount,count,now,{faces}={}){
 const strikes=[],recipients=new Set(),form=target.secondForm,attackerForm=actor.secondForm;
 let connected=false,repeat=null;
 for(let i=0;i<count&&actor.hp&&target.hp&&target.secondForm===form&&actor.secondForm===attackerForm;i++){
  if(faces)roll(s,actor,now,faces[i]);
  const defender=recipient(s,target);
  const dodged=assassinDodges(s,actor,target,now,i);
  const parried=!dodged&&fighterParries(s,actor,target,now,i);
  const damage=dodged||parried?0:hit(s,actor,target,amount,now,{basic:true,strike:recipients,followUp:connected});
  if(!dodged&&!parried)connected=true;
  strikes.push({recipient:defender.id,damage,dodged,parried});
 }
 if(faces&&strikes.length===count&&actor.hp&&target.hp&&target.secondForm===form){
  repeat=roll(s,actor,now,faces[count]);
 }
 if(faces)record(s,'combo',strikes.length+' soco(s) · '+(repeat===null?'sequência encerrada.':'dado '+repeat+' repetido.'),now);
 finishStrike(s,recipients,now);
 const result={strikes,repeat};
 moveCollectors.get(s)?.series.push(result);
 return result;
}
function describeStrikes(series){
 return series.strikes.map(blow=>blow.dodged?'esquiva':blow.parried?'Parry':blow.damage+' PV').join(' / ');
}
function attackSeries(s,actor,target,now,combo){
 const faces=actor.skill==='combo'&&target.skill!=='immune'?combo||prepareCombo(actor,target,s):null;
 const count=faces?faces.length-1:actor.skill==='combo'?1:actor.hits;
 const series=strikeSeries(s,actor,target,actor.baseAtk,count,now,{faces});
 const damage=series.strikes.reduce((total,blow)=>total+(blow.recipient===target.id?blow.damage:0),0);
 const dodged=series.strikes.every(blow=>blow.dodged);
 const parried=!dodged&&series.strikes.every(blow=>blow.dodged||blow.parried);
 const defeated=!target.hp,attackerDefeated=!actor.hp;
 s.last=actor.id;s.revision++;
 record(s,'ataque',actor.name+' → '+target.name+' · '+describeStrikes(series)+'.',now);
 if(!settleRound(s,now))finishTurn(s,now);
 return {actor:actor.id,target:target.id,damage,dodged,parried,defeated,attackerDefeated,series,rayvilin:null,magnum:null,fury:null,roundWinner:s.roundWinner,winner:s.winner};
}
function attack(s,actorId,targetId,now,controller='player',katana,combo,stoneRoll,mana=0,magnum=null,duel=null){
 const actor=current(s),target=attackTarget(s,actorId,targetId,controller);
 if(!target||!Number.isFinite(now))return null;
 // Mago: o ataque gasta 1 de mana; cada mana adicional dá +10% (2 de mana = +10%, 3 = +20%).
 if(actor.role==='Mago'&&mana<1)mana=1;
 if(!Number.isInteger(mana)||mana<0||mana>(actor.mana??0))return null;
 s.waitTurns=0;
 const bonus=actor.role==='Mago'?mana-1:mana;
 if(mana){actor.mana-=mana;record(s,'mana',actor.name+' gastou '+mana+' de mana'+(bonus?' (+'+bonus*10+'%)':'')+'.',now);}
 const drawn=duelDraw(s,actor,target,now,duel);
 if(drawn?.drawn){
  s.last=actor.id;s.revision++;
  record(s,'ataque',actor.name+' → '+target.name+' · Duelista.',now);
  if(!settleRound(s,now))advance(s,now);
  return {actor:actor.id,target:target.id,damage:0,dodged:false,parried:false,defeated:false,duel:{dado:drawn.dado,eliminou:drawn.eliminou,damage:drawn.damage},attackerDefeated:!actor.hp,roundWinner:s.roundWinner,winner:s.winner};
 }
 // Presença (Zeneerian, v0.88.0): o ataque atinge todos os oponentes de uma vez, sem esquiva e sem Parry.
 if(actor.skill==='immune')return presenceAttack(s,actor,target,now);
 if(actor.skill==='guitar'&&actor.link)unlink(s,actor);
 const attackMultiplier=guitarAttackMultiplier(s,actor,true);
 const hunted=actor.skill==='hunt'&&target.skill!=='immune'&&actor.link===target.id;
 if(actor.skill==='combo'||actor.hits>1&&actor.skill!=='fire'&&!hunted)return attackSeries(s,actor,target,now,combo);
 const neighbors=actor.skill==='air'?airNeighbors(s,actor,target):[];
 const before=target.hp,strike=new Set();
 const dodged=assassinDodges(s,actor,target,now);
 const parried=fighterParries(s,actor,target,now);
 const missed=dodged||parried;
 let total=actor.skill==='zuri'?90:actor.atk;
 if(bonus)total=Math.round(total*(10+bonus)/10);
 const immune=target.skill==='immune';
 let execute=false,magnumShot=null;
 // I Magnum: 1, 2 ou 3 elimina o alvo na hora; 4, 5 ou 6 erra.
 if(!missed&&actor.skill==='duel'){
  const face=roll(s,actor,now,magnum?.face);
  magnumShot={dado:face,eliminou:false};
  if(face<=3&&!immune){total=target.hp;execute=true;}
  else total=0;
 }
 if(!missed&&!immune&&actor.skill==='katana'){
  // v0.99.5 · Corte Preciso pela referência do autor (efeitos do Nully): de 1 a 5, 50 × o dado (50 a 250); com 6, executa.
  const n=roll(s,actor,now,katana?.face,n=>n);execute=n===6;total=execute?target.hp:katanaDamage(n,actor.baseAtk);
 }
 if(!immune&&actor.skill==='sharpen')total=Math.round(target.maxHp*sharpenFraction);
 if(hunted)total=deck[actor.art].huntDamage;
 // Tributo dos Destroyers (v0.78.0): ao atacar, rola um d6; com 1 ou 2, o golpe causa +15 de dano.
 let fury=null;
 if(!missed&&!immune&&!execute&&actor.role==='Destroyer'&&total>0){
  const face=roll(s,actor,now);fury={dado:face,bonus:face<=DESTROYER_TRIBUTE.faces?DESTROYER_TRIBUTE.bonus:0};
  if(fury.bonus){total+=fury.bonus;record(s,'tributo',actor.name+' tirou '+face+': +'+fury.bonus+' de dano pelo tributo de Destroyer.',now);}
 }
 const fireDamage=Math.round(Math.round(actor.baseAtk*(10+bonus)/10)*attackMultiplier);
 if(!missed&&actor.skill==='fire'&&!immune){
  const burnStatus=setStatus(target,'burn',actor.id,'Queimadura',6,fireDamage);
  burnStatus.start=s.turnNumber;
  const segment=burnStatus.segments?.at(-1)||burnStatus;
  segment.firstAttack=true;
  segment.attackBase=Math.round(actor.baseAtk*(10+bonus)/10);
  segment.attackMultiplier=attackMultiplier;
 }
 else if(!missed&&total>0)hit(s,actor,target,total,now,{basic:!execute,execution:execute,strike});
 let rayvilin=null;
 if(!missed&&actor.skill==='stone'&&actor.hp){
  const mark=requestMark(s,actor,now);
  if(mark)rayvilin={dado:mark.dado,petrificado:mark.dado<=3};
 }
 if(actor.skill==='air'){
  for(const other of neighbors)if(!assassinDodges(s,actor,other,now)&&!fighterParries(s,actor,other,now))hit(s,actor,other,deck[actor.art].areaDamage,now,{basic:true,strike});
 }else if(actor.skill==='electric'){
  const line=living(s).filter(c=>c.team===target.team&&sameWorld(s,actor,c)).sort((a,b)=>a.slot-b.slot);
  for(const other of line)if(other!==target&&other.skill!=='immune'&&visibleTo(s,actor,other)&&!assassinDodges(s,actor,other,now)&&!fighterParries(s,actor,other,now))hit(s,actor,other,actor.atk,now,{basic:true,strike});
 }
 const fireball=!missed&&actor.skill==='fire'&&!immune;
 if(!fireball)finishStrike(s,strike,now);
 s.last=actor.id;s.revision++;
 const damage=Math.max(0,before-target.hp);
 if(magnumShot)magnumShot.eliminou=!target.hp;
 const outcome=magnumShot&&!magnumShot.eliminou&&!damage&&!dodged&&!parried?'Magnum '+(magnumShot.dado>=4?'errou':'sem efeito')+' ('+magnumShot.dado+').':parried&&!damage?'Parry.':dodged?'Esquiva.':fireball?'Queimadura: 6 pulsos de '+fireDamage+'.':damage+' PV.';
 record(s,'ataque',actor.name+' → '+target.name+' · '+outcome,now);
 if(!settleRound(s,now))finishTurn(s,now);
 return {actor:actor.id,target:target.id,damage,dodged,parried:parried&&!damage,defeated:!target.hp,rayvilin,magnum:magnumShot,fury,roundWinner:s.roundWinner,winner:s.winner};
}
const PRESENCE_IGNORES=Object.freeze(['scare','fire','rearguard','armor','duel','protect','shark']);
// v0.99.3 · Zeneerian, pela carta do autor: a Presença é o próprio ataque e não depende da vez dele. A cada turno corrido
// (cada vez que a fila avança), todos os oponentes vivos sofrem o ataque (100), sem esquiva e sem Parry. Tributos da carta:
// Parry (escudo 5.5, em fighterParries), esquiva de Assassin (espiral, em assassinDodges) e ataque crítico (coração na mira,
// o tributo de Destroyer: com 1 ou 2 no d6, o pulso causa +15 em cada oponente).
function presencePulse(s,now){
 for(const god of living(s).filter(c=>c.skill==='immune'&&!immobile(s,c))){
  const foes=living(s).filter(c=>c.team!==god.team&&sameWorld(s,god,c)).sort((a,b)=>a.slot-b.slot);
  let total=attackPower(s,god);
  if(!foes.length||!(total>0))continue;
  const face=roll(s,god,now),critical={dado:face,bonus:face<=DESTROYER_TRIBUTE.faces?DESTROYER_TRIBUTE.bonus:0};
  if(critical.bonus){total+=critical.bonus;record(s,'tributo',god.name+' tirou '+face+': ataque crítico, +'+critical.bonus+' em cada oponente.',now);}
  const strike=new Set(),dealt=[];
  for(const foe of foes){
   if(!foe.hp)continue;
   const lost=hit(s,god,foe,total,now,{presence:true,strike});dealt.push({id:foe.id,damage:lost,defeated:!foe.hp});
   if(PRESENCE_IGNORES.includes(foe.skill)&&(foe.skill!=='shark'||!foe.hp)&&(foe.skill!=='protect'||foe.link))
    moveCollectors.get(s)?.defenses.push({kind:'ignored',source:foe.id,target:god.id,name:deck[foe.art].title});
  }
  // Um apoio de reforço armado no Zeneerian vale para o próximo pulso inteiro e é gasto uma vez.
  const boost=[...Object.values(s.supports).flat(),...s.supportEffects].find(slot=>slot?.status==='armed'&&slot.targetId===god.id&&rules.supportCards.find(c=>c.id===slot.id)?.effect==='boost');
  if(boost){boost.status='spent';s.supportEffects=s.supportEffects.filter(e=>e.status==='armed');}
  finishStrike(s,strike,now);
  stat(s,god).skills++;
  moveCollectors.get(s)?.presence.push({source:god.id,damage:total,critical,dealt});
  record(s,'ataque',god.name+' · Presença (turno corrido'+(critical.bonus?', crítico':'')+') → '+dealt.map(d=>byId(s,d.id).name+' '+d.damage).join(', ')+' PV.',now);
 }
}
function presenceAttack(s,actor,target,now){
 const foes=living(s).filter(c=>c.team!==actor.team&&sameWorld(s,actor,c)).sort((a,b)=>(a.id===target.id?-1:0)-(b.id===target.id?-1:0)||a.slot-b.slot);
 const strike=new Set(),total=attackPower(s,actor),before=target.hp,dealt=[];
 for(const foe of foes){
  if(!foe.hp)continue;
  const lost=hit(s,actor,foe,total,now,{presence:true,strike});dealt.push({id:foe.id,damage:lost,defeated:!foe.hp});
  // I'm God: as habilidades que reagiriam ao golpe (ou o protegeriam) são ignoradas.
  if(PRESENCE_IGNORES.includes(foe.skill)&&(foe.skill!=='shark'||!foe.hp)&&(foe.skill!=='protect'||foe.link))
   moveCollectors.get(s)?.defenses.push({kind:'ignored',source:foe.id,target:actor.id,name:deck[foe.art].title});
 }
 // Um apoio de reforço armado no Zeneerian vale para a Presença inteira e é gasto uma vez.
 const boost=[...Object.values(s.supports).flat(),...s.supportEffects].find(slot=>slot?.status==='armed'&&slot.targetId===actor.id&&rules.supportCards.find(c=>c.id===slot.id)?.effect==='boost');
 if(boost){boost.status='spent';s.supportEffects=s.supportEffects.filter(e=>e.status==='armed');}
 finishStrike(s,strike,now);
 s.last=actor.id;s.revision++;
 record(s,'ataque',actor.name+' · Presença → '+dealt.map(d=>byId(s,d.id).name+' '+d.damage).join(', ')+' PV.',now);
 if(!settleRound(s,now))advance(s,now);
 return {actor:actor.id,target:target.id,damage:Math.max(0,before-target.hp),dodged:false,parried:false,defeated:!target.hp,presence:dealt,roundWinner:s.roundWinner,winner:s.winner};
}
function options(s,c,controller){
 if(!canAct(s,current(s),c?.id,controller))return [];
 const out=[],available=living(s).filter(t=>sameWorld(s,c,t)),foes=available.filter(t=>t.team!==c.team&&t.skill!=='immune'&&visibleTo(s,c,t));
 const add=(action,t,label)=>out.push({action,target:t.id,label});
 if(!(c.skill==='hypnosis'&&c.link)){
  for(const t of available.filter(t=>t.team===c.team&&t.id!==c.id&&t.status.some(e=>e.type==='stone'))){
   add('rescue',t,'Libertar '+t.name+' · 1–3 no d6');
  }
 }
 const self=(action,label)=>add(action,c,label);
 if(c.skill==='celestial'&&!s.celestialUsed.includes(c.id))for(const t of available.filter(t=>t.team===c.team&&t!==c&&t.skill!=='immune'))add('celestial',t,'Estrela Celeste em '+t.name);
 if(c.skill==='zuri'&&!s.zuriUsed.includes(c.id)&&available.some(t=>t.team===c.team&&t.id!==c.id&&t.hp<t.maxHp))self('zuriHeal','Cura Vitalícia · restaurar aliados');
 if(c.skill==='protect'&&!s.protectUsed.includes(c.id))for(const t of available.filter(t=>t.team===c.team&&t!==c&&t.skill!=='immune'))add('protect',t,'Proteger '+t.name);
 if(c.skill==='switch'&&!c.switchLost)self('switch',c.secondForm?'Voltar à primeira forma':'Ativar Player 2');
 if(c.skill==='armor'&&!c.ultra&&!s.desafio&&!s.godChoice&&(s.fragments?.[c.team]||0)>=ULTRA.fragments&&ultraUnlocked(s,c))self('ultra','Modo ULTRA · gastar 1 Fragmento Primordial');
 if(c.skill==='hypnosis'&&c.link&&available.some(t=>t.id===c.link&&t.status.some(e=>e.type==='hypnosis'&&e.source===c.id)))
  add('keepHypnosis',byId(s,c.link),'Manter hipnose em '+byId(s,c.link).name);
 if(c.link&&['hypnosis','guitar'].includes(c.skill))self('release',c.skill==='guitar'?'Recuperar guitarra':'Encerrar '+deck[c.art].title);
 // v0.91.0: Elish (“Def ou Atk?”) ataca um oponente ou cura um aliado ferido — nunca cura o oponente.
 if(c.skill==='heal')for(const t of available.filter(t=>t.team===c.team&&t.id!==c.id&&t.hp<t.maxHp))add('heal',t,'Curar '+t.name);
 const labels={sleep:'Adormecer',guitar:'Cravar guitarra em',hypnosis:'Hipnotizar',kick:'Voadora em',fish:'Cardume em'};
 // Soninho (v1.4.0) e Cardume do DD-X (v1.7.0, pedido do autor): 1 uso por rodada.
 if(labels[c.skill]&&!(c.link&&['book','guitar','stone'].includes(c.skill))&&!(c.skill==='sleep'&&s.sleepUsed?.includes(c.id))&&!(c.skill==='fish'&&s.fishUsed?.includes(c.id)))for(const t of foes.filter(t=>t.id!==c.link))add(c.skill,t,labels[c.skill]+' '+t.name);
 return out;
}
function unlink(s,c){
 for(const t of s.cards)t.status=t.status.filter(e=>!(e.source===c.id&&['hypnosis','guitar'].includes(e.type)));
 c.link=null;
}
function useSkill(s,id,action,targetId,now,controller='player',plannedRoll,duel=null){
 const c=current(s);
 if(c?.id!==id||!Number.isFinite(now)||!options(s,c,controller).some(o=>o.action===action&&o.target===targetId))return false;
 const t=byId(s,targetId);
 let note=null;
 switch(action){
 case 'rescue': {
  const face=roll(s,c,now,plannedRoll),freed=face<=3;
  if(freed)t.status=t.status.filter(e=>e.type!=='stone');
  note=c.name+' tirou '+face+' no d6. '+(freed?'Libertou '+t.name+'.':t.name+' continua sob petrificação.');
  const move=moveCollectors.get(s);
  if(move)move.rescue={target:t.id,freed,message:note};
  break;
 }
 case 'celestial':
  s.celestialUsed.push(c.id);
  t.maxHp+=90;heal(s,t,90);
  if(t.atk!==null)t.starDamage=(t.starDamage||0)+35;
  if(t.speed!==null&&effectiveSpeed(t)<9)t.starSpeed=(t.starSpeed||0)+1;
  setStatus(t,'celestial',id,'Estrela Celeste');break;
 case 'zuriHeal':
  if(s.zuriUsed.includes(c.id))return false;
  s.zuriUsed.push(c.id);
  for(const ally of living(s).filter(ally=>ally.team===c.team&&ally.id!==c.id))heal(s,ally,ally.maxHp,c);
  break;
 case 'heal': heal(s,t,c.baseAtk,c);break;
 case 'switch': {
  const from=c.name;swapForm(c);
  note=from+' → '+c.name;
  break;
 }
 case 'release': unlink(s,c);break;
 case 'ultra': {
  const f=s.fragments;
  if(!f||(f[c.team]||0)<ULTRA.fragments||c.ultra||!ultraUnlocked(s,c))return false;
  f[c.team]-=ULTRA.fragments;f.void+=ULTRA.fragments;
  const before=c.hp,max=c.maxHp,atkBefore=c.atk,speedBefore=c.speed;
  c.ultra=true;c.ultraSteps=0;c.maxHp+=ULTRA.bonus;c.hp=Math.min(c.maxHp,c.hp+ULTRA.bonus);
  // v1.7.2: carta ULTRA do autor: 100 de ataque e velocidade 3 (a fila se reorganiza, a vez continua com ele).
  c.baseAtk=ULTRA.atk;c.atk=c.baseAtk*(c.hits||1);c.speed=ULTRA.speed;sortQueue(s,c.id);
  moveCollectors.get(s)?.ultras.push({id:c.id,before,hp:c.hp,maxBefore:max,maxHp:c.maxHp,atkBefore,atk:c.atk,speedBefore,speed:c.speed});
  note='gastou 1 Fragmento Primordial: a armadura quebrou (sem a redução de 70%), a vida subiu de '+before+' para '+c.hp+' PV, o ataque ficou '+c.atk+' e a velocidade '+c.speed;
  ultraGrowth(s,c,now);
  break;
 }
 case 'protect': s.protectUsed.push(c.id);c.link=t.id;break;
 case 'sleep': (s.sleepUsed||=[]).push(c.id);setStatus(t,'sleep',id,'Dormindo');break;
 case 'keepHypnosis': note='manteve a hipnose';break;
 case 'hypnosis': unlink(s,c);c.link=t.id;setStatus(t,'hypnosis',id,'Hipnotizado');break;
 case 'guitar': c.link=t.id;setStatus(t,'guitar',id,'Guitarra · −65% de ataque',null,GUITAR_DAMAGE);break;
 case 'fish': {
  (s.fishUsed||=[]).push(c.id);
  if(duelDraw(s,c,t,now,duel)?.drawn)break;
  guitarAttackMultiplier(s,c,true);
  const {fishDamage,fishHits}=profileOf(c);
  const series=strikeSeries(s,c,t,fishDamage,fishHits,now);
  note='Cardume em '+t.name+' · '+describeStrikes(series);
  break;
 }
 case 'kick': {
  const strike=new Set();
  if(duelDraw(s,c,t,now,duel)?.drawn)break;
  const face=roll(s,c,now,plannedRoll),kick={actor:c.id,target:t.id,face,lands:KICK.lands.includes(face),defended:false,damage:0,stunned:false};
  moveCollectors.get(s)?.kicks.push(kick);
  if(!kick.lands){note='em '+t.name+' · '+face+' no d6 · errou (sem dano e sem atordoamento)';break;}
  guitarAttackMultiplier(s,c,true);
  if(assassinDodges(s,c,t,now)||fighterParries(s,c,t,now)){kick.defended=true;finishStrike(s,strike,now);note='em '+t.name+' · '+face+' no d6 · defendida';break;}
  const before=t.hp;
  hit(s,c,t,c.atk+KICK.bonus,now,{basic:true,strike});
  finishStrike(s,strike,now);
  kick.damage=Math.max(0,before-t.hp);
  if(t.hp){
   t.status=t.status.filter(e=>e.type!=='stun');   // uma Voadora nova renova o atordoamento (não soma)
   const stun=setStatus(t,'stun',id,'Atordoado');stun.ownTurns=KICK.turns;stun.start=s.turnNumber;kick.stunned=true;
  }
  note='em '+t.name+' · '+face+' no d6 · acertou'+(kick.stunned?' e atordoou por '+KICK.turns+' turnos corridos':'');
  break;
 }
 default:return false;
 }
 s.waitTurns=0;s.revision++;
 const title=action==='rescue'?'Libertar aliado':action==='ultra'?'Modo ULTRA':deck[c.art].title;
 record(s,'habilidade',note?title+' · '+note:c.name+' · '+title+' · '+t.name,now);
 if(!['celestial','protect','ultra'].includes(action)&&!settleRound(s,now))advance(s,now);
 return true;
}
function supportTurnReason(s,owner){
 const actor=current(s);
 if(!owner||!actor?.hp||actor.team!==owner.team)return 'Aguarde seu turno ou o de um aliado.';
 if(owner.controller==='bot'&&(actor!==owner||s.blockedTurn))return 'O bot só pode usar apoio na sua vez, sem imobilização.';
 const remaining=SUPPORT_INTERVAL-(s.turnNumber-(s.lastSupportTurnByTeam?.[handKey(s,owner)]??-Infinity));
 if(remaining>0)return 'Aguarde '+remaining+' '+(remaining===1?'turno corrido':'turnos corridos')+' para usar outro apoio.';
 return '';
}
function temporarySupport(s,c,effect){
 return c&&s.supportEffects?.find(e=>e.roundScoped&&e.effect===effect&&e.targetId===c.id);
}
function lastChanceBonus(s,c){return c.hp<100&&temporarySupport(s,c,'last-chance')?50:0;}
function extraSlot(s,team){
 const first=s.cards.filter(c=>c.team===team&&c.slot>=4).map(c=>c.slot);
 return first.includes(4)?5:4;
}
// v1.7.0 (pedido do autor): o Recruta só traz personagens liberados na conta de quem é dono do deck da equipe (a conta de
// quem joga; numa equipe só de bots, o Líder bot). Sem a coleção informada (testes antigos), vale o baralho todo.
// v1.7.1: o bot com mão própria recruta da coleção dele (s.recruitPools[id da carta]); sem ela, vale a da equipe.
// v1.7.4 (pedido do autor): qualquer personagem liberado na conta serve, mesmo que já esteja na partida (pode repetir).
// Ficam de fora só os deuses e os banidos da partida.
function recruitPool(s,team,key=team){
 const excluded=new Set([...GOD_ARTS,...(s.local?[]:MULTIPLAYER_ARTS),...(s.draft?.bans||[]).map(b=>b.index??roster.indexOf(b.name))]);
 const list=Array.isArray(s.recruitPools?.[key])?s.recruitPools[key]:s.recruitPools?.[team];
 const own=Array.isArray(list)?new Set(list):null;
 return deck.map((_,i)=>i).filter(i=>!excluded.has(i)&&(!own||own.has(i)));
}
// v1.7.3: quando o Recruta não tem quem trazer, a mão diz o motivo (antes repetia só a descrição da carta).
// v1.7.4: quem já está em campo também pode vir, então só sobra o caso da coleção vazia ou toda banida.
function recruitReason(s,owner){
 if(!owner)return '';
 if(s.desafio)return 'Recruta: não vale no Desafio.';
 if(inHaunt(s,current(s)))return 'Recruta: não dá para recrutar na outra dimensão.';
 if(s.cards.some(c=>c.team===owner.team&&c.recruited))return 'Recruta: sua equipe já recrutou um aliado nesta rodada.';
 if(recruitPool(s,owner.team,handKey(s,owner)).length)return '';
 const key=handKey(s,owner),list=Array.isArray(s.recruitPools?.[key])?s.recruitPools[key]:s.recruitPools?.[owner.team];
 if(!Array.isArray(list)||!list.length)return 'Recruta: nenhum personagem liberado para recrutar.';
 const names=[...new Set(list.map(i=>roster[i]))];
 return 'Recruta: '+(names.length===1?'o único personagem da sua coleção ('+names[0]+') está banido':'todos os '+names.length+' personagens da sua coleção ('+names.join(', ')+') estão banidos')+' nesta partida.';
}
function supportSlot(s,i,owner){return s.supports[handKey(s,owner)]?.[i];}
function handSupport(s,i,owner){const slot=supportSlot(s,i,owner);return slot&&rules.supportCards.find(c=>c.id===slot.id);}
function supportTargets(s,i,owner=rules.player(s)){
 if(!owner)return [];
 const effect=handSupport(s,i,owner)?.effect;
 const allies=living(s).filter(c=>c.team===owner.team&&sameWorld(s,current(s),c));
 switch(effect){
 case 'brisa': return allies.filter(c=>!temporarySupport(s,c,'brisa'));
 case 'lucky': return owner.hp&&sameWorld(s,current(s),owner)&&!temporarySupport(s,owner,'lucky')?[owner]:[];
 case 'last-chance': return allies.filter(c=>c.hp<100&&c.atk!==null&&!temporarySupport(s,c,'last-chance'));
 case 'copy-life': {
  const weakest=allies.reduce((a,b)=>!a||b.hp<a.hp?b:a,null);
  return weakest&&allies.some(c=>c.hp>weakest.hp)?[weakest]:[];
 }
 case 'recruit': return !s.desafio&&!inHaunt(s,current(s))&&!s.cards.some(c=>c.team===owner.team&&c.recruited)&&recruitPool(s,owner.team,handKey(s,owner)).length&&current(s)?.team===owner.team?[current(s)]:[];
 default: return rules.supportTargets(s,i,owner);
 }
}
function applyExtraSupport(s,slot,effect,target,owner,now){
 if(effect==='copy-life'){
  const hp=Math.max(...living(s).filter(c=>c.team===owner.team&&sameWorld(s,current(s),c)).map(c=>c.hp)),before=target.hp;
  target.maxHp=Math.max(target.maxHp,hp);
  heal(s,target,hp-before,owner);
  return target.name+' copiou '+hp+' PV (+ '+(target.hp-before)+').';
 }
 if(effect==='recruit'){
  const pool=recruitPool(s,owner.team,handKey(s,owner)),art=pool[Math.floor(Math.random()*pool.length)];
  const recruit=makeCard(s,owner.team,extraSlot(s,owner.team),art);
  recruit.recruited=true;recruit.ultraOwner=owner.id;
  s.cards.push(recruit);
  if(['hunt','stone','book'].includes(recruit.skill))requestMark(s,recruit,now);
  sortQueue(s,current(s).id);
  return recruit.name+' entrou como aliado nesta rodada.';
 }
 s.supportEffects.push({id:slot.id,instanceId:slot.instanceId,status:'armed',targetId:target.id,sourceId:owner.id,effect,roundScoped:true,remaining:effect==='lucky'?2:null});
 return target.name+(effect==='brisa'?' · cura 30 PV quando outro aliado cair.':effect==='lucky'?' · melhores dados nas próximas duas vezes.':' · +50 de dano enquanto estiver abaixo de 100 PV.');
}
function supportReason(s,i,id,owner=rules.player(s)){
 if(targetPrompt(s)||s.godChoice)return 'Escolha o alvo da habilidade primeiro.';
 if(id&&!sameWorld(s,current(s),byId(s,id)))return 'O alvo está em outra dimensão.';
 const slot=supportSlot(s,i,owner);
 if(owner?.controller==='bot'&&slot?.starting)return 'Apoio inicial reservado ao jogador.';
 const blocked=slot?.status==='ready'&&owner&&supportBlocked(s,handKey(s,owner),slot.id);
 if(blocked)return blocked;
 if(slot?.deck&&slot.status==='ready'&&slot.charge<slot.need){const left=slot.need-slot.charge;return 'Carregando: falta'+(left===1?' 1 turno corrido.':'m '+left+' turnos corridos.')+(chargeFrozen(s)?' Carga parada: 3 personagens ou menos em campo.':'');}
 if(slot?.deck&&slot.status==='spent')return 'Carta Lendária: só pode ser usada 1 vez por partida.';
 const reason=rules.supportReason(s,i,id,state=>supportTurnReason(state,owner),supportTargets,owner);
 const card=handSupport(s,i,owner);
 if(reason.startsWith('Este apoio precisa')&&card?.effect==='recruit')return recruitReason(s,owner)||card.description;
 if(reason.startsWith('Este apoio precisa')&&['brisa','lucky','last-chance','copy-life','recruit'].includes(card?.effect))return card.description;
 return reason;
}
function activateSupport(s,i,id,now,owner=rules.player(s)){
 if(supportReason(s,i,id,owner))return null;
 const activationTurn=s.turnNumber,slot=supportSlot(s,i,owner);
 const result=rules.activateSupport(s,i,id,now,(target,owner,result)=>{
  if(target.skill==='immune'){result.damage=0;result.defeated=false;}
  else{result.damage=hit(s,owner,target,target.hp,now,{execution:true});result.defeated=!target.hp;}
  settleRound(s,now);result.roundWinner=s.roundWinner;result.winner=s.winner;
 },state=>supportTurnReason(state,owner),supportTargets,(effect,target)=>applyExtraSupport(s,slot,effect,target,owner,now),owner);
 if(result){
  (s.lastSupportTurnByTeam||={})[handKey(s,owner)]=activationTurn;
  // v1.3.0: a carta fica usada nesta rodada; a Lendária, na partida inteira.
  const used=supportUses(s,handKey(s,owner)),card=rules.supportCards.find(c=>c.id===result.supportId);
  used.round.push(result.supportId);if(card?.rarity==='lendario')used.match.push(result.supportId);
  // v1.5.0: a carta do deck volta para a mão descarregada (a Lendária fica gasta até o fim da partida). Um reforço ou
  // bloqueio armado passa para os efeitos ativos, para valer no próximo ataque enquanto a carta recarrega.
  if(slot?.deck){
   slot.uses=(slot.uses||0)+1;
   if(slot.status==='armed')s.supportEffects.push({id:slot.id,instanceId:slot.instanceId+'-'+slot.uses,status:'armed',targetId:slot.targetId,sourceId:owner.id});
   if(card?.rarity==='lendario')slot.status='spent';
   else{slot.status='ready';slot.charge=0;slot.targetId=null;}
  }
  const target=byId(s,id);
  recordHeal(s,target,result.healed);
  updateWear(target);if(!current(s)?.hp&&s.phase==='active')advance(s,now);
 }
 return result;
}
function continueRound(s,now){
 if(s.phase!=='round-end')return false;
 s.round++;setupRound(s,now,true);beginTurn(s,now);
 const boss=challengeBoss(s);
 record(s,'rodada','Rodada '+s.round+' iniciada. '+(boss?'Os azuis voltam restaurados; '+boss.name+' continua com '+boss.hp+'/'+boss.maxHp+' PV (não recupera vida entre as rodadas).':'Equipes restauradas.'),now);
 return true;
}
function pause(s,value,now){if(s.phase!=='active')return false;s.paused=!!value;s.revision++;record(s,'pausa',value?'Ações pausadas; cronômetro continua.':'Ações retomadas.',now);return true;}
// Ataques e habilidades contam só quando a ação vale (a vez de quem agiu).
function counted(fn,key){return function(s,...args){const actor=current(s),result=fn(s,...args);if(result&&actor)stat(s,actor)[key]++;return result;};}
const api=Object.freeze({...rules,hand:ownHand,handOwner,KICK,ULTRA,ultraUnlocked,ultraLock,handKey,SUPPORT_FREEZE,chargeFrozen,PARRY_STREAK,SUPPORT_CHARGE,chargeNeed,supportBlocked,supportUses,drawCycleCards,GODS,FRAGMENTS,CHALLENGES,SERIES_WINS,CASUAL_WINS,winsNeeded,challengeBoss,katanaDamage,RARITIES,ROW_LIMIT,STARTING_EFFECTS,BOT_STARTING_EFFECTS,startingSupportCard,monte,monteChances,drawCard,bottomRow,activeSupports,remainingGods,godOptions,summonGod,seatNumber,deck,roster,speed,profile:profileOf,SUPPORT_TRIBUTE,DESTROYER_TRIBUTE,SOUL_ATTACK,effectiveSpeed,isCloaked,inHaunt,sameWorld,targetPrompt,chooseTarget,hauntTarget,prepareKatana,prepareCombo,prepareMagnum,prepareDuel,sharpenFraction,wearLevel,resolveHits,automaticTurn,airNeighbors,attackPower,activateSupport,supportTargets,supportReason,rollFace,options,pass,SUPPORT_LIMIT,create,start,current,next,attackCandidate,attackTarget,enterHaunt,leaveHaunt,attack:counted(attack,'attacks'),useSkill:counted(useSkill,'skills'),stats:s=>s.stats||{},continueRound,pause,elapsed,opposite});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GoghosBattleLab=api;
})(globalThis);
