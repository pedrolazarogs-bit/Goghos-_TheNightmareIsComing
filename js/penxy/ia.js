// IA das batalhas (v0.75.0).
// A cada vez de um bot, a IA lista tudo o que ele pode fazer (atacar cada alvo, com quanto de mana, cada habilidade
// ou passar), simula cada opção várias vezes com as regras reais do jogo (js/penxy/battle.js) e os dados sorteados,
// e escolhe a que deixa a equipe na melhor situação na média. As simulações de todas as opções usam a mesma sequência
// de dados, para a comparação ser justa (sorte igual para todas). Funciona no navegador e no Node (testes e torneio).
(function(root){
'use strict';

/* ---------- dados reproduzíveis ---------- */
function prng(seed){let a=seed>>>0;return function(){a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function withRandom(seed,fn){const real=Math.random;Math.random=prng(seed);try{return fn();}finally{Math.random=real;}}
const clone=typeof structuredClone==='function'?structuredClone:v=>JSON.parse(JSON.stringify(v));

/* ---------- avaliação do campo ---------- */
// Quanto vale ter a carta viva (ações por rodada), quanto pesa a ameaça (dano por vez) e quanto pesa a vida efetiva.
// frac: quanto do valor de vida-e-ameaça cai junto com a vida (dano num inimigo perigoso vale mais que num tanque).
// decay: a rodada vencida mais cedo vale mais (e a derrota adiada pesa menos); pass: custo de perder a vez quando há o que fazer.
// now: peso do campo logo depois da ação (estável) contra o campo no fim da antecipação (consequências, mais ruidoso).
const WEIGHTS=Object.freeze({base:120,threat:1,hp:0.5,mana:12,frac:0,round:5000,decay:0.06,pass:60,now:0.4});
// Valor extra das habilidades que o ataque padrão não mostra (execuções, controle, cura, proteção).
const SKILL_BONUS={duel:150,katana:70,sharpen:0,heal:30,zuri:70,celestial:60,stone:80,air:30,fire:50,protect:50,hunt:30,combo:30,
 oni:40,switch:20,book:70,soul:40,rearguard:50,armor:40,aim:40,guitar:40,hypnosis:70,sleep:60,scare:50,shark:40,immune:60,kick:30,fish:20,electric:0,wear:0};
function profileOf(M,c){return (M.profile?M.profile(c):M.deck[c.art])||{};}
function threat(M,s,c){
 let p=M.attackPower(s,c)??0;
 if(c.skill==='electric'||c.skill==='sharpen'){
  const foes=s.cards.filter(t=>t.hp>0&&t.team!==c.team);
  if(c.skill==='electric')p*=Math.max(1,foes.length*0.8);
  else p=0.35*(foes.reduce((a,t)=>a+t.maxHp,0)/Math.max(1,foes.length));
 }
 if(c.skill==='duel')p=0;   // o I Magnum não tem dano fixo: o valor está na chance de eliminar
 return p+(SKILL_BONUS[c.skill]||0);
}
function worth(M,s,c,depth=0,W=WEIGHTS){
 if(!c.hp)return 0;
 const reduction=c.ultra?0:Math.min(0.7,profileOf(M,c).damageReduction||0);
 let hp=c.hp/(1-reduction)+(c.reserveHp?c.reserveHp*0.5:0);
 if(c.skill==='oni'&&c.lease)hp+=200;                    // Adrenalina Oni: imortal por alguns turnos
 let act=1;
 for(const e of c.status){
  if(e.type==='stone')act*=0.25;                          // petrificado: não age e será executado se ninguém quebrar
  else if(e.type==='sleep')act*=0.5;
  else if(e.type==='stun')act*=0.6;
  else if(e.type==='hypnosis')act*=0.35;
  else if(e.type==='book'){act*=0.7;hp*=0.8;}             // marcado pelo livro do Vaglar
  else if(e.type==='burn')hp-=0.8*(e.value||30)*(e.turns||3);
 }
 const frac=Math.max(0,Math.min(1,c.hp/Math.max(1,c.maxHp)));
 let v=act*(W.base+W.threat*threat(M,s,c))*(1-W.frac+W.frac*frac)+W.hp*Math.max(0,hp)+(c.mana||0)*W.mana;
 // Z-Zus protegendo um aliado: parte do valor do aliado fica mais segura.
 if(c.skill==='protect'&&c.link&&!depth){const ally=s.cards.find(t=>t.id===c.link&&t.hp>0);if(ally)v+=0.25*worth(M,s,ally,1,W);}
 return v;
}
function evaluate(M,s,team,W=WEIGHTS,turns=0){
 let v=0;
 for(const c of s.cards){const w=worth(M,s,c,0,W);v+=c.team===team?w:-w;}
 if(s.roundWinner)v+=(s.roundWinner===team?1:-1)*W.round*Math.max(0.4,1-W.decay*turns);
 return v;
}

/* ---------- opções do bot ---------- */
function candidates(M,s,actor,controller){
 const list=[];
 for(const t of s.cards){
  if(!t.hp||t.team===actor.team||!M.attackTarget(s,actor.id,t.id,controller))continue;
  // Mago: o ataque gasta 1 de mana e cada mana adicional dá +10% (v0.77.0).
  const manas=actor.role==='Mago'?Array.from({length:actor.mana??0},(_,n)=>n+1):[0];
  for(const mana of manas)list.push({kind:'attack',target:t.id,mana});
 }
 for(const choice of M.options(s,actor,controller))list.push({kind:'skill',choice});
 const living=s.cards.filter(c=>c.hp),rival=living.find(c=>c.team!==actor.team);
 const pendingDamage=living.some(c=>c.lease||c.status.some(e=>['burn','guitar','hypnosis'].includes(e.type)));
 // Com duas cartas em campo, evitar que ambos esperem indefinidamente pelo primeiro ataque.
 const stalledDuel=living.length===2&&rival&&!pendingDamage&&(rival.speed===null||s.waitTurns>=2);
 if(!stalledDuel||!list.some(choice=>choice.kind==='attack'))list.push({kind:'pass'});
 return list;
}
function apply(M,s,actorId,c,now,controller){
 return M.resolveHits(s,()=>c.kind==='attack'?M.attack(s,actorId,c.target,now,controller,null,null,undefined,c.mana)
  :c.kind==='skill'?M.useSkill(s,actorId,c.choice.action,c.choice.target,now,controller)
  :M.pass(s,now));
}
// Antecipação: depois da ação, as duas equipes seguem jogando com a regra rápida (a clássica) até a próxima vez
// deste bot (no máximo "depth" vezes). Assim a IA enxerga o revide imediato: quem cai em seguida, quem cura, quem petrifica.
function rollout(M,s,actorId,now,depth){
 let turn=0;
 for(;turn<depth&&s.phase==='active';turn++){
  const reward=M.pendingSupportReward(s);if(reward){M.discardSupportReward(s,reward.uid,now);continue;}
  const c=M.current(s);
  if(!c||c.id===actorId)break;
  now+=1000;
  if(M.automaticTurn(s)||s.blockedTurn){M.pass(s,now);continue;}
  const d=classic(M,s,{now,controller:'bot'});
  if(!apply(M,s,c.id,d,now,'bot').result)M.pass(s,now);
 }
 return turn;
}
function describe(s,c,stats){
 const name=id=>s.cards.find(t=>t.id===id)?.name||'?';
 if(c.kind==='attack')return (stats.kill>=0.5?'pode eliminar ':stats.kill>0.15?'chance de eliminar ':'ataca ')+name(c.target)+(c.mana?' (+'+c.mana+' de mana)':'');
 if(c.kind==='skill')return c.choice.label;
 return 'espera a próxima vez';
}

/**
 * Escolhe a ação do bot da vez.
 * Opções: now (relógio do jogo), samples (simulações por opção), seed, controller ('bot'), team (padrão: a do bot).
 * Devolve {kind:'attack',target,mana} | {kind:'skill',choice} | {kind:'pass'}, com score, reason e as notas de cada opção.
 */
// v1.0.0 · Experiência do bot (options.skill, 0 a 1; padrão 1): bots novatos simulam menos futuros, olham menos turnos à
// frente e às vezes ficam com a segunda melhor opção. Só a qualidade da decisão muda: vida, dano, velocidade e dados
// são os mesmos para todos.
function decide(M,s,options={}){
 const actor=M.current(s),controller=options.controller||'bot';
 if(!actor||s.phase!=='active')return {kind:'pass',reason:'fora da vez'};
 if(M.automaticTurn(s))return {kind:'pass',auto:true,reason:'ação automática'};
 const skill=Number.isFinite(options.skill)?Math.min(1,Math.max(0,options.skill)):1;
 const now=Number.isFinite(options.now)?options.now:(s.startedAt??0)+1,samples=options.samples||Math.round(8+16*skill),seed=options.seed??(s.sequence*7919+s.turnNumber*131+1);
 const depth=options.depth??Math.round(4+10*skill),W={...WEIGHTS,...options.weights};
 const team=options.team||actor.team,base=clone({...s,events:[]}),scored=[];
 for(const c of candidates(M,s,actor,controller)){
  let total=0,n=0,kill=0,valid=true;
  for(let k=0;k<samples;k++){
   const sim=clone(base);
   let killed=false,turns=0;
   const move=withRandom(seed+k*104729,()=>apply(M,sim,actor.id,c,now,controller));
   if(!move.result){valid=false;break;}
   killed=c.kind==='attack'&&!sim.cards.find(t=>t.id===c.target).hp;
   const immediate=evaluate(M,sim,team,W,0);
   // A antecipação recomeça a mesma sequência de dados para todas as opções (comparação justa).
   if(depth&&sim.phase==='active'){turns=1+withRandom(seed+k*104729+17,()=>rollout(M,sim,actor.id,now,depth));total+=W.now*immediate+(1-W.now)*evaluate(M,sim,team,W,turns);}
   else total+=immediate;
   n++;
   if(killed)kill++;
  }
  if(!valid||!n)continue;
  // Passar custa a vez quando há outra opção; com resultado igual, gasta menos mana.
  const score=total/n-(c.kind==='pass'?W.pass:0)-(c.mana||0)*0.01;
  scored.push({c,score,kill:kill/n});
 }
 if(!scored.length)return {kind:'pass',reason:'sem opção válida'};
 scored.sort((a,b)=>b.score-a.score);
 let best=scored[0];
 // Deslize do novato: com chance (1 − experiência) × 40%, fica com a segunda melhor opção (nunca troca um ataque por passar).
 if(skill<1&&scored.length>1&&scored[1].c.kind!=='pass'&&prng(seed+99991)()<(1-skill)*.4)best=scored[1];
 return {...best.c,score:best.score,reason:describe(s,best.c,best),ranking:scored.map(x=>({...x.c,score:Math.round(x.score),kill:x.kill}))};
}

/* ---------- IA clássica (a regra anterior), para comparação no torneio ---------- */
function classic(M,s,options={}){
 const actor=M.current(s),controller=options.controller||'bot';
 if(!actor||s.phase!=='active')return {kind:'pass'};
 if(M.automaticTurn(s))return {kind:'pass',auto:true};
 const targets=s.cards.filter(c=>c.hp>0&&c.team!==actor.team&&M.attackTarget(s,actor.id,c.id,controller))
  .sort((a,b)=>Number(b.skill==='immortal')-Number(a.skill==='immortal')||a.hp-b.hp||a.slot-b.slot);
 const choices=M.options(s,actor,controller),byId=id=>s.cards.find(t=>t.id===id);
 const preferAttack=targets.length&&actor.lastAiAction==='skill';
 const choice=choices.find(o=>o.action==='rescue'&&byId(o.target).team===actor.team)
  ||choices.find(o=>{
   if(preferAttack&&!['kick','fish'].includes(o.action))return false;
   if(o.action==='celestial')return !byId(o.target).status.some(e=>e.type==='celestial');
   if(o.action==='switch')return actor.reserveHp===undefined||actor.reserveHp>actor.hp;
   if(o.action==='ultra')return actor.hp<=actor.maxHp/2;
   if(['sleep','stone','hypnosis'].includes(o.action)&&byId(o.target).status.some(e=>['sleep','stone','hypnosis','stun'].includes(e.type)))return false;
   if(o.action==='hypnosis'&&actor.releasedLastTurn)return false;
   return !['heal','release','rescue'].includes(o.action)&&!actor.link;
  })
  ||(!targets.length&&choices.find(o=>o.action==='release'));
 actor.releasedLastTurn=choice?.action==='release';
 if(choice){actor.lastAiAction='skill';return {kind:'skill',choice};}
 if(!targets.length)return {kind:'pass'};
 const prey=actor.skill==='hunt'&&targets.find(t=>t.id===actor.link);
 actor.lastAiAction='attack';
 return {kind:'attack',target:(prey||targets[0]).id,mana:actor.mana??0};
}

// A support is optional and never replaces the bot's normal move.
function chooseSupport(M,s){
 const actor=M.current(s);
 if(actor?.controller!=='bot'||s.blockedTurn)return null;
 // v0.99.13: a mão de apoios de uma equipe com pessoa jogando é dela — os bots aliados não gastam essas cartas.
 // v1.7.1: cada bot tem a própria mão (o deck da conta dele) e usa as cartas dela quando precisa.
 const key=M.handKey?M.handKey(s,actor):actor.team;
 if(key===actor.team&&(M.humanTeams?.(s)||[]).includes(actor.team))return null;
 const rivals=s.cards.filter(c=>c.hp&&c.team!==actor.team&&M.sameWorld(s,actor,c));
 if(!rivals.length)return null;
 const canAttack=rivals.some(c=>M.attackTarget(s,actor.id,c.id,'bot'))||actor.skill==='immune';
 const allies=s.cards.filter(c=>c.hp&&c.team===actor.team&&M.sameWorld(s,actor,c));
 const maxHp=Math.max(...allies.map(c=>c.hp));
 const chanceToRoll=['katana','combo','duel','stone','shark','immune','kick'].includes(actor.skill)||
  ['Assassin','Fighter','Destroyer'].includes(actor.role);
 let best=null;
 (s.supports[key]||[]).forEach((slot,index)=>{
  if(slot?.status!=='ready'||slot.starting)return;
  const card=M.supportCards.find(c=>c.id===slot.id);
  for(const target of M.supportTargets(s,index,actor)){
   if(M.supportReason(s,index,target.id,actor))continue;
   let score=0;
   switch(card.effect){
   case 'execute': if(target.role!=='Tank'&&!target.lease&&!['immune','immortal','oni','switch','rearguard'].includes(target.skill))score=150;break;
   case 'recruit': score=140;break;
   case 'copy-life': if(maxHp-target.hp>=70)score=Math.min(120,maxHp-target.hp);break;
   case 'heal': if(target.maxHp-target.hp>=35)score=Math.min(70,target.maxHp-target.hp)+(target.hp<100?12:0);break;
   case 'guard': score=actor.hp<=120?78:42;break;
   case 'boost': if(canAttack&&!['duel','katana'].includes(actor.skill))score=50;break;
   case 'lucky': if(chanceToRoll)score=49;break;
   case 'brisa': if(allies.length>=2)score=33+Math.min(20,target.maxHp-target.hp);break;
   case 'last-chance': score=target===actor&&canAttack?65:35;break;
   }
   if(score>0&&(!best||score>best.score))best={index,target:target.id,card,score};
  }
 });
 return best;
}

const api=Object.freeze({decide,classic,chooseSupport,evaluate,worth,candidates,apply,withRandom,WEIGHTS});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GoghosIA=api;
})(typeof globalThis!=='undefined'?globalThis:this);
