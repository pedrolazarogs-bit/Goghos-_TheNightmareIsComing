// v1.7.3: o Recruta diz por que não pode ser usado. Antes, sem ninguém para recrutar, a mão só repetia a descrição da carta.
// Causa mais comum: o Recruta só traz personagens da coleção de quem é dono do deck (v1.7.0) que ainda não estão em campo;
// numa conta nova (Mike, Stally e Elish) no Casual, os bots costumam escolher os mesmos três e não sobra ninguém.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const M=require('../js/penxy/battle');
const id=name=>{const i=M.roster.indexOf(name);assert(i>=0,name);return i;};
function turn(s,cid){s.cursor=s.order.indexOf(cid);s.blockedTurn='';assert.equal(M.current(s).id,cid);}
function recruta(s){
 s.supports.blue=[{id:'recruta',instanceId:'deck-blue-0',status:'ready',targetId:null,deck:true,charge:10,need:10,uses:0},null,null];
 turn(s,'blue-0');
}
const iniciais=['Mike','Stally','Elish'].map(id);
// Conta nova no Casual: os três iniciais em campo (com repetição) e nenhum outro na coleção.
{
 const s=M.create(true);
 assert(M.start(s,0,{blue:['Mike','Stally','Elish','Mike'].map(id),red:['Stally','Elish','Mike','Elish'].map(id),player:'blue-0',recrutaveis:{blue:iniciais,red:iniciais}}));
 recruta(s);
 assert.deepEqual(M.supportTargets(s,0),[]);
 assert.equal(M.supportReason(s,0,'blue-0'),'Recruta: todos os 3 personagens da sua coleção (Mike, Stally, Elish) já estão em campo ou banidos. Libere mais personagens para ter quem recrutar.');
 assert.equal(M.activateSupport(s,0,'blue-0',10),null);
 // Com um personagem a mais na coleção, o Recruta funciona e traz esse.
 const t=M.create(true);
 assert(M.start(t,0,{blue:['Mike','Stally','Elish','Mike'].map(id),red:['Stally','Elish','Mike','Elish'].map(id),player:'blue-0',recrutaveis:{blue:[...iniciais,id('Sheriff')]}}));
 recruta(t);
 assert.equal(M.supportReason(t,0,'blue-0'),'');
 assert(M.activateSupport(t,0,'blue-0',10));
 assert.equal(t.cards.find(c=>c.recruited).name,'Sheriff');
}
// Um personagem só na coleção.
{
 const s=M.create(true);
 assert(M.start(s,0,{blue:['Mike','Stally','Elish','Zuri'].map(id),red:['Sam','Fonior','Petra','Barn'].map(id),player:'blue-0',recrutaveis:{blue:[id('Mike')]}}));
 recruta(s);
 assert.match(M.supportReason(s,0,'blue-0'),/^Recruta: o único personagem da sua coleção \(Mike\) já está em campo ou banidos?/);
}
// A equipe já tem um recrutado nesta rodada (por exemplo, pelo Recruta de um bot aliado): o motivo diz isso.
{
 const s=M.create(true);
 assert(M.start(s,0,{blue:['Mike','Stally','Elish','Zuri'].map(id),red:['Sam','Fonior','Petra','Barn'].map(id),player:'blue-0'}));
 recruta(s);
 s.cards.find(c=>c.id==='blue-3').recruited=true;
 assert.equal(M.supportReason(s,0,'blue-0'),'Recruta: sua equipe já recrutou um aliado nesta rodada.');
}
// Os outros motivos continuam na frente (carga e vez).
{
 const s=M.create(true);
 assert(M.start(s,0,{blue:['Mike','Stally','Elish','Zuri'].map(id),red:['Sam','Fonior','Petra','Barn'].map(id),player:'blue-0'}));
 recruta(s);s.supports.blue[0].charge=4;
 assert.equal(M.supportReason(s,0,'blue-0'),'Carregando: faltam 6 turnos corridos.');
}
// Arquivos: versão e chave de cache.
{
 const html=read('arena-batalha.html');
 assert(html.includes('js/penxy/battle.js?v=1.7.3'));
 assert(read('js/config.js').includes("version:'1.7.3'"));
 assert(read('js/penxy/battle.js').includes("if(reason.startsWith('Este apoio precisa')&&card?.effect==='recruit')return recruitReason(s,owner)||card.description;"));
}
console.log('PASS v1.7.3: o Recruta explica por que não pode ser usado (coleção toda em campo, já recrutou na rodada, carga), e funciona com alguém livre na coleção.');
