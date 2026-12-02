// Torneio sem navegador: a IA nova (GoghosIA.decide) contra a IA clássica (a regra anterior dos bots).
// Cada série usa equipes sorteadas; a IA nova joga uma série de azul e a seguinte de vermelho com as mesmas equipes,
// para a vantagem de começar e a força das cartas não favorecerem um lado.
// Uso: node scripts/ia-torneio.js [séries=40] [simulações=24] [semente=1]
const M=require('../js/penxy/battle.js'),IA=require('../js/penxy/ia.js');
const series=Number(process.argv[2]||40),samples=Number(process.argv[3]||24),seed=Number(process.argv[4]||1);
// Experimentos: WEIGHTS (pesos da IA nova), DEPTH (antecipação) e OPPONENT=smart com OPP_WEIGHTS/OPP_DEPTH (IA contra IA).
const weights=process.env.WEIGHTS?JSON.parse(process.env.WEIGHTS):undefined,depth=process.env.DEPTH?Number(process.env.DEPTH):undefined;
const opponent=process.env.OPPONENT==='smart'?{weights:process.env.OPP_WEIGHTS?JSON.parse(process.env.OPP_WEIGHTS):undefined,depth:process.env.OPP_DEPTH?Number(process.env.OPP_DEPTH):undefined}:null;
const pool=M.roster.map((_,i)=>i).filter(i=>M.speed[i]!==null);
function lineup(rand){const p=[...pool],pick=()=>p.splice(Math.floor(rand()*p.length),1)[0];return {blue:[pick(),pick(),pick(),pick()],red:[pick(),pick(),pick(),pick()]};}
function play(teams,smartTeam,gameSeed){
 const s=M.create(false);
 IA.withRandom(gameSeed,()=>M.start(s,0,teams));
 let now=1,guard=0,decisions=0,ms=0;
 return IA.withRandom(gameSeed+1,()=>{
  while(s.phase!=='finished'&&guard++<4000){
   now+=1000;
   if(s.phase==='round-end'){M.continueRound(s,now);continue;}
   const reward=M.pendingSupportReward(s);if(reward){M.discardSupportReward(s,reward.uid,now);continue;}
   const actor=M.current(s);
   if(!actor||M.automaticTurn(s)||s.blockedTurn){M.pass(s,now);continue;}
   const smart=actor.team===smartTeam,t0=Date.now();
   // As simulações da IA nova usam dados próprios e devolvem os da partida intactos.
   const d=smart?IA.decide(M,s,{now,samples,weights,depth}):opponent?IA.decide(M,s,{now,samples,...opponent}):IA.classic(M,s,{now});
   if(smart){decisions++;ms+=Date.now()-t0;}
   const move=IA.apply(M,s,actor.id,d,now,'bot');
   if(!move.result)M.pass(s,now);
  }
  return {winner:s.winner,score:{...s.score},rounds:s.round,decisions,ms};
 });
}
let wins=0,losses=0,rounds={smart:0,classic:0},decisions=0,ms=0;
const rand=(()=>{let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};})();
for(let i=0;i<series;i++){
 const teams=lineup(rand),smartTeam=i%2?'red':'blue',other=smartTeam==='blue'?'red':'blue';
 const r=play(teams,smartTeam,seed*1000+Math.floor(i/2));
 if(r.winner===smartTeam)wins++;else if(r.winner===other)losses++;
 rounds.smart+=r.score[smartTeam];rounds.classic+=r.score[other];decisions+=r.decisions;ms+=r.ms;
 if(process.env.VERBOSE)console.log('série',i+1,'IA nova de',smartTeam,'·',r.winner===smartTeam?'venceu':'perdeu',r.score[smartTeam]+'×'+r.score[other]);
}
const rate=wins/Math.max(1,wins+losses);
console.log(JSON.stringify({series,samples,wins,losses,rate:+rate.toFixed(3),rounds,msPorDecisao:+(ms/Math.max(1,decisions)).toFixed(1)}));
if(process.env.MIN_RATE&&rate<Number(process.env.MIN_RATE)){console.error('IA nova abaixo do mínimo: '+rate.toFixed(3));process.exitCode=1;}
