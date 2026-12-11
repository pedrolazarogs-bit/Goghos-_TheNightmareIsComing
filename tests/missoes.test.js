// v1.1.1 · Pedidos do autor: (1) o botão Menu do fim da partida leva direto ao menu, sem repetir a abertura;
// (2) o Casual fecha a série com 2 vitórias (o Ranked continua com 3); (3) a série não dá mais moedas: elas vêm de
// missões aleatórias (3 ativas; a que fecha paga na hora e dá lugar a outra sorteada). Os bots simulam as missões.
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
// ---------- Configuração: série sem moedas, missões com moedas ----------
{
 const {E,C}=sandbox();
 for(const fila of ['casual','ranked'])for(const lado of ['vitoria','derrota'])assert(!('moedas' in E.RECOMPENSAS[fila][lado]),fila+' '+lado+' sem moedas');
 assert(!('multiplicadorMoedas' in E.RECOMPENSAS.ranked),'o bônus de moedas do Ranked saiu junto');
 for(const fila of ['casual','ranked'])for(const venceu of [true,false])for(const d of [0,50,100])assert.equal(C.recompensas(fila,venceu,d).moedas,0);
 const M=E.MISSOES;
 assert(Object.isFrozen(M)&&Object.isFrozen(M.lista[0]),'configuração só de leitura');
 assert.equal(M.ativas,3);assert(M.lista.length>M.ativas+2,'sorteio com folga');
 assert.equal(new Set(M.lista.map(m=>m.id)).size,M.lista.length,'ids sem repetição');
 for(const m of M.lista){assert(m.meta>0&&m.moedas>0,m.id);assert(['series','vitorias','abates','dano','destaques','tierA'].includes(m.conta),m.id);}
 for(const id of M.iniciais)assert(M.lista.some(m=>m.id===id),id);
}
// ---------- Conta nova e normalização ----------
{
 const {C}=sandbox();
 const a=C.nova();
 same(a.quests,{active:[{id:'jogar-2',progress:0},{id:'vencer-1',progress:0},{id:'abates-3',progress:0}],completed:0},'começa com as missões iniciais');
 // Conta antiga (sem missões) ganha as iniciais; id desconhecido, repetido ou progresso fora da meta é corrigido.
 same(C.normalizar({}).quests.active.map(m=>m.id),['jogar-2','vencer-1','abates-3']);
 const n=C.normalizar({quests:{active:[{id:'nao-existe'},{id:'dano-1500',progress:99999},{id:'dano-1500',progress:3},{id:'vencer-3',progress:-4}],completed:'2'}}).quests;
 same(n,{active:[{id:'dano-1500',progress:1500},{id:'vencer-3',progress:0},{id:'jogar-2',progress:0}],completed:2});
 const st=C.statusMissoes(C.nova());
 same(st.missoes.map(m=>[m.texto,m.progresso,m.meta,m.moedas,m.completa]),[['Jogue 2 séries',0,2,40,false],['Vença 1 série',0,1,40,false],['Faça 3 abates',0,3,50,false]]);
}
// ---------- Progresso, pagamento e sorteio ----------
{
 const {C}=sandbox();
 const a=C.nova();
 // O que cada série soma em cada tipo de missão.
 const j={venceu:true,abates:4,dano:1800,tier:'A',destaque:'mvp'};
 same(['series','vitorias','abates','dano','destaques','tierA'].map(k=>C.valorMissao(k,j)),[1,1,4,1800,1,1]);
 same(['vitorias','destaques','tierA'].map(k=>C.valorMissao(k,{venceu:false,tier:'B'})),[0,0,0]);
 // Prévia não mexe na conta.
 const antes=JSON.stringify(a);
 same(C.previaMissoes(a,{venceu:false,abates:1,dano:300,tier:'C'}).map(m=>[m.id,m.antes,m.progresso,m.completa]),[['jogar-2',0,1,false],['vencer-1',0,0,false],['abates-3',0,1,false]]);
 assert.equal(JSON.stringify(a),antes);
 // Série 1 (derrota, 1 abate): nada fecha, nada pago.
 same(C.avancarMissoes(a,{venceu:false,abates:1,dano:300,tier:'C'},()=>0),[]);
 assert.equal(a.coins,0);same(a.quests.active.map(m=>m.progress),[1,0,1]);
 // Série 2 (vitória, 2 abates): fecham "Jogue 2", "Vença 1" e "Faça 3 abates" = 40 + 40 + 50; as três dão lugar a outras sorteadas.
 const feitas=C.avancarMissoes(a,{venceu:true,abates:2,dano:900,tier:'B'},()=>0);
 same(feitas.map(m=>[m.id,m.moedas]),[['jogar-2',40],['vencer-1',40],['abates-3',50]]);
 assert.equal(a.coins,130);assert.equal(a.quests.completed,3);
 const ids=a.quests.active.map(m=>m.id);
 assert.equal(ids.length,3);assert.equal(new Set(ids).size,3,'sem missão repetida');
 assert(!ids.some(id=>['jogar-2','vencer-1','abates-3'].includes(id)),'a substituta é outra missão');
 assert(a.quests.active.every(m=>m.progress===0),'a substituta começa do zero');
 same(a.history.filter(h=>h.tipo==='missao').map(h=>h.texto),['Missão concluída: Jogue 2 séries (+40 moedas).','Missão concluída: Vença 1 série (+40 moedas).','Missão concluída: Faça 3 abates (+50 moedas).']);
 // Sorteio variado: com sementes diferentes, as substitutas mudam.
 const sorteios=new Set();
 for(let s=1;s<40;s++){const b=C.nova();C.avancarMissoes(b,{venceu:true,abates:3},semente(s));sorteios.add(b.quests.active.map(m=>m.id).sort().join());}
 assert(sorteios.size>5,'as missões novas são sorteadas');
}
// ---------- Série registrada: moedas só das missões, uma vez por série ----------
{
 const {C,store}=sandbox();
 const r=await C.registrarPartida('s1',{venceu:true,abates:3,dano:1200,tier:'S',destaque:null,recompensas:C.recompensas('casual',true,80)},'casual',()=>0);
 same(r.missoes.map(m=>m.id),['vencer-1','abates-3']);
 const p=JSON.parse(store[KEY]);
 assert.equal(p.coins,90,'40 + 50 das missões; a série em si não dá moedas');
 assert.equal(p.quests.completed,2);
 assert(p.history.some(h=>h.tipo==='partida'&&/troféus\.$/.test(h.texto)&&!/moedas/.test(h.texto)),'o histórico da série não fala de moedas');
 same(await C.registrarPartida('s1',{venceu:true,abates:9,recompensas:C.recompensas('casual',true,80)},'casual'),{error:'repetido'});
 assert.equal(JSON.parse(store[KEY]).coins,90,'a mesma série não paga de novo');
 same(C.missoes().missoes.length,3);
}
// ---------- Bots: missões simuladas ----------
{
 const {C,E,P}=sandbox();
 const a={coins:0};
 assert.equal(C.missoesBot(a,()=>.99),0,'sem sorte, sem missão');
 assert.equal(C.missoesBot(a,()=>0),3*E.MISSOES.lista[0].moedas,'as 3 vagas fecham a primeira missão sorteada');
 // Média por série perto de 3 × chance × média das recompensas (cerca de 70 moedas).
 let total=0;const r=semente(7);for(let i=0;i<4000;i++)total+=C.missoesBot({coins:0},r);
 const media=total/4000,esperado=E.MISSOES.ativas*E.MISSOES.chanceBot*E.MISSOES.lista.reduce((s,m)=>s+m.moedas,0)/E.MISSOES.lista.length;
 assert(Math.abs(media-esperado)<8,'média '+media.toFixed(1)+' perto de '+esperado.toFixed(1));
 // O bot que jogou não ganha moedas pela série, só pelas missões.
 const bot=P.profiles[0].id;
 await P.register({botMatch:'m1',fila:'casual',jogadores:[{venceu:true,recompensas:{trofeus:30,moedas:0,xp:40}}],bots:[{botId:bot,venceu:true,recompensas:{trofeus:30,moedas:999,xp:40}}]});
 assert(P.botAccount(bot).coins<999,'as moedas da série não contam');
}
// ---------- Casual com 2 vitórias, Ranked com 3 ----------
{
 const ctx={console,Math};ctx.globalThis=ctx;vm.createContext(ctx);
 const M=require('../js/penxy/battle.js');
 assert.equal(M.CASUAL_WINS,2);assert.equal(M.SERIES_WINS,3);
 same([M.winsNeeded({},'blue'),M.winsNeeded({fila:'casual'},'red'),M.winsNeeded({fila:'ranked'},'blue'),M.winsNeeded({desafio:'zeneerian'},'red')],[2,2,3,3]);
 const s=M.create(true);assert(M.start(s,0,M.roster.indexOf('Sam')));
 assert(s.events.some(e=>/vence quem alcançar 2 pontos/.test(e.text)),'o registro da série fala em 2 pontos');
 const ui=read('js/penxy/interface.js');
 assert(/'PRIMEIRO A '\+blue\+' VITÓRIAS'/.test(ui),'o placar mostra a regra da série atual');
 assert(/vitorias:state\.score\[owner\.team\]/.test(ui),'a comemoração recebe as vitórias da série');
 const vit=read('vitoria.html');
 assert(/const ownScore = Math\.max\(1, parseInt\(q\.get\('vitorias'\), 10\) \|\| 3\);/.test(vit),'a comemoração mostra o placar de verdade');
 assert(/Casual: a primeira equipe com 2 vitórias vence a série\. Ranked: 3 vitórias\./.test(read('js/ui/recarregamento.js')));
}
// ---------- Botão Menu: direto ao menu, sem a abertura ----------
{
 assert(read('arena-batalha.html').includes('data-menu="index.html?menu=1&amp;volta=1"'),'a tela de estatísticas leva ao menu com volta=1');
 const vit=read('vitoria.html');
 assert(vit.includes("new URL('index.html?menu=1&volta=1', location.href)")&&vit.includes('href="index.html?menu=1&amp;volta=1"'),'a comemoração também');
 const shell=read('js/ui/menu_shell.js');
 const roda=search=>{
  const calls=[],app={innerHTML:'',querySelector:()=>({focus:()=>calls.push('foco')})};
  const ctx={document:{getElementById:()=>app},location:{search,href:'http://x/index.html'+search},
   history:{state:null,replaceState:(s,t,u)=>calls.push('url '+String(u))},URL,URLSearchParams,
   GOGHOS:{PresentationFX:{init(){}},Soundtrack:{init(){},setContext:c=>calls.push('som '+c)},
    CosmosMenu:{html:()=>'<menu>',mount:()=>calls.push('menu')},IntroPresenter:{open:({onClose})=>{calls.push('abertura');onClose();}}}};
  ctx.globalThis=ctx;vm.createContext(ctx);vm.runInContext(shell,ctx);return calls;
 };
 same(roda(''),['abertura','menu'],'abrir o jogo passa pela abertura');
 same(roda('?menu=1'),['abertura','menu'],'recarregar o menu também');
 same(roda('?menu=1&volta=1'),['url http://x/index.html?menu=1','som menu','menu','foco'],'voltar da partida vai direto ao menu e limpa a URL');
}
console.log('PASS missões v1.1.1: série sem moedas, 3 missões aleatórias pagas na hora e sorteadas de novo, bots simulados, Casual com 2 vitórias (Ranked 3) e Menu direto do fim da partida.');
})().catch(e=>{console.error(e);process.exit(1);});
