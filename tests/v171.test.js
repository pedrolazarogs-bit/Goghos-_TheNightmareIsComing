// v1.7.1 (pedido do autor): os bots da equipe aliada têm os próprios apoios e usam conforme a necessidade na partida.
// Cada bot (aliado e, para ficar justo, adversário) leva o deck da conta dele numa mão própria (s.supports[id da carta]);
// a mão da equipe fica para quem joga. Carga, uso por rodada, Lendária por partida, intervalo e Recruta contam por mão.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const store={'goghos.sanctuary.v1':JSON.stringify({dataVersion:1,reset:'v1.0.0'})};
globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];}};
globalThis.window=globalThis;
require('../js/penxy/profiles.js');
const M=require('../js/penxy/battle.js'),IA=require('../js/penxy/ia.js');
const id=name=>{const i=M.roster.indexOf(name);assert(i>=0,name);return i;};
const lineup={blue:['Cavaleiro','Mike','Elish','Zuri'].map(id),red:['Sam','Fonior','Petra','Barn'].map(id)};
const decks={human:['bandeide','escudo-volatil','papakill'],'blue-1':['bandeide','brisa','sortudo'],'blue-2':['na-moleira','escudo-volatil','recruta'],
 'red-0':['bandeide','na-moleira','brisa'],'red-1':['papakill','sortudo','escudo-volatil']};
const nova=(extra={})=>{const s=M.create(true);assert(M.start(s,0,{...lineup,player:'blue-0',apoiosPorEquipe:{blue:decks.human,red:['brisa']},apoiosLiberados:decks,...extra}));return s;};
const turn=(s,cid)=>{s.cursor=s.order.indexOf(cid);s.blockedTurn='';assert.equal(M.current(s).id,cid);};
const charge=(s,key)=>{for(const slot of s.supports[key])if(slot)slot.charge=slot.need;};
const card=(s,cid)=>s.cards.find(c=>c.id===cid);

// Mãos: o jogador com o deck da equipe; cada bot com o deck da conta dele; a equipe de bots sem mão comum.
{
 const s=nova();
 assert.deepEqual(s.supports.blue.map(x=>x.id),decks.human);
 assert.deepEqual(s.supports['blue-1'].map(x=>[x.id,x.charge,x.need]),[['bandeide',0,3],['brisa',0,5],['sortudo',0,7]]);
 assert.deepEqual(s.supports['blue-2'].map(x=>x.id),decks['blue-2']);
 assert.equal(s.supports['blue-3'].filter(Boolean).length,3,'bot sem deck do lugar numa equipe com pessoa: 3 sorteadas');
 assert.equal(s.supports['blue-0'],undefined,'o jogador não tem mão de bot');
 assert.deepEqual(s.supports.red,[null,null,null],'equipe só de bots: sem mão comum');
 assert.deepEqual(s.supports['red-0'].map(x=>x.id),decks['red-0']);
 assert.deepEqual(s.supports['red-2'].filter(Boolean).map(x=>x.id),['brisa'],'bot rival sem deck do lugar: o deck da equipe (Líder)');
 assert.equal(M.handKey(s,card(s,'blue-0')),'blue');assert.equal(M.handKey(s,card(s,'blue-1')),'blue-1');
 assert.deepEqual(M.handOf(s,card(s,'blue-1')).map(x=>x.id),decks['blue-1']);
 assert(s.events.some(e=>e.text==='Deck de Mike (azul) na mão: Bandeide (3), Brisa (5), Sortudo (7). As cartas começam descarregadas e carregam 1 a cada turno corrido.'));
 // Cada turno corrido carrega todas as mãos.
 const before=s.supports['blue-1'][0].charge;assert(M.pass(s,10),'a fila anda');
 for(const key of ['blue','blue-1','red-0'])assert(s.supports[key][0].charge>=1,'carga em '+key);
 assert.equal(before,0);
}
// O bot aliado usa a própria mão, conforme a necessidade (Bandeide num aliado ferido); a mão do jogador fica intacta e
// o intervalo entre apoios do jogador não muda.
{
 const s=nova();charge(s,'blue-1');charge(s,'blue');
 const mike=card(s,'blue-1'),elish=card(s,'blue-2');
 turn(s,mike.id);
 assert.notEqual(IA.chooseSupport(M,s)?.card.id,'bandeide','todos com vida cheia: a Bandeide fica guardada');
 elish.hp=elish.maxHp-120;
 const pick=IA.chooseSupport(M,s);
 assert(pick&&pick.card.id==='bandeide'&&pick.index===0&&pick.target===elish.id,'Bandeide no aliado ferido: '+JSON.stringify(pick&&{...pick,card:pick.card.id}));
 const r=M.activateSupport(s,pick.index,pick.target,20,mike);
 assert(r&&r.actor===mike.id&&r.healed===70,'Mike usou a Bandeide');
 assert.equal(s.supports['blue-1'][0].status,'ready');assert.equal(s.supports['blue-1'][0].charge,0,'volta a carregar do zero');
 assert(s.supports.blue.every(x=>x.charge===x.need),'a mão do jogador não foi tocada');
 assert.deepEqual(s.supportUses['blue-1'].round,['bandeide']);assert.equal(s.supportUses.blue,undefined);
 assert.equal(s.lastSupportTurnByTeam['blue-1'],s.turnNumber);assert.equal(s.lastSupportTurnByTeam.blue,undefined);
 // Logo depois, o jogador pode usar a mão dele (o intervalo conta por mão); o Mike espera o intervalo dele.
 const me=card(s,'blue-0');me.hp=me.maxHp-100;
 turn(s,me.id);assert.equal(M.supportReason(s,0,me.id),'','o jogador não espera o intervalo do bot');
 assert(M.activateSupport(s,0,me.id,21),'Bandeide do jogador');
 charge(s,'blue-1');turn(s,mike.id);elish.hp=elish.maxHp-120;
 assert.match(M.supportReason(s,0,elish.id,mike),/^Aguarde \d turnos? corridos? para usar outro apoio\.$/);
 assert.equal(IA.chooseSupport(M,s),null,'no intervalo dele, o Mike não usa');
}
// A Lendária vale 1 vez por partida em cada mão; o Recruta do bot traz só personagens da coleção dele.
{
 const own=[id('Sheriff')];
 const s=nova({recrutaveis:{blue:[id('Nully'),id('Sheriff')],'blue-2':own}});
 assert.deepEqual(s.recruitPools['blue-2'],own);
 const elish=card(s,'blue-2');charge(s,'blue-2');turn(s,elish.id);
 assert.equal(M.supportReason(s,2,elish.id,elish),'','Recruta do Elish pronto');
 assert(M.activateSupport(s,2,elish.id,30,elish),'Recruta do Elish');
 const novo=s.cards.find(c=>c.recruited);assert.equal(novo.name,'Sheriff','só da coleção do Elish');
 assert.equal(s.supports['blue-2'][2].status,'spent','Lendária gasta na partida');
 assert.deepEqual(s.supportUses['blue-2'].match,['recruta']);
 // Pelo jogador, a Lendária da mão dele continua livre.
 assert.equal(M.supportBlocked(s,'blue','papakill'),'');
}
// IA: o bot aliado sem carta pronta não gasta a mão de quem joga; o rival usa a mão dele.
{
 const s=nova();charge(s,'blue');
 const mike=card(s,'blue-1');card(s,'blue-2').hp=200;turn(s,mike.id);
 assert.equal(IA.chooseSupport(M,s),null,'cartas do Mike descarregadas: nada');
 const sam=card(s,'red-0'),fonior=card(s,'red-1');fonior.hp=fonior.maxHp-150;charge(s,'red-0');turn(s,sam.id);
 const pick=IA.chooseSupport(M,s);assert(pick&&pick.card.id==='bandeide'&&pick.target===fonior.id,'o rival cura com a mão dele');
}
// Partida inteira só com bots decidindo (os dois lados com mãos próprias): termina e os bots aliados usam apoios.
{
 let used=0,games=0;
 for(let g=0;g<6&&!used;g++){
  const s=nova();games++;let now=1,guard=0;
  while(s.phase!=='finished'&&guard++<4000){now+=1000;
   if(s.phase==='round-end'){M.continueRound(s,now);continue;}
   const reward=M.pendingSupportReward(s);if(reward){M.discardSupportReward(s,reward.uid,now);continue;}
   if(s.godChoice){const g=M.godOptions(s)[0];if(!g||!M.summonGod(s,g.key,now))s.godChoice=null;continue;}
   const a=M.current(s);if(!a||M.automaticTurn(s)||s.blockedTurn){M.pass(s,now);continue;}
   const sup=a.controller==='bot'?IA.chooseSupport(M,s):null;
   if(sup&&M.activateSupport(s,sup.index,sup.target,now,a)){if(a.team==='blue')used++;continue;}
   const d=IA.classic(M,s,{now,controller:'bot'});if(!d||!IA.apply(M,s,a.id,d,now,'bot').result)M.pass(s,now);
  }
  assert.equal(s.phase,'finished','série completa');
 }
 assert(used>0,'os bots aliados usaram apoios em '+games+' série(s)');
}
// Seleção e arena.
{
 const tela=read('js/selecao/tela.js');
 assert(tela.includes("for(const seat of members)if(seat.controller==='bot'&&Array.isArray(st.colecoes?.[seat.id]))recrutaveis[seat.id]=[...st.colecoes[seat.id]];"));
 assert(tela.includes("seatsSupports[seat.id]=col?.deck||col?.supports||own;"),'cada bot com o deck da conta dele');
 const ia=read('js/penxy/ia.js');
 assert(ia.includes("const key=M.handKey?M.handKey(s,actor):actor.team;")&&ia.includes("(s.supports[key]||[]).forEach((slot,index)=>{"));
 const html=read('arena-batalha.html');
 for(const f of ['js/penxy/battle.js','js/penxy/ia.js','js/lab/battle.js'])assert(html.includes(f+'?v=1.7.1'),'cache '+f);
}
console.log('PASS v1.7.1: cada bot com a própria mão de apoios (deck da conta dele), carga, uso, Lendária, intervalo e Recruta por mão; o bot aliado usa quando precisa sem tocar na mão do jogador; série completa com os bots usando apoios.');
