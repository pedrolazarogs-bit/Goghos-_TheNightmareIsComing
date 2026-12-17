// v1.10.1 (pedido do autor): "Aumente a contagem para +2 turnos para todos os apoios."
//  · A carga das cartas de apoio do deck sobe 2 turnos corridos em todas as raridades: Comum 3 → 5, Rara 5 → 7,
//    Épica 7 → 9 e Lendária 10 → 12. O resto da regra não muda (carrega 1 por turno corrido, não zera entre as rodadas,
//    recomeça do zero depois de usada, Lendária 1 vez por partida, carga parada com 3 ou menos em campo).
//  · O intervalo entre dois apoios da mesma mão (SUPPORT_INTERVAL) não é a contagem da carta e continua igual.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const plain=v=>JSON.parse(JSON.stringify(v));
const M=require('../js/penxy/battle.js'),S=require('../js/lab/supports.js');
const ANTES={comum:3,raro:5,epico:7,lendario:10};

// ---------- Motor: +2 em todas as raridades ----------
{
 assert.deepEqual(plain(M.SUPPORT_CHARGE),{comum:5,raro:7,epico:9,lendario:12});
 for(const [r,n] of Object.entries(ANTES))assert.equal(M.SUPPORT_CHARGE[r],n+2,r+': +2 turnos');
 const cartas=(S.supportCards||S).filter(c=>c.effect&&c.card&&c.rarity);
 assert(cartas.length>=8,'cartas de apoio jogáveis');
 for(const c of cartas)assert.equal(M.chargeNeed(c.id),ANTES[c.rarity]+2,c.name+' ('+c.rarity+') carrega em '+(ANTES[c.rarity]+2));
}

// ---------- Partida: a carta nasce com a contagem nova e carrega 1 por turno corrido ----------
{
 const deck=['bandeide','escudo-volatil','papakill'];
 const s=M.create(true);
 assert(M.start(s,1000,{blue:[0,1,2,3],red:[4,5,7,8],player:'blue-0',apoiosPorEquipe:{blue:deck,red:['na-moleira','brisa']},apoiosLiberados:{human:deck}}));
 assert.deepEqual(plain(s.supports.blue.map(x=>[x.id,x.charge,x.need])),[['bandeide',0,5],['escudo-volatil',0,7],['papakill',0,12]]);
 const vez=()=>{const me=M.player(s);s.cursor=s.order.indexOf(me.id);s.turnNumber+=10;s.blockedTurn='';me.hp=100;return me;};
 let me=vez();
 assert.equal(M.supportReason(s,0,me.id),'Carregando: faltam 5 turnos corridos.');
 assert.equal(M.supportReason(s,1,me.id),'Carregando: faltam 7 turnos corridos.');
 assert.equal(M.supportReason(s,2,me.id),'Carregando: faltam 12 turnos corridos.');
 const corre=n=>{for(let i=0;i<n;i++){s.blockedTurn='';assert(M.pass(s,2000+s.turnNumber+i),'turno corrido');}};
 corre(4);
 assert.deepEqual(plain(s.supports.blue.map(x=>x.charge)),[4,4,4],'4 turnos: ainda falta 1 para a Comum');
 assert(!s.events.some(e=>/^Bandeide carregou/.test(e.text)),'com 4 turnos a Comum ainda não carregou');
 me=vez();assert.equal(M.supportReason(s,0,me.id),'Carregando: falta 1 turno corrido.');
 corre(1);
 assert.deepEqual(plain(s.supports.blue.map(x=>x.charge)),[5,5,5]);
 assert(s.events.some(e=>e.text==='Bandeide carregou: pronta para usar (equipe azul).'),'a Comum carrega no 5º turno corrido');
 me=vez();
 assert.equal(M.supportReason(s,0,me.id),'');
 assert.equal(M.supportReason(s,1,me.id),'Carregando: faltam 2 turnos corridos.');
 assert.equal(M.supportReason(s,2,me.id),'Carregando: faltam 7 turnos corridos.');
 assert(M.activateSupport(s,0,me.id,5000),'Bandeide usada');
 assert.equal(M.supportReason(s,0,me.id),'Carregando: faltam 5 turnos corridos.','usada, recomeça do zero com a contagem nova');
}

// ---------- Textos do jogo ----------
{
 const deck=read('js/ui/deck.js');
 assert(deck.includes('Comum 5, Rara 7, Épica 9, Lendária 12 (1 vez por partida)'),'regra do deck na tela DECK');
 assert(deck.includes("'Carrega em 12 turnos corridos · 1 vez por partida.'"),'ficha da Lendária');
 assert(deck.includes("({comum:5,raro:7,epico:9}[c.rarity]||5)"),'ficha das outras raridades');
 assert(!/Comum 3, Rara 5|comum:3,raro:5/.test(deck),'sem a contagem antiga no DECK');
 const dica=read('js/ui/recarregamento.js');
 assert(dica.includes('Comum carrega em 5 turnos corridos, Rara em 7, Épica em 9 e Lendária em 12 (1 vez por partida).'));
 assert(!dica.includes('Comum carrega em 3 turnos'),'sem a dica antiga');
 assert(!read('js/penxy/battle.js').includes('{comum:3,raro:5,epico:7,lendario:10}'),'sem a tabela antiga no motor');
}

// ---------- Versão e chaves de cache ----------
{
 assert.match(read('js/config.js'),/version:'1\.(1\d|[2-9]\d)\.\d+'/);
 assert.match(JSON.parse(read('package.json')).version,/^1\.(10\.([1-9]|\d{2,})|(1[1-9]|[2-9]\d)\.\d+)$/);
 const arena=read('arena-batalha.html'),menu=read('index.html');
 for(const f of ['js/penxy/battle.js?v=1.11.0','js/ui/recarregamento.js?v=1.11.0'])assert(arena.includes(f),f);
 assert(menu.includes('js/ui/deck.js?v=1.11.0'),'deck.js?v=1.11.0');
}
console.log('PASS v1.10.1: +2 turnos na carga de todos os apoios (Comum 5, Rara 7, Épica 9, Lendária 12) no motor, na partida, no DECK e na dica de carregamento.');
