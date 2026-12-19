// v1.4.0: Stally (Voadora) e Rayyb (Soninho) pelas referências do autor (Stally___Voadora.html e rayyb-efeitos.js).
// Stally: carta nova (530 de vida, 90 de ataque, 3 VEL, fôlego 4, escudo de Parry 4). Voadora: o d6 rola antes do golpe; com 1 ou
// 2 acerta (ataque + 80) e atordoa por 3 turnos corridos (v1.7.0; antes, 3 vezes do próprio alvo); de 3 a 6 erra (sem dano e sem atordoamento).
// Rayyb: Soninho 1 vez por rodada; na vez do adormecido, o d6 rola e 1 ou 2 acorda.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const M=require('../js/penxy/battle');
const id=name=>M.roster.indexOf(name);
function fixture(blue,red){
 const team=names=>[...new Set([...names,'Unicorn','Mike','DD-X','Elish'])].slice(0,4).map(id);
 const s=M.create(false);assert(M.start(s,0,{blue:team(blue),red:team(red)}));
 return {s,a:s.cards[0],t:s.cards[4]};
}
function turn(s,c){s.cursor=s.order.indexOf(c.id);s.blockedTurn='';assert.equal(M.current(s),c);}
function use(s,a,action,t){turn(s,a);return M.resolveHits(s,()=>{assert(M.useSkill(s,a.id,action,t.id,1));return true;});}
function dice(n,run){const rand=Math.random;try{Math.random=()=>((n-.5)/6);return run();}finally{Math.random=rand;}}
// Passa a vez até chegar a do alvo; devolve o que o começo da vez dele registrou (dado de acordar, estrelinha do stun).
function untilTurnOf(s,c,face=6){
 let move=null;
 for(let i=0;i<40&&!move;i++){
  assert.equal(s.phase,'active');
  const r=dice(face,()=>M.resolveHits(s,()=>M.pass(s,i+2)));
  if(M.current(s)===c)move=r;
 }
 assert(move,'a vez de '+c.name+' chegou');return move;
}

// Ficha e carta da Stally.
{
 const st=M.deck[id('Stally')];
 assert.equal(st.name,'Stally');assert.equal(st.title,'Voadora');assert.equal(st.role,'Fighter');assert.equal(st.skill,'kick');
 assert.deepEqual([st.maxHp,st.baseAtk,st.speed,st.breath,st.cardBadge,st.attackName],[530,90,3,4,4,'Kick']);
 assert.equal(st.image,'assets/arena/stally.webp');
 assert.match(st.description,/\+80 de dano/);assert.match(st.description,/1 ou 2 acerta e atordoa o alvo por 3 turnos corridos/);
 assert.match(st.description,/de 3 a 6 erra \(sem dano e sem atordoamento\)/);
 assert.deepEqual(M.KICK,{lands:[1,2],bonus:80,turns:3});
 const webp=fs.readFileSync(path.join(root,'assets/arena/stally.webp'));
 assert.equal(crypto.createHash('sha256').update(webp).digest('hex'),'a25d6092f4f5e407b64d0c1a9c3f14b439d29769b83c62533ab7c8fc55ef4d4b','arte do autor sem mudança');
 const ry=M.deck[id('Rayyb')];
 assert.deepEqual([ry.maxHp,ry.baseAtk,ry.speed,ry.breath,ry.attackName],[240,90,5,4,'Sleeping Pill'],'Rayyb segue a carta impressa');
 assert.match(ry.description,/^Uma vez por rodada, faz um rival dormir\./);assert.match(ry.description,/com 1 ou 2 acorda e joga; senão, perde a vez/);
}

// Voadora: 1 e 2 acertam (+80) e atordoam; 3 a 6 erram sem dano nem stun.
for(let face=1;face<=6;face++){
 const {s,a,t}=fixture(['Stally'],['Elish']);
 const move=dice(face,()=>use(s,a,'kick',t));
 const kick=move.kicks[0],lands=face<=2;
 assert.deepEqual([kick.face,kick.lands,kick.stunned],[face,lands,lands],'face '+face);
 assert.equal(t.maxHp-t.hp,lands?170:0,'dano com '+face);
 assert.equal(t.status.some(e=>e.type==='stun'),lands);
 if(lands){const stun=t.status.find(e=>e.type==='stun');assert.equal(stun.ownTurns,3);assert(Number.isInteger(stun.start),'guarda o turno da Voadora');}
 assert.match(s.events.map(e=>e.text).join('\n'),lands?/acertou e atordoou por 3 turnos/:/errou \(sem dano e sem atordoamento\)/);
}

// Parry: o golpe que acerta no dado ainda pode ser defendido (sem dano e sem stun).
{
 const {s,a,t}=fixture(['Stally'],['DD-X']);   // DD-X: Fighter com escudo 3 (d6 ≤ 3 defende)
 const move=dice(1,()=>use(s,a,'kick',t));
 assert(move.kicks[0].lands&&move.kicks[0].defended&&!move.kicks[0].stunned);
 assert(move.defenses.some(d=>d.kind==='parry'));assert.equal(t.hp,t.maxHp);assert(!t.status.some(e=>e.type==='stun'));
}

// v1.7.0 (pedido do autor): o stun conta turnos corridos (cada vez que a fila anda), não as vezes do alvo. A vez da própria
// Voadora não conta; cada turno corrido depois dela tira uma estrela (2, 1, 0) e, no terceiro, o stun sai. Quem tiver a vez
// enquanto o stun dura perde a vez; depois, joga normalmente.
{
 const {s,a,t}=fixture(['Stally'],['Elish']);
 dice(1,()=>use(s,a,'kick',t));
 const stun=()=>t.status.find(e=>e.type==='stun');
 assert.equal(stun().ownTurns,3,'a vez da Voadora não conta');
 const lefts=[];let blocked=0;
 for(let k=0;k<3;k++){
  const before=stun()?.ownTurns;
  const move=dice(6,()=>M.resolveHits(s,()=>M.pass(s,k+2)));
  assert.deepEqual(move.stunTicks,[{id:t.id,left:before-1}],'turno corrido '+(k+1));lefts.push(move.stunTicks[0].left);
  if(M.current(s)===t&&stun()){assert.match(s.blockedTurn,/^Atordoado · faltam \d turnos? corridos?$/);blocked++;}
 }
 assert.deepEqual(lefts,[2,1,0]);assert(!stun(),'no terceiro turno corrido o stun sai');
 const after=untilTurnOf(s,t);
 assert.deepEqual(after.stunTicks,[]);assert.equal(s.blockedTurn,'','depois do stun ele joga');
 // Atordoado com a vez chegando logo: perde a vez sem gastar estrela extra.
 const x=fixture(['Stally'],['Elish']);
 dice(1,()=>use(x.s,x.a,'kick',x.t));
 const st=x.t.status.find(e=>e.type==='stun');st.ownTurns=5;
 const move=untilTurnOf(x.s,x.t);
 assert.match(x.s.blockedTurn,/^Atordoado · faltam \d turnos? corridos?$/,'perde a vez enquanto o stun dura');
 assert(move.stunTicks.every(tick=>tick.id===x.t.id&&tick.left>=0));
}
// Uma Voadora nova no alvo já atordoado renova o contador para 3 (não soma).
{
 const {s,a,t}=fixture(['Stally'],['Elish']);
 dice(1,()=>use(s,a,'kick',t));t.status.find(e=>e.type==='stun').ownTurns=1;
 dice(2,()=>use(s,a,'kick',t));
 assert.deepEqual(t.status.filter(e=>e.type==='stun').map(e=>e.ownTurns),[3]);
}

// Rayyb: Soninho 1 vez por rodada; o dado de acordar vai para a cena (wakes).
{
 const {s,a,t}=fixture(['Rayyb'],['Mike']);
 turn(s,a);assert(M.options(s,a,'player').some(o=>o.action==='sleep'&&o.target===t.id));
 use(s,a,'sleep',t);
 assert(t.status.some(e=>e.type==='sleep'));assert.deepEqual(s.sleepUsed,[a.id]);
 turn(s,a);assert(!M.options(s,a,'player').some(o=>o.action==='sleep'),'só 1 Soninho por rodada');
 assert(!M.useSkill(s,a.id,'sleep',s.cards[5].id,1));
 // Na vez do adormecido: 6 no d6, continua dormindo e perde a vez; depois 1, acorda e joga.
 s.blockedTurn='';
 const asleep=untilTurnOf(s,t,6);
 assert.deepEqual(asleep.wakes,[{id:t.id,face:6,woke:false}]);assert.equal(s.blockedTurn,'Dormindo');
 const awake=untilTurnOf(s,t,1);
 assert.deepEqual(awake.wakes,[{id:t.id,face:1,woke:true}]);assert.equal(s.blockedTurn,'');assert(!t.status.some(e=>e.type==='sleep'));
 // Rodada nova: o Soninho volta.
 s.phase='round-end';assert(M.continueRound(s,99));assert.deepEqual(s.sleepUsed,[]);
 const rayyb=s.cards.find(c=>c.art===id('Rayyb'));turn(s,rayyb);
 assert(M.options(s,rayyb,'player').some(o=>o.action==='sleep'),'o Soninho volta na rodada nova');
 assert.deepEqual(M.create(false).sleepUsed,[]);
}

// Efeitos do autor na arena (arquivos com os patches) e ligação na interface.
{
 const html=read('arena-batalha.html'),ui=read('js/penxy/interface.js'),art=read('js/penxy/art.js');
 for(const f of ['js/penxy/rayyb-efeitos.js?v=1.4.0','js/penxy/stally-efeitos.js?v=1.4.0','js/penxy/battle.js?v=1.12.0','js/penxy/profiles.js?v=1.12.0','js/penxy/art.js?v=1.12.1','js/penxy/interface.js?v=1.12.1'])
  assert(html.includes('<script src="'+f+'"></script>'),f);
 assert(html.indexOf('rayyb-efeitos.js')<html.indexOf('interface.js'));
 for(const [file,api] of [['js/penxy/rayyb-efeitos.js','Efeitos.rayyb'],['js/penxy/stally-efeitos.js','Efeitos.stally']]){
  const fx=read(file);
  assert.match(fx,/Patches da arena GOGHOS \(v1\.4\.0\)/,file);
  assert.match(fx,/function rodar\(FIM, evs, desenhar, limpar, calmo, ctl\)/,file);
  assert.match(fx,/ctl\.signal && ctl\.signal\.aborted/);assert.match(fx,/ctl\.pausado\(\)/);assert.match(fx,/P\.r > FIM \+ 6000/);
  assert.equal((fx.match(/rodar\(FIM, ev, desenhar, limpar, calmo\)/g)||[]).length,0,'toda cena recebe o controle da arena');
  assert.equal((fx.match(/querySelector\('img'\)/g)||[]).length,1,'só o recurso do arteDe procura <img>');
  assert.match(fx,/\.original-card image:not\(\.card-health image\)/);assert.match(fx,/carregaArtes\(/);
  assert(!/<\/?script>/.test(fx));
  assert(fx.includes(' = '+api+' = {};'),api);
 }
 const st=read('js/penxy/stally-efeitos.js'),ry=read('js/penxy/rayyb-efeitos.js');
 assert.match(st,/St\.regra = \{ atordoa: \[1, 2\], turnos: 3, bonus: 80, base: 90 \}/);
 assert.match(st,/if \(atordoa && op\.selo !== false\)/);
 assert.match(ry,/Ra\.regra = \{ acorda: \[1, 2\] \}/);
 assert(art.includes("['wear','fire','scare','soul','kick'].includes(c.skill)"),'a carta nova da Stally usa a face revisada');
 for(const s of ["Efeitos.stally.voadora(","Efeitos.stally.chute(","Efeitos.stally.passaTurno(","Efeitos.stally.stun(",
   "Efeitos.rayyb.soninho(","Efeitos.rayyb.ataque(","Efeitos.rayyb.tentarAcordar(","R.dormir(host,true",
   "selo:kick.stunned","resultado:kick.face","stun:false","dormir:false","soninho:false","syncSleepStun();","clearSleepStun();",
   "move?.wakes?.length||move?.stunTicks?.length","move.deferTurnStart=true","await presentTurnStart(finalMove,signal)"])
  assert(ui.includes(s),s);
}
console.log('PASS Stally: carta nova (530/90/VEL 3/fôlego 4/escudo 4), Voadora com dado antes (1–2 acerta +80 e atordoa por 3 turnos corridos; 3–6 erra), Parry e contagem do stun.');
console.log('PASS Rayyb: Soninho 1 vez por rodada, dado de acordar na vez do adormecido e efeitos do autor com os patches da arena.');
