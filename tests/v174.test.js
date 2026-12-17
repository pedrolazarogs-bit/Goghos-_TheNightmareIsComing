// v1.7.4 (pedido do autor): "O Recruta pode recrutar qualquer um que esteja liberado na conta do bot ou do jogador. Não
// precisa ser único, pode estar repetido na partida." O grupo do Recruta é a coleção de quem é dono da mão (o jogador, ou
// o bot com a própria mão), sem tirar quem já está em campo. Ficam de fora só os deuses e os banidos da partida.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const M=require('../js/penxy/battle');
const id=name=>{const i=M.roster.indexOf(name);assert(i>=0,name);return i;};
const names=list=>list.map(i=>M.roster[i]);
function turn(s,cid){s.cursor=s.order.indexOf(cid);s.blockedTurn='';assert.equal(M.current(s).id,cid);}
const card=uid=>({id:'recruta',instanceId:uid,status:'ready',targetId:null,deck:true,charge:10,need:10,uses:0});
function recruta(s){s.supports.blue=[card('deck-blue-0'),null,null];turn(s,'blue-0');}
const iniciais=['Mike','Stally','Elish'].map(id);
const casual={blue:['Mike','Stally','Elish','Mike'].map(id),red:['Stally','Elish','Mike','Elish'].map(id),player:'blue-0'};

// Conta nova (só os iniciais), os três já em campo: o Recruta traz um deles repetido.
{
 const vistos=new Set();
 for(let k=0;k<30;k++){
  const s=M.create(true);
  assert(M.start(s,0,{...casual,recrutaveis:{blue:iniciais,red:iniciais}}));
  recruta(s);
  assert.equal(M.supportReason(s,0,'blue-0'),'','o Recruta pode ser usado');
  assert.deepEqual(M.supportTargets(s,0).map(c=>c.id),['blue-0']);
  const r=M.activateSupport(s,0,'blue-0',10);
  assert(r,'Recruta usado');
  const novo=s.cards.find(c=>c.recruited);
  assert(names(iniciais).includes(novo.name),'só da coleção: '+novo.name);
  assert(s.cards.filter(c=>c.name===novo.name).length>=2,'repetido na partida');
  assert.equal(novo.team,'blue');assert(novo.hp>0);assert(s.order.includes(novo.id));
  assert.equal(new Set(s.cards.map(c=>c.id)).size,s.cards.length,'ids únicos');
  assert.match(r.text,new RegExp(novo.name+' entrou como aliado nesta rodada'));
  vistos.add(novo.name);
 }
 assert(vistos.size>=2,'sorteia entre os liberados: '+[...vistos]);
}
// Coleção completa: qualquer liberado, inclusive quem está em campo; nunca os deuses.
{
 const todos=M.roster.map((_,i)=>i);
 const deuses=M.roster.filter(n=>/^(Zeneerian|Z[ée]dia)$/.test(n));
 const vistos=new Set();
 for(let k=0;k<80;k++){
  const s=M.create(true);
  assert(M.start(s,0,{...casual,recrutaveis:{blue:todos}}));
  recruta(s);assert(M.activateSupport(s,0,'blue-0',10));
  const novo=s.cards.find(c=>c.recruited);
  assert(!deuses.includes(novo.name),'deus não é recrutado');
  vistos.add(novo.name);
 }
 assert(vistos.size>10,'variedade: '+vistos.size);
}
// Banidos da partida ficam de fora; coleção toda banida mostra o motivo.
{
 const s=M.create(true);
 assert(M.start(s,0,{...casual,recrutaveis:{blue:iniciais}}));
 s.draft={...(s.draft||{}),bans:[{name:'Mike'},{name:'Stally'}]};
 recruta(s);
 for(let k=0;k<10;k++){const t=structuredClone(s);assert(M.activateSupport(t,0,'blue-0',10));assert.equal(t.cards.find(c=>c.recruited).name,'Elish');}
 s.draft.bans.push({name:'Elish'});
 assert.deepEqual(M.supportTargets(s,0),[]);
 assert.equal(M.supportReason(s,0,'blue-0'),'Recruta: todos os 3 personagens da sua coleção (Mike, Stally, Elish) estão banidos nesta partida.');
 const u=M.create(true);
 assert(M.start(u,0,{...casual,recrutaveis:{blue:[id('Mike')]}}));
 u.draft={...(u.draft||{}),bans:[{name:'Mike'}]};
 recruta(u);
 assert.equal(M.supportReason(u,0,'blue-0'),'Recruta: o único personagem da sua coleção (Mike) está banido nesta partida.');
}
// Bot com a própria mão: recruta da coleção dele, mesmo quem já está em campo.
{
 const s=M.create(true);
 assert(M.start(s,0,{...casual,recrutaveis:{blue:iniciais,'blue-1':[id('Stally')]}}));
 const bot=s.cards.find(c=>c.id==='blue-1');
 if(bot.controller==='bot'&&M.handKey(s,bot)==='blue-1'){
  s.supports['blue-1']=[card('deck-blue-1'),null,null];turn(s,'blue-1');
  assert.equal(M.supportReason(s,0,'blue-1',bot),'');
  assert(M.activateSupport(s,0,'blue-1',10,bot));
  assert.equal(s.cards.find(c=>c.recruited).name,'Stally');
 }
}
// Carta, versões e chaves de cache.
{
 const sup=require('../js/lab/supports.js');
 const list=Array.isArray(sup)?sup:sup.supportCards||sup.cards||Object.values(sup).find(Array.isArray);
 const rec=list.find(c=>c.id==='recruta');
 assert.equal(rec.description,'Recruta um aliado aleatório entre os personagens liberados na conta de quem usa (pode repetir quem já está na partida) para lutar nesta rodada.');
 for(const f of ['arena-batalha.html','index.html','pacotes.html'])assert(read(f).includes('js/lab/supports.js?v=1.7.4'),f);
 assert(/js\/penxy\/battle\.js\?v=1\.([7-9]|[1-9]\d)\.\d+/.test(read('arena-batalha.html')));
 assert(/version:'1\.([7-9]|[1-9]\d)\.\d+'/.test(read('js/config.js')));
 const b=read('js/penxy/battle.js');
 // v1.12.0: fora do Multiplayer local o Recruta também não traz o Dabby Edy (só do Multiplayer local).
 assert(b.includes("const excluded=new Set([...GOD_ARTS,...(s.local?[]:MULTIPLAYER_ARTS),...(s.draft?.bans||[]).map(b=>b.index??roster.indexOf(b.name))]);"),'sem tirar quem está em campo');
}
console.log('PASS v1.7.4: o Recruta traz qualquer personagem liberado na conta (do jogador ou do bot), mesmo repetido na partida; deuses e banidos ficam de fora.');
