// v1.7.5 (pedido do autor): "quando houver apenas 3 personagens no campo inteiro, 3 ou menos, as cartas de apoio não se
// recarregam mais." Conta quem está vivo nas duas equipes. A carga para (as cartas em carga e as que recarregam depois de
// usadas); as já carregadas continuam prontas. Com mais de 3 em campo de novo (Recruta, deus ou rodada seguinte), volta.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const M=require('../js/penxy/battle');
const id=name=>{const i=M.roster.indexOf(name);assert(i>=0,name);return i;};
const lineup={blue:['Mike','Stally','Elish','Zuri'].map(id),red:['Sam','Fonior','Petra','Barn'].map(id),player:'blue-0'};
const slot=(cid,uid,charge,need)=>({id:cid,instanceId:uid,status:'ready',targetId:null,deck:true,charge,need,uses:0});
const texts=s=>s.events.map(e=>e.text||e.message||'').join('\n');
function setup(){
 const s=M.create(true);assert(M.start(s,0,lineup));
 s.supports.blue=[slot('bandeide','b0',0,3),slot('na-moleira','b1',3,3),null];
 s.supports['red-0']=[slot('bandeide','r0',0,3),null,null];
 for(const c of s.cards)c.status=[];
 return s;
}
const kill=(s,...ids)=>{for(const k of ids){const c=s.cards.find(x=>x.id===k);c.hp=0;}};
const alive=s=>s.cards.filter(c=>c.hp>0).length;
function pass(s,t){const a=M.current(s);assert(a&&a.hp>0,'vez de alguém vivo');assert(M.pass(s,t),'passou a vez de '+a.name);}

assert.equal(M.SUPPORT_FREEZE,3);
// Com 4 vivos ainda carrega.
{
 const s=setup();
 kill(s,'blue-2','blue-3','red-2','red-3');
 s.cursor=s.order.indexOf('blue-0');s.blockedTurn='';
 assert.equal(alive(s),4);assert.equal(M.chargeFrozen(s),false);
 pass(s,10);
 assert.equal(s.supports.blue[0].charge,1,'carregou com 4 em campo');
 assert.equal(s.supports['red-0'][0].charge,1);
}
// Com 3 vivos (as duas equipes somadas) a carga para, inclusive a dos bots; o aviso sai uma vez.
{
 const s=setup();
 kill(s,'blue-2','blue-3','red-1','red-2','red-3');
 s.cursor=s.order.indexOf('blue-0');s.blockedTurn='';
 assert.equal(alive(s),3);assert.equal(M.chargeFrozen(s),true);
 for(let k=0;k<4&&s.phase==='active';k++)pass(s,10+k);
 assert.equal(s.phase,'active');
 assert.equal(s.supports.blue[0].charge,0,'sem carga com 3 em campo');
 assert.equal(s.supports['red-0'][0].charge,0,'bot também para');
 const t=texts(s);
 assert.equal(t.split('Só restam 3 personagens em campo: as cartas de apoio param de carregar.').length-1,1,'aviso uma vez');
 // O motivo da carta em carga diz que está parada.
 s.cursor=s.order.indexOf('blue-0');s.blockedTurn='';s.lastSupportTurnByTeam={};
 assert.equal(M.supportReason(s,0,'blue-0'),'Carregando: faltam 3 turnos corridos. Carga parada: 3 personagens ou menos em campo.');
 // A carta já carregada continua pronta para usar.
 const alvo=M.supportTargets(s,1)[0]?.id;
 assert(alvo,'Na Moleira tem alvo');
 assert.equal(M.supportReason(s,1,alvo),'');
 assert(M.activateSupport(s,1,alvo,50),'Na Moleira usada com a carga parada');
 const usada=s.supports.blue[1];
 assert.equal(usada.charge,0,'depois de usada, recomeça do zero');
 const before=usada.charge;
 for(let k=0;k<3&&s.phase==='active';k++)pass(s,60+k);
 assert.equal(usada.charge,before,'e não recarrega enquanto houver 3 ou menos');
 // Um quarto personagem em campo de novo (aqui, voltando à vida): a carga volta de onde parou.
 s.cards.find(c=>c.id==='red-1').hp=100;
 assert.equal(M.chargeFrozen(s),false);
 pass(s,80);
 assert.equal(s.supports.blue[0].charge,1);
 assert.match(texts(s),/4 personagens em campo de novo: as cartas de apoio voltam a carregar\./);
}
// Com 2 e com 1 personagem, o mesmo; o aviso usa o número certo.
{
 const s=setup();
 kill(s,'blue-1','blue-2','blue-3','red-1','red-2','red-3');
 s.cursor=s.order.indexOf('blue-0');s.blockedTurn='';
 assert.equal(alive(s),2);
 pass(s,10);
 assert.equal(s.supports.blue[0].charge,0);
 assert.match(texts(s),/Só restam 2 personagens em campo: as cartas de apoio param de carregar\./);
}
// Na rodada seguinte, com todos de volta, a carga continua (a marca da rodada anterior não vale).
{
 const s=setup();
 kill(s,'blue-2','blue-3','red-1','red-2','red-3');
 s.cursor=s.order.indexOf('blue-0');s.blockedTurn='';
 pass(s,10);
 assert.equal(s.chargeFrozen,s.round);
 s.round++;for(const c of s.cards)c.hp=c.maxHp;
 s.cursor=s.order.indexOf('blue-0');s.blockedTurn='';
 pass(s,20);
 assert.equal(s.supports.blue[0].charge,1);
 assert.doesNotMatch(texts(s),/voltam a carregar/,'sem aviso de volta na rodada nova');
}
// Arena: aviso, classe da mão e selo de pausa.
{
 const ui=read('js/penxy/interface.js'),css=read('css/penxy-hud.css'),html=read('arena-batalha.html');
 for(const f of ["const frozen=!!M.chargeFrozen?.(state);","say('Só restam 3 personagens ou menos em campo: as cartas de apoio param de carregar.')",
  "$('support-hand').classList.toggle('support-frozen',frozen);","button.classList.toggle('support-paused',charging&&frozen);",
  "' · carga parada: 3 personagens ou menos em campo'"])assert(ui.includes(f),f);
 assert(css.includes('#support-hand button.support-paused img{filter:grayscale(.85) brightness(.8)}'));
 for(const f of ['js/penxy/battle.js?v=1.11.0','js/penxy/interface.js?v=1.10.0','css/penxy-hud.css?v=1.7.5'])assert(html.includes(f),f);
 assert(/version:'1\.(7\.[5-9]|[89]\.\d+|[1-9]\d\.\d+)'/.test(read('js/config.js')));
}
console.log('PASS v1.7.5: com 3 personagens ou menos vivos no campo inteiro, as cartas de apoio (jogador e bots) param de carregar; as carregadas continuam usáveis; com mais de 3 de novo, a carga volta.');
