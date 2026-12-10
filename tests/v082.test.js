// v0.82.0: cenário "Caverna do Trono" — fundo vetorial animado em loop e piso de pedra vulcânica com veios de lava.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const cena=require('../js/penxy/cenario-caverna.js'),css=read('css/cenario-caverna.css'),html=read('arena-batalha.html');
const svg=cena.build();
// Gerador determinístico (sementes fixas): a cena é sempre a mesma.
assert.equal(svg,cena.build());
assert(svg.startsWith('<svg class="cv-scene" viewBox="0 0 1600 500"'));
// Elementos da cena: cascata de lava com escamas em loop, portal, brasas e gotas.
assert(svg.includes('clip-path="url(#cv-lava-clip)"')&&svg.includes('class="cv-flow"')&&svg.includes('url(#cv-portal)'));
assert.equal((svg.match(/class="cv-ember"/g)||[]).length,46);
assert.equal((svg.match(/class="cv-drip"/g)||[]).length,6);
assert(!/NaN|undefined/.test(svg),'sem números inválidos');
// O loop da cascata anda exatamente um período das escamas (46 px).
assert(css.includes('@keyframes cv-flow{to{transform:translateY(46px)}}'));
// Piso coerente: rejunte de lava sobre lajes de pedra, ainda correndo com a animação original do piso.
assert(css.includes('repeating-conic-gradient(#404247 0 25%,#232428 0 50%)')&&css.includes('#ff6a2a 0 3px'));
assert(!/\.floor\{[^}]*animation:none/.test(css));
// Só animações CSS (o movimento reduzido da arena congela tudo); nada de SMIL.
assert(!/<animate/.test(svg));
for(const f of ['css/cenario-caverna.css?v=0.82.1','js/penxy/cenario-caverna.js?v=0.82.1','interface.js?v=0.99.13'])assert(html.includes(f),f);
// v0.82.1: mapa sorteado a cada série entre Cristais e Caverna; "?mapa=" fixa.
assert.deepEqual([...cena.MAPAS],['cristais','caverna']);
assert.equal(cena.escolher(()=>0),'cristais');assert.equal(cena.escolher(()=>0.99),'caverna');
assert.equal(cena.escolher(()=>0.99,'cristais'),'cristais');assert.equal(cena.escolher(()=>0,'caverna'),'caverna');
assert.equal(cena.escolher(()=>0.2,'xyz'),'cristais');
assert(css.includes('body:not(.cenario-caverna) .cv-scene{display:none}'));
assert(read('js/penxy/interface.js').includes('window.GoghosMapas?.sortear();'));
console.log('PASS v0.82.0: cenário Caverna do Trono (fundo animado em loop e piso de lava).');
