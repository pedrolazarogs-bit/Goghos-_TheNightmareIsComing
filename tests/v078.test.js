// v0.78.0: Tributo dos Destroyers (+15 de dano com 1 ou 2 no d6), Linix 45%, Elish 100, Fonior +5 por alma, Rayvilin 110.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const M=require('../js/penxy/battle.js');
const idx=n=>M.roster.indexOf(n),deck=n=>M.deck.find(c=>c.name===n);
function battle(blue,red){const s=M.create(false);assert(M.start(s,0,{blue:blue.map(idx),red:red.map(idx)}));for(const c of s.cards){c.status=[];if(c.skill==='protect')c.link=null;}return s;}
const by=(s,n)=>s.cards.find(c=>c.name===n),turnOf=(s,c)=>{s.cursor=s.order.indexOf(c.id);s.blockedTurn='';};
const dice=(face,fn)=>{const r=Math.random;Math.random=()=>(face-1)/6+0.01;try{return fn();}finally{Math.random=r;}};
// Tributo dos Destroyers: com 1 ou 2, +15; com 3 a 6, nada. Vale para todos os Destroyers.
for(const name of ['Endrik','Petra','Mike','P.ULLYS','Striker']){
 for(const [face,extra] of [[1,15],[2,15],[3,0],[6,0]]){
  const s=battle([name,'Elish','Zuri','Unicorn'],['Cavaleiro','Petra'===name?'Endrik':'Petra','DD-X','Barn']);
  const a=by(s,name),t=s.cards.find(c=>c.team==='red'&&c.name==='DD-X');t.hp=t.maxHp=10000;turnOf(s,a);
  const base=M.attackPower(s,a);const r=dice(face,()=>M.attack(s,a.id,t.id,10));
  assert(r,name+' ataca');assert.deepEqual(r.fury,{dado:face,bonus:extra},name+' tributo com '+face);
  if(name!=='P.ULLYS')assert.equal(r.damage,base+extra,name+' dano com '+face);
 }
}
// Não vale para quem não é Destroyer, nem quando o golpe erra.
{const s=battle(['Sam','Elish','Zuri','Unicorn'],['Petra','Cavaleiro','DD-X','Barn']);const r=dice(1,()=>{turnOf(s,by(s,'Sam'));return M.attack(s,by(s,'Sam').id,by(s,'Petra').id,10);});assert.equal(r.fury,null);}
{const s=battle(['Endrik','Elish','Zuri','Unicorn'],['Penxy','Cavaleiro','DD-X','Barn']);const e=by(s,'Endrik');turnOf(s,e);const r=dice(1,()=>M.attack(s,e.id,by(s,'Penxy').id,10));assert(r.dodged);assert.equal(r.fury,null,'Golpe esquivado: sem tributo');}
// Taxa: 1/3 dos ataques.
{let n=0,b=0;for(let i=0;i<1200;i++){const s=battle(['Endrik','Elish','Zuri','Unicorn'],['Cavaleiro','Petra','DD-X','Barn']);const e=by(s,'Endrik'),t=by(s,'Petra');t.hp=t.maxHp=10000;turnOf(s,e);const r=M.attack(s,e.id,t.id,10);n++;if(r.fury.bonus)b++;}
 assert(Math.abs(b/n-1/3)<0.05,'Cerca de 1/3: '+(b/n).toFixed(3));}
// Buffs e nerfs.
assert.equal(M.sharpenFraction,0.45);assert.equal(deck('Elish').baseAtk,100);assert.equal(deck('Rayvilin').baseAtk,110);assert.equal(M.SOUL_ATTACK,5);
{const s=battle(['Linix','Elish','Zuri','Unicorn'],['Petra','Cavaleiro','DD-X','Barn']);const l=by(s,'Linix'),c=by(s,'Petra');turnOf(s,l);const before=c.hp;
 const r=dice(6,()=>M.attack(s,l.id,c.id,10));if(!r.parried&&!r.dodged)assert.equal(before-c.hp,Math.round(c.maxHp*0.45),'Afiação 45%');}
// v0.91.0: a cura da Elish vai para um aliado (antes este teste curava a Petra, uma oponente).
{const s=battle(['Elish','Sam','Zuri','Unicorn'],['Petra','Cavaleiro','DD-X','Barn']);const e=by(s,'Elish'),a=by(s,'Sam'),p=by(s,'Petra');turnOf(s,e);a.hp=50;p.hp=50;assert.equal(M.useSkill(s,e.id,'heal',p.id,10,'bot'),false,'não cura oponente');assert(M.useSkill(s,e.id,'heal',a.id,10,'bot'));assert.equal(a.hp,150,'Cura da Elish = ataque 100');}
{const s=battle(['Fonior','Elish','Zuri','Unicorn'],['Petra','Cavaleiro','DD-X','Barn']);const f=by(s,'Fonior'),p=by(s,'Petra');turnOf(s,f);const atk=f.atk;p.hp=1;M.attack(s,f.id,p.id,10,'player',null,null,undefined,1);assert.equal(f.atk,atk+5,'+5 de ataque pela alma');}
// Cartas e textos mostram os valores novos.
const context={GoghosBattleLab:M};for(const f of ['../js/ui/card_values','../js/penxy/art'])vm.runInNewContext(fs.readFileSync(require.resolve(f),'utf8'),context);
const art=vm.runInNewContext('ArenaArt',context);
{const s=battle(['Linix','Elish','Rayvilin','Zuri'],['Petra','Cavaleiro','DD-X','Barn']);
 assert.match(art.card(by(s,'Linix'),true),/class="printed-attack">45%</);assert.match(art.card(by(s,'Elish'),true),/class="printed-attack">100</);assert.match(art.card(by(s,'Rayvilin'),true),/class="printed-attack">110</);}
assert.match(deck('Linix').description,/45%/);assert.match(deck('Rayvilin').description,/Oxtail \(110\)/);assert.match(deck('Fonior').description,/\+5 ATQ por alma/);
// v0.99.3: a caixa de descrição da carta (onde ficava "Tributo · Fúria") saiu do jogo; o aviso do golpe continua mostrando a Fúria.
assert(fs.readFileSync(path.join(__dirname,'../js/penxy/interface.js'),'utf8').includes("(result.fury?.bonus?'Fúria (+'+result.fury.bonus+') · ':'')"));
console.log('PASS v0.78.0: Tributo dos Destroyers (+15 com 1 ou 2, ~1/3 dos ataques), Linix 45%, Elish 100 (ataque e cura), Fonior +5 por alma, Rayvilin 110, cartas e textos atualizados.');
