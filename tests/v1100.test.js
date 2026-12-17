// v1.10.0 (pedido do autor): "Você vai atualizar os efeitos de DDX e vai adicionar esse novo personagem Dabby Edy; ele
// será um personagem que vai aparecer como em breve."
//  · DD-X: o ddx-efeitos.js do autor substitui o ddx-fx.js na arena, com o patch das cartas SVG, o dano real de cada
//    peixada (damages → danos), o aviso de impacto no 1º golpe (onImpact) e o de cada golpe (onHit). A arena também usa a
//    reação de dano (gelatina) e a derrota (disco voador) do arquivo.
//  · Dabby Edy: anunciado com a carta, a arte e a ficha do autor (Suporte, VODU passivo, 80% do dano redirecionado; VEL 7,
//    Fôlego 1, 50 Atk no "1 Pin", 350 Life). Aparece na seleção, na Loja e no DECK como EM BREVE, sem preço e sem compra;
//    não entra na coleção, nos Boosters, no elenco da batalha nem no combate.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const existe=f=>fs.existsSync(path.join(__dirname,'..',f));
const MODULOS=['js/lab/characters.js','js/lab/supports.js','js/penxy/profiles.js','js/ui/economia.js','js/ui/conta.js','js/ui/pacotes-modelo.js','js/ui/catalogo.js'];
function sandbox(){
 const store={};
 const localStorage={getItem:k=>Object.hasOwn(store,k)?store[k]:null,setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];}};
 const ctx={localStorage,console};ctx.globalThis=ctx;ctx.window=ctx;vm.createContext(ctx);
 for(const f of MODULOS)vm.runInContext(read(f),ctx,{filename:f});
 return ctx;
}
const plain=v=>JSON.parse(JSON.stringify(v));

(async()=>{
 // ---------- DD-X: arquivo do autor carregado no lugar do antigo ----------
 {
  const arena=read('arena-batalha.html');
  assert(arena.includes('js/penxy/ddx-efeitos.js?v=1.10.0'),'ddx-efeitos.js carregado');
  assert(!arena.includes('ddx-fx.js'),'o ddx-fx.js antigo saiu da arena');
  assert(existe('js/penxy/ddx-fx.js'),'o arquivo antigo continua no repositório');
  assert(arena.indexOf('ddx-efeitos.js')<arena.indexOf('interface.js'));
  const src=read('js/penxy/ddx-efeitos.js');
  for(const t of ["card.querySelector('.original-card image:not(.card-health image)')",'function carregaArtes(cards)','arte.el.getBoundingClientRect()','const danoDe = k =>','G.erra'])assert(src.includes(t),t);
  // Números do exemplo jogável do autor iguais aos do jogo: Fish 75 × 2, Cardume 70 × 4.
  assert(src.includes("dano = op.dano === undefined ? (cardume ? 70 : 75) : op.dano"));
  assert.match(read('js/penxy/profiles.js'),/'DD-X':\{maxHp:530,baseAtk:75,[^}]*fishDamage:70,fishHits:4\}/);
  // Compatibilidade: o DdxFX da arena traduz damages/onImpact/onHit para o Efeitos.ddx do autor.
  const g={console,Promise};g.globalThis=g;vm.createContext(g);
  vm.runInContext(read('js/penxy/ddx-efeitos.js'),g,{filename:'ddx-efeitos.js'});
  assert.equal(typeof g.DdxFX.attack,'function');assert.equal(typeof g.DdxFX.clear,'function');assert.equal(g.DdxFX.version,'2.0.0');
  const recebido={};
  g.Efeitos.ddx.ataque=(a,b,op)=>{recebido.ataque=op;return Promise.resolve({});};
  g.Efeitos.ddx.cardume=(a,b,op)=>{recebido.cardume=op;return Promise.resolve({});};
  const el={getBoundingClientRect:()=>({left:0,top:0,width:10,height:10})},avisos=[];
  await g.DdxFX.attack(el,el,{hits:2,damages:[75,null],onImpact:()=>avisos.push('impacto'),onHit:i=>avisos.push('golpe '+i)});
  assert.deepEqual(plain(recebido.ataque.danos),[75,null]);assert.equal(recebido.ataque.golpes,2);
  assert.equal(recebido.ataque.dano,null,'danos diferentes: a faixa não mostra um valor só');
  recebido.ataque.onImpacto({golpe:1,dano:75});recebido.ataque.onImpacto({golpe:2,dano:0});
  assert.deepEqual(avisos,['impacto','golpe 0','golpe 1'],'o dano entra no 1º golpe; cada golpe avisa a defesa');
  await g.DdxFX.cardume(el,el,{damages:[70,70,70,70]});
  assert.equal(recebido.cardume.golpes,4);assert.equal(recebido.cardume.dano,70,'mesmo dano em todos: a faixa mostra 70 × 4');
  await g.DdxFX.attack(el,el,{});assert.equal(recebido.ataque.golpes,2);assert.equal(recebido.ataque.dano,null);
  // A arena liga Fish, Cardume, a reação de dano e a derrota do DD-X.
  const ui=read('js/penxy/interface.js');
  assert(ui.includes('DdxFX.attack(source,target,{hits:damages?.length||actor.hits,damages,onImpact:impact'));
  assert(ui.includes('DdxFX.cardume(cardElement(actor.id),cardElement(choice.target),{hits:damages?.length||fishHits,damages,onImpact:impact'));
  assert(ui.includes("victim.skill==='fish'&&window.Efeitos?.ddx?Efeitos.ddx.dano(target,result.damage,effectOptions(signal))"),'gelatina quando o DD-X apanha');
  assert(ui.includes("victim.skill==='fish'&&window.Efeitos?.ddx&&!finalMove?.oniDeaths.includes(targetId))await Efeitos.ddx.derrota(target,effectOptions(signal))"),'disco voador quando o DD-X cai');
  assert(ui.includes('window.DdxFX?.clear()'),'cancelar a partida encerra as cenas');
 }

 // ---------- Dabby Edy: dados da ficha e da carta ----------
 {
  const ctx=sandbox(),K=ctx.GoghosCatalogo,C=ctx.GoghosConta,E=ctx.GoghosEconomia;
  const d=K.emBreveDe('Dabby Edy');
  assert(d&&d.emBreve,'Dabby Edy anunciado');
  assert.deepEqual(plain([d.classe,d.habilidade,d.habilidadeTipo,d.ataqueNome,d.vida,d.ataque,d.golpes,d.velocidade,d.folego,d.redireciona]),
   ['Suporte','VODU','Passivo','1 Pin',350,50,1,7,1,0.8]);
  assert.match(d.descricao,/alfinete vodu.*80% de todo o dano.*alvo marcado morrer.*novo oponente/);
  assert.match(d.historia,/THUZI.*boneco vodu.*SALLY SUNC/);
  assert.deepEqual(plain(d.dicas),['Bom contra oponentes com alto HP']);
  assert.equal(d.dificuldade,'Average');assert.deepEqual(plain(d.info),['Mecânica++','Suporte+']);
  assert.deepEqual(plain(d.tributos),['A cada dois turnos corridos, recupera 7% da vida máxima.'],'tributo da classe Suporte');
  assert.equal(d.preco,null);assert.equal(d.raridade,null);
  // A regra do VODU no arquivo do autor é a mesma da ficha.
  const dab=read('js/penxy/dabby-efeitos.js');
  assert(dab.includes('regra = { redireciona: 0.8 }')||/regra\s*=\s*\{\s*redireciona:\s*0\.8/.test(dab),'80% no arquivo do autor');
  // Fora da coleção, da compra, dos Boosters e do elenco da batalha.
  assert.equal(K.porNome('Dabby Edy'),null);
  assert(!K.personagens().some(c=>c.nome==='Dabby Edy'));
  assert.equal(C.colecionavel('Dabby Edy'),false);
  assert(!Object.hasOwn(E.RARIDADE_DE,'Dabby Edy'));
  assert.equal(C.precoPersonagem('Dabby Edy'),null);
  const p=C.perfil();
  assert.equal(C.statusPersonagem({...p,coins:1e9},'Dabby Edy').can,false);
  const r=await C.comprar('Dabby Edy','pedido-dabby');assert(!r.name,'não se compra');
  for(const id of ['basic','premium','ultimate']){const cands=C.candidatos?C.candidatos(p,id):[];assert(!plain(cands).some(c=>(c.name||c.nome||c)==='Dabby Edy'),'fora do Booster '+id);}
  assert(!ctx.GoghosCharacters.some(c=>c.name==='Dabby Edy'),'fora do elenco da batalha');
  // v1.12.0 (pedido do autor): o Dabby Edy entrou na arena, mas só no Multiplayer local; a Loja e o DECK continuam Em breve.
  assert(/const MULTIPLAYER_ONLY=Object\.freeze\(\['Dabby Edy'\]\);/.test(read('js/penxy/profiles.js')),'perfil de combate só do Multiplayer local');
  assert(read('arena-batalha.html').includes('js/penxy/dabby-efeitos.js?v=1.12.0'),'efeitos do autor carregados na arena');
 }

 // ---------- Artes novas (sem substituir nenhuma) ----------
 {
  for(const f of ['dabby-edy-carta.webp','dabby-edy-virgem.webp','dabby-edy-inteira.webp','dabby-edy-vodu.webp'])assert(existe('assets/em-breve-v1100/'+f),f);
  const K=sandbox().GoghosCatalogo,d=K.emBreveDe('Dabby Edy');
  for(const k of ['carta','virgem','arte','estrela'])assert(existe(d[k]),k+': '+d[k]);
 }

 // ---------- Telas: seleção, Loja e DECK ----------
 {
  const tela=read('js/selecao/tela.js'),css=read('css/selecao.css');
  // v1.12.0: quem já está no baralho da arena (Dabby Edy) sai da lista de Em breve e vira faixa de verdade na grade.
  assert(tela.includes("const emBreve=(root.GoghosCatalogo?.emBreve?.()||[]).filter(b=>!deck.some(c=>c.name===b.nome));"));
  assert(tela.includes('<div class="sel-breve" tabindex="0"'),'faixa Em breve não é botão de escolha');
  assert(tela.includes('EM BREVE</span>')&&tela.includes('function infoBreve(b)'));
  assert(tela.includes("const picks=[...screen.querySelectorAll('.sel-pick')]"),'as escolhas continuam só os personagens do elenco');
  for(const c of ['.sel-grid>.sel-breve{','.sel-breve .sel-stamp{','.sel-info .sel-info-breve{'])assert(css.includes(c),c);
  const loja=read('js/ui/loja.js');
  assert(loja.includes('function heroiBreve(c,i)')&&loja.includes('function fichaBreve(c)'));
  assert(loja.includes("caixa.querySelector('.ficha-comprar').hidden=true;"),'sem botão de compra');
  assert(loja.includes('if(K.emBreveDe?.(escolhido))return;'),'a compra recusa o Em breve');
  const deck=read('js/ui/deck.js');
  assert(deck.includes('function tileBreve(c,i)')&&deck.includes('function fichaBreve(c)'));
  assert(deck.includes("caixa.querySelector('.deck-loja').hidden=true;"));
  assert(read('css/loja.css').includes('.loja-heroi.em-breve .heroi-preco{'));
  assert(read('css/deck.css').includes('.deck-ficha.em-breve .deck-tributos{'));
 }

 // ---------- Versão e cache ----------
 {
  assert.match(read('js/config.js'),/version:'1\.(1\d|[2-9]\d)\.\d+'/);
  assert.match(JSON.parse(read('package.json')).version,/^1\.(1\d|[2-9]\d)\.\d+$/);
  for(const [html,lista] of [
   ['index.html',['js/ui/catalogo.js?v=1.10.0','js/ui/loja.js?v=1.10.0','js/ui/deck.js?v=1.11.0','css/loja.css?v=1.10.0','css/deck.css?v=1.10.0']],
   ['arena-batalha.html',['js/ui/catalogo.js?v=1.10.0','js/ui/loja.js?v=1.10.0','js/selecao/tela.js?v=1.12.0','css/selecao.css?v=1.12.0','js/penxy/interface.js?v=1.12.0','js/penxy/ddx-efeitos.js?v=1.10.0']],
   ['pacotes.html',['js/ui/catalogo.js?v=1.10.0','js/ui/loja.js?v=1.10.0','css/loja.css?v=1.10.0']]
  ]){const h=read(html);for(const f of lista)assert(h.includes(f),html+': '+f);}
 }
 console.log('v1.10.0: DD-X com os efeitos novos e Dabby Edy em breve — ok');
})().catch(e=>{console.error(e);process.exit(1);});
