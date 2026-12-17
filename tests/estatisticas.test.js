// v0.90.0: tela de estatísticas do fim da partida (referência do autor), contadores da série no motor e recompensas.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const M=require('../js/penxy/battle.js');
const ctx={};ctx.window=ctx;ctx.globalThis=ctx;
// v1.0.0: as recompensas vêm da economia central (js/ui/economia.js) pela conta (js/ui/conta.js).
const store={};ctx.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];}};
for(const f of ['js/ui/economia.js','js/ui/conta.js','js/ui/estatisticas.js'])vm.runInNewContext(read(f),ctx);
const E=ctx.GoghosEstatisticas;
const copia=v=>JSON.parse(JSON.stringify(v));

// Exemplo da referência: derrota, 0 abates, 420 de dano, 1:38, Tier D, aproveitamento ruim. A arte de v0.90.0 trazia +35 moedas,
// +11 XP e −35 troféus; na v1.0.0 a economia nova dava +26 moedas, +11 XP e −9 troféus no Casual. v1.1.0: os troféus vêm da
// tabela do autor (patamar de troféus): no Iniciante, −2 no Casual e −3 no Ranked; no Pro (600), −24 e −32. v1.1.1: a série não
// dá mais moedas (elas vêm das missões aleatórias da conta).
const exemplo={dano:420,cura:0,abates:0,quedas:3,acoes:4,passes:0,rodadas:3,pontos:0,pontosRival:3,danoEquipe:1800,curaEquipe:0};
assert.equal(E.desempenho(exemplo),30);
assert.deepEqual(copia(E.tier(30)),{id:'D',min:25,nota:'RUIM'});
assert.deepEqual(copia(E.recompensas(false,30)),{moedas:0,xp:11,trofeus:-2,patamar:'iniciante',destaque:null},'Casual');
assert.deepEqual(copia(E.recompensas(false,30,'ranked')),{moedas:0,xp:11,trofeus:-3,patamar:'iniciante',destaque:null,pontosRank:-20},'Ranked');
assert.equal(E.recompensas(false,30,'casual',{trofeus:600}).trofeus,-24);assert.equal(E.recompensas(false,30,'ranked',{trofeus:600}).trofeus,-32);

// Tiers da arte do autor, do melhor ao pior, cobrindo 0–100.
assert.deepEqual(copia(E.TIERS.map(t=>t.id)),['SSS','SS','S','A','B','C','D','F']);
assert.equal(E.tier(100).id,'SSS');assert.equal(E.tier(0).id,'F');
for(let d=1;d<=100;d++)assert(E.TIERS.findIndex(t=>t.id===E.tier(d).id)<=E.TIERS.findIndex(t=>t.id===E.tier(d-1).id),'Tier não piora com mais desempenho');
// Moedas e XP crescem por igual com o desempenho; vitória sempre rende mais que derrota; derrota sempre tira troféus
// (v1.1.0: os troféus não dependem do desempenho, só do patamar).
for(const t of [0,150,300,600,1200,2400])for(let d=0;d<=100;d++){
 const v=E.recompensas(true,d,'casual',{trofeus:t}),p=E.recompensas(false,d,'casual',{trofeus:t});
 assert(v.moedas===0&&p.moedas===0&&v.xp>p.xp&&v.trofeus>0&&p.trofeus<0,'vitória > derrota em '+d);
 if(d){const v0=E.recompensas(true,d-1),p0=E.recompensas(false,d-1);
  for(const k of ['xp'])assert(v[k]>=v0[k]&&p[k]>=p0[k],k+' não cai com mais desempenho');}
}
const so=(r)=>[r.moedas,r.xp,r.trofeus];
assert.deepEqual(so(E.recompensas(true,0)),[0,25,30]);
assert.deepEqual(so(E.recompensas(true,100)),[0,70,30]);
assert.deepEqual(so(E.recompensas(false,0)),[0,5,-2]);
assert.deepEqual(so(E.recompensas(false,100)),[0,25,-2]);
assert.deepEqual(so(E.recompensas(true,0,'ranked')),[0,25,41]);
assert.deepEqual(so(E.recompensas(true,100,'ranked',{trofeus:1200,destaque:'mvp'})),[0,70,16]);
assert.deepEqual(so(E.recompensas(false,0,'ranked',{trofeus:2400})),[0,5,-41]);
assert.deepEqual(so(E.recompensas(false,100,'ranked',{trofeus:2400,destaque:'svp'})),[0,25,-38]);
// Cada parte do desempenho pesa: dano, abates, sobrevivência, ações e placar.
const base={...exemplo};
for(const [k,v] of [['dano',900],['abates',2],['quedas',1],['pontos',2]])assert(E.desempenho({...base,[k]:v})>E.desempenho(base),k);
assert(E.desempenho({...base,passes:4})<E.desempenho(base),'passar a vez por escolha pesa contra');
assert.equal(E.desempenho({dano:5000,danoEquipe:5000,abates:9,quedas:0,acoes:12,passes:0,rodadas:3,pontos:3,pontosRival:0}),100);

// Motor: contadores por carta ao longo da série (o id da carta é o mesmo em todas as rodadas).
function serie(seed){
 const s=M.create(true);assert(M.start(s,0,M.roster.indexOf('Sam')));let t=1,guard=0;
 while(s.phase!=='finished'&&guard++<6000){
  if(s.phase==='round-end'){M.continueRound(s,t++);continue;}
  const pend=M.pendingSupportReward?.(s);if(pend){M.discardSupportReward(s,pend.uid,t++);continue;}
  if(s.godChoice){M.summonGod(s,M.godOptions(s)[0].key,t++);continue;}
  const a=M.current(s),foes=s.cards.filter(c=>c.team!==a.team&&c.hp>0);let ok=false;
  for(const f of foes)if(M.attack(s,a.id,f.id,t++,a.controller||'player')){ok=true;break;}
  if(!ok)M.pass(s,t++);
 }
 assert.equal(s.phase,'finished');return s;
}
for(let k=0;k<3;k++){
 const s=serie(k),st=M.stats(s);
 const ids=Object.keys(st);assert(ids.includes('blue-0'),'jogador tem contadores');
 for(const v of Object.values(st))for(const n of ['damage','taken','kills','falls','healing','attacks','skills','passes'])assert(Number.isInteger(v[n])&&v[n]>=0,n);
 // Cada abate creditado é uma queda de alguém da equipe adversária.
 for(const team of ['blue','red']){
  const kills=ids.filter(i=>i.startsWith(team)).reduce((n,i)=>n+st[i].kills,0),foeFalls=ids.filter(i=>!i.startsWith(team)).reduce((n,i)=>n+st[i].falls,0);
  assert(kills<=foeFalls,'abates ≤ quedas adversárias');
 }
 // Dano causado por uma equipe = dano sofrido pela outra vindo de golpes.
 const dealt=t=>ids.filter(i=>i.startsWith(t)).reduce((n,i)=>n+st[i].damage,0);
 assert(dealt('blue')+dealt('red')<=ids.reduce((n,i)=>n+st[i].taken,0));
 // Resumo da tela: um jogador, com as recompensas da fórmula.
 const r=copia(E.resumo(s,{ms:M.elapsed(s,99999),deck:copia(M.deck)}));
 assert.equal(r.jogadores.length,1);
 const j=r.jogadores[0];
 assert.equal(j.nome,'Sam');assert.equal(j.venceu,s.winner==='blue');assert.equal(j.abates,st['blue-0'].kills);assert.equal(j.dano,st['blue-0'].damage);
 assert.deepEqual(j.recompensas,copia(E.recompensas(j.venceu,j.desempenho,'casual',{trofeus:0,destaque:j.destaque})));assert.equal(j.tier,E.tier(j.desempenho).id);
 // v1.1.0: MVP é o melhor desempenho da equipe vencedora; SVP, o da derrotada.
 const vencedor=s.winner,perdedor=vencedor==='blue'?'red':'blue';
 assert(r.mvp.startsWith(vencedor+'-')&&r.svp.startsWith(perdedor+'-'),'MVP na equipe vencedora, SVP na derrotada');
 assert.equal(j.destaque,r.mvp==='blue-0'?'mvp':r.svp==='blue-0'?'svp':null);
 assert.deepEqual(j.placar,[s.score.blue,s.score.red]);
 // v1.1.1: Casual fecha com 2 vitórias; as moedas da tela são as das missões aleatórias que a série fecha.
 assert.equal(Math.max(s.score.blue,s.score.red),2,'Casual: primeiro a 2');
 assert.equal(j.missoes.length,3,'três missões aleatórias');
 assert.equal(j.moedasMissoes,j.missoes.filter(m=>m.completa&&!m.feita).reduce((n,m)=>n+m.moedas,0));
 // v1.6.0: conta nova começa com "Jogue 1 série" (15 moedas), que esta série fecha.
 assert(j.missoes.some(m=>m.id==='jogar-1'&&m.progresso===1&&m.completa&&!m.feita),'a série fecha "Jogue 1 série"');
}
// Passar a vez por escolha conta; ataques e habilidades contam só quando valem.
{
 const s=M.create(true);M.start(s,0,M.roster.indexOf('Sam'));const a=M.current(s);
 assert.equal(M.attack(s,a.id,'nao-existe',1),null);assert.equal(M.stats(s)[a.id]?.attacks||0,0,'ataque inválido não conta');
 M.pass(s,2);assert.equal(M.stats(s)[a.id].passes,1);
}
// Dois jogadores: um resumo para cada; a vitória é de quem está na equipe vencedora.
{
 const s={humans:['blue-0','red-1'],round:4,winner:'red',score:{blue:1,red:3},lineups:{blue:[0,1,2,3],red:[4,5,6,7]},cards:[],
  stats:{'blue-0':{damage:300,kills:1,falls:3,attacks:5},'red-1':{damage:900,kills:4,falls:1,attacks:6},'red-0':{damage:200}}};
 const r=copia(E.resumo(s,{ms:60000,deck:copia(M.deck)}));
 assert.deepEqual(r.jogadores.map(j=>[j.assento,j.venceu,j.nome]),[[1,false,M.deck[0].name],[2,true,M.deck[5].name]]);
 // red-1 é o melhor da equipe vencedora (MVP, +15%: 30 → 35 troféus); blue-0, o único da derrotada (SVP).
 assert.deepEqual([r.mvp,r.svp],['red-1','blue-0']);
 assert.deepEqual(r.jogadores.map(j=>[j.destaque,j.recompensas.trofeus]),[['svp',-2],['mvp',35]]);
}

// Artes: recortes do autor para quem tem (o Penxy veio da referência); os outros mostram a carta.
assert.deepEqual(Object.keys(E.ARTES).sort(),['Chama','Eletric','Mike','Nully','Penxy','Petra','Sam','Unicorn']);
for(const [nome,a] of Object.entries(E.ARTES)){assert(M.roster.includes(nome),nome+' existe no elenco');assert(fs.existsSync(path.join(root,a.src)),a.src);}
for(const f of ['penxy','moeda','trofeu',...E.TIERS.map(t=>'tier-'+t.id.toLowerCase())])assert(fs.existsSync(path.join(root,'assets/estatisticas-v090',f+'.webp')),f);

// Integração: a arena carrega a tela antes da interface e a chama no fim da série; a vitória continua para a comemoração.
const arena=read('arena-batalha.html'),ui=read('js/penxy/interface.js');
for(const f of ['css/estatisticas.css?v=1.11.0','js/ui/estatisticas.js?v=1.11.0','js/penxy/interface.js?v=1.12.0','js/penxy/battle.js?v=1.12.0'])assert(arena.includes(f),f);
assert(arena.indexOf('js/ui/estatisticas.js')<arena.indexOf('js/penxy/interface.js'));
assert(arena.includes('data-menu="index.html?menu=1&amp;volta=1"'),'v1.1.1: o Menu volta direto ao menu, sem a abertura');
assert(/stats\.resumo\(state,[\s\S]{0,160}stats\.mostrar\(summary/.test(ui),'interface abre a tela com o resumo da série');
assert(/continuar:celebration\?\(\)=>location\.replace\(celebration\)/.test(ui),'Continuar leva à comemoração');
assert(ui.includes('jogarDeNovo:()=>restart()'));
assert(/function resetSeries\(aguardar\)\{window\.GoghosEstatisticas\?\.fechar\(\)/.test(ui),'nova série fecha a tela');
const css=read('css/estatisticas.css'),js=read('js/ui/estatisticas.js');
assert(/@media \(prefers-reduced-motion: ?reduce\)/.test(css));
for(const n of ['est-titulo','est-tier','est-premio','est-moeda','est-onda','est-flutua'])assert(css.includes('@keyframes '+n),'animação '+n);
// v1.0.0: o perfil é o da conta central (a mesma chave goghos.sanctuary.v1 do menu, da Loja e do DECK).
assert(js.includes('function lerPerfil(){return Conta().perfil();}')&&read('js/ui/conta.js').includes("const KEY='goghos.sanctuary.v1'"),'mesmo perfil do menu (moedas)');
assert(!/new Audio\(|\.mp3|\.wav|\.ogg/.test(js),'sons sintetizados');
assert(read('js/ui/cosmos_menu.js').includes('nivel:1+Math.floor(xp/100)'),'menu mostra o nível pelo XP');
const pack=read('scripts/package-arena-original.py');
assert(pack.includes("'css/estatisticas.css','js/ui/estatisticas.js'")&&pack.includes('estatisticas-v090')&&pack.includes("z.writestr('vitoria.html'"),'ZIP leva a tela e a comemoração');
console.log('ok estatísticas: exemplo da referência (D · Casual sem moedas · +11 XP · −2), fórmulas da economia, missões v1.1.1, contadores do motor, resumo, artes e integração v0.90.0');
