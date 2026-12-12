// v1.4.1 (regra do autor): o Fighter dá no máximo 3 Parry seguidos. No golpe seguinte a postura quebra: sem d6, ele sofre o
// golpe e a sequência zera; depois volta a tentar o Parry. Um Parry que falha no d6 também zera a sequência.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const M=require('../js/penxy/battle');
const id=name=>M.roster.indexOf(name);
function fixture(blue,red){
 const team=names=>[...new Set([...names,'Unicorn','Mike','DD-X','Elish'])].slice(0,4).map(id);
 const s=M.create(false);assert(M.start(s,0,{blue:team(blue),red:team(red)}));
 return s;
}
function turn(s,c){s.cursor=s.order.indexOf(c.id);s.blockedTurn='';assert.equal(M.current(s),c);}
function dice(n,run){const rand=Math.random;try{Math.random=()=>((n-.5)/6);return run();}finally{Math.random=rand;}}
const parried=(move,t)=>move.defenses.some(d=>d.kind==='parry'&&d.target===t.id);
assert.equal(M.PARRY_STREAK,3);

{
 const s=fixture(['Elish'],['Stally']),a=s.cards[0],t=s.cards[4];
 assert.equal(a.name,'Elish');assert.equal(t.name,'Stally');assert.equal(t.role,'Fighter');
 const hit=face=>dice(face,()=>{turn(s,a);return M.resolveHits(s,()=>{assert(M.attack(s,a.id,t.id,1));return true;});});
 // Três Parry seguidos.
 for(let i=1;i<=3;i++){const before=t.hp,move=hit(1);assert(parried(move,t),'Parry '+i);assert.equal(t.hp,before);assert.equal(t.parryStreak,i);assert.equal(move.postures.length,0);}
 // O quarto golpe quebra a postura: nem rola o d6 e o dano entra.
 {const before=t.hp,events=s.events.length,move=hit(1);
  assert(!parried(move,t));assert.deepEqual(move.postures.map(p=>[p.source,p.target]),[[a.id,t.id]]);
  assert(t.hp<before,'sofre o golpe');assert.equal(t.parryStreak,0);
  const novos=s.events.slice(0,s.events.length-events).map(e=>e.text);
  assert(novos.includes('Stally quebrou a postura depois de 3 Parry seguidos e sofre o golpe de Elish.'));
  assert(!novos.includes('Stally tirou 1 no d6.'),'postura quebrada não rola o dado');}
 // Depois volta a defender.
 {const before=t.hp,move=hit(1);assert(parried(move,t));assert.equal(t.hp,before);assert.equal(t.parryStreak,1);}
 // Um Parry que falha no d6 zera a sequência.
 hit(1);assert.equal(t.parryStreak,2);
 {const before=t.hp,move=hit(6);assert(!parried(move,t));assert(t.hp<before);assert.equal(t.parryStreak,0);assert.equal(move.postures.length,0);}
 for(let i=1;i<=3;i++){assert(parried(hit(1),t));}
 assert.equal(hit(1).postures.length,1);
}
// O Destroyer ignora o Parry e não mexe na sequência.
{
 const s=fixture(['Mike'],['Stally']),a=s.cards[0],t=s.cards[4];
 assert.equal(a.role,'Destroyer');t.parryStreak=2;
 dice(1,()=>{turn(s,a);return M.resolveHits(s,()=>M.attack(s,a.id,t.id,1));});
 assert.equal(t.parryStreak,2);
}
// Texto da regra no catálogo e mensagem da arena.
assert.match(read('js/ui/catalogo.js'),/no máximo 3 vezes seguidas; no golpe seguinte a postura quebra e ele sofre o dano, depois volta a defender/);
assert.match(read('js/penxy/interface.js'),/'Postura quebrada · '\+state\.cards\.find\(c=>c\.id===move\.postures\[0\]\.target\)\.name\+' fez '\+M\.PARRY_STREAK\+' Parry seguidos e sofre o golpe!'/);
console.log('PASS Postura: no máximo 3 Parry seguidos; o 4º golpe quebra a postura (sem d6, sofre o dano) e depois o Parry volta; falha no d6 zera; Destroyer não conta.');
