// Regras de classe: Assassins não esquivam de ataques de Magos e Fighters não dão Parry em ataques de Destroyers.
// Cada combinação roda no cenário mais favorável à defesa (todos os dados em 1 e o defensor bem mais rápido), e um
// controle mostra que, contra outra classe, a mesma defesa acontece (o teste enxergaria a falha).
const assert=require('node:assert/strict');
const M=require('../js/penxy/battle.js');
const idx=n=>M.roster.indexOf(n),playable=M.deck.filter(c=>c.speed!==null);
const ofRole=r=>playable.filter(c=>c.role===r).map(c=>c.name);
const MAGOS=ofRole('Mago'),ASSASSINS=ofRole('Assassin'),DESTROYERS=ofRole('Destroyer'),FIGHTERS=ofRole('Fighter');
// Monta a partida com o atacante na azul e o defensor na vermelha (completando com cartas neutras para a regra).
const FILLER=['Elish','Zuri','Unicorn','Cavaleiro','Z-Zus','Dashow Only','Barn'].filter(n=>idx(n)>=0);
function duel(attacker,defender,{wohs=false,others=[]}={}){
 const blue=[attacker,...FILLER.filter(n=>n!==attacker&&n!==defender&&!others.includes(n))].slice(0,4);
 const red=[defender,...others,...FILLER.filter(n=>!blue.includes(n)&&n!==defender&&!others.includes(n))].slice(0,4);
 const s=M.create(false);assert(M.start(s,0,{blue:blue.map(idx),red:red.map(idx)}),attacker+' × '+defender);
 for(const c of s.cards){c.status=[];if(c.skill==='protect')c.link=null;}
 const a=s.cards.find(c=>c.team==='blue'&&c.name===attacker),d=s.cards.find(c=>c.team==='red'&&(c.name===defender||wohs&&c.skill==='switch'));
 if(wohs){s.cursor=s.order.indexOf(d.id);s.blockedTurn='';assert(M.useSkill(s,d.id,'switch',d.id,1,'bot'));assert.equal(d.name,'WOHS');}
 s.cursor=s.order.indexOf(a.id);s.blockedTurn='';
 return {s,a,d};
}
// Todos os dados em 1: o Parry (1 a N) sempre sairia e a esquiva por dado também.
function withDiceAt1(fn){const real=Math.random;Math.random=()=>0;try{return fn();}finally{Math.random=real;}}
function strike(s,a,d){return withDiceAt1(()=>M.resolveHits(s,()=>M.attack(s,a.id,d.id,10)));}
const dodges=move=>move.defenses.filter(x=>x.kind==='dodge');
const parries=move=>move.defenses.filter(x=>x.kind==='parry');
let checks=0;const skipped=[];
// 1) Magos contra Assassins: o defensor no máximo de velocidade (9) e o Mago em 1, vantagem de 8 (esquiva automática se valesse).
for(const mago of MAGOS)for(const [assassin,wohs] of [...ASSASSINS.map(n=>[n,false]),['Dashow Only',true]]){
 const {s,a,d}=duel(mago,assassin,{wohs});
 a.speed=1;d.starSpeed=9;
 assert(M.effectiveSpeed(d)-M.effectiveSpeed(a)>=6,'vantagem de velocidade enorme');
 if(!M.attackTarget(s,a.id,d.id)){skipped.push(mago+' × '+d.name+(M.automaticTurn(s)?' (vez automática)':''));continue;}
 const move=strike(s,a,d);
 assert(move.result,mago+' ataca '+d.name);
 assert.deepEqual(dodges(move),[],mago+' (Mago) × '+d.name+' (Assassin): sem esquiva');
 assert.equal(move.result.dodged,false);
 checks++;
}
// Só o Vaglar · preto fica de fora acima: a vez dele é sempre automática (o livro executa a carta marcada).
assert(skipped.every(x=>x.startsWith('Vaglar')&&x.endsWith('(vez automática)')),'Fora do teste direto: '+skipped.join(', '));
// Vaglar · preto (Mago): a execução do livro em um Assassin marcado não tem esquiva.
for(const assassin of ASSASSINS.filter(n=>n!=='Zeneerian')){
 const {s,a,d}=duel('Vaglar',assassin);a.speed=1;d.starSpeed=9;
 d.status=[{type:'book',source:a.id,name:'Livro'}];
 assert(M.automaticTurn(s),'Vez automática do Vaglar com a marca');
 const move=withDiceAt1(()=>M.resolveHits(s,()=>M.pass(s,10)));
 assert.deepEqual(dodges(move),[],'Vaglar × '+assassin+': execução sem esquiva');
 assert.equal(d.hp,0,'Vaglar executa '+assassin);checks++;
}
// Controle: o mesmo Assassin, contra um Fighter lento, esquiva.
{const {s,a,d}=duel('Sam','Penxy');a.speed=1;const move=strike(s,a,d);assert.equal(dodges(move).length,1,'Controle: Penxy esquiva do Sam');assert(move.result.dodged);}
// Área: o 3000 W do Eletric (Mago) atinge a equipe inteira de Assassins e ninguém esquiva.
{const team=ASSASSINS.filter(n=>n!=='Sheriff').slice(0,4);
 const s=M.create(false);assert(M.start(s,0,{blue:['Eletric','Elish','Zuri','Unicorn'].map(idx),red:team.map(idx)}));
 const a=s.cards.find(c=>c.name==='Eletric');for(const c of s.cards)c.status=[];a.speed=1;for(const c of s.cards.filter(c=>c.team==='red'))c.starSpeed=9;
 s.cursor=s.order.indexOf(a.id);s.blockedTurn='';
 const target=s.cards.find(c=>c.team==='red'&&M.attackTarget(s,a.id,c.id));
 const move=withDiceAt1(()=>M.resolveHits(s,()=>M.attack(s,a.id,target.id,10)));
 assert.deepEqual(dodges(move),[],'3000 W: nenhum Assassin esquiva');checks++;}
// 2) Destroyers contra Fighters: dado em 1 (Parry garantido se valesse).
for(const destroyer of DESTROYERS)for(const fighter of FIGHTERS){
 const {s,a,d}=duel(destroyer,fighter);
 if(!M.attackTarget(s,a.id,d.id))continue;
 const move=strike(s,a,d);
 assert(move.result,destroyer+' ataca '+fighter);
 assert.deepEqual(parries(move),[],destroyer+' (Destroyer) × '+fighter+' (Fighter): sem Parry');
 assert.equal(move.result.parried,false);
 checks++;
}
// Controle: o mesmo Fighter, contra um Assassin, dá Parry com o dado em 1.
for(const fighter of FIGHTERS){const {s,a,d}=duel('Draktar',fighter);a.speed=1;const move=strike(s,a,d);
 assert(parries(move).length>=1,'Controle: '+fighter+' dá Parry contra Draktar');}
// Área: o ataque aéreo do P.ULLYS (Destroyer) atinge os vizinhos Fighters e nenhum dá Parry.
{const s=M.create(false);assert(M.start(s,0,{blue:['P.ULLYS','Elish','Zuri','Unicorn'].map(idx),red:['Sam','DD-X','Stally','Daztirry'].map(idx)}));
 for(const c of s.cards)c.status=[];const a=s.cards.find(c=>c.name==='P.ULLYS');s.cursor=s.order.indexOf(a.id);s.blockedTurn='';
 const target=s.cards.find(c=>c.name==='DD-X');
 const move=withDiceAt1(()=>M.resolveHits(s,()=>M.attack(s,a.id,target.id,10)));
 assert(M.airNeighbors(s,a,target).length>0,'Há vizinhos atingidos');
 assert.deepEqual(parries(move),[],'Ataque aéreo: nenhum Fighter dá Parry');checks++;}
// Chute e Cardume (Fighters atacando) continuam sujeitos às duas regras como ataques: Assassin esquiva, Fighter dá Parry.
{const {s,a,d}=duel('Stally','Penxy');a.speed=1;const move=withDiceAt1(()=>M.resolveHits(s,()=>M.useSkill(s,a.id,'kick',d.id,10,'bot')));assert.equal(dodges(move).length,1,'Penxy esquiva do Chute');}
{const {s,a,d}=duel('Stally','Sam');const move=withDiceAt1(()=>M.resolveHits(s,()=>M.useSkill(s,a.id,'kick',d.id,10,'bot')));assert.equal(parries(move).length,1,'Sam dá Parry no Chute');}
// O Sheriff (Assassin) não tem esquiva: o Duelista vale contra qualquer atacante, Mago inclusive.
{const {s,a,d}=duel('Chama','Sheriff');a.speed=1;const move=strike(s,a,d);assert.deepEqual(dodges(move),[]);assert.equal(move.defenses.filter(x=>x.kind==='duel').length,1);}
console.log('PASS regras de classe: '+checks+' combinações · '+MAGOS.length+' Magos × '+(ASSASSINS.length+1)+' Assassins (com o WOHS) sem esquiva, '+DESTROYERS.length+' Destroyers × '+FIGHTERS.length+' Fighters sem Parry, áreas (3000 W e ataque aéreo) e controles.');
