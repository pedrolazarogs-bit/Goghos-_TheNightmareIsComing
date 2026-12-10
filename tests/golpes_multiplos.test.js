// v1.0.0: ataques com vários golpes avaliam esquiva e Parry em cada golpe, separadamente. O golpe defendido não causa
// dano; os outros causam. O Destroyer continua ignorando o Parry (tests/regras_classes.test.js) e o Mago, a esquiva.
const assert=require('node:assert/strict');
const M=require('../js/penxy/battle.js');
const idx=n=>M.roster.indexOf(n);
const FILLER=['Elish','Zuri','Unicorn','Cavaleiro','Z-Zus','Barn'];
function duel(attacker,defender){
 const blue=[attacker,...FILLER.filter(n=>n!==attacker&&n!==defender)].slice(0,4),red=[defender,...FILLER.filter(n=>!blue.includes(n)&&n!==defender)].slice(0,4);
 const s=M.create(false);assert(M.start(s,0,{blue:blue.map(idx),red:red.map(idx)}));
 for(const c of s.cards){c.status=[];if(c.skill==='protect')c.link=null;}
 const a=s.cards.find(c=>c.team==='blue'&&c.name===attacker),d=s.cards.find(c=>c.team==='red'&&c.name===defender);
 s.cursor=s.order.indexOf(a.id);s.blockedTurn='';
 // A marca do Draktar é sorteada no início; com ela no defensor, o ataque vira o golpe único da Caça-clisma.
 if(a.skill==='hunt')a.link=s.cards.find(c=>c.team==='red'&&c!==d&&c.hp).id;
 return {s,a,d};
}
// Dados em sequência: cada chamada de Math.random devolve o próximo valor (o d6 é floor(r·6)+1).
function withRolls(list,fn){const real=Math.random;let i=0;Math.random=()=>list[Math.min(i++,list.length-1)];try{return fn();}finally{Math.random=real;}}
const face=f=>(f-1)/6+0.01;
const blows=move=>move.series.flatMap(x=>x.strikes);
// 1) Draktar (Assassin, 2 golpes) contra Sam (Fighter, Parry 1–5): o Parry é rolado em cada golpe.
{
 const seen=new Set();
 for(const [f1,f2] of [[1,6],[6,1],[1,1],[6,6]]){
  const {s,a,d}=duel('Draktar','Sam'),hp=d.hp;
  const move=withRolls([face(f1),face(f2),face(6),face(6)],()=>M.resolveHits(s,()=>M.attack(s,a.id,d.id,10)));
  const b=blows(move);
  assert.equal(b.length,2,'dois golpes');
  const parries=move.defenses.filter(x=>x.kind==='parry');
  same(b.map(x=>x.parried),[f1<=5,f2<=5],'cada golpe com o próprio dado: '+f1+','+f2);
  same(parries.map(x=>x.strikeIndex),b.map((x,i)=>x.parried?i:-1).filter(i=>i>=0),'cada Parry marcado no próprio golpe (a arena sincroniza a animação por golpe)');
  assert.equal(hp-d.hp,b.reduce((t,x)=>t+x.damage,0),'só os golpes que passaram causam dano');
  for(const x of b)if(x.parried)assert.equal(x.damage,0);else assert(x.damage>0);
  seen.add(b.map(x=>x.parried?'P':'D').join(''));
 }
 assert(seen.has('PD')&&seen.has('DP'),'um golpe defendido e o outro não, nas duas ordens');
}
// 2) DD-X (Fighter, 2 golpes) contra Penxy (Assassin) um pouco mais rápida: a esquiva por dado é rolada em cada golpe.
{
 const outcomes=new Set();
 for(let k=0;k<60;k++){
  const {s,a,d}=duel('DD-X','Penxy');d.speed=a.speed+2;
  const move=M.resolveHits(s,()=>M.attack(s,a.id,d.id,10));
  const b=blows(move);if(b.length!==2)continue;
  const dodges=move.defenses.filter(x=>x.kind==='dodge');
  same(dodges.map(x=>x.strikeIndex),b.map((x,i)=>x.dodged?i:-1).filter(i=>i>=0),'cada esquiva marcada no próprio golpe');
  outcomes.add(b.map(x=>x.dodged?'E':'D').join(''));
  for(const x of b)if(x.dodged)assert.equal(x.damage,0);
 }
 assert(outcomes.has('ED')||outcomes.has('DE'),'esquiva de um golpe e leva o outro: '+[...outcomes]);
}
function same(a,b,m){assert.deepEqual(a,b,m);}
console.log('PASS golpes múltiplos: esquiva e Parry avaliados em cada golpe, dano só nos golpes que passam.');
