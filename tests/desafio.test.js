// v0.99.2: modo temporário Desafio: Zeneerian. Quem joga escolhe 5 personagens (sem banimentos, sem bots e sem apoio
// inicial) e controla os 5 contra Zeneerian sozinho, com os valores da carta do autor (999 PV, Presence 100 em todos,
// VEL 7). Sem Fragmentos Primordiais no monte durante o desafio.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const S=require('../js/selecao/modelo.js'),M=require('../js/penxy/battle.js'),IA=require('../js/penxy/ia.js');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const idx=n=>M.roster.indexOf(n),boss=idx('Zeneerian');

// Modos: os três da referência continuam; o desafio é à parte (S.isMode aceita os dois).
assert.deepEqual(Object.keys(S.MODES),['solo','mesmo','separados']);
assert.deepEqual(Object.keys(S.CHALLENGES),['zeneerian']);
for(const m of ['solo','mesmo','separados','zeneerian'])assert(S.isMode(m),m);
assert(!S.isMode('deus')&&!S.isMode(undefined));

// Seleção: 5 escolhas de quem joga, nessa ordem (blue-0 a blue-4); Zeneerian já está no lado vermelho.
{const s=S.create(M.deck,{mode:'zeneerian'});
 assert.equal(s.mode,'zeneerian');assert.equal(s.desafio,'zeneerian');assert.equal(s.semBanimentos,true);assert.deepEqual(s.bans,[]);
 assert.deepEqual(s.order.map(o=>o.type+':'+o.seat),['pick:blue-0','pick:blue-1','pick:blue-2','pick:blue-3','pick:blue-4']);
 assert.deepEqual(s.seats.map(x=>[x.id,x.name,x.controller]),[['red-0','Zeneerian','chefe'],...[0,1,2,3,4].map(i=>['blue-'+i,'Jogador','player'])]);
 assert(s.seats.every(x=>x.controller!=='bot'),'sem bots');
 assert.deepEqual(s.picks,{'red-0':boss});
 assert.deepEqual(S.statusOf(s,boss).type,'boss','Zeneerian é o chefe');
 assert.deepEqual(S.statusOf(s,idx('Zédia')).type,'god','Zédia continua fora da seleção');
 assert(!S.available(s).includes(boss)&&!S.available(s).includes(idx('Zédia')));
 const t=S.current(s);assert.deepEqual([t.seat.id,t.type,t.number,t.total],['blue-0','pick',1,5]);
 assert.equal(S.position(s,'blue-3'),4);
 assert.equal(S.act(s,'blue-0',boss),false,'não dá para escolher Zeneerian');
 assert.equal(S.act(s,'blue-1',idx('Sam')),false,'só a vaga da vez escolhe');
 for(const [i,name] of ['Mike','Sam','Petra','Chama','Endrik'].entries())assert(S.act(s,'blue-'+i,idx(name)));
 assert.equal(s.phase,'done');assert.equal(S.current(s),null);
 assert.deepEqual(S.lineups(s),{blue:['Mike','Sam','Petra','Chama','Endrik'].map(idx),red:[boss],player:'blue-0',humans:['blue-0','blue-1','blue-2','blue-3','blue-4'],desafio:'zeneerian'});}
// Os outros modos não mudam: 8 lugares, 16 passos, 4 contra 4.
{const s=S.create(M.deck,{mode:'solo'});assert.equal(s.seats.length,8);assert.equal(s.order.length,16);assert.equal(s.desafio,undefined);assert.equal(s.boss,undefined);}

// Batalha: validação da escolha do desafio.
const team=['Mike','Sam','Petra','Chama','Endrik'].map(idx);
const choice=extra=>({blue:team,red:[boss],player:'blue-0',desafio:'zeneerian',...extra});
for(const [bad,why] of [[{blue:team.slice(0,4)},'4 azuis'],[{blue:[...team.slice(0,4),team[0]]},'repetido'],[{blue:[...team.slice(0,4),idx('Zédia')]},'deus na equipe azul'],
 [{red:[idx('Sarck')]},'outro chefe'],[{red:[boss,idx('Sarck')]},'dois vermelhos'],[{player:'blue-2'},'lugar do jogador'],[{desafio:'zedia'},'desafio desconhecido']]){
 const s=M.create();assert.equal(M.start(s,0,choice(bad)),false,why);assert.equal(s.phase,'ready',why);}
{const s=M.create();assert(M.start(s,0,choice()));
 assert.equal(s.desafio,'zeneerian');
 assert.deepEqual(s.cards.map(c=>[c.id,c.name,c.controller]),[...team.map((a,i)=>['blue-'+i,M.roster[a],'player']),['red-0','Zeneerian','bot']]);
 const z=s.cards.find(c=>c.team==='red');
 assert.deepEqual([z.hp,z.maxHp,z.baseAtk,z.hits,z.atk,z.speed,z.skill],[999,999,100,1,100,7,'immune'],'valores da carta do autor');
 assert.deepEqual(s.humans,['blue-0','blue-1','blue-2','blue-3','blue-4']);assert.deepEqual(M.humanTeams(s),['blue']);
 assert.deepEqual(s.fragments,{void:0,blue:0,red:0,last:null});
 assert.equal(M.monte(s).filter(c=>c.type==='fragmento').length,0,'sem fragmentos no monte');
 assert(s.events.some(e=>/Desafio: Mike, Sam, Petra, Chama, Endrik contra Zeneerian\./.test(e.text)));
 assert(!s.events.some(e=>/Dois jogadores/.test(e.text)));
 // Na vez de cada azul, ele é o personagem de quem joga (o painel acompanha); na vez de Zeneerian, fica o último azul.
 const seen=new Set();let guard=0,last=null;
 while(seen.size<5&&guard++<40){const c=M.current(s);if(c.controller==='player'){assert.equal(s.playerId,c.id);seen.add(c.id);last=c.id;}else if(last)assert.equal(s.playerId,last);M.pass(s,10+guard);}
 assert.equal(seen.size,5,'os cinco azuis jogam');}
// Presence: um ataque de Zeneerian atinge os cinco de uma vez.
{const s=M.create();assert(M.start(s,0,choice()));for(const c of s.cards)c.status=[];
 let guard=0;while(M.current(s).team!=='red'&&guard++<20)M.pass(s,10+guard);
 const before=s.cards.filter(c=>c.team==='blue').map(c=>c.hp);
 const target=s.cards.find(c=>c.team==='blue'&&c.hp>0);
 const r=M.resolveHits(s,()=>M.attack(s,'red-0',target.id,100,'bot'));assert(r.result?.presence,'Zeneerian ataca com Presence');
 const hit=s.cards.filter(c=>c.team==='blue').filter((c,i)=>c.hp<before[i]).length;
 assert.equal(hit,5,'Presence atinge os cinco oponentes');}
// Série inteira com a IA nos dois lados: termina sem erro, sem deus invocado.
{const s=M.create();assert(M.start(s,0,choice()));let now=1,guard=0;
 while(s.phase!=='finished'&&guard++<4000){now+=1000;
  if(s.phase==='round-end'){M.continueRound(s,now);assert.equal(s.cards.length,6,'5 contra 1 em toda rodada');continue;}
  const a=M.current(s);if(!a||M.automaticTurn(s)||s.blockedTurn){M.pass(s,now);continue;}
  const d=IA.decide(M,s,{now,samples:2,depth:3,controller:a.controller});if(!IA.apply(M,s,a.id,d,now,a.controller).result)M.pass(s,now);}
 assert.equal(s.phase,'finished');assert(['blue','red'].includes(s.winner));assert.equal(s.god,null);assert.equal(s.godChoice,null);}

// Tela de modos: botão do desafio à parte dos três painéis, com nome acessível e a arte de Zeneerian.
{const ctx={};ctx.window=ctx;ctx.globalThis=ctx;vm.runInNewContext(read('js/selecao/modos.js'),ctx);
 const G=ctx.GoghosModos,html=G.markup(false);
 assert.equal((html.match(/<button type="button" class="modo" data-modo=/g)||[]).length,3,'três painéis');
 assert.equal((html.match(/class="modo-desafio" data-modo="zeneerian"/g)||[]).length,1,'um botão de desafio');
 assert(html.includes('aria-label="'+G.DESAFIO.nome+'"'));
 assert(html.includes('Desafio: Zeneerian')&&html.includes('Modo temporário'));
 assert(fs.existsSync(path.join(root,G.DESAFIO.arte)),'arte de Zeneerian');
 assert(html.indexOf('modo-desafio')>html.indexOf('modos-paineis')&&html.indexOf('modo-desafio')<html.indexOf('modos-bans'),'fora dos painéis');
 const modos=read('js/selecao/modos.js');
 assert(/paineis\[\(Math\.max\(0,de\)\+\(event\.key==='ArrowRight'\?1:-1\)\+paineis\.length\)%paineis\.length\]/.test(modos),'esquerda e direita só nos três painéis');
 assert(/else if\(event\.key==='ArrowDown'\)para=desafio;/.test(modos),'seta para baixo vai ao desafio');}
// Tela de seleção e arena: o desafio usa a 5ª vaga, a carta do chefe e o modo de um jogador só.
{const tela=read('js/selecao/tela.js'),arena=read('js/penxy/interface.js'),css=read('css/selecao.css'),hud=read('css/penxy-hud.css');
 assert(/S\.isMode\(options\.modo\)/.test(tela)&&/!S\.isMode\(mode\)/.test(tela),'a tela aceita o desafio');
 assert(/DESAFIO_POS=Object\.freeze\(\[\[1070,286\],\[1007,372\],\[944,458\],\[880,544\]\]\)/.test(tela));
 assert(/slot\('blue-4',false,DESAFIO_POS\[3\],4\)/.test(tela),'5ª vaga criada só no desafio');
 assert(/opensSupport=picked&&t\.seat\.controller==='player'&&how!=='tempo'&&!desafio/.test(tela),'sem apoio inicial no desafio');
 assert(/class="sel-chefe"/.test(tela)&&/\.sel\.sel-desafio \.sel-chefe\{display:block/.test(css));
 assert(/\.sel\.sel-desafio \.sel-row\.blue \.sel-slot\{scale:\.8/.test(css));
 assert(/const twoPlayers=\(\)=>!state\.desafio&&/.test(arena),'um jogador só no desafio');
 assert(/params\.get\('desafio'\)==='zeneerian'\?'zeneerian'/.test(arena),'?desafio=zeneerian');
 assert(/body\.single-player-arena\[data-desafio=zeneerian\] \.team\.red \.combat-card\[data-depth="0"\]\{left:204\.5px;top:-91\.6px;width:240px;height:400px\}/.test(hud),'Zeneerian maior na arena');}
console.log('PASS desafio Zeneerian: botão temporário, 5 escolhas sem bots, 5 contra Zeneerian (999 PV, Presence 100 em todos) e série completa.');
