// v0.99.13: Ranking local (placar) e Loja de Boosters (coleção de apoios). As duas telas foram refeitas no estilo do
// jogo; aqui ficam as regras que elas mostram: apelido do jogador, bots com retrospecto próprio, Tiers, série contada
// uma vez só, preço e chances dos Boosters, primeiro pacote grátis, carta pendente que sobrevive a um recarregamento.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const supports=require('../js/lab/supports.js');
// Os módulos rodam num contexto vm: compara pelo conteúdo (arrays e objetos de outro realm).
const plain=v=>JSON.parse(JSON.stringify(v)),same=(a,b,m)=>assert.deepEqual(plain(a),plain(b),m);

function sandbox(initial={}){
 const store={...initial};
 const localStorage={getItem:k=>Object.hasOwn(store,k)?store[k]:null,setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];}};
 const ctx={GoghosSupports:supports,localStorage,console};ctx.globalThis=ctx;
 vm.runInNewContext(read('js/ui/placar.js'),ctx);vm.runInNewContext(read('js/ui/pacotes-modelo.js'),ctx);
 return {P:ctx.GoghosPlacar,B:ctx.GoghosPacotes,store,ctx};
}

(async()=>{
// ---------- Placar ----------
{
 const {P,store}=sandbox();
 assert.equal(P.profiles.length,20,'20 bots com nome');
 assert.equal(new Set(P.profiles.map(p=>p.id)).size,20);
 for(const p of P.profiles)assert(fs.existsSync(path.join(__dirname,'..',p.avatar)),p.name+': avatar existe');
 assert(fs.existsSync(path.join(__dirname,'..',P.PLAYER_AVATAR)));
 // Nenhum apelido fixo no código: sem apelido salvo, "Jogador" (ou "Jogador 1"/"Jogador 2" com duas pessoas).
 assert.equal(P.playerName(),'Jogador');assert.equal(P.playerName(1,true),'Jogador 1');assert.equal(P.playerName(2),'Jogador 2');
 // Apelido: limpa tags e controles, corta em 16 letras e vale só para o Jogador 1.
 assert.equal(P.setNickname('  <b>Mestre\u0007  das   Cartas</b> '),'bMestre das Cart');
 assert.equal(P.playerName(),'bMestre das Cart');assert.equal(P.playerName(2,true),'Jogador 2');
 assert.equal(P.setNickname(''),'');assert.equal(P.playerName(1,true),'Jogador 1');assert(!('goghos.apelido.v1' in store));
 // Retrospecto inicial de cada bot: fixo pelo id, troféus dentro da faixa e partidas coerentes.
 for(const p of P.profiles){
  const b=P.baseline(p.id);same(P.baseline(p.id),b);
  assert(b.trophies>=40&&b.trophies<=1700&&b.wins+b.losses>=8,p.id);
 }
 // Tiers do ranking: faixas crescentes com os ícones da tela de estatísticas.
 same(P.TIERS.map(t=>t.id),['F','D','C','B','A','S','SS','SSS']);
 for(const t of P.TIERS)assert(fs.existsSync(path.join(__dirname,'..',t.icon)),t.icon);
 assert.equal(P.tierOf(0).id,'F');assert.equal(P.tierOf(119).id,'F');assert.equal(P.tierOf(120).id,'D');assert.equal(P.tierOf(5000).id,'SSS');
 assert.equal(P.nextTier(130).id,'C');assert.equal(P.nextTier(2400),null);
 // Sorteio de bots: um por vaga, sem repetir, respeitando os já atribuídos.
 const seats=['red-0','red-1','red-2','red-3','blue-1','blue-2','blue-3'];
 const drawn=P.draw(seats,()=>0.5,{'red-0':'capuz-rosa'});
 assert.equal(drawn['red-0'],'capuz-rosa');assert.equal(new Set(Object.values(drawn)).size,seats.length);
 // Classificação: jogador + 20 bots, posições 1..21, ordem por troféus.
 const table=P.standings();
 assert.equal(table.length,21);same(table.map(r=>r.rank),Array.from({length:21},(_,i)=>i+1));
 for(let i=1;i<table.length;i++)assert(table[i-1].trophies>=table[i].trophies);
 const me=table.find(r=>r.id==='player');assert(me.human);assert.equal(me.trophies,0);assert.equal(me.winRate,null);
 // A série conta uma vez só (mesmo botMatch), para o jogador e para cada bot.
 const bot=P.profiles[0].id,before=table.find(r=>r.id===bot);
 const summary={botMatch:'serie-1',jogadores:[{venceu:true,recompensas:{trofeus:30,moedas:60,xp:90}}],bots:[{botId:bot,venceu:false,recompensas:{trofeus:-25}}]};
 assert.equal(await P.register(summary),true);assert.equal(await P.register(summary),false,'a mesma série não conta duas vezes');
 const after=P.standings(),row=after.find(r=>r.id===bot),me2=after.find(r=>r.id==='player');
 assert.equal(row.trophies,Math.max(0,before.trophies-25));assert.equal(row.losses,before.losses+1);
 assert.equal(me2.wins,1);assert.equal(me2.trophies,30);assert.equal(me2.winRate,100);
 // Troféus do jogador seguem o perfil salvo pela tela de estatísticas (o mesmo saldo do menu) quando ele existe.
 store['goghos.sanctuary.v1']=JSON.stringify({trophies:640});
 assert.equal(P.standings().find(r=>r.id==='player').trophies,640);
 assert.equal(await P.register({botMatch:'',jogadores:[]}),false,'resumo sem série não conta');
}
// Armazenamento bloqueado: o placar segue na memória, sem quebrar a tela.
{
 const ctx={GoghosSupports:supports,localStorage:{getItem:()=>{throw new Error('bloqueado');},setItem:()=>{throw new Error('bloqueado');},removeItem:()=>{}}};ctx.globalThis=ctx;
 vm.runInNewContext(read('js/ui/placar.js'),ctx);const P=ctx.GoghosPlacar;
 assert.equal(P.playerName(),'Jogador');assert.equal(P.standings().length,21);
 assert.equal(await P.register({botMatch:'x',jogadores:[{venceu:true,recompensas:{trofeus:10}}]}),true);
}
console.log('PASS placar: apelido do jogador, 20 bots com retrospecto, Tiers, classificação e série contada uma vez.');

// ---------- Coleção e Boosters ----------
{
 const {B,store}=sandbox();
 same(B.starters,['bandeide','na-moleira','escudo-volatil']);
 assert.equal(B.PACKS.apoio.price,100);assert.equal(B.PACKS.brilhante.price,250);assert.equal(B.PACKS.brilhante.min,'epico');
 for(const c of B.catalog){assert(fs.existsSync(path.join(__dirname,'..',c.card)),c.id+': arte da carta');assert(c.rarity in B.rarities);}
 let v=B.view();
 assert.equal(v.coins,180);assert(v.free);assert.equal(v.pending,null);
 same(v.unlocked.map(c=>c.id),['bandeide','na-moleira','escudo-volatil']);
 assert.equal(v.unlocked.length+v.locked.length,B.catalog.length);
 // Chances: só raridades que ainda têm carta bloqueada; somam 100%. O Brilhante só traz Épica ou Lendária.
 const sum=list=>list.reduce((a,o)=>a+o.chance,0);
 assert(Math.abs(sum(B.odds('apoio'))-1)<1e-9);assert(Math.abs(sum(B.odds('brilhante'))-1)<1e-9);
 assert(B.odds('brilhante').every(o=>['epico','lendario'].includes(o.rarity)||o.chance===0));
 assert(B.pool('brilhante').every(c=>['epico','lendario'].includes(c.rarity)));
 // O primeiro Booster de Apoio é grátis; o Brilhante sempre custa 250.
 assert.equal(B.cost('apoio'),0);assert.equal(B.cost('brilhante'),250);
 same(B.status('brilhante'),{pack:'brilhante',can:false,reason:'coins',price:250,left:B.pool('brilhante').length,missing:70});
 const first=await B.open(()=>0,'apoio');
 assert.equal(first.spent,0);assert(B.catalog.some(c=>c.id===first.card.id));
 v=B.view();assert(!v.free);assert.equal(v.coins,180);assert.equal(v.pending.id,first.card.id);
 // Carta pendente: se a página fechar no meio da revelação, volta sem cobrar de novo.
 const again=await B.open(()=>0.99,'apoio');assert(again.resumed);assert.equal(again.card.id,first.card.id);assert.equal(B.view().coins,180);
 assert(await B.acknowledge(first.card.id));v=B.view();assert.equal(v.pending,null);
 assert(v.unlocked.some(c=>c.id===first.card.id));assert(v.fresh.includes(first.card.id),'carta nova marcada até ser vista');
 assert(await B.markSeen(first.card.id));assert(!B.view().fresh.includes(first.card.id));
 // Segundo Booster: 100 moedas.
 const second=await B.open(()=>0.5,'apoio');assert.equal(second.spent,100);await B.acknowledge(second.card.id);
 assert.equal(B.view().coins,80);assert.notEqual(second.card.id,first.card.id,'nunca repete carta já desbloqueada');
 same(await B.open(()=>0.5,'apoio'),{error:'coins'});
 // Com moedas, o Brilhante traz Épica ou Lendária.
 store['goghos.sanctuary.v1']=JSON.stringify({...JSON.parse(store['goghos.sanctuary.v1']),coins:600});
 if(B.pool('brilhante').length){const shiny=await B.open(()=>0,'brilhante');assert(['epico','lendario'].includes(shiny.card.rarity));assert.equal(shiny.spent,250);await B.acknowledge(shiny.card.id);}
 // Coleção completa: os Boosters avisam e não cobram.
 store['goghos.sanctuary.v1']=JSON.stringify({coins:999,usedWelcomeSupportPack:true,ownedSupports:B.catalog.map(c=>c.id)});
 assert.equal(B.status('apoio').reason,'complete');same(await B.open(()=>0,'apoio'),{error:'complete'});assert.equal(B.view().coins,999);
 // Perfil corrompido não quebra a loja.
 store['goghos.sanctuary.v1']='{corrompido';assert.equal(B.view().coins,180);
}
// Sorteio por raridade: o peso da raridade é dividido entre as cartas dela (lendária continua rara).
{
 const {B}=sandbox(),counts={};let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 for(let i=0;i<4000;i++){const {B:b}=sandbox();const r=await b.open(rnd,'apoio');counts[r.card.rarity]=(counts[r.card.rarity]||0)+1;}
 const odds=Object.fromEntries(B.odds('apoio').map(o=>[o.rarity,o.chance]));
 for(const [rarity,n] of Object.entries(counts))assert(Math.abs(n/4000-odds[rarity])<0.03,rarity+' perto da chance anunciada');
}
console.log('PASS boosters: três apoios iniciais, primeiro grátis, Brilhante só Épica/Lendária, chances certas, sem repetir e carta pendente.');

// ---------- Telas (estrutura e estilo do jogo) ----------
{
 const rank=read('js/ui/rank.js'),loja=read('js/ui/loja.js'),rcss=read('css/rank.css'),lcss=read('css/loja.css'),modos=read('js/selecao/modos.js'),host=read('pacotes.html'),arena=read('arena-batalha.html');
 // Sem documento, as telas não abrem (e não quebram).
 for(const [src,name] of [[rank,'GoghosRank'],[loja,'GoghosLoja']]){const ctx={GoghosPlacar:{},GoghosPacotes:{}};ctx.globalThis=ctx;vm.runInNewContext(src,ctx);assert.equal(ctx[name].abrir(),null);assert.equal(ctx[name].aberta(),false);}
 for(const src of [rank,loja])assert(src.includes("const calmo=()=>!!prefs().reducedMotion||!!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;"),'segue a preferência de movimento reduzido');
 for(const s of ['rank-podio','rank-lista','rank-eu','rank-lapis','rank-tier','rank-coroa',"setAttribute('role','dialog')","setAttribute('aria-modal','true')"])assert(rank.includes(s),'rank: '+s);
 for(const s of ['loja-vitrine','loja-chances','loja-colecao','abre-pacote','abre-carta','abre-flash','abre-confete',"setAttribute('role','dialog')","setAttribute('aria-modal','true')"])assert(loja.includes(s),'loja: '+s);
 // Fonte do jogo e movimento reduzido nas duas telas.
 for(const [css,n] of [[rcss,'rank'],[lcss,'loja']]){
  assert(css.includes("'German Beauty'"),n+': fonte do jogo');
  assert(css.includes('.'+n+'.calmo,.'+n+'.calmo *{animation:none!important;transition:none!important}'),n+': movimento reduzido desliga as animações');
  assert(!/font:[^;}]*(system-ui|Arial|Segoe)/.test(css),n+': sem fonte de sistema');
 }
 // Atalhos na tela de modos e a página própria dos Boosters.
 assert(modos.includes('GoghosLoja')&&modos.includes('GoghosRank'),'atalhos para a Loja e o Ranking');
 for(const f of ['js/ui/placar.js','js/ui/pacotes-modelo.js','js/ui/rank.js','js/ui/loja.js','css/rank.css','css/loja.css'])assert(arena.includes(f),'arena carrega '+f);
 assert(host.includes('js/ui/loja.js')&&host.includes('css/loja.css'));
 assert(!/href="batalha\.html"/.test(host),'pacotes.html aponta para arena-batalha.html no projeto');
 assert(!fs.existsSync(path.join(__dirname,'..','js/ui/pacotes.js'))&&!fs.existsSync(path.join(__dirname,'..','css/pacotes.css')),'a tela antiga saiu');
}
console.log('PASS telas: Ranking com pódio, lista e apelido; Loja com vitrine, chances, coleção e abertura animada.');
})().catch(e=>{console.error(e);process.exit(1);});
