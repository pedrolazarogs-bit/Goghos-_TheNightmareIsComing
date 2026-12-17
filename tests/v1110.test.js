// v1.11.0 (pedido do autor): "Deixe o modo Multiplayer local com todos personagens livres porém sem ganhar nem perder
// pontos, e bots não jogam partidas de fundo."
//  · Multiplayer local = 2 Jogadores Coop (mesma equipe, contra bots) e 2 Jogadores VS (equipes separadas).
//  · Seleção: todos os personagens livres para todos os lugares (sem cadeado), e a fila é sempre Casual.
//  · Fim da série: amistosa. Nada muda na conta de quem joga (troféus, pontos de Ranked, XP do Passe, missões) nem nas
//    contas dos bots (os que jogaram não recebem nada e os outros não jogam séries de fundo por causa dela).
//  · 1 Jogador e o desafio continuam como antes.
// Também confere a v1.10.1 que segue nesta versão: carga dos apoios +2 (Comum 5, Rara 7, Épica 9, Lendária 12).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const plain=v=>JSON.parse(JSON.stringify(v));
const MODULOS=['js/lab/characters.js','js/lab/supports.js','js/penxy/profiles.js','js/ui/economia.js','js/ui/conta.js','js/ui/placar.js','js/ui/pacotes-modelo.js','js/ui/estatisticas.js'];
const CODIGO=MODULOS.map(f=>[f,read(f)]);
function sandbox(){
 const store={};
 const localStorage={getItem:k=>Object.hasOwn(store,k)?store[k]:null,setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];}};
 const ctx={localStorage,console};ctx.globalThis=ctx;ctx.window=ctx;vm.createContext(ctx);
 for(const [f,src] of CODIGO)vm.runInContext(src,ctx,{filename:f});
 return {P:ctx.GoghosPlacar,C:ctx.GoghosConta,Est:ctx.GoghosEstatisticas,store};
}
const memoria={};
globalThis.localStorage={getItem:k=>memoria[k]??null,setItem:(k,v)=>{memoria[k]=String(v);},removeItem:k=>{delete memoria[k];}};
const M=require('../js/penxy/battle.js'),S=require('../js/selecao/modelo.js');
// Série terminada (azul vence 2 × 1), com números de batalha para o resumo.
function terminar(s){
 s.phase='finished';s.winner='blue';s.score={blue:2,red:1};s.round=3;s.endedAt=9000;
 for(const c of s.cards)s.stats[c.id]={damage:c.team==='blue'?400:250,healing:0,kills:c.team==='blue'?1:0,falls:c.team==='red'?1:0,attacks:5,skills:1,passes:0};
 return s;
}
function partida(extra){const s=M.create(true);assert(M.start(s,0,{blue:[0,1,2,3],red:[4,5,7,8],player:'blue-0',fila:extra.player2?'ranked':'casual',...extra}));s.stats=s.stats||{};return s;}

(async()=>{
// ---------- Seleção: Ranked só no 1 Jogador; Coop e VS sempre Casual ----------
{
 assert.deepEqual(plain(S.rankedModes),['solo']);
 assert.equal(S.create(M.deck,{fila:'ranked',mode:'mesmo'}).fila,'casual','Coop: sempre Casual');
 assert.equal(S.create(M.deck,{fila:'ranked',mode:'separados'}).fila,'casual','VS: sempre Casual');
 // Sem coleção (o que a tela manda no Multiplayer local), todos os lugares podem escolher qualquer personagem.
 const s=S.create(M.deck,{mode:'mesmo',colecao:()=>null});
 assert.deepEqual(plain(s.colecoes),{},'nenhuma coleção: ninguém tem cadeado');
 const tela=read('js/selecao/tela.js');
 assert(tela.includes("const local=mode=>mode==='mesmo'||mode==='separados';"));
 assert(tela.includes("colecao:local(extra?.mode)?()=>null:colecao"),'Coop e VS: coleção livre para todos os lugares');
 const modos=read('js/selecao/modos.js');
 assert(modos.includes("const LOCAIS=Object.freeze(['mesmo','separados']);"));
 assert(modos.includes('<span class="modo-livre">Todos livres · sem pontos</span><span class="modo-so-casual">Só Casual</span>'));
 assert(read('css/modos.css').includes('.sel .modos .modo-livre{'));
}

// ---------- Motor: série amistosa com duas pessoas ----------
{
 for(const player2 of ['blue-1','red-0']){
  const s=partida({player2});
  assert.equal(s.local,true,player2);
  assert.equal(s.leaderboardMatch,undefined,'sem partida no placar ('+player2+')');
  assert.equal(s.fila,'casual','mesmo pedindo Ranked, a série local é Casual');
  assert(s.events.some(e=>e.text==='Multiplayer local: todos os personagens liberados. Partida amistosa: não vale troféus nem pontos.'));
 }
 const solo=partida({});
 assert.equal(solo.local,false);assert.equal(typeof solo.leaderboardMatch,'string','1 Jogador continua no placar');
 assert(!solo.events.some(e=>/^Multiplayer local/.test(e.text)));
 const desafio=M.create(true);assert(M.start(desafio,0,{desafio:'zeneerian',player:'blue-0',blue:[0,1,2,3,4],red:[M.deck.findIndex(c=>c.name==='Zeneerian')]}));
 assert.equal(desafio.local,false,'o desafio (uma pessoa com 5 personagens) não é multiplayer local');
}

// ---------- Fim da série: nada muda nas contas ----------
{
 const {P,C,Est,store}=sandbox();
 const numeros=a=>({trofeus:a.trophies,partidas:a.matches,vitorias:a.wins,derrotas:a.losses,moedas:a.coins,pontos:a.rankedPoints||0,xp:a.xp||0});
 const antes=plain(numeros(C.perfil())),botsAntes=P.profiles.map(p=>numeros(P.botAccount(p.id)));
 const resumo=Est.resumo(terminar(partida({player2:'red-0'})),{ms:120000,deck:M.deck});
 assert.equal(resumo.local,true);assert.equal(resumo.fila,'casual');
 assert.equal(resumo.botMatch,null);assert.deepEqual(plain(resumo.bots),[]);
 assert.equal(resumo.jogadores.length,2,'um resumo para cada pessoa');
 for(const j of resumo.jogadores){
  assert.deepEqual(plain(j.recompensas),{moedas:0,xp:0,trofeus:0,patamar:null,destaque:null,amistosa:true},'sem troféus, XP nem pontos');
  assert.equal(j.missoes,undefined,'sem missões');assert.equal(j.rank,undefined,'sem pontos de Ranked');
 }
 assert(resumo.jogadores.some(j=>j.destaque),'o MVP/SVP continua aparecendo (só não vale nada)');
 assert.equal(await P.register(resumo),false,'o placar não registra a série local');
 assert.deepEqual(P.profiles.map(p=>numeros(P.botAccount(p.id))),botsAntes,'nenhum bot jogou série de fundo nem ganhou ou perdeu nada');
 assert.deepEqual(plain(numeros(C.perfil())),antes,'a conta de quem joga não mudou');
 assert.equal(JSON.parse(store['goghos.bots.v1']||'{"matches":[]}').matches?.length||0,0,'nenhuma série gravada');
 const est=read('js/ui/estatisticas.js');
 assert(est.includes('if(op.salvar!==false&&!dados.local){'),'a tela não soma recompensas na conta');
 assert(est.includes('<b>AMISTOSO</b>')&&est.includes('Multiplayer local · sem troféus, pontos, XP nem missões'));
 assert(read('css/estatisticas.css').includes('.est-amistoso{'));
 // Comparação: no 1 Jogador a série entra no placar e os outros bots jogam a série de fundo.
 const solo=Est.resumo(terminar(partida({})),{ms:120000,deck:M.deck});
 assert.equal(solo.local,false);assert(solo.botMatch);assert.equal(solo.bots.length,7);
 assert.notDeepEqual(plain(solo.jogadores[0].recompensas),plain(Est.semPontos()));
 assert.equal(await P.register(solo),true);
 assert(P.profiles.every(p=>P.botAccount(p.id).matches===1),'1 Jogador: os 7 da partida recebem o resultado e os outros 13 jogam a de fundo');
}

// ---------- Carga dos apoios (v1.10.1) e versão ----------
{
 assert.deepEqual(plain(M.SUPPORT_CHARGE),{comum:5,raro:7,epico:9,lendario:12});
 assert.match(read('js/config.js'),/version:'1\.(1[1-9]|[2-9]\d)\.\d+'/);
 assert.match(JSON.parse(read('package.json')).version,/^1\.(1[1-9]|[2-9]\d)\.\d+$/);
 const arena=read('arena-batalha.html'),menu=read('index.html');
 for(const f of ['js/penxy/battle.js?v=1.11.1','js/ui/recarregamento.js?v=1.11.0','js/ui/estatisticas.js?v=1.11.0','css/estatisticas.css?v=1.11.0','js/selecao/tela.js?v=1.11.1','js/selecao/modelo.js?v=1.11.0','js/selecao/modos.js?v=1.11.0','css/modos.css?v=1.11.0'])assert(arena.includes(f),f);
 assert(menu.includes('js/ui/deck.js?v=1.11.0'),'deck.js?v=1.11.0');
}
console.log('PASS v1.11.0: Multiplayer local (Coop e VS) com todos os personagens livres, sempre Casual e amistoso (sem troféus, pontos, XP nem missões; bots sem série de fundo); carga dos apoios +2.');
})().catch(e=>{console.error(e);process.exit(1);});
