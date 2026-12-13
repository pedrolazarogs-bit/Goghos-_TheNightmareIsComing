// v1.1.1 · Pedidos do autor: (1) o botão Menu do fim da partida leva direto ao menu, sem repetir a abertura;
// (2) o Casual fecha a série com 2 vitórias (o Ranked continua com 3); (3) a série não dá mais moedas: elas vêm de
// missões aleatórias (3 ativas; a que fecha paga na hora). Os bots simulam as missões. v1.6.0: no máximo 3 a cada 2 horas
// (a concluída fica marcada até a janela virar; aí entra um lote novo) e recompensas de 15 a 100 moedas pela dificuldade.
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
// Relógio fixo (v1.6.0): 13/12/2026 10:00 UTC, começo de uma janela de 2 horas.
const H=3600000,T0=Date.UTC(2026,11,13,10,0,0),J=Math.floor(T0/(2*H));
const fixo=(C,t=T0)=>{C.definirRelogio(()=>t);return C;};

(async()=>{
// ---------- Configuração: série sem moedas, missões com moedas ----------
{
 const {E,C}=sandbox();fixo(C);
 for(const fila of ['casual','ranked'])for(const lado of ['vitoria','derrota'])assert(!('moedas' in E.RECOMPENSAS[fila][lado]),fila+' '+lado+' sem moedas');
 assert(!('multiplicadorMoedas' in E.RECOMPENSAS.ranked),'o bônus de moedas do Ranked saiu junto');
 for(const fila of ['casual','ranked'])for(const venceu of [true,false])for(const d of [0,50,100])assert.equal(C.recompensas(fila,venceu,d).moedas,0);
 const M=E.MISSOES;
 assert(Object.isFrozen(M)&&Object.isFrozen(M.lista[0]),'configuração só de leitura');
 assert.equal(M.ativas,3);assert.equal(M.horas,2);assert(M.lista.length>M.ativas+2,'sorteio com folga');
 assert.equal(new Set(M.lista.map(m=>m.id)).size,M.lista.length,'ids sem repetição');
 for(const m of M.lista){assert(m.meta>0&&m.moedas>0,m.id);assert(['series','vitorias','abates','dano','destaques','tierA'].includes(m.conta),m.id);}
 // v1.6.0: de 15 a 100 moedas; no mesmo tipo, meta maior paga mais.
 assert.equal(Math.min(...M.lista.map(m=>m.moedas)),15);assert.equal(Math.max(...M.lista.map(m=>m.moedas)),100);
 for(const a of M.lista)for(const b of M.lista)if(a.conta===b.conta&&a.meta<b.meta)assert(a.moedas<b.moedas,a.id+' < '+b.id);
 same(M.lista.map(m=>[m.id,m.moedas]),[['jogar-1',15],['jogar-2',30],['abates-3',30],['dano-1500',30],['vencer-1',35],['destaque-1',50],['tier-a',50],['jogar-4',60],['abates-8',70],['dano-4000',70],['vencer-3',100]]);
 for(const id of M.iniciais)assert(M.lista.some(m=>m.id===id),id);
}
// ---------- Conta nova e normalização ----------
{
 const {C}=sandbox();fixo(C);
 const a=C.nova();
 same(a.quests,{janela:J,active:[{id:'jogar-1',progress:0,feita:false},{id:'vencer-1',progress:0,feita:false},{id:'abates-3',progress:0,feita:false}],completed:0},'começa com as missões iniciais');
 // Conta antiga (sem missões nem janela) ganha as iniciais; id desconhecido, repetido ou progresso fora da meta é corrigido.
 same(C.normalizar({}).quests.active.map(m=>m.id),['jogar-1','vencer-1','abates-3']);
 const n=C.normalizar({quests:{active:[{id:'nao-existe'},{id:'dano-1500',progress:99999},{id:'dano-1500',progress:3},{id:'vencer-3',progress:-4}],completed:'2'}}).quests;
 same(n,{janela:J,active:[{id:'dano-1500',progress:1500,feita:false},{id:'vencer-3',progress:0,feita:false},{id:'jogar-1',progress:0,feita:false}],completed:2});
 const st=C.statusMissoes(C.nova());
 same(st.missoes.map(m=>[m.texto,m.progresso,m.meta,m.moedas,m.completa,m.feita]),[['Jogue 1 série',0,1,15,false,false],['Vença 1 série',0,1,35,false,false],['Faça 3 abates',0,3,30,false,false]]);
 same([st.limite,st.horas,st.feitas,st.renovaEm,st.restanteMs],[3,2,0,(J+1)*2*H,2*H],'próximas missões em 2 horas');
 fixo(C,T0+95*60000);assert.equal(C.statusMissoes(C.nova()).restanteMs,25*60000,'faltam 25 min');
}
// ---------- Progresso, pagamento e sorteio ----------
{
 const {C}=sandbox();fixo(C);
 const a=C.nova();
 // O que cada série soma em cada tipo de missão.
 const j={venceu:true,abates:4,dano:1800,tier:'A',destaque:'mvp'};
 same(['series','vitorias','abates','dano','destaques','tierA'].map(k=>C.valorMissao(k,j)),[1,1,4,1800,1,1]);
 same(['vitorias','destaques','tierA'].map(k=>C.valorMissao(k,{venceu:false,tier:'B'})),[0,0,0]);
 // Prévia não mexe na conta.
 const antes=JSON.stringify(a);
 same(C.previaMissoes(a,{venceu:false,abates:1,dano:300,tier:'C'}).map(m=>[m.id,m.antes,m.progresso,m.completa]),[['jogar-1',0,1,true],['vencer-1',0,0,false],['abates-3',0,1,false]]);
 assert.equal(JSON.stringify(a),antes);
 // Série 1 (derrota, 1 abate): fecha "Jogue 1 série" (15).
 same(C.avancarMissoes(a,{venceu:false,abates:1,dano:300,tier:'C'}).map(m=>[m.id,m.moedas]),[['jogar-1',15]]);
 assert.equal(a.coins,15);same(a.quests.active.map(m=>[m.progress,m.feita]),[[1,true],[0,false],[1,false]]);
 // Série 2 (vitória, 2 abates): fecham "Vença 1" e "Faça 3 abates" = 35 + 30. Nenhuma missão nova entra no lugar.
 const feitas=C.avancarMissoes(a,{venceu:true,abates:2,dano:900,tier:'B'});
 same(feitas.map(m=>[m.id,m.moedas]),[['vencer-1',35],['abates-3',30]]);
 assert.equal(a.coins,80);assert.equal(a.quests.completed,3);
 same(a.quests.active.map(m=>[m.id,m.feita]),[['jogar-1',true],['vencer-1',true],['abates-3',true]],'as 3 ficam concluídas até a janela virar');
 same(a.history.filter(h=>h.tipo==='missao').map(h=>h.texto),['Missão concluída: Jogue 1 série (+15 moedas).','Missão concluída: Vença 1 série (+35 moedas).','Missão concluída: Faça 3 abates (+30 moedas).']);
 // Série 3 na mesma janela: o limite de 3 já foi; nada paga e a prévia não promete moedas.
 same(C.previaMissoes(a,{venceu:true,abates:9}).map(m=>[m.completa,m.feita]),[[true,true],[true,true],[true,true]]);
 same(C.avancarMissoes(a,{venceu:true,abates:9,dano:5000,tier:'S',destaque:'mvp'}),[]);assert.equal(a.coins,80);
 const st=C.statusMissoes(a);assert.equal(st.feitas,3);
 // 2 horas depois: lote novo de 3 (sorteado pelo número da janela), do zero.
 fixo(C,T0+2*H);
 const novo=C.statusMissoes(a);
 assert.equal(novo.feitas,0);assert.equal(novo.missoes.length,3);assert.equal(new Set(novo.missoes.map(m=>m.id)).size,3,'sem missão repetida');
 assert(novo.missoes.every(m=>m.progresso===0&&!m.feita));same(novo.renovaEm,(J+2)*2*H);
 same(C.statusMissoes(a).missoes.map(m=>m.id),novo.missoes.map(m=>m.id),'o mesmo lote ao reabrir a tela');
 const paga=C.avancarMissoes(a,{venceu:true,abates:9,dano:5000,tier:'S',destaque:'mvp'});
 assert(paga.length>=1,'a série conta no lote novo');assert.equal(a.quests.janela,J+1);
 assert.equal(a.coins,80+paga.reduce((s,m)=>s+m.moedas,0));
 // Lotes variados de uma janela para outra.
 const lotes=new Set();
 for(let k=1;k<40;k++){fixo(C,T0+k*2*H);lotes.add(C.statusMissoes(a).missoes.map(m=>m.id).sort().join());}
 assert(lotes.size>5,'as missões de cada janela são sorteadas');
}
// ---------- Série registrada: moedas só das missões, uma vez por série ----------
{
 const {C,store}=sandbox();fixo(C);
 const r=await C.registrarPartida('s1',{venceu:true,abates:3,dano:1200,tier:'S',destaque:null,recompensas:C.recompensas('casual',true,80)},'casual',()=>0);
 same(r.missoes.map(m=>m.id),['jogar-1','vencer-1','abates-3']);
 const p=JSON.parse(store[KEY]);
 assert.equal(p.coins,80,'15 + 35 + 30 das missões; a série em si não dá moedas');
 assert.equal(p.quests.completed,3);
 assert(p.history.some(h=>h.tipo==='partida'&&/troféus\.$/.test(h.texto)&&!/moedas/.test(h.texto)),'o histórico da série não fala de moedas');
 same(await C.registrarPartida('s1',{venceu:true,abates:9,recompensas:C.recompensas('casual',true,80)},'casual'),{error:'repetido'});
 assert.equal(JSON.parse(store[KEY]).coins,80,'a mesma série não paga de novo');
 same(C.missoes().missoes.length,3);
}
// ---------- Bots: missões simuladas ----------
{
 const {C,E,P}=sandbox();
 const a={coins:0};
 assert.equal(C.missoesBot(a,()=>.99),0,'sem sorte, sem missão');
 assert.equal(C.missoesBot(a,()=>0),3*E.MISSOES.lista[0].moedas,'as 3 vagas fecham a primeira missão sorteada');
 // Média por série perto de 3 × chance × média das recompensas (cerca de 51 moedas).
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
console.log('PASS missões v1.1.1/v1.6.0: série sem moedas, 3 missões a cada 2 horas (15 a 100 moedas, pagas na hora, lote novo na virada), bots simulados, Casual com 2 vitórias (Ranked 3) e Menu direto do fim da partida.');
})().catch(e=>{console.error(e);process.exit(1);});
