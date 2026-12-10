// v0.79.0: quando uma forma do Dashow Only cai, a outra assume o lugar com a vida da reserva e perde a troca.
const assert=require('node:assert/strict'),M=require('../js/penxy/battle.js');
const idx=n=>M.roster.indexOf(n);
function battle(){const s=M.create(false);assert(M.start(s,0,{blue:['Dashow Only','Sam','Elish','Zuri'].map(idx),red:['Endrik','Petra','Cavaleiro','DD-X'].map(idx)}));for(const c of s.cards)c.status=[];return s;}
const turnOf=(s,c)=>{s.cursor=s.order.indexOf(c.id);s.blockedTurn='';};
// Dashow cai: o WOHS (reserva cheia, 160) assume o lugar.
{const s=battle(),d=s.cards.find(c=>c.skill==='switch'),e=s.cards.find(c=>c.name==='Endrik');d.hp=10;turnOf(s,e);
 const move=M.resolveHits(s,()=>M.attack(s,e.id,d.id,10));
 assert.equal(move.result.defeated,false,'A carta continua em campo');
 assert.deepEqual([d.name,d.role,d.hp,d.maxHp,d.atk,d.speed,!!d.secondForm],['WOHS','Assassin',160,160,130,7,true]);
 assert.equal(d.switchLost,true);assert.equal(d.reserveHp,undefined);
 assert.deepEqual(move.formFalls,[{id:d.id,fallen:'Dashow Only',entered:'WOHS'}]);
 assert(s.events.some(e=>/Dashow Only caiu: WOHS assume o lugar e perde a troca/.test(e.text)));
 turnOf(s,d);assert(!M.options(s,d,'bot').some(o=>o.action==='switch'),'Sem a habilidade de troca');
 // A segunda queda elimina de vez.
 d.hp=10;e.speed=9;turnOf(s,e);const r=M.attack(s,e.id,d.id,20);assert(r.defeated);assert.equal(d.hp,0);}
// WOHS em campo cai: o Dashow volta com a vida que tinha na reserva.
{const s=battle(),d=s.cards.find(c=>c.skill==='switch'),e=s.cards.find(c=>c.name==='Endrik');turnOf(s,d);d.hp=300;assert(M.useSkill(s,d.id,'switch',d.id,5,'bot'));
 const reserve=d.reserveHp;d.hp=5;e.speed=9;turnOf(s,e);M.attack(s,e.id,d.id,10);
 assert.deepEqual([d.name,d.hp,d.switchLost],['Dashow Only',reserve,true]);}
// Execução também conta como queda (I Magnum do Sheriff).
{const s=M.create(false);assert(M.start(s,0,{blue:['Sheriff','Sam','Elish','Zuri'].map(idx),red:['Dashow Only','Petra','Cavaleiro','DD-X'].map(idx)}));for(const c of s.cards)c.status=[];
 const sh=s.cards.find(c=>c.name==='Sheriff'),d=s.cards.find(c=>c.skill==='switch');turnOf(s,sh);
 // Tank: a execução vira 30% da vida máxima (216 dos 720 PV de v0.99.12); com 100 PV, ela derruba o Dashow.
 d.hp=100;const r=M.attack(s,sh.id,d.id,10,null,null,null,null,0,{face:1});assert.equal(d.name,'WOHS');assert(d.hp>0);assert.equal(r.defeated,false);}
console.log('PASS Dashow Only: a forma que cai é substituída pela outra (com a vida da reserva), que perde a troca; a segunda queda elimina.');
