// v0.91.0: monte de cartas escondido — uma carta por reset da contagem de velocidade, sorteada pela raridade
// (o Fragmento Primordial é a mais rara), mão de apoios com até 3 e linha inferior com até 5; sem vaga, a carta não entra.
// Também: Elish ataca um oponente ou cura um aliado (nunca cura o oponente).
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const M=require('../js/penxy/battle.js');
const idx=n=>M.roster.indexOf(n);
let clock=1;
function battle(blue=['Sam','Zuri','Mike','Unicorn'],red=['Z-Zus','Endrik','DD-X','Eletric'],player='blue-0'){
 const s=M.create();
 assert(M.start(s,0,{blue:blue.map(idx),red:red.map(idx),player}));
 // v1.5.0: a partida começa com o deck na mão (carga por turnos corridos, em deck_apoios). Este teste cobre o monte com a
 // mão vazia, como antes, então tira o deck da mão.
 s.deckHands=[];s.supports={blue:[null,null,null],red:[null,null,null]};
 for(const c of s.cards){c.status=[];c.maxHp=c.hp=5000;}
 s.blockedTurn='';
 return s;
}
// Passa vezes até completar um reset da contagem de velocidade.
function reset(s){const cycles=s.completedCycles;for(let k=0;k<40&&s.completedCycles===cycles;k++){if(s.godChoice)break;assert(M.pass(s,clock++));}assert.equal(s.completedCycles,cycles+1);}

// Raridades: do mais comum ao mais raro, com o Fragmento Primordial por último (o mais difícil).
assert.deepEqual(M.RARITIES.map(r=>r.id),['comum','raro','epico','lendario','primordial']);
for(let i=1;i<M.RARITIES.length;i++)assert(M.RARITIES[i].weight<M.RARITIES[i-1].weight,'quanto mais rara, mais difícil: '+M.RARITIES[i].id);
assert.equal(M.ROW_LIMIT,5);assert.equal(M.SUPPORT_LIMIT,3);
// Raridade das cartas de apoio pela cor da carta (Azul/Verde/Roxa/Holográfica).
const rarity=Object.fromEntries(M.supportCards.map(c=>[c.id,c.rarity]));
assert.deepEqual(rarity,{bandeide:'comum','na-moleira':'comum','escudo-volatil':'raro',papakill:'lendario',brisa:'raro',sortudo:'epico','uma-maozinha':'lendario','ultima-chance':'lendario',recruta:'lendario',mascara:null});

// O monte: só as cartas de apoio que funcionam e os 3 fragmentos (ainda não há itens nem habilidades especiais).
{
 const s=battle(),m=M.monte(s);
 assert.deepEqual([...new Set(m.map(c=>c.type))].sort(),['apoio','fragmento'],'sem cartas provisórias de item ou habilidade');
 // v0.99.12: os cinco apoios novos também funcionam e entram no monte.
 assert.deepEqual(m.filter(c=>c.type==='apoio').map(c=>c.id),['bandeide','na-moleira','escudo-volatil','papakill','brisa','sortudo','uma-maozinha','ultima-chance','recruta']);
 assert.equal(m.filter(c=>c.type==='fragmento').length,3,'só existem 3 fragmentos');
 const ch=M.monteChances(s),by=id=>ch.find(c=>c.id===id).chance;
 assert(Math.abs(ch.reduce((n,c)=>n+c.chance,0)-1)<1e-9);
 const frag=ch.filter(c=>c.type==='fragmento');
 for(const f of frag)for(const c of ch.filter(c=>c.type!=='fragmento'))assert(f.chance<c.chance,'um fragmento é mais raro que '+c.name);
 // v0.99.12: cada raridade tem um peso total dividido entre as suas cartas (como as chances da loja).
 const tier=r=>ch.filter(c=>c.rarity===r).reduce((n,c)=>n+c.chance,0);
 assert(tier('comum')>tier('raro')&&tier('raro')>tier('epico')&&tier('epico')>tier('lendario'),'a raridade mais alta sai menos');
 assert(frag.reduce((n,c)=>n+c.chance,0)<tier('lendario'),'mesmo somando os 3, o fragmento sai menos que as cartas Lendárias');
 assert(by('bandeide')>by('escudo-volatil')&&by('escudo-volatil')>by('papakill'));
 // Sorteio de verdade (muitas vezes): a ordem das frequências segue a raridade.
 const count={};
 for(let k=0;k<20000;k++){const c=M.drawCard(s);count[c.id]=(count[c.id]||0)+1;}
 const f=id=>count[id]/20000;
 const fl=['papakill','uma-maozinha','ultima-chance','recruta'].reduce((n,id)=>n+(f(id)||0),0);
 assert(f('bandeide')>f('escudo-volatil')&&f('na-moleira')>f('escudo-volatil')&&f('escudo-volatil')>f('papakill')&&fl>f('fragmento'));
 for(const c of ch.filter(c=>c.type==='apoio'))assert(Math.abs(f(c.id)-c.chance)<0.015,c.id+' perto da chance');
 assert(Math.abs(f('fragmento')-frag.reduce((n,c)=>n+c.chance,0))<0.01,'fragmento perto da chance');
}

// Uma carta por reset para cada equipe (v0.99.12: os bots também compram do monte).
{
 const s=battle();s.montePesos={primordial:0};
 const blueDraw=()=>s.draws.filter(x=>x.team==='blue').at(-1);
 assert.equal(s.cycleRewards,false,'a arena não usa mais o sorteio de apoios do laboratório');
 // v1.3.0: a carta que já está na mão não entra de novo (nada entra naquele reset, e o registro explica); a mão enche
 // com cartas diferentes.
 const semCarta=()=>s.events.some(e=>/nenhuma carta nova neste reset/.test(e.text));
 for(let r=1,guard=0;s.supports.blue.filter(Boolean).length<3;r++){
  assert(++guard<40,'a mão enche');
  const antes=s.supports.blue.filter(Boolean).length;
  reset(s);
  assert.equal(s.draws.length,2*r,'uma carta por reset para cada equipe');
  assert.deepEqual(s.draws.slice(-2).map(x=>x.team).sort(),['blue','red']);
  const d=blueDraw();
  assert.equal(d.team,'blue');assert.equal(d.type,'apoio');
  if(d.placed){
   assert.equal(s.supports.blue.filter(Boolean).length,antes+1,'a carta entra na mão de apoios');
   assert(s.events.some(e=>/carta do monte recebida no reset da contagem de velocidade/.test(e.text)));
  }else{assert(s.supports.blue.some(x=>x&&x.id===d.id),'só não entra a carta que já está na mão');assert(semCarta());}
 }
 const ids=s.supports.blue.map(x=>x.id);assert.equal(new Set(ids).size,3,'3 cartas diferentes na mão');
 assert(s.supports.red.filter(Boolean).length<=3,'a mão dos bots também tem 3 vagas');
 // Mão de apoios cheia (3/3): a carta sorteada não entra, sem pergunta nem troca, e a mão fica igual.
 const hand=JSON.stringify(s.supports.blue),rewards=s.supportRewards.filter(r=>r.team==='blue').length;
 reset(s);
 const d=blueDraw();
 assert.equal(d.type,'apoio');assert.equal(d.placed,false);
 assert.equal(JSON.stringify(s.supports.blue),hand,'mão preservada');
 assert.equal(s.supportRewards.filter(r=>r.team==='blue').length,rewards,'nenhuma carta oferecida');
 assert.equal(M.pendingSupportReward(s),null,'sem pergunta de troca');
 assert(s.events.some(e=>/mão de apoios cheia \(3\/3\); a carta não entra e continua no monte/.test(e.text)));
 // Com um apoio gasto, a vaga volta a valer (a carta gasta pode sair de novo; as 2 ainda na mão, não).
 s.supports.blue[1].status='spent';
 for(let guard=0;!blueDraw().placed||s.supports.blue[1].status!=='ready';guard++){assert(guard<40,'a vaga volta a valer');reset(s);}
 assert.equal(s.supports.blue[1].status,'ready');
 // A regra antiga (só com os 4 personagens em campo) saiu: o monte entrega mesmo com um aliado caído.
 s.supports.blue=[null,null,null];s.cards.find(c=>c.id==='blue-1').hp=0;
 reset(s);assert(blueDraw().placed,'carta mesmo com 3 personagens em campo');
}

// Fragmentos: vão para a linha inferior; com os 3, a escolha do deus. Sem vaga na linha (5/5), não entram.
{
 const s=battle();s.montePesos={comum:0,raro:0,epico:0,lendario:0,primordial:1};
 reset(s);
 assert.deepEqual([s.fragments.void,s.fragments.blue],[2,1]);
 assert.deepEqual(M.bottomRow(s,'blue').map(c=>c.type),['fragmento']);
 assert.equal(s.supportRewards.length,0,'o fragmento vem sozinho, sem carta de apoio');
 assert(s.events.some(e=>/Fragmento Primordial 1\/3 para a equipe azul: a carta mais rara do monte/.test(e.text)));
 // Linha cheia: 4 cartas de outro tipo (só para o teste; o jogo ainda não tem itens nem habilidades especiais) + 1 fragmento.
 s.row.blue=Array.from({length:4},(_,i)=>({type:'teste',id:'teste-'+i,name:'Teste'}));
 assert.equal(M.bottomRow(s,'blue').length,5);
 reset(s);
 const d=s.draws.at(-1);
 assert.equal(d.type,'fragmento');assert.equal(d.placed,false);
 assert.deepEqual([s.fragments.void,s.fragments.blue],[2,1],'o fragmento fica no monte');
 assert(s.events.some(e=>/linha inferior cheia \(5\/5\); a carta não entra e continua no monte/.test(e.text)));
 s.row.blue=[];
 reset(s);reset(s);
 assert.deepEqual([s.fragments.void,s.fragments.blue],[0,3]);
 assert.deepEqual(s.godChoice,{team:'blue'});
 assert.equal(M.monte(s).filter(c=>c.type==='fragmento').length,0,'os 3 fragmentos saíram do monte');
}

// Dois jogadores em equipes separadas: cada um ganha a própria carta.
{
 const s=battle(['Sam','Zuri','Mike','Unicorn'],['Z-Zus','Endrik','DD-X','Eletric'],'blue-0');
 s.humans=['blue-0','red-2'];
 s.montePesos={primordial:0};
 reset(s);
 assert.deepEqual(s.draws.map(d=>d.team).sort(),['blue','red']);
 assert.deepEqual(['blue','red'].map(t=>s.supports[t].filter(Boolean).length),[1,1]);
}

// Elish: “Def ou Atk?” — ataca um oponente ou cura um aliado. Nunca cura o oponente.
{
 const s=M.create(false);assert(M.start(s,0,{blue:['Elish','Sam','Zuri','Endrik'].map(idx),red:['Petra','Cavaleiro','DD-X','Unicorn'].map(idx)}));
 for(const c of s.cards){c.status=[];c.hp=Math.round(c.maxHp/2);}
 const e=s.cards.find(c=>c.name==='Elish');s.cursor=s.order.indexOf(e.id);s.blockedTurn='';
 const heals=M.options(s,e,'bot').filter(o=>o.action==='heal');
 assert.deepEqual(heals.map(o=>s.cards.find(c=>c.id===o.target).name),['Sam','Zuri','Endrik'],'só aliados feridos (sem a própria Elish)');
 assert(heals.every(o=>s.cards.find(c=>c.id===o.target).team===e.team));
 const foe=s.cards.find(c=>c.name==='Unicorn');
 assert.equal(M.useSkill(s,e.id,'heal',foe.id,clock++,'bot'),false,'curar o oponente é recusado');
 assert(M.attackTarget(s,e.id,foe.id,'bot'),'atacar o oponente continua valendo');
 const sam=s.cards.find(c=>c.name==='Sam'),before=sam.hp;
 assert(M.useSkill(s,e.id,'heal',sam.id,clock++,'bot'));
 assert.equal(sam.hp,before+100,'cura do aliado pelo valor do ataque básico (100)');
 // Aliado com a vida cheia não aparece para a cura.
 const s2=M.create(false);assert(M.start(s2,0,{blue:['Elish','Sam','Zuri','Endrik'].map(idx),red:['Petra','Cavaleiro','DD-X','Unicorn'].map(idx)}));
 for(const c of s2.cards){c.status=[];if(c.team==='red')c.hp=Math.round(c.maxHp/2);}
 const e2=s2.cards.find(c=>c.name==='Elish');s2.cursor=s2.order.indexOf(e2.id);s2.blockedTurn='';
 assert.equal(M.options(s2,e2,'bot').filter(o=>o.action==='heal').length,0,'sem aliado ferido, sem cura (e nunca no oponente ferido)');
 assert.equal(M.deck.find(c=>c.name==='Elish').description,'Atk: ataca um oponente. Def: gasta a ação para curar um aliado pelo valor do ataque básico.');
}

// Arena: linha inferior com 5 espaços e textos novos.
const ui=read('js/penxy/interface.js'),css=read('css/penxy-hud.css');
assert(ui.includes('Array.from({length:M.ROW_LIMIT}'),'5 espaços na linha inferior');
assert(ui.includes(".fragment-slot.on[data-type=\"fragmento\"]"),'só os fragmentos voam para a invocação');
assert(ui.includes("'Fragmentos '+n+'/'+M.FRAGMENTS:'Invocações esgotadas')+' · '+row.length+'/'+M.ROW_LIMIT"),'v0.99.12: depois dos dois deuses, invocações esgotadas');
assert(!/voltam ao vazio/.test(ui)&&!/junto com as cartas de apoio/.test(ui));
assert(css.includes('#fragment-tray[data-count="2"] .fragment-slot{width:45px;height:71px}'));
const arena=read('arena-batalha.html');
for(const f of ['js/penxy/battle.js?v=1.12.0','js/penxy/interface.js?v=1.12.0','js/penxy/profiles.js?v=1.12.0','js/lab/supports.js?v=1.7.4','css/penxy-hud.css?v=1.7.5'])assert(arena.includes(f),f);
console.log('ok monte: raridades (Fragmento a mais rara), uma carta por reset, mão de apoios 3 e linha inferior 5 sem troca, fragmentos e deus, 2 jogadores e Elish cura só aliados');
