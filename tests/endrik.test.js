// v0.99.6: efeitos do Endrik pela referência do autor (js/penxy/endrik-efeitos.js): Metal Shark no ataque (250), Devorador ao
// cair (o tubarão devora quem o derrotou com 1 ou 2 no d6) e a barbatana circulando em volta da carta enquanto ele está vivo.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const M=require('../js/penxy/battle.js');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const idx=n=>M.roster.indexOf(n);

// Carta: os números impressos e a regra do material do autor.
const card=M.deck[idx('Endrik')];
assert.deepEqual([card.maxHp,card.baseAtk,card.hits,card.attackName,card.title,card.role,card.skill],[160,250,1,'Metal Shark','Devorador','Destroyer','shark']);
assert.equal(card.description,'Ao cair, o tubarão elimina quem derrotou Endrik se o dado mostrar 1 ou 2.');

// Devorador no combate: o motor entrega à arena o dado, quem derrotou o Endrik e se foi devorado.
function fall(face,killer='Petra'){
 const s=M.create(false);assert(M.start(s,0,{blue:['Endrik','Sam','Elish','Zuri'].map(idx),red:[killer,'Mike','DD-X','Unicorn'].map(idx)}));
 for(const c of s.cards)c.status=[];
 const e=s.cards.find(c=>c.name==='Endrik'),k=s.cards.find(c=>c.name===killer);
 s.cursor=s.order.indexOf(k.id);s.blockedTurn='';e.hp=1;
 const random=Math.random;Math.random=()=>(face-.5)/6;
 try{return {s,e,k,move:M.resolveHits(s,()=>M.attack(s,k.id,e.id,10,'bot'))};}finally{Math.random=random;}
}
for(const face of [1,2]){
 const {s,e,k,move}=fall(face);
 assert.equal(e.hp,0);assert.equal(k.hp,0,'com '+face+', o tubarão devora');
 assert.deepEqual(move.sharks,[{endrik:e.id,killer:k.id,face,attempt:true,devoured:true,damage:0}]);
 assert(s.events.some(x=>x.text==='Endrik tirou '+face+' no d6.'));
}
for(const face of [3,4,5,6]){
 const {e,k,move}=fall(face);
 assert.equal(e.hp,0);assert(k.hp>0,'com '+face+', o oponente escapa');
 assert.deepEqual(move.sharks,[{endrik:e.id,killer:k.id,face,attempt:false,devoured:false,damage:0}]);
}
// Sem Endrik caindo, o coletor não traz nenhum Devorador.
{const s=M.create(false);assert(M.start(s,0,{blue:['Endrik','Sam','Elish','Zuri'].map(idx),red:['Petra','Mike','DD-X','Unicorn'].map(idx)}));
 const move=M.resolveHits(s,()=>M.attack(s,s.cards.find(c=>c.name==='Sam').id,s.cards.find(c=>c.name==='Mike').id,10,'bot'));
 assert.deepEqual(move.sharks,[],'o coletor começa vazio');}
// Zeneerian (imune) não é devorado: a regra do motor só rola o dado contra quem não é imune.
assert(/victim\.skill==='shark'&&source\?\.hp&&source\.team!==victim\.team&&source\.skill!=='immune'\)\{/.test(read('js/penxy/battle.js')));

// O efeito do autor com os patches da arena.
const html=read('arena-batalha.html'),fx=read('js/penxy/endrik-efeitos.js'),ui=read('js/penxy/interface.js');
assert(html.includes('<script src="js/penxy/endrik-efeitos.js?v=1.0.0"></script>'),'endrik-efeitos.js na arena');
assert(/En\.regra = \{ devora: \[1, 2\] \};/.test(fx),'regra do efeito igual à do jogo: 1 ou 2 devora');
assert(/op = opcoes\(Object\.assign\(\{ dano: 250 \}, op\)\)/.test(fx),'a mordida mostra 250 por padrão, como o ataque da carta');
assert(/function arteDe\(card\)/.test(fx)&&/\.original-card image:not\(\.card-health image\)/.test(fx),'patch: arte das cartas SVG');
assert(/const a = arteDe\(card\), img = a\.img, r = \(a\.el \|\| card\)\.getBoundingClientRect\(\)/.test(fx));
assert.equal((fx.match(/img = arteDe\(end\)\.img/g)||[]).length,2,'cut-in do ataque e do Devorador com a arte da carta');
assert(/function rodar\(FIM, evs, desenhar, limpar, calmo, ctl\)/.test(fx)&&/ctl\.signal && ctl\.signal\.aborted/.test(fx)&&/ctl\.pausado\(\)\) \{ ult = agora;/.test(fx),'patch: signal, encerrar e pausa');
assert(/if \(P\.r > FIM \+ 6000\) \{ termina\(\); return; \}/.test(fx),'trava de segurança');
assert.equal((fx.match(/return rodar\(FIM, ev, desenhar, limpar, calmo, op\)/g)||[]).length,2);
assert.equal((fx.match(/carregaArtes\(\[end, (alvo|assassino)\]\)/g)||[]).length,2,'a arte é carregada antes do golpe');

// Na arena: Metal Shark com o dano do ensaio, Devorador depois do golpe e aura enquanto ele está vivo.
assert(/'heal','katana','shark'(,'combo','fire')?(,'kick','sleep')?(,'vodu')?\]\.includes\(actor\.skill\)\?rehearse\(/.test(ui),'ensaio do Metal Shark');
assert(/'heal','katana','shark'\]\.includes\(actor\.skill\)\|\|/.test(ui),'o número da mordida é o do efeito');
assert(ui.includes("await Efeitos.endrik.ataque(source,target,{...effectOptions(signal),dano:planned&&planned.damage>0?planned.damage:null,onImpacto:impact});"));
assert(ui.includes('move.deferSharks=true;')&&ui.includes('const sharkShown=await presentSharks(finalMove,signal);')&&ui.includes('if(!move.deferSharks)await presentSharks(move,signal);'));
assert(ui.includes('await Efeitos.endrik.devorador(card,killer,{...effectOptions(signal),resultado:shark.face,restaurar:false,manterAlvo:!shark.devoured});'),'o dado do jogo vai para o dado 3D (o Tank que resiste fica em campo)');
assert(ui.includes("else if(sharkShown.includes(targetId)){"),'sem a queda comum depois do Devorador');
assert(ui.includes('move?.sharks?.length||'),'o Devorador fora do ataque também é mostrado');
assert(ui.includes('const host=ArenaCardEffects.artHost(cardElement(c.id));')&&ui.includes('Efeitos.endrik.aura(host,true)')&&ui.includes('syncEndrikAuras();'));
assert(ui.includes('function cancelTimers(){clearGuitars();clearGods();clearEndrikAuras();'),'a aura sai ao recomeçar');
console.log('PASS Endrik: Metal Shark (250, dano do ensaio), Devorador (1 ou 2 devora, dado do jogo no efeito) e aura da barbatana na arena.');
