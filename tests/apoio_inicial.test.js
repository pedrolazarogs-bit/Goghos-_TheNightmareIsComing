// v0.97.0: apoio inicial escolhido na seleção. Quem joga leva a carta pronta na mão de apoios da sua equipe; o apoio de
// cada bot (Na Moleira ou Escudo Volátil) já entra armado no próprio personagem. Só valem apoios que funcionam e têm carta.
const assert=require('node:assert/strict');
// v0.99.13: só os apoios desbloqueados na coleção valem como inicial de quem joga; o perfil deste teste já tem a Papakill.
// v1.0.0: o perfil traz a versão dos dados (sem ela, o reset único da v1.0.0 zera a coleção antes da partida); a conta nova
// começa só com Bandeide e Na Moleira, então este perfil já desbloqueou a Papakill e o Escudo Volátil.
const store={'goghos.sanctuary.v1':JSON.stringify({dataVersion:1,reset:'v1.0.0',ownedSupports:['papakill','escudo-volatil']})};
globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];}};
const M=require('../js/penxy/battle.js');
const lineup={blue:[0,1,2,3],red:[4,5,7,8]};
const start=choice=>{const s=M.create(true);assert(M.start(s,1000,{...lineup,player:'blue-2',...choice}),'série iniciada');return s;};
const texts=s=>s.events.filter(e=>e.type==='apoio inicial').map(e=>e.text);

// Os apoios aceitos são os quatro que funcionam na batalha (com carta).
// v0.99.13: os apoios novos da loja (Brisa, Sortudo, Uma Mãozinha, Última Chance e Recruta) também funcionam e podem ser o inicial.
assert.deepEqual(M.STARTING_EFFECTS,['heal','boost','guard','execute','brisa','lucky','copy-life','last-chance','recruit']);
for(const id of ['bandeide','na-moleira','escudo-volatil','papakill','brisa','sortudo','uma-maozinha','ultima-chance','recruta'])assert.equal(M.startingSupportCard(id)?.id,id,id);
for(const id of ['mascara','inexistente',undefined])assert.equal(M.startingSupportCard(id),null,String(id));

// Apoio ainda bloqueado na coleção (Brisa): quem joga não o recebe.
{const s=start({apoios:{'blue-2':'brisa'}});assert.deepEqual(s.supports.blue,[null,null,null]);assert.deepEqual(texts(s),[]);}
// Sem apoios vindos da seleção, nada muda (lista antiga e testes de efeitos).
{
 const s=start({});
 assert.deepEqual(s.supports,{blue:[null,null,null],red:[null,null,null]});
 assert.deepEqual(s.supportEffects,[]);
 assert.deepEqual(texts(s),[]);
}
// 1 jogador: a carta dele na mão da equipe azul; os bots com Na Moleira ou Escudo Volátil armados; o resto é ignorado.
{
 const s=start({apoios:{'blue-2':'papakill','blue-0':'escudo-volatil','blue-1':'brisa','red-1':'na-moleira','red-2':'bandeide','red-3':'escudo-volatil'}});
 assert.deepEqual(s.supports.blue[0],{id:'papakill',instanceId:'inicial-blue-2',status:'ready',targetId:null,starting:true});
 assert.deepEqual(s.supports.blue.slice(1),[null,null]);
 assert.deepEqual(s.supports.red,[null,null,null],'os bots não usam a mão de apoios');
 assert.deepEqual(s.supportEffects.map(e=>[e.targetId,e.id,e.status]),[['blue-0','escudo-volatil','armed'],['red-1','na-moleira','armed'],['red-3','escudo-volatil','armed']]);
 assert.deepEqual(M.activeSupports(s,'red-1').map(c=>c.name),['Na Moleira'],'a carta do bot mostra o apoio ativo');
 assert.deepEqual(M.activeSupports(s,'blue-0').map(c=>c.name),['Escudo Volátil']);
 assert.deepEqual(M.activeSupports(s,'red-2'),[],'Bandeide do bot não age sozinha: ignorada');
 const log=texts(s);
 assert.equal(log.length,4);
 assert(log.some(t=>/^Papakill: escolhido por .+ na seleção, já está na mão de apoios\.$/.test(t)),log.join(' | '));
 assert(log.some(t=>/\(bot\) começa com Na Moleira armado: \+50 de dano no próximo ataque\./.test(t)));
 assert(log.some(t=>/\(bot\) começa com Escudo Volátil armado: bloqueia até 80 no próximo ataque recebido\./.test(t)));
 // O Escudo Volátil do bot bloqueia 80 no primeiro ataque que ele recebe e depois se gasta.
 const victim=s.cards.find(c=>c.id==='red-3'),attacker=s.cards.find(c=>c.id==='blue-1');
 const first=M.resolveDamage(s,{...attacker,atk:200},{...victim,hp:9999});
 assert.equal(first.blocked,80);assert.equal(first.damage,120);
 assert.equal(M.resolveDamage(s,{...attacker,atk:200},{...victim,hp:9999}).blocked,0,'uma vez só');
 // A Na Moleira do bot soma 50 no próximo ataque dele.
 const bot=s.cards.find(c=>c.id==='red-1');
 assert.equal(M.attackPower(s,bot),bot.atk+50);
}
// 2 jogadores na mesma equipe: as duas cartas na mão azul.
{
 const s=start({player2:'blue-1',apoios:{'blue-2':'bandeide','blue-1':'na-moleira'}});
 assert.deepEqual(s.supports.blue.map(x=>x&&x.id),['na-moleira','bandeide',null]);
 assert(texts(s).every(t=>/escolhido por Jogador [12] \(/.test(t)),texts(s).join(' | '));
}
// 2 jogadores em equipes separadas: cada carta na mão da própria equipe.
{
 const s=start({player2:'red-2',apoios:{'blue-2':'escudo-volatil','red-2':'papakill'}});
 assert.equal(s.supports.blue[0].id,'escudo-volatil');assert.equal(s.supports.red[0].id,'papakill');
 assert(texts(s).some(t=>/da equipe vermelha\.$/.test(t))&&texts(s).some(t=>/da equipe azul\.$/.test(t)));
}
// A carta inicial é usada como qualquer outra da mão: Escudo Volátil no próprio personagem na vez da equipe azul.
{
 const s=start({apoios:{'blue-2':'escudo-volatil'}});
 const owner=M.player(s);
 for(let i=0;i<40&&M.current(s).team!=='blue';i++)M.pass(s,M.current(s).id,1000+i);
 assert.equal(M.current(s).team,'blue','vez da equipe azul');
 assert.equal(M.supportReason(s,0,owner.id),'','a carta inicial pode ser usada');
 assert(M.activateSupport(s,0,owner.id,2000),'apoio inicial ativado');
 assert.equal(s.supports.blue[0].status,'armed');assert.equal(s.supports.blue[0].targetId,owner.id);
 assert.deepEqual(M.activeSupports(s,owner.id).map(c=>c.name),['Escudo Volátil']);
}
console.log('PASS v0.97.0: apoio inicial da seleção (mão de quem joga, armado nos bots, 2 jogadores, só apoios que funcionam).');
