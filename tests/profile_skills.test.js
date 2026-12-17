const assert=require('node:assert/strict');
const M=require('../js/penxy/battle');
const id=name=>M.roster.indexOf(name);
const defs=M.deck.filter(p=>p.skill);
assert.equal(defs.length,31);   // v1.12.0: + Dabby Edy (VODU), só no Multiplayer local
assert.deepEqual(defs.filter(p=>!p.image).map(p=>p.name).sort(),['Dashow Only']);
function fixture(blue,red){
 const team=names=>[...new Set([...names,'Unicorn','Mike','DD-X','Elish'])].slice(0,4).map(id);
 const s=M.create(false);assert(M.start(s,0,{blue:team(blue),red:team(red)}));
 return {s,a:s.cards[0],t:s.cards[4]};
}
function turn(s,c){s.cursor=s.order.indexOf(c.id);s.blockedTurn='';assert.equal(M.current(s),c);}
function attack(s,a,t){turn(s,a);const r=M.attack(s,a.id,t.id,1);assert(r);return r;}
function use(s,a,action,t){turn(s,a);assert(M.useSkill(s,a.id,action,t.id,1));}
function waitUntil(s,test){
 for(let i=0;i<32&&!test();i++){assert.equal(s.phase,'active');assert(M.pass(s,i+1));}
 assert(test());
}
function dice(n,run){const rand=Math.random;try{Math.random=()=>((n-.5)/6);run();}finally{Math.random=rand;}}
{
 for(const [name,hp,atk,speed,breath] of [
  ['Linix',570,null,3,3],['Unicorn',390,50,7,2],['Sam',500,40,3,3],
  ['Sarck',260,null,null,0],['Chama',190,50,5,1],['Petra',220,300,7,2],
  ['Cavaleiro',720,130,2,5],['Z-Zus',870,190,1,4],['Penxy',230,140,9,2],
 ]){
  const c=M.deck[id(name)];
  assert.deepEqual([c.maxHp,c.baseAtk,c.speed,c.breath],[hp,atk,speed,breath],name);
 }
 const armor=fixture(['Mike'],['Cavaleiro']);
 // Mike 270 (d6 = 6: sem o tributo de Destroyer); a armadura do Cavaleiro corta 70%.
 let armored;dice(6,()=>{armored=M.resolveHits(armor.s,()=>attack(armor.s,armor.a,armor.t));});
 assert.equal(armored.result.damage,81);assert.equal(armored.hits[0].armorBlocked,189);
 armor.t.hp=100;
 let capped;dice(6,()=>{capped=attack(armor.s,armor.a,armor.t);});
 assert.equal(capped.damage,81,'Armor applies before damage is limited to remaining life.');
 const {s,a,t}=fixture(['Rayvilin'],['Zeneerian']);turn(s,a);
 assert(!M.options(s,a).some(o=>o.target===t.id));
 const aim=fixture(['Nully'],['Striker']);turn(aim.s,aim.a);
 assert(!M.attackTarget(aim.s,aim.a.id,aim.t.id));
 aim.a.speed=aim.t.speed;assert(M.attackTarget(aim.s,aim.a.id,aim.t.id));
}
{
 let setup;dice(1,()=>{setup=fixture(['Vaglar'],['Mike']);});const {s,a}=setup;
 // v0.99.12/13: o Vaglar mira a maior vida que a execução derruba (DD-X, aqui).
 const t=s.cards.find(c=>c.status.some(e=>e.type==='book'&&e.source===a.id));assert(t&&t.team!==a.team);assert.equal(t.name,'DD-X');
 waitUntil(s,()=>!t.hp);
 const cursed=fixture(['Mike'],['Vaglar']);attack(cursed.s,cursed.a,cursed.t);assert.equal(cursed.t.hp,0,'Mike (270) derruba o Vaglar (230) num golpe');
}
{
 const {s,a,t}=fixture(['Linix'],['P.ULLYS']);assert.equal(attack(s,a,t).damage,Math.round(t.maxHp*.45));
 let hunt;dice(1,()=>{hunt=fixture(['Draktar'],['Nully']);});assert.equal(hunt.a.link,hunt.t.id);
 assert(hunt.s.order.indexOf(hunt.a.id)<hunt.s.order.indexOf(hunt.t.id));
 assert.equal(attack(hunt.s,hunt.a,hunt.t).damage,Math.min(240,hunt.t.maxHp));   // Nully 230 PV (v0.99.12): o golpe de 240 para na vida
}
{
 // A Elish cura aliados (v0.91.0), então o Daztirry fica na mesma equipe.
 const {s,a}=fixture(['Elish','Daztirry'],['Unicorn']),t=s.cards[1];t.hp=t.maxHp-17;
 const healing=M.resolveHits(s,()=>use(s,a,'heal',t));
 assert.equal(t.hp,t.maxHp);assert.deepEqual(healing.heals,[{target:t.id,value:17,source:a.id}]);
 const oni=fixture(['Daztirry','Mike'],['Unicorn']),daz=oni.a,ally=oni.s.cards[1];
 assert.equal(M.attackPower(oni.s,ally),ally.atk,'Adrenalina Oni does not buff allies.');
 assert.equal(M.attackPower(oni.s,daz),daz.atk);
 daz.lease=oni.s.turnNumber+3;
 assert.equal(M.attackPower(oni.s,daz),daz.atk+30,'Daztirry gains +30 ATQ only while Oni is active.');
 const fatal=fixture(['Mike'],['Daztirry']);fatal.t.hp=1;const beforeTurn=fatal.s.turnNumber;
 attack(fatal.s,fatal.a,fatal.t);
 assert.equal(fatal.t.hp,1,'Daztirry survives a fatal hit.');
 assert.equal(fatal.t.lease,beforeTurn+4,'Oni protects Daztirry for four subsequent turns.');
}
{
 let setup;dice(1,()=>{setup=fixture(['Rayvilin'],['Mike']);});const {s,a,t}=setup;
 assert(t.status.some(e=>e.type==='stone'));
 dice(2,()=>use(s,s.cards[5],'rescue',t));
 assert(!t.status.some(e=>e.type==='stone'));
 dice(3,()=>attack(s,a,t));waitUntil(s,()=>!t.hp);
}
{
 const {s,a,t}=fixture(['Unicorn'],['Sarck']);assert.equal(t.hp,260);attack(s,a,t);assert.equal(a.hp,0);
 const lethal=fixture(['Petra'],['Sarck']);attack(lethal.s,lethal.a,lethal.t);assert.equal(lethal.t.hp,0);assert.equal(lethal.a.hp,220);
 for(const ally of ['Zédia','Daztirry']){
  const protectedSarck=fixture(['Petra'],['Sarck',ally]);
  const {s,a,t}=protectedSarck;
  turn(s,a);
  const {result,hits}=M.resolveHits(s,()=>M.attack(s,a.id,t.id,1));
  assert(result.defeated,ally);
  assert.equal(t.hp,0,ally);
  assert.equal(a.hp,a.maxHp,ally);
  assert(!hits.some(hit=>hit.reaction==='jumpscare'),ally);
 }
 const immortal=fixture(['Mike'],['Unicorn','Zédia']);immortal.t.hp=20;
 attack(immortal.s,immortal.a,immortal.t);assert.equal(immortal.t.hp,1);
}
{
 const {s,a,t}=fixture(['Mike','Fonior'],['Unicorn']);const soul=s.cards[1],before=soul.maxHp;t.hp=5;
 attack(s,a,t);assert.equal(soul.maxHp,before+40);assert.equal(soul.souls,1);
 const sleep=fixture(['Rayyb'],['Mike']);dice(6,()=>{use(sleep.s,sleep.a,'sleep',sleep.t);waitUntil(sleep.s,()=>M.current(sleep.s)===sleep.t);});
 assert.equal(sleep.s.blockedTurn,'Dormindo');M.pass(sleep.s,2);
 dice(1,()=>waitUntil(sleep.s,()=>M.current(sleep.s)===sleep.t));assert(!sleep.s.blockedTurn);
}
{
 // v0.74.0: a troca põe o WOHS em campo com a vida da própria carta (160); o Dashow descansa e recupera 15 por turno.
 const {s,a}=fixture(['Dashow Only'],['Mike']);a.hp=100;use(s,a,'switch',a);assert.equal(a.name,'WOHS');assert.equal(a.hp,160);assert.equal(a.reserveHp,115);use(s,a,'switch',a);assert.equal(a.name,'Dashow Only');assert.equal(a.hp,115);
 const guard=fixture(['Z-Zus','Unicorn'],['Mike']);const ally=guard.s.cards[1];
 use(guard.s,guard.a,'protect',ally);dice(6,()=>attack(guard.s,guard.t,ally));   // d6 = 6: sem tributo de Destroyer
 assert.equal(ally.hp,ally.maxHp);assert.equal(guard.a.hp,guard.a.maxHp-Math.round(guard.t.atk*0.8));
}
{
 const {s,a}=fixture(['P.ULLYS'],['Z-Zus','Unicorn','Mike','DD-X']);dice(6,()=>attack(s,a,s.cards[5]));
 assert.deepEqual(s.cards.slice(4).map(c=>c.maxHp-c.hp),[48,300,60,0]);
 const all=fixture(['Eletric'],['Nully']);dice(6,()=>attack(all.s,all.a,all.t));   // sem esquiva da Nully (Assassin)
 assert(all.s.cards.slice(4).every(c=>c.maxHp-c.hp===Math.min(c.maxHp,200)));   // v0.90.1: 3000w com 200 de ataque
}
{
 const {s,a,t}=fixture(['Sam'],['Elish']);
 dice(1,()=>assert.equal(attack(s,a,t).damage,40));
 const faces=[1,2,3,4,5,6,1],original=Math.random;
 try{
  let i=0;Math.random=()=>(faces[i++]-.5)/6;
  const plan=M.prepareCombo(a,t);assert.deepEqual(plan,faces);turn(s,a);
  assert.equal(M.attack(s,a.id,t.id,1,'player',null,plan).damage,240);
  assert.equal(i,7);
 }finally{Math.random=original;}
 const shark=fixture(['Mike'],['Endrik']);shark.t.hp=20;dice(2,()=>attack(shark.s,shark.a,shark.t));assert.equal(shark.a.hp,0);
}
{
 const {s,a,t}=fixture(['Jonh'],['Nully']);use(s,a,'guitar',t);assert.equal(t.maxHp-t.hp,30);   // v0.99.12: a guitarra causa 30
 turn(s,a);assert(M.attackTarget(s,a.id,t.id),'v0.99.12: Jonh pode recuperar e atacar na mesma ação');use(s,a,'release',a);assert(!t.status.some(e=>e.type==='guitar'));
 const barn=fixture(['Barn'],['Mike']);use(barn.s,barn.a,'hypnosis',barn.t);turn(barn.s,barn.a);assert(!M.attackTarget(barn.s,barn.a.id,barn.t.id));use(barn.s,barn.a,'release',barn.a);assert(!barn.t.status.length);
}
{
 const {s,a,t}=fixture(['Nully'],['Nully']);dice(1,()=>assert.equal(attack(s,a,t).damage,50));dice(6,()=>assert(attack(s,a,t).defeated));   // v0.99.12: 50 por face
 const fire=fixture(['Chama'],['Linix']);dice(3,()=>attack(fire.s,fire.a,fire.t));assert.equal(fire.t.maxHp-fire.t.hp,0);   // Linix (570 PV) aguenta os 6 pulsos de 50
 for(let i=0;i<6;i++)M.pass(fire.s,i);assert.equal(fire.t.maxHp-fire.t.hp,300);assert(!fire.t.status.some(e=>e.type==='burn'));
 // Sem Suporte na equipe de quem ataca: o tributo de cura do Suporte mascararia a queimadura (3 × 35).
 const counter=fixture(['DD-X','Mike','Petra','Linix'],['Chama']);dice(3,()=>attack(counter.s,counter.a,counter.t));
 for(let i=0;i<3;i++)M.pass(counter.s,i);assert.equal(counter.a.maxHp-counter.a.hp,105);
 // v1.4.0 · Voadora (referência do autor): o d6 rola antes; 1 ou 2 acerta (+80) e atordoa por 3 vezes do alvo; 3 a 6 erra.
 const kick=fixture(['Stally'],['Elish']);dice(1,()=>use(kick.s,kick.a,'kick',kick.t));   // a Nully (VEL 9) esquivaria automático
 const stun=kick.t.status.find(e=>e.type==='stun');
 assert(stun);assert.equal(stun.ownTurns,3);assert.equal(stun.turns,undefined);assert.equal(kick.t.maxHp-kick.t.hp,kick.a.atk+80);
 assert.equal(kick.a.atk,90);assert.equal(kick.t.maxHp-kick.t.hp,170);
 const miss=fixture(['Stally'],['Elish']);dice(3,()=>use(miss.s,miss.a,'kick',miss.t));
 assert.equal(miss.t.hp,miss.t.maxHp);assert(!miss.t.status.some(e=>e.type==='stun'));
}
{
 const {s,a,t}=fixture(['Unicorn'],['Petra']);assert.equal(t.speed,7);attack(s,a,t);assert.equal(t.atk,190);assert.equal(t.speed,4);
 assert.equal(M.wearLevel(100),2);t.hp=149;attack(s,a,t);assert.equal(t.atk,70);assert.equal(t.speed,2);
 const fish=fixture(['DD-X'],['Elish']);dice(3,()=>use(fish.s,fish.a,'fish',fish.t));assert.equal(fish.t.maxHp-fish.t.hp,280);   // v0.99.12: 4 peixes de 70
}
console.log('PASS 30 perfis: alvos, área, reações, marcas, cura, imunidade, controle, prioridades e dados.');

// A single die controls both the katana animation and damage at impact.
for(const controller of ['bot','player']){
 for(let face=1;face<=6;face++){
  const {s,a,t}=fixture(['Nully'],['Unicorn']);   // o Mike anularia o corte com a Retaguarda (Nully é Assassin)
  turn(s,a);s.singlePlayer=true;a.controller=controller;
  t.hp=face===2?10:300;
  let plan;
  dice(face,()=>{plan=M.prepareKatana(s,a,t);});
  assert.equal(plan.brutal,face===6);
  const before=t.hp;
  dice(face===6?1:6,()=>assert(M.attack(s,a.id,t.id,3,controller,plan)));
  assert.equal(s.events.filter(e=>e.type==='dado').length,1);
  assert.equal(before-t.hp,face===6?before:Math.min(before,50*face));   // v0.99.5: 50 × o dado
 }
}
// Execução do 6: o golpe brutal só aparece quando derruba de verdade. A Zédia segura o aliado com 1 PV; o Daztirry ao lado
// não protege ninguém; o Z-Zus recebe no lugar do aliado e, como Tank, perde só 30% da vida máxima.
for(const guard of ['Zédia','Daztirry','Z-Zus']){
 const {s,a,t}=fixture(['Nully'],['Unicorn',guard]);
 const protector=s.cards[5];if(guard==='Z-Zus')use(s,protector,'protect',t);
 turn(s,a);
 dice(6,()=>{
  const plan=M.prepareKatana(s,a,t);
  assert.equal(plan.brutal,guard==='Daztirry',guard);
  assert.equal(plan.recipient,guard==='Z-Zus'?protector.id:t.id);
  M.attack(s,a.id,t.id,3,'player',plan);
  if(guard==='Z-Zus'){assert.equal(t.hp,t.maxHp);assert.equal(protector.maxHp-protector.hp,Math.round(protector.maxHp*0.30));}
  else assert.equal(t.hp,guard==='Zédia'?1:0);
 });
}
{
 const {s,a,t}=fixture(['Nully'],['Zeneerian']);
 assert.equal(M.prepareKatana(s,a,t),null);
 dice(6,()=>assert.equal(attack(s,a,t).damage,a.baseAtk));
 assert(!s.events.some(e=>e.type==='dado'&&e.text.startsWith('Nully')),'sem dado da katana (os do Zeneerian são da defesa dele)');
}
{
 let setup;dice(6,()=>{setup=fixture(['Rayvilin'],['Striker']);});const {s,a,t}=setup;turn(s,a);
 assert(!M.options(s,a).some(o=>o.target===t.id));
 assert(!M.useSkill(s,a.id,'stone',t.id,1));
 a.speed=t.speed;assert(M.attackTarget(s,a.id,t.id));
}
{
 const {s,a,t}=fixture(['Stally','DD-X'],['Vaglar','Z-Zus']);
 t.hp=t.maxHp=600;
 dice(1,()=>use(s,a,'kick',t));use(s,s.cards[1],'fish',t);assert.equal(t.hp,0);
 const guard=fixture(['Mike'],['Vaglar','Z-Zus']);
 use(guard.s,guard.s.cards[5],'protect',guard.t);
 attack(guard.s,guard.a,guard.t);attack(guard.s,guard.a,guard.t);
 assert.equal(guard.t.hp,guard.t.maxHp);
 const missed=fixture(['Mike','Sam'],['Vaglar']);missed.t.hp=missed.t.maxHp=300;   // Mike (270) não derruba sozinho
 dice(6,()=>attack(missed.s,missed.a,missed.t));
 dice(1,()=>attack(missed.s,missed.s.cards[1],missed.t));
 assert.equal(missed.t.hp,0);
}
{
 // v0.99.12: a guitarra crava 30 e pulsa mais 30 a cada turno corrido; o aliado bate cheio (d6 = 6: sem tributo).
 // Daztirry: sem esquiva (como a Nully) e sem o tributo de cura do Suporte (como a Elish).
 const {s,a,t}=fixture(['Jonh','Mike'],['Daztirry']);use(s,a,'guitar',t);
 let hit;dice(6,()=>{hit=attack(s,s.cards[1],t);});
 assert.equal(hit.damage,s.cards[1].atk);
 assert.equal(t.maxHp-t.hp,30+30+s.cards[1].atk);
}
{
 const {s,a,t}=fixture(['Barn'],['Mike','Sam']);use(s,a,'hypnosis',t);
 use(s,a,'hypnosis',s.cards[5]);
 assert(!t.status.some(e=>e.type==='hypnosis'));assert(s.cards[5].status.some(e=>e.type==='hypnosis'));
}
{
 const {s,a}=fixture(['Fonior','Mike','Elish','DD-X'],['Unicorn','Rayyb','Sam','Linix']);
 const base=a.maxHp;
 for(const victim of s.cards.filter(c=>c!==a&&c.art!==id('Mike'))){
  const hitter=s.cards.find(c=>c.hp&&c!==a&&c.speed!==null&&c.team!==victim.team&&c.atk>0)||a;
  victim.hp=1;dice(6,()=>attack(s,hitter,victim));   // 6: sem Parry nem esquiva
 }
 assert.equal(a.souls,6);assert.equal(a.maxHp,base+240);assert.equal(a.atk,200+6*5);   // +5 ATQ por alma (carta atual)
}
console.log('PASS revisão: seis faces da katana para jogador e bot, proteções, alvo imune, mira, Cardume, Voadora, livro, Hipnose, guitarra e acúmulo de almas.');

// Exercise each active choice through the same authorization and turn path for both sides.
const activeCases=[
 ['Elish','heal'],['Rayyb','sleep'],
 ['Dashow Only','switch'],['Z-Zus','protect'],['Jonh','guitar'],['Barn','hypnosis'],
 ['Stally','kick'],['DD-X','fish']
];
for(const [name,action] of activeCases){
 for(const controller of ['player','bot']){
  const {s,a,t}=fixture([name],['Mike']);
  s.singlePlayer=true;s.playerId=controller==='player'?a.id:s.cards[1].id;
  for(const c of s.cards)c.controller=c.id===s.playerId?'player':'bot';
  const target=action==='switch'?a:action==='protect'||action==='heal'?s.cards[1]:t;   // a Elish cura aliados (v0.91.0)
  if(action==='heal')target.hp-=100;
  turn(s,a);
  const wrong=controller==='bot'?'player':'bot',before=s.turnNumber;
  assert.deepEqual(M.options(s,a,wrong),[]);
  assert.equal(M.useSkill(s,a.id,action,target.id,1,wrong),false);
  assert(M.options(s,a,controller).some(o=>o.action===action&&o.target===target.id),name+' · '+controller+' · '+JSON.stringify(M.options(s,a,controller).map(o=>o.action+':'+o.target)));
  dice(2,()=>assert(M.useSkill(s,a.id,action,target.id,1,controller)));
  assert.equal(s.turnNumber,before+(action==='protect'?0:1),name+' · '+controller);   // v0.99.12: o Z-Zus protege e ainda pode atacar
 }
}
console.log('PASS 11 ações das fichas em ambos os controles, autorização e consumo de um turno por uso.');

{
 const {s,a,t}=fixture(['Unicorn','Sam','Zeneerian','Sarck'],['Mike']);
 const ally=s.cards[1],hp=ally.maxHp;turn(s,a);
 assert(!M.options(s,a).some(o=>o.target===s.cards[2].id||o.target===a.id));
 use(s,a,'celestial',ally);assert.equal(ally.hp,hp+90);assert.equal(ally.maxHp,hp+90);
 assert.equal(M.effectiveSpeed(ally),4);assert.equal(M.attackPower(s,ally),40+35);
 dice(2,()=>assert.equal(attack(s,ally,t).damage,75));
 turn(s,a);assert(!M.useSkill(s,a.id,'celestial',s.cards[3].id,3));
 s.phase='round-end';M.continueRound(s,4);assert.equal(s.cards[1].maxHp,hp);assert.equal(M.effectiveSpeed(s.cards[1]),3);
 turn(s,s.cards[0]);assert(M.options(s,s.cards[0]).some(o=>o.action==='celestial'));
 const immune=fixture(['Sam'],['Zeneerian']);let soco;dice(6,()=>{soco=attack(immune.s,immune.a,immune.t);});assert.equal(soco.damage,40);   // 6: sem Parry nem esquiva do Zeneerian
 const claws=fixture(['Linix'],['Mike']);claws.t.maxHp=501;claws.t.hp=320;
 assert.equal(attack(claws.s,claws.a,claws.t).damage,Math.round(claws.t.maxHp*.45));
}
console.log('PASS Mega Combo, Punch, Afiação 5 e Estrela Celeste com bônus, imunidade e reinício de rodada.');
{
 const {s,a,t}=fixture(['Mike','Rayvilin'],['Cavaleiro']);
 s.playerId=a.id;
 const ally=s.cards[1];
 ally.hp-=100;
 s.supports.blue=[{id:'bandeide',status:'ready'},{id:'na-moleira',status:'ready'},{id:'escudo-volatil',status:'ready'}];
 turn(s,t);
 assert.equal(M.activateSupport(s,0,ally.id,1),null,'Enemy turns cannot use the player hand.');
 turn(s,ally);
 const first=s.turnNumber;
 const healing=M.resolveHits(s,()=>M.activateSupport(s,0,ally.id,2));
 assert.equal(healing.result.healed,70);assert.deepEqual(healing.heals,[{target:ally.id,value:70,source:undefined}]);
 assert.equal(M.current(s),ally);
 assert.equal(s.turnNumber,first);
 for(let i=1;i<=3;i++){
  assert(M.pass(s,2+i));
  assert.equal(s.turnNumber,first+i);
  if(i<3)assert.match(M.supportReason(s,1,a.id),/Aguarde (?:seu turno|\d turno)/);
 }
 turn(s,a);
 assert(M.activateSupport(s,1,a.id,6));
 assert.equal(M.activateSupport(s,2,a.id,6),null,'Cooldown is shared by the whole hand.');
}
{
 const {s,a,t}=fixture(['Penxy'],['Cavaleiro']);
 turn(s,a);
 for(let cycle=0;cycle<3;cycle++){
  assert(M.attack(s,a.id,t.id,cycle+1),'The player can attack on each successive turn.');
  waitUntil(s,()=>M.current(s)===a);
 }
}
console.log('PASS apoios em turno aliado, intervalo de três turnos e ataques do jogador em ciclos consecutivos.');
