// v1.6.0 · Pedidos do autor: Boosters de apoio mais caros e com chances mais proporcionais à raridade, contagem de 15 dias
// do Passe e, a cada 5 horas, 3 missões novas do Passe (além das da temporada). As missões de moedas (3 a cada 2 horas)
// ficam em tests/missoes.test.js. Relógio fixo da conta (definirRelogio), num contexto vm como os outros testes da conta.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const plain=v=>JSON.parse(JSON.stringify(v)),same=(a,b,m)=>assert.deepEqual(plain(a),plain(b),m);
const MODULOS=['js/lab/characters.js','js/lab/supports.js','js/penxy/profiles.js','js/ui/economia.js','js/ui/conta.js','js/ui/placar.js','js/ui/pacotes-modelo.js'];
const CODIGO=MODULOS.map(f=>[f,read(f)]);
const KEY='goghos.sanctuary.v1',V={dataVersion:1,reset:'v1.0.0'};
const H=3600000,DIA=24*H,T0=Date.UTC(2026,11,13,10,0,0);
function sandbox(initial={},t=T0){
 const store={...initial};
 const localStorage={getItem:k=>Object.hasOwn(store,k)?store[k]:null,setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];}};
 const ctx={localStorage,console};ctx.globalThis=ctx;ctx.window=ctx;vm.createContext(ctx);
 for(const [f,src] of CODIGO)vm.runInContext(src,ctx,{filename:f});
 const C=ctx.GoghosConta;let agora=t;C.definirRelogio(()=>agora);
 return {C,E:ctx.GoghosEconomia,B:ctx.GoghosPacotes,store,relogio:n=>{agora=n;}};
}
const salvo=store=>JSON.parse(store[KEY]);
const conta=(extra={},t=T0)=>{const {C}=sandbox({},t);return {[KEY]:JSON.stringify({...C.nova(),...V,...extra})};};
const jogo=(extra={})=>({venceu:true,nome:'Unicorn',destaque:'mvp',recompensas:{moedas:0,xp:10,trofeus:30},...extra});

(async()=>{
// ---------- Boosters de apoio: mais caros, chances proporcionais à raridade ----------
{
 const {E,C}=sandbox();
 const A=E.BOOSTERS_APOIO.apoio,Br=E.BOOSTERS_APOIO.brilhante;
 same([A.preco,Br.preco],[300,800],'Booster de Apoio 150 → 300 e Brilhante 400 → 800');
 same(A.chances,{comum:60,raro:27,epico:10,lendario:3});same(Br.chances,{epico:90,lendario:10});
 for(const b of [A,Br])assert.equal(Object.values(b.chances).reduce((s,n)=>s+n,0),100,b.id+' soma 100%');
 // Cada raridade sai de 2 a 3 vezes menos que a de baixo.
 const ordem=['comum','raro','epico','lendario'].filter(r=>A.chances[r]);
 for(let i=1;i<ordem.length;i++){const q=A.chances[ordem[i-1]]/A.chances[ordem[i]];assert(q>=2&&q<=3.5,ordem[i-1]+'/'+ordem[i]+' = '+q.toFixed(2));}
 assert(Br.chances.epico/Br.chances.lendario>=8,'no Brilhante a Lendária é 1 em 10');
 assert.equal(A.primeiroGratis,true,'o primeiro Booster de Apoio continua grátis');
 // Pesos do sorteio do monte da arena seguem as chances do Booster de Apoio.
 for(const r of ['comum','raro','epico','lendario'])assert.equal(E.PESOS_APOIO[r],A.chances[r],r);
}
{
 const {B,store}=sandbox(conta({coins:1000,usedWelcomeSupportPack:true}));
 assert.equal(B.cost('apoio'),300);assert.equal(B.cost('brilhante'),800);
 const br=Object.fromEntries(B.odds('brilhante').map(o=>[o.rarity,o.chance]));
 assert.equal(br.lendario,.1);assert.equal(br.epico,.9);
 const r=await B.open(()=>0,'apoio');
 assert(!r.error,'compra com saldo');assert.equal(r.spent,300);
 // Com 0 no sorteio sai Comum; as duas Comuns já são da conta, então vem repetida e devolve 40.
 assert.equal(r.duplicate,true);assert.equal(r.refund,40);
 assert.equal(salvo(store).coins,740,'1.000 − 300 + 40');
}

// ---------- Passe: 15 dias a partir do primeiro acesso ----------
{
 const {E}=sandbox();
 assert.equal(E.PASSE.duracaoDias,15);
 const {C,store,relogio}=sandbox(conta({coins:5000}));
 let st=C.passe();
 same([st.inicio,st.termina,st.restanteMs,st.encerrado,st.duracaoDias],[T0,T0+15*DIA,15*DIA,false,15]);
 relogio(T0+14*DIA+23*H);
 st=C.passe();same([st.restanteMs,st.encerrado],[H,false],'falta 1 hora');
 // Durante a temporada: a série sobe o Passe e conta nas missões.
 assert.equal((await C.registrarPartida('a',jogo({recompensas:{moedas:0,xp:100,trofeus:30}}),'ranked')).niveisPasse,1);
 assert.equal(salvo(store).pass.xp,100);
 // Fim dos 15 dias: nada de XP, missões ou compra do Premium; o que já foi alcançado ainda é resgatado.
 relogio(T0+15*DIA);
 st=C.passe();
 // As missões novas completadas antes do fim (e não resgatadas) ainda são pagas na virada da janela.
 const xpFim=salvo(store).pass.xp;assert(xpFim>=100);
 same([st.restanteMs,st.encerrado,st.podeComprar],[0,true,false]);
 assert(st.missoes.every(m=>!m.pode),'as missões da temporada não pagam mais');same(st.rotativas.missoes,[],'nem há missões novas');
 assert.equal(st.missoesPendentes,0);
 const r=await C.registrarPartida('b',jogo({recompensas:{moedas:0,xp:500,trofeus:30}}),'ranked');
 assert.equal(r.niveisPasse,0,'a série não sobe mais o Passe');
 const p=salvo(store);assert.equal(p.pass.xp,xpFim);assert.equal(p.pass.counters.series,1,'nem conta nas missões');
 assert.equal(p.trophies>0,true,'o resto da série vale normalmente');
 same(await C.comprarPremium(),{error:'encerrado'});
 same(await C.resgatarMissao('destaque-1'),{error:'encerrado'});
 const nivel1=st.recompensas.find(x=>x.trilha==='gratis'&&x.nivel===1);
 assert.equal(nivel1.pode,true,'o nível 1 já alcançado');
 assert(!(await C.resgatar(1,'gratis')).error,'continua resgatável depois do fim');
 // O relógio é o do aparelho: a contagem não recomeça ao recarregar.
 const {C:C2}=sandbox(store,T0+20*DIA);
 same([C2.passe().inicio,C2.passe().encerrado],[T0,true]);
}
{
 // Conta salva antes da v1.6.0 (sem o início): a contagem começa no primeiro acesso e fica gravada.
 const {C:C0}=sandbox();const antiga={...C0.nova(),...V};delete antiga.pass.inicio;delete antiga.pass.rotativas;
 const {C,store,relogio}=sandbox({[KEY]:JSON.stringify(antiga)},T0+3*H);
 assert.equal(C.passe().inicio,T0+3*H);
 assert.equal(salvo(store).pass.inicio,T0+3*H,'gravado na primeira leitura');
 relogio(T0+5*DIA);assert.equal(C.passe().restanteMs,10*DIA+3*H);
}

// ---------- Passe: 3 missões novas a cada 5 horas ----------
{
 const {E,C,store,relogio}=sandbox(conta());
 const R=E.PASSE.rotativas;
 same([R.horas,R.quantidade],[5,3]);
 assert(R.lista.length>=R.quantidade+3,'sorteio com folga');
 assert.equal(new Set(R.lista.map(m=>m.id)).size,R.lista.length);
 for(const m of R.lista){assert(['series','vitorias','ranked','mvp','destaques','personagem'].includes(m.conta),m.id);assert(m.meta>0&&m.xp>0,m.id);assert(!E.PASSE.missoes.some(x=>x.id===m.id),m.id+' não repete uma da temporada');}
 const J=Math.floor(T0/(5*H));
 let st=C.passe();
 assert.equal(st.rotativas.janela,J);assert.equal(st.rotativas.missoes.length,3);assert.equal(new Set(st.rotativas.missoes.map(m=>m.def)).size,3);
 same([st.rotativas.renovaEm,st.rotativas.restanteMs],[(J+1)*5*H,(J+1)*5*H-T0]);
 assert(st.rotativas.missoes.every(m=>m.rotativa&&m.id==='r:'+J+':'+m.def&&m.progresso===0&&!m.pode));
 assert.equal(st.missoes.length,E.PASSE.missoes.length,'as da temporada continuam');
 // A série conta nas duas listas; as novas só contam o que foi jogado dentro da janela.
 await C.registrarPartida('s1',jogo(),'ranked');
 await C.registrarPartida('s2',jogo(),'ranked');
 st=C.passe();
 const completas=st.rotativas.missoes.filter(m=>m.completa);
 for(const m of st.rotativas.missoes)assert.equal(m.progresso,Math.min(m.meta,2),m.def+': 2 séries (vitória, Ranked, MVP, Unicorn)');
 assert.equal(completas.length,st.rotativas.missoes.filter(m=>m.meta<=2).length);
 assert.equal(st.missoesPendentes,st.missoes.filter(m=>m.pode).length+completas.length);
 // Resgate de uma nova: dá o XP dela, uma vez.
 const alvo=completas[0];
 if(alvo){
  const xp=salvo(store).pass.xp,ok=await C.resgatarMissao(alvo.id);
  assert.equal(ok.xp,alvo.xp);assert.equal(salvo(store).pass.xp,xp+alvo.xp);
  same(await C.resgatarMissao(alvo.id),{error:'resgatado'});
  assert(salvo(store).history.some(h=>h.texto==='Missão do Passe (nova da janela): '+alvo.texto+' (+'+alvo.xp+' XP do Passe).'));
 }
 const naoResgatadas=C.passe().rotativas.missoes.filter(m=>m.pode);
 // 5 horas depois: 3 novas, do zero (a série antiga não conta), e as completas não resgatadas são pagas sozinhas.
 const xpAntes=salvo(store).pass.xp;
 relogio(T0+5*H);
 st=C.passe();
 assert.equal(st.rotativas.janela,J+1);assert(st.rotativas.missoes.every(m=>m.progresso===0&&!m.resgatada));
 const p=salvo(store);
 assert.equal(p.pass.rotativas.janela,J+1,'a virada fica gravada');
 assert.equal(p.pass.xp,xpAntes+naoResgatadas.reduce((s,m)=>s+m.xp,0),'as completas da janela que acabou viram XP');
 for(const m of naoResgatadas)assert(p.history.some(h=>h.texto==='Missão do Passe (janela encerrada, paga sozinha): '+m.texto+' (+'+m.xp+' XP do Passe).'),m.def);
 // Missão de outra janela não é resgatada de novo.
 if(alvo)assert.equal((await C.resgatarMissao(alvo.id)).error,'invalid');
 // A virada não paga duas vezes.
 C.passe();assert.equal(salvo(store).pass.xp,p.pass.xp);
 // Lotes variados de uma janela para outra, sempre 3 diferentes.
 const lotes=new Set();
 for(let k=0;k<30;k++){relogio(T0+k*5*H);const ids=C.passe().rotativas.missoes.map(m=>m.def);assert.equal(new Set(ids).size,3);lotes.add([...ids].sort().join());}
 assert(lotes.size>5,'as missões de cada janela são sorteadas');
}

// ---------- Telas ----------
{
 const passe=read('js/ui/passe.js'),css=read('css/passe.css'),loja=read('js/ui/loja.js');
 assert(passe.includes('passe-prazo')&&passe.includes("'Termina em '+tempo(")&&passe.includes('Temporada encerrada'),'contagem dos 15 dias na tela do Passe');
 assert(passe.includes('passe-rotativas')&&passe.includes('Novas do Passe')&&passe.includes("'Novas em '+tempo("),'missões novas do Passe com o tempo até as próximas');
 assert(passe.includes('3 a cada 2 h')&&passe.includes('Concluída · paga'),'missões de moedas: 3 a cada 2 horas');
 for(const c of ['.passe-prazo','.passe-bloco','.passe-rotativas','.passe-moeda-missao.feita'])assert(css.includes(c),c);
 assert(!/150 moedas|400 moedas/.test(loja),'a Loja não fixa os preços antigos');
}
console.log('PASS v1.6.0: Boosters de apoio 300/800 com chances 60/27/10/3 e 90/10, Passe de 15 dias (sem XP, missões e compra depois do fim), 3 missões novas do Passe a cada 5 horas (pagas sozinhas na virada).');
})().catch(e=>{console.error(e);process.exit(1);});
