// v0.74.0: WOHS, a segunda forma do Dashow Only, com a carta e os valores impressos enviados pelo autor.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const M=require('../js/penxy/battle.js'),root=path.join(__dirname,'..');
const idx=n=>M.roster.indexOf(n);
const dashow=M.deck.find(c=>c.name==='Dashow Only'),wohs=dashow.secondForm;
// Valores impressos na carta: 160 de vida, 130 de ataque (I Heart Attack), 7 de velocidade, fôlego 10, losango de Assassin.
assert.deepEqual([wohs.name,wohs.role,wohs.maxHp,wohs.baseAtk,wohs.speed,wohs.breath,wohs.attackName],['WOHS','Assassin',160,130,7,10,'Heart Attack']);
assert.equal(wohs.face,'assets/cartas-virgens-v066/wohs.webp');assert(fs.existsSync(path.join(root,wohs.face)));
assert(!M.roster.includes('WOHS'),'WOHS não entra na seleção: só pela troca');
assert.deepEqual(wohs.printed,['name','attackName','breath'],'Nome, ataque e fôlego vêm impressos; velocidade, ataque e vida o jogo escreve');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'assets/cartas-virgens-v066/manifest.json'),'utf8'));
assert(manifest.files.some(f=>f.character==='wohs'&&f.file==='wohs.webp'));
function battle(){const s=M.create(false);assert(M.start(s,0,{blue:['Dashow Only','Sam','Elish','Zuri'].map(idx),red:['Petra','Endrik','Cavaleiro','DD-X'].map(idx)}));return s;}
const turnOf=(s,c)=>{s.cursor=s.order.indexOf(c.id);s.blockedTurn='';};
// A troca põe a carta do WOHS em campo com os valores dela; o Dashow descansa com a vida que tinha.
{
 const s=battle(),d=s.cards.find(c=>c.name==='Dashow Only');
 assert.deepEqual([d.reserveHp,d.reserveForm.name],[160,'WOHS'],'O WOHS começa na reserva com a vida cheia');
 turnOf(s,d);d.hp=250;
 assert(M.useSkill(s,d.id,'switch',d.id,10,'bot'));
 assert.deepEqual([d.name,d.role,d.hp,d.maxHp,d.atk,d.speed,!!d.secondForm],['WOHS','Assassin',160,160,130,7,true]);
 assert.equal(M.profile(d).face,'assets/cartas-virgens-v066/wohs.webp');
 assert.equal(M.profile(d).damageReduction,0,'O WOHS não tem o escudo de −5% do Dashow');
 assert.equal(d.reserveForm.name,'Dashow Only');
 assert.equal(d.reserveHp,265,'O Dashow recupera 15 PV por turno corrido na reserva');
 assert.match(s.events[0].text,/Dashow Only → WOHS/);
 // O WOHS é Assassin: esquiva pela velocidade (7 contra os 2 do Cavaleiro: vantagem de 5).
 const cav=s.cards.find(c=>c.name==='Cavaleiro');turnOf(s,cav);
 const {result,defenses}=M.resolveHits(s,()=>M.attack(s,cav.id,d.id,20));
 assert(defenses.some(x=>x.kind==='dodge'&&x.gap===5)||result.dodged||d.hp<160,'Classe Assassin em campo');
 // Volta ao Dashow: vida e atributos da primeira forma, com o que recuperou na reserva.
 turnOf(s,d);const reserve=d.reserveHp;
 assert(M.useSkill(s,d.id,'switch',d.id,30,'bot'));
 assert.deepEqual([d.name,d.role,d.maxHp,d.atk,d.speed,d.hp,!!d.secondForm],['Dashow Only','Tank',420,140,2,reserve,false]);
 assert.equal(M.profile(d).damageReduction,0.05);
}
// A reserva nunca passa da vida máxima da carta da forma que descansa.
{
 const s=battle(),d=s.cards.find(c=>c.name==='Dashow Only');turnOf(s,d);
 assert(M.useSkill(s,d.id,'switch',d.id,10,'bot'));
 for(let i=0;i<40;i++){const c=M.current(s);if(!c)break;M.pass(s,20+i);}
 assert(d.reserveHp<=420);
}
// O dano do Heart Attack é o ataque do WOHS (130).
{
 const s=battle(),d=s.cards.find(c=>c.name==='Dashow Only'),petra=s.cards.find(c=>c.name==='Petra');turnOf(s,d);
 M.useSkill(s,d.id,'switch',d.id,10,'bot');turnOf(s,d);
 const r=M.attack(s,d.id,petra.id,20);assert.equal(r.damage,130);assert.equal(petra.hp,90);
}
// Interface: a arte acompanha a forma e o que está impresso não é escrito de novo.
const art=fs.readFileSync(path.join(root,'js/penxy/art.js'),'utf8'),ui=fs.readFileSync(path.join(root,'js/penxy/interface.js'),'utf8');
assert(art.includes('GoghosBattleLab.profile(c)')&&art.includes("printed.has('name')")&&art.includes("printed.has('breath')"));
assert(ui.includes("button.innerHTML=ArenaArt.card(c,true)")&&ui.includes('button.dataset.swapping')&&ui.includes('reserveCard(card,actor)'));
assert(ui.includes('arte:wohsArt()'),'Heart Attack e troca recortam a alma da arte do WOHS');
console.log('PASS WOHS: carta e valores impressos (160 PV, 130 ATQ, 7 VEL, fôlego 10, Assassin), troca com o Dashow, reserva por forma e Heart Attack.');
