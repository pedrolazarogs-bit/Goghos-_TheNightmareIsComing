// Sheriff verde (v0.72.0): I Magnum (d6: 1–3 elimina, 4–6 erra) e Duelista (quem ataca rola: 4–6 é eliminado).
const assert=require('node:assert/strict');
const M=require('../js/penxy/battle.js');
const idx=n=>M.roster.indexOf(n);
const sheriff=M.deck.find(c=>c.name==='Sheriff');
assert.deepEqual([sheriff.role,sheriff.skill,sheriff.maxHp,sheriff.baseAtk,sheriff.speed,sheriff.breath,sheriff.attackName,sheriff.title],['Assassin','duel',190,null,5,3,'Magnum','Duelista']);
assert.equal(sheriff.face,'assets/cartas-virgens-v066/sheriff-verde.webp');
function battle(blue,red){const s=M.create(false);assert(M.start(s,0,{blue:blue.map(idx),red:red.map(idx)}));return s;}
const turnOf=(s,c)=>{s.cursor=s.order.indexOf(c.id);s.blockedTurn='';};
const by=(s,n)=>s.cards.find(c=>c.name===n);
// Magnum
for(const [face,dead] of [[1,true],[3,true],[4,false],[6,false]]){
 // Petra (Destroyer) não tem parry nem esquiva: o resultado depende só do Magnum.
 const s=battle(['Sheriff','Z-Zus','Elish','Zuri'],['Petra','Endrik','Cavaleiro','DD-X']),sh=by(s,'Sheriff'),petra=by(s,'Petra');
 turnOf(s,sh);
 assert(M.attackTarget(s,sh.id,petra.id),'O Sheriff ataca mesmo com ATQ “—”');
 const r=M.attack(s,sh.id,petra.id,10,null,null,null,null,0,{face});
 assert.equal(r.magnum.dado,face);assert.equal(r.magnum.eliminou,dead);assert.equal(petra.hp===0,dead,'Magnum '+face);
}
// Mike anula o Magnum (Assassin) e a imortalidade de Zédia segura a eliminação.
{const s=battle(['Sheriff','Z-Zus','Elish','Zuri'],['Mike','Endrik','Petra','DD-X']),sh=by(s,'Sheriff'),mike=by(s,'Mike');turnOf(s,sh);
 const r=M.attack(s,sh.id,mike.id,10,null,null,null,null,0,{face:2});assert.equal(r.magnum.eliminou,false);assert.equal(mike.hp,mike.maxHp);}
{const s=battle(['Sheriff','Z-Zus','Elish','Zuri'],['Zeneerian','Endrik','Petra','DD-X']),sh=by(s,'Sheriff'),z=by(s,'Zeneerian');turnOf(s,sh);
 const r=M.attack(s,sh.id,z.id,10,null,null,null,null,0,{face:1});assert(!r.magnum||r.magnum.eliminou===false);assert.equal(z.hp,z.maxHp,'Zeneerian ignora a habilidade (ou esquiva)');}
// Duelista
for(const [face,attackerDies] of [[1,false],[3,false],[4,true],[6,true]]){
 // Petra não tem efeito ao cair (o tubarão do Endrik, por exemplo, pode revidar a eliminação).
 const s=battle(['Sheriff','Z-Zus','Elish','Zuri'],['Petra','Endrik','Cavaleiro','DD-X']),sh=by(s,'Sheriff'),petra=by(s,'Petra');
 turnOf(s,petra);
 const before=sh.hp,r=M.attack(s,petra.id,sh.id,10,null,null,null,null,0,null,{face});
 assert.equal(petra.hp===0,attackerDies,'Duelista '+face);
 if(attackerDies){assert.deepEqual(r.duel,{dado:face,eliminou:true,damage:0});assert.equal(sh.hp,before,'O ataque não acontece');}   // v0.99.12: o duelo traz o dano (0 quando elimina)
 else assert(sh.hp<before,'Com 1–3 o ataque acerta');
}
// O Duelista substitui a esquiva: Sheriff mais rápido que o atacante não esquiva.
{const s=battle(['Sheriff','Z-Zus','Elish','Zuri'],['Cavaleiro','Endrik','Petra','DD-X']),sh=by(s,'Sheriff'),cav=by(s,'Cavaleiro');turnOf(s,cav);
 const r=M.attack(s,cav.id,sh.id,10,null,null,null,null,0,null,{face:2});assert.equal(r.dodged,false);assert(sh.hp<sh.maxHp);}
// Zeneerian ignora o Duelista. v0.99.3: a Presença atinge a cada turno corrido (não na vez dele), com 100 ou 115 no crítico.
{const s=battle(['Sheriff','Z-Zus','Elish','Zuri'],['Zeneerian','Endrik','Petra','DD-X']),sh=by(s,'Sheriff'),z=by(s,'Zeneerian');turnOf(s,z);
 assert.equal(M.prepareDuel(z,sh),null);const hp=sh.hp;assert.equal(M.attack(s,z.id,sh.id,10),null,'Zeneerian não ataca na própria vez');
 const {presence,defenses}=M.resolveHits(s,()=>M.pass(s,10));assert.equal(presence.length,1);assert(!defenses.some(d=>d.kind==='duel'));
 assert.equal(sh.hp,Math.max(0,hp-presence[0].damage),'Presença acerta sem Duelista');assert([100,115].includes(presence[0].damage));assert(z.hp>0);}
// Cardume (DD-X) também é ataque: cai no Duelista.
for(const [face,attackerDies] of [[2,false],[5,true]]){
 const s=battle(['Sheriff','Z-Zus','Elish','Zuri'],['DD-X','Endrik','Petra','Cavaleiro']),sh=by(s,'Sheriff'),dd=by(s,'DD-X');turnOf(s,dd);
 assert(M.options(s,dd,'bot').some(o=>o.action==='fish'&&o.target===sh.id),'DD-X pode usar o Cardume no Sheriff');
 const before=sh.hp,{result,defenses}=M.resolveHits(s,()=>M.useSkill(s,dd.id,'fish',sh.id,10,'bot',undefined,{face}));
 assert.equal(result,true);
 assert.deepEqual(defenses.filter(d=>d.kind==='duel').map(d=>[d.face,d.drawn]),[[face,face>=4]]);
 assert.equal(dd.hp===0,attackerDies,'Cardume × Duelista '+face);
 if(attackerDies)assert.equal(sh.hp,before);else assert(sh.hp<before||defenses.some(d=>d.kind==='dodge'));
}
// O bot do Sheriff tem alvo para atacar.
{const s=battle(['Sheriff','Z-Zus','Elish','Zuri'],['Sam','Endrik','Petra','DD-X']),sh=by(s,'Sheriff');turnOf(s,sh);
 assert(s.cards.filter(c=>c.team==='red').some(c=>M.attackTarget(s,sh.id,c.id,'bot')));}
console.log('PASS Sheriff: Magnum (1–3 elimina, 4–6 erra), Retaguarda e imunidade, Duelista (4–6 elimina o atacante, também no Cardume) no lugar da esquiva.');
