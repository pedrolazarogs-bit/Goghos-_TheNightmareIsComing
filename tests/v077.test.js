// v0.77.0: imobilizados sem tributos nem habilidades ativas; Magos atacam com 1 de mana e cada mana adicional dá +10%.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const M=require('../js/penxy/battle.js'),IA=require('../js/penxy/ia.js');
const idx=n=>M.roster.indexOf(n);
function battle(blue,red){const s=M.create(false);assert(M.start(s,0,{blue:blue.map(idx),red:red.map(idx)}));for(const c of s.cards){c.status=[];if(c.skill==='protect')c.link=null;}return s;}
const by=(s,n)=>s.cards.find(c=>c.name===n);
const turnOf=(s,c)=>{s.cursor=s.order.indexOf(c.id);s.blockedTurn='';};
const dice1=fn=>{const r=Math.random;Math.random=()=>0;try{return fn();}finally{Math.random=r;}};
const status=(c,type,source)=>c.status.push({type,source:source?.id||'x',name:type,turns:3,start:-1});
// Tributos: Suporte imobilizado não cura; Mago imobilizado não recupera mana; os livres seguem normais.
{const s=battle(['Zuri','Elish','Chama','Fonior'],['Petra','Endrik','Cavaleiro','DD-X']);
 const zuri=by(s,'Zuri'),elish=by(s,'Elish'),chama=by(s,'Chama'),fonior=by(s,'Fonior');
 zuri.hp=elish.hp=100;chama.mana=fonior.mana=0;status(zuri,'sleep');status(chama,'stone');
 s.classTributeTurns=1;M.pass(s,10);
 assert.equal(zuri.hp,100,'Zuri dormindo não cura');assert(elish.hp>100,'Elish livre cura');
 assert.equal(chama.mana,0,'Chama petrificado não recupera mana');assert.equal(fonior.mana,1,'Fonior livre recupera');}
// Esquiva e Parry (tributos de classe) não funcionam em quem está imobilizado.
{const s=battle(['Sam','Elish','Zuri','Unicorn'],['Penxy','Cavaleiro','DD-X','Petra']);const sam=by(s,'Sam'),penxy=by(s,'Penxy');
 sam.speed=1;status(penxy,'stun');turnOf(s,sam);
 const move=dice1(()=>M.resolveHits(s,()=>M.attack(s,sam.id,penxy.id,10)));assert.equal(move.defenses.filter(d=>d.kind==='dodge').length,0,'Penxy atordoada não esquiva');}
{const s=battle(['Penxy','Elish','Zuri','Unicorn'],['Sam','Cavaleiro','DD-X','Petra']);const sam=by(s,'Sam'),penxy=by(s,'Penxy');
 status(sam,'sleep');turnOf(s,penxy);
 const move=dice1(()=>M.resolveHits(s,()=>M.attack(s,penxy.id,sam.id,10)));assert.equal(move.defenses.filter(d=>d.kind==='parry').length,0,'Sam dormindo não dá Parry');assert(sam.hp<sam.maxHp);}
// Habilidades ativas em andamento param: proteção do Z-Zus, guitarra do Jonh e hipnose do Barn.
{const s=battle(['Endrik','Elish','Zuri','Unicorn'],['Z-Zus','Petra','DD-X','Cavaleiro']);const z=by(s,'Z-Zus'),petra=by(s,'Petra'),e=by(s,'Endrik');
 z.link=petra.id;status(z,'stone');turnOf(s,e);const zhp=z.hp;M.attack(s,e.id,petra.id,10);
 assert.equal(z.hp,zhp,'Z-Zus petrificado não recebe o golpe pela Petra');assert(petra.hp<petra.maxHp);}
{const s=battle(['Jonh','Elish','Zuri','Unicorn'],['Petra','Endrik','DD-X','Cavaleiro']);const jonh=by(s,'Jonh'),petra=by(s,'Petra');
 petra.status.push({type:'guitar',source:jonh.id,name:'Guitarra',turns:null,value:40,start:-1});status(jonh,'stun');
 const hp=petra.hp;M.pass(s,10);assert.equal(petra.hp,hp,'Guitarra parada com o Jonh atordoado');}
{const s=battle(['Barn','Elish','Zuri','Unicorn'],['Petra','Endrik','DD-X','Cavaleiro']);const barn=by(s,'Barn'),petra=by(s,'Petra');
 petra.status.push({type:'hypnosis',source:barn.id,name:'Hipnotizado',start:-1});barn.status.push({type:'stone',source:'x',name:'Petrificado'});
 s.cursor=s.order.indexOf(petra.id);s.blockedTurn='';s.cursor=(s.cursor-1+s.order.length)%s.order.length;
 // Passa até a vez da Petra começar.
 for(let i=0;i<10&&M.current(s).id!==petra.id;i++)M.pass(s,20+i);
 assert.equal(M.current(s).id,petra.id);assert.equal(s.blockedTurn,'','Barn petrificado não segura a hipnose');}
// Magos: sem mana não atacam; o ataque gasta 1 de mana sem bônus; cada mana adicional dá +10%.
{const s=battle(['Fonior','Elish','Zuri','Unicorn'],['Petra','Endrik','DD-X','Cavaleiro']);const f=by(s,'Fonior'),petra=by(s,'Petra');turnOf(s,f);
 f.mana=0;assert.equal(M.attackTarget(s,f.id,petra.id),null,'Sem mana, o Mago não ataca');
 s.classTributeTurns=0;f.mana=3;const base=f.atk;let hp=petra.hp=10000;petra.maxHp=10000;
 assert(M.attack(s,f.id,petra.id,10,'player',null,null,undefined,1));assert.equal(f.mana,2);assert.equal(hp-petra.hp,base,'1 de mana: ataque padrão');
 turnOf(s,f);s.classTributeTurns=0;f.mana=3;hp=petra.hp;assert(M.attack(s,f.id,petra.id,11,'player',null,null,undefined,3));assert.equal(f.mana,0);assert.equal(hp-petra.hp,Math.round(base*1.2),'3 de mana: +20%');
 turnOf(s,f);s.classTributeTurns=0;f.mana=2;hp=petra.hp;assert(M.attack(s,f.id,petra.id,12,'player',null,null,undefined,0));assert.equal(f.mana,1,'Pedido sem mana vira 1 de mana');assert.equal(hp-petra.hp,base);
 turnOf(s,f);s.classTributeTurns=0;f.mana=1;assert.deepEqual(IA.candidates(M,s,f,'player').filter(c=>c.kind==='attack').map(c=>c.mana).filter((v,i,a)=>a.indexOf(v)===i),[1],'A IA só considera ataques com mana');}
// Interface: escolha de mana a partir de 1 e texto da regra; visual limpo e profundidade só de cartas em campo.
const ui=fs.readFileSync(path.join(__dirname,'../js/penxy/interface.js'),'utf8');
assert(ui.includes('O ataque gasta 1 de mana; cada mana adicional acrescenta 10%.')&&ui.includes("actor.role==='Mago'?1:0"));
assert(ui.includes('function resetCardVisual(button)')&&ui.includes('delete button.dataset.depth')&&ui.includes("stage.classList.add('snap-cards')")&&ui.includes('settleCards();render();'));
console.log('PASS v0.77.0: imobilizados sem tributos (cura, mana, esquiva, Parry) e sem habilidades ativas (proteção, guitarra, hipnose); Magos com 1 de mana por ataque e +10% por mana adicional.');
