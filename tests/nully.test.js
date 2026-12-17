// v0.99.5: Corte Preciso do Nully pela referência do autor (efeitos do Nully): rola o d6; de 1 a 5, 50 × o dado; com 6, executa.
// O efeito novo (js/penxy/nully-efeitos.js) entra no lugar da katana antiga, com os patches da arena (arte SVG, signal e pausa).
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const M=require('../js/penxy/battle.js');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const idx=n=>M.roster.indexOf(n);

// Regra no combate: o dado do jogo (katana.face) decide o dano, igual ao que o efeito mostra.
assert.deepEqual([1,2,3,4,5].map(M.katanaDamage),[50,100,150,200,250]);
function strike(face,target='Petra',hp=1000){
 const s=M.create(false);assert(M.start(s,0,{blue:['Nully','Sam','Mike','Chama'].map(idx),red:['Daztirry','Zuri','Unicorn',target].map(idx)}));
 for(const c of s.cards)c.status=[];
 const n=s.cards.find(c=>c.name==='Nully'),t=s.cards.find(c=>c.name===target);let g=0;while(M.current(s)!==n&&g++<20)M.pass(s,g);
 assert.equal(M.current(s),n);t.hp=t.maxHp=hp;
 const r=M.attack(s,n.id,t.id,50,'bot',{face,recipient:t.id,brutal:face===6});
 return {s,r,t};
}
for(let face=1;face<=5;face++){const {r,t,s}=strike(face);assert.equal(r.damage,50*face,'dado '+face);assert.equal(t.hp,1000-50*face);
 assert(s.events.some(e=>e.text==='Nully tirou '+face+' no d6.'));}
{const {r,t}=strike(6);assert.equal(r.defeated,true,'6 executa');assert.equal(t.hp,0);}
{const {r,t}=strike(5,'Petra',200);assert.equal(r.defeated,true,'250 derruba quem tem menos');assert.equal(t.hp,0);}
// Zeneerian é imune: o corte não rola o dado da katana.
assert.equal(M.prepareKatana({cards:[]},{skill:'katana'},{skill:'immune'}),null);

// Descrição da carta com a regra nova.
assert.equal(M.deck[idx('Nully')].description,'Rola o d6: de 1 a 5, o corte causa 50 × o dado (50, 100, 150, 200 ou 250 de dano). Com 6, executa o alvo.');

// O efeito novo carrega na arena no lugar da katana antiga, com a regra igual à do jogo e os patches da arena.
const html=read('arena-batalha.html'),fx=read('js/penxy/nully-efeitos.js'),ui=read('js/penxy/interface.js');
assert(html.includes('<script src="js/penxy/nully-efeitos.js?v=0.99.6"></script>')&&!html.includes('js/penxy/katana.js'),'nully-efeitos.js no lugar de katana.js');
assert(/Nu\.regra = \{ execucao: \[6\], dano: function \(n\) \{ return 50 \* n; \} \};/.test(fx),'regra do efeito: 6 executa, 50 × o dado');
assert(/function arteDe\(card\)/.test(fx)&&/\.original-card image:not\(\.card-health image\)/.test(fx),'patch: arte das cartas SVG da arena');
assert(/const a = arteDe\(card\), img = a\.img, r = \(a\.el \|\| card\)\.getBoundingClientRect\(\)/.test(fx));
assert(/img = tem \? arteDe\(nu\)\.img : null/.test(fx),'cut-in e rastros com a arte da carta do Nully');
assert(/function rodar\(FIM, evs, desenhar, limpar, calmo, ctl\)/.test(fx)&&/ctl\.signal && ctl\.signal\.aborted/.test(fx)&&/ctl\.pausado\(\)\) \{ ult = agora;/.test(fx),'patch: signal, encerrar e pausa');
assert(/return rodar\(FIM, ev, desenhar, limpar, calmo, op\)/.test(fx));
assert(/if \(P\.r > FIM \+ 6000\) \{ termina\(\); return; \}/.test(fx),'trava de segurança: o golpe nunca segura a partida');
assert(/carregaArtes\(\[nully, alvo\]\)/.test(fx),'a arte é carregada antes do golpe');
assert(/Efeitos\.katana = function \(alvo, op\)/.test(fx),'a chamada antiga continua existindo');
// A arena chama Efeitos.prepararSom() ao começar a série; o katana.js antigo o definia, o arquivo novo precisa manter.
assert(/Efeitos\.prepararSom = function \(\) \{ try \{ audio\(0\.8\); \}/.test(fx)&&/window\.Efeitos\?\.prepararSom\(\)/.test(ui),'Efeitos.prepararSom continua existindo');
// Na arena: o dado do jogo vai para o efeito, o dano vem do ensaio, e a execução dispensa a queda comum.
assert(/\['switch','stone','fish','heal','katana'(,'shark')?(,'combo','fire')?(,'kick','sleep')?(,'vodu')?\]\.includes\(actor\.skill\)\?rehearse\(/.test(ui),'ensaio do corte');
assert(/'heal','katana'(,'shark')?\]\.includes\(actor\.skill\)\|\|/.test(ui),'o número de dano é o do efeito');
assert(/await Efeitos\.nully\.corte\(source,katana\?cardElement\(katana\.recipient\)\|\|target:target,\{\.\.\.effectOptions\(signal\),resultado:face\|\|1,dado:!!face,/.test(ui));
assert(/dano:face&&!(executes|nullyExecution)&&planned\?\.damage>0\?planned\.damage:null/.test(ui)&&/restaurar:!nullyExecution,onImpacto:impact\}\);/.test(ui));
assert(/else if\(nullyExecution\)\{/.test(ui),'sem a queda comum depois da execução');
assert(!/window\.Efeitos\.katana\(/.test(ui),'a arena não usa mais a katana antiga');
console.log('PASS Nully: Corte Preciso com 50 × o dado de 1 a 5 e execução no 6, efeito novo na arena (dado do jogo, dano do ensaio, arte SVG, pausa e cancelamento).');
