// v1.12.1 (pedido do autor): "Faça uma revisão geral, reveja e arrume incoerências, enquadre melhor os personagens nas
// molduras". Referências de enquadramento de retrato: olhos perto do terço de cima, pouco espaço acima da cabeça em
// recortes fechados, queixo sempre dentro e o foco longe das bordas (área segura da carta).
//  · Painel do jogador: janela por arte em vez da janela fixa (318, 198, lado 444), sem pedaços da moldura da carta.
//  · Fila de vez: só a faixa da fila preenche a cunha (Dabby Edy e os deuses vazavam da caixa); a carta sem faixa mostra o
//    rosto (mesma janela do painel), recortada na área limpa, com a estrela da habilidade à esquerda.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const memoria={};
globalThis.localStorage={getItem:k=>memoria[k]??null,setItem:(k,v)=>{memoria[k]=String(v);},removeItem:k=>{delete memoria[k];}};
const M=require('../js/penxy/battle.js');
const ui=read('js/penxy/interface.js'),art=read('js/penxy/art.js'),theme=read('css/arena-theme.css'),html=read('arena-batalha.html');

// ---------- Painel do jogador: janela por arte ----------
const block=ui.slice(ui.indexOf('const HERO_CUTOUTS='),ui.indexOf('function heroMarkup('));
const hero=new Function('M',block+';return {HERO_CUTOUTS,HERO_JANELAS,HERO_PADRAO,HERO_AREAS,HERO_CAIXA,heroWindow,heroArea,heroArt};')(M);
assert(!ui.includes('HERO_WINDOWS'),'a janela fixa saiu');
const sizeOf=src=>{
 // Largura e altura de PNG/WEBP direto do arquivo (sem dependências).
 const b=fs.readFileSync(path.join(root,src));
 if(b.toString('ascii',1,4)==='PNG')return [b.readUInt32BE(16),b.readUInt32BE(20)];
 const kind=b.toString('ascii',12,16);
 if(kind==='VP8 ')return [b.readUInt16LE(26)&0x3fff,b.readUInt16LE(28)&0x3fff];
 if(kind==='VP8L'){const v=b.readUInt32LE(21);return [(v&0x3fff)+1,((v>>14)&0x3fff)+1];}
 if(kind==='VP8X')return [1+b.readUIntLE(24,3),1+b.readUIntLE(27,3)];
 throw new Error('formato desconhecido: '+src);
};
const vistas=new Set();
for(const [name,i] of M.roster.map((n,i)=>[n,i])){
 const c={name,art:i,team:'blue'},a=hero.heroArt(c);
 if(a.kind!=='janela')continue;
 const p=M.profile(c),src=p.face||p.image,w=hero.heroWindow(src,!!p.face),[iw,ih]=sizeOf(src);
 assert.deepEqual([w.iw,w.ih],[iw,ih],name+': a janela usa o tamanho real da imagem ('+src+')');
 const [l,t,r,b]=hero.heroArea(src,!!p.face);
 assert(w.x>=l&&w.y>=t&&w.x+w.w<=r&&w.y+w.h<=b+0.5,name+': janela dentro da área limpa (sem moldura, ícones, nome ou números)');
 assert(w.w<=r-l&&w.w>=280,name+': recorte fechado no rosto, sem ampliar demais');
 vistas.add(src);
}
assert(vistas.has('assets/arena/stally.webp'),'Stally (609 × 1017) com a janela dela, não a conta da carta antiga');
assert(vistas.has(M.profile({name:'Rayyb',art:M.roster.indexOf('Rayyb')}).image),'Rayyb na carta antiga, só a arte');
// WOHS e o Cavaleiro ULTRA trocam a carta em campo: a janela vem da imagem, não do nome.
for(const src of ['assets/cartas-virgens-v066/wohs.webp','assets/ultra-v172/cavaleiro-ultra.webp']){
 const w=hero.heroWindow(src,true);assert.deepEqual([w.iw,w.ih],sizeOf(src),src);
 assert(w.x>=305&&w.x+w.w<=765&&w.y>=215&&w.y+w.h<=648.5,src+': dentro da área limpa');
}
// Antes, a janela fixa mostrava a borda creme e a estrela embaixo (y até 703) e o losango do topo (y 198).
assert.equal(hero.HERO_AREAS.virgem.join(),'305,215,765,648');
assert(Object.keys(hero.HERO_JANELAS).every(src=>!hero.HERO_CUTOUTS[src]),'chaves por arquivo de imagem');

// ---------- Fila de vez ----------
assert(art.includes("const isRibbon=src=>/turn-order-v050\\//.test(src||'');"),'faixa da fila reconhecida pelo arquivo');
assert(art.includes('function ribbon(c){const p=entry(c);return isRibbon(p.queueArt)?p.queueArt:p.face||p.image;}'));
assert(ui.includes("wedge=card&&(card.name==='Penxy'||ArenaArt.isRibbon(ribbon));"),'só a faixa enche a cunha');
{
 const A=new Function('GoghosBattleLab',art+';return ArenaArt;')(M);
 for(const n of ['Dabby Edy','Zeneerian','Zédia']){
  const i=M.roster.indexOf(n);assert(i>=0,n+' no baralho');
  const src=A.ribbon({name:n,art:i});
  assert(!/inteira|deuses\/(zeneerian|zedia)\.webp/.test(src),n+': sem a arte inteira/carta com números na fila ('+src+')');
  assert.equal(src,M.deck[i].face,n+': a carta virgem, recortada na cunha');
  assert(!A.isRibbon(src));
 }
 assert(/turn-order-v050/.test(A.ribbon({name:'Sam',art:M.roster.indexOf('Sam')})),'Sam continua com a faixa');
 assert.equal(A.ribbon({name:'Dashow Only',art:M.roster.indexOf('Dashow Only'),secondForm:true}),'assets/cartas-virgens-v066/wohs.webp','WOHS: a carta dele');
}
const qcut=ui.slice(ui.indexOf('const QUEUE_CUT='),ui.indexOf('// v0.99.4: a regra da série no placar.'));
assert(qcut.includes('function queueCutStyle(card,src)')&&qcut.includes('clip-path:inset(')&&qcut.includes('function queueCut(card,src)'),'carta sem faixa recortada na área limpa');
assert(qcut.includes('<img class="q-estrela"'),'estrela da habilidade na cunha');
assert(ui.includes('ribbon?queueCut(card,ribbon)'),'a fila usa o recorte novo');
assert(theme.includes('.single-player-arena .queue-face .q-estrela{'),'estilo da estrela da fila');
{
 // O rosto cai no meio da cunha: a janela do Dabby vira 52% da largura com centro em 65% × 50%.
 const style=new Function('M','heroWindow','heroArea',qcut+';return queueCutStyle;')(M,hero.heroWindow,hero.heroArea);
 const d=M.roster.indexOf('Dabby Edy');
 if(d>=0){
  const css=style({name:'Dabby Edy',art:d},M.deck[d].face),num=k=>parseFloat(css.match(new RegExp(k+':(-?[\\d.]+)%'))[1]);
  const w=hero.heroWindow(M.deck[d].face,true),k=52/w.w;
  assert(Math.abs(num('width')-960*k)<0.05,'largura da carta na cunha');
  assert(Math.abs(num('left')+(w.x+w.w/2)*k-65)<0.05,'centro do rosto em 65% da largura');
  assert(/clip-path:inset\(16\.8%/.test(css),'corta a moldura de cima (y 215)');
 }
}

// ---------- Versão e cache ----------
assert.equal(JSON.parse(read('package.json')).version,'1.12.1');
assert(read('js/config.js').includes("version:'1.12.1'"));
for(const f of ['js/penxy/interface.js?v=1.12.1','js/penxy/art.js?v=1.12.1','css/arena-theme.css?v=1.12.1'])assert(html.includes(f),f);
for(const f of ['README.md','docs/HISTORICO.md','docs/VALIDACAO.md'])assert(read(f).includes('1.12.1'),f+' documenta a v1.12.1');
console.log('ok v1.12.1: revisão de enquadramento — painel do jogador com janela por arte (sem moldura), fila com faixa só quando é faixa e rosto na cunha.');
