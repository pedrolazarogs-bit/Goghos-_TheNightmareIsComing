// v0.90.1: Eletric segue a ficha enviada pelo autor (assets/arena/character-sheets/eletric.webp).
// Carta: 5 de velocidade, fôlego 1, mana 3 (Mago), "| 3000w" com 200 de ataque e 200 de vida.
// Power "3000W" · Passivo · Dano em área: eletrocuta todos os oponentes em um só golpe.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const M=require('../js/penxy/battle.js');
const idx=n=>M.roster.indexOf(n);

// Ficha → deck (é o que a carta, o painel e o combate leem).
const e=M.deck.find(c=>c.name==='Eletric');
assert(e,'Eletric está no elenco');
for(const [k,v] of Object.entries({role:'Mago',title:'3000W',skill:'electric',maxHp:200,baseAtk:200,hits:1,speed:5,breath:1,attackName:'3000w',sheet:'eletric'}))
 assert.equal(e[k],v,'Eletric.'+k+' segue a ficha');
assert.equal(e.cardBadge,undefined,'o círculo do Mago mostra a mana, não um selo');
assert(/Passivo/.test(e.description)&&/área/.test(e.description)&&/todos os oponentes em um só golpe/.test(e.description),'descrição da ficha: '+e.description);
assert(fs.existsSync(path.join(root,'assets/arena/character-sheets/eletric.webp')),'ficha ilustrada');
assert.equal(e.face,'assets/cartas-virgens-v066/eletric.webp','carta virgem: o jogo escreve os valores');
// A base do laboratório e o manifesto do kit não podem voltar aos números antigos (220 de vida, 100 de ataque, fôlego 4, velocidade 3).
const lab=require('../js/lab/characters.js');
const labE=lab.find(c=>c.name==='Eletric');
for(const [k,v] of Object.entries({maxHp:200,baseAtk:200,breath:1,speed:5}))assert.equal(labE[k],v,'laboratório: '+k);
const kit=JSON.parse(read('assets/characters-v047/manifest.json'));
const kitE=kit.cards.find(c=>c.name==='Eletric');assert.equal(kitE.maxHp,200);assert.equal(kitE.baseAtk,200);
assert(read('docs/CARTAS_KIT.md').includes('| Eletric | 200 | 200 | 200 | 1 | 5 |'));

// Partida: a carta entra com 200/200, velocidade 5, fôlego 1 e 3 de mana.
function partida(red){
 const s=M.create(false);
 assert(M.start(s,0,{blue:['Eletric','Elish','Zuri','Unicorn'].map(idx),red:red.map(idx)}),'partida com '+red.join(', '));
 for(const c of s.cards){c.status=[];c.hp=c.maxHp;if(c.skill==='protect')c.link=null;}
 const a=s.cards.find(c=>c.team==='blue'&&c.name==='Eletric');
 s.cursor=s.order.indexOf(a.id);s.blockedTurn='';
 return {s,a};
}
{
 const {a}=partida(['Mike','Penxy','Endrik','Unicorn']);
 assert.equal(a.maxHp,200);assert.equal(a.hp,200);assert.equal(a.atk,200);assert.equal(a.speed,5);assert.equal(a.mana,3);
 assert.equal(M.profile(a).breath,1);
}
// Exemplo jogável: um golpe de 200 no alvo e 200 em cada outro oponente (sem Fighters/Tanks, que reduzem ou bloqueiam).
function golpe(red){
 const {s,a}=partida(red);
 const foes=s.cards.filter(c=>c.team==='red'),antes=foes.map(c=>c.hp);
 const alvo=foes.find(c=>M.attackTarget(s,a.id,c.id));assert(alvo,'há um alvo válido');
 const real=Math.random;Math.random=()=>0.99;   // dados altos: nenhuma Fúria/Parry por sorte
 let r;try{r=M.attack(s,a.id,alvo.id,10,'player',undefined,undefined,undefined,1);}finally{Math.random=real;}
 assert(r,'ataque aceito');
 return {s,a,foes,antes,alvo};
}
{
 const red=['Mike','Penxy','Endrik','Unicorn'];
 const {s,a,foes,antes,alvo}=golpe(red);
 foes.forEach((c,i)=>assert.equal(antes[i]-c.hp,Math.min(antes[i],200),c.name+' recebe 200 do 3000w'));
 assert.equal(a.mana,2,'o golpe gasta 1 de mana');
 assert.equal(M.stats(s)[a.id].damage,foes.reduce((n,c,i)=>n+antes[i]-c.hp,0),'a tela de estatísticas soma o dano em área');
 assert.equal(s.cards.find(c=>c.name==='Mike'&&c.team==='red').hp,0,'Mike (130) cai no mesmo golpe');
 assert(alvo.hp<alvo.maxHp);
}
// Equipe cheia de Assassins: Magos ignoram a esquiva, então todos levam os 200.
{
 const {foes,antes}=golpe(['Penxy','Nully','Draktar','Sheriff'].filter(n=>idx(n)>=0));
 foes.forEach((c,i)=>assert.equal(antes[i]-c.hp,Math.min(antes[i],200),c.name+' não esquiva do 3000w'));
}

// Interface: textos da ficha e chaves novas.
assert(read('js/penxy/interface.js').includes("say('3000W · Eletric eletrocuta toda a equipe adversária.')"));
assert(read('js/ui/recarregamento.js').includes('Eletric eletrocuta todos os oponentes em um só golpe: 200 de dano em cada um.'));
const arena=read('arena-batalha.html');
for(const f of ['js/penxy/profiles.js?v=0.99.13','js/lab/characters.js?v=0.99.13','js/penxy/interface.js?v=0.99.13','js/ui/recarregamento.js?v=0.99.4'])assert(arena.includes(f),f);
console.log('ok eletric: ficha (5 VEL · fôlego 1 · mana 3 · 200 ATK · 200 vida · 3000W passivo em área), combate e textos v0.90.1');
