// v1.2.0 · Pedido do autor: ranks do Ranked exclusivos do jogo, no estilo dele (Madeira, Ferro, Prata, Ouro, Rubi,
// Daly Master 1 e Daly Master 2). Cada série Ranked mexe nos pontos de Ranked (vitória +30, MVP +5; derrota −20, SVP
// perde 5 a menos; nunca abaixo de 0), e o rank aparece no Ranking, na escolha do modo, no fim da série e no DECK.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const plain=v=>JSON.parse(JSON.stringify(v)),same=(a,b,m)=>assert.deepEqual(plain(a),plain(b),m);
const MODULOS=['js/lab/characters.js','js/lab/supports.js','js/penxy/profiles.js','js/ui/economia.js','js/ui/conta.js','js/ui/placar.js','js/ui/pacotes-modelo.js'];
const CODIGO=MODULOS.map(f=>[f,read(f)]);
const KEY='goghos.sanctuary.v1';
function sandbox(initial={}){
 const store={...initial};
 const localStorage={getItem:k=>Object.hasOwn(store,k)?store[k]:null,setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];}};
 const ctx={localStorage,console};ctx.globalThis=ctx;ctx.window=ctx;vm.createContext(ctx);
 for(const [f,src] of CODIGO)vm.runInContext(src,ctx,{filename:f});
 return {C:ctx.GoghosConta,E:ctx.GoghosEconomia,P:ctx.GoghosPlacar,store};
}
const semente=s=>()=>(s=(s*16807)%2147483647)/2147483647;

(async()=>{
// ---------- Configuração: os 7 ranks na ordem do autor, com emblema próprio ----------
{
 const {E,C}=sandbox();
 const R=E.RANKS;
 assert(Object.isFrozen(R)&&Object.isFrozen(R.lista)&&Object.isFrozen(R.lista[0])&&Object.isFrozen(R.pontos),'configuração só de leitura');
 same(R.lista.map(r=>r.nome),['Madeira','Ferro','Prata','Ouro','Rubi','Daly Master 1','Daly Master 2'],'ordem do autor');
 same(R.lista.map(r=>r.min),[0,150,350,600,900,1300,1800]);
 same(plain(R.pontos),{vitoria:30,derrota:20,mvp:5,svp:5});
 assert.equal(new Set(R.lista.map(r=>r.id)).size,7,'ids sem repetição');
 for(let i=1;i<R.lista.length;i++)assert(R.lista[i].min>R.lista[i-1].min,'patamares crescentes');
 assert.equal(C.RANKS,R,'a conta usa a mesma tabela');
 for(const r of R.lista){
  assert.match(r.cor,/^#[0-9a-f]{6}$/i,r.id);
  assert.equal(r.icone,'assets/ranked-v120/'+r.id+'.svg',r.id);
  const svg=read(r.icone);
  assert.match(svg,/^<svg [^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"[^>]*viewBox="[^"]+"/,r.id+': SVG com viewBox');
  assert(svg.trimEnd().endsWith('</svg>'),r.id+': SVG fechado');
  // Estilo do jogo: contorno preto grosso e brilho branco, como a moeda e os troféus.
  assert(/stroke="#(?:0b0612|120a1e|000|000000)"/i.test(svg)||/stroke:#(?:0b0612|120a1e|000)/i.test(svg),r.id+': contorno escuro');
  assert(!/<script|on[a-z]+=|href="http/i.test(svg),r.id+': sem script nem link externo');
  const abre=(svg.match(/<(?!\/|!|\?)[a-zA-Z][^>]*[^/]>|<[a-zA-Z]+>/g)||[]).length,fecha=(svg.match(/<\/[a-zA-Z]+>/g)||[]).length;
  assert.equal(abre,fecha,r.id+': tags equilibradas');
 }
 assert(fs.existsSync(path.join(__dirname,'..','scripts/gerar-emblemas-ranked.py')),'gerador dos emblemas no repositório');
}
// ---------- Regras: rank pelos pontos e pontos por série ----------
{
 const {C}=sandbox();
 const id=p=>C.rankDe(p).id;
 same([0,149,150,349,350,599,600,899,900,1299,1300,1799,1800,99999].map(id),
  ['madeira','madeira','ferro','ferro','prata','prata','ouro','ouro','rubi','rubi','daly-master-1','daly-master-1','daly-master-2','daly-master-2']);
 assert.equal(id(-50),'madeira');assert.equal(id('abc'),'madeira');
 assert.equal(C.proximoRank(0).id,'ferro');assert.equal(C.proximoRank(1300).id,'daly-master-2');assert.equal(C.proximoRank(1800),null);
 assert.equal(C.pontosRanked('ranked',true),30);assert.equal(C.pontosRanked('ranked',true,'mvp'),35);
 assert.equal(C.pontosRanked('ranked',false),-20);assert.equal(C.pontosRanked('ranked',false,'svp'),-15);
 assert.equal(C.pontosRanked('ranked',true,'svp'),30,'SVP só vale na derrota');assert.equal(C.pontosRanked('ranked',false,'mvp'),-20,'MVP só vale na vitória');
 for(const v of [true,false])assert.equal(C.pontosRanked('casual',v,'mvp'),0,'Casual não mexe no rank');
 assert(!('pontosRank' in C.recompensas('casual',true,50)),'Casual sem pontos de Ranked');
 assert.equal(C.recompensas('ranked',true,50,{destaque:'mvp'}).pontosRank,35);
 assert.equal(C.recompensas('ranked',false,50,{destaque:'svp'}).pontosRank,-15);
 const s=C.statusRank({rankedPoints:640});
 same([s.pontos,s.rank.id,s.proximo.id,s.indice,s.falta],[640,'ouro','rubi',3,260]);
 assert(Math.abs(s.fracao-40/300)<1e-9);
 const t=C.statusRank({rankedPoints:2500});same([t.rank.id,t.proximo,t.falta,t.fracao],['daly-master-2',null,0,1]);
 same([C.statusRank(null).rank.id,C.statusRank({}).pontos],['madeira',0]);
}
// ---------- Conta: aplicar a série, piso em 0, histórico e normalização ----------
{
 const {C,store}=sandbox();
 assert.equal(C.nova().rankedPoints,0,'conta nova começa em Madeira');
 assert.equal(C.normalizar({}).rankedPoints,0,'conta antiga ganha o campo');
 assert.equal(C.normalizar({rankedPoints:'420.9'}).rankedPoints,420);
 assert.equal(C.normalizar({rankedPoints:-7}).rankedPoints,0);
 const a=C.nova();a.rankedPoints=140;
 C.aplicarPartida(a,{venceu:true,recompensas:C.recompensas('ranked',true,60),fila:'ranked'});
 assert.equal(a.rankedPoints,170);
 const h=a.history.at(-1);
 assert.match(h.texto,/\+30 pontos de Ranked \(subiu para Ferro\)\./);same([h.pontosRank,h.rank],[30,'ferro']);
 C.aplicarPartida(a,{venceu:false,recompensas:C.recompensas('ranked',false,20,{destaque:'svp'}),fila:'ranked'});
 assert.equal(a.rankedPoints,155);assert.match(a.history.at(-1).texto,/-15 pontos de Ranked\.$/);
 C.aplicarPartida(a,{venceu:false,recompensas:C.recompensas('ranked',false,20),fila:'ranked'});
 assert.equal(a.rankedPoints,135);assert.match(a.history.at(-1).texto,/-20 pontos de Ranked \(caiu para Madeira\)\./);
 // Piso: a perda nunca leva abaixo de 0 e o histórico guarda só o que saiu de fato.
 a.rankedPoints=8;
 C.aplicarPartida(a,{venceu:false,recompensas:C.recompensas('ranked',false,20),fila:'ranked'});
 same([a.rankedPoints,a.history.at(-1).pontosRank],[0,-8]);
 // Casual não mexe nos pontos, nem com o campo forçado.
 C.aplicarPartida(a,{venceu:true,recompensas:{...C.recompensas('casual',true,80),pontosRank:500},fila:'casual'});
 assert.equal(a.rankedPoints,0);assert(!('pontosRank' in a.history.at(-1)));
 // Série do jogador pela conta salva (Ranked liberado): o rank fica no perfil e no status.
 const conta=C.nova();conta.trophies=1900;conta.rankedPoints=590;
 store[KEY]=JSON.stringify(conta);
 await C.registrarPartida('r1',{venceu:true,nome:'Mike',recompensas:C.recompensas('ranked',true,70,{trofeus:1900,destaque:'mvp'}),destaque:'mvp'},'ranked',semente(3));
 same([C.perfil().rankedPoints,C.rank().rank.id,C.rank().proximo.id],[625,'ouro','rubi']);
 await C.registrarPartida('r1',{venceu:true,recompensas:C.recompensas('ranked',true,70)},'ranked',semente(3));
 assert.equal(C.perfil().rankedPoints,625,'a mesma série não conta duas vezes');
 await C.registrarPartida('c1',{venceu:true,recompensas:C.recompensas('casual',true,70)},'casual',semente(3));
 assert.equal(C.perfil().rankedPoints,625,'Casual não mexe no rank');
}
// ---------- Bots: ganham e perdem pontos de Ranked nas séries Ranked, e o Ranking mostra o rank de cada um ----------
{
 const {P,C}=sandbox(),rnd=semente(17);
 const ids=P.profiles.slice(0,4).map(p=>p.id);
 for(let i=0;i<12;i++)assert(P.commit({botMatch:'rk'+i,fila:'ranked',jogadores:[{venceu:true}],bots:ids.map((id,k)=>({botId:id,venceu:k<2,desempenho:60}))},rnd));
 assert.equal(P.botAccount(ids[0]).rankedPoints,360,'12 vitórias Ranked: Prata');
 assert.equal(P.botAccount(ids[3]).rankedPoints,0,'derrotas param em 0');
 const tabela=P.standings();
 assert.equal(tabela.length,21);
 for(const r of tabela){assert.equal(r.rankId,C.rankDe(r.rankedPoints).id,r.id);assert(Number.isInteger(r.rankedPoints));}
 assert.equal(tabela.find(r=>r.id===ids[0]).rankId,'prata');
 assert.equal(tabela.find(r=>r.id==='player').rankId,'madeira');
 // Casual não dá pontos de Ranked aos bots que jogaram.
 const antes=P.botAccount(ids[0]).rankedPoints;
 assert(P.commit({botMatch:'cs',fila:'casual',jogadores:[{venceu:true}],bots:[{botId:ids[0],venceu:true,desempenho:80}]},rnd));
 assert.equal(P.botAccount(ids[0]).rankedPoints,antes);
}
// ---------- Telas: Ranking, escolha do modo, fim da série e DECK mostram o rank ----------
{
 const rank=read('js/ui/rank.js'),rankCss=read('css/rank.css');
 for(const s of ['rank-rank','rank-meu-rank','rank-escada','rank-degraus','escada'])assert(rank.includes(s),'Ranking: '+s);
 for(const s of ['.rank-rank','.rank-meu-rank','.rank-escada','.rank-degraus'])assert(rankCss.includes(s),'Ranking CSS: '+s);
 const modos=read('js/selecao/modos.js'),modosCss=read('css/modos.css');
 assert(modos.includes('modos-rank-selo')&&modos.includes('modos-rank-nome'),'modo Ranked mostra o rank');
 assert(modosCss.includes('.modos-rank-selo'),'modos CSS');
 const est=read('js/ui/estatisticas.js'),estCss=read('css/estatisticas.css');
 assert(est.includes('est-rank')&&est.includes('legendaRank'),'fim da série mostra o rank');
 assert(estCss.includes('.est-rank'),'estatísticas CSS');
 const deck=read('js/ui/deck.js');
 assert(deck.includes('deck-ranked-rank')&&deck.includes('statusRank'),'DECK mostra o rank');
 assert(read('css/deck.css').includes('.deck-ranked-rank'));
 // Celular sem mudança: os ranks só entram nas telas de PC já existentes (nada no CSS do menu do celular).
 assert(!read('css/menu-v110.css').includes('ranked-v120'));
}
console.log('PASS ranks');
})().catch(e=>{console.error(e);process.exit(1);});
