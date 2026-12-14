// v0.75.0: IA das batalhas — decisões claras em cenários montados, sem mexer na partida real, rápida e reproduzível.
const assert=require('node:assert/strict');
const M=require('../js/penxy/battle.js'),IA=require('../js/penxy/ia.js');
const idx=n=>M.roster.indexOf(n);
function battle(blue,red){const s=M.create(false);IA.withRandom(3,()=>assert(M.start(s,0,{blue:blue.map(idx),red:red.map(idx)})));for(const c of s.cards)c.status=[];return s;}
const by=(s,n)=>s.cards.find(c=>c.name===n);
const turnOf=(s,c)=>{s.cursor=s.order.indexOf(c.id);s.blockedTurn='';};
const nameOf=(s,d)=>s.cards.find(c=>c.id===d.target)?.name;
// Golpe final: com o último inimigo ao alcance, elimina e fecha a rodada (não espera os aliados).
{const s=battle(['Endrik','Sam','Elish','Zuri'],['Petra','Cavaleiro','DD-X','Unicorn']);for(const n of ['Petra','Cavaleiro','DD-X'])by(s,n).hp=0;by(s,'Unicorn').hp=100;turnOf(s,by(s,'Endrik'));
 const d=IA.decide(M,s,{now:10});assert.equal(d.kind,'attack');assert.equal(nameOf(s,d),'Unicorn');assert.match(d.reason,/pode eliminar Unicorn/);}
// Foco: elimina a ameaça que está ao alcance em vez de bater no tanque cheio.
{const s=battle(['Endrik','Sam','Elish','Zuri'],['Petra','Cavaleiro','DD-X','Unicorn']);by(s,'Petra').hp=150;turnOf(s,by(s,'Endrik'));
 // v0.99.13: com o Unicorn 390/50 da v0.99.12 a busca pode preferir ferir o Suporte; o essencial é não bater no tanque cheio.
 const d=IA.decide(M,s,{now:10}),rank=n=>d.ranking.findIndex(r=>r.kind==='attack'&&nameOf(s,r)===n);
 assert(['Petra','Unicorn'].includes(nameOf(s,d)));assert(rank('Petra')>=0&&rank('Petra')<rank('Cavaleiro'));}
// Cura Vitalícia quando os aliados estão quase caindo.
{const s=battle(['Zuri','Sam','Elish','Endrik'],['Petra','Cavaleiro','DD-X','Unicorn']);for(const n of ['Sam','Elish','Endrik'])by(s,n).hp=Math.round(by(s,n).maxHp*0.2);turnOf(s,by(s,'Zuri'));
 const d=IA.decide(M,s,{now:10});assert.equal(d.kind,'skill');assert.equal(d.choice.action,'zuriHeal');}
// Elish (v0.91.0): a cura vai só para aliados feridos; inimigos feridos nunca aparecem como alvo da cura.
{const s=battle(['Elish','Sam','Zuri','Endrik'],['Petra','Cavaleiro','DD-X','Unicorn']);for(const n of ['Petra','Cavaleiro','DD-X','Unicorn','Sam'])by(s,n).hp=Math.round(by(s,n).maxHp*0.5);turnOf(s,by(s,'Elish'));
 const d=IA.decide(M,s,{now:10}),heals=d.ranking.filter(r=>r.kind==='skill'&&r.choice.action==='heal');
 assert.deepEqual(heals.map(r=>nameOf(s,r.choice)),['Sam'],'A cura só oferece o aliado ferido');
 if(d.kind==='skill')assert.equal(s.cards.find(c=>c.id===d.choice.target).team,'blue');}
// O Duelista do Sheriff (4–6 elimina quem ataca) pesa: com um alvo melhor, o Sheriff fica para depois.
{const s=battle(['Sam','Elish','Zuri','Endrik'],['Sheriff','Cavaleiro','DD-X','Unicorn']);by(s,'Unicorn').hp=200;turnOf(s,by(s,'Sam'));
 const d=IA.decide(M,s,{now:10});assert.equal(d.kind,'attack');assert.notEqual(nameOf(s,d),'Sheriff');}
// Mago: gasta só a mana que garante a eliminação; sem eliminação à vista, não desperdiça.
{const s=battle(['Fonior','Sam','Elish','Zuri'],['Petra','Cavaleiro','DD-X','Unicorn']);for(const n of ['Cavaleiro','DD-X','Unicorn'])by(s,n).hp=0;
 const f=s.cards.find(c=>c.role==='Mago'&&c.team==='blue');by(s,'Petra').hp=Math.round(f.atk*1.15);turnOf(s,f);
 const d=IA.decide(M,s,{now:10});assert.equal(nameOf(s,d),'Petra');assert.equal(d.mana,3,'+20% (1 de mana do ataque e 2 adicionais) basta para eliminar');}
// Mais simulações não mudam o essencial: decide sem mexer na partida real nem nos dados do jogo.
{const s=battle(['Sheriff','Dashow Only','Elish','Zuri'],['Petra','Endrik','Cavaleiro','DD-X']),before=JSON.stringify(s),random=Math.random;
 const t0=Date.now(),a=IA.decide(M,s,{now:10}),ms=Date.now()-t0,b=IA.decide(M,s,{now:10});
 assert.equal(JSON.stringify(s),before,'A partida real não muda');assert.equal(Math.random,random,'Os dados do jogo voltam ao normal');
 assert.deepEqual([a.kind,a.target,a.mana,a.choice?.action],[b.kind,b.target,b.mana,b.choice?.action],'Mesma situação, mesma decisão');
 assert(ms<600,'Decide rápido ('+ms+' ms)');
 assert(a.ranking.length>=4&&a.ranking.every((r,i,x)=>!i||x[i-1].score>=r.score),'Opções ordenadas pela nota');}
// Partida inteira só com a IA nova: termina sem erro e sem travar.
{const s=battle(['Rayvilin','Dashow Only','Sheriff','Zuri'],['Chama','Endrik','Cavaleiro','Penxy']);let now=1,guard=0;
 while(s.phase!=='finished'&&guard++<3000){now+=1000;
  if(s.phase==='round-end'){M.continueRound(s,now);continue;}
  const reward=M.pendingSupportReward(s);if(reward){M.discardSupportReward(s,reward.uid,now);continue;}
  const a=M.current(s);if(!a||M.automaticTurn(s)||s.blockedTurn){M.pass(s,now);continue;}
  const d=IA.decide(M,s,{now,samples:8,depth:6});if(!IA.apply(M,s,a.id,d,now,'bot').result)M.pass(s,now);}
 assert.equal(s.phase,'finished','Série completa');assert(s.score.blue===M.winsNeeded(s,'blue')||s.score.red===M.winsNeeded(s,'red'),'v1.1.1: o Casual fecha com 2');}
// v0.99.13: apoios dos bots. A mão da equipe de quem joga é dele: o bot aliado não gasta essas cartas; o bot da equipe
// sem pessoa usa a dele (aqui, Bandeide num aliado ferido).
{const s=M.create();assert(M.start(s,0,idx('Sam')));s.markRequests=[];s.hauntPicker=null;
 const slot=id=>({id,instanceId:'t-'+id,status:'ready',targetId:null});
 for(const team of ['blue','red']){s.supports[team]=[slot('bandeide'),null,null];for(const c of s.cards.filter(c=>c.team===team))c.hp=Math.max(1,c.maxHp-120);}
 // v1.3.0: só cartas na fila (a Escrita Mortal do Vaglar pode tirar um rival da fila logo no início, por sorteio).
 const naFila=c=>c.hp>0&&s.order.includes(c.id);
 const ally=s.cards.find(c=>c.team==='blue'&&c.controller==='bot'&&naFila(c)),foe=s.cards.find(c=>c.team==='red'&&naFila(c));
 // v1.7.1: cada bot tem a própria mão. Com a mão dele vazia, o aliado não gasta a mão de quem joga; com uma carta
 // pronta na mão dele, usa (Bandeide num aliado ferido). O rival usa a mão dele, não a da equipe.
 s.supports[ally.id]=[null,null,null];s.supports[foe.id]=[slot('bandeide'),null,null];s.supports.red=[null,null,null];
 turnOf(s,ally);assert.equal(IA.chooseSupport(M,s),null,'o bot aliado não usa a mão de quem joga');
 s.supports[ally.id]=[null,slot('bandeide'),null];
 const mine=IA.chooseSupport(M,s);assert(mine&&mine.card.id==='bandeide'&&mine.index===1,'o bot aliado usa a própria mão');
 assert.equal(s.cards.find(c=>c.id===mine.target).team,'blue');
 assert(M.activateSupport(s,mine.index,mine.target,5,ally),'Bandeide do aliado');
 assert.equal(s.supports[ally.id][1].status,'spent');assert.equal(s.supports.blue[0].status,'ready','a mão de quem joga fica intacta');
 turnOf(s,foe);const pick=IA.chooseSupport(M,s);assert(pick&&pick.card.id==='bandeide','o bot rival usa a própria mão');
 assert.equal(s.cards.find(c=>c.id===pick.target).team,'red');}
console.log('PASS IA: golpe final, foco na ameaça, Cura Vitalícia, sem curar inimigo, respeita o Duelista, mana na medida, sem efeitos colaterais, série completa, apoios só na mão do próprio bot (aliados também usam a deles).');
