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
 assert.deepEqual(S.lineups(s),{blue:['Mike','Sam','Petra','Chama','Endrik'].map(idx),red:[boss],player:'blue-0',humans:['blue-0','blue-1','blue-2','blue-3','blue-4'],desafio:'zeneerian',fila:'casual'});}
// Os outros modos não mudam: 8 lugares, 4 contra 4. v1.0.0: o Casual (padrão) tem só as 8 escolhas; o Ranked, os 4
// banimentos dos Líderes antes delas.
{const s=S.create(M.deck,{mode:'solo'});assert.equal(s.seats.length,8);assert.equal(s.order.length,8);assert.equal(s.fila,'casual');assert.equal(s.desafio,undefined);assert.equal(s.boss,undefined);}
// Sem os requisitos do Ranked (conta nova: 0 troféus, 3 personagens), o pedido de Ranked vira Casual (tests/ranked.test.js).
{const s=S.create(M.deck,{mode:'solo',fila:'ranked'});assert.equal(s.seats.length,8);assert.equal(s.order.length,8);assert.equal(s.fila,'casual');}

// Batalha: validação da escolha do desafio.
const team=['Mike','Sam','Petra','Chama','Endrik'].map(idx);
const choice=extra=>({blue:team,red:[boss],player:'blue-0',desafio:'zeneerian',...extra});
for(const [bad,why] of [[{blue:team.slice(0,4)},'4 azuis'],[{blue:[...team.slice(0,3),idx('Penxy'),idx('Penxy')]},'Penxy repetida (a Assombração é única)'],[{blue:[...team.slice(0,4),idx('Zédia')]},'deus na equipe azul'],
 [{red:[idx('Sarck')]},'outro chefe'],[{red:[boss,idx('Sarck')]},'dois vermelhos'],[{player:'blue-2'},'lugar do jogador'],[{desafio:'zedia'},'desafio desconhecido']]){
 const s=M.create();assert.equal(M.start(s,0,choice(bad)),false,why);assert.equal(s.phase,'ready',why);}
// v1.0.0: com as coleções, um personagem pode se repetir quando a coleção de quem escolhe não tem outro (a conta nova tem 3
// personagens e o desafio pede 5); só a Penxy nunca se repete.
{const s=M.create();assert(M.start(s,0,choice({blue:['Mike','Stally','Elish','Mike','Stally'].map(idx)})),'repetição forçada pela coleção');}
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
 // (Os azuis resistem aqui para todos chegarem à própria vez: a Presença atinge a cada turno corrido.)
 for(const c of s.cards)if(c.team==='blue')c.maxHp=c.hp=5000;
 const seen=new Set();let guard=0,last=null;
 while(seen.size<5&&guard++<40){const c=M.current(s);if(c.controller==='player'){assert.equal(s.playerId,c.id);seen.add(c.id);last=c.id;}else if(last)assert.equal(s.playerId,last);M.pass(s,10+guard);}
 assert.equal(seen.size,5,'os cinco azuis jogam');}
// v0.99.3 · Presença pela regra do autor: o ataque é a própria habilidade e não depende da vez do Zeneerian. A cada turno
// corrido (a vez de qualquer um), todos os oponentes sofrem 100; com 1 ou 2 no d6, o ataque crítico soma +15 em cada um.
const withDie=(faces,fn)=>{const original=Math.random,list=[...faces];Math.random=()=>((list.length?list.shift():3)-1)/6+0.01;try{return fn();}finally{Math.random=original;}};
const fresh=()=>{const s=M.create();assert(M.start(s,0,choice()));for(const c of s.cards){c.status=[];if(c.team==='blue')c.maxHp=c.hp=5000;}return s;};
const blueHp=s=>s.cards.filter(c=>c.team==='blue').map(c=>c.hp);
{const s=fresh();
 for(let i=0;i<12;i++){
  const actor=M.current(s),before=blueHp(s),zen=s.cards.find(c=>c.team==='red').hp;
  const face=i%3===0?1:i%3===1?2:4;
  const {presence}=withDie([face],()=>M.resolveHits(s,()=>M.pass(s,100+i)));
  const expected=face<=2?115:100;
  assert.equal(presence.length,1,'um pulso por turno corrido ('+actor.name+')');
  assert.deepEqual([presence[0].damage,presence[0].critical],[expected,{dado:face,bonus:face<=2?15:0}]);
  assert.deepEqual(blueHp(s),before.map(hp=>hp-expected),'os cinco sofrem '+expected+' na vez de '+actor.name);
  assert.equal(s.cards.find(c=>c.team==='red').hp,zen);
 }
 assert(s.events.some(e=>/ataque crítico, \+15 em cada oponente/.test(e.text)));}
// A vez do Zeneerian passa sozinha: ele não escolhe alvo nem ataca na própria vez.
{const s=fresh();let guard=0;while(M.current(s).team!=='red'&&guard++<20)M.pass(s,10+guard);
 assert.equal(M.current(s).name,'Zeneerian');assert(M.automaticTurn(s));
 assert.equal(M.attack(s,'red-0','blue-0',50,'bot'),null,'sem ataque na vez dele');
 const before=blueHp(s),{presence,result}=withDie([4],()=>M.resolveHits(s,()=>M.pass(s,60)));
 assert(result);assert.equal(presence.length,1);assert.deepEqual(blueHp(s),before.map(hp=>hp-100));
 assert.notEqual(M.current(s).name,'Zeneerian','a fila segue');
 assert(s.events.some(e=>/Zeneerian não precisa da vez/.test(e.text)));
 assert.equal(IA.decide(M,(()=>{const x=fresh();let g=0;while(M.current(x).team!=='red'&&g++<20)M.pass(x,10+g);return x;})(),{now:70,samples:1,depth:1,controller:'bot'}).kind,'pass');}
// Tributos da carta: Parry (escudo 5.5: 1 a 5 no d6 bloqueia), esquiva de Assassin (espiral) e ataque crítico (coração na mira).
const strikeOn=(name,faces)=>{const s=fresh(),a=s.cards.find(c=>c.name===name);let guard=0;while(M.current(s)!==a&&guard++<20)M.pass(s,10+guard);
 assert.equal(M.current(s),a);const zen=s.cards.find(c=>c.team==='red'),hp=zen.hp;
 const move=withDie(faces,()=>M.resolveHits(s,()=>M.attack(s,a.id,'red-0',200,'player')));return {move,lost:hp-zen.hp};};
{// Chama é Maga: ignora a esquiva, mas cai no Parry com 1 a 5; com 6, acerta.
 let r=strikeOn('Chama',[5]);assert.equal(r.move.result.parried,true,'Parry 5.5 com 5');assert.equal(r.lost,0);assert(r.move.defenses.some(d=>d.kind==='parry'&&d.target==='red-0'));
 r=strikeOn('Chama',[6]);assert.equal(r.move.result.parried,false,'com 6 o Parry falha');assert(r.lost>0);
 // Sam (VEL 3) contra Zeneerian (VEL 7): esquiva com até 4 no d6; acima disso, ainda há o Parry.
 r=strikeOn('Sam',[4]);assert.equal(r.move.result.dodged,true,'esquiva');assert.equal(r.lost,0);assert(r.move.defenses.some(d=>d.kind==='dodge'&&d.target==='red-0'));
 r=strikeOn('Sam',[5,6,1,1,1,1,1,1,1]);assert.equal(r.move.result.dodged,false);assert.equal(r.move.result.parried,false);assert(r.lost>0);
 // Petra (Destroyer, VEL 7): sem vantagem de velocidade não há esquiva, e o Destroyer não é bloqueado pelo Parry.
 r=strikeOn('Petra',[1,1]);assert.equal(r.move.result.dodged,false);assert.equal(r.move.result.parried,false);assert(r.lost>=300);}
// Fora do desafio, quando um time invoca o Zeneerian, a Presença também atinge a cada turno corrido.
{const s=M.create(false);assert(M.start(s,0,{blue:['Mike','Sam','Petra','Chama'].map(idx),red:['Elish','Zuri','Unicorn','Nully'].map(idx)}));
 s.fragments={void:0,blue:3,red:0,last:'blue'};s.godChoice={team:'blue'};const summon=M.summonGod(s,'zeneerian',5);
 assert.equal(summon?.name,'Zeneerian');
 {for(const c of s.cards)if(c.team==='red')c.maxHp=c.hp=5000;const before=s.cards.filter(c=>c.team==='red').map(c=>c.hp);
  const {presence}=withDie([4],()=>M.resolveHits(s,()=>M.pass(s,6)));assert.equal(presence.length,1);
  assert.deepEqual(s.cards.filter(c=>c.team==='red').map(c=>c.hp),before.map(hp=>hp-100),'os quatro rivais sofrem 100');}}
// Série inteira com a IA nos dois lados: termina sem erro, sem deus invocado.
{const s=M.create();assert(M.start(s,0,choice()));let now=1,guard=0;
 while(s.phase!=='finished'&&guard++<4000){now+=1000;
  if(s.phase==='round-end'){const kept=M.challengeBoss(s).hp;M.continueRound(s,now);assert.equal(s.cards.length,6,'5 contra 1 em toda rodada');
   assert.equal(M.challengeBoss(s).hp,Math.max(1,kept),'Zeneerian não recupera vida na troca de rodada');continue;}
  const a=M.current(s);if(!a||M.automaticTurn(s)||s.blockedTurn){M.pass(s,now);continue;}
  const d=IA.decide(M,s,{now,samples:2,depth:3,controller:a.controller});if(!IA.apply(M,s,a.id,d,now,a.controller).result)M.pass(s,now);}
 assert.equal(s.phase,'finished');assert(['blue','red'].includes(s.winner));assert.equal(s.god,null);assert.equal(s.godChoice,null);
 assert.deepEqual(s.winner==='blue'?[s.score.blue,s.score.red<3]:[s.score.red,s.score.blue],s.winner==='blue'?[1,true]:[3,0],'série de 1 contra 3');}
// v0.99.4 · Regra do autor: quem joga vence o desafio com 1 vitória; Zeneerian precisa de 3 e não recupera vida entre as rodadas.
assert.deepEqual(M.CHALLENGES.zeneerian.wins,{blue:1,red:3});assert.deepEqual(S.CHALLENGES.zeneerian.wins,{blue:1,red:3},'seleção e batalha com a mesma regra');
{const s=fresh();assert.deepEqual([M.winsNeeded(s,'blue'),M.winsNeeded(s,'red')],[1,3]);
 assert(s.events.some(e=>e.text==='Série iniciada: os azuis vencem com 1 vitória e Zeneerian precisa de 3. Zeneerian não recupera vida entre as rodadas. Desafio: Mike, Sam, Petra, Chama, Endrik contra Zeneerian.'));
 const n=M.create(false);assert(M.start(n,0,{blue:['Mike','Sam','Petra','Chama'].map(idx),red:['Elish','Zuri','Unicorn','Nully'].map(idx)}));
 assert.deepEqual([M.winsNeeded(n,'blue'),M.winsNeeded(n,'red'),M.challengeBoss(n)],[2,2,null],'v1.1.1: fora do desafio, o Casual fecha com 2 vitórias para os dois');
 n.fila='ranked';assert.deepEqual([M.winsNeeded(n,'blue'),M.winsNeeded(n,'red'),M.SERIES_WINS,M.CASUAL_WINS],[3,3,3,2],'o Ranked continua com 3');}
// Os cinco caem: ponto para Zeneerian, que volta com a vida que tinha; os azuis voltam com vida cheia.
const loseRound=(s,now,bossHp)=>{M.challengeBoss(s).hp=bossHp;for(const c of s.cards)if(c.team==='blue'){c.hp=1;c.maxHp=Math.max(c.maxHp,1);}
 let g=0;while(s.phase==='active'&&g++<30)withDie([4],()=>M.pass(s,now+g));assert.notEqual(s.phase,'active','a Presença derruba os cinco');};
{const s=fresh();
 loseRound(s,100,640);assert.deepEqual([s.phase,s.roundWinner,s.score.red,s.winner],['round-end','red',1,null],'1 vitória de Zeneerian não fecha a série');
 assert(M.continueRound(s,200));assert.equal(M.challengeBoss(s).hp,640,'não recupera vida');assert.equal(M.challengeBoss(s).maxHp,999);
 for(const c of s.cards.filter(c=>c.team==='blue'))assert.equal(c.hp,c.maxHp,c.name+' volta com vida cheia');
 assert(s.events.some(e=>e.text==='Rodada 2 iniciada. Os azuis voltam restaurados; Zeneerian continua com 640/999 PV (não recupera vida entre as rodadas).'));
 loseRound(s,300,410);assert.deepEqual([s.phase,s.score.red],['round-end',2]);assert(M.continueRound(s,400));assert.equal(M.challengeBoss(s).hp,410);
 loseRound(s,500,410);assert.deepEqual([s.phase,s.winner,s.score.red,s.score.blue],['finished','red',3,0],'Zeneerian fecha a série na 3ª vitória');}
// Uma vitória dos azuis basta: na rodada seguinte à derrota, Zeneerian começa com 30 PV e cai no primeiro golpe.
{const s=fresh();loseRound(s,100,30);M.continueRound(s,200);
 for(const c of s.cards){c.status=[];if(c.team==='blue')c.maxHp=c.hp=5000;}
 let g=0;while(M.current(s).name!=='Petra'&&g++<20)withDie([4],()=>M.pass(s,300+g));
 assert.equal(M.challengeBoss(s).hp,30,'os pulsos não curam nem gastam a vida dele');
 const r=withDie([6,6,6],()=>M.attack(s,M.current(s).id,'red-0',400,'player'));
 assert(r?.defeated,'Petra derruba Zeneerian');assert.deepEqual([s.phase,s.winner,s.score.blue,s.score.red],['finished','blue',1,1],'1 vitória fecha o desafio');
 assert(s.events.some(e=>e.text==='Série encerrada.'));}
// Empate (os dois lados caem juntos): ninguém pontua e Zeneerian volta com pelo menos 1 PV.
{const s=fresh();const z=M.challengeBoss(s);for(const c of s.cards)if(c.team==='blue')c.hp=0;z.hp=0;
 withDie([4],()=>M.pass(s,10));assert.deepEqual([s.phase,s.draw,s.score.blue,s.score.red],['round-end',true,0,0]);
 M.continueRound(s,20);assert.equal(M.challengeBoss(s).hp,1);}
// A arena e a seleção mostram a regra: marcadores por equipe, placar "VOCÊ: 1 / ZENEERIAN: 3", aviso da troca de rodada e a dica.
{const arena=read('js/penxy/interface.js'),tela=read('js/selecao/tela.js'),dicas=read('js/ui/recarregamento.js'),hud=read('css/penxy-hud.css'),sel=read('css/selecao.css');
 assert(/Array\.from\(\{length:M\.winsNeeded\(state,team\)\}/.test(arena),'um marcador por vitória necessária (1 azul, 3 vermelhos)');
 assert(/'VOCÊ: '\+blue\+'<br>'\+boss\.toUpperCase\(\)\+': '\+red/.test(arena)&&/'PRIMEIRO A '\+blue\+' VITÓRIAS'/.test(arena),'regra da série no placar');
 assert(/'Os cinco voltam com vida cheia; '\+boss\.name\+' continua com '\+Math\.max\(1,boss\.hp\)\+' PV\. '/.test(arena),'aviso da troca de rodada');
 assert(/Uma vitória sobre /.test(arena)&&/ conquistou '\+M\.winsNeeded\(state,'red'\)\+' vitórias\./.test(arena),'fim da série');
 assert(/sel-chefe-regra">Vença '\+wins\.blue\+' rodada e o desafio acaba\. Ele precisa de '\+wins\.red\+' e não recupera vida\./.test(tela),'carta do chefe na seleção');
 assert(/No desafio, vença Zeneerian 1 vez e acabou; ele precisa de 3 e não recupera vida entre as rodadas\.','Zeneerian'/.test(dicas),'dica do carregamento');
 assert(/\[data-desafio=zeneerian\] \.clock small\{max-width:none;white-space:nowrap\}/.test(hud)&&/\.sel-chefe-regra\{/.test(sel));}


// Tela de modos: botão do desafio à parte dos três painéis, com nome acessível e a arte de Zeneerian.
{const ctx={};ctx.window=ctx;ctx.globalThis=ctx;vm.runInNewContext(read('js/selecao/modos.js'),ctx);
 const G=ctx.GoghosModos,html=G.markup(false);
 assert.equal((html.match(/<button type="button" class="modo" data-modo=/g)||[]).length,3,'três painéis');
 assert.equal((html.match(/class="modo-desafio" data-modo="zeneerian"/g)||[]).length,1,'um botão de desafio');
 assert(html.includes('aria-label="'+G.DESAFIO.nome+'"'));
 assert(html.includes('Desafio: Zeneerian')&&html.includes('Modo temporário'));
 assert(fs.existsSync(path.join(root,G.DESAFIO.arte)),'arte de Zeneerian');
 assert(html.indexOf('modo-desafio')>html.indexOf('modos-paineis')&&html.indexOf('modo-desafio')<html.indexOf('modos-fila'),'fora dos painéis');
 const modos=read('js/selecao/modos.js');
 assert(/paineis\[\(Math\.max\(0,de\)\+\(event\.key==='ArrowRight'\?1:-1\)\+paineis\.length\)%paineis\.length\]/.test(modos),'esquerda e direita só nos três painéis');
 assert(/else if\(event\.key==='ArrowDown'\)para=desafio;/.test(modos),'seta para baixo vai ao desafio');}
// Tela de seleção e arena: o desafio usa a 5ª vaga, a carta do chefe e o modo de um jogador só.
{const tela=read('js/selecao/tela.js'),arena=read('js/penxy/interface.js'),css=read('css/selecao.css'),hud=read('css/penxy-hud.css');
 assert(/S\.isMode\(options\.modo\)/.test(tela)&&/!S\.isMode\(mode\)/.test(tela),'a tela aceita o desafio');
 assert(/DESAFIO_POS=Object\.freeze\(\[\[1070,286\],\[1007,372\],\[944,458\],\[880,544\]\]\)/.test(tela));
 assert(/slot\('blue-4',false,DESAFIO_POS\[3\],4\)/.test(tela),'5ª vaga criada só no desafio');
 assert(tela.includes("opensSupport=picked&&how!=='tempo'&&needsDeckStep(t.seat);"),'v1.7.0: deck de apoio depois do personagem (no desafio, sem o Recruta)');
 assert(/class="sel-chefe"/.test(tela)&&/\.sel\.sel-desafio \.sel-chefe\{display:block/.test(css));
 assert(/\.sel\.sel-desafio \.sel-row\.blue \.sel-slot\{scale:\.8/.test(css));
 assert(/const twoPlayers=\(\)=>!state\.desafio&&/.test(arena),'um jogador só no desafio');
 assert(/params\.get\('desafio'\)==='zeneerian'\?'zeneerian'/.test(arena),'?desafio=zeneerian');
 assert(/body\.single-player-arena\[data-desafio=zeneerian\] \.team\.red \.combat-card\[data-depth="0"\]\{left:204\.5px;top:-91\.6px;width:240px;height:400px\}/.test(hud),'Zeneerian maior na arena');}
// v0.99.3: a descrição da carta, a carta do chefe na seleção e a arena mostram a regra nova.
{const tela=read('js/selecao/tela.js'),arena=read('js/penxy/interface.js'),zen=M.deck[boss];
 assert(/A cada turno corrido, todos os oponentes sofrem 100 de dano, sem esquiva e sem Parry\. Tributos: Parry \(escudo 5\.5/.test(zen.description),'descrição da carta');
 assert(/em todos a cada turno/.test(tela)&&/Tributos: Parry, esquiva e ataque crítico/.test(tela),'carta do chefe na seleção');
 assert(/for\(const pulse of move\.presence\|\|\[\]\)/.test(arena)&&/Efeitos\.zeneerian\.presenca\(source,foes\.map\(f=>f\.el\)/.test(arena),'onda da Presença a cada pulso');
 assert(/move\?\.presence\?\.length/.test(arena),'o pulso conta como efeito do lance');}
console.log('PASS desafio Zeneerian: botão temporário, 5 escolhas sem bots, Presença de 100 em todos a cada turno corrido (crítico +15), Parry 5.5 e esquiva, série de 1 vitória contra 3 e a vida de Zeneerian guardada entre as rodadas.');
