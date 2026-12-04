// v0.86.0: a queimadura do Chama contorna a moldura da carta por igual (camada própria com a silhueta da moldura).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const ce=read('js/penxy/card-effects.js'),css=read('css/penxy-hud.css'),html=read('arena-batalha.html');
assert(ce.includes("burn.className='card-fx-burn'")&&ce.includes('shape.src=silhouette()'));
assert(ce.includes('S.path(g,')&&ce.includes('S.FRAME.h/S.FRAME.w'),'silhueta da moldura na proporção certa');
assert(ce.includes('GoghosCardShape.layoutBox(button)'),'camada posicionada sobre a moldura pintada');
for(const call of ['E.queimar(layer.burn','E.queimar.apagar(layer.burn)','E.queimar.tick(layer.burn','E.queimar.remover(layer.burn)','return layer.burn;'])assert(ce.includes(call),call);
assert(!/queimar[^;]*layer\.art/.test(ce),'a queimadura não usa mais a arte do personagem');
assert(ce.includes('E.desgaste(layer.art'),'o desgaste da Petra continua na arte');
assert(css.includes('.card-fx-burn{position:absolute;pointer-events:none;z-index:2}'));
for(const f of ['card-effects.js?v=0.87.0','penxy-hud.css?v=0.92.1'])assert(html.includes(f),f);
console.log('PASS v0.86.0: queimadura do Chama contornando a moldura por igual.');
