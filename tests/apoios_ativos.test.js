// v0.92.0/v0.92.1: identificação dos apoios ativos no personagem — o ícone da carta de apoio armada (Na Moleira, Escudo Volátil)
// aparece em 3D na lateral visível da carta (azul à direita, vermelho espelhado à esquerda) e some quando o efeito é gasto.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const M=require('../js/penxy/battle.js');
const idx=n=>M.roster.indexOf(n);
let clock=1;
function battle(){
 const s=M.create();
 assert(M.start(s,0,{blue:['Elish','Cavaleiro','Zuri','Endrik'].map(idx),red:['Petra','Sam','DD-X','Unicorn'].map(idx),player:'blue-0'}));
 for(const c of s.cards){c.status=[];c.maxHp=c.hp=5000;if(c.skill==='protect')c.link=null;}
 s.cursor=s.order.indexOf('blue-0');s.blockedTurn='';
 return s;
}
const hand=ids=>ids.map((id,i)=>({id,instanceId:'teste-'+i,status:'ready',targetId:null}));
const names=(s,id)=>M.activeSupports(s,id).map(c=>c.id);

// Sem apoio armado, nada para identificar.
{
 const s=battle();
 assert.equal(typeof M.activeSupports,'function');
 for(const c of s.cards)assert.deepEqual(M.activeSupports(s,c.id),[]);
 // Cartas na mão (prontas) ainda não estão ativas em ninguém.
 s.supports.blue=hand(['na-moleira','escudo-volatil','bandeide']);
 for(const c of s.cards)assert.deepEqual(M.activeSupports(s,c.id),[],'carta pronta na mão não é apoio ativo');
}

// Ativar pela mão (Escudo e Na Moleira valem no personagem do jogador): ficam armados nele e aparecem nele (e só nele).
{
 const s=battle();
 s.supports.blue=hand(['escudo-volatil','bandeide','na-moleira']);
 const elish=s.cards.find(c=>c.id==='blue-0'),cav=s.cards.find(c=>c.name==='Cavaleiro');
 assert(M.activateSupport(s,0,elish.id,clock++),'Escudo Volátil na Elish');
 assert.equal(s.supports.blue[0].status,'armed');
 assert.deepEqual(names(s,elish.id),['escudo-volatil']);
 assert.deepEqual(names(s,cav.id),[],'só no alvo');
 const escudo=M.activeSupports(s,elish.id)[0];
 assert.equal(escudo.name,'Escudo Volátil');
 assert.equal(escudo.icon,'assets/supports-v051/escudo-volatil-icon.png','o ícone da carta (o mesmo da referência, com o -80)');
 assert(fs.existsSync(path.join(root,escudo.icon)),'ícone existe');
 // Bandeide cura na hora: não fica armado, então não ganha identificação.
 s.lastSupportTurnByTeam={};elish.hp=4000;
 assert(M.activateSupport(s,1,elish.id,clock++),'Bandeide');
 assert.equal(s.supports.blue[1].status,'spent');
 assert.deepEqual(names(s,elish.id),['escudo-volatil'],'apoio instantâneo não deixa ícone');
 s.lastSupportTurnByTeam={};
 assert(M.activateSupport(s,2,elish.id,clock++),'Na Moleira na Elish');
 assert.deepEqual(names(s,elish.id),['escudo-volatil','na-moleira'],'os dois apoios ativos aparecem');
 assert.equal(M.activeSupports(s,elish.id)[1].icon,'assets/supports-v051/na-moleira-icon.png');
}

// Dois efeitos diferentes no mesmo personagem: os dois aparecem (Na Moleira e Escudo); o mesmo efeito repetido aparece uma vez.
{
 const s=battle();
 s.supports.blue=[{id:'na-moleira',instanceId:'a',status:'armed',targetId:'blue-0'},{id:'escudo-volatil',instanceId:'b',status:'armed',targetId:'blue-0'},null];
 s.supportEffects=[{id:'escudo-volatil',instanceId:'c',status:'armed',targetId:'blue-0'}];
 assert.deepEqual(names(s,'blue-0'),['na-moleira','escudo-volatil'],'um ícone por efeito');
 // Efeitos que ficaram armados depois de a carta sair da mão (supportEffects) também contam, inclusive no vermelho.
 s.supportEffects.push({id:'escudo-volatil',instanceId:'d',status:'armed',targetId:'red-1'});
 assert.deepEqual(names(s,'red-1'),['escudo-volatil']);
 // Gasto: some.
 s.supports.blue[0].status='spent';
 assert.deepEqual(names(s,'blue-0'),['escudo-volatil']);
}

// Exemplo jogável: o Escudo bloqueia 80 do próximo ataque recebido e o ícone some; a Na Moleira some depois do ataque.
{
 const s=battle();
 const cav=s.cards.find(c=>c.name==='Cavaleiro'),elish=s.cards.find(c=>c.id==='blue-0');
 s.supports.blue=[{id:'escudo-volatil',instanceId:'a',status:'armed',targetId:cav.id},{id:'na-moleira',instanceId:'b',status:'armed',targetId:elish.id},null];
 assert.equal(M.attackPower(s,elish),elish.atk+50,'a carta mostra o ataque com +50');
 const foe=s.cards.find(c=>c.team==='red'&&M.attackTarget(s,elish.id,c.id,'player'));
 assert(foe,'há um oponente para a Elish');
 const real=Math.random;Math.random=()=>0.99;
 try{assert(M.attack(s,elish.id,foe.id,clock++,'player'),'ataque da Elish');}finally{Math.random=real;}
 assert.deepEqual(names(s,elish.id),[],'Na Moleira gasta no ataque: o ícone sai');
 assert.equal(M.attackPower(s,elish),elish.atk);
 assert.deepEqual(names(s,cav.id),['escudo-volatil'],'o Escudo continua até o Cavaleiro ser atacado');
 // Um oponente ataca o Cavaleiro: o Escudo é gasto.
 const atk=s.cards.find(c=>{if(c.team!=='red'||!c.hp||!c.atk)return false;s.cursor=s.order.indexOf(c.id);s.blockedTurn='';return !!M.attackTarget(s,c.id,cav.id,'bot');});
 assert(atk,'um oponente alcança o Cavaleiro');
 s.cursor=s.order.indexOf(atk.id);s.blockedTurn='';
 // Mesmo golpe numa cópia sem o Escudo, para comparar o dano.
 const twin=structuredClone(s);twin.supports.blue[0]=null;
 const hitCav=state=>{const c=state.cards.find(x=>x.id===cav.id),before=c.hp;Math.random=()=>0.99;
  try{assert(M.attack(state,atk.id,cav.id,clock++,'bot',undefined,undefined,undefined,atk.role==='Mago'?1:0),'ataque no Cavaleiro');}finally{Math.random=real;}
  return before-c.hp;};
 const semEscudo=hitCav(twin),comEscudo=hitCav(s);
 assert(comEscudo<semEscudo,'o Escudo reduziu o dano ('+comEscudo+' < '+semEscudo+')');
 assert.equal(s.supports.blue[0].status,'spent');
 assert.deepEqual(names(s,cav.id),[],'Escudo gasto: o ícone sai');
}

// Interface: camada de ícones na carta, lado visível por equipe, retrato, painel e acessibilidade.
const ui=read('js/penxy/interface.js'),css=read('css/penxy-hud.css');
assert(ui.includes('function syncSupportBadges(host,c,side)'));
assert(ui.includes("syncSupportBadges(button,c,team==='blue'?'right':'left');"),'azul à direita, vermelho espelhado à esquerda');
assert(ui.includes("syncSupportBadges(portrait.querySelector('.hero-apoios'),c,'left');"),'retrato do jogador (v0.94.0: ao lado da arte do painel)');
assert(ui.includes("', apoio ativo: '+actives.map(x=>x.name).join(' e ')"),'leitor de tela anuncia o apoio ativo');
assert(!ui.includes("$('card-info')"),'v0.99.3: sem a caixa de descrição ao clicar na carta (o ícone e o leitor de tela mostram o apoio ativo)');
assert(ui.includes('function badgeBox(host)')&&ui.includes('shape?.layoutBox(host)'),'a camada acompanha a moldura da carta');
// v0.92.1: ícone menor (24% da largura da carta, era 34%) e o retrato não empurra mais as camadas do ícone.
assert(css.includes('top:calc(29% + var(--i,0) * 16%);width:24%;'),'ícone menor, empilhamento proporcional');
assert(css.includes('#portrait .support-badge .sb-gem img{position:absolute;inset:0;width:100%;height:100%;animation:none}'),'regras do retrato não pegam o ícone');
const bb=ui.slice(ui.indexOf('function badgeBox(host)'),ui.indexOf('function placeBadges('));
assert(bb.length>0&&!bb.includes('getBoundingClientRect'),'moldura só com medidas de layout (animações não deslocam o ícone)');
assert(ui.includes('new ResizeObserver(')&&ui.includes('badgeResize?.observe(host)'),'a camada acompanha a carta quando ela muda de tamanho');
for(const rule of ['.support-badges{position:absolute','.support-badges[data-side=left] .support-badge{left:11%}','@keyframes sb-entra','@keyframes sb-sai','@keyframes sb-balanca','.combat-card.dead .support-badges{display:none}','body.reduced .sb-gem'])assert(css.includes(rule),rule);
assert(/@media\(prefers-reduced-motion:reduce\)\{\.sb-gem/.test(css),'sem animação para quem reduz movimento');
const arena=read('arena-batalha.html');
for(const f of ['js/penxy/battle.js?v=0.99.13','js/penxy/interface.js?v=0.99.13','css/penxy-hud.css?v=0.99.4'])assert(arena.includes(f),f);
assert(arena.includes('Arena 4×4 · v0.99.13'));
console.log('ok apoios ativos: ícone 3D da carta armada no personagem (Na Moleira e Escudo), um por efeito, some ao gastar; azul à direita e vermelho à esquerda');
