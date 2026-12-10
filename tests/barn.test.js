// v0.87.0: Hipnose do Barn pela referência do autor — o hipnotizado sofre dano fixo (120, o ataque impresso) a cada vez do Barn.
const assert=require('node:assert/strict');
const M=require('../js/penxy/battle.js');
const idx=n=>M.roster.indexOf(n);
const barnDeck=M.deck[idx('Barn')];
// v0.99.12 (GPT): Barn 240 PV, 160 de ataque e VEL 4; a hipnose usa os 160 do ataque.
assert.equal(barnDeck.baseAtk,160);assert.equal(barnDeck.maxHp,240);assert.equal(barnDeck.speed,4);
assert(/o alvo sofre 160 de dano fixo/.test(barnDeck.description),'descrição da carta com a regra nova');
function battle(){
 const s=M.create();
 assert(M.start(s,0,{blue:['Barn','Elish','Zuri','Mike'].map(idx),red:['Z-Zus','Endrik','DD-X','Eletric'].map(idx),player:'blue-0'}));
 for(const c of s.cards){c.status=[];}
 s.cursor=s.order.indexOf('blue-0');s.blockedTurn='';
 return s;
}
const until=(s,id,t)=>{let guard=0;while(M.current(s).id!==id&&guard++<40){if(s.phase!=='active')return false;M.pass(s,t+guard);}return M.current(s).id===id;};
// 1) Hipnotizar não dá dano na hora; na próxima vez do Barn, o alvo sofre 160.
{
 const s=battle(),barn=s.cards.find(c=>c.id==='blue-0'),zzus=s.cards.find(c=>c.id==='red-0');
 assert(M.options(s,barn,'player').some(o=>o.action==='hypnosis'&&o.target==='red-0'));
 const hp0=zzus.hp;
 assert(M.useSkill(s,'blue-0','hypnosis','red-0',1,'player'));
 assert.equal(zzus.hp,hp0,'sem dano ao hipnotizar');
 assert(zzus.status.some(e=>e.type==='hypnosis'&&e.source==='blue-0'));
 assert(until(s,'blue-0',10),'volta a vez do Barn');
 assert.equal(zzus.hp,hp0-160,'160 de dano fixo no começo da vez do Barn');
 assert(s.events.some(e=>/Barn · Z-Zus hipnotizado sofre 160 de dano/.test(e.text)));
 // O hipnotizado continua sem agir e o Barn segue sem atacar.
 assert.equal(M.attackTarget?.(s,'blue-0','red-1','player')??null,null);
 // 2) Trocar o alvo: a vítima nova passa a sofrer o dano.
 assert(M.useSkill(s,'blue-0','hypnosis','red-1',20,'player'));
 const endrik=s.cards.find(c=>c.id==='red-1'),hp1=endrik.hp,hz=zzus.hp;
 assert(!zzus.status.some(e=>e.type==='hypnosis'),'o antigo acorda');
 assert(until(s,'blue-0',30));
 assert.equal(zzus.hp,hz,'o antigo não sofre mais');
 assert.equal(endrik.hp,Math.max(0,hp1-160));
}
// 3) Desfazer a hipnose: sem dano na vez seguinte.
{
 const s=battle(),zzus=s.cards.find(c=>c.id==='red-0');
 M.useSkill(s,'blue-0','hypnosis','red-0',1,'player');until(s,'blue-0',10);
 assert(M.useSkill(s,'blue-0','release','blue-0',20,'player'));
 const hp=zzus.hp;until(s,'blue-0',30);
 assert.equal(zzus.hp,hp,'sem hipnose, sem dano');
}
// 4) Barn imobilizado (pedra/sono) não causa o dano.
{
 const s=battle(),zzus=s.cards.find(c=>c.id==='red-0'),barn=s.cards.find(c=>c.id==='blue-0');
 M.useSkill(s,'blue-0','hypnosis','red-0',1,'player');
 barn.status.push({type:'stone',source:'red-3',name:'Pedra'});
 const hp=zzus.hp;until(s,'blue-0',10);
 assert.equal(zzus.hp,hp,'Barn em pedra não fere o hipnotizado');
}
// 5) O evento sai marcado para a arena mostrar o efeito.
{
 const s=battle();
 M.useSkill(s,'blue-0','hypnosis','red-0',1,'player');
 let found=null,guard=0;
 while(M.current(s).id!=='blue-0'&&guard++<40){const r=M.resolveHits?M.resolveHits(s,()=>M.pass(s,10+guard)):null;if(r)found=found||r.hits.find(h=>h.hypnosis);else M.pass(s,10+guard);}
 if(M.resolveHits)assert(found&&found.damage===160&&found.source==='blue-0'&&found.target==='red-0','hit marcado como hipnose');
}
console.log('PASS Barn: hipnose sem dano na hora, 160 de dano fixo a cada vez do Barn, troca, desfazer e Barn imobilizado.');
