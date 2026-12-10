// v0.88.0: deuses primordiais (Zeneerian e Zédia) — só entram com os 3 Fragmentos Primordiais, que chegam junto com as cartas de apoio.
const assert=require('node:assert/strict');
const M=require('../js/penxy/battle.js');
const S=require('../js/selecao/modelo.js');
const idx=n=>M.roster.indexOf(n);
const by=(s,id)=>s.cards.find(c=>c.id===id);

// 1) Seleção: os deuses aparecem como DEUS e ninguém bane nem escolhe.
{
 for(const banimentos of [true,false]){
  const st=S.create(M.deck,{banimentos});
  for(const name of S.GODS){const i=idx(name);assert.equal(S.statusOf(st,i).type,'god');assert(!S.available(st).includes(i));}
  assert.deepEqual(st.bans,[],'sem banimentos automáticos');
  let guard=0;
  while(st.phase==='draft'&&guard++<40){const t=S.current(st),i=S.botChoice(st,()=>0);assert(!S.GODS.includes(M.deck[i].name));assert(!S.act(st,t.seat.id,idx('Zeneerian')));assert(S.act(st,t.seat.id,i));}
  const l=S.lineups(st);assert(![...l.blue,...l.red].some(i=>S.GODS.includes(M.deck[i].name)));
 }
 // O sorteio rápido da batalha também não escolhe deuses.
 for(let k=0;k<20;k++){const q=M.create();assert(M.start(q,0,idx('Sam')));assert(!q.cards.some(c=>S.GODS.includes(c.name)));}
}

function battle(blue=['Elish','Zuri','Mike','Unicorn'],red=['Z-Zus','Endrik','DD-X','Eletric']){
 const s=M.create();
 assert(M.start(s,0,{blue:blue.map(idx),red:red.map(idx),player:'blue-0'}));
 for(const c of s.cards){c.status=[];if(c.team==='blue')c.maxHp=c.hp=5000;}
 s.blockedTurn='';
 return s;
}
let clock=1;
const pass=s=>{const r=M.pass(s,clock++);return r;};
// Passa vezes até a condição valer (ou o limite).
const until=(s,cond,limit=200)=>{for(let k=0;k<limit&&!cond();k++){if(s.phase!=='active')return false;if(!pass(s))return cond();}return cond();};

// 2) Os 3 fragmentos saem do monte (v0.91.0: só fragmentos no sorteio, para o teste); com os 3, a partida espera a escolha do deus.
{
 const s=battle();s.montePesos={comum:0,raro:0,epico:0,lendario:0,primordial:1};
 assert.deepEqual({v:s.fragments.void,b:s.fragments.blue,r:s.fragments.red},{v:3,b:0,r:0});
 assert(until(s,()=>s.fragments.blue===1),'1º fragmento sai do monte');
 assert.deepEqual(s.draws.map(d=>[d.type,d.placed,d.team]),[['fragmento',true,'blue']],'uma carta por reset');
 assert.equal(s.supportRewards.length,0,'o fragmento não vem junto com uma carta de apoio');
 assert(s.events.some(e=>/Fragmento Primordial 1\/3 para a equipe azul/.test(e.text)));
 assert(until(s,()=>s.fragments.blue===3),'3 fragmentos');
 assert.equal(s.fragments.void,0);assert.equal(s.fragments.red,0,'só equipes com jogador recebem cartas e fragmentos');
 assert.deepEqual(s.godChoice,{team:'blue'});
 assert.deepEqual(M.godOptions(s).map(o=>o.name),['Zeneerian','Zédia']);
 assert.equal(M.pass(s,clock++),false,'a partida espera a escolha do deus');
 const cur=M.current(s).id;
 const r=M.summonGod(s,'zeneerian',clock++);
 assert.equal(r.id,'blue-4');
 const z=by(s,'blue-4');
 assert.equal(z.name,'Zeneerian');assert.equal(z.maxHp,999);assert.equal(z.atk,100);assert.equal(z.speed,7);assert.equal(z.controller,'bot');assert(z.god);
 assert(s.order.includes('blue-4'));assert.equal(M.current(s).id,cur,'a vez continua com quem estava');
 assert.equal(s.godChoice,null);assert.equal(s.fragments.blue,0);assert.equal(s.fragments.void,0);
 assert.equal(M.summonGod(s,'zedia',clock++),null,'só uma invocação');
 // Com o deus em campo os fragmentos estão fundidos nele: o monte não tem fragmentos e só saem cartas de apoio.
 assert(M.monte(s).every(c=>c.type==='apoio'));
 s.montePesos=null;const before=s.draws.length;s.supports.blue=[null,null,null];
 until(s,()=>s.draws.length>before);
 assert(s.draws.slice(before).every(d=>d.type==='apoio'));
 assert.equal(s.fragments.blue+s.fragments.red+s.fragments.void,0);
 // 3) Presença: 100 (ataque impresso) em todos os oponentes, sem esquiva, sem Parry, sem redução de dano, sem proteção nem Retaguarda.
 // v0.99.3: pela regra do autor, a Presença não depende da vez do Zeneerian: atinge a cada turno corrido, e na vez dele não há
 // ataque (a vez passa sozinha). Com 1 ou 2 no d6, o ataque crítico soma +15 em cada oponente.
 for(const c of s.cards)if(c.team==='red'){c.maxHp=c.hp=2000;c.status=[];}
 by(s,'red-0').link=null;
 assert(until(s,()=>M.current(s).id==='blue-4'),'vez do Zeneerian');
 assert(M.automaticTurn(s),'a vez dele passa sozinha');
 assert.equal(M.attack(s,'blue-4','red-2',clock++,'bot'),null,'sem ataque na vez dele');
 const hp=Object.fromEntries(s.cards.filter(c=>c.team==='red').map(c=>[c.id,c.hp]));
 const random=Math.random;Math.random=()=>0.55;   // d6 = 4: sem crítico
 let res;try{res=M.resolveHits(s,()=>M.pass(s,clock++));}finally{Math.random=random;}
 assert(res.result,'a vez passa');assert.equal(res.presence.length,1,'um pulso');
 for(const id of Object.keys(hp))assert.equal(by(s,id).hp,hp[id]-100,'100 em '+by(s,id).name);
 assert.equal(res.defenses.length,0,'sem esquiva nem Parry');
 assert(res.hits.every(h=>h.presence));
 assert(s.events.some(e=>/Zeneerian · Presença \(turno corrido\) →/.test(e.text)));
 // O pulso vem em qualquer vez, não só na dele.
 assert.notEqual(M.current(s).id,'blue-4');
 const hp2=Object.fromEntries(s.cards.filter(c=>c.team==='red').map(c=>[c.id,c.hp]));
 Math.random=()=>0.01;   // d6 = 1: ataque crítico
 try{res=M.resolveHits(s,()=>M.pass(s,clock++));}finally{Math.random=random;}
 assert.equal(res.presence.length,1);assert.deepEqual(res.presence[0].critical,{dado:1,bonus:15});
 for(const id of Object.keys(hp2))assert.equal(by(s,id).hp,hp2[id]-115,'115 no crítico em '+by(s,id).name);
 // 5) Se o deus cair, os 3 fragmentos voltam ao monte e ele sai da equipe na rodada seguinte.
 // Um golpe fatal num Zeneerian atordoado (sem esquiva) derruba o deus.
 const foe=s.cards.find(c=>c.name==='Endrik');
 const sx=M.resolveHits(s,()=>{const t=by(s,'blue-4');t.hp=1;t.status=[{type:'stun',name:'Atordoado',source:foe.id,turns:2}];s.cursor=s.order.indexOf(foe.id);s.blockedTurn='';return M.attack(s,foe.id,'blue-4',clock++,'bot');});
 assert.equal(by(s,'blue-4').hp,0,'Zeneerian caiu');
 assert.equal(s.god,null);assert.deepEqual([s.fragments.void,s.fragments.blue,s.fragments.red],[3,0,0]);
 assert(sx.godFalls.some(f=>f.id==='blue-4'));
 assert(s.events.some(e=>/Os 3 Fragmentos Primordiais voltaram ao monte/.test(e.text)));
 assert.equal(M.monte(s).filter(c=>c.type==='fragmento').length,3,'de volta ao monte');
 for(const c of s.cards)if(c.team==='blue'&&c.id!=='blue-4')c.hp=1;
 for(const c of s.cards)if(c.team==='red')c.hp=0;
 s.phase='round-end';M.continueRound(s,clock++);
 assert(!s.cards.some(c=>c.id==='blue-4'),'sem deus na rodada seguinte');
}

// 4) v0.99.12: o deus fica em campo só até o fim da rodada e cada deus entra uma vez por série.
{
 const s=battle();
 s.fragments={void:0,blue:3,red:0,last:null};s.godChoice={team:'blue'};
 assert.equal(M.summonGod(s,'zeneerian',clock++).name,'Zeneerian');
 for(const c of s.cards)if(c.team==='red')c.hp=1;
 by(s,'blue-4').hp=500;
 pass(s);
 assert.equal(s.phase,'round-end','o pulso seguinte encerra a rodada');assert.equal(s.roundWinner,'blue');
 M.continueRound(s,clock++);
 assert(!s.cards.some(c=>c.id==='blue-4'),'o deus sai de campo ao fim da rodada');
 assert.equal(s.god,null);
 assert(s.events.some(e=>/Zeneerian saiu de campo ao fim da rodada\. Os 3 Fragmentos Primordiais voltaram ao monte\./.test(e.text)));
 assert.equal(s.fragments.void,3,'os fragmentos voltam ao monte (ainda falta a Zédia)');
 assert.deepEqual(M.remainingGods(s).map(g=>g.key),['zedia'],'Zeneerian já entrou nesta série');
 s.fragments={void:0,blue:3,red:0,last:null};s.godChoice={team:'blue'};
 assert.deepEqual(M.godOptions(s).map(g=>g.key),['zedia']);
 assert(!M.summonGod(s,'zeneerian',clock++),'não volta na mesma série');
}

// 6) Zédia: aliados não são eliminados (VIVA!, ficam com 1 PV) e ela é imune a eliminação instantânea.
{
 const s=battle(['Elish','Zuri','Mike','Unicorn'],['Nully','Sheriff','Sarck','Endrik']);
 s.fragments={void:0,blue:3,red:0,last:null};s.godChoice={team:'blue'};
 assert.equal(M.summonGod(s,'zedia',clock++).name,'Zédia');
 const zd=by(s,'blue-4');assert.equal(zd.maxHp,999);assert.equal(zd.atk,null);assert.equal(zd.speed,null);
 assert(!s.order.includes('blue-4'),'sem velocidade, a Zédia não entra na fila (não age)');
 const elish=by(s,'blue-0');elish.hp=50;
 const nully=s.cards.find(c=>c.name==='Nully'),sheriff=s.cards.find(c=>c.name==='Sheriff');
 // Corte comum fatal num aliado: VIVA.
 s.cursor=s.order.indexOf(nully.id);s.blockedTurn='';
 const v=M.resolveHits(s,()=>M.attack(s,nully.id,'blue-0',clock++,'bot',{face:3}));
 assert.equal(elish.hp,1,'o aliado fica com 1 PV');
 assert(v.defenses.some(d=>d.kind==='viva'&&d.source==='blue-4'&&d.target==='blue-0'));
 // Katana com 6 (execução) na Zédia: imune.
 s.cursor=s.order.indexOf(nully.id);s.blockedTurn='';
 const k=M.resolveHits(s,()=>M.attack(s,nully.id,'blue-4',clock++,'bot',{face:6}));
 assert.equal(zd.hp,999,'execução não elimina a Zédia');
 assert(k.defenses.some(d=>d.kind==='zediaImmune'&&d.target==='blue-4'));
 // Magnum do Sheriff com 1: imune.
 s.cursor=s.order.indexOf(sheriff.id);s.blockedTurn='';
 M.attack(s,sheriff.id,'blue-4',clock++,'bot',null,null,null,0,{face:1});
 assert.equal(zd.hp,999,'Magnum não elimina a Zédia');
 // Dano comum derruba a Zédia, e os aliados voltam a cair.
 zd.hp=10;s.cursor=s.order.indexOf(nully.id);s.blockedTurn='';
 M.attack(s,nully.id,'blue-4',clock++,'bot',{face:3});
 assert.equal(zd.hp,0,'Zédia cai por dano');
 assert.deepEqual([s.fragments.void,s.fragments.blue],[3,0],'fragmentos voltam ao monte');
}

// 7) Sem peso para o Primordial, nenhum fragmento sai do monte (as cartas de apoio continuam saindo).
{
 const s=battle();s.montePesos={primordial:0};
 until(s,()=>s.supportRewards.length>=3,300);
 assert(s.supportRewards.length>=1);assert.equal(s.fragments.void,3);assert(s.draws.every(d=>d.type==='apoio'));
}
// 8) Arena: scripts dos efeitos carregados, chaves novas, 5ª posição da fila e bandeja dos fragmentos.
{
 const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..');
 const html=fs.readFileSync(path.join(root,'arena-batalha.html'),'utf8');
 for(const f of ['zeneerian-efeitos.js?v=0.88.0','zedia-efeitos.js?v=0.88.0','js/penxy/battle.js?v=0.99.13','interface.js?v=0.99.13','penxy-hud.css?v=0.99.4','arena-perspectiva.css?v=0.99.13'])assert(html.includes(f),f);
 assert(html.indexOf('zedia-efeitos.js')<html.indexOf('interface.js'),'efeitos antes da interface');
 const css=fs.readFileSync(path.join(root,'css/arena-perspectiva.css'),'utf8');
 for(const t of ['blue','red'])assert(css.includes('.team.'+t+' .combat-card[data-depth="4"]'),'5ª posição da fila '+t);
 for(const f of ['assets/arena/fragmento.webp','assets/arena/deuses/zeneerian.webp','assets/arena/deuses/zeneerian-virgem.webp','assets/arena/deuses/zedia.webp','assets/arena/deuses/zedia-virgem.webp'])assert(fs.existsSync(path.join(root,f)),f);
 const ui=fs.readFileSync(path.join(root,'js/penxy/interface.js'),'utf8');
 assert(ui.includes("id='fragment-tray'")||ui.includes('fragment-tray'),'bandeja dos fragmentos');
}
console.log('PASS deuses: fora da seleção, 3 fragmentos do monte, escolha do deus, Presença de 100 em área, VIVA da Zédia, imunidade e volta dos fragmentos ao vazio.');
