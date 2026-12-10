// v0.67.0: esquiva do Assassin registrada para a apresentação e os três arquivos de efeitos integrados.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const M=require('../js/penxy/battle.js');
const idx=n=>M.roster.indexOf(n);
// Penxy (9 VEL) contra Sam (3 VEL): vantagem de 6, esquiva automática.
const s=M.create(false);
assert(M.start(s,0,{blue:['Sam','Z-Zus','Elish','Zuri'].map(idx),red:['Penxy','Cavaleiro','Endrik','Petra'].map(idx)}));
const sam=s.cards.find(c=>c.name==='Sam'),penxy=s.cards.find(c=>c.name==='Penxy');
s.cursor=s.order.indexOf(sam.id);s.blockedTurn='';
const move=M.resolveHits(s,()=>M.attack(s,sam.id,penxy.id,10,null,null,M.prepareCombo(sam,penxy)));
assert(move.result?.dodged,'Penxy esquiva');
assert.deepEqual(move.defenses.find(d=>d.kind==='dodge'),{kind:'dodge',source:sam.id,target:penxy.id,aimedAt:penxy.id,strikeIndex:0,face:null,gap:6});
assert.equal(penxy.hp,penxy.maxHp);
// Dashow Only usa o Lazer Descharge e mantém os valores da versão atual.
const dashow=M.deck.find(c=>c.name==='Dashow Only');
assert.deepEqual([dashow.attackName,dashow.baseAtk,dashow.role,dashow.damageReduction],['Lazer Descharge',150,'Tank',0.05]);
// Arquivos de efeito com os ganchos da arena (cancelar, pausar e moldura da carta).
const html=fs.readFileSync(path.join(__dirname,'../arena-batalha.html'),'utf8');
for(const [file,api] of [['daztirry-fx.js',['espetoDoMedo','adrenalinaOni','morteDoDaztirry']],['dashow-fx.js',['lazerDescharge','regeneracao','trocaDashow']],['assassino-esquiva.js',['esquiva']]]){
 const src=fs.readFileSync(path.join(__dirname,'../js/penxy',file),'utf8');
 assert(html.includes('js/penxy/'+file),file+' carregado na arena');
 for(const name of api)assert(src.includes('Efeitos.'+name+' = '),file+' exporta '+name);
 assert(src.includes('op.signal?.aborted || op.encerrar?.()')&&src.includes('op.pausado?.()'),file+' respeita cancelamento e pausa');
 assert(!/rodar\(FIM, ev, desenhar, limpar, calmo\)/.test(src),file+' repassa as opções ao motor de cena');
}
const dz=fs.readFileSync(path.join(__dirname,'../js/penxy/daztirry-fx.js'),'utf8');
assert(dz.includes("querySelectorAll('img, .original-card image')"),'Daztirry vira pó também com a arte em SVG');
assert(dz.includes('function caixa(el)')&&fs.readFileSync(path.join(__dirname,'../js/penxy/dashow-fx.js'),'utf8').includes('function caixa(el)'));
console.log('PASS efeitos v0.67.0: esquiva do Assassin, Dashow com Lazer Descharge e efeitos de Daztirry, Dashow e esquiva integrados.');
