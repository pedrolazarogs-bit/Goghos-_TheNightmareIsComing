// v0.72.0: efeitos do Sheriff verde (I Magnum, Duelista, eliminação) e do Dashow Only × WOHS (Heart Attack, aura de troca) integrados.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const html=read('arena-batalha.html'),ui=read('js/penxy/interface.js');
// Os dois arquivos estão na arena, com os ganchos de cancelamento, pausa e moldura real da carta.
for(const [file,api] of [['sheriff-fx.js',['magnum','duelista','eliminadoPeloSheriff']],['dashow-fx.js',['lazerDescharge','regeneracao','trocaDashow','heartAttack','trocaDisponivel','acelerar']]]){
 const src=read('js/penxy/'+file);
 assert(html.includes('js/penxy/'+file+'?v=0.72.0'),file+' carregado na arena');
 for(const name of api)assert(src.includes('Efeitos.'+name+' = '),file+' exporta '+name);
 assert(src.includes('op.signal?.aborted || op.encerrar?.()')&&src.includes('op.pausado?.()'),file+' respeita cancelamento e pausa');
 assert(src.includes('function caixa(el)')&&src.includes('GoghosCardShape.bounds'),file+' mira a moldura pintada da carta');
}
assert(html.indexOf('sheriff-fx.js')<html.indexOf('js/penxy/interface.js'),'Efeitos carregados antes da interface');
// O resultado mostrado vem do jogo: o efeito não decide sozinho quem cai.
const sh=read('js/penxy/sheriff-fx.js');
assert(sh.includes("elimina = valor <= 3 && op.eliminado !== false"),'Magnum respeita op.eliminado (Retaguarda, imunidade)');
assert(sh.includes("morre = !acertou && op.eliminado !== false"),'Duelista respeita op.eliminado');
const ds=read('js/penxy/dashow-fx.js');
assert(ds.includes('GoghosCardShape.POLY')&&ds.includes('GoghosCardShape.behind(g, carta)'),'Aura de troca segue a moldura e fica atrás das cartas da frente');
// A interface ensaia o ataque e passa o resultado real aos efeitos.
for(const needle of ['function rehearse(run)','Efeitos.magnum(source,target','eliminado:!!planned.magnum?.eliminou','Efeitos.duelista(target,source',
 'eliminado:!!planned?.attackerDefeated','Efeitos.heartAttack(source,target','fatal:!!planned?.defeated','Efeitos.trocaDisponivel(card',
 "const form=c.secondForm?'wohs':'dashow'","button.dataset.personagem=form","entra:toSecond?'wohs':'dashow'","else if(defense.kind==='duel')continue",'stopSwitchAura()'])
 assert(ui.includes(needle),'interface: '+needle);
// Chute e Cardume contra o Sheriff também mostram o Duelista antes do golpe.
assert(ui.includes("['kick','fish'].includes(choice.action)")&&ui.includes('M.useSkill(copy,actor.id,choice.action,choice.target,now(),actor.controller,undefined,duel)'));
// Carta e estrela do Sheriff; nome do ataque troca para Heart Attack com o WOHS em campo.
assert(read('js/penxy/ability-icons.js').includes("duel:'sheriff-verde'"));
assert(read('js/penxy/art.js').includes('function setAttackName(element,attackName)'));
assert(ui.includes("c.secondForm?'Heart Attack':ArenaArt.printedAttack(c)"));
// Seleção com 31 personagens: faixas de 114 px, 11 por fileira (v0.95.0).
assert(read('css/selecao.css').includes('.sel-grid>.sel-pick{flex:0 0 114px}'));
console.log('PASS efeitos v0.72.0: Sheriff (I Magnum, Duelista) e Dashow × WOHS (Heart Attack, aura de troca) integrados com o resultado real do jogo.');
