// v0.80.0: efeitos do DD-X (Fish e Cardume), da Elish (Def ou Atk?) e do Mike v0.4.0 carregados e ligados na arena.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const html=read('arena-batalha.html'),ui=read('js/penxy/interface.js');
for(const f of ['js/penxy/fx_mike.js?v=0.80.0','js/penxy/ddx-efeitos.js?v=1.10.0','js/penxy/efeito-elysh.js?v=0.80.0','css/fx_mike.css?v=0.80.0'])assert(html.includes(f),f+' carregado');
assert(html.indexOf('ddx-efeitos.js')<html.indexOf('interface.js')&&html.indexOf('efeito-elysh.js')<html.indexOf('interface.js'));
// Mike v0.4.0, com a mira na moldura pintada da carta.
const mike=read('js/penxy/fx_mike.js');assert.match(mike,/VERSION = '0\.4\.0'/);assert(mike.includes('m.frame ? {'));
// DD-X: mira na moldura, dano real por golpe e aviso de impacto; Elish: cancelamento/pausa da arena e moldura.
// v1.10.0: o ddx-efeitos.js do autor substitui o ddx-fx.js, com a arte das cartas SVG, o dano real de cada peixada e os avisos de impacto.
const ddx=read('js/penxy/ddx-efeitos.js');assert(ddx.includes('function arteDe(card)')&&ddx.includes('Array.isArray(o.damages)')&&ddx.includes('o.onImpact()')&&ddx.includes('o.onHit(g.golpe - 1)'));
const elysh=read('js/penxy/efeito-elysh.js');assert(elysh.includes('op.signal?.aborted || op.encerrar?.()')&&elysh.includes('op.pausado?.()')&&elysh.includes('function caixa(el)')&&elysh.includes("op.numero !== false"));
// Interface: Fish no ataque, Cardume na habilidade, Lazer Gun no ataque da Elish e cura com o valor real.
assert(ui.includes('DdxFX.attack(source,target,{hits:damages?.length||actor.hits,damages')&&ui.includes('DdxFX.cardume(cardElement(actor.id)'));
assert(ui.includes("Efeitos.elysh(source,target,{...effectOptions(signal),modo:'atk'")&&ui.includes("modo:'cura',valor"));
// v0.99.5: o Corte Preciso do Nully ('katana') entrou na mesma lista de ensaio.
// v0.99.6: o Metal Shark do Endrik ('shark') também.
assert(/'switch','stone','fish','heal','katana','shark'(,'combo','fire')?(,'kick','sleep')?(,'vodu')?\]\.includes\(actor\.skill\)\?rehearse\(/.test(ui),'Fish e Lazer Gun ensaiam o dano real');
assert(ui.includes('window.DdxFX?.clear()'),'Cancelar a partida limpa os peixes');
assert(ui.includes('GoghosFx.sound={get enabled()'),'Som do Mike segue a arena');
// v0.99.12: cada golpe da série tem a própria defesa; os efeitos mostram o dano real de cada um (esquiva/Parry = sem número).
const seriesDamages=new Function(ui.match(/function seriesDamages\(series,id\)\{[\s\S]*?\n\}/)[0]+';return seriesDamages;')();
const serie={strikes:[{recipient:'r',damage:70},{recipient:'r',damage:0,dodged:true},{recipient:'r',damage:70},{recipient:'z',damage:56}]};
assert.deepEqual(seriesDamages(serie,'r'),[70,null,70,null]);assert.equal(seriesDamages(null,'r'),undefined);
// Retrato do jogador: sem os números antigos impressos na imagem. v0.94.0: em vez da carta viva, a arte do personagem
// (recorte ou a janela da arte da carta virgem); os valores atuais ficam no painel (vida, dano e velocidade).
assert(ui.includes('function heroArt(c)')&&!ui.includes("portrait.classList.toggle('live-card'"));
console.log('PASS v0.80.0: Mike v0.4.0, DD-X (Fish e Cardume com dano real) e Elish (Lazer Gun e cura) ligados à arena; retrato sem os números impressos.');
