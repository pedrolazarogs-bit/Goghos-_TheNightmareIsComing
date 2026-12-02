// Mão de apoios (v0.77.0): uma carta por reset de velocidade; com a mão cheia nada é entregue nem oferecido para troca;
// com 3 personagens ou menos da equipe em campo, não há mais cartas.
const assert=require('node:assert/strict'),M=require('../js/lab/battle');
function make(ids=[],options={}){const s=M.create(options);ids.forEach(id=>assert(M.equipSupport(s,id)));assert(M.start(s,0,0));s.cards.forEach(c=>{c.atk=0;});return s;}
function step(s,t=1){const c=M.current(s),target=s.cards.find(x=>x.team!==c.team&&x.hp>0);return c.controller==='player'?M.playerAttack(s,target.id,t):M.botAttack(s,c.id,target.id,t);}
function cycle(s){const before=s.completedCycles;for(let i=0;i<8&&s.completedCycles===before;i++)assert(step(s));assert.equal(s.completedCycles,before+1);}
function turn(s,id=s.playerId){s.cursor=s.order.indexOf(id);}
// Uma carta por reset, direto na mão enquanto há vaga.
const s=make();
for(let i=0;i<3;i++){const before=s.supportRewards.length;cycle(s);assert.equal(s.supportRewards.length,before+1);assert(s.supportRewards.at(-1).claimed);assert.equal(s.supports.blue.filter(Boolean).length,i+1);assert.equal(M.pendingSupportReward(s),null);}
// Mão cheia: o reset não entrega nem oferece troca, e o jogo segue sem esperar decisão.
{const hand=JSON.stringify(s.supports),before=s.supportRewards.length;cycle(s);
 assert.equal(s.supportRewards.length,before,'Nada é entregue com a mão cheia');assert.equal(M.pendingSupportReward(s),null,'Sem pergunta de troca');
 assert.equal(JSON.stringify(s.supports),hand);assert(s.events.some(e=>/Mão cheia/.test(e.text)));assert(step(s),'O jogo continua');}
// Abriu vaga (carta usada): o próximo reset volta a entregar, no lugar da usada.
{turn(s);M.player(s).hp=100;const slot=s.supports.blue.findIndex(c=>c&&M.activateSupport(s,s.supports.blue.indexOf(c),s.playerId,5));
 assert(slot>=0,'Uma carta foi usada');assert.equal(s.supports.blue[slot].status,'spent');
 const before=s.supportRewards.length;cycle(s);assert.equal(s.supportRewards.length,before+1);assert.equal(s.supports.blue[slot].instanceId,'reward-'+s.supportRewards.at(-1).uid);}
// Com só 3 personagens da equipe em campo, não há mais cartas de apoio.
{const t=make();t.cards.find(c=>c.team==='blue'&&c.id!==t.playerId).hp=0;const before=t.supportRewards.length;cycle(t);
 assert.equal(t.supportRewards.length,before);assert.equal(t.supports.blue.filter(Boolean).length,0);assert(t.events.some(e=>/só 3 personagens/.test(e.text)));}
console.log('PASS mão de apoios: uma carta por reset de velocidade, nada com a mão cheia (sem troca), volta a entregar com vaga e nada com 3 personagens em campo.');
