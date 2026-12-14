// v1.7.0 (pedidos do autor): Recruta só com personagens liberados do dono do deck, deck de apoio montado na seleção depois
// do personagem, Cardume do DD-X 1 vez por rodada, atordoamento da Voadora em turnos corridos e o Modo ULTRA do Cavaleiro
// (efeitos do autor em js/penxy/cavaleiro-efeitos.js, em teste).
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const M=require('../js/penxy/battle');
const id=name=>{const i=M.roster.indexOf(name);assert(i>=0,name);return i;};
const lineup={blue:['Unicorn','Mike','Elish','Zuri'].map(id),red:['Sam','Fonior','Petra','Barn'].map(id),player:'blue-0'};
function turn(s,cid){s.cursor=s.order.indexOf(cid);s.blockedTurn='';assert.equal(M.current(s).id,cid);}
function recruta(s){
 s.supports.blue=[{id:'recruta',instanceId:'deck-blue-0',status:'ready',targetId:null,deck:true,charge:10,need:10,uses:0},null,null];
 turn(s,'blue-0');
}

// ---------- Recruta: só personagens liberados do dono do deck da equipe ----------
{
 // Sem a coleção (testes antigos), vale o baralho todo.
 const livre=M.create(true);assert(M.start(livre,0,{...lineup}));recruta(livre);
 assert.equal(livre.recruitPools,undefined);assert.equal(M.supportTargets(livre,0).length,1);
 // Com a coleção: o Recruta só traz quem está liberado (v1.7.4: mesmo quem já está em campo).
 for(let k=0;k<12;k++){
  const s=M.create(true);
  const own=['Unicorn','Mike','Elish','Zuri','Sheriff','Nully'].map(id);
  assert(M.start(s,0,{...lineup,recrutaveis:{blue:own,red:[id('Sam')]}}));
  assert.deepEqual(s.recruitPools.blue,own);
  recruta(s);
  assert.equal(M.supportReason(s,0,'blue-0'),'');
  assert(M.activateSupport(s,0,'blue-0',10),'Recruta usado');
  const novo=s.cards.find(c=>c.recruited);
  assert(own.map(i=>M.roster[i]).includes(novo.name),'só liberados: '+novo.name);
 }
 // v1.7.4: todos os liberados já estão em campo e o Recruta traz um deles repetido; coleção vazia não traz ninguém.
 const s=M.create(true);
 assert(M.start(s,0,{...lineup,recrutaveis:{blue:lineup.blue,red:[]}}));
 recruta(s);
 assert.equal(M.supportReason(s,0,'blue-0'),'');
 const vazio=M.create(true);
 assert(M.start(vazio,0,{...lineup,recrutaveis:{blue:[],red:[]}}));
 recruta(vazio);
 assert.deepEqual(M.supportTargets(vazio,0),[]);
 assert.equal(M.supportReason(vazio,0,'blue-0'),'Recruta: nenhum personagem liberado para recrutar.');
 // Índices inválidos são ignorados.
 const t=M.create(true);assert(M.start(t,0,{...lineup,recrutaveis:{blue:[-1,9999,'x',id('Sheriff')]}}));
 assert.deepEqual(t.recruitPools,{blue:[id('Sheriff')]});
 // A seleção manda a coleção do dono do deck (quem joga ou o Líder bot).
 const tela=read('js/selecao/tela.js');
 assert(tela.includes("const dono=humano||members.find(seat=>seat.leader)||members[0],col=dono&&st.colecoes?.[dono.id];"));
 assert(tela.includes('if(Object.keys(recrutaveis).length)result.recrutaveis=recrutaveis;'));
}

// ---------- Seleção: deck de apoio depois do personagem ----------
{
 const tela=read('js/selecao/tela.js'),css=read('css/selecao.css');
 for(const s of ['function supportCollection(){','startingCards=supportCollection();','function initialDeck(){','function needsDeckStep(seat){',
  "opensSupport=picked&&how!=='tempo'&&needsDeckStep(t.seat);",'function toggleSupport(id){',"speak(team,leader,'Só 1 Lendária no deck: '",
  "'O deck já tem '+limit+' cartas: clique numa marcada para tirar.'","confirm.textContent=falta>0?'Falta'+(falta===1?' 1 carta':'m '+falta+' cartas'):'Confirmar deck';",
  'decks[seat.id]=[...ap.picked];apoioStep=null;','pools[team]=humano?[...(decks[humano.id]||own)]:[...(lider?seatsSupports[lider.id]:own)];',
  "challenge()&&supportInfo(a.id).effect==='recruit'",'As 3 do seu deck já vêm marcadas.','decks:JSON.parse(JSON.stringify(decks)),'])
  assert(tela.includes(s),'seleção: '+s);
 for(const s of ['.sel-apoio-ordem{',".sel-apoio.is-selected:after{content:'NO DECK'",'.sel-apoio[hidden]{display:none}'])assert(css.includes(s),'CSS: '+s);
}

// ---------- Cardume do DD-X: 1 vez por rodada ----------
{
 const s=M.create(true);
 assert(M.start(s,0,{blue:['DD-X','Mike','Elish','Zuri'].map(id),red:['Sam','Fonior','Petra','Barn'].map(id),player:'blue-0'}));
 const ddx=s.cards.find(c=>c.name==='DD-X'),alvo=s.cards.find(c=>c.team==='red');
 turn(s,ddx.id);
 assert(M.options(s,ddx,'player').some(o=>o.action==='fish'),'Cardume disponível');
 assert(M.useSkill(s,ddx.id,'fish',alvo.id,5));
 assert.deepEqual(s.fishUsed,[ddx.id]);
 turn(s,ddx.id);
 assert(!M.options(s,ddx,'player').some(o=>o.action==='fish'),'só 1 vez por rodada');
 assert(read('js/penxy/battle.js').includes('s.zuriUsed=[];s.protectUsed=[];s.sleepUsed=[];s.fishUsed=[];'),'a rodada nova libera de novo');
 assert.match(M.deck[id('DD-X')].description,/^1 vez por rodada: lança quatro peixes/);
}

// ---------- Modo ULTRA do Cavaleiro ----------
{
 const nova=()=>{const s=M.create(true);assert(M.start(s,0,{blue:['Cavaleiro','Mike','Elish','Zuri'].map(id),red:['Sam','Fonior','Petra','Barn'].map(id),player:'blue-0'}));return s;};
 const s=nova(),cav=s.cards.find(c=>c.name==='Cavaleiro');
 turn(s,cav.id);
 assert(!M.options(s,cav,'player').some(o=>o.action==='ultra'),'sem fragmento, sem ULTRA');
 s.fragments.blue=1;s.fragments.void=2;
 const op=M.options(s,cav,'player').find(o=>o.action==='ultra');
 assert(op&&op.target===cav.id);assert.equal(op.label,'Modo ULTRA · gastar 1 Fragmento Primordial');
 cav.hp=300;
 assert(M.useSkill(s,cav.id,'ultra',cav.id,7));
 assert.equal(cav.ultra,true);assert.equal(cav.maxHp,1220);assert.equal(cav.hp,800,'+500 de vida');
 assert.deepEqual([s.fragments.blue,s.fragments.void],[0,3],'o fragmento volta ao monte');
 assert.equal(M.current(s).id,cav.id,'não gasta a vez');
 assert(!M.options(s,cav,'player').some(o=>o.action==='ultra'),'uma vez só');
 assert(s.events.some(e=>/Modo ULTRA · gastou 1 Fragmento Primordial: a armadura quebrou \(sem a redução de 70%\),? (e )?a vida subiu de 300 para 800 PV/.test(e.text)));
 // Vida cheia: 720 → 1220.
 const c=nova(),k=c.cards.find(x=>x.name==='Cavaleiro');turn(c,k.id);c.fragments.blue=2;
 assert(M.useSkill(c,k.id,'ultra',k.id,7));assert.deepEqual([k.hp,k.maxHp,c.fragments.blue],[1220,1220,1]);
 // Sem a armadura, o ataque entra inteiro (antes, 70% bloqueados).
 const dano=ultra=>{
  // v1.7.1: a Petra (golpe único) no lugar do Sam, cuja série de golpes muda o dano a cada sorteio.
  const b=nova(),alvo=b.cards.find(x=>x.name==='Cavaleiro'),petra=b.cards.find(x=>x.name==='Petra');
  if(ultra){turn(b,alvo.id);b.fragments.blue=1;assert(M.useSkill(b,alvo.id,'ultra',alvo.id,7));}
  turn(b,petra.id);b.supports.blue=[null,null,null];b.supports.red=[null,null,null];
  const antes=alvo.hp;assert(M.attack(b,petra.id,alvo.id,9,'bot'));return antes-alvo.hp;
 };
 const normal=dano(false),quebrada=dano(true);
 assert(quebrada>normal*2,'ULTRA sem redução: '+normal+' → '+quebrada);
 // No desafio não há ULTRA; a IA vê a armadura quebrada.
 assert(read('js/penxy/battle.js').includes("if(c.skill==='armor'&&!c.ultra&&!s.desafio&&!s.godChoice&&(s.fragments?.[c.team]||0)>=ULTRA.fragments)"));
 assert(read('js/penxy/ia.js').includes('const reduction=c.ultra?0:Math.min(0.7,profileOf(M,c).damageReduction||0);'));
 assert.deepEqual([M.ULTRA.fragments,M.ULTRA.bonus],[1,500]);
 assert.match(M.deck[id('Cavaleiro')].description,/Modo ULTRA \(em teste\): na vez dele, gastando 1 Fragmento Primordial, a armadura quebra \(sem os 70%\),? (e )?a vida sobe 500 \(720 → 1220\)/);
 // Arena: efeitos do autor carregados antes da interface e ligados.
 const html=read('arena-batalha.html'),ui=read('js/penxy/interface.js'),fx=read('js/penxy/cavaleiro-efeitos.js');
 assert(html.includes('js/penxy/cavaleiro-efeitos.js?v=1.7.0')&&html.indexOf('cavaleiro-efeitos.js')<html.indexOf('interface.js'));
 assert(fx.includes('Cv.regra = { fragmentos: 1, reducaoNormal: 0.7, reducaoUltra: 0, bonusVida: 0.7, vidaNormal: 720, vidaUltra: 1220, atk: 100 };'));
 for(const s of ["if(choice.action==='ultra'){",'await Efeitos.cavaleiro.ultra(card,{...effectOptions(signal),fragmento:fragment,consumir:false,vidaAntes:before,vida:after,reducao:70,onTroca:impact});',
  'await Efeitos.cavaleiro.ataque(source,target,','function syncUltra(){','syncKnightArmor();syncUltra();',"const active=state.phase==='active'&&c.hp>0&&!c.ultra;",
  "if(o.action==='ultra')return actor.hp<=actor.maxHp/2;"])assert(ui.includes(s),'arena: '+s);
}
console.log('PASS v1.7.0: Recruta com personagens liberados, deck de apoio na seleção, Cardume 1 vez por rodada e Modo ULTRA do Cavaleiro.');
