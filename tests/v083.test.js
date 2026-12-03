// v0.83.0/v0.85.0: efeitos do Chama v3 (v3.1 desde a v0.85.0) (estilo mangá) integrados à arena.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const fx=read('js/penxy/chama-fogo.js'),ce=read('js/penxy/card-effects.js'),html=read('arena-batalha.html'),lab=read('laboratorio-chama.html');
assert(fx.includes('Efeitos do CHAMA · v3.1'));
// Ganchos da arena preservados na v3.
assert(fx.includes('function rodar(FIM, evs, desenhar, limpar, calmo, op)'));
assert.equal((fx.match(/return rodar\([^;]*, calmo, op\);/g)||[]).length,2,'ataque e revide com pausa/cancelamento');
assert(fx.includes('op.signal && op.signal.aborted')&&fx.includes('op.pausado && op.pausado()'));
assert.equal((fx.match(/\(op\.arteOrigem \|\| origem\)\.getBoundingClientRect\(\)/g)||[]).length,2,'mede pela arte da carta');
assert.equal((fx.match(/op\.alvoQueima \? op\.alvoQueima\(turnos\) : alvo, \{ turnos: turnos, acumular: op\.acumular !== false/g)||[]).length,2,'queimadura na camada da arena');
assert(fx.includes('Efeitos.queimar.remover = function')&&fx.includes("img = op.imagem || origem.querySelector('img')"));
// Regras impressas: Fire Ball queima 6 turnos e o revide 3.
assert(fx.includes("(op.tipo === 'revide' ? 3 : 6)"));
// A arena passa a arte do Chama para o cut-in.
assert(ce.includes('imagem:chamaFace()')&&ce.includes("card.name==='Chama'"));
for(const f of ['chama-fogo.js?v=0.85.0','card-effects.js?v=0.83.0'])assert(html.includes(f),f);
assert(lab.includes('chama-fogo.js?v=0.85.0'));
console.log('PASS v0.83.0: Chama v3 (Fire Ball com cut-in, Esquentadinho e queimadura) ligado à arena.');
